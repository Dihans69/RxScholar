import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  FileText,
  FolderPlus,
  GitCompare,
  Globe2,
  Loader2,
  MessageSquare,
  Quote,
  Sparkles,
  Star,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Trash2,
} from 'lucide-react';
import type {
  LiteratureAIAnalysisRecord,
  LiteratureOALocation,
  LiteraturePaperRecord,
  LiteratureReviewProject,
  UserPaperCollection,
  UserPaperLibraryEntry,
  UserReadingProgress,
} from '../../types/literatureCenter';
import { LiteratureCenterService } from '../../services/literatureCenterService';
import { LiteraturePdfReader } from './LiteraturePdfReader';

type AnalyzerSubTab = 'summary' | 'sections' | 'pharma' | 'quality' | 'qa';

const OA_STATUS_LABEL: Record<LiteraturePaperRecord['oaStatus'], string> = {
  'metadata-only': 'Metadata only — no abstract or full text',
  'abstract-available': 'Bibliographic record with abstract (full text not verified free)',
  'free-full-text': 'Free full text available',
  'open-access-pdf': 'Open-access PDF verified',
  'publisher-hosted': 'Publisher-hosted (may require subscription)',
  'institutional-access': 'Institutional access required',
  'user-uploaded-pdf': 'Private PDF uploaded by you',
  restricted: 'Restricted / subscription-only',
};

interface LiteraturePaperDetailProps {
  paper: LiteraturePaperRecord;
  libraryEntry?: UserPaperLibraryEntry;
  collections: UserPaperCollection[];
  reviews: LiteratureReviewProject[];
  progress?: UserReadingProgress;
  isAuthenticated: boolean;
  aiEnabled: boolean;
  isCompared: boolean;
  onBack: () => void;
  onSavePaper: (paper: LiteraturePaperRecord, collectionIds?: string[]) => Promise<UserPaperLibraryEntry | null>;
  onRemovePaper: (paperId: string) => Promise<void>;
  onEntryUpdated: (entry: UserPaperLibraryEntry) => void;
  onProgressUpdated: (progress: UserReadingProgress) => void;
  onToggleCompare: (paper: LiteraturePaperRecord) => void;
  onCitePaper: (paper: LiteraturePaperRecord) => void;
  onAddToReview: (reviewId: string, paper: LiteraturePaperRecord) => Promise<void>;
}

export const LiteraturePaperDetail: React.FC<LiteraturePaperDetailProps> = ({
  paper: initialPaper,
  libraryEntry,
  collections,
  reviews,
  progress,
  isAuthenticated,
  aiEnabled,
  isCompared,
  onBack,
  onSavePaper,
  onRemovePaper,
  onEntryUpdated,
  onProgressUpdated,
  onToggleCompare,
  onCitePaper,
  onAddToReview,
}) => {
  const [paper, setPaper] = useState<LiteraturePaperRecord>(initialPaper);
  const [showReader, setShowReader] = useState(false);
  const [oaLocations, setOaLocations] = useState<LiteratureOALocation[]>(initialPaper.oaLocations || []);
  const [discoveringOA, setDiscoveringOA] = useState(false);
  const [oaMessage, setOaMessage] = useState<string | null>(null);

  // Library edits
  const [notes, setNotes] = useState(libraryEntry?.notes || '');
  const [tagsInput, setTagsInput] = useState((libraryEntry?.tags || []).join(', '));
  const [readStatus, setReadStatus] = useState<UserPaperLibraryEntry['readStatus']>(
    libraryEntry?.readStatus || 'unread'
  );
  const [selectedCollections, setSelectedCollections] = useState<string[]>(libraryEntry?.collectionIds || []);
  const [savingMeta, setSavingMeta] = useState(false);
  const [metaStatus, setMetaStatus] = useState<string | null>(null);
  const [selectedReviewId, setSelectedReviewId] = useState(reviews[0]?.id || '');
  const [extractedText, setExtractedText] = useState<string>(libraryEntry?.extractedTextPreview || '');

  // AI Analyzer
  const [analyzerTab, setAnalyzerTab] = useState<AnalyzerSubTab>('summary');
  const [analyses, setAnalyses] = useState<LiteratureAIAnalysisRecord[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Critical Q&A
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [qaHistory, setQaHistory] = useState<
    Array<{ q: string; a: string; basis: string; source: string; model: string }>
  >([]);

  useEffect(() => {
    setPaper(initialPaper);
    setOaLocations(initialPaper.oaLocations || []);
    setExtractedText(libraryEntry?.extractedTextPreview || '');
    setNotes(libraryEntry?.notes || '');
    setTagsInput((libraryEntry?.tags || []).join(', '));
    setReadStatus(libraryEntry?.readStatus || 'unread');
    setSelectedCollections(libraryEntry?.collectionIds || []);
  }, [initialPaper, libraryEntry]);

  useEffect(() => {
    if (!isAuthenticated || !paper.id) return;
    LiteratureCenterService.getAnalyses(paper.id)
      .then((res) => setAnalyses(res.items || []))
      .catch(() => {});
  }, [isAuthenticated, paper.id]);

  const latestAnalysis = analyses[0] || null;

  const handleDiscoverOA = async () => {
    setDiscoveringOA(true);
    setOaMessage(null);
    try {
      const res = await LiteratureCenterService.discoverOpenAccess({
        doi: paper.doi,
        pmid: paper.pmid,
        pmcId: paper.pmcId,
      });
      setOaLocations(res.locations || []);
      setPaper((prev) => ({
        ...prev,
        oaLocations: res.locations || [],
        isOpenAccess: prev.isOpenAccess || (res.locations || []).some((l) => l.verifiedAccessible),
      }));
      setOaMessage(
        res.locations?.length
          ? `Checked open-access repositories: found ${res.locations.length} location(s).`
          : 'No open-access full-text copy was found in PMC or Europe PMC. This record remains bibliographic/abstract-only.'
      );
    } catch (err: any) {
      setOaMessage(err?.message || 'Open-access lookup failed.');
    } finally {
      setDiscoveringOA(false);
    }
  };

  const handleSaveMeta = async () => {
    if (!libraryEntry) {
      const saved = await onSavePaper(paper, selectedCollections);
      if (saved) setMetaStatus('Saved to your personal library.');
      return;
    }
    setSavingMeta(true);
    setMetaStatus(null);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await LiteratureCenterService.updateLibraryEntry(paper.id, {
        notes,
        tags,
        readStatus,
        collectionIds: selectedCollections,
      });
      onEntryUpdated(res.entry);
      setMetaStatus('Library record updated.');
    } catch (err: any) {
      setMetaStatus(err?.message || 'Failed to update record.');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleToggleImportant = async () => {
    if (!libraryEntry) return;
    try {
      const res = await LiteratureCenterService.updateLibraryEntry(paper.id, {
        important: !libraryEntry.important,
      });
      onEntryUpdated(res.entry);
    } catch {
      // handled silently
    }
  };

  const handleRunAnalysis = async () => {
    if (!isAuthenticated) {
      setAiError('Sign in to run and save AI paper analyses.');
      return;
    }
    setAnalyzing(true);
    setAiError(null);
    try {
      const res = await LiteratureCenterService.aiAnalyze(
        paper,
        extractedText.trim() ? extractedText.trim() : undefined
      );
      setAnalyses((prev) => [res.analysis, ...prev]);
    } catch (err: any) {
      setAiError(err?.message || 'AI analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    if (!isAuthenticated) {
      setAiError('Sign in to ask critical questions about this paper.');
      return;
    }
    setAsking(true);
    setAiError(null);
    try {
      const res = await LiteratureCenterService.aiAsk(
        paper,
        q,
        extractedText.trim() ? extractedText.trim() : undefined
      );
      setQaHistory((prev) => [
        { q, a: res.answer, basis: res.basis, source: res.source, model: res.model },
        ...prev,
      ]);
      setQuestion('');
    } catch (err: any) {
      setAiError(err?.message || 'Question failed.');
    } finally {
      setAsking(false);
    }
  };

  const handleOpenReader = async () => {
    if (!libraryEntry) {
      if (!isAuthenticated) {
        setMetaStatus('Sign in and save this paper to use the private PDF reader & annotations.');
        return;
      }
      const saved = await onSavePaper(paper, selectedCollections);
      if (!saved) return;
    }
    setShowReader(true);
  };

  if (showReader && libraryEntry) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setShowReader(false)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Paper Details
        </button>
        <LiteraturePdfReader
          entry={libraryEntry}
          initialProgress={progress}
          isAuthenticated={isAuthenticated}
          onEntryUpdated={onEntryUpdated}
          onProgressUpdated={onProgressUpdated}
          onExtractedTextReady={(text) => setExtractedText(text)}
          onClose={() => setShowReader(false)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Literature Center
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenReader}
            className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            {libraryEntry?.uploadedPdf ? 'Open Uploaded PDF' : 'Open PDF Reader'}
          </button>

          <button
            type="button"
            onClick={() => onCitePaper(paper)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Quote className="w-3.5 h-3.5" />
            Cite
          </button>

          <button
            type="button"
            onClick={() => onToggleCompare(paper)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              isCompared
                ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            {isCompared ? 'In Compare List' : 'Compare'}
          </button>

          {libraryEntry ? (
            <>
              <button
                type="button"
                onClick={handleToggleImportant}
                className={`p-1.5 rounded-lg border cursor-pointer ${
                  libraryEntry.important
                    ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400'
                    : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-amber-500'
                }`}
                title="Toggle important"
              >
                <Star className={`w-4 h-4 ${libraryEntry.important ? 'fill-current' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => onRemovePaper(paper.id)}
                className="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-1 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onSavePaper(paper, selectedCollections)}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5" />
              Save to Library
            </button>
          )}
        </div>
      </div>

      {/* Retraction Alert */}
      {paper.isRetracted && (
        <div className="p-4 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Retraction Notice Detected</p>
            <p className="mt-0.5">
              Source metadata flags this publication as retracted or withdrawn. Verify the publisher notice before citing.
            </p>
          </div>
        </div>
      )}

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left: Bibliographic & AI */}
        <div className="lg:col-span-2 space-y-6">
          <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-indigo-700 dark:text-indigo-400 uppercase tracking-wide">
                {paper.sources.join(' · ')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{paper.publicationYear || 'Year n/a'}</span>
              {paper.studyDesign && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{paper.studyDesign}</span>
                </>
              )}
              {paper.species && paper.species !== 'Unspecified' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{paper.species}</span>
                </>
              )}
              {paper.citationCount !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{paper.citationCount} citations</span>
                </>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug">
              {paper.title}
            </h1>

            <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {paper.authors.length > 0 ? paper.authors.join(', ') : 'Authors not listed in source metadata'}
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 dark:border-slate-800 pt-3">
              <em className="font-medium text-slate-800 dark:text-slate-200">{paper.journal || 'Journal not specified'}</em>
              {paper.volume && <span className="font-mono">Vol. {paper.volume}</span>}
              {paper.issue && <span className="font-mono">({paper.issue})</span>}
              {paper.pages && <span className="font-mono">pp. {paper.pages}</span>}
              {paper.publicationDate && <span className="font-mono">{paper.publicationDate}</span>}
              {paper.publisher && <span>· {paper.publisher}</span>}
              {paper.language && <span>· {paper.language}</span>}
            </div>

            {/* Identifiers Row */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-mono text-slate-600 dark:text-slate-400 pt-1">
              {paper.doi && (
                <a
                  href={`https://doi.org/${encodeURIComponent(paper.doi)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 inline-flex items-center gap-1"
                >
                  DOI: {paper.doi} <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {paper.pmid && (
                <a
                  href={`https://pubmed.ncbi.nlm.nih.gov/${paper.pmid}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 inline-flex items-center gap-1"
                >
                  PMID: {paper.pmid} <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {paper.pmcId && (
                <a
                  href={`https://pmc.ncbi.nlm.nih.gov/articles/${paper.pmcId}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 inline-flex items-center gap-1"
                >
                  {paper.pmcId} <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {paper.nctId && (
                <a
                  href={`https://clinicaltrials.gov/study/${paper.nctId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 inline-flex items-center gap-1"
                >
                  {paper.nctId} <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {/* Clinical Trial Details if applicable */}
            {paper.nctId && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                <div className="font-semibold text-slate-900 dark:text-slate-100">Clinical Trial Registration Metadata</div>
                <div className="text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-3 gap-y-1">
                  {paper.trialPhase && <span>Phase: <strong>{paper.trialPhase}</strong></span>}
                  {paper.trialStatus && <span>Status: <strong>{paper.trialStatus}</strong></span>}
                  {paper.trialSponsor && <span>Sponsor: <strong>{paper.trialSponsor}</strong></span>}
                  <span>Results posted: <strong>{paper.trialHasResults ? 'Yes' : 'No'}</strong></span>
                </div>
                {paper.trialInterventions && paper.trialInterventions.length > 0 && (
                  <div className="text-slate-600 dark:text-slate-400">
                    Interventions: {paper.trialInterventions.join(', ')}
                  </div>
                )}
              </div>
            )}

            {/* Abstract */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Abstract
              </h2>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                {paper.abstract || 'No abstract was supplied by the indexed source database.'}
              </p>
            </div>

            {/* Affiliations / MeSH / Keywords */}
            {(paper.meshTerms.length > 0 || paper.keywords.length > 0) && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                {paper.meshTerms.length > 0 && (
                  <div>
                    <span className="font-semibold text-slate-600 dark:text-slate-400">MeSH Terms: </span>
                    <span className="text-slate-700 dark:text-slate-300">{paper.meshTerms.join(' · ')}</span>
                  </div>
                )}
                {paper.keywords.length > 0 && (
                  <div>
                    <span className="font-semibold text-slate-600 dark:text-slate-400">Keywords: </span>
                    <span className="text-slate-700 dark:text-slate-300">{paper.keywords.join(' · ')}</span>
                  </div>
                )}
              </div>
            )}

            {paper.affiliations.length > 0 && (
              <details className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <summary className="cursor-pointer font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200">
                  Author Affiliations ({paper.affiliations.length})
                </summary>
                <ul className="mt-2 space-y-1 text-slate-600 dark:text-slate-400 list-disc pl-5">
                  {paper.affiliations.slice(0, 12).map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </details>
            )}
          </article>

          {/* AI Paper Analyzer */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>AI Paper Analyzer &amp; Critical Reading</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Basis:{' '}
                  <strong className="text-slate-700 dark:text-slate-300">
                    {extractedText.trim()
                      ? 'Uploaded PDF text + metadata'
                      : paper.abstract
                      ? 'Abstract & metadata only'
                      : 'Metadata only'}
                  </strong>
                  . AI never fabricates unavailable sections or declares quality from abstract alone.
                </p>
              </div>
              <button
                type="button"
                disabled={analyzing || !aiEnabled}
                onClick={handleRunAnalysis}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {analyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                {latestAnalysis ? 'Re-Run Analysis' : 'Analyze Paper'}
              </button>
            </div>

            {!aiEnabled && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
                AI analysis is currently disabled by an administrator.
              </div>
            )}

            {aiError && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
                {aiError}
              </div>
            )}

            <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800">
              {(
                [
                  { id: 'summary', label: 'Complete Summary' },
                  { id: 'sections', label: 'Section-wise' },
                  { id: 'pharma', label: 'Pharma Extraction' },
                  { id: 'quality', label: 'Quality Observations' },
                  { id: 'qa', label: 'Critical Q&A' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAnalyzerTab(t.id)}
                  className={`px-3 py-2 text-xs font-semibold border-b-2 transition cursor-pointer ${
                    analyzerTab === t.id
                      ? 'border-indigo-600 text-indigo-700 dark:text-indigo-400'
                      : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {analyzerTab !== 'qa' && !latestAnalysis && (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Click <strong>Analyze Paper</strong> to generate a grounded structured analysis based strictly on the available{' '}
                {extractedText.trim() ? 'uploaded PDF text' : 'abstract and metadata'}.
              </div>
            )}

            {latestAnalysis && analyzerTab === 'summary' && (
              <div className="space-y-4 text-xs">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  v{latestAnalysis.version} · basis: {latestAnalysis.basis} · source: {latestAnalysis.source} · model: {latestAnalysis.model}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    ['Background', latestAnalysis.summary.background],
                    ['Research Problem', latestAnalysis.summary.problem],
                    ['Objective', latestAnalysis.summary.objective],
                    ['Hypothesis', latestAnalysis.summary.hypothesis],
                    ['Methodology', latestAnalysis.summary.methodology],
                    ['Materials / Drugs', latestAnalysis.summary.materials],
                    ['Experimental Design', latestAnalysis.summary.experimentalDesign],
                    ['Population / Model', latestAnalysis.summary.populationOrModel],
                    ['Statistical Analysis', latestAnalysis.summary.statisticalAnalysis],
                    ['Conclusion', latestAnalysis.summary.conclusion],
                  ].map(([label, val]) => (
                    <div key={label} className="space-y-1">
                      <div className="font-bold text-slate-800 dark:text-slate-200">{label}</div>
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{val || 'Not stated in provided text.'}</p>
                    </div>
                  ))}
                </div>
                {[
                  ['Main Findings', latestAnalysis.summary.mainFindings],
                  ['Limitations', latestAnalysis.summary.limitations],
                  ['Future Directions', latestAnalysis.summary.futureDirections],
                ].map(([label, items]) => (
                  <div key={label as string} className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="font-bold text-slate-800 dark:text-slate-200">{label as string}</div>
                    {(items as string[])?.length ? (
                      <ul className="list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-400">
                        {(items as string[]).map((it, idx) => (
                          <li key={idx}>{it}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-slate-500">Not stated in provided text.</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {latestAnalysis && analyzerTab === 'sections' && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {latestAnalysis.sections.map((s) => (
                  <div key={s.section} className="py-2.5 flex flex-col sm:flex-row sm:items-start gap-2">
                    <div className="w-40 shrink-0 font-semibold text-slate-800 dark:text-slate-200">
                      {s.section}
                      <span className="block text-[11px] font-normal text-slate-500">
                        {s.status === 'analyzed' ? 'Analyzed' : 'Not available'}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{s.notes}</p>
                  </div>
                ))}
              </div>
            )}

            {latestAnalysis && analyzerTab === 'pharma' && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {Object.entries(latestAnalysis.pharmaExtraction || {}).map(([k, v]) => (
                      <tr key={k}>
                        <td className="py-2 pr-4 font-semibold text-slate-700 dark:text-slate-300 align-top whitespace-nowrap">
                          {k}
                        </td>
                        <td className="py-2 text-slate-600 dark:text-slate-400 leading-relaxed">
                          {v || 'Not reported in available text'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {latestAnalysis && analyzerTab === 'quality' && (
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200">
                  {latestAnalysis.qualityObservations.evidenceNote}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="font-bold text-slate-800 dark:text-slate-200">Study Design</div>
                    <p className="text-slate-600 dark:text-slate-400">{latestAnalysis.qualityObservations.studyDesign}</p>
                  </div>
                  <div>
                    <div className="font-bold text-slate-800 dark:text-slate-200">Sample Size Info</div>
                    <p className="text-slate-600 dark:text-slate-400">{latestAnalysis.qualityObservations.sampleSizeInfo}</p>
                  </div>
                  <div>
                    <div className="font-bold text-slate-800 dark:text-slate-200">Controls / Comparators</div>
                    <p className="text-slate-600 dark:text-slate-400">{latestAnalysis.qualityObservations.controlsInfo}</p>
                  </div>
                  <div>
                    <div className="font-bold text-slate-800 dark:text-slate-200">Reproducibility Notes</div>
                    <p className="text-slate-600 dark:text-slate-400">{latestAnalysis.qualityObservations.reproducibilityNotes}</p>
                  </div>
                </div>
                {[
                  ['Strengths', latestAnalysis.qualityObservations.strengths],
                  ['Limitations', latestAnalysis.qualityObservations.limitations],
                  ['Potential Bias Risks', latestAnalysis.qualityObservations.biasRisks],
                ].map(([label, arr]) => (
                  <div key={label as string}>
                    <div className="font-bold text-slate-800 dark:text-slate-200">{label as string}</div>
                    <ul className="list-disc pl-5 text-slate-600 dark:text-slate-400 space-y-0.5 mt-1">
                      {(arr as string[]).map((it, i) => (
                        <li key={i}>{it}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            {analyzerTab === 'qa' && (
              <div className="space-y-4">
                <form onSubmit={handleAsk} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Ask a specific question about methods, results, dosage, or limitations..."
                    className="flex-1 px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={asking || !question.trim()}
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {asking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MessageSquare className="w-3.5 h-3.5" />}
                    Ask Paper
                  </button>
                </form>
                <div className="space-y-3">
                  {qaHistory.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Answers are strictly grounded in the {extractedText.trim() ? 'uploaded PDF text' : 'abstract & metadata'}.
                    </p>
                  ) : (
                    qaHistory.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs"
                      >
                        <div className="font-bold text-slate-900 dark:text-white">{item.q}</div>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">{item.a}</p>
                        <div className="text-[11px] font-mono text-slate-500">
                          basis: {item.basis} · source: {item.source} · {item.model}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right: Access, Library Metadata, Review Assignment */}
        <aside className="space-y-5">
          {/* Access & Full-Text Status */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Access &amp; Full Text
              </h3>
              <Globe2 className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {OA_STATUS_LABEL[paper.oaStatus]}
            </p>
            <button
              type="button"
              disabled={discoveringOA}
              onClick={handleDiscoverOA}
              className="w-full py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {discoveringOA ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe2 className="w-3.5 h-3.5" />}
              Check Legal Open-Access Copies
            </button>
            {oaMessage && (
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">{oaMessage}</p>
            )}
            <div className="space-y-2 pt-1">
              {oaLocations.map((loc, idx) => (
                <a
                  key={idx}
                  href={loc.pdfUrl || loc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-indigo-400 text-xs space-y-0.5"
                >
                  <div className="font-semibold text-indigo-700 dark:text-indigo-400 flex items-center justify-between">
                    <span>{loc.label}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {loc.provider} · {loc.verifiedAccessible ? 'OA verified' : 'Link only'}
                    {loc.license ? ` · ${loc.license}` : ''}
                  </div>
                </a>
              ))}
              <a
                href={paper.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between"
              >
                <span>Open Source Record</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* Personal Library Metadata */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Library &amp; Notes
              </h3>
              {libraryEntry && (
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                  <BookmarkCheck className="w-3.5 h-3.5" /> Saved
                </span>
              )}
            </div>

            {metaStatus && (
              <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {metaStatus}
              </div>
            )}

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300">Reading Status</label>
              <select
                value={readStatus}
                onChange={(e) => setReadStatus(e.target.value as UserPaperLibraryEntry['readStatus'])}
                className="w-full px-2.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
              >
                <option value="unread">Unread</option>
                <option value="reading">Reading</option>
                <option value="read">Completed</option>
              </select>
            </div>

            {collections.length > 0 && (
              <div className="space-y-1">
                <div className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <FolderPlus className="w-3.5 h-3.5" /> Collections
                </div>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {collections.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={selectedCollections.includes(c.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedCollections([...selectedCollections, c.id]);
                          else setSelectedCollections(selectedCollections.filter((id) => id !== c.id));
                        }}
                      />
                      <span className="truncate">{c.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300">Tags (comma-separated)</label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="e.g. nanoparticle, phase-3, key-study"
                className="w-full px-2.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300">Personal Research Notes</label>
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Record methodology observations, quotes, or protocol caveats..."
                className="w-full px-2.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
              />
            </div>

            <button
              type="button"
              disabled={savingMeta}
              onClick={handleSaveMeta}
              className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {savingMeta ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              {libraryEntry ? 'Update Library Record' : 'Save to Library'}
            </button>
          </div>

          {/* Add to Systematic Review */}
          {reviews.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
              <div className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <ClipboardList className="w-3.5 h-3.5" /> Add to Review Project
              </div>
              <select
                value={selectedReviewId}
                onChange={(e) => setSelectedReviewId(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
              >
                {reviews.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title} ({r.records.length})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => selectedReviewId && onAddToReview(selectedReviewId, paper)}
                className="w-full py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold cursor-pointer"
              >
                Import into Review
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
