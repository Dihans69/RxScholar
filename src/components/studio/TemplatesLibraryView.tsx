import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, FileText, Search, Sparkles } from 'lucide-react';
import type { RxDocument, WritingTemplateDefinition } from '../../types/writingStudioTypes';
import { DEFAULT_WRITING_TEMPLATES } from '../../data/writingStudioCatalog';

interface TemplatesLibraryViewProps {
  templates?: WritingTemplateDefinition[];
  onApplyTemplate: (template: WritingTemplateDefinition) => Promise<void> | void;
}

export const TemplatesLibraryView: React.FC<TemplatesLibraryViewProps> = ({
  templates = DEFAULT_WRITING_TEMPLATES,
  onApplyTemplate,
}) => {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [selectedPreview, setSelectedPreview] = useState<WritingTemplateDefinition | null>(
    templates[0] || null
  );
  const [creatingId, setCreatingId] = useState<string | null>(null);

  const visible = useMemo(() => {
    return templates.filter((t) => {
      if (!t.isActive) return false;
      if (kindFilter !== 'all' && t.formatKind !== kindFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          t.name.toLowerCase().includes(q) ||
          t.institutionOrJournal.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [templates, kindFilter, search]);

  const handleUse = async (tpl: WritingTemplateDefinition) => {
    setCreatingId(tpl.id);
    try {
      await onApplyTemplate(tpl);
    } finally {
      setCreatingId(null);
    }
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 font-serif">University, Journal & Regulatory Templates</h2>
          <p className="text-xs text-slate-500 mt-1">
            Pre-configured formatting layouts, margin/font presets, citation styles, and section structures managed by faculty & admins.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search templates..."
              className="pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
            />
          </div>
          <select
            aria-label="Filter template category"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
          >
            <option value="all">All Formats</option>
            <option value="university-thesis">University Theses</option>
            <option value="journal-manuscript">Journal Manuscripts</option>
            <option value="clinical-case">Clinical Case (CARE)</option>
            <option value="regulatory-sop">Pharma Regulatory / ICH</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {visible.map((tpl) => (
            <div
              key={tpl.id}
              onClick={() => setSelectedPreview(tpl)}
              className={`bg-white rounded-2xl p-5 border transition cursor-pointer flex flex-col justify-between space-y-4 ${
                selectedPreview?.id === tpl.id
                  ? 'border-blue-600 ring-1 ring-blue-500/20'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                    {tpl.citationStyle} Style
                  </span>
                  <span className="text-slate-500">{tpl.sections.length} Sections</span>
                </div>
                <h3 className="font-bold text-sm text-slate-900">{tpl.name}</h3>
                <p className="text-xs text-slate-500 line-clamp-2">{tpl.description}</p>
                <div className="text-[11px] text-slate-600 pt-1">
                  Standard: <span className="font-medium">{tpl.institutionOrJournal}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={creatingId === tpl.id}
                onClick={(e) => {
                  e.stopPropagation();
                  handleUse(tpl);
                }}
                className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{creatingId === tpl.id ? 'Creating Document…' : 'Use This Template'}</span>
              </button>
            </div>
          ))}
        </div>

        <div className="lg:col-span-5">
          {selectedPreview ? (
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4 sticky top-4">
              <div className="border-b border-slate-100 pb-3">
                <div className="text-xs font-semibold text-blue-600 uppercase tracking-wide">
                  Template Specification
                </div>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5">{selectedPreview.name}</h3>
                <p className="text-xs text-slate-500 mt-1">{selectedPreview.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-500">Font:</span>{' '}
                  <span className="font-semibold text-slate-800">{selectedPreview.pageLayout.fontFamily}</span>
                </div>
                <div>
                  <span className="text-slate-500">Size:</span>{' '}
                  <span className="font-semibold text-slate-800">{selectedPreview.pageLayout.fontSize}</span>
                </div>
                <div>
                  <span className="text-slate-500">Line Spacing:</span>{' '}
                  <span className="font-semibold text-slate-800">{selectedPreview.pageLayout.lineSpacing}x</span>
                </div>
                <div>
                  <span className="text-slate-500">Margins:</span>{' '}
                  <span className="font-semibold text-slate-800">{selectedPreview.pageLayout.margins}</span>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-800 mb-2">Included Structure</div>
                <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                  {selectedPreview.sections.map((sec, idx) => (
                    <div
                      key={sec.key}
                      className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/70 flex items-center justify-between text-xs"
                    >
                      <span className="font-medium text-slate-800 truncate">
                        {idx + 1}. {sec.title}
                      </span>
                      <span className="text-slate-500 tabular-nums shrink-0 ml-2">~{sec.targetWords}w</span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleUse(selectedPreview)}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Create Document from {selectedPreview.name}</span>
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-xs text-slate-500">
              <FileText className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              Select a template to inspect its layout and section checklist.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
