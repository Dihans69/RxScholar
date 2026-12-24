import React, { useEffect, useState } from 'react';
import {
  X,
  BookOpen,
  SearchCode,
  Lightbulb,
  GitCompare,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { ResearchItem } from '../../types';
import { aiPhase3Client, PublicAIOptions } from '../../services/aiPhase3Client';
import { DiagramSpecRenderer } from './DiagramSpecRenderer';
import type { AIGeneratedContentDoc, ResearchGapReportDoc } from '../../types/firebasePhase1';

interface ResearchIntelligenceWorkspaceProps {
  papers: ResearchItem[];
  onClose: () => void;
}

type WorkspaceMode = 'literature_review' | 'gap_analysis' | 'research_questions' | 'compare';

export const ResearchIntelligenceWorkspace: React.FC<ResearchIntelligenceWorkspaceProps> = ({
  papers,
  onClose,
}) => {
  const [mode, setMode] = useState<WorkspaceMode>('literature_review');
  const [options, setOptions] = useState<PublicAIOptions | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => papers.slice(0, 3).map((p) => p.id));
  const [topic, setTopic] = useState('Novel Pharmaceutical Formulations & Clinical Outcomes');
  const [writingStyle, setWritingStyle] = useState('academic');
  const [language, setLanguage] = useState('English');
  const [educationLevel, setEducationLevel] = useState('M.Pharm');
  const [focusCriteria, setFocusCriteria] = useState(
    'Study Design, Drug/Formulation, Analytical Methods, Key Outcomes, Limitations'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [litResult, setLitResult] = useState<AIGeneratedContentDoc | null>(null);
  const [gapResult, setGapResult] = useState<ResearchGapReportDoc | null>(null);
  const [savedGaps, setSavedGaps] = useState<ResearchGapReportDoc[]>([]);
  const [questionsResult, setQuestionsResult] = useState<Record<string, unknown> | null>(null);
  const [compareResult, setCompareResult] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    aiPhase3Client.getPublicOptions().then((opts) => {
      setOptions(opts);
      if (opts.supportedLanguages?.[0]) setLanguage(opts.supportedLanguages[0]);
      if (opts.writingStyles?.[0]) setWritingStyle(opts.writingStyles[0]);
    }).catch(() => {});

    aiPhase3Client.listGapReports().then(setSavedGaps).catch(() => {});
  }, []);

  const selectedInlinePapers = papers
    .filter((p) => selectedIds.includes(p.id))
    .map((p) => ({
      id: p.id,
      paperId: p.id,
      pmid: p.pmid,
      doi: p.doi,
      title: p.title,
      abstract: p.abstract,
      authors: p.authors,
      journal: p.journal,
      publicationDate: p.publicationDate,
      publicationYear: p.publicationYear,
      sourceURL: p.sourceUrl,
      fullTextAvailability: p.fullTextAvailability,
      fullTextUrl: p.fullTextUrl,
      verificationStatus: p.isVerified ? 'Verified' : 'Unverified',
    }));

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (mode === 'literature_review') {
        const doc = await aiPhase3Client.generateLiteratureReview({
          topic,
          paperIds: selectedIds,
          inlinePapers: selectedInlinePapers,
          writingStyle,
          language,
          educationLevel,
        });
        setLitResult(doc);
      } else if (mode === 'gap_analysis') {
        const rep = await aiPhase3Client.analyzeResearchGaps({
          topicOrCategory: topic,
          paperIds: selectedIds,
          inlinePapers: selectedInlinePapers,
          writingStyle,
          language,
          isPublic: true,
        });
        setGapResult(rep);
        setSavedGaps((prev) => [rep, ...prev]);
      } else if (mode === 'research_questions') {
        const qRes = await aiPhase3Client.generateResearchQuestions({
          topic,
          paperIds: selectedIds,
          inlinePapers: selectedInlinePapers,
          educationLevel,
          language,
        });
        setQuestionsResult(qRes);
      } else if (mode === 'compare') {
        const cRes = await aiPhase3Client.comparePapers({
          paperIds: selectedIds,
          inlinePapers: selectedInlinePapers,
          focusCriteria,
          language,
        });
        setCompareResult(cRes);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const togglePaper = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 10 ? [...prev, id] : prev
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-6xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-4 flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs text-teal-400 font-semibold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Multi-Paper Scientific Intelligence Workspace</span>
              {options?.activeModelDisplay && (
                <span className="text-slate-400 font-normal">· {options.activeModelDisplay}</span>
              )}
            </div>
            <h2 className="text-lg font-bold">Literature Synthesis, Gap Detection & Comparison</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            aria-label="Close intelligence workspace"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-6 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
          {(
            [
              { id: 'literature_review', label: 'Literature Review', icon: BookOpen },
              { id: 'gap_analysis', label: 'Research Gap Analyzer', icon: SearchCode },
              { id: 'research_questions', label: 'Hypotheses & Questions', icon: Lightbulb },
              { id: 'compare', label: 'Compare Studies', icon: GitCompare },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMode(item.id);
                  setError(null);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-purple-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Paper Selection & Parameters */}
          <form onSubmit={handleRun} className="lg:col-span-5 space-y-4">
            {mode !== 'compare' ? (
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Research Topic / Domain
                </span>
                <input
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs dark:text-white"
                />
              </label>
            ) : (
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Comparison Criteria
                </span>
                <input
                  value={focusCriteria}
                  onChange={(e) => setFocusCriteria(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs dark:text-white"
                />
              </label>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Style</span>
                <select
                  value={writingStyle}
                  onChange={(e) => setWritingStyle(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs dark:text-white"
                >
                  {(options?.writingStyles || ['academic', 'concise', 'detailed', 'clinical']).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Language</span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs dark:text-white"
                >
                  {(options?.supportedLanguages || ['English']).map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>Source Papers ({selectedIds.length} selected)</span>
                <span className="text-[11px] font-normal text-slate-500">Select 2–10 papers</span>
              </div>
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {papers.slice(0, 25).map((p) => {
                  const checked = selectedIds.includes(p.id);
                  return (
                    <label
                      key={p.id}
                      className={`p-2.5 rounded-lg border flex items-start gap-2.5 text-xs cursor-pointer ${
                        checked
                          ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-400 dark:border-purple-700'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePaper(p.id)}
                        className="mt-0.5"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                          {p.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {p.journal} · {p.publicationYear || '2026'} {p.pmid ? `· PMID ${p.pmid}` : ''}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || selectedIds.length === 0}
              className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>
                {loading
                  ? 'Synthesizing with Gemini...'
                  : mode === 'literature_review'
                  ? 'Generate Literature Review'
                  : mode === 'gap_analysis'
                  ? 'Analyze Research Gaps'
                  : mode === 'research_questions'
                  ? 'Generate Hypotheses & Questions'
                  : 'Compare Selected Papers'}
              </span>
            </button>
          </form>

          {/* Right: Output Viewport */}
          <div className="lg:col-span-7 space-y-4">
            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {mode === 'literature_review' && litResult && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-[11px] font-mono text-purple-600 dark:text-purple-400">
                    Unverified AI Synthesis Draft · Model: {litResult.modelUsed} · Basis: {litResult.sourceBasis}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{litResult.title}</h3>
                  <div className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {litResult.markdownBody}
                  </div>
                </div>
                {litResult.diagramSpecs?.map((diag) => (
                  <DiagramSpecRenderer key={diag.id} spec={diag} />
                ))}
                {litResult.citations?.length > 0 && (
                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      Grounded Citations ({litResult.citations.length})
                    </div>
                    {litResult.citations.map((c, idx) => (
                      <div key={idx} className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center justify-between gap-2">
                        <span>
                          [{idx + 1}] {c.title} {c.pmid ? `(PMID: ${c.pmid})` : ''}
                        </span>
                        {c.sourceUrl && (
                          <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-purple-600 shrink-0">
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {mode === 'gap_analysis' && (gapResult || savedGaps.length > 0) && (
              <div className="space-y-4">
                {gapResult && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Gap Analysis: {gapResult.topicOrCategory}
                      </h3>
                      <span className="font-mono text-[11px] text-purple-600 dark:text-purple-400">
                        {gapResult.modelUsed}
                      </span>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200 mb-1">Under-Explored Areas</div>
                      <ul className="list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                        {gapResult.underExploredAreas.map((g, i) => (
                          <li key={i}>{g}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200 mb-1">Methodological & Formulation Gaps</div>
                      <ul className="list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                        {[...gapResult.methodologicalWeaknesses, ...gapResult.formulationAndDeliveryGaps].map((g, i) => (
                          <li key={i}>{g}</li>
                        ))}
                      </ul>
                    </div>
                    {gapResult.proposedHypotheses.length > 0 && (
                      <div>
                        <div className="font-semibold text-slate-800 dark:text-slate-200 mb-1">Proposed Hypotheses</div>
                        <ul className="list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                          {gapResult.proposedHypotheses.map((h, i) => (
                            <li key={i}>{h}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {savedGaps.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Saved Gap Reports ({savedGaps.length})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {savedGaps.slice(0, 5).map((r) => (
                        <button
                          key={r.reportId}
                          type="button"
                          onClick={() => setGapResult(r)}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 cursor-pointer"
                        >
                          {r.topicOrCategory}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {mode === 'research_questions' && questionsResult && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Novel Research Questions & Experimental Proposals
                </h3>
                {Array.isArray(questionsResult.researchQuestions) &&
                  (questionsResult.researchQuestions as Array<Record<string, unknown>>).map((q, idx) => (
                    <div key={idx} className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {idx + 1}. {String(q.question || '')}
                      </div>
                      <div className="text-slate-600 dark:text-slate-300">
                        <strong>Hypothesis:</strong> {String(q.hypothesis || '')}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
                        <strong>Study Design:</strong> {String(q.suggestedDesign || '')}
                      </div>
                    </div>
                  ))}
              </div>
            )}

            {mode === 'compare' && compareResult && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Multi-Study Comparison Matrix ({String(compareResult.comparedCount || selectedIds.length)} papers)
                </h3>
                {typeof compareResult.synthesisSummary === 'string' && (
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{compareResult.synthesisSummary}</p>
                )}
                {Array.isArray(compareResult.comparisonMatrix) && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                          <th className="py-2 pr-3">Paper</th>
                          <th className="py-2 px-3">Design</th>
                          <th className="py-2 px-3">Outcomes</th>
                          <th className="py-2 pl-3">Limitations</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {(compareResult.comparisonMatrix as Array<Record<string, unknown>>).map((row, idx) => (
                          <tr key={idx}>
                            <td className="py-2 pr-3 font-semibold text-slate-900 dark:text-white">
                              {String(row.paperTitle || `Paper ${idx + 1}`)}
                            </td>
                            <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{String(row.studyDesign || '')}</td>
                            <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{String(row.keyOutcomes || '')}</td>
                            <td className="py-2 pl-3 text-slate-500 dark:text-slate-400">{String(row.limitations || '')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {!litResult && !gapResult && !questionsResult && !compareResult && !loading && !error && (
              <div className="py-20 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                <CheckCircle2 className="w-6 h-6 mx-auto text-purple-500/70" />
                <p>Select papers on the left and run real Gemini synthesis grounded strictly in the selected publications.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
