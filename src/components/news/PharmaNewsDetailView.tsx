import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ExternalLink,
  Bookmark,
  Share2,
  Flag,
  Sparkles,
  BookOpen,
  FlaskConical,
  History,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  Loader2,
  Copy,
  Check,
} from 'lucide-react';
import type {
  PharmaNewsAIExplainer,
  PharmaNewsArticle,
  PharmaNewsCorrection,
  PharmaNewsResearchImpactResult,
  PharmaNewsVersion,
} from '../../types/pharmaNews';
import { PharmaNewsService } from '../../services/pharmaNewsService';

interface PharmaNewsDetailViewProps {
  article: PharmaNewsArticle;
  isBookmarked: boolean;
  isAuthenticated: boolean;
  aiEnabled: boolean;
  onBack: () => void;
  onToggleBookmark: (articleId: string) => void;
  onArticleUpdated: (updated: PharmaNewsArticle) => void;
}

type AITab = 'summary' | 'explainer' | 'impact' | 'history';

export const PharmaNewsDetailView: React.FC<PharmaNewsDetailViewProps> = ({
  article,
  isBookmarked,
  isAuthenticated,
  aiEnabled,
  onBack,
  onToggleBookmark,
  onArticleUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<AITab>('summary');
  const [versions, setVersions] = useState<PharmaNewsVersion[]>([]);
  const [corrections, setCorrections] = useState<PharmaNewsCorrection[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(false);

  const [summarizing, setSummarizing] = useState(false);
  const [explainerLevel, setExplainerLevel] = useState<
    'Beginner' | 'Pharmacy Student' | 'Researcher / Professional'
  >('Pharmacy Student');
  const [explainer, setExplainer] = useState<PharmaNewsAIExplainer | null>(null);
  const [explaining, setExplaining] = useState(false);

  const [impact, setImpact] = useState<PharmaNewsResearchImpactResult | null>(null);
  const [analyzingImpact, setAnalyzingImpact] = useState(false);

  const [aiError, setAiError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportText, setReportText] = useState('');
  const [reportStatus, setReportStatus] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingMeta(true);
    setExplainer(null);
    setImpact(null);
    setAiError(null);
    PharmaNewsService.getArticleDetail(article.id)
      .then((res) => {
        if (!active) return;
        setVersions(res.versions || []);
        setCorrections(res.corrections || []);
      })
      .catch(() => {
        // Non-blocking metadata fetch
      })
      .finally(() => {
        if (active) setLoadingMeta(false);
      });
    return () => {
      active = false;
    };
  }, [article.id]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(article.originalUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleGenerateSummary = async () => {
    setAiError(null);
    setSummarizing(true);
    try {
      const res = await PharmaNewsService.aiSummarize(article.id);
      onArticleUpdated({ ...article, aiSummary: res.summary });
    } catch (err: any) {
      setAiError(err?.message || 'Unable to generate summary.');
    } finally {
      setSummarizing(false);
    }
  };

  const handleExplain = async (
    level: 'Beginner' | 'Pharmacy Student' | 'Researcher / Professional'
  ) => {
    setExplainerLevel(level);
    setAiError(null);
    setExplaining(true);
    try {
      const res = await PharmaNewsService.aiExplain(article.id, level);
      setExplainer(res.result);
    } catch (err: any) {
      setAiError(err?.message || 'Unable to generate explanation.');
    } finally {
      setExplaining(false);
    }
  };

  const handleImpact = async () => {
    setAiError(null);
    setAnalyzingImpact(true);
    try {
      const res = await PharmaNewsService.aiAnalyzeImpact(article.id);
      setImpact(res.result);
    } catch (err: any) {
      setAiError(err?.message || 'Unable to analyze research impact.');
    } finally {
      setAnalyzingImpact(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportText.trim()) return;
    setReportStatus(null);
    try {
      await PharmaNewsService.reportIssue(article.id, reportText.trim());
      setReportStatus('Issue report logged for editorial review.');
      setReportText('');
      setReportOpen(false);
      const res = await PharmaNewsService.getArticleDetail(article.id);
      setCorrections(res.corrections || []);
    } catch (err: any) {
      setReportStatus(err?.message || 'Sign in required to submit a report.');
    }
  };

  const isOfficial =
    article.sourceClassification === 'Official Regulatory Source' ||
    article.sourceClassification === 'Official Government Source';

  const formattedDate = article.publishedAt
    ? new Date(article.publishedAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Date not specified by source';

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Intelligence Feed</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onToggleBookmark(article.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
              isBookmarked
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-500 dark:text-slate-950 dark:border-sky-500'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
            <span>{isBookmarked ? 'Saved' : 'Save'}</span>
          </button>

          <button
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Source URL Copied' : 'Share Source'}</span>
          </button>

          <button
            onClick={() => setReportOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            <Flag className="w-3.5 h-3.5" />
            <span>Report Issue</span>
          </button>
        </div>
      </div>

      {/* Retraction / Correction Banner */}
      {(article.retracted || article.correctionNotice) && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wide">
              {article.retracted ? 'Retracted Notice' : 'Editorial Correction Notice'}
            </p>
            <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
              {article.correctionNotice || 'This record has been flagged as retracted or corrected by editorial review.'}
            </p>
          </div>
        </div>
      )}

      {reportStatus && (
        <div className="text-xs px-4 py-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
          {reportStatus}
        </div>
      )}

      {reportOpen && (
        <form
          onSubmit={handleReportSubmit}
          className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
        >
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
            Report factual inaccuracy, broken source link, or outdated status
          </p>
          <textarea
            value={reportText}
            onChange={(e) => setReportText(e.target.value)}
            rows={2}
            placeholder="Describe what needs editorial review..."
            className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {isAuthenticated ? 'Submitted directly to the editorial review queue.' : 'Sign in required to submit reports.'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isAuthenticated || !reportText.trim()}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 disabled:opacity-50"
              >
                Submit Report
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Primary Article Header & Attributed Summary */}
      <article className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6">
        <div className="space-y-3">
          {/* Unboxed Metadata Line */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span
              className={`font-bold uppercase tracking-wider ${
                article.priority === 'critical'
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-sky-700 dark:text-sky-400'
              }`}
            >
              {article.category}
            </span>
            <span>·</span>
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {isOfficial ? 'Official Source' : article.sourceClassification}
            </span>
            <span>·</span>
            <span>{article.region}</span>
            <span>·</span>
            <span className="font-mono tabular-nums">{formattedDate}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              {article.verificationStatus}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-slate-900 dark:text-white leading-tight">
            {article.headline}
          </h1>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Source: <strong className="text-slate-800 dark:text-slate-200">{article.sourceName}</strong>
            </span>
            {article.organization && (
              <>
                <span>·</span>
                <span>{article.organization}</span>
              </>
            )}
            <span>·</span>
            <span className="font-mono tabular-nums text-[11px]">
              Retrieved {new Date(article.retrievedAt).toLocaleDateString()}
            </span>
          </div>
        </div>

        {/* Attributed Excerpt / Summary */}
        <div className="space-y-2 border-t border-b border-slate-100 dark:border-slate-800 py-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Attributed Summary (Full text hosted at original source)
          </p>
          <p className="text-sm sm:text-[15px] text-slate-800 dark:text-slate-200 leading-relaxed">
            {article.summary}
          </p>
          <div className="pt-3 flex flex-wrap items-center gap-4">
            <a
              href={article.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 text-xs font-semibold hover:opacity-90 transition"
            >
              <span>Open Original Source</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            {article.trialId && (
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                Trial ID: {article.trialId}
              </span>
            )}
            {article.doi && (
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                DOI: {article.doi}
              </span>
            )}
            {article.pmid && (
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                PMID: {article.pmid}
              </span>
            )}
          </div>
        </div>

        {/* Structured Entity Row */}
        {(article.entities.drugs.length > 0 ||
          article.entities.diseases.length > 0 ||
          article.entities.technologies.length > 0 ||
          article.entities.organizations.length > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {article.entities.drugs.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">Drugs / Molecules</p>
                <p className="text-slate-800 dark:text-slate-200 leading-snug">
                  {article.entities.drugs.join(' · ')}
                </p>
              </div>
            )}
            {article.entities.diseases.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">Conditions</p>
                <p className="text-slate-800 dark:text-slate-200 leading-snug">
                  {article.entities.diseases.join(' · ')}
                </p>
              </div>
            )}
            {article.entities.technologies.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">Technologies</p>
                <p className="text-slate-800 dark:text-slate-200 leading-snug">
                  {article.entities.technologies.join(' · ')}
                </p>
              </div>
            )}
            {article.entities.organizations.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">Organizations</p>
                <p className="text-slate-800 dark:text-slate-200 leading-snug">
                  {article.entities.organizations.join(' · ')}
                </p>
              </div>
            )}
          </div>
        )}
      </article>

      {/* Intelligence & Audit Tabs */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="flex flex-wrap items-center gap-1 px-4 pt-3 border-b border-slate-200 dark:border-slate-800">
          {[
            { id: 'summary' as AITab, label: 'AI Summary', icon: Sparkles },
            { id: 'explainer' as AITab, label: '3-Level Explainer', icon: BookOpen },
            { id: 'impact' as AITab, label: 'Research Impact', icon: FlaskConical },
            { id: 'history' as AITab, label: `Versions & Log (${versions.length})`, icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition ${
                  active
                    ? 'border-sky-600 text-sky-700 dark:border-sky-400 dark:text-sky-300'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-6 space-y-4">
          {aiError && (
            <div className="text-xs px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
              {aiError}
            </div>
          )}

          {/* TAB 1: AI SUMMARIZER */}
          {activeTab === 'summary' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Structured Brief & Source Alignment Check
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    AI assists with summarizing the attributed source only. It never grants official verification status.
                  </p>
                </div>
                <button
                  onClick={handleGenerateSummary}
                  disabled={!isAuthenticated || !aiEnabled || summarizing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 disabled:opacity-50"
                >
                  {summarizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{article.aiSummary ? 'Regenerate Brief' : 'Generate Brief'}</span>
                </button>
              </div>

              {!isAuthenticated && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sign in to run AI summarization and save briefs.
                </p>
              )}

              {article.aiSummary ? (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <span>
                      Mode: {article.aiSummary.source === 'gemini' ? 'Gemini AI' : 'Structured Reference Fallback'}
                    </span>
                    <span>·</span>
                    <span>Model: {article.aiSummary.model}</span>
                    <span>·</span>
                    <span>Alignment: {article.aiSummary.validationStatus}</span>
                    <span>·</span>
                    <span>v{article.aiSummary.version}</span>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Executive Summary</p>
                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                      {article.aiSummary.shortSummary}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Detailed Brief</p>
                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {article.aiSummary.detailedSummary}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Key Findings</p>
                      <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                        {article.aiSummary.keyFindings.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Key Takeaways</p>
                      <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                        {article.aiSummary.keyTakeaways.map((t, i) => (
                          <li key={i}>{t}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Pharmaceutical Relevance
                      </p>
                      <p className="text-slate-700 dark:text-slate-300">{article.aiSummary.pharmaceuticalRelevance}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Student & Researcher Impact
                      </p>
                      <p className="text-slate-700 dark:text-slate-300">{article.aiSummary.studentResearcherImpact}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                  No AI brief generated yet for this article. Click Generate Brief to produce a source-aligned summary.
                </p>
              )}
            </div>
          )}

          {/* TAB 2: 3-LEVEL EXPLAINER */}
          {activeTab === 'explainer' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {(['Beginner', 'Pharmacy Student', 'Researcher / Professional'] as const).map((level) => (
                  <button
                    key={level}
                    onClick={() => handleExplain(level)}
                    disabled={!isAuthenticated || explaining}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition disabled:opacity-50 ${
                      explainerLevel === level && explainer
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-500 dark:text-slate-950 dark:border-sky-500'
                        : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {level}
                  </button>
                ))}
                {explaining && <Loader2 className="w-4 h-4 animate-spin text-sky-600" />}
              </div>

              {!isAuthenticated && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sign in to generate level-tailored explanations.
                </p>
              )}

              {explainer && (
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div className="flex items-center gap-2 font-mono text-[11px] text-slate-500">
                    <span>Level: {explainer.level}</span>
                    <span>·</span>
                    <span>
                      {explainer.source === 'gemini' ? `Gemini (${explainer.model})` : 'Structured Reference Fallback'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                    {explainer.explanation}
                  </p>
                  {explainer.keyTerms.length > 0 && (
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">Key Terms</p>
                      <p className="text-slate-700 dark:text-slate-300">{explainer.keyTerms.join(' · ')}</p>
                    </div>
                  )}
                  {explainer.limitations.length > 0 && (
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Evidence Limitations
                      </p>
                      <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-400">
                        {explainer.limitations.map((l, i) => (
                          <li key={i}>{l}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: RESEARCH IMPACT */}
          {activeTab === 'impact' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Evaluates potential relevance across pharmaceutical disciplines while separating established facts from implications.
                </p>
                <button
                  onClick={handleImpact}
                  disabled={!isAuthenticated || analyzingImpact}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 disabled:opacity-50"
                >
                  {analyzingImpact ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FlaskConical className="w-3.5 h-3.5" />
                  )}
                  <span>Analyze Impact</span>
                </button>
              </div>

              {impact && (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-[11px] font-mono text-slate-500">
                    {impact.source === 'gemini' ? `Gemini (${impact.model})` : 'Structured Reference Fallback'}
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{impact.summary}</p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-400">
                          <th className="py-2 pr-4 font-semibold">Discipline</th>
                          <th className="py-2 pr-4 font-semibold">Implication</th>
                          <th className="py-2 font-semibold">Basis</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {impact.disciplines.map((d, i) => (
                          <tr key={i}>
                            <td className="py-2.5 pr-4 font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                              {d.discipline}
                            </td>
                            <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">{d.implication}</td>
                            <td className="py-2.5 whitespace-nowrap font-mono text-[11px] text-slate-500">
                              {d.certainty}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {impact.limitations.length > 0 && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                      <p className="font-semibold text-slate-700 dark:text-slate-300">Scope & Limitations</p>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {impact.limitations.map((lim, idx) => (
                          <li key={idx}>{lim}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: VERSIONS & CORRECTIONS */}
          {activeTab === 'history' && (
            <div className="space-y-5 text-xs">
              {loadingMeta && (
                <div className="flex items-center gap-2 text-slate-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Loading revision history...</span>
                </div>
              )}
              <div>
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Version History (Current: v{article.version})
                </h3>
                {versions.length === 0 ? (
                  <p className="text-slate-500">No prior revisions recorded.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {versions.map((v) => (
                      <div key={v.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-100 mr-2">
                            v{v.version}
                          </span>
                          <span className="text-slate-700 dark:text-slate-300">{v.changeReason}</span>
                        </div>
                        <span className="font-mono text-[11px] text-slate-400">
                          {new Date(v.changedAt).toLocaleString()} · {v.changedBy}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Corrections & Reports ({corrections.length})
                </h3>
                {corrections.length === 0 ? (
                  <p className="text-slate-500 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    No corrections or open flags recorded.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {corrections.map((c) => (
                      <div key={c.id} className="py-2.5 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-800 dark:text-slate-100">{c.correctionType}</span>
                          <span className="text-slate-400">·</span>
                          <span className="font-mono text-[11px] text-slate-500">{c.status}</span>
                          <span className="text-slate-400">·</span>
                          <span className="font-mono text-[11px] text-slate-400">
                            {new Date(c.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300">{c.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
