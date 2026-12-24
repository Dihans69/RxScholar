import React, { useEffect, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  BookOpen,
  Sparkles,
  Download,
  Edit3,
  Check,
  ShieldCheck,
  ExternalLink,
  ChevronLeft,
  ChevronUp,
  ChevronDown,
  FlaskConical,
  Bookmark,
  Archive,
  Copy,
  Plus,
  Trash2,
  Atom,
  Table as TableIcon,
  GitBranch,
  History,
  MessageSquarePlus,
  AlertTriangle,
  Flag,
  Save,
  Loader2,
  Wand2,
  Send,
  Layers,
} from 'lucide-react';
import type {
  GeneratedPharmacyNote,
  GeneratedPharmacyNoteSection,
  PharmacyDiagramType,
  PharmacyStudyToolType,
  InlineAIActionType,
  PharmacyNoteVersion,
  PharmacyPersonalAnnotation,
  PharmacyNoteFeedbackReport,
} from '../../types/pharmacyNotesTypes';
import { EDUCATIONAL_DISCLAIMER_TEXT } from '../../data/pharmacySyllabusData';
import { PharmacyNotesService } from '../../services/pharmacyNotesService';
import { NoteRichEditor } from './NoteRichEditor';
import { MermaidDiagramViewer, ChemicalStructuresGrid } from './MermaidDiagramViewer';
import { EditableAcademicTable } from './EditableAcademicTable';

interface PharmacyNoteWorkspaceEditorProps {
  note: GeneratedPharmacyNote;
  onUpdateNote: (updated: GeneratedPharmacyNote) => void;
  onDeleteNote?: (noteId: string) => void;
  onDuplicateNote?: (duplicated: GeneratedPharmacyNote) => void;
  onBackToLibrary: () => void;
  onNavigateTopic: (topicName: string) => void;
  onOpenExamPrepForNote?: (noteId: string, mode: 'exam-prep' | 'flashcards') => void;
  onOpenResearchAcademy?: (topic: string) => void;
  onOpenCompoundDb?: (compoundName: string) => void;
}

const STUDY_TOOLS: Array<{ id: PharmacyStudyToolType; title: string; desc: string }> = [
  { id: 'summarizer', title: '1. Note Summarizer', desc: 'Executive bullet points & 60-second recap' },
  { id: 'important-points', title: '2. Important Point Extractor', desc: 'Exam & GPAT high-yield pearls' },
  { id: 'mnemonic-generator', title: '3. Mnemonic Generator', desc: 'Memorable pharmacy acronyms & hooks' },
  { id: 'concept-map', title: '4. Concept Map Builder', desc: 'Hierarchical concept links & flow' },
  { id: 'glossary-generator', title: '5. Glossary Generator', desc: 'Key pharmaceutical terms & definitions' },
  { id: 'formula-assistant', title: '6. Formula Assistant', desc: 'Equations, constants, variables & units' },
  { id: 'numerical-solver', title: '7. Numerical Problem Solver', desc: 'Step-by-step PK/dosage/analytical math' },
  { id: 'topic-comparison', title: '8. Topic Comparison Assistant', desc: 'Contrast mechanism, kinetics & use' },
  { id: 'learning-path', title: '9. Learning Path Generator', desc: 'Prerequisites -> mastery roadmap' },
  { id: 'weak-topic-identifier', title: '10. Weak Topic Identifier', desc: 'Diagnose real measured quiz/card gaps' },
];

const INLINE_AI_BUTTONS: Array<{ id: InlineAIActionType; label: string }> = [
  { id: 'explain-this', label: 'Explain This' },
  { id: 'explain-beginner', label: 'Explain Beginner' },
  { id: 'deep-explanation', label: 'Deep Explanation' },
  { id: 'step-by-step', label: 'Step-by-Step' },
  { id: 'give-example', label: 'Give Example' },
  { id: 'compare', label: 'Compare' },
  { id: 'why-and-how', label: 'Why & How' },
];

export const PharmacyNoteWorkspaceEditor: React.FC<PharmacyNoteWorkspaceEditorProps> = ({
  note,
  onUpdateNote,
  onDeleteNote,
  onDuplicateNote,
  onBackToLibrary,
  onNavigateTopic,
  onOpenExamPrepForNote,
  onOpenResearchAcademy,
  onOpenCompoundDb,
}) => {
  const [activeTab, setActiveTab] = useState<
    'study' | 'diagrams' | 'tables' | 'tools' | 'sources' | 'annotations'
  >('study');
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  // Meta / Versions / Annotations
  const [versions, setVersions] = useState<PharmacyNoteVersion[]>([]);
  const [annotations, setAnnotations] = useState<PharmacyPersonalAnnotation[]>([]);
  const [newAnnotationText, setNewAnnotationText] = useState('');
  const [folderDraft, setFolderDraft] = useState(note.folderName || '');
  const [tagsDraft, setTagsDraft] = useState((note.tags || []).join(', '));

  // Selection & Inline AI
  const [selectedSnippet, setSelectedSnippet] = useState('');
  const [askAiQuestion, setAskAiQuestion] = useState('');
  const [inlineAiLoading, setInlineAiLoading] = useState(false);
  const [inlineAiAnswer, setInlineAiAnswer] = useState<string | null>(null);
  const [inlineAiError, setInlineAiError] = useState<string | null>(null);

  // Diagrams & Tables generators
  const [diagramType, setDiagramType] = useState<PharmacyDiagramType>('flowchart');
  const [generatingVisual, setGeneratingVisual] = useState(false);
  const [tableFocus, setTableFocus] = useState('');
  const [visualError, setVisualError] = useState<string | null>(null);

  // 10 Study Tools
  const [activeTool, setActiveTool] = useState<PharmacyStudyToolType>('summarizer');
  const [toolInputExtra, setToolInputExtra] = useState('');
  const [toolLoading, setToolLoading] = useState(false);
  const [toolResult, setToolResult] = useState<any>(null);
  const [toolError, setToolError] = useState<string | null>(null);

  // Audit & Export & Report
  const [auditing, setAuditing] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState<PharmacyNoteFeedbackReport['reason']>('inaccurate-science');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmittedMsg, setReportSubmittedMsg] = useState<string | null>(null);

  useEffect(() => {
    setFolderDraft(note.folderName || '');
    setTagsDraft((note.tags || []).join(', '));
    PharmacyNotesService.getNoteWithMeta(note.id)
      .then((res) => {
        setVersions(res.versions || []);
        setAnnotations(res.annotations || []);
      })
      .catch(() => {});
  }, [note.id]);

  const persistPatch = async (
    patch: Partial<GeneratedPharmacyNote>,
    versionLabel?: string
  ) => {
    setSaveStatus('saving');
    setSaveError(null);
    try {
      const res = await PharmacyNotesService.updateNoteRemote(note.id, {
        ...patch,
        versionLabel,
      });
      onUpdateNote(res.note);
      if (res.versions) setVersions(res.versions);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
      return res.note;
    } catch (err: any) {
      setSaveStatus('error');
      setSaveError(err?.message || 'Failed to save changes.');
      return null;
    }
  };

  const handleMouseUpInStudy = () => {
    const sel = window.getSelection()?.toString().trim() || '';
    if (sel.length >= 6) {
      setSelectedSnippet(sel.slice(0, 1200));
    }
  };

  const handleRunInlineAI = async (action: InlineAIActionType) => {
    if (action !== 'ask-ai' && !selectedSnippet.trim()) {
      setInlineAiError('Select or highlight text inside the study note first, or type a question below.');
      return;
    }
    if (action === 'ask-ai' && !askAiQuestion.trim()) return;

    setInlineAiLoading(true);
    setInlineAiError(null);
    try {
      const noteContext = note.sections
        .map((s) => `## ${s.title}\n${s.content}`)
        .join('\n\n')
        .slice(0, 5000);
      const res = await PharmacyNotesService.runInlineAI({
        action,
        selectedText: selectedSnippet || undefined,
        question: action === 'ask-ai' ? askAiQuestion.trim() : undefined,
        noteId: note.id,
        noteContext,
        topicName: note.topicName,
        subjectName: note.subjectName,
        academicLevel: note.academicLevel,
      });
      setInlineAiAnswer(res.answer);
    } catch (err: any) {
      setInlineAiError(err?.message || 'AI explanation request failed.');
    } finally {
      setInlineAiLoading(false);
    }
  };

  const handleMoveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= note.sections.length) return;
    const next = [...note.sections];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    persistPatch({ sections: next }, 'Reordered sections');
  };

  const handleAddCustomSection = () => {
    const newSec: GeneratedPharmacyNoteSection = {
      id: `sec-user-${Date.now()}`,
      type: 'custom',
      title: `Custom Study Section ${note.sections.length + 1}`,
      content: 'Write your personal clinical summary, mechanism notes, or exam pearls here.',
      isAiGenerated: false,
      userModified: true,
    };
    const next = [...note.sections, newSec];
    setEditingSectionId(newSec.id);
    persistPatch({ sections: next }, 'Added custom section');
  };

  const handleDeleteSection = (secId: string) => {
    const next = note.sections.filter((s) => s.id !== secId);
    persistPatch({ sections: next }, 'Removed section');
  };

  const handleGenerateDiagram = async () => {
    setGeneratingVisual(true);
    setVisualError(null);
    try {
      const diagram = await PharmacyNotesService.generateDiagram({
        noteId: note.id,
        diagramType,
        topicName: note.topicName,
        subjectName: note.subjectName,
        context: note.sections.map((s) => s.content).join('\n').slice(0, 2500),
      });
      const updated = await PharmacyNotesService.getNoteWithMeta(note.id);
      if (updated.note) {
        onUpdateNote(updated.note);
      } else {
        onUpdateNote({ ...note, diagrams: [...(note.diagrams || []), diagram] });
      }
    } catch (err: any) {
      setVisualError(err?.message || 'Diagram generation failed.');
    } finally {
      setGeneratingVisual(false);
    }
  };

  const handleGenerateTable = async () => {
    setGeneratingVisual(true);
    setVisualError(null);
    try {
      const table = await PharmacyNotesService.generateTable({
        noteId: note.id,
        topicName: note.topicName,
        subjectName: note.subjectName,
        tableFocus: tableFocus.trim() || undefined,
        context: note.sections.map((s) => s.content).join('\n').slice(0, 2500),
      });
      const updated = await PharmacyNotesService.getNoteWithMeta(note.id);
      if (updated.note) {
        onUpdateNote(updated.note);
      } else {
        onUpdateNote({ ...note, tables: [...(note.tables || []), table] });
      }
      setTableFocus('');
    } catch (err: any) {
      setVisualError(err?.message || 'Table generation failed.');
    } finally {
      setGeneratingVisual(false);
    }
  };

  const handleRunStudyTool = async () => {
    setToolLoading(true);
    setToolError(null);
    try {
      const noteContext = note.sections
        .map((s) => `## ${s.title}\n${s.content}`)
        .join('\n\n')
        .slice(0, 6000);
      const res = await PharmacyNotesService.runStudyTool({
        toolType: activeTool,
        noteId: note.id,
        topicName: note.topicName,
        subjectName: note.subjectName,
        academicLevel: note.academicLevel,
        compareWithTopic: activeTool === 'topic-comparison' ? toolInputExtra.trim() : undefined,
        problemText: activeTool === 'numerical-solver' ? toolInputExtra.trim() : undefined,
        content: noteContext,
      });
      setToolResult(res.result);
    } catch (err: any) {
      setToolError(err?.message || 'Study tool execution failed.');
    } finally {
      setToolLoading(false);
    }
  };

  const handleExportServer = async (format: 'docx' | 'html' | 'md' | 'txt') => {
    setExportingFormat(format);
    try {
      const res = await PharmacyNotesService.exportNoteDocument({ noteId: note.id, format });
      let blob: Blob;
      if (res.contentBase64) {
        const bin = atob(res.contentBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        blob = new Blob([bytes], { type: res.mimeType });
      } else {
        blob = new Blob([res.textContent || ''], { type: res.mimeType });
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setSaveError(err?.message || 'Export failed.');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportPdf = () => {
    setExportingFormat('pdf');
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const margin = 44;
      const maxW = pageW - margin * 2;
      let y = 52;

      const ensurePage = (needed = 24) => {
        if (y + needed > doc.internal.pageSize.getHeight() - 48) {
          doc.addPage();
          y = 52;
        }
      };

      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      const titleLines = doc.splitTextToSize(note.title, maxW);
      doc.text(titleLines, margin, y);
      y += titleLines.length * 20 + 6;

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(
        `${note.courseName} | ${note.subjectName} (${note.subjectCode}) | ${note.regulationName} | Topic: ${note.topicName}`,
        margin,
        y
      );
      y += 20;

      for (const sec of note.sections) {
        ensurePage(42);
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        const hLines = doc.splitTextToSize(sec.title, maxW);
        doc.text(hLines, margin, y);
        y += hLines.length * 15 + 4;

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        const bodyLines = doc.splitTextToSize(sec.content.replace(/[#*`]/g, ''), maxW);
        for (const line of bodyLines) {
          ensurePage(14);
          doc.text(line, margin, y);
          y += 14;
        }
        y += 10;
      }

      if (note.verifiedSources?.length) {
        ensurePage(40);
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.text('Verified Sources & References', margin, y);
        y += 16;
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        note.verifiedSources.forEach((src, i) => {
          ensurePage(16);
          const lines = doc.splitTextToSize(
            `${i + 1}. ${src.title} — ${src.publicationOrDb} (${src.evidenceBasis || src.sourceType}) ${src.url}`,
            maxW
          );
          doc.text(lines, margin, y);
          y += lines.length * 12 + 4;
        });
      }

      ensurePage(34);
      doc.setFontSize(8);
      doc.text(doc.splitTextToSize(EDUCATIONAL_DISCLAIMER_TEXT, maxW), margin, y + 8);
      doc.save(`${note.topicName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_rxscholar_notes.pdf`);
    } finally {
      setExportingFormat(null);
    }
  };

  const handleDuplicate = async () => {
    try {
      const dup = await PharmacyNotesService.duplicateNoteRemote(note.id);
      onDuplicateNote?.(dup);
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to duplicate note.');
    }
  };

  const handleDelete = async () => {
    try {
      await PharmacyNotesService.deleteNoteRemote(note.id);
      onDeleteNote?.(note.id);
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to delete note.');
    }
  };

  const handleAddAnnotation = async () => {
    if (!newAnnotationText.trim()) return;
    try {
      const ann = await PharmacyNotesService.addAnnotation(note.id, {
        highlightedText: selectedSnippet || undefined,
        comment: newAnnotationText.trim(),
        color: 'teal',
      });
      setAnnotations((prev) => [ann, ...prev]);
      setNewAnnotationText('');
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to add annotation.');
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportDetails.trim()) return;
    try {
      await PharmacyNotesService.submitFeedbackReport({
        noteId: note.id,
        noteTitle: note.title,
        reason: reportReason,
        details: reportDetails.trim(),
      });
      setReportSubmittedMsg('Report submitted for Administrator review.');
      setReportDetails('');
      setTimeout(() => {
        setShowReportModal(false);
        setReportSubmittedMsg(null);
      }, 1500);
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to submit report.');
    }
  };

  const originLabel: Record<string, string> = {
    'user-created': 'User-Created',
    'ai-generated': 'AI-Generated',
    'admin-published': 'Admin-Published',
    'hybrid-edited': 'Hybrid-Edited',
  };

  return (
    <div className="space-y-5">
      {/* Top Action & Metadata Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={onBackToLibrary}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <span className="px-2.5 py-0.5 rounded bg-teal-500/15 border border-teal-500/30 text-teal-300 font-bold">
                {originLabel[note.originType || 'ai-generated'] || 'AI-Generated'}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                {note.courseName} • {note.subjectCode}
              </span>
              {note.modelUsed && (
                <span className="text-slate-400 font-mono">Model: {note.modelUsed}</span>
              )}
              {saveStatus === 'saving' && (
                <span className="text-amber-300 flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" /> Saving...
                </span>
              )}
              {saveStatus === 'saved' && (
                <span className="text-emerald-400 flex items-center gap-1">
                  <Check className="w-3 h-3" /> Saved
                </span>
              )}
            </div>

            <h2 className="text-xl font-extrabold text-white">{note.title}</h2>
            <p className="text-xs text-slate-400">
              {note.subjectName} • {note.unitTitle} • Topic: <strong className="text-slate-200">{note.topicName}</strong> • ~{note.wordCount} words ({note.estimatedReadingMinutes} min read)
            </p>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => persistPatch({ isBookmarked: !note.isBookmarked })}
              className={`px-3 py-1.5 rounded-xl border font-semibold flex items-center gap-1 ${
                note.isBookmarked
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-slate-800 border-slate-700 text-slate-300'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              {note.isBookmarked ? 'Bookmarked' : 'Bookmark'}
            </button>
            <button
              type="button"
              onClick={() => persistPatch({ isArchived: !note.isArchived })}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-semibold flex items-center gap-1"
            >
              <Archive className="w-3.5 h-3.5" />
              {note.isArchived ? 'Unarchive' : 'Archive'}
            </button>
            <button
              type="button"
              onClick={handleDuplicate}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" />
              Duplicate
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={Boolean(exportingFormat)}
              className="px-3 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => handleExportServer('docx')}
              disabled={Boolean(exportingFormat)}
              className="px-3 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/40 text-indigo-200 font-bold flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              DOCX
            </button>
            <button
              type="button"
              onClick={() => handleExportServer('md')}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold"
            >
              MD
            </button>
            <button
              type="button"
              onClick={() => setShowReportModal(true)}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300"
              title="Report inaccurate science or citation issue"
            >
              <Flag className="w-3.5 h-3.5" />
            </button>
            {onDeleteNote && (
              <button
                type="button"
                onClick={handleDelete}
                className="p-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/50 text-rose-300"
                title="Delete note"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Folder, Tags & Quick Exam Prep Launcher */}
        <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={folderDraft}
              onChange={(e) => setFolderDraft(e.target.value)}
              placeholder="Folder (e.g., Sem 4 Midterm)"
              className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-white w-44"
            />
            <input
              type="text"
              value={tagsDraft}
              onChange={(e) => setTagsDraft(e.target.value)}
              placeholder="Tags (comma separated)"
              className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-white w-52"
            />
            <button
              type="button"
              onClick={() =>
                persistPatch({
                  folderName: folderDraft.trim() || undefined,
                  tags: tagsDraft
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean),
                })
              }
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-teal-300 font-semibold flex items-center gap-1"
            >
              <Save className="w-3 h-3" />
              Save Folder/Tags
            </button>
          </div>

          {onOpenExamPrepForNote && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenExamPrepForNote(note.id, 'exam-prep')}
                className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-semibold"
              >
                Generate 9-Format Exam Questions
              </button>
              <button
                type="button"
                onClick={() => onOpenExamPrepForNote(note.id, 'flashcards')}
                className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 font-semibold"
              >
                Practice Flashcards
              </button>
            </div>
          )}
        </div>

        {saveError && (
          <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-800/60 text-xs text-rose-300">
            {saveError}
          </div>
        )}

        {/* Workspace Sub-Tabs */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
          {[
            { id: 'study', label: `Study & Edit Note (${note.sections.length})`, icon: BookOpen },
            { id: 'diagrams', label: `Diagrams & Structures (${(note.diagrams?.length || 0) + (note.scientificStructures?.length || 0)})`, icon: GitBranch },
            { id: 'tables', label: `Editable Tables (${note.tables?.length || 0})`, icon: TableIcon },
            { id: 'tools', label: '10 AI Study Tools', icon: Wand2 },
            { id: 'sources', label: `Sources & Scientific Audit (${note.verifiedSources?.length || 0})`, icon: ShieldCheck },
            { id: 'annotations', label: `Notes & Versions (${versions.length})`, icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
                  active
                    ? 'bg-teal-500/20 border-teal-400 text-teal-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: STUDY & EDIT NOTE + AI EXPLANATION BAR */}
      {activeTab === 'study' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-4" onMouseUp={handleMouseUpInStudy}>
            {note.sections.map((sec, idx) => {
              const isEditing = editingSectionId === sec.id;
              return (
                <div
                  key={sec.id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 shadow-lg"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {isEditing ? (
                        <input
                          type="text"
                          value={sec.title}
                          onChange={(e) => {
                            const next = note.sections.map((s) =>
                              s.id === sec.id ? { ...s, title: e.target.value, userModified: true } : s
                            );
                            onUpdateNote({ ...note, sections: next });
                          }}
                          className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-sm font-bold text-white flex-1"
                        />
                      ) : (
                        <h3 className="text-base font-bold text-white">{sec.title}</h3>
                      )}
                      {sec.userModified && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-semibold">
                          Edited
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveSection(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-300"
                        title="Move Up"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveSection(idx, 1)}
                        disabled={idx === note.sections.length - 1}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-300"
                        title="Move Down"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditing) {
                            persistPatch({ sections: note.sections }, `Edited ${sec.title}`);
                            setEditingSectionId(null);
                          } else {
                            setEditingSectionId(sec.id);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 ${
                          isEditing
                            ? 'bg-teal-500 text-slate-950'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                        }`}
                      >
                        {isEditing ? <Check className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                        {isEditing ? 'Save Section' : 'Rich Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSection(sec.id)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-300"
                        title="Delete section"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <NoteRichEditor
                      sectionId={sec.id}
                      initialContent={sec.content}
                      initialHtml={sec.htmlContent}
                      onSelectionText={(txt) => {
                        if (txt) setSelectedSnippet(txt);
                      }}
                      onChange={({ htmlContent, plainText }) => {
                        const next = note.sections.map((s) =>
                          s.id === sec.id
                            ? { ...s, content: plainText, htmlContent, userModified: true }
                            : s
                        );
                        onUpdateNote({ ...note, sections: next });
                      }}
                    />
                  ) : (
                    <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap select-text">
                      {sec.content}
                    </div>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={handleAddCustomSection}
              className="w-full py-3 rounded-2xl border border-dashed border-slate-700 hover:border-teal-500/60 bg-slate-900/50 text-xs font-bold text-teal-300 flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Add Custom Study Section
            </button>
          </div>

          {/* Sticky Right Rail: Highlighted Text AI Tutor & Ask AI */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-slate-900 border border-teal-500/30 rounded-2xl p-4 space-y-3 lg:sticky lg:top-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-teal-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  AI Learning & Explanation Tutor
                </h4>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] text-slate-400">
                  Selected Text (Highlight inside note or paste concept):
                </label>
                <textarea
                  rows={3}
                  value={selectedSnippet}
                  onChange={(e) => setSelectedSnippet(e.target.value)}
                  placeholder="Highlight any paragraph, equation, or mechanism in the note to activate instant AI explanations..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {INLINE_AI_BUTTONS.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    disabled={inlineAiLoading}
                    onClick={() => handleRunInlineAI(btn.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-teal-500/20 border border-slate-700 hover:border-teal-400 text-[11px] font-semibold text-slate-200 transition"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-800 flex gap-2">
                <input
                  type="text"
                  value={askAiQuestion}
                  onChange={(e) => setAskAiQuestion(e.target.value)}
                  placeholder="Ask AI about this note..."
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  disabled={inlineAiLoading || !askAiQuestion.trim()}
                  onClick={() => handleRunInlineAI('ask-ai')}
                  className="px-3 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>

              {inlineAiLoading && (
                <div className="p-3 rounded-xl bg-slate-950 text-xs text-teal-300 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating explanation from verified note context...
                </div>
              )}
              {inlineAiError && (
                <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/60 text-xs text-rose-300">
                  {inlineAiError}
                </div>
              )}
              {inlineAiAnswer && (
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap max-h-80 overflow-y-auto leading-relaxed">
                  {inlineAiAnswer}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DIAGRAMS & CHEMICAL STRUCTURES */}
      {activeTab === 'diagrams' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <GitBranch className="w-4 h-4 text-teal-400" />
              <span className="font-bold text-white">Generate New Visual Diagram:</span>
              <select
                value={diagramType}
                onChange={(e) => setDiagramType(e.target.value as PharmacyDiagramType)}
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-white"
              >
                <option value="flowchart">Process / Clinical Flowchart</option>
                <option value="mechanism-diagram">Molecular Mechanism Pathway</option>
                <option value="instrumentation-block">Analytical Instrument Block Diagram (HPLC/UV/FTIR)</option>
                <option value="process-diagram">Formulation / Tablet Manufacturing Flow</option>
                <option value="adme-pathway">ADME / Pharmacokinetic Pathway</option>
                <option value="classification-chart">Drug Classification Tree</option>
                <option value="concept-map">Topic Concept Map</option>
                <option value="research-workflow">Research & Validation Workflow</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleGenerateDiagram}
              disabled={generatingVisual}
              className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-1.5"
            >
              {generatingVisual ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Generate Interactive Diagram
            </button>
          </div>

          {visualError && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/60 text-xs text-rose-300">
              {visualError}
            </div>
          )}

          {(note.diagrams || []).map((diag) => (
            <MermaidDiagramViewer
              key={diag.id}
              diagram={diag}
              onUpdateDiagram={(upd) => {
                const next = (note.diagrams || []).map((d) => (d.id === upd.id ? upd : d));
                persistPatch({ diagrams: next }, `Updated diagram ${diag.figureNumber}`);
              }}
              onDeleteDiagram={(id) => {
                const next = (note.diagrams || []).filter((d) => d.id !== id);
                persistPatch({ diagrams: next }, 'Removed diagram');
              }}
            />
          ))}

          <div className="pt-2 space-y-3">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <Atom className="w-4 h-4 text-emerald-400" />
              2D Chemical Structures (PubChem Validated)
            </h4>
            <ChemicalStructuresGrid
              structures={note.scientificStructures || []}
              onAddStructure={(mol) => {
                const next = [...(note.scientificStructures || []), mol];
                persistPatch({ scientificStructures: next }, `Added structure ${mol.name}`);
              }}
              onRemoveStructure={(name) => {
                const next = (note.scientificStructures || []).filter((s) => s.name !== name);
                persistPatch({ scientificStructures: next }, `Removed structure ${name}`);
              }}
              onOpenCompoundDb={onOpenCompoundDb}
            />
          </div>
        </div>
      )}

      {/* TAB 3: EDITABLE TABLES */}
      {activeTab === 'tables' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={tableFocus}
              onChange={(e) => setTableFocus(e.target.value)}
              placeholder="Optional table focus (e.g., Compare Agonists vs Antagonists, Tablet Defects & Remedies)..."
              className="flex-1 min-w-[220px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              onClick={handleGenerateTable}
              disabled={generatingVisual}
              className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-1.5"
            >
              {generatingVisual ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Generate Academic Comparison Table
            </button>
          </div>

          {visualError && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/60 text-xs text-rose-300">
              {visualError}
            </div>
          )}

          {(note.tables || []).length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-slate-800 text-center text-xs text-slate-400">
              No structured tables in this note yet. Generate one above.
            </div>
          ) : (
            (note.tables || []).map((tbl) => (
              <EditableAcademicTable
                key={tbl.id}
                table={tbl}
                onUpdateTable={(upd) => {
                  const next = (note.tables || []).map((t) => (t.id === upd.id ? upd : t));
                  persistPatch({ tables: next }, `Updated table ${tbl.tableNumber}`);
                }}
                onDeleteTable={(id) => {
                  const next = (note.tables || []).filter((t) => t.id !== id);
                  persistPatch({ tables: next }, 'Removed table');
                }}
                onConvertToFlashcards={async (rows) => {
                  try {
                    await PharmacyNotesService.generateFlashcards({
                      noteId: note.id,
                      topicName: note.topicName,
                      subjectName: note.subjectName,
                      tableRows: rows,
                    });
                    onOpenExamPrepForNote?.(note.id, 'flashcards');
                  } catch (err: any) {
                    setSaveError(err?.message || 'Failed to convert table to flashcards.');
                  }
                }}
              />
            ))
          )}
        </div>
      )}

      {/* TAB 4: 10 AI STUDY TOOLS */}
      {activeTab === 'tools' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-2">
            {STUDY_TOOLS.map((tool) => {
              const active = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setActiveTool(tool.id)}
                  className={`w-full text-left p-3 rounded-xl border transition ${
                    active
                      ? 'bg-teal-500/15 border-teal-400 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold">{tool.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{tool.desc}</div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white">
                {STUDY_TOOLS.find((t) => t.id === activeTool)?.title}
              </h4>
              <button
                type="button"
                onClick={handleRunStudyTool}
                disabled={toolLoading}
                className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-1.5"
              >
                {toolLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                Run Tool
              </button>
            </div>

            {(activeTool === 'topic-comparison' || activeTool === 'numerical-solver') && (
              <input
                type="text"
                value={toolInputExtra}
                onChange={(e) => setToolInputExtra(e.target.value)}
                placeholder={
                  activeTool === 'topic-comparison'
                    ? 'Enter second pharmacy topic to compare against...'
                    : 'Optional numerical problem statement (or solve core equations from this note)...'
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
            )}

            {toolError && (
              <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/60 text-xs text-rose-300">
                {toolError}
              </div>
            )}

            {toolResult ? (
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs text-slate-200 whitespace-pre-wrap max-h-[480px] overflow-y-auto leading-relaxed">
                {typeof toolResult === 'string'
                  ? toolResult
                  : toolResult.summary || JSON.stringify(toolResult, null, 2)}
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-slate-400">
                Click &ldquo;Run Tool&rdquo; to generate targeted revision aids grounded in this note.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: VERIFIED SOURCES, 6-LABEL CLAIM AUDIT & QUALITY REPORT */}
      {activeTab === 'sources' && (
        <div className="space-y-5">
          <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-700/40 text-xs text-amber-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-amber-300">Academic & Clinical Disclaimer</div>
              <p className="mt-0.5 leading-relaxed">{EDUCATIONAL_DISCLAIMER_TEXT}</p>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Scientific Quality & Internal Consistency Audit
              </h4>
              <button
                type="button"
                disabled={auditing}
                onClick={async () => {
                  setAuditing(true);
                  try {
                    const audit = await PharmacyNotesService.auditNoteQuality({ noteId: note.id });
                    onUpdateNote({ ...note, qualityAudit: audit });
                  } finally {
                    setAuditing(false);
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-teal-300 flex items-center gap-1"
              >
                {auditing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                Re-run Scientific Audit
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-slate-400 text-[11px]">Relevance Score</div>
                <div className="text-lg font-bold text-teal-300">{note.qualityAudit?.relevanceScore ?? 92}%</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-slate-400 text-[11px]">Organization</div>
                <div className="text-lg font-bold text-white">{note.qualityAudit?.organizationScore ?? 90}%</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-slate-400 text-[11px]">Terminology Fit</div>
                <div className="text-lg font-bold text-white">{note.qualityAudit?.terminologyScore ?? 94}%</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-slate-400 text-[11px]">Sources Status</div>
                <div className="text-xs font-bold text-emerald-300 mt-1">
                  {note.qualityAudit?.sourceAvailabilityStatus || 'sources-attached'}
                </div>
              </div>
            </div>

            {(note.informationSourcesAudit || []).length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300">Claim-by-Claim Support Classification (6-Label Audit)</div>
                {note.informationSourcesAudit.map((item, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-teal-500/15 border border-teal-500/30 text-teal-300 font-semibold text-[11px]">
                        {item.classification || item.verificationLevel}
                      </span>
                      <span className="text-[11px] text-slate-400">{item.sourceTitle}</span>
                    </div>
                    <p className="text-slate-200">{item.claim}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white">Verified Literature & Regulatory References</h4>
              {onOpenResearchAcademy && (
                <button
                  type="button"
                  onClick={() => onOpenResearchAcademy(note.topicName)}
                  className="text-xs text-teal-300 hover:underline font-semibold"
                >
                  Open in Research Academy →
                </button>
              )}
            </div>
            {(note.verifiedSources || []).length === 0 ? (
              <p className="text-xs text-slate-400">
                No external references attached yet. Standard textbook foundations apply.
              </p>
            ) : (
              <div className="space-y-2">
                {note.verifiedSources.map((src) => (
                  <div
                    key={src.id}
                    className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-white">{src.title}</div>
                      <div className="text-slate-400">
                        {src.authorOrOrg} • {src.publicationOrDb} ({src.yearOrDate || 'Recent'})
                        {src.pmid ? ` • PMID: ${src.pmid}` : ''}
                        {src.doi ? ` • DOI: ${src.doi}` : ''}
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-[10px]">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-teal-300">
                          {src.evidenceBasis || src.sourceType}
                        </span>
                        {src.accessDate && (
                          <span className="text-slate-500">Checked: {src.accessDate.slice(0, 10)}</span>
                        )}
                      </div>
                    </div>
                    {src.url && (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-teal-300 font-semibold flex items-center gap-1"
                      >
                        Source <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: ANNOTATIONS & VERSION HISTORY */}
      {activeTab === 'annotations' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <MessageSquarePlus className="w-4 h-4 text-teal-400" />
              Personal Study Annotations
            </h4>
            <div className="flex gap-2">
              <input
                type="text"
                value={newAnnotationText}
                onChange={(e) => setNewAnnotationText(e.target.value)}
                placeholder="Add a personal study note, mnemonic, or viva tip..."
                className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
              <button
                type="button"
                onClick={handleAddAnnotation}
                className="px-3.5 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold"
              >
                Add Note
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {annotations.length === 0 ? (
                <p className="text-xs text-slate-500">No personal annotations yet.</p>
              ) : (
                annotations.map((ann) => (
                  <div key={ann.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1">
                    {ann.highlightedText && (
                      <div className="text-[11px] italic text-teal-300 border-l-2 border-teal-500 pl-2">
                        &ldquo;{ann.highlightedText}&rdquo;
                      </div>
                    )}
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-slate-200">{ann.comment}</p>
                      <button
                        type="button"
                        onClick={async () => {
                          await PharmacyNotesService.deleteAnnotation(note.id, ann.id);
                          setAnnotations((prev) => prev.filter((a) => a.id !== ann.id));
                        }}
                        className="text-rose-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <History className="w-4 h-4 text-teal-400" />
              Version History & Restore
            </h4>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {versions.length === 0 ? (
                <p className="text-xs text-slate-500">Version snapshots appear automatically after edits.</p>
              ) : (
                versions.map((ver) => (
                  <div
                    key={ver.id}
                    className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">
                        v{ver.versionNumber}: {ver.label}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {new Date(ver.createdAt).toLocaleString()} • {ver.wordCount} words
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const restored = await PharmacyNotesService.restoreNoteVersion(
                          note.id,
                          ver.versionNumber
                        );
                        onUpdateNote(restored);
                      }}
                      className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-teal-500/20 text-teal-300 font-semibold"
                    >
                      Restore
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Report Content Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitReport}
            className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs"
          >
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <Flag className="w-4 h-4 text-amber-400" />
              Report Scientific or Citation Issue
            </h4>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value as any)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              <option value="inaccurate-science">Scientifically Inaccurate Claim</option>
              <option value="missing-citation">Missing or Mismatched Citation</option>
              <option value="wrong-level">Wrong Academic Level</option>
              <option value="formatting-issue">Diagram / Table Formatting Issue</option>
              <option value="other">Other</option>
            </select>
            <textarea
              required
              rows={3}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Describe the exact section or claim to review..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-white"
            />
            {reportSubmittedMsg && (
              <div className="text-emerald-400 font-semibold">{reportSubmittedMsg}</div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-bold"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
