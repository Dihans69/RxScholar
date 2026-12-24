import React, { useEffect, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import { TextStyle, Color } from '@tiptap/extension-text-style';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import Placeholder from '@tiptap/extension-placeholder';
import DOMPurify from 'dompurify';
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  Quote,
  Highlighter,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Undo2,
  Redo2,
  Sigma,
  AlignLeft,
  AlignCenter,
} from 'lucide-react';

const SCIENTIFIC_SYMBOLS = [
  'α', 'β', 'γ', 'δ', 'Δ', 'Σ', 'μ', '±', '≥', '≤', '≈', '≠', '→', '⇌',
  '°C', 'µg/mL', 'mg/kg', 'IC₅₀', 'EC₅₀', 't₁/₂', 'Cmax', 'AUC₀₋∞', 'p < 0.05',
  'H₂O', 'CO₂', 'Na⁺', 'K⁺', 'Ca²⁺',
];

export function markdownishToSafeHtml(text: string): string {
  if (!text) return '<p></p>';
  if (/^\s*<[a-z][\s\S]*>/i.test(text.trim())) {
    return DOMPurify.sanitize(text);
  }
  const inlineFmt = (line: string) =>
    line
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');

  const blocks = text.split(/\n{2,}/).map((block) => {
    const b = block.trim();
    if (!b) return '';
    if (b.startsWith('#### ')) return `<h4>${inlineFmt(b.slice(5))}</h4>`;
    if (b.startsWith('### ')) return `<h3>${inlineFmt(b.slice(4))}</h3>`;
    if (b.startsWith('## ')) return `<h2>${inlineFmt(b.slice(3))}</h2>`;
    if (b.startsWith('# ')) return `<h1>${inlineFmt(b.slice(2))}</h1>`;
    const lines = b.split('\n');
    if (lines.every((l) => /^[-*]\s+/.test(l.trim()))) {
      return `<ul>${lines.map((l) => `<li>${inlineFmt(l.trim().replace(/^[-*]\s+/, ''))}</li>`).join('')}</ul>`;
    }
    if (lines.every((l) => /^\d+\.\s+/.test(l.trim()))) {
      return `<ol>${lines.map((l) => `<li>${inlineFmt(l.trim().replace(/^\d+\.\s+/, ''))}</li>`).join('')}</ol>`;
    }
    return `<p>${lines.map(inlineFmt).join('<br/>')}</p>`;
  });
  return DOMPurify.sanitize(blocks.filter(Boolean).join('') || '<p></p>');
}

interface NoteRichEditorProps {
  sectionId: string;
  initialContent: string;
  initialHtml?: string;
  placeholder?: string;
  readOnly?: boolean;
  onChange: (payload: { htmlContent: string; plainText: string }) => void;
  onSelectionText?: (selectedText: string) => void;
}

export const NoteRichEditor: React.FC<NoteRichEditorProps> = ({
  sectionId,
  initialContent,
  initialHtml,
  placeholder = 'Write or edit pharmacy study notes here...',
  readOnly = false,
  onChange,
  onSelectionText,
}) => {
  const [showSymbols, setShowSymbols] = useState(false);

  const editor = useEditor({
    editable: !readOnly,
    extensions: [
      StarterKit,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      Subscript,
      Superscript,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({ placeholder }),
    ],
    content: initialHtml ? DOMPurify.sanitize(initialHtml) : markdownishToSafeHtml(initialContent),
    onUpdate: ({ editor: ed }) => {
      onChange({
        htmlContent: DOMPurify.sanitize(ed.getHTML()),
        plainText: ed.getText({ blockSeparator: '\n\n' }),
      });
    },
    onSelectionUpdate: ({ editor: ed }) => {
      if (!onSelectionText) return;
      const { from, to } = ed.state.selection;
      if (to > from) {
        const text = ed.state.doc.textBetween(from, to, ' ').trim();
        onSelectionText(text);
      }
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!readOnly);
  }, [editor, readOnly]);

  useEffect(() => {
    if (!editor) return;
    const nextHtml = initialHtml ? DOMPurify.sanitize(initialHtml) : markdownishToSafeHtml(initialContent);
    if (editor.getHTML() !== nextHtml) {
      editor.commands.setContent(nextHtml, { emitUpdate: false });
    }
  }, [sectionId]); // Only reset cleanly on section switch

  if (!editor) return null;

  const btnCls = (active = false) =>
    `p-1.5 rounded-lg text-xs transition ${
      active
        ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
        : 'text-slate-300 hover:bg-slate-800 border border-transparent'
    }`;

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden">
      {!readOnly && (
        <div className="px-3 py-2 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={btnCls(editor.isActive('bold'))}
            title="Bold"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={btnCls(editor.isActive('italic'))}
            title="Italic"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleHighlight({ color: '#0f766e' }).run()}
            className={btnCls(editor.isActive('highlight'))}
            title="Highlight"
          >
            <Highlighter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleSubscript().run()}
            className={btnCls(editor.isActive('subscript'))}
            title="Subscript"
          >
            <SubscriptIcon className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleSuperscript().run()}
            className={btnCls(editor.isActive('superscript'))}
            title="Superscript"
          >
            <SuperscriptIcon className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-4 bg-slate-800 mx-1" />

          <button
            type="button"
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            className={`${btnCls(editor.isActive('heading', { level: 3 }))} px-2 font-bold`}
          >
            H3
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={btnCls(editor.isActive('bulletList'))}
            title="Bullet List"
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={btnCls(editor.isActive('orderedList'))}
            title="Numbered List"
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            className={btnCls(editor.isActive('blockquote'))}
            title="Blockquote"
          >
            <Quote className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().setTextAlign('left').run()}
            className={btnCls(editor.isActive({ textAlign: 'left' }))}
            title="Align Left"
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().setTextAlign('center').run()}
            className={btnCls(editor.isActive({ textAlign: 'center' }))}
            title="Align Center"
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-4 bg-slate-800 mx-1" />

          <button
            type="button"
            onClick={() => setShowSymbols(!showSymbols)}
            className={`${btnCls(showSymbols)} px-2 flex items-center gap-1`}
            title="Insert scientific symbol"
          >
            <Sigma className="w-3.5 h-3.5" />
            Symbols
          </button>

          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => editor.chain().focus().undo().run()}
              className={btnCls(false)}
              title="Undo"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().redo().run()}
              className={btnCls(false)}
              title="Redo"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {showSymbols && !readOnly && (
        <div className="px-3 py-2 bg-slate-900/90 border-b border-slate-800 flex flex-wrap gap-1.5">
          {SCIENTIFIC_SYMBOLS.map((sym) => (
            <button
              key={sym}
              type="button"
              onClick={() => editor.chain().focus().insertContent(sym).run()}
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-teal-500/20 border border-slate-700 text-xs font-mono text-teal-200"
            >
              {sym}
            </button>
          ))}
        </div>
      )}

      <div className="prose prose-invert prose-sm max-w-none p-4 [&_.ProseMirror]:outline-none [&_.ProseMirror]:min-h-[160px] text-slate-200 leading-relaxed">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
};
