import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Eye,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { DocumentSection, RxDocument } from '../../types/writingStudioTypes';
import { RESEARCH_PAPER_19_SECTIONS } from '../../data/writingStudioCatalog';
import { RESEARCH_PAPER_SECTIONS_GUIDE } from '../../data/writingStudioPresets';
import { countWordsFromText } from '../../utils/citationFormatter';

interface ResearchPaperSectionBuilderProps {
  document: RxDocument;
  onUpdateDocument: (updated: RxDocument) => void;
  onOpenInEditor: (sectionId?: string) => void;
  onTriggerSectionAI?: (sectionId: string, action: 'auto-write' | 'continue' | 'expand') => void;
}

export const ResearchPaperSectionBuilder: React.FC<ResearchPaperSectionBuilderProps> = ({
  document,
  onUpdateDocument,
  onOpenInEditor,
  onTriggerSectionAI,
}) => {
  const [selectedSectionId, setSelectedSectionId] = useState<string>(
    document.sections[0]?.id || 'sec-1'
  );
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);

  const selectedSection =
    document.sections.find((s) => s.id === selectedSectionId) || document.sections[0];

  const matchedGuide = RESEARCH_PAPER_SECTIONS_GUIDE.find((g) =>
    selectedSection?.title?.toLowerCase().includes(g.id.replace('-', ' '))
  );

  const handleUpdateSectionContent = (content: string) => {
    const updatedSections = document.sections.map((s) => {
      if (s.id === selectedSection?.id) {
        return {
          ...s,
          content,
          wordCount: countWordsFromText(content),
          status: content.trim() ? ('draft' as const) : ('not-started' as const),
        };
      }
      return s;
    });
    const totalWords = updatedSections.reduce((a, b) => a + (b.wordCount || 0), 0);
    onUpdateDocument({
      ...document,
      sections: updatedSections,
      targetWords: totalWords,
      targetPages: Math.max(1, Math.ceil(totalWords / 350)),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleLoadFull19Structure = () => {
    const existingByTitle = new Map(document.sections.map((s) => [s.title.toLowerCase(), s]));
    const full19: DocumentSection[] = RESEARCH_PAPER_19_SECTIONS.map((tmpl, idx) => {
      const match = document.sections.find(
        (s) => s.key === tmpl.key || s.title.toLowerCase().includes(tmpl.key.replace('-', ' '))
      ) || existingByTitle.get(tmpl.title.toLowerCase());
      if (match) return { ...match, key: tmpl.key, order: idx + 1, enabled: match.enabled !== false };
      return {
        id: `sec_19_${tmpl.key}_${Date.now()}_${idx}`,
        key: tmpl.key,
        title: tmpl.title,
        subtitle: tmpl.description,
        content: '',
        order: idx + 1,
        originType: tmpl.key === 'results' ? 'user-provided' : 'ai-draft',
        status: 'not-started',
        targetWords: tmpl.targetWords,
        enabled: true,
        wordCount: 0,
      };
    });
    onUpdateDocument({ ...document, sections: full19, updatedAt: new Date().toISOString() });
    setSelectedSectionId(full19[0].id);
    setInlineNotice('Loaded full 19-section peer-review manuscript structure while preserving existing section text.');
  };

  const handleAddSection = () => {
    const newId = `sec-custom-${Date.now()}`;
    const newSection: DocumentSection = {
      id: newId,
      title: 'Custom Research Section',
      content: '',
      order: document.sections.length + 1,
      originType: 'user-provided',
      status: 'not-started',
      enabled: true,
      wordCount: 0,
      isCustomUserSection: true,
    };
    const updatedSections = [...document.sections, newSection];
    onUpdateDocument({ ...document, sections: updatedSections, updatedAt: new Date().toISOString() });
    setSelectedSectionId(newId);
  };

  const handleDeleteSection = (secId: string) => {
    if (document.sections.length <= 1) {
      setInlineNotice('A research paper must keep at least one active section.');
      return;
    }
    const updated = document.sections.filter((s) => s.id !== secId);
    onUpdateDocument({ ...document, sections: updated, updatedAt: new Date().toISOString() });
    setSelectedSectionId(updated[0]?.id || '');
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-300 uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>19-Section Research Paper Builder</span>
          </div>
          <h2 className="text-xl font-bold text-white font-serif">{document.title}</h2>
          <p className="text-xs text-slate-300 mt-1">
            Toggle individual sections on/off, verify experimental Results without AI data fabrication, and launch section drafting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadFull19Structure}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 rounded-xl text-xs font-semibold cursor-pointer"
          >
            Sync Full 19 Sections
          </button>
          <button
            type="button"
            onClick={() => onOpenInEditor(selectedSection?.id)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>Open Rich Editor</span>
          </button>
        </div>
      </div>

      {inlineNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between">
          <span>{inlineNotice}</span>
          <button type="button" onClick={() => setInlineNotice(null)} className="font-semibold cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-3">
          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Sections ({document.sections.length})
              </span>
              <button
                type="button"
                onClick={handleAddSection}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Section
              </button>
            </div>

            <div className="space-y-1.5 max-h-[560px] overflow-y-auto pr-1">
              {document.sections.map((sec, idx) => {
                const isSelected = sec.id === selectedSection?.id;
                const enabled = sec.enabled !== false;
                return (
                  <div
                    key={sec.id}
                    onClick={() => setSelectedSectionId(sec.id)}
                    className={`p-2.5 rounded-xl border transition flex items-center justify-between gap-2 cursor-pointer ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/50 text-blue-900 font-semibold'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700'
                    } ${!enabled ? 'opacity-50' : ''}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={enabled}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          const updated = document.sections.map((s) =>
                            s.id === sec.id ? { ...s, enabled: e.target.checked } : s
                          );
                          onUpdateDocument({ ...document, sections: updated });
                        }}
                        title="Include section in manuscript & exports"
                      />
                      <span className="text-xs truncate">
                        {idx + 1}. {sec.title}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 tabular-nums shrink-0">{sec.wordCount || 0}w</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-amber-50 rounded-2xl p-4 border border-amber-200 space-y-1.5 text-xs text-amber-900">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-700" />
              Data Integrity Rule
            </div>
            <p className="text-[11px] leading-relaxed">
              Never allow AI or templates to invent empirical laboratory measurements, p-values, or sample sizes in the Results section.
            </p>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-4">
          {selectedSection && (
            <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <input
                  type="text"
                  value={selectedSection.title}
                  onChange={(e) => {
                    const updated = document.sections.map((s) =>
                      s.id === selectedSection.id ? { ...s, title: e.target.value } : s
                    );
                    onUpdateDocument({ ...document, sections: updated });
                  }}
                  className="text-base font-bold text-slate-900 font-serif flex-1 border-b border-transparent focus:border-blue-500 focus:outline-hidden"
                />

                <div className="flex items-center gap-2">
                  {onTriggerSectionAI && (
                    <button
                      type="button"
                      onClick={() => onTriggerSectionAI(selectedSection.id, 'auto-write')}
                      className="px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      AI Draft
                    </button>
                  )}
                  <span className="text-xs text-slate-500 tabular-nums">{selectedSection.wordCount || 0} words</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteSection(selectedSection.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                    title="Delete Section"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {matchedGuide && (
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-start gap-2.5 text-xs text-slate-800">
                  <BookOpen className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">{matchedGuide.description}</span>
                    <div className="text-[11px] text-slate-600 mt-1">Policy: {matchedGuide.scientificRule}</div>
                  </div>
                </div>
              )}

              <textarea
                rows={13}
                value={selectedSection.content}
                onChange={(e) => handleUpdateSectionContent(e.target.value)}
                placeholder="Write section manuscript content, or switch to the full TipTap Rich Editor for formatting, equations, and tables..."
                className="w-full p-3.5 text-xs border border-slate-200 rounded-xl font-serif leading-relaxed focus:outline-hidden focus:border-blue-500"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
