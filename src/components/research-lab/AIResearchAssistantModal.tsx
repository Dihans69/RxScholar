import React, { useState } from 'react';
import {
  Sparkles,
  X,
  Search,
  BookOpen,
  Scale,
  Lightbulb,
  Activity,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Copy,
  PlusCircle,
  Cpu,
  ExternalLink,
  ShieldCheck,
  Send,
  RotateCcw,
} from 'lucide-react';
import { researchService } from '../../services/researchService';
import { EvidenceClassificationBadge } from './EvidenceClassificationBadge';
import type { ResearchAIResponse } from '../../server/researchAIService';

interface AIResearchAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialAction?: string;
  initialQuery?: string;
  initialTarget?: string;
  initialCompoundA?: string;
  initialCompoundB?: string;
  onAddResultToProject?: (title: string, summary: string, evidenceType: any) => void;
}

export const AIResearchAssistantModal: React.FC<AIResearchAssistantModalProps> = ({
  isOpen,
  onClose,
  initialAction = 'identify-gaps-and-hypotheses',
  initialQuery = '',
  initialTarget = '',
  initialCompoundA = '',
  initialCompoundB = '',
  onAddResultToProject,
}) => {
  const [activeAction, setActiveAction] = useState<string>(initialAction);
  const [query, setQuery] = useState(initialQuery);
  const [targetName, setTargetName] = useState(initialTarget);
  const [compoundA, setCompoundA] = useState(initialCompoundA || 'Lead Candidate (RX-701)');
  const [compoundB, setCompoundB] = useState(initialCompoundB || 'Reference Drug (Dapagliflozin)');
  const [customPrompt, setCustomPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<ResearchAIResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [addedToProject, setAddedToProject] = useState(false);

  if (!isOpen) return null;

  const handleRunAnalysis = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsLoading(true);
    setAnalysisResult(null);

    try {
      const res = await researchService.callResearchAI({
        action: activeAction,
        query: query.trim() || targetName.trim() || 'Drug Discovery Research',
        targetName: targetName.trim(),
        compoundA: compoundA.trim(),
        compoundB: compoundB.trim(),
        customPrompt: customPrompt.trim(),
      });
      setAnalysisResult(res);
    } catch (err) {
      console.error('Research AI error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyMarkdown = () => {
    if (!analysisResult) return;
    const text = `# ${analysisResult.title}\n\n${analysisResult.executiveSummary}\n\n${analysisResult.detailedAnalysis}\n\n## Classified Scientific Evidence:\n${analysisResult.classifiedEvidence?.map((e) => `- [${e.type}] ${e.statement} (${e.citationOrBasis || 'Ref'})`).join('\n')}\n\n## Hypotheses:\n${analysisResult.suggestedHypotheses?.map((h) => `- ${h}`).join('\n')}\n\n## Disclaimer:\n${analysisResult.safetyAndIntegrityDisclaimer}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAddToProject = () => {
    if (!analysisResult || !onAddResultToProject) return;
    onAddResultToProject(
      analysisResult.title,
      analysisResult.executiveSummary,
      'Computational Prediction'
    );
    setAddedToProject(true);
    setTimeout(() => setAddedToProject(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-4xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>RxScholar Research AI</span>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  Pharma Scientific Assistant
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Grounded pharmaceutical intelligence: literature search, compound comparison, gap identification, and SAR predictions.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Type Selector Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto py-3 border-b border-slate-100 dark:border-slate-800/80 text-xs shrink-0">
          {[
            { id: 'identify-gaps-and-hypotheses', label: 'Gaps & Hypotheses', icon: Lightbulb },
            { id: 'compare-compounds', label: 'Head-to-Head Comparison', icon: Scale },
            { id: 'explain-mechanism', label: 'Mechanism & Pathways', icon: Activity },
            { id: 'literature-search', label: 'Scientific Literature', icon: BookOpen },
            { id: 'suggest-next-steps', label: 'Assay & Preclinical Plan', icon: ShieldCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeAction === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveAction(tab.id);
                  setAnalysisResult(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition ${
                  isSelected
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Modal Content */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4">
          {/* Query Controls */}
          <form onSubmit={handleRunAnalysis} className="space-y-3 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
            {activeAction === 'compare-compounds' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Compound A (Lead Candidate)
                  </label>
                  <input
                    type="text"
                    value={compoundA}
                    onChange={(e) => setCompoundA(e.target.value)}
                    placeholder="e.g. RX-701 or Atorvastatin"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Compound B (Reference Comparator)
                  </label>
                  <input
                    type="text"
                    value={compoundB}
                    onChange={(e) => setCompoundB(e.target.value)}
                    placeholder="e.g. Dapagliflozin or Rosuvastatin"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Research Subject / Target / Compound
                  </label>
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. SGLT2 dual inhibitors, Lipid Nanoparticles for fibrosis"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Biological Target / Receptor (Optional)
                  </label>
                  <input
                    type="text"
                    value={targetName}
                    onChange={(e) => setTargetName(e.target.value)}
                    placeholder="e.g. HMG-CoA Reductase or EGFR Kinase"
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Specific Research Question / Laboratory Data / Context (Optional)
              </label>
              <textarea
                rows={2}
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="Add specific in vitro data, concentration curves, cell lines, or chemical linker questions..."
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-xs transition"
              >
                <Sparkles className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                {isLoading ? 'Synthesizing Scientific Intelligence...' : 'Generate Research Analysis'}
              </button>
            </div>
          </form>

          {/* Analysis Results View */}
          {analysisResult && (
            <div className="space-y-5 animate-fade-in">
              {/* Result Action Bar */}
              <div className="flex items-center justify-between bg-slate-100 dark:bg-slate-800/80 p-3 rounded-lg text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {analysisResult.title}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    [{analysisResult.modelUsed}]
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopyMarkdown}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 transition"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copied ? 'Copied!' : 'Copy Markdown'}
                  </button>

                  {onAddResultToProject && (
                    <button
                      onClick={handleAddToProject}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 text-white font-medium hover:bg-blue-500 transition"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      {addedToProject ? 'Added!' : 'Add to Project'}
                    </button>
                  )}
                </div>
              </div>

              {/* Executive Summary */}
              <div className="p-4 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/80">
                <h4 className="text-xs font-bold text-blue-900 dark:text-blue-300 uppercase tracking-wider mb-1">
                  Executive Research Summary
                </h4>
                <p className="text-xs text-blue-950 dark:text-blue-200 leading-relaxed">
                  {analysisResult.executiveSummary}
                </p>
              </div>

              {/* Classified Evidence Badges & Statements */}
              {analysisResult.classifiedEvidence && analysisResult.classifiedEvidence.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2.5 flex items-center justify-between">
                    <span>Evidence Categorization (Scientific Rigor)</span>
                    <span className="text-[10px] text-slate-400 font-normal">
                      Verified vs Computational vs Hypothesis
                    </span>
                  </h4>

                  <div className="space-y-2">
                    {analysisResult.classifiedEvidence.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-start gap-2">
                          <EvidenceClassificationBadge type={item.type} size="sm" />
                          <span className="text-slate-800 dark:text-slate-200 font-medium">
                            {item.statement}
                          </span>
                        </div>
                        {item.citationOrBasis && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono shrink-0">
                            Basis: {item.citationOrBasis}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Detailed Markdown Analysis */}
              {analysisResult.detailedAnalysis && (
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2">
                    In-Depth Scientific Dissection
                  </h4>
                  <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap font-sans">
                    {analysisResult.detailedAnalysis}
                  </div>
                </div>
              )}

              {/* Suggested Hypotheses & Recommended Assays */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {analysisResult.suggestedHypotheses && analysisResult.suggestedHypotheses.length > 0 && (
                  <div className="p-4 rounded-xl bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60">
                    <h5 className="text-xs font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <Lightbulb className="w-3.5 h-3.5" />
                      Suggested Testable Hypotheses
                    </h5>
                    <ul className="space-y-1.5 text-xs text-amber-950 dark:text-amber-200">
                      {analysisResult.suggestedHypotheses.map((h, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-amber-600 font-bold">•</span>
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {analysisResult.recommendedExperiments && analysisResult.recommendedExperiments.length > 0 && (
                  <div className="p-4 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/60">
                    <h5 className="text-xs font-bold text-emerald-900 dark:text-emerald-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Recommended In Vitro / In Vivo Assays
                    </h5>
                    <ul className="space-y-1.5 text-xs text-emerald-950 dark:text-emerald-200">
                      {analysisResult.recommendedExperiments.map((exp, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-emerald-600 font-bold">•</span>
                          <span>{exp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Scientific Literature References */}
              {analysisResult.keyLiteratureReferences && analysisResult.keyLiteratureReferences.length > 0 && (
                <div>
                  <h5 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2">
                    Key Literature References & DOIs
                  </h5>
                  <div className="space-y-1.5">
                    {analysisResult.keyLiteratureReferences.map((ref, i) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">{ref.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {ref.authors} — <i>{ref.journal}</i> ({ref.year})
                          </div>
                        </div>
                        {ref.doi && (
                          <a
                            href={`https://doi.org/${ref.doi}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-blue-600 font-mono text-[11px] hover:underline"
                          >
                            DOI <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Scientific Integrity Disclaimer */}
              <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <span>{analysisResult.safetyAndIntegrityDisclaimer}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
