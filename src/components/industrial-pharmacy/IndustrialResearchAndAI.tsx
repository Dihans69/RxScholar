import React, { useState } from 'react';
import {
  ExternalLink,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { IndustrialPharmacyService, type LiveLitResult } from '../../services/industrialPharmacyService';
import type { IndustrialAIResponse, IndustrialAITaskType, IndustrialLearningLevel } from '../../types/industrialPharmacyHub';

// ============================================================
// 1. LIVE INDUSTRIAL RESEARCH LIBRARY
// ============================================================
export const IndustrialResearchLibrarySection: React.FC = () => {
  const [query, setQuery] = useState('continuous tablet manufacturing QbD');
  const [yearFrom, setYearFrom] = useState('2020');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [records, setRecords] = useState<LiveLitResult[]>([]);
  const [statusMap, setStatusMap] = useState<Record<string, { ok: boolean; count: number; error?: string }>>({});

  const runSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await IndustrialPharmacyService.searchResearch(
        query.trim(),
        yearFrom ? Number(yearFrom) : undefined,
        ['pubmed', 'europe_pmc', 'crossref', 'openalex']
      );
      setRecords(res.records || []);
      setStatusMap(res.sourceStatus || {});
    } catch (err: any) {
      setError(err?.message || 'Literature search failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Industrial Research Library</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Live federated search across PubMed, Europe PMC, Crossref, and OpenAlex (reusing RxScholar’s scientific API gateway). Full text depends on publisher open-access status.
        </p>
      </div>

      <form onSubmit={runSearch} className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[260px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search formulation, granulation, GMP, PAT, lyophilization..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          />
        </div>
        <input
          type="number"
          value={yearFrom}
          onChange={(e) => setYearFrom(e.target.value)}
          placeholder="From year"
          className="w-28 px-3 py-2 text-sm font-mono tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Search Literature
        </button>
      </form>

      {Object.keys(statusMap).length > 0 && (
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          {Object.entries(statusMap).map(([src, st]) => (
            <span key={src} className={st.ok ? 'text-teal-700 dark:text-teal-400' : 'text-amber-600'}>
              {src}: {st.ok ? `${st.count} results` : 'unavailable'}
            </span>
          ))}
        </div>
      )}

      {error && (
        <div className="text-xs px-3 py-2 rounded-md border border-rose-300 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {records.map((rec) => (
          <div key={rec.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                {rec.source.toUpperCase()} {rec.publicationYear ? `· ${rec.publicationYear}` : ''} {rec.journal ? `· ${rec.journal}` : ''}
              </span>
              <span className={rec.isOpenAccess ? 'text-teal-700 dark:text-teal-400 font-medium' : 'text-slate-400'}>
                {rec.isOpenAccess ? 'Open Access' : 'Metadata / Publisher Access'}
              </span>
            </div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">{rec.title}</h3>
            {rec.authors?.length > 0 && (
              <div className="text-xs text-slate-500 dark:text-slate-400">{rec.authors.slice(0, 6).join(', ')}{rec.authors.length > 6 ? ' et al.' : ''}</div>
            )}
            {rec.abstract && (
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">{rec.abstract}</p>
            )}
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
              {rec.doi && <span className="font-mono text-slate-500">DOI: {rec.doi}</span>}
              {rec.pmid && <span className="font-mono text-slate-500">PMID: {rec.pmid}</span>}
              {rec.sourceUrl && (
                <a
                  href={rec.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 hover:underline font-medium"
                >
                  Open Source Record
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        ))}
        {!loading && records.length === 0 && !error && (
          <div className="p-8 text-center text-sm text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg">
            Enter a pharmaceutical manufacturing, GMP, or formulation query to retrieve live citations.
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================
// 2. AI INDUSTRIAL PHARMACY ASSISTANT DRAWER (14 TASK TYPES)
// ============================================================
const AI_TASK_LABELS: Array<{ id: IndustrialAITaskType; label: string }> = [
  { id: 'concept_explanation', label: 'Concept Explanation' },
  { id: 'manufacturing_workflow', label: 'Manufacturing Workflow' },
  { id: 'formula_walkthrough', label: 'Formula Walkthrough' },
  { id: 'equipment_guide', label: 'Equipment Guide' },
  { id: 'formulation_critique', label: 'Formulation Critique' },
  { id: 'troubleshooting', label: 'Defect Troubleshooting' },
  { id: 'sop_draft', label: 'SOP Outline Draft' },
  { id: 'qa_record_draft', label: 'QA / CAPA Draft' },
  { id: 'gmp_interpretation', label: 'GMP Interpretation' },
  { id: 'validation_outline', label: 'Validation Outline' },
  { id: 'qc_method_guide', label: 'QC Method Guide' },
  { id: 'packaging_guidance', label: 'Packaging Guidance' },
  { id: 'case_study_coach', label: 'Case Study Coach' },
  { id: 'exam_viva_tutor', label: 'GPAT / Viva Tutor' },
];

export const IndustrialAIAssistantDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  initialPrompt?: string;
  initialTask?: IndustrialAITaskType;
  isAuthenticated: boolean;
}> = ({ open, onClose, initialPrompt = '', initialTask = 'concept_explanation', isAuthenticated }) => {
  const [taskType, setTaskType] = useState<IndustrialAITaskType>(initialTask);
  const [level, setLevel] = useState<IndustrialLearningLevel>('Intermediate');
  const [prompt, setPrompt] = useState(initialPrompt);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<IndustrialAIResponse | null>(null);
  const [quotaRemaining, setQuotaRemaining] = useState<number | null>(null);

  React.useEffect(() => {
    if (open) {
      if (initialPrompt) setPrompt(initialPrompt);
      if (initialTask) setTaskType(initialTask);
    }
  }, [open, initialPrompt, initialTask]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await IndustrialPharmacyService.askAI({ taskType, prompt: prompt.trim(), level });
      setResult(res.response);
      setQuotaRemaining(res.quotaRemaining);
    } catch (err: any) {
      setError(err?.message || 'AI Assistant request failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40">
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Sparkles className="w-4 h-4 text-teal-600" />
              Industrial Pharmacy AI Assistant
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Server-side assistant · Separates facts, assumptions & hypotheses
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <form onSubmit={submit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-medium text-slate-500 block mb-1">Task Mode</label>
                <select value={taskType} onChange={(e) => setTaskType(e.target.value as IndustrialAITaskType)} className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                  {AI_TASK_LABELS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 block mb-1">Level</label>
                <select value={level} onChange={(e) => setLevel(e.target.value as IndustrialLearningLevel)} className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                  {(['Basic', 'Intermediate', 'Advanced'] as IndustrialLearningLevel[]).map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            </div>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask about granulation scale-up, tablet defects, GMP/Schedule M interpretation, SOP outlines, validation protocols, or GPAT viva..."
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500">
                {!isAuthenticated ? 'Sign in required' : quotaRemaining !== null ? `${quotaRemaining} daily calls left` : 'Human verification required'}
              </span>
              <button
                type="submit"
                disabled={loading || !isAuthenticated}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                Generate Response
              </button>
            </div>
          </form>

          {error && (
            <div className="text-xs px-3 py-2 rounded-md border border-rose-300 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {result && (
            <div className="space-y-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div className="p-3 rounded-md bg-amber-50/70 dark:bg-amber-950/20 border border-amber-300/60 dark:border-amber-800 text-amber-800 dark:text-amber-300">
                {result.verificationDisclaimer}
              </div>

              <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap text-slate-800 dark:text-slate-200 leading-relaxed">
                {result.answerMarkdown}
              </div>

              {result.factsAndPrinciples.length > 0 && (
                <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-semibold text-teal-700 dark:text-teal-400">Confirmed Principles (Facts)</div>
                  {result.factsAndPrinciples.map((f, i) => <div key={i}>• {f}</div>)}
                </div>
              )}

              {result.assumptionsAndDependencies.length > 0 && (
                <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-semibold text-slate-700 dark:text-slate-300">Assumptions & Product/Jurisdiction Dependencies</div>
                  {result.assumptionsAndDependencies.map((a, i) => <div key={i}>• {a}</div>)}
                </div>
              )}

              {result.hypothesesToVerify.length > 0 && (
                <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-semibold text-amber-700 dark:text-amber-400">Hypotheses Requiring Verification</div>
                  {result.hypothesesToVerify.map((h, i) => <div key={i}>? {h}</div>)}
                </div>
              )}

              {result.suggestedReferences.length > 0 && (
                <div className="text-slate-500">
                  <strong>Suggested References:</strong> {result.suggestedReferences.join(' · ')}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
