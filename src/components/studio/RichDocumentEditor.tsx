import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import { TextStyle, Color, FontFamily, FontSize, LineHeight } from '@tiptap/extension-text-style';
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
import Image from '@tiptap/extension-image';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import Placeholder from '@tiptap/extension-placeholder';
import DOMPurify from 'dompurify';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AlertTriangle,
  Bold,
  BookOpen,
  Check,
  CheckCircle2,
  Columns,
  FilePlus2,
  Highlighter,
  Image as ImageIcon,
  Italic,
  List,
  ListOrdered,
  Loader2,
  Maximize2,
  Minimize2,
  Quote,
  Redo2,
  RefreshCw,
  Rows,
  Save,
  Search,
  Sigma,
  SlidersHorizontal,
  Sparkles,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Table as TableIcon,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
  WifiOff,
  X,
} from 'lucide-react';
import type { DocumentSection, RxDocument } from '../../types/writingStudioTypes';
import { countWordsFromText, stripHtmlToText } from '../../utils/citationFormatter';

const SCIENTIFIC_SYMBOLS = [
  'α', 'β', 'γ', 'δ', 'ε', 'θ', 'κ', 'λ', 'μ', 'π', 'ρ', 'σ', 'τ', 'φ', 'ω', 'Δ', 'Σ', 'Ω',
  '±', '≥', '≤', '≈', '≠', '×', '÷', '→', '⇌', '°C', 'µg/mL', 'mg/kg', 'mmol/L',
  'IC₅₀', 'EC₅₀', 'ED₅₀', 'LD₅₀', 't₁/₂', 'Cmax', 'AUC₀₋∞', 'p < 0.05', 'p < 0.001',
  'H₂O', 'CO₂', 'Na⁺', 'K⁺', 'Ca²⁺', 'Cl⁻',
];

export type SaveStatusState = 'saved' | 'saving' | 'unsaved' | 'failed' | 'offline-queued' | 'conflict';

interface RichDocumentEditorProps {
  document: RxDocument;
  activeSectionId: string;
  onSelectSection: (sectionId: string) => void;
  onUpdateDocument: (updated: RxDocument, triggerAutosave?: boolean) => void;
  onExplicitSave: (createSnapshot?: boolean, label?: string) => Promise<void>;
  saveStatus: SaveStatusState;
  saveErrorMessage?: string | null;
  lastSavedAt?: string | null;
  isOffline?: boolean;
  conflictRevision?: number | null;
  onResolveConflictReload?: () => Promise<void>;
  onOpenFindReplaceExternal?: boolean;
  onTriggerSectionAI?: (action: 'auto-write' | 'continue' | 'expand' | 'shorten' | 'natural-writing') => void;
}

function markdownishToHtml(text: string): string {
  if (!text) return '<p></p>';
  if (/^\s*<[a-z][\s\S]*>/i.test(text.trim())) {
    return DOMPurify.sanitize(text);
  }
  const paragraphs = text
    .split(/\n{2,}/)
    .map((block) => {
      const b = block.trim();
      if (!b) return '';
      if (b.startsWith('#### ')) return `<h4>${b.slice(5)}</h4>`;
      if (b.startsWith('### ')) return `<h3>${b.slice(4)}</h3>`;
      if (b.startsWith('## ')) return `<h2>${b.slice(3)}</h2>`;
      if (b.startsWith('# ')) return `<h1>${b.slice(2)}</h1>`;
      return `<p>${b.replace(/\n/g, '<br/>')}</p>`;
    })
    .filter(Boolean);
  return DOMPurify.sanitize(paragraphs.join('') || '<p></p>');
}

export const RichDocumentEditor: React.FC<RichDocumentEditorProps> = ({
  document: doc,
  activeSectionId,
  onSelectSection,
  onUpdateDocument,
  onExplicitSave,
  saveStatus,
  saveErrorMessage,
  lastSavedAt,
  isOffline,
  conflictRevision,
  onResolveConflictReload,
  onTriggerSectionAI,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSymbolPalette, setShowSymbolPalette] = useState(false);
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [findStatus, setFindStatus] = useState<string | null>(null);
  const [showPageSettings, setShowPageSettings] = useState(false);
  const [showTocPanel, setShowTocPanel] = useState(false);
  const [showFootnoteInput, setShowFootnoteInput] = useState(false);
  const [footnoteText, setFootnoteText] = useState('');
  const [showImagePrompt, setShowImagePrompt] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageCaptionInput, setImageCaptionInput] = useState('');
  const imageUploadRef = useRef<HTMLInputElement | null>(null);

  const activeSection = useMemo(
    () => doc.sections.find((s) => s.id === activeSectionId) || doc.sections[0],
    [doc.sections, activeSectionId]
  );

  const initialSectionHtml = useMemo(
    () => activeSection?.htmlContent || markdownishToHtml(activeSection?.content || ''),
    [activeSection?.id]
  );

  const docRef = useRef(doc);
  docRef.current = doc;
  const secIdRef = useRef(activeSection?.id || '');
  secIdRef.current = activeSection?.id || '';

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
      }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      Highlight.configure({ multicolor: true }),
      TextStyle,
      Color,
      FontFamily,
      FontSize,
      LineHeight,
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      Image.configure({ inline: false, allowBase64: true }),
      Subscript,
      Superscript,
      Placeholder.configure({
        placeholder: 'Begin drafting scholarly prose, methodology, pharmacotherapy analysis, or tables...',
      }),
    ],
    content: initialSectionHtml,
    onUpdate: ({ editor: ed }) => {
      const html = DOMPurify.sanitize(ed.getHTML());
      const plain = stripHtmlToText(html);
      const words = countWordsFromText(plain);
      const curDoc = docRef.current;
      const targetSecId = secIdRef.current;

      const updatedSections: DocumentSection[] = curDoc.sections.map((s) => {
        if (s.id !== targetSecId) return s;
        const nextStatus: DocumentSection['status'] =
          words > 0 ? (s.status === 'not-started' ? 'draft' : s.status || 'draft') : 'not-started';
        return {
          ...s,
          content: plain,
          htmlContent: html,
          wordCount: words,
          status: nextStatus,
        };
      });
      const totalWords = updatedSections.reduce((sum, s) => sum + (s.wordCount || 0), 0);
      onUpdateDocument(
        {
          ...curDoc,
          sections: updatedSections,
          targetWords: totalWords,
          targetPages: Math.max(1, Math.ceil(totalWords / 350)),
          updatedAt: new Date().toISOString(),
        },
        true
      );
    },
  });

  // Sync editor content when switching active section or after external AI/version update
  const prevSyncedSig = useRef<string>('');
  useEffect(() => {
    if (!editor || !activeSection) return;
    const targetHtml = activeSection.htmlContent || markdownishToHtml(activeSection.content || '');
    const sig = `${activeSection.id}::${targetHtml.length}::${activeSection.content?.slice(0, 40)}`;
    if (prevSyncedSig.current !== sig && !editor.isFocused) {
      editor.commands.setContent(targetHtml, { emitUpdate: false });
      prevSyncedSig.current = sig;
    } else if (prevSyncedSig.current.split('::')[0] !== activeSection.id) {
      editor.commands.setContent(targetHtml, { emitUpdate: false });
      prevSyncedSig.current = sig;
    }
  }, [editor, activeSection?.id, activeSection?.htmlContent, activeSection?.content]);

  const totalWords = useMemo(
    () => doc.sections.reduce((acc, s) => acc + (s.enabled !== false ? s.wordCount || 0 : 0), 0),
    [doc.sections]
  );
  const currentSecPlain = useMemo(
    () => stripHtmlToText(activeSection?.htmlContent || activeSection?.content || ''),
    [activeSection]
  );
  const totalChars = currentSecPlain.length;
  const estimatedPages = Math.max(1, Math.ceil(totalWords / 350));
  const readingMinutes = Math.max(1, Math.ceil(totalWords / 200));

  const insertText = useCallback(
    (snippet: string) => {
      if (!editor) return;
      editor.chain().focus().insertContent(snippet).run();
    },
    [editor]
  );

  const handleInsertImageUrl = () => {
    if (!editor) return;
    const rawUrl = imageUrlInput.trim();
    if (!/^https?:\/\//i.test(rawUrl) && !rawUrl.startsWith('data:image/')) {
      setFindStatus('Please provide an HTTPS image URL or upload a local image.');
      return;
    }
    const figNum =
      (doc.sections.reduce((acc, s) => acc + (s.visuals?.length || 0), 0) || 0) + 1;
    editor.chain().focus().setImage({ src: rawUrl, alt: imageCaptionInput || `Figure ${figNum}` }).run();
    if (imageCaptionInput.trim()) {
      editor
        .chain()
        .focus()
        .insertContent(`<p><em>Figure ${figNum}: ${DOMPurify.sanitize(imageCaptionInput.trim())}</em></p>`)
        .run();
    }
    setImageUrlInput('');
    setImageCaptionInput('');
    setShowImagePrompt(false);
  };

  const handleUploadImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setFindStatus('Image must be smaller than 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrlInput(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddFootnote = () => {
    if (!editor || !footnoteText.trim()) return;
    const nextNum = (doc.footnotes?.length || 0) + 1;
    const newFootnotes = [
      ...(doc.footnotes || []),
      { id: `fn_${Date.now()}`, marker: `[${nextNum}]`, text: footnoteText.trim() },
    ];
    editor.chain().focus().insertContent(`<sup>[${nextNum}]</sup>`).run();
    onUpdateDocument({ ...doc, footnotes: newFootnotes }, true);
    setFootnoteText('');
    setShowFootnoteInput(false);
  };

  const handleReplaceAll = () => {
    if (!editor || !findQuery.trim()) return;
    const html = editor.getHTML();
    const safeFind = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(safeFind, 'gi');
    const matches = html.match(regex);
    if (!matches || matches.length === 0) {
      setFindStatus(`No matches found for "${findQuery}".`);
      return;
    }
    const replaced = DOMPurify.sanitize(html.replace(regex, replaceQuery));
    editor.commands.setContent(replaced, { emitUpdate: true });
    setFindStatus(`Replaced ${matches.length} occurrence(s) in current section.`);
  };

  const handleFindCount = () => {
    if (!findQuery.trim()) {
      setFindStatus(null);
      return;
    }
    const safeFind = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matches = currentSecPlain.match(new RegExp(safeFind, 'gi'));
    setFindStatus(`${matches ? matches.length : 0} match(es) in "${activeSection?.title || 'section'}".`);
  };

  const containerCls = isFullscreen
    ? 'fixed inset-0 z-50 bg-slate-50 flex flex-col overflow-hidden'
    : 'bg-white border border-slate-200 rounded-2xl shadow-xs flex flex-col overflow-hidden';

  return (
    <div className={containerCls}>
      {/* Document Status & Save Verification Bar */}
      <div className="px-4 py-2.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-semibold text-slate-200 truncate max-w-[220px] sm:max-w-xs">
            {activeSection?.title || 'Section'}
          </span>
          <span className="text-slate-500">|</span>
          <span className="tabular-nums text-slate-300">
            {totalWords.toLocaleString()} words · {estimatedPages}p · ~{readingMinutes}m read
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOffline && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-900/60 text-amber-200 border border-amber-700 font-medium">
              <WifiOff className="w-3 h-3" />
              Offline Mode
            </span>
          )}

          {saveStatus === 'saving' && (
            <span className="inline-flex items-center gap-1 text-blue-300 font-medium">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Saving…
            </span>
          )}
          {saveStatus === 'saved' && (
            <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Saved {lastSavedAt ? `(${new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})` : ''}
            </span>
          )}
          {saveStatus === 'unsaved' && (
            <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
              Unsaved edits
            </span>
          )}
          {saveStatus === 'offline-queued' && (
            <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
              Saved locally (pending sync)
            </span>
          )}
          {saveStatus === 'failed' && (
            <span className="inline-flex items-center gap-1 text-rose-300 font-semibold" title={saveErrorMessage || ''}>
              <AlertTriangle className="w-3.5 h-3.5" />
              Save Failed
            </span>
          )}
          {saveStatus === 'conflict' && (
            <span className="inline-flex items-center gap-1 text-rose-300 font-semibold">
              <AlertTriangle className="w-3.5 h-3.5" />
              Revision Conflict (Server v{conflictRevision})
            </span>
          )}

          <button
            type="button"
            onClick={() => onExplicitSave(false)}
            disabled={saveStatus === 'saving'}
            className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>

          <button
            type="button"
            onClick={() => onExplicitSave(true, `Checkpoint ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`)}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium cursor-pointer"
          >
            Save Version
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            title={isFullscreen ? 'Exit Fullscreen' : 'Distraction-Free Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Save Error / Conflict Action Banner */}
      {(saveStatus === 'failed' || saveStatus === 'conflict') && (
        <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-xs text-rose-900 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              {saveStatus === 'conflict'
                ? `A newer revision (v${conflictRevision}) exists on the server. Reload the server revision or overwrite intentionally.`
                : saveErrorMessage || 'Could not confirm save with the server. Your edits remain in the browser.'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {saveStatus === 'conflict' && onResolveConflictReload && (
              <button
                type="button"
                onClick={onResolveConflictReload}
                className="px-2.5 py-1 rounded-lg bg-white border border-rose-300 text-rose-800 font-semibold hover:bg-rose-100 inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Load Server Version
              </button>
            )}
            <button
              type="button"
              onClick={() => onExplicitSave(false)}
              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 cursor-pointer"
            >
              Retry Save
            </button>
          </div>
        </div>
      )}

      {/* Rich-Text Formatting Toolbar */}
      <div className="p-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-1">
        {/* Heading / Block Select */}
        <select
          aria-label="Paragraph heading style"
          value={
            editor?.isActive('heading', { level: 1 })
              ? 'h1'
              : editor?.isActive('heading', { level: 2 })
              ? 'h2'
              : editor?.isActive('heading', { level: 3 })
              ? 'h3'
              : editor?.isActive('heading', { level: 4 })
              ? 'h4'
              : 'p'
          }
          onChange={(e) => {
            if (!editor) return;
            const v = e.target.value;
            if (v === 'p') editor.chain().focus().setParagraph().run();
            else editor.chain().focus().toggleHeading({ level: Number(v.slice(1)) as 1 | 2 | 3 | 4 }).run();
          }}
          className="px-2 py-1 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 font-medium focus:outline-hidden"
        >
          <option value="p">Normal</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
          <option value="h4">Heading 4</option>
        </select>

        {/* Font Family */}
        <select
          aria-label="Font family"
          value={doc.metadata?.fontFamily || 'Georgia, serif'}
          onChange={(e) => {
            const ff = e.target.value;
            editor?.chain().focus().setFontFamily(ff).run();
            onUpdateDocument({ ...doc, metadata: { ...(doc.metadata || {}), fontFamily: ff } }, true);
          }}
          className="px-2 py-1 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 hidden sm:block"
        >
          <option value="Georgia, serif">Georgia (Manuscript)</option>
          <option value="'Times New Roman', serif">Times New Roman</option>
          <option value="Inter, system-ui, sans-serif">Inter (Modern Sans)</option>
          <option value="Calibri, Arial, sans-serif">Calibri / Arial</option>
        </select>

        {/* Line Spacing */}
        <select
          aria-label="Line spacing"
          value={doc.metadata?.lineSpacing || '1.6'}
          onChange={(e) => {
            onUpdateDocument({ ...doc, metadata: { ...(doc.metadata || {}), lineSpacing: e.target.value } }, true);
          }}
          className="px-2 py-1 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 hidden md:block"
        >
          <option value="1.15">1.15x Space</option>
          <option value="1.5">1.5x Space</option>
          <option value="1.6">1.6x Space</option>
          <option value="2">2.0x Double</option>
        </select>

        <div className="h-5 w-px bg-slate-300 mx-1" />

        {/* Text Marks */}
        <button
          type="button"
          onClick={() => editor?.chain().focus().toggleBold().run()}
          className={`p-1.5 rounded-lg cursor-pointer ${editor?.isActive('bold') ? 'bg-blue-100 text-blue-700' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Bold"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor?.chain().focus().toggleItalic().run()}
          className={`p-1.5 rounded-lg cursor-pointer ${editor?.isActive('italic') ? 'bg-blue-100 text-blue-700' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Italic"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor?.chain().focus().toggleUnderline().run()}
          className={`p-1.5 rounded-lg cursor-pointer ${editor?.isActive('underline') ? 'bg-blue-100 text-blue-700' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Underline"
        >
          <UnderlineIcon className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor?.chain().focus().toggleHighlight({ color: '#fef08a' }).run()}
          className={`p-1.5 rounded-lg cursor-pointer ${editor?.isActive('highlight') ? 'bg-amber-100 text-amber-800' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Highlight"
        >
          <Highlighter className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor?.chain().focus().toggleSubscript().run()}
          className={`p-1.5 rounded-lg cursor-pointer ${editor?.isActive('subscript') ? 'bg-blue-100 text-blue-700' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Subscript (e.g. H₂O, IC₅₀)"
        >
          <SubscriptIcon className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor?.chain().focus().toggleSuperscript().run()}
          className={`p-1.5 rounded-lg cursor-pointer ${editor?.isActive('superscript') ? 'bg-blue-100 text-blue-700' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Superscript (e.g. Ca²⁺)"
        >
          <SuperscriptIcon className="w-3.5 h-3.5" />
        </button>

        <div className="h-5 w-px bg-slate-300 mx-1" />

        {/* Alignment */}
        <button
          type="button"
          onClick={() => editor?.chain().focus().setTextAlign('left').run()}
          className={`p-1.5 rounded-lg cursor-pointer ${editor?.isActive({ textAlign: 'left' }) ? 'bg-blue-100 text-blue-700' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Align Left"
        >
          <AlignLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor?.chain().focus().setTextAlign('center').run()}
          className={`p-1.5 rounded-lg cursor-pointer ${editor?.isActive({ textAlign: 'center' }) ? 'bg-blue-100 text-blue-700' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Align Center"
        >
          <AlignCenter className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor?.chain().focus().setTextAlign('right').run()}
          className={`p-1.5 rounded-lg cursor-pointer ${editor?.isActive({ textAlign: 'right' }) ? 'bg-blue-100 text-blue-700' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Align Right"
        >
          <AlignRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor?.chain().focus().setTextAlign('justify').run()}
          className={`p-1.5 rounded-lg cursor-pointer hidden sm:inline-flex ${editor?.isActive({ textAlign: 'justify' }) ? 'bg-blue-100 text-blue-700' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Justify"
        >
          <AlignJustify className="w-3.5 h-3.5" />
        </button>

        <div className="h-5 w-px bg-slate-300 mx-1" />

        {/* Lists & Quote */}
        <button
          type="button"
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
          className={`p-1.5 rounded-lg cursor-pointer ${editor?.isActive('bulletList') ? 'bg-blue-100 text-blue-700' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Bullet List"
        >
          <List className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          className={`p-1.5 rounded-lg cursor-pointer ${editor?.isActive('orderedList') ? 'bg-blue-100 text-blue-700' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Numbered List"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          className={`p-1.5 rounded-lg cursor-pointer ${editor?.isActive('blockquote') ? 'bg-blue-100 text-blue-700' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Blockquote"
        >
          <Quote className="w-3.5 h-3.5" />
        </button>

        <div className="h-5 w-px bg-slate-300 mx-1" />

        {/* Table, Image, Symbols, Page Break, Footnote */}
        <button
          type="button"
          onClick={() => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
          className="px-2 py-1 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-200 inline-flex items-center gap-1 cursor-pointer"
          title="Insert 3x3 Table"
        >
          <TableIcon className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Table</span>
        </button>

        {editor?.isActive('table') && (
          <div className="flex items-center gap-0.5 bg-blue-50 border border-blue-200 rounded-lg px-1 py-0.5">
            <button
              type="button"
              onClick={() => editor.chain().focus().addRowAfter().run()}
              className="p-1 text-blue-700 hover:bg-blue-100 rounded text-[11px] cursor-pointer"
              title="Add Table Row"
            >
              <Rows className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().addColumnAfter().run()}
              className="p-1 text-blue-700 hover:bg-blue-100 rounded text-[11px] cursor-pointer"
              title="Add Table Column"
            >
              <Columns className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().deleteTable().run()}
              className="p-1 text-rose-700 hover:bg-rose-100 rounded text-[11px] cursor-pointer"
              title="Delete Table"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowImagePrompt((v) => !v)}
          className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-200 cursor-pointer"
          title="Insert Figure / Image"
        >
          <ImageIcon className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setShowSymbolPalette((v) => !v)}
          className={`px-2 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${showSymbolPalette ? 'bg-indigo-100 text-indigo-800' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Greek, Chemistry & Statistical Symbols"
        >
          <Sigma className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Symbols</span>
        </button>

        <button
          type="button"
          onClick={() => insertText('<hr data-page-break="true" /><p></p>')}
          className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-200 cursor-pointer"
          title="Insert Section / Page Break"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setShowFootnoteInput((v) => !v)}
          className="px-2 py-1 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-200 cursor-pointer"
          title="Insert Footnote"
        >
          fn[1]
        </button>

        <div className="h-5 w-px bg-slate-300 mx-1" />

        {/* Find & Replace, Page Settings, TOC, Undo/Redo */}
        <button
          type="button"
          onClick={() => setShowFindReplace((v) => !v)}
          className={`p-1.5 rounded-lg cursor-pointer ${showFindReplace ? 'bg-blue-100 text-blue-700' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Find & Replace"
        >
          <Search className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setShowTocPanel((v) => !v)}
          className={`p-1.5 rounded-lg cursor-pointer ${showTocPanel ? 'bg-blue-100 text-blue-700' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Table of Contents & Outline Jump"
        >
          <BookOpen className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setShowPageSettings((v) => !v)}
          className={`p-1.5 rounded-lg cursor-pointer ${showPageSettings ? 'bg-blue-100 text-blue-700' : 'text-slate-700 hover:bg-slate-200'}`}
          title="Header, Footer & Page Numbers"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => editor?.chain().focus().undo().run()}
            disabled={!editor?.can().undo()}
            className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
            title="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().redo().run()}
            disabled={!editor?.can().redo()}
            className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
            title="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Inline Drawers (Symbols, Find/Replace, Footnotes, Image, Page Setup, TOC) */}
      {showSymbolPalette && (
        <div className="px-4 py-2.5 bg-indigo-50/70 border-b border-indigo-200 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-indigo-900 mr-2">Insert Symbol / Unit:</span>
          {SCIENTIFIC_SYMBOLS.map((sym) => (
            <button
              key={sym}
              type="button"
              onClick={() => insertText(sym + ' ')}
              className="px-2 py-0.5 rounded bg-white border border-indigo-200 hover:bg-indigo-100 text-xs font-medium text-slate-800 cursor-pointer"
            >
              {sym}
            </button>
          ))}
          <button type="button" onClick={() => setShowSymbolPalette(false)} className="ml-auto text-slate-500 hover:text-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {showFindReplace && (
        <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            placeholder="Find text..."
            className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs"
          />
          <input
            type="text"
            value={replaceQuery}
            onChange={(e) => setReplaceQuery(e.target.value)}
            placeholder="Replace with..."
            className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs"
          />
          <button type="button" onClick={handleFindCount} className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-semibold hover:bg-slate-50 cursor-pointer">
            Count
          </button>
          <button type="button" onClick={handleReplaceAll} className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 cursor-pointer">
            Replace All
          </button>
          {findStatus && <span className="text-slate-700 font-medium">{findStatus}</span>}
          <button type="button" onClick={() => setShowFindReplace(false)} className="ml-auto text-slate-500 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {showImagePrompt && (
        <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            value={imageUrlInput}
            onChange={(e) => setImageUrlInput(e.target.value)}
            placeholder="Paste HTTPS image URL or upload file..."
            className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg flex-1 min-w-[200px]"
          />
          <input
            type="text"
            value={imageCaptionInput}
            onChange={(e) => setImageCaptionInput(e.target.value)}
            placeholder="Figure caption (optional)"
            className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg min-w-[160px]"
          />
          <input ref={imageUploadRef} type="file" accept="image/*" onChange={handleUploadImageFile} className="hidden" />
          <button type="button" onClick={() => imageUploadRef.current?.click()} className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg font-medium cursor-pointer">
            Upload File
          </button>
          <button type="button" onClick={handleInsertImageUrl} className="px-2.5 py-1 bg-blue-600 text-white rounded-lg font-semibold cursor-pointer">
            Insert Figure
          </button>
          <button type="button" onClick={() => setShowImagePrompt(false)} className="text-slate-500 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {showFootnoteInput && (
        <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            value={footnoteText}
            onChange={(e) => setFootnoteText(e.target.value)}
            placeholder="Enter footnote explanatory note..."
            className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg flex-1 min-w-[220px]"
          />
          <button type="button" onClick={handleAddFootnote} className="px-3 py-1 bg-blue-600 text-white rounded-lg font-semibold cursor-pointer">
            Insert Footnote
          </button>
          <button type="button" onClick={() => setShowFootnoteInput(false)} className="text-slate-500 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {showPageSettings && (
        <div className="px-4 py-3 bg-slate-100 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
          <input
            type="text"
            value={doc.metadata?.headerText || ''}
            onChange={(e) => onUpdateDocument({ ...doc, metadata: { ...(doc.metadata || {}), headerText: e.target.value } }, true)}
            placeholder="Running header text"
            className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={doc.metadata?.footerText || ''}
            onChange={(e) => onUpdateDocument({ ...doc, metadata: { ...(doc.metadata || {}), footerText: e.target.value } }, true)}
            placeholder="Footer text"
            className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
          />
          <label className="flex items-center gap-2 px-2 py-1 bg-white border border-slate-300 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={doc.metadata?.showPageNumbers !== false}
              onChange={(e) => onUpdateDocument({ ...doc, metadata: { ...(doc.metadata || {}), showPageNumbers: e.target.checked } }, true)}
            />
            <span>Show Page Numbers</span>
          </label>
          <label className="flex items-center gap-2 px-2 py-1 bg-white border border-slate-300 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(doc.metadata?.showToc)}
              onChange={(e) => onUpdateDocument({ ...doc, metadata: { ...(doc.metadata || {}), showToc: e.target.checked } }, true)}
            />
            <span>Include TOC in Exports</span>
          </label>
        </div>
      )}

      {showTocPanel && (
        <div className="px-4 py-3 bg-blue-50/60 border-b border-blue-200 text-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="font-bold text-slate-800">Table of Contents — Jump to Section</span>
            <button type="button" onClick={() => setShowTocPanel(false)} className="text-slate-500 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
            {doc.sections
              .filter((s) => s.enabled !== false)
              .map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectSection(s.id)}
                  className={`text-left px-2.5 py-1.5 rounded-lg border transition cursor-pointer flex items-center justify-between ${
                    s.id === activeSection?.id
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                  }`}
                >
                  <span className="truncate">{idx + 1}. {s.title}</span>
                  <span className="tabular-nums opacity-80 ml-2 shrink-0">{s.wordCount || 0}w</span>
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Optional AI Inline Action Bar */}
      {onTriggerSectionAI && (
        <div className="px-4 py-1.5 bg-white border-b border-slate-200 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-500 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            AI Section Assist:
          </span>
          {[
            { key: 'auto-write', label: 'Draft Section' },
            { key: 'continue', label: 'Continue Writing' },
            { key: 'natural-writing', label: 'Natural Flow' },
            { key: 'expand', label: 'Expand' },
            { key: 'shorten', label: 'Condense' },
          ].map((btn) => (
            <button
              key={btn.key}
              type="button"
              onClick={() => onTriggerSectionAI(btn.key as any)}
              className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 font-medium transition cursor-pointer"
            >
              {btn.label}
            </button>
          ))}
        </div>
      )}

      {/* Main Editable Page Canvas */}
      <div
        className={`flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-100/60`}
        style={{
          fontFamily: doc.metadata?.fontFamily || 'Georgia, serif',
          lineHeight: doc.metadata?.lineSpacing || '1.6',
        }}
      >
        <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-xl shadow-xs p-6 sm:p-10 min-h-[460px]">
          {doc.metadata?.headerText && (
            <div className="text-[11px] text-slate-400 text-right border-b border-slate-100 pb-2 mb-4">
              {doc.metadata.headerText}
            </div>
          )}

          <input
            type="text"
            value={activeSection?.title || ''}
            onChange={(e) => {
              const title = e.target.value;
              const updatedSections = doc.sections.map((s) => (s.id === activeSection?.id ? { ...s, title } : s));
              onUpdateDocument({ ...doc, sections: updatedSections }, true);
            }}
            className="w-full text-xl font-bold text-slate-900 border-b border-slate-200 pb-2 mb-4 focus:border-blue-500 focus:outline-hidden bg-transparent"
          />

          <EditorContent
            editor={editor}
            className="prose prose-slate max-w-none focus:outline-hidden min-h-[340px] [&_.ProseMirror]:outline-hidden [&_.ProseMirror]:min-h-[340px] [&_.ProseMirror_table]:border-collapse [&_.ProseMirror_table]:w-full [&_.ProseMirror_td]:border [&_.ProseMirror_td]:border-slate-300 [&_.ProseMirror_td]:p-2 [&_.ProseMirror_th]:border [&_.ProseMirror_th]:border-slate-300 [&_.ProseMirror_th]:bg-slate-100 [&_.ProseMirror_th]:p-2 [&_.ProseMirror_hr]:my-6 [&_.ProseMirror_hr]:border-dashed [&_.ProseMirror_hr]:border-blue-300"
          />

          {doc.footnotes && doc.footnotes.length > 0 && (
            <div className="mt-8 pt-4 border-t border-slate-200 space-y-1 text-xs text-slate-600">
              <div className="font-semibold text-slate-800">Footnotes</div>
              {doc.footnotes.map((fn) => (
                <div key={fn.id} className="flex items-start justify-between gap-2">
                  <span>
                    <strong>{fn.marker}</strong> {fn.text}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDocument({
                        ...doc,
                        footnotes: (doc.footnotes || []).filter((f) => f.id !== fn.id),
                      }, true)
                    }
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {doc.metadata?.footerText && (
            <div className="mt-8 pt-3 border-t border-slate-100 text-[11px] text-slate-400 flex items-center justify-between">
              <span>{doc.metadata.footerText}</span>
              {doc.metadata?.showPageNumbers !== false && <span>Section {activeSection?.order || 1}</span>}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Telemetry Strip */}
      <div className="px-4 py-2 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between text-xs text-slate-500">
        <div className="flex items-center gap-4 tabular-nums">
          <span>Section: {activeSection?.wordCount || 0} words</span>
          <span>Characters: {totalChars.toLocaleString()}</span>
          <span>Document Total: {totalWords.toLocaleString()} words</span>
        </div>
        <div className="flex items-center gap-2">
          <Check className="w-3.5 h-3.5 text-emerald-600" />
          <span>Sanitized Rich Text · Table & Symbol Ready</span>
        </div>
      </div>
    </div>
  );
};
