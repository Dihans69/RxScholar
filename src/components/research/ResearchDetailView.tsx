import React, { useState } from 'react';
import {
  ChevronLeft,
  Bookmark,
  Share2,
  Quote,
  ExternalLink,
  Sparkles,
  CheckCircle2,
  Calendar,
  Layers,
  BookOpen,
  FlaskConical,
  Award,
  ShieldCheck,
  FileText,
  HelpCircle,
  ArrowRight,
  Send,
  UserCheck,
  Building,
  Target,
  ListOrdered,
  AlertTriangle,
  Lightbulb,
} from 'lucide-react';
import { ResearchItem } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { CitationModal } from './CitationModal';
import { ShareResearchModal } from './ShareResearchModal';
import { aiPhase3Client } from '../../services/aiPhase3Client';
import type { ResearchAnalysisDoc } from '../../types/firebasePhase1';

interface ResearchDetailViewProps {
  research: ResearchItem;
  allResearch: ResearchItem[];
  onBack: () => void;
  onSelectRelated: (item: ResearchItem) => void;
}

export const ResearchDetailView: React.FC<ResearchDetailViewProps> = ({
  research,
  allResearch,
  onBack,
  onSelectRelated,
}) => {
  const { toggleBookmark, isBookmarked } = useAuth();
  const [showCitationModal, setShowCitationModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'study' | 'ai' | 'references'>('study');

  // Interactive AI Q&A & Live 15-Point Intelligence for this paper
  const [userQuestion, setUserQuestion] = useState('');
  const [qaHistory, setQaHistory] = useState<
    Array<{ q: string; a: string; evidence?: string[]; model?: string; limitations?: string }>
  >([]);
  const [isAsking, setIsAsking] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);
  const [liveAnalysis, setLiveAnalysis] = useState<ResearchAnalysisDoc | null>(null);
  const [analyzingPaper, setAnalyzingPaper] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const bookmarked = isBookmarked(research.id);
  const year = research.publicationYear || (research.publicationDate ? new Date(research.publicationDate).getFullYear() : 2026);
  const pubmedUrl = research.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${research.pmid}/` : undefined;
  const doiUrl = research.doi ? `https://doi.org/${research.doi}` : pubmedUrl || research.sourceUrl;
  const parsedPubDate = research.publicationDate ? new Date(research.publicationDate) : null;
  const formattedPubDate =
    parsedPubDate && !Number.isNaN(parsedPubDate.getTime())
      ? parsedPubDate.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
      : research.publicationDate || String(year);

  const inlinePaperPayload = {
    id: research.id,
    paperId: research.id,
    pmid: research.pmid,
    doi: research.doi,
    title: research.title,
    abstract: research.abstract,
    authors: research.authors,
    journal: research.journal,
    publicationDate: research.publicationDate,
    publicationYear: year,
    sourceURL: research.sourceUrl,
    fullTextAvailability: research.fullTextAvailability,
    fullTextUrl: research.fullTextUrl,
    verificationStatus: research.isVerified ? 'Verified' : 'Unverified',
  };

  // Find related research items (by category or shared tags, excluding self)
  const relatedResearch = allResearch
    .filter((r) => r.id !== research.id && (r.category === research.category || r.subjectId === research.subjectId || r.tags?.some(t => research.tags?.includes(t))))
    .slice(0, 3);

  const handleGenerateFullAnalysis = async () => {
    setAnalyzingPaper(true);
    setAnalysisError(null);
    try {
      const analysis = await aiPhase3Client.analyzePaper({
        paperId: research.id,
        inlinePaper: inlinePaperPayload,
      });
      setLiveAnalysis(analysis);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Unable to generate AI analysis.');
    } finally {
      setAnalyzingPaper(false);
    }
  };

  const handleAskAI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userQuestion.trim() || isAsking) return;

    const currentQ = userQuestion.trim();
    setUserQuestion('');
    setIsAsking(true);
    setQaError(null);

    try {
      const res = await aiPhase3Client.askPaperQuestion({
        paperId: research.id,
        inlinePaper: inlinePaperPayload,
        question: currentQ,
      });
      setQaHistory((prev) => [
        ...prev,
        {
          q: currentQ,
          a: res.answer,
          evidence: res.directEvidenceFromPaper,
          model: res.modelUsed,
          limitations: res.limitationsOrMissingDetails,
        },
      ]);
    } catch (err) {
      setQaError(err instanceof Error ? err.message : 'Paper Q&A request failed.');
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in pb-20">
      {/* Top Navigation & Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          id="research-back-btn"
          onClick={onBack}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold border border-slate-200 dark:border-slate-800 transition shadow-2xs"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Research Hub</span>
        </button>

        <div className="flex items-center gap-2">
          {/* Copy Citation Button */}
          <button
            id="detail-cite-btn"
            onClick={() => setShowCitationModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200 dark:border-slate-800 transition shadow-2xs"
          >
            <Quote className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
            <span className="hidden sm:inline">Cite Paper</span>
          </button>

          {/* Share Button */}
          <button
            id="detail-share-btn"
            onClick={() => setShowShareModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200 dark:border-slate-800 transition shadow-2xs"
          >
            <Share2 className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
            <span className="hidden sm:inline">Share</span>
          </button>

          {/* Bookmark Button */}
          <button
            id="detail-bookmark-btn"
            onClick={() =>
              toggleBookmark({
                itemType: 'research',
                itemId: research.id,
                itemTitle: research.title,
                itemSubject: research.journal,
              })
            }
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border transition shadow-2xs ${
              bookmarked
                ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-800'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" fill={bookmarked ? 'currentColor' : 'none'} />
            <span>{bookmarked ? 'Saved' : 'Bookmark'}</span>
          </button>

          {/* Verified PMC Full Text Link */}
          {research.fullTextAvailability === 'available' && research.fullTextUrl && (
            <a
              id="detail-pmc-fulltext-link"
              href={research.fullTextUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs"
            >
              <span>PMC Full Text</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          {/* External Original Link */}
          {doiUrl && (
            <a
              id="detail-original-paper-link"
              href={doiUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition shadow-xs"
            >
              <span>{research.doi ? 'Open Original' : 'Open PubMed'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>

      {/* Main Research Card Container */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-10 border border-slate-200 dark:border-slate-800 shadow-xs space-y-8">
        {/* Badges & Meta Line */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-900 dark:text-purple-300 font-bold uppercase text-[11px] tracking-wider border border-purple-200 dark:border-purple-900/60">
              {research.journal}
            </span>
            <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-[11px]">
              {research.category || research.subjectId}
            </span>
            {research.researchType && (
              <span className="px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold">
                {research.researchType}
              </span>
            )}
            {research.isVerified && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold border border-emerald-200 dark:border-emerald-900/50">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Verified Peer-Reviewed</span>
              </span>
            )}
          </div>

          <div className="text-slate-400 dark:text-slate-500 text-xs flex items-center gap-3 ml-auto">
            <span>Published: {formattedPubDate}</span>
            {research.views && <span>• {research.views} views</span>}
          </div>
        </div>

        {/* Paper Title */}
        <div className="space-y-3">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold font-serif text-slate-900 dark:text-white leading-tight">
            {research.title}
          </h1>

          {/* Authors & Affiliations */}
          <div className="space-y-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            <div>
              <strong className="text-slate-900 dark:text-white">Authors: </strong>
              <span>{research.authors.join(', ')}</span>
            </div>

            {research.authorAffiliations && research.authorAffiliations.length > 0 && (
              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-start gap-1.5 pt-0.5">
                <Building className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{research.authorAffiliations.join('; ')}</span>
              </div>
            )}

            {/* DOI, PMID, PMC & Metrics Bar */}
            <div className="pt-2 flex flex-wrap items-center gap-3 text-xs">
              {research.pmid && pubmedUrl && (
                <a
                  href={pubmedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 px-2.5 py-1 rounded-md border border-indigo-100 dark:border-indigo-900/40 hover:underline inline-flex items-center gap-1"
                >
                  <span>PMID: {research.pmid}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {research.pmcId && (
                <span className="font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-md border border-emerald-100 dark:border-emerald-900/40">
                  {research.pmcId}
                </span>
              )}
              {research.doi && (
                <div className="font-mono text-purple-700 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/40 px-2.5 py-1 rounded-md border border-purple-100 dark:border-purple-900/40">
                  DOI: {research.doi}
                </div>
              )}
              {research.volumeIssue && (
                <span className="text-slate-500 dark:text-slate-400">{research.volumeIssue}</span>
              )}
              {research.impactFactor && (
                <span className="text-slate-700 dark:text-slate-300 font-semibold flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-amber-500" />
                  <span>Journal Impact Factor: {research.impactFactor}</span>
                </span>
              )}
              {research.citationCount && (
                <span className="text-slate-500 dark:text-slate-400">
                  Citations: {research.citationCount}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Academic Source Notice & Disclaimer */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Peer-Reviewed Journal Publication</span>
              <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                (RxScholar Academic Digest & Discovery Index)
              </span>
            </div>
            <p className="leading-relaxed text-[11px]">
              This structured breakdown is an educational summary of the original peer-reviewed publication indexed in <em>{research.journal}</em>. To view full supplementary experimental figures and data tables, visit the official publisher repository via DOI.
            </p>
          </div>
        </div>

        {/* View Switcher Tabs: Detailed Study Breakdown vs AI Digest vs References */}
        <div className="border-b border-slate-200 dark:border-slate-800 flex items-center gap-4">
          <button
            onClick={() => setActiveTab('study')}
            className={`pb-3 text-xs sm:text-sm font-bold transition border-b-2 flex items-center gap-2 ${
              activeTab === 'study'
                ? 'border-purple-600 text-purple-700 dark:text-purple-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Full Study Breakdown</span>
          </button>

          <button
            onClick={() => setActiveTab('ai')}
            className={`pb-3 text-xs sm:text-sm font-bold transition border-b-2 flex items-center gap-2 ${
              activeTab === 'ai'
                ? 'border-purple-600 text-purple-700 dark:text-purple-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            <span>AI Research Synthesis</span>
            {research.aiSummary && (
              <span className="px-1.5 py-0.2 rounded bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 text-[10px] font-bold">
                Ready
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('references')}
            className={`pb-3 text-xs sm:text-sm font-bold transition border-b-2 flex items-center gap-2 ${
              activeTab === 'references'
                ? 'border-purple-600 text-purple-700 dark:text-purple-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>References ({research.references?.length || 0})</span>
          </button>
        </div>

        {/* TAB 1: FULL STUDY BREAKDOWN */}
        {activeTab === 'study' && (
          <div className="space-y-7 animate-fade-in">
            {/* Abstract */}
            <div className="space-y-2">
              <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-purple-600" />
                <span>Published Study Abstract</span>
              </h2>
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed font-sans">
                {research.abstract}
              </div>
            </div>

            {/* Research Objective */}
            {research.objective && (
              <div className="space-y-2">
                <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                  <Target className="w-4 h-4 text-indigo-600" />
                  <span>Research Objective & Hypothesis</span>
                </h2>
                <div className="p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 text-xs sm:text-sm text-indigo-950 dark:text-indigo-200 leading-relaxed">
                  {research.objective}
                </div>
              </div>
            )}

            {/* Methodology */}
            {research.methodology && (
              <div className="space-y-2">
                <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-cyan-600" />
                  <span>Methodology & Experimental Protocol</span>
                </h2>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {research.methodology}
                </div>
              </div>
            )}

            {/* Key Findings */}
            {research.keyFindings && research.keyFindings.length > 0 && (
              <div className="bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-2 text-purple-950 dark:text-purple-200 font-bold text-xs uppercase tracking-wider">
                  <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  <span>Key Research Findings & Quantitative Breakthroughs</span>
                </div>
                <ul className="space-y-2.5">
                  {research.keyFindings.map((finding, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 text-xs sm:text-sm text-purple-950 dark:text-purple-200 leading-relaxed"
                    >
                      <CheckCircle2 className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0 mt-1" />
                      <span>{finding}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Results */}
            {research.results && (
              <div className="space-y-2">
                <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                  <ListOrdered className="w-4 h-4 text-emerald-600" />
                  <span>Results & Primary Outcomes</span>
                </h2>
                <div className="p-4 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-xs sm:text-sm text-emerald-950 dark:text-emerald-200 leading-relaxed">
                  {research.results}
                </div>
              </div>
            )}

            {/* Conclusion & Clinical Significance */}
            <div className="space-y-2">
              <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-500" />
                <span>Conclusion & Clinical / Industrial Implications</span>
              </h2>
              <div className="p-5 rounded-2xl bg-amber-50/40 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed space-y-2">
                <p>{research.conclusion || research.researchSummary}</p>
                {research.whyItMatters && (
                  <p className="font-semibold pt-1 border-t border-amber-200/60 dark:border-amber-900/60">
                    <strong>Translational Significance:</strong> {research.whyItMatters}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: AI RESEARCH SYNTHESIS */}
        {activeTab === 'ai' && (
          <div className="space-y-6 animate-fade-in">
            {/* Top AI Header & Trigger */}
            <div className="p-4 rounded-2xl bg-linear-to-r from-purple-50 via-indigo-50 to-purple-50 dark:from-purple-950/40 dark:via-indigo-950/40 dark:to-purple-950/40 border border-purple-200 dark:border-purple-800 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-xs shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {liveAnalysis?.modelUsed || research.aiSummary?.model || 'RxScholar Gemini Research Engine'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {liveAnalysis
                      ? `Source Basis: ${liveAnalysis.sourceBasis.replace(/_/g, ' ')} · Evidence: ${liveAnalysis.evidenceStrength}`
                      : 'Source-grounded multi-layered research analysis & paper Q&A'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleGenerateFullAnalysis}
                disabled={analyzingPaper}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{analyzingPaper ? 'Analyzing Paper...' : liveAnalysis ? 'Refresh AI Analysis' : 'Generate Deep AI Analysis'}</span>
              </button>
            </div>

            {analysisError && (
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{analysisError}</span>
              </div>
            )}

            {liveAnalysis && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-2">
                <div className="font-semibold text-slate-900 dark:text-white">
                  Methodology, Drugs & Formulations Extracted
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{liveAnalysis.analysisDepthNote}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">Objective: </span>
                    <span className="text-slate-600 dark:text-slate-300">{liveAnalysis.studyObjective}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">Methodology: </span>
                    <span className="text-slate-600 dark:text-slate-300">{liveAnalysis.methodologySummary}</span>
                  </div>
                  {liveAnalysis.drugsStudied.length > 0 && (
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">Drugs Studied: </span>
                      <span className="text-slate-600 dark:text-slate-300">{liveAnalysis.drugsStudied.join(', ')}</span>
                    </div>
                  )}
                  {liveAnalysis.researchGaps.length > 0 && (
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">Identified Gaps: </span>
                      <span className="text-slate-600 dark:text-slate-300">{liveAnalysis.researchGaps.join('; ')}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* AI Breakdown Sections */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Plain English Explanation */}
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-purple-700 dark:text-purple-400 flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 text-purple-600" />
                  <span>Plain Language Summary</span>
                </h4>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {liveAnalysis?.plainSummary ||
                    research.aiSummary?.simpleExplanation ||
                    research.researchSummary ||
                    research.abstract ||
                    'Click "Generate Deep AI Analysis" to produce a grounded plain-language digest from this paper.'}
                </p>
              </div>

              {/* Practical Significance */}
              <div className="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-emerald-600" />
                  <span>Practical Clinical Relevance</span>
                </h4>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {liveAnalysis?.clinicalOrIndustrySignificance ||
                    research.aiSummary?.practicalSignificance ||
                    research.whyItMatters ||
                    'Translational and clinical implications derived from source metadata.'}
                </p>
              </div>
            </div>

            {/* Critical Points & Limitations */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Important Points */}
              <div className="p-5 rounded-2xl bg-purple-50/40 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-purple-950 dark:text-purple-300">
                  Key Findings & Source Facts
                </h4>
                <ul className="space-y-2">
                  {(liveAnalysis?.keyFindings?.length
                    ? liveAnalysis.keyFindings
                    : research.aiSummary?.importantPoints || research.keyFindings || []
                  ).map((pt, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-purple-950 dark:text-purple-200">
                      <CheckCircle2 className="w-3.5 h-3.5 text-purple-600 shrink-0 mt-0.5" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Study Limitations */}
              <div className="p-5 rounded-2xl bg-rose-50/40 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/40 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-rose-950 dark:text-rose-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>Study Limitations & Scope</span>
                </h4>
                <ul className="space-y-2">
                  {(liveAnalysis?.limitations?.length
                    ? liveAnalysis.limitations
                    : research.aiSummary?.limitations || [
                        research.fullTextAvailability === 'available'
                          ? 'Evaluate statistical power and clinical cohort generalizability before practice adoption.'
                          : 'Abstract-only indexing: consult full text via DOI/PubMed for complete protocol tables.',
                      ]
                  ).map((lim, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-rose-950 dark:text-rose-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0 mt-1.5" />
                      <span>{lim}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Interactive Paper Q&A Assistant */}
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-600" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  Ask AI About This Paper (Source-Grounded)
                </h4>
              </div>

              {qaError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
                  {qaError}
                </div>
              )}

              {/* Q&A Chat List */}
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {qaHistory.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ask any methodological, pharmacokinetic, or clinical question about this publication. Responses cite only facts verified in the available paper text.
                  </p>
                ) : (
                  qaHistory.map((item, idx) => (
                    <div key={idx} className="space-y-1.5 text-xs">
                      <div className="p-2.5 rounded-xl bg-purple-100/60 dark:bg-purple-950/50 text-purple-950 dark:text-purple-200 font-semibold">
                        Q: {item.q}
                      </div>
                      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 leading-relaxed space-y-1.5">
                        <p>{item.a}</p>
                        {item.limitations && (
                          <p className="text-[11px] text-amber-700 dark:text-amber-300">
                            Scope note: {item.limitations}
                          </p>
                        )}
                        {item.model && (
                          <div className="text-[10px] font-mono text-slate-400">
                            Model: {item.model}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Question Input */}
              <form onSubmit={handleAskAI} className="flex gap-2">
                <input
                  type="text"
                  value={userQuestion}
                  onChange={(e) => setUserQuestion(e.target.value)}
                  placeholder="Ask about dosage, methodology, outcomes, or study limitations..."
                  className="flex-1 px-3.5 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500 focus:outline-none dark:text-white"
                />
                <button
                  type="submit"
                  disabled={isAsking || !userQuestion.trim()}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isAsking ? 'Analyzing...' : 'Ask'}</span>
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 3: REFERENCES */}
        {activeTab === 'references' && (
          <div className="space-y-4 animate-fade-in">
            <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Primary Citations & Bibliography
            </h2>

            {research.references && research.references.length > 0 ? (
              <ol className="space-y-3 list-decimal list-inside text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-serif">
                {research.references.map((ref, idx) => (
                  <li
                    key={idx}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800"
                  >
                    <span>{ref}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Refer to publisher repository via DOI for complete bibliography.
              </p>
            )}
          </div>
        )}

        {/* Tags & MeSH Descriptors Bar */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          {research.meshTerms && research.meshTerms.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">MeSH Terms:</span>
              {research.meshTerms.map((term) => (
                <span
                  key={term}
                  className="px-2.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-medium border border-indigo-100 dark:border-indigo-900/50"
                >
                  {term}
                </span>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Keywords:</span>
            {research.tags?.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium"
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* RELATED RESEARCH SECTION */}
      {relatedResearch.length > 0 && (
        <div className="space-y-4 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold font-serif text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-purple-600" />
              <span>Related Peer-Reviewed Research</span>
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Matched in {research.category || 'Discipline'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {relatedResearch.map((item) => (
              <div
                key={item.id}
                onClick={() => onSelectRelated(item)}
                className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-300 dark:hover:border-purple-700 hover:shadow-xs transition cursor-pointer space-y-2 flex flex-col justify-between group"
              >
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-purple-700 dark:text-purple-400 uppercase tracking-wider">
                    {item.journal}
                  </span>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 group-hover:text-purple-600 transition leading-snug">
                    {item.title}
                  </h4>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span>{item.publicationYear || 2026}</span>
                  <span className="text-purple-600 dark:text-purple-400 font-bold flex items-center gap-1">
                    <span>View</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Citation Modal */}
      {showCitationModal && (
        <CitationModal research={research} onClose={() => setShowCitationModal(false)} />
      )}

      {/* Share Modal */}
      {showShareModal && (
        <ShareResearchModal research={research} onClose={() => setShowShareModal(false)} />
      )}
    </div>
  );
};
