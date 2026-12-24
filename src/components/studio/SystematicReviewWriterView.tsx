import React, { useMemo, useState } from 'react';
import { AlertCircle, Database, Filter, GitBranch, Plus, Table as TableIcon, Trash2 } from 'lucide-react';
import type { RxDocument, SystematicReviewWorkspaceData } from '../../types/writingStudioTypes';
import { countWordsFromText } from '../../utils/citationFormatter';

interface SystematicReviewWriterViewProps {
  document: RxDocument;
  onUpdateDocument: (updated: RxDocument) => void;
  onOpenRichEditor: (sectionId?: string) => void;
}

const DEFAULT_SR_DATA: SystematicReviewWorkspaceData = {
  framework: 'PICO',
  population: '',
  interventionOrExposure: '',
  comparator: '',
  outcome: '',
  studyDesignsIncluded: '',
  inclusionCriteria: [],
  exclusionCriteria: [],
  searchStrategies: [{ id: 'sq_1', database: 'PubMed / MEDLINE', query: '', dateRun: new Date().toISOString().slice(0, 10) }],
  screeningLog: {
    recordsIdentifiedFromDatabases: null,
    recordsRemovedBeforeScreening: null,
    recordsScreened: null,
    recordsExcluded: null,
    reportsSoughtForRetrieval: null,
    reportsNotRetrieved: null,
    reportsAssessedForEligibility: null,
    reportsExcludedWithReasons: [],
    studiesIncludedInReview: null,
    userVerifiedCounts: false,
  },
  dataExtractionRows: [],
  prismaChecklistCompletedIds: [],
};

export const SystematicReviewWriterView: React.FC<SystematicReviewWriterViewProps> = ({
  document,
  onUpdateDocument,
  onOpenRichEditor,
}) => {
  const [newInc, setNewInc] = useState('');
  const [newExc, setNewExc] = useState('');

  const srData: SystematicReviewWorkspaceData = useMemo(
    () => ({
      ...DEFAULT_SR_DATA,
      ...(document.metadata?.systematicReview || {}),
      screeningLog: {
        ...DEFAULT_SR_DATA.screeningLog,
        ...(document.metadata?.systematicReview?.screeningLog || {}),
      },
    }),
    [document.metadata?.systematicReview]
  );

  const patchSr = (patch: Partial<SystematicReviewWorkspaceData>) => {
    onUpdateDocument({
      ...document,
      metadata: {
        ...(document.metadata || {}),
        systematicReview: { ...srData, ...patch },
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSyncPicoAndPrismaToSections = () => {
    const picoMd = `### ${srData.framework} Framework\n- **Population (P):** ${srData.population || '[Pending]'}\n- **Intervention / Exposure (I/E):** ${srData.interventionOrExposure || '[Pending]'}\n- **Comparator (C):** ${srData.comparator || '[Pending]'}\n- **Outcome (O):** ${srData.outcome || '[Pending]'}\n- **Study Designs:** ${srData.studyDesignsIncluded || '[Pending]'}`;
    const log = srData.screeningLog;
    const prismaMd = `### PRISMA Screening Counts (${log.userVerifiedCounts ? 'Investigator Verified' : 'Awaiting Investigator Verification'})\n- Records identified: ${log.recordsIdentifiedFromDatabases ?? '[Enter actual count]'}\n- Duplicates removed: ${log.recordsRemovedBeforeScreening ?? '[Enter actual count]'}\n- Records screened: ${log.recordsScreened ?? '[Enter actual count]'}\n- Full-text reports assessed: ${log.reportsAssessedForEligibility ?? '[Enter actual count]'}\n- Studies included in final review: ${log.studiesIncludedInReview ?? '[Enter actual count]'}`;

    const sections = document.sections.map((s) => {
      if (s.key === 'pico' || /pico/i.test(s.title)) {
        return { ...s, content: picoMd, wordCount: countWordsFromText(picoMd) };
      }
      if (s.key === 'screening-prisma' || /prisma/i.test(s.title)) {
        return { ...s, content: prismaMd, wordCount: countWordsFromText(prismaMd) };
      }
      return s;
    });
    onUpdateDocument({ ...document, sections, updatedAt: new Date().toISOString() });
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-blue-950">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">PRISMA Scientific Integrity Safeguard</div>
            <p className="text-blue-900 mt-0.5">
              RxScholar never invents database hit counts, screened record totals, or excluded paper statistics. Enter your actual search & screening log numbers below.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSyncPicoAndPrismaToSections}
            className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer"
          >
            Sync to Manuscript Sections
          </button>
          <button
            type="button"
            onClick={() => onOpenRichEditor()}
            className="px-3 py-2 rounded-xl bg-white border border-blue-300 text-blue-800 font-semibold cursor-pointer"
          >
            Open Editor
          </button>
        </div>
      </div>

      {/* PICO / PECO Builder */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Filter className="w-4 h-4 text-blue-600" />
            1. Review Question Framework ({srData.framework})
          </h3>
          <div className="flex rounded-lg border border-slate-200 overflow-hidden text-xs">
            {(['PICO', 'PECO'] as const).map((fw) => (
              <button
                key={fw}
                type="button"
                onClick={() => patchSr({ framework: fw })}
                className={`px-3 py-1 font-semibold cursor-pointer ${srData.framework === fw ? 'bg-slate-900 text-white' : 'bg-white text-slate-600'}`}
              >
                {fw}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <input
            type="text"
            value={srData.population}
            onChange={(e) => patchSr({ population: e.target.value })}
            placeholder="P — Population / Patient Cohort / Experimental Model"
            className="px-3 py-2 border border-slate-200 rounded-xl"
          />
          <input
            type="text"
            value={srData.interventionOrExposure}
            onChange={(e) => patchSr({ interventionOrExposure: e.target.value })}
            placeholder={srData.framework === 'PICO' ? 'I — Intervention / Formulation' : 'E — Exposure / Risk Factor'}
            className="px-3 py-2 border border-slate-200 rounded-xl"
          />
          <input
            type="text"
            value={srData.comparator}
            onChange={(e) => patchSr({ comparator: e.target.value })}
            placeholder="C — Comparator / Standard Therapy / Placebo"
            className="px-3 py-2 border border-slate-200 rounded-xl"
          />
          <input
            type="text"
            value={srData.outcome}
            onChange={(e) => patchSr({ outcome: e.target.value })}
            placeholder="O — Primary & Secondary Clinical / Pharmacokinetic Outcomes"
            className="px-3 py-2 border border-slate-200 rounded-xl"
          />
        </div>

        {/* Inclusion & Exclusion */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-800">Inclusion Criteria</div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newInc}
                onChange={(e) => setNewInc(e.target.value)}
                placeholder="Add inclusion criterion..."
                className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newInc.trim()) return;
                  patchSr({ inclusionCriteria: [...srData.inclusionCriteria, newInc.trim()] });
                  setNewInc('');
                }}
                className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                Add
              </button>
            </div>
            <ul className="space-y-1 text-xs">
              {srData.inclusionCriteria.map((c, idx) => (
                <li key={idx} className="flex items-center justify-between px-2.5 py-1 bg-emerald-50 border border-emerald-200 rounded-lg">
                  <span>{c}</span>
                  <button
                    type="button"
                    onClick={() => patchSr({ inclusionCriteria: srData.inclusionCriteria.filter((_, i) => i !== idx) })}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-800">Exclusion Criteria</div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newExc}
                onChange={(e) => setNewExc(e.target.value)}
                placeholder="Add exclusion criterion..."
                className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newExc.trim()) return;
                  patchSr({ exclusionCriteria: [...srData.exclusionCriteria, newExc.trim()] });
                  setNewExc('');
                }}
                className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                Add
              </button>
            </div>
            <ul className="space-y-1 text-xs">
              {srData.exclusionCriteria.map((c, idx) => (
                <li key={idx} className="flex items-center justify-between px-2.5 py-1 bg-rose-50 border border-rose-200 rounded-lg">
                  <span>{c}</span>
                  <button
                    type="button"
                    onClick={() => patchSr({ exclusionCriteria: srData.exclusionCriteria.filter((_, i) => i !== idx) })}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* PRISMA Screening Counts (Null-Safe, User Entered) */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-blue-600" />
            2. PRISMA 2020 Screening Counts (Investigator-Entered Only)
          </h3>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={srData.screeningLog.userVerifiedCounts}
              onChange={(e) =>
                patchSr({ screeningLog: { ...srData.screeningLog, userVerifiedCounts: e.target.checked } })
              }
            />
            Counts verified against actual database exports
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {[
            { key: 'recordsIdentifiedFromDatabases', label: 'Records Identified (n)' },
            { key: 'recordsRemovedBeforeScreening', label: 'Duplicates Removed (n)' },
            { key: 'recordsScreened', label: 'Records Screened (n)' },
            { key: 'reportsAssessedForEligibility', label: 'Full-Texts Assessed (n)' },
            { key: 'studiesIncludedInReview', label: 'Studies Included (n)' },
          ].map((f) => (
            <div key={f.key} className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 block">{f.label}</label>
              <input
                type="number"
                min={0}
                value={(srData.screeningLog as any)[f.key] ?? ''}
                onChange={(e) => {
                  const val = e.target.value === '' ? null : Number(e.target.value);
                  patchSr({ screeningLog: { ...srData.screeningLog, [f.key]: val } });
                }}
                placeholder="Enter exact n"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl tabular-nums"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Database Search Log + Data Extraction */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Database className="w-4 h-4 text-blue-600" />
            3. Search Strategy Log & Study Data Extraction Table
          </h3>
          <button
            type="button"
            onClick={() =>
              patchSr({
                dataExtractionRows: [
                  ...srData.dataExtractionRows,
                  {
                    id: `ext_${Date.now()}`,
                    studyLabel: '',
                    design: '',
                    sampleSize: '',
                    intervention: '',
                    comparator: '',
                    keyFindings: '',
                    riskOfBias: 'Moderate / Unclear',
                  },
                ],
              })
            }
            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Study Row
          </button>
        </div>

        <div className="space-y-2">
          {srData.dataExtractionRows.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-500 text-center">
              No extracted study rows yet. Add real included studies manually or attach papers via Reference Manager.
            </div>
          ) : (
            srData.dataExtractionRows.map((row, idx) => (
              <div key={row.id} className="grid grid-cols-1 md:grid-cols-6 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <input
                  type="text"
                  value={row.studyLabel}
                  onChange={(e) => {
                    const next = [...srData.dataExtractionRows];
                    next[idx] = { ...next[idx], studyLabel: e.target.value };
                    patchSr({ dataExtractionRows: next });
                  }}
                  placeholder="Author (Year)"
                  className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  value={row.design}
                  onChange={(e) => {
                    const next = [...srData.dataExtractionRows];
                    next[idx] = { ...next[idx], design: e.target.value };
                    patchSr({ dataExtractionRows: next });
                  }}
                  placeholder="Design (RCT/Cohort)"
                  className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  value={row.sampleSize}
                  onChange={(e) => {
                    const next = [...srData.dataExtractionRows];
                    next[idx] = { ...next[idx], sampleSize: e.target.value };
                    patchSr({ dataExtractionRows: next });
                  }}
                  placeholder="Sample Size (n)"
                  className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  value={row.keyFindings}
                  onChange={(e) => {
                    const next = [...srData.dataExtractionRows];
                    next[idx] = { ...next[idx], keyFindings: e.target.value };
                    patchSr({ dataExtractionRows: next });
                  }}
                  placeholder="Observed Key Outcome"
                  className="md:col-span-2 px-2 py-1.5 bg-white border border-slate-200 rounded-lg"
                />
                <div className="flex items-center gap-1">
                  <select
                    aria-label="Risk of bias judgment"
                    value={row.riskOfBias}
                    onChange={(e) => {
                      const next = [...srData.dataExtractionRows];
                      next[idx] = { ...next[idx], riskOfBias: e.target.value };
                      patchSr({ dataExtractionRows: next });
                    }}
                    className="flex-1 px-2 py-1.5 bg-white border border-slate-200 rounded-lg"
                  >
                    <option>Low RoB</option>
                    <option>Some Concerns</option>
                    <option>High RoB</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      patchSr({ dataExtractionRows: srData.dataExtractionRows.filter((r) => r.id !== row.id) })
                    }
                    className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
