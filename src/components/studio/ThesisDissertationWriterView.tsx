import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Combine,
  GraduationCap,
  MessageSquare,
  Plus,
  Trash2,
} from 'lucide-react';
import type { DocumentSection, DocumentSubsection, RxDocument } from '../../types/writingStudioTypes';
import { countWordsFromText } from '../../utils/citationFormatter';

interface ThesisDissertationWriterViewProps {
  document: RxDocument;
  onUpdateDocument: (updated: RxDocument) => void;
  onOpenRichEditor: (sectionId?: string) => void;
}

export const ThesisDissertationWriterView: React.FC<ThesisDissertationWriterViewProps> = ({
  document,
  onUpdateDocument,
  onOpenRichEditor,
}) => {
  const [selectedId, setSelectedId] = useState(document.sections[0]?.id || '');
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmMerge, setConfirmMerge] = useState(false);

  const selected = useMemo(
    () => document.sections.find((s) => s.id === selectedId) || document.sections[0],
    [document.sections, selectedId]
  );

  const totalWords = document.sections.reduce((sum, s) => sum + (s.wordCount || 0), 0);
  const totalTarget = document.sections.reduce((sum, s) => sum + (s.targetWords || 500), 0);
  const completedCount = document.sections.filter((s) => s.status === 'complete').length;

  const updateSections = (next: DocumentSection[]) => {
    const ordered = next.map((s, idx) => ({ ...s, order: idx + 1 }));
    onUpdateDocument({
      ...document,
      sections: ordered,
      targetWords: ordered.reduce((sum, s) => sum + (s.wordCount || 0), 0),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleMove = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= document.sections.length) return;
    const copy = [...document.sections];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    updateSections(copy);
  };

  const handleAddChapter = () => {
    const id = `ch_custom_${Date.now()}`;
    const newSec: DocumentSection = {
      id,
      title: `Chapter ${document.sections.length + 1}: New Thesis Chapter`,
      content: '',
      order: document.sections.length + 1,
      originType: 'user-provided',
      status: 'not-started',
      targetWords: 1000,
      enabled: true,
      subsections: [],
      wordCount: 0,
      isCustomUserSection: true,
    };
    updateSections([...document.sections, newSec]);
    setSelectedId(id);
  };

  const handleAddSubsection = () => {
    if (!selected) return;
    const sub: DocumentSubsection = {
      id: `sub_${Date.now()}`,
      title: `${selected.subsections?.length ? `${selected.subsections.length + 1}. ` : '1. '}New Subsection`,
      content: '',
      order: (selected.subsections?.length || 0) + 1,
      wordCount: 0,
    };
    updateSections(
      document.sections.map((s) =>
        s.id === selected.id ? { ...s, subsections: [...(s.subsections || []), sub] } : s
      )
    );
  };

  const handleMergeAllChapters = () => {
    const mergedText = document.sections
      .filter((s) => s.enabled !== false)
      .map((s) => {
        const subs = (s.subsections || []).map((sb) => `### ${sb.title}\n${sb.content}`).join('\n\n');
        return `# ${s.title}\n\n${s.content}${subs ? `\n\n${subs}` : ''}`;
      })
      .join('\n\n---\n\n');

    onUpdateDocument({
      ...document,
      rawMarkdownContent: mergedText,
      updatedAt: new Date().toISOString(),
    });
    setConfirmMerge(false);
    setNotice(`Merged ${document.sections.length} chapters (${countWordsFromText(mergedText)} words) into master compiled draft.`);
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold text-indigo-700 uppercase tracking-wide flex items-center gap-1.5">
            <GraduationCap className="w-4 h-4" />
            Thesis & Dissertation Chapter Architecture
          </div>
          <h2 className="text-xl font-bold text-slate-900 font-serif mt-0.5">{document.title}</h2>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {document.sections.length} Chapters · {completedCount} Complete · {totalWords.toLocaleString()} / {totalTarget.toLocaleString()} target words
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAddChapter}
            className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Chapter
          </button>
          {confirmMerge ? (
            <div className="flex items-center gap-1.5 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-xl text-xs">
              <span className="font-semibold text-blue-900">Compile all chapters into master manuscript?</span>
              <button type="button" onClick={handleMergeAllChapters} className="px-2 py-1 bg-blue-600 text-white rounded-lg font-semibold cursor-pointer">
                Confirm
              </button>
              <button type="button" onClick={() => setConfirmMerge(false)} className="px-2 py-1 bg-white border border-slate-300 rounded-lg cursor-pointer">
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmMerge(true)}
              className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Combine className="w-3.5 h-3.5" />
              Compile Master Thesis
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Chapter List with Reorder */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-4 border border-slate-200 space-y-2 max-h-[680px] overflow-y-auto">
          {document.sections.map((sec, idx) => (
            <div
              key={sec.id}
              onClick={() => setSelectedId(sec.id)}
              className={`p-3 rounded-xl border transition cursor-pointer space-y-1.5 ${
                sec.id === selected?.id
                  ? 'border-blue-600 bg-blue-50/50'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 truncate">{sec.title}</span>
                <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, 1)}
                    disabled={idx === document.sections.length - 1}
                    className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                <span>
                  {sec.wordCount || 0} / {sec.targetWords || 500} words
                </span>
                <span className="capitalize font-medium">{sec.status || 'draft'}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Selected Chapter Workspace */}
        {selected && (
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <input
                  type="text"
                  value={selected.title}
                  onChange={(e) =>
                    updateSections(document.sections.map((s) => (s.id === selected.id ? { ...s, title: e.target.value } : s)))
                  }
                  className="text-base font-bold text-slate-900 flex-1 min-w-[200px] border-b border-transparent focus:border-blue-500 focus:outline-hidden"
                />
                <div className="flex items-center gap-2 text-xs">
                  <select
                    aria-label="Chapter completion status"
                    value={selected.status || 'draft'}
                    onChange={(e) =>
                      updateSections(
                        document.sections.map((s) => (s.id === selected.id ? { ...s, status: e.target.value as any } : s))
                      )
                    }
                    className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white font-medium"
                  >
                    <option value="not-started">Not Started</option>
                    <option value="draft">Drafting</option>
                    <option value="in-review">Supervisor Review</option>
                    <option value="complete">Completed</option>
                  </select>
                  <input
                    type="number"
                    min={50}
                    step={50}
                    value={selected.targetWords || 500}
                    onChange={(e) =>
                      updateSections(
                        document.sections.map((s) =>
                          s.id === selected.id ? { ...s, targetWords: Number(e.target.value) || 500 } : s
                        )
                      )
                    }
                    className="w-24 px-2 py-1.5 border border-slate-200 rounded-lg tabular-nums"
                    title="Target Word Limit"
                  />
                  <button
                    type="button"
                    onClick={() => onOpenRichEditor(selected.id)}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold cursor-pointer"
                  >
                    Open Rich Editor
                  </button>
                </div>
              </div>

              <textarea
                rows={10}
                value={selected.content}
                onChange={(e) => {
                  const text = e.target.value;
                  updateSections(
                    document.sections.map((s) =>
                      s.id === selected.id ? { ...s, content: text, wordCount: countWordsFromText(text) } : s
                    )
                  );
                }}
                placeholder="Write chapter body or click 'Open Rich Editor' for full tables, symbols, and citations..."
                className="w-full p-3 text-xs border border-slate-200 rounded-xl font-serif leading-relaxed focus:outline-hidden focus:border-blue-500"
              />

              {/* Subsections Builder */}
              <div className="pt-2 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Chapter Subsections</span>
                  <button
                    type="button"
                    onClick={handleAddSubsection}
                    className="text-xs font-semibold text-blue-600 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Subsection
                  </button>
                </div>
                {(selected.subsections || []).map((sub, sIdx) => (
                  <div key={sub.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={sub.title}
                        onChange={(e) => {
                          const nextSubs = (selected.subsections || []).map((x, i) =>
                            i === sIdx ? { ...x, title: e.target.value } : x
                          );
                          updateSections(
                            document.sections.map((s) => (s.id === selected.id ? { ...s, subsections: nextSubs } : s))
                          );
                        }}
                        className="flex-1 px-2.5 py-1 text-xs font-semibold bg-white border border-slate-200 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const nextSubs = (selected.subsections || []).filter((x) => x.id !== sub.id);
                          updateSections(
                            document.sections.map((s) => (s.id === selected.id ? { ...s, subsections: nextSubs } : s))
                          );
                        }}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={sub.content}
                      onChange={(e) => {
                        const val = e.target.value;
                        const nextSubs = (selected.subsections || []).map((x, i) =>
                          i === sIdx ? { ...x, content: val, wordCount: countWordsFromText(val) } : x
                        );
                        updateSections(
                          document.sections.map((s) => (s.id === selected.id ? { ...s, subsections: nextSubs } : s))
                        );
                      }}
                      placeholder="Subsection content..."
                      className="w-full p-2 text-xs bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                ))}
              </div>

              {/* Supervisor Note */}
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                <label className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" />
                  Guide / Supervisor Remarks for {selected.title}
                </label>
                <textarea
                  rows={2}
                  value={selected.supervisorNote || ''}
                  onChange={(e) =>
                    updateSections(
                      document.sections.map((s) =>
                        s.id === selected.id ? { ...s, supervisorNote: e.target.value } : s
                      )
                    )
                  }
                  placeholder="Record thesis guide revision instructions or committee checklist remarks..."
                  className="w-full p-2 text-xs bg-white border border-amber-200 rounded-lg"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
