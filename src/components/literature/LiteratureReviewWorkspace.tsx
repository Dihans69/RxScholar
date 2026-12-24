import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Plus,
  Download,
  CheckCircle2,
  XCircle,
  HelpCircle,
  AlertTriangle,
  Sparkles,
  Loader2,
  Trash2,
} from 'lucide-react';
import type {
  LiteraturePaperRecord,
  LiteratureReviewProject,
  ReviewProjectType,
  RiskOfBiasAssessment,
  ScreeningDecisionValue,
} from '../../types/literatureCenter';
import {
  LiteratureCenterService,
  RiskOfBiasToolSpec,
  computeClientPRISMA,
} from '../../services/literatureCenterService';

const REVIEW_TYPES: ReviewProjectType[] = [
  'Systematic Review',
  'Narrative Review',
  'Traditional Literature Review',
  'Scoping Review',
  'Integrative Review',
  'Rapid Review',
  'Meta-analysis Preparation',
];

type ReviewSubTab = 'screening' | 'matrix' | 'prisma' | 'rob' | 'synthesis';

export const LiteratureReviewWorkspace: React.FC<{
  reviews: LiteratureReviewProject[];
  libraryPapers: LiteraturePaperRecord[];
  riskOfBiasTools: RiskOfBiasToolSpec[];
  isAuthenticated: boolean;
  onReviewsChange: (reviews: LiteratureReviewProject[]) => void;
}> = ({ reviews, libraryPapers, riskOfBiasTools, isAuthenticated, onReviewsChange }) => {
  const [selectedId, setSelectedId] = useState<string>(reviews[0]?.id || '');
  const [subTab, setSubTab] = useState<ReviewSubTab>('screening');
  const [creating, setCreating] = useState(false);

  // Create form
  const [title, setTitle] = useState('');
  const [researchQuestion, setResearchQuestion] = useState('');
  const [reviewType, setReviewType] = useState<ReviewProjectType>('Systematic Review');
  const [inclusionCriteria, setInclusionCriteria] = useState('');
  const [exclusionCriteria, setExclusionCriteria] = useState('');
  const [multiReviewer, setMultiReviewer] = useState(false);

  // Custom column & AI draft
  const [newCol, setNewCol] = useState('');
  const [draftStyle, setDraftStyle] = useState<'Simple English' | 'Academic English' | 'Advanced Scientific English'>('Academic English');
  const [synthDraft, setSynthDraft] = useState<string | null>(null);
  const [synthLoading, setSynthLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const active = useMemo(
    () => reviews.find((r) => r.id === selectedId) || reviews[0] || null,
    [reviews, selectedId]
  );
  const prisma = useMemo(() => (active ? computeClientPRISMA(active) : null), [active]);

  const replaceReview = (updated: LiteratureReviewProject) => {
    onReviewsChange(reviews.map((r) => (r.id === updated.id ? updated : r)));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !researchQuestion.trim()) return;
    try {
      const res = await LiteratureCenterService.createReview({
        title: title.trim(),
        researchQuestion: researchQuestion.trim(),
        reviewType,
        inclusionCriteria,
        exclusionCriteria,
        multiReviewerEnabled: multiReviewer,
      });
      onReviewsChange([res.review, ...reviews]);
      setSelectedId(res.review.id);
      setCreating(false);
      setTitle('');
      setResearchQuestion('');
      setMsg('Review project created.');
    } catch (err: any) {
      setMsg(err?.message || 'Could not create review project.');
    }
  };

  const handleImportFromLibrary = async () => {
    if (!active || libraryPapers.length === 0) return;
    try {
      const res = await LiteratureCenterService.addPapersToReview(active.id, libraryPapers);
      replaceReview(res.review);
      setMsg(`Synced library papers into "${active.title}". Duplicates were counted automatically for PRISMA.`);
    } catch (err: any) {
      setMsg(err?.message || 'Import failed.');
    }
  };

  const handleScreen = async (recordId: string, decision: ScreeningDecisionValue, reason = '') => {
    if (!active) return;
    const res = await LiteratureCenterService.screenReviewRecord(active.id, recordId, {
      decision,
      reason,
      resolveConflict: false,
    });
    replaceReview(res.review);
  };

  const handleFullTextStatus = async (
    recordId: string,
    fullTextStatus: 'not-sought' | 'sought-retrieved' | 'not-retrieved' | 'included' | 'excluded',
    fullTextExclusionReason = ''
  ) => {
    if (!active) return;
    const res = await LiteratureCenterService.screenReviewRecord(active.id, recordId, {
      fullTextStatus,
      fullTextExclusionReason,
    });
    replaceReview(res.review);
  };

  const handleExportXlsx = () => {
    if (!active) return;
    const rows = active.records.map((r) => ({
      ID: r.paperId,
      Title: r.paperTitle,
      Authors: r.authors.join('; '),
      Year: r.year || '',
      Journal: r.journal,
      Database: r.sourceDatabase,
      Screening: r.screeningStatus,
      ExclusionReason: r.exclusionReason,
      FullTextStatus: r.fullTextStatus,
      Objective: r.extraction.objective,
      Methodology: r.extraction.methodology,
      SampleSize: r.extraction.sampleSize,
      MainFindings: r.extraction.mainFindings,
      Limitations: r.extraction.limitations,
      ResearchGap: r.extraction.researchGap,
      Notes: r.reviewerNotes,
      ...r.extraction.customFields,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'LiteratureMatrix');
    XLSX.writeFile(wb, `${active.title.replace(/[^a-z0-9]/gi, '_')}_matrix.xlsx`);
  };

  const handleSynthesize = async () => {
    if (!active) return;
    const includedIds = new Set(
      active.records.filter((r) => r.screeningStatus === 'include' || r.fullTextStatus === 'included').map((r) => r.paperId)
    );
    const targetPapers = libraryPapers.filter((p) => includedIds.has(p.id));
    if (targetPapers.length === 0) {
      setMsg('Include at least one paper during screening before drafting a synthesis.');
      return;
    }
    setSynthLoading(true);
    setMsg(null);
    try {
      const res = await LiteratureCenterService.aiSynthesize(targetPapers, active.researchQuestion, draftStyle);
      setSynthDraft(res.draft);
    } catch (e: any) {
      setMsg(e?.message || 'Synthesis failed.');
    } finally {
      setSynthLoading(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center text-xs text-slate-500">
        Sign in to create Literature Review and Systematic Review projects, screen records, and compute PRISMA flow diagrams.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={active?.id || ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            {reviews.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title} ({r.reviewType})
              </option>
            ))}
            {reviews.length === 0 && <option value="">No review projects yet</option>}
          </select>

          <button
            onClick={() => setCreating((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> New Review
          </button>
        </div>

        {active && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              onClick={handleImportFromLibrary}
              disabled={libraryPapers.length === 0}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold disabled:opacity-50"
            >
              Import Library ({libraryPapers.length})
            </button>
            <button
              onClick={handleExportXlsx}
              disabled={active.records.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" /> Matrix XLSX
            </button>
            <button
              onClick={async () => {
                await LiteratureCenterService.deleteReview(active.id);
                onReviewsChange(reviews.filter((r) => r.id !== active.id));
              }}
              className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              title="Delete review project"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {msg && (
        <div className="text-xs px-3.5 py-2 rounded-lg bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 flex justify-between">
          <span>{msg}</span>
          <button onClick={() => setMsg(null)} className="font-bold">×</button>
        </div>
      )}

      {creating && (
        <form
          onSubmit={handleCreate}
          className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs"
        >
          <input
            required
            placeholder="Review project title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
          <select
            value={reviewType}
            onChange={(e) => setReviewType(e.target.value as ReviewProjectType)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          >
            {REVIEW_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <input
            required
            placeholder="Primary research question (e.g., PICO format)"
            value={researchQuestion}
            onChange={(e) => setResearchQuestion(e.target.value)}
            className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
          <input
            placeholder="Inclusion criteria"
            value={inclusionCriteria}
            onChange={(e) => setInclusionCriteria(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
          <input
            placeholder="Exclusion criteria"
            value={exclusionCriteria}
            onChange={(e) => setExclusionCriteria(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
          <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <input type="checkbox" checked={multiReviewer} onChange={(e) => setMultiReviewer(e.target.checked)} />
            <span>Enable multi-reviewer conflict detection</span>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="px-3 py-1.5 text-slate-500">Cancel</button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 font-semibold">
              Create Project
            </button>
          </div>
        </form>
      )}

      {active && (
        <>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs space-y-1">
            <p className="font-bold text-slate-900 dark:text-white text-sm">
              {active.title} <span className="font-normal text-slate-500">· {active.reviewType}</span>
            </p>
            <p className="text-slate-600 dark:text-slate-300">Question: {active.researchQuestion}</p>
            {active.inclusionCriteria && (
              <p className="text-[11px] text-slate-500">Inclusion: {active.inclusionCriteria} · Exclusion: {active.exclusionCriteria || 'Not specified'}</p>
            )}
          </div>

          <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800">
            {[
              { id: 'screening' as ReviewSubTab, label: `Screening (${active.records.length})` },
              { id: 'matrix' as ReviewSubTab, label: 'Evidence Matrix' },
              { id: 'prisma' as ReviewSubTab, label: 'PRISMA Flow' },
              { id: 'rob' as ReviewSubTab, label: 'Risk of Bias' },
              { id: 'synthesis' as ReviewSubTab, label: 'AI Synthesis Draft' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id)}
                className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition ${
                  subTab === t.id
                    ? 'border-sky-600 text-sky-700 dark:border-sky-400 dark:text-sky-300'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* SCREENING */}
          {subTab === 'screening' && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs">
              {active.records.map((rec) => (
                <div key={rec.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-0.5 flex-1">
                      <p className="font-semibold text-slate-900 dark:text-white">{rec.paperTitle}</p>
                      <p className="text-[11px] text-slate-500">
                        {rec.authors.slice(0, 3).join(', ')} · {rec.year || 'n.d.'} · {rec.journal} · Source: {rec.sourceDatabase}
                      </p>
                      {rec.hasConflict && (
                        <p className="inline-flex items-center gap-1 text-[11px] text-amber-700 font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" /> Reviewer conflict detected
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        onClick={() => handleScreen(rec.id, 'include')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border font-semibold ${
                          rec.screeningStatus === 'include'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" /> Include
                      </button>
                      <button
                        onClick={() => handleScreen(rec.id, 'maybe')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border font-semibold ${
                          rec.screeningStatus === 'maybe'
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <HelpCircle className="w-3 h-3" /> Maybe
                      </button>
                      <button
                        onClick={() => handleScreen(rec.id, 'exclude', 'Did not meet eligibility criteria')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border font-semibold ${
                          rec.screeningStatus === 'exclude'
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <XCircle className="w-3 h-3" /> Exclude
                      </button>
                    </div>
                  </div>

                  {rec.screeningStatus === 'include' && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                      <span className="text-slate-500 font-semibold">Full-text Eligibility:</span>
                      {(['sought-retrieved', 'not-retrieved', 'included', 'excluded'] as const).map((st) => (
                        <button
                          key={st}
                          onClick={() =>
                            handleFullTextStatus(
                              rec.id,
                              st,
                              st === 'excluded' ? 'Wrong outcome / population' : ''
                            )
                          }
                          className={`px-2 py-0.5 rounded border ${
                            rec.fullTextStatus === st
                              ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950 border-slate-900'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {active.records.length === 0 && (
                <p className="p-8 text-center text-slate-500">
                  No papers imported into this review yet. Click "Import Library" above.
                </p>
              )}
            </div>
          )}

          {/* LITERATURE MATRIX */}
          {subTab === 'matrix' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs">
                <input
                  value={newCol}
                  onChange={(e) => setNewCol(e.target.value)}
                  placeholder="Add custom matrix column (e.g., Particle Size)"
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <button
                  onClick={async () => {
                    if (!newCol.trim()) return;
                    const res = await LiteratureCenterService.updateReview(active.id, {
                      customColumns: [...active.customColumns, newCol.trim()],
                    });
                    replaceReview(res.review);
                    setNewCol('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 font-semibold"
                >
                  Add Column
                </button>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-400">
                      <th className="py-2.5 px-3">Paper</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Methodology</th>
                      <th className="py-2.5 px-3">Sample Size</th>
                      <th className="py-2.5 px-3">Main Findings</th>
                      <th className="py-2.5 px-3">Limitations / Gap</th>
                      {active.customColumns.map((c) => (
                        <th key={c} className="py-2.5 px-3">{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {active.records.map((rec) => (
                      <tr key={rec.id} className="align-top">
                        <td className="py-2.5 px-3 max-w-[200px] font-semibold">
                          {rec.paperTitle.slice(0, 70)}
                          <span className="block font-normal text-[11px] text-slate-400">{rec.year || 'n.d.'}</span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px]">{rec.screeningStatus}</td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{rec.extraction.methodology || '—'}</td>
                        <td className="py-2.5 px-3 font-mono">{rec.extraction.sampleSize || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{rec.extraction.mainFindings || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{rec.extraction.limitations || rec.extraction.researchGap || '—'}</td>
                        {active.customColumns.map((c) => (
                          <td key={c} className="py-2.5 px-3">{rec.extraction.customFields[c] || '—'}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PRISMA FLOW DIAGRAM (Actual Computed Counts) */}
          {subTab === 'prisma' && prisma && (
            <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  PRISMA Flow Diagram (Calculated Strictly From Recorded Workflow Counts)
                </h3>
                <button
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(prisma, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `PRISMA_${active.id}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 font-semibold"
                >
                  <Download className="w-3 h-3" /> Export JSON
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl mx-auto">
                <div className="p-4 rounded-xl border-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">Identification</p>
                  <p className="text-xl font-mono tabular-nums font-bold mt-1">n = {prisma.recordsIdentified}</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {Object.entries(prisma.byDatabase).map(([k, v]) => `${k}: ${v}`).join(' · ') || 'No records yet'}
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Duplicates Removed</p>
                  <p className="text-xl font-mono tabular-nums font-bold mt-1">n = {prisma.duplicatesRemoved}</p>
                </div>
                <div className="p-4 rounded-xl border-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">Records Screened</p>
                  <p className="text-xl font-mono tabular-nums font-bold mt-1">n = {prisma.recordsScreened}</p>
                </div>
                <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">Excluded (Title/Abstract)</p>
                  <p className="text-xl font-mono tabular-nums font-bold mt-1">n = {prisma.recordsExcludedTitleAbstract}</p>
                </div>
                <div className="p-4 rounded-xl border-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">Reports Sought / Assessed</p>
                  <p className="text-xl font-mono tabular-nums font-bold mt-1">
                    {prisma.reportsSoughtForRetrieval} sought · {prisma.reportsAssessedEligibility} assessed
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">Not Retrieved / Excluded Full-Text</p>
                  <p className="text-xl font-mono tabular-nums font-bold mt-1">
                    {prisma.reportsNotRetrieved} / {prisma.reportsExcludedFullText}
                  </p>
                </div>
                <div className="md:col-span-2 p-4 rounded-xl border-2 border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30 text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Studies Included in Review</p>
                  <p className="text-2xl font-mono tabular-nums font-bold mt-1 text-emerald-900 dark:text-emerald-100">
                    n = {prisma.studiesIncluded}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* RISK OF BIAS */}
          {subTab === 'rob' && (
            <div className="space-y-4 text-xs">
              <p className="text-slate-500 dark:text-slate-400">
                Select the appropriate validated tool for each study design (do not apply one tool across incompatible study types). Human reviewer judgment is required.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {riskOfBiasTools.map((tool) => (
                  <div key={tool.tool} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1">
                    <p className="font-bold text-slate-900 dark:text-white">{tool.tool}</p>
                    <p className="text-[11px] text-sky-700 dark:text-sky-400">{tool.applicableDesigns}</p>
                    <p className="text-[11px] text-slate-500">Source: {tool.source}</p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">Domains: {tool.domains.join(' · ')}</p>
                  </div>
                ))}
              </div>
              {active.records.filter((r) => r.screeningStatus === 'include').map((rec) => (
                <div key={rec.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{rec.paperTitle}</p>
                    <p className="text-[11px] text-slate-500">
                      Current: {rec.riskOfBias ? `${rec.riskOfBias.tool} — ${rec.riskOfBias.overallJudgment}` : 'Not assessed'}
                    </p>
                  </div>
                  <select
                    defaultValue={rec.riskOfBias?.overallJudgment || 'Not assessed'}
                    onChange={async (e) => {
                      const tool = riskOfBiasTools[0];
                      const assessment: RiskOfBiasAssessment = {
                        tool: tool.tool,
                        toolSource: tool.source,
                        overallJudgment: e.target.value as RiskOfBiasAssessment['overallJudgment'],
                        domains: {},
                        reviewerNote: '',
                        assessedBy: 'Current Reviewer',
                        assessedAt: new Date().toISOString(),
                      };
                      const res = await LiteratureCenterService.screenReviewRecord(active.id, rec.id, { riskOfBias: assessment });
                      replaceReview(res.review);
                    }}
                    className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="Not assessed">Not assessed</option>
                    <option value="Low">Low</option>
                    <option value="Some concerns / Moderate">Some concerns / Moderate</option>
                    <option value="High / Serious">High / Serious</option>
                  </select>
                </div>
              ))}
            </div>
          )}

          {/* AI SYNTHESIS DRAFT */}
          {subTab === 'synthesis' && (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-slate-600 dark:text-slate-300">
                  Drafts an evidence-based section citing ONLY your included verified records.
                </p>
                <div className="flex items-center gap-2">
                  <select
                    value={draftStyle}
                    onChange={(e) => setDraftStyle(e.target.value as any)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option>Simple English</option>
                    <option>Academic English</option>
                    <option>Advanced Scientific English</option>
                  </select>
                  <button
                    onClick={handleSynthesize}
                    disabled={synthLoading}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 font-semibold disabled:opacity-50"
                  >
                    {synthLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>Generate Draft</span>
                  </button>
                </div>
              </div>
              {synthDraft && (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 whitespace-pre-line leading-relaxed text-sm text-slate-800 dark:text-slate-200">
                  {synthDraft}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
