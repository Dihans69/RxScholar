import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Compass, Sparkles } from 'lucide-react';
import type { RxDocument } from '../../types/writingStudioTypes';
import { countWordsFromText } from '../../utils/citationFormatter';

interface SynopsisProposalWriterViewProps {
  document: RxDocument;
  onUpdateDocument: (updated: RxDocument) => void;
  onOpenRichEditor: (sectionId?: string) => void;
}

export const SynopsisProposalWriterView: React.FC<SynopsisProposalWriterViewProps> = ({
  document,
  onUpdateDocument,
  onOpenRichEditor,
}) => {
  const [selectedId, setSelectedId] = useState(document.sections[0]?.id || '');
  const selected = document.sections.find((s) => s.id === selectedId) || document.sections[0];

  const isSynopsis = document.docType.includes('synopsis');
  const sampleVerified = Boolean(document.metadata?.customFields?.sampleSizeVerified === 'true');

  return (
    <div className="space-y-5 pb-12">
      <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">
              {isSynopsis ? 'Research Synopsis Workspace (Proposed Methodology Only)' : 'Research & Grant Proposal Workspace'}
            </div>
            <p className="text-amber-900 mt-0.5">
              Proposed methodology and anticipated outcomes are clearly separated from completed experimental data. Sample size calculations and power justifications require investigator & biostatistician sign-off.
            </p>
          </div>
        </div>
        <label className="flex items-center gap-2 font-semibold shrink-0 cursor-pointer">
          <input
            type="checkbox"
            checked={sampleVerified}
            onChange={(e) =>
              onUpdateDocument({
                ...document,
                metadata: {
                  ...(document.metadata || {}),
                  customFields: {
                    ...(document.metadata?.customFields || {}),
                    sampleSizeVerified: e.target.checked ? 'true' : 'false',
                  },
                },
                updatedAt: new Date().toISOString(),
              })
            }
          />
          Sample Size & Stats Verified
        </label>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 bg-white rounded-2xl p-4 border border-slate-200 space-y-2 max-h-[640px] overflow-y-auto">
          <div className="text-xs font-bold text-slate-800 pb-2 border-b border-slate-100 flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-blue-600" />
            <span>{document.sections.length}-Section Protocol Structure</span>
          </div>
          {document.sections.map((sec, idx) => {
            const isSampleSec = /sample|stat/i.test(sec.title);
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setSelectedId(sec.id)}
                className={`w-full p-2.5 rounded-xl border text-left text-xs flex items-center justify-between gap-2 cursor-pointer ${
                  sec.id === selected?.id
                    ? 'border-blue-600 bg-blue-50/60 text-blue-900 font-semibold'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="truncate">
                  {idx + 1}. {sec.title}
                  {isSampleSec && !sampleVerified ? ' (Verify)' : ''}
                </span>
                <span className="tabular-nums text-[11px] opacity-75 shrink-0">{sec.wordCount || 0}w</span>
              </button>
            );
          })}
        </div>

        {selected && (
          <div className="lg:col-span-8 bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="text-[11px] font-semibold text-blue-700 uppercase tracking-wide">
                  {selected.originType === 'verified-source' ? 'Completed / Source-Backed' : 'Proposed Protocol Draft'}
                </div>
                <h3 className="text-base font-bold text-slate-900">{selected.title}</h3>
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Section status classification"
                  value={selected.originType}
                  onChange={(e) => {
                    const updated = document.sections.map((s) =>
                      s.id === selected.id ? { ...s, originType: e.target.value as any } : s
                    );
                    onUpdateDocument({ ...document, sections: updated });
                  }}
                  className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="user-provided">Proposed Design (Author)</option>
                  <option value="verified-source">Pilot / Literature Verified</option>
                  <option value="hypothesis">Hypothesis Only</option>
                </select>
                <button
                  type="button"
                  onClick={() => onOpenRichEditor(selected.id)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Rich Editor
                </button>
              </div>
            </div>

            {/sample|stat/i.test(selected.title) && !sampleVerified && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  Verify power calculations (alpha, power 80–90%, effect size, G*Power/PASS) before institutional Ethics Committee submission.
                </span>
              </div>
            )}

            <textarea
              rows={12}
              value={selected.content}
              onChange={(e) => {
                const text = e.target.value;
                const updated = document.sections.map((s) =>
                  s.id === selected.id
                    ? { ...s, content: text, wordCount: countWordsFromText(text), status: text.trim() ? 'draft' as const : 'not-started' as const }
                    : s
                );
                onUpdateDocument({ ...document, sections: updated, updatedAt: new Date().toISOString() });
              }}
              placeholder="Write proposed study design, eligibility criteria, ethical plan, or expected outcomes..."
              className="w-full p-3 text-xs border border-slate-200 rounded-xl font-serif leading-relaxed focus:outline-hidden focus:border-blue-500"
            />
          </div>
        )}
      </div>
    </div>
  );
};
