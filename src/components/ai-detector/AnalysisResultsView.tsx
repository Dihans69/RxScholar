import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  GitCompare,
  HelpCircle,
  Layers,
  Loader2,
  Plus,
  Repeat,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  DocumentAnalysisReport,
  HighlightCategory,
  HighlightedSpan,
  PlagiarismCheckResult,
} from '../../types/aiDetectorTypes';
import { AIDetectorService } from '../../services/aiDetectorService';
import { MANDATORY_AI_DETECTOR_DISCLAIMER } from '../../data/aiDetectorPresets';

interface AnalysisResultsViewProps {
  report: DocumentAnalysisReport;
  onNewAnalysis: () => void;
  onImproveWritingClick: (textSnippet: string) => void;
  enablePlagiarismCheck?: boolean;
  enableWritingImprovement?: boolean;
  enablePdfExport?: boolean;
}

const HIGHLIGHT_STYLES: Record<HighlightCategory, { label: string; bg: string; chip: string }> = {
  'repetitive-language': {
    label: 'Repetitive Phrasing',
    bg: 'bg-amber-200/70 text-slate-950 border-b-2 border-amber-500',
    chip: 'border-amber-300 bg-amber-50 text-amber-900',
  },
  'uniform-sentence-pattern': {
    label: 'Uniform Sentence Pattern',
    bg: 'bg-sky-200/60 text-slate-950 border-b-2 border-sky-500',
    chip: 'border-sky-300 bg-sky-50 text-sky-900',
  },
  'generic-transition': {
    label: 'Formulaic Transition',
    bg: 'bg-violet-200/60 text-slate-950 border-b-2 border-violet-500',
    chip: 'border-violet-300 bg-violet-50 text-violet-900',
  },
  'structural-repetition': {
    label: 'Structural Repetition',
    bg: 'bg-rose-200/60 text-slate-950 border-b-2 border-rose-500',
    chip: 'border-rose-300 bg-rose-50 text-rose-900',
  },
  'distinctive-empirical-detail': {
    label: 'Empirical / Citation Specificity',
    bg: 'bg-emerald-200/60 text-slate-950 border-b-2 border-emerald-500',
    chip: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  },
};

type ResultsSubTab =
  | 'overview-highlights'
  | 'sections'
  | 'consistency'
  | 'repetition'
  | 'plagiarism'
  | 'comparison-limitations';

export const AnalysisResultsView: React.FC<AnalysisResultsViewProps> = ({
  report,
  onNewAnalysis,
  onImproveWritingClick,
  enablePlagiarismCheck = true,
  enableWritingImprovement = true,
  enablePdfExport = true,
}) => {
  const [subTab, setSubTab] = useState<ResultsSubTab>('overview-highlights');
  const [selectedSectionId, setSelectedSectionId] = useState<string>(report.sections?.[0]?.id || '');
  const [activeSpanFilter, setActiveSpanFilter] = useState<HighlightCategory | 'all'>('all');
  const [selectedSpan, setSelectedSpan] = useState<HighlightedSpan | null>(null);

  // Separated plagiarism check state
  const [plagiarismLoading, setPlagiarismLoading] = useState<boolean>(false);
  const [plagiarismResult, setPlagiarismResult] = useState<PlagiarismCheckResult | null>(null);
  const [plagiarismError, setPlagiarismError] = useState<string | null>(null);

  const metrics = report.computedMetrics;
  const activeSection = useMemo(
    () => (report.sections || []).find((s) => s.id === selectedSectionId) || report.sections?.[0],
    [report.sections, selectedSectionId]
  );

  // Render non-overlapping highlighted text slices safely
  const renderedDocumentSegments = useMemo(() => {
    const text = report.extractedText || '';
    if (!text) return [];
    const filtered = (report.highlightedSpans || [])
      .filter((sp) => activeSpanFilter === 'all' || sp.category === activeSpanFilter)
      .filter((sp) => sp.start >= 0 && sp.end > sp.start && sp.end <= text.length)
      .sort((a, b) => a.start - b.start);

    const pieces: Array<{ text: string; span?: HighlightedSpan }> = [];
    let cursor = 0;
    for (const sp of filtered) {
      if (sp.start < cursor) continue; // skip overlap
      if (sp.start > cursor) {
        pieces.push({ text: text.slice(cursor, sp.start) });
      }
      pieces.push({ text: text.slice(sp.start, sp.end), span: sp });
      cursor = sp.end;
    }
    if (cursor < text.length) {
      pieces.push({ text: text.slice(cursor) });
    }
    return pieces;
  }, [report.extractedText, report.highlightedSpans, activeSpanFilter]);

  const handleDownloadTxt = () => {
    const txt = AIDetectorService.exportReportToTxt(report);
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(report.documentName || 'rxscholar').replace(/[^a-zA-Z0-9._-]+/g, '_')}_Report.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunPlagiarismCheck = async () => {
    if (!report.extractedText?.trim()) {
      setPlagiarismError(
        'Original manuscript text is not retained in saved metadata-only history. Paste or re-upload the document to run a similarity check.'
      );
      return;
    }
    setPlagiarismLoading(true);
    setPlagiarismError(null);
    try {
      const res = await AIDetectorService.runPlagiarismCheck(
        report.documentName,
        report.extractedText
      );
      setPlagiarismResult(res);
    } catch (err: any) {
      setPlagiarismError(err?.message || 'Similarity check could not complete.');
    } finally {
      setPlagiarismLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* HEADER BAR & ACTIONS */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
        <div className="min-w-0">
          <div className="text-[11px] font-mono text-slate-500 uppercase">
            {report.inputSource} • {report.analysisMode} • Analyzed {new Date(report.analyzedAt).toLocaleString()}
          </div>
          <h2 className="text-base font-bold text-slate-900 truncate mt-0.5">{report.documentName}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {enableWritingImprovement && report.extractedText && (
            <button
              type="button"
              onClick={() => onImproveWritingClick(report.extractedText)}
              className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Improve Writing Quality
            </button>
          )}
          {enablePdfExport && (
            <button
              type="button"
              onClick={() => AIDetectorService.exportReportToPdf(report)}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF Report
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadTxt}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            .TXT
          </button>
          <button
            type="button"
            onClick={onNewAnalysis}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Analysis
          </button>
        </div>
      </div>

      {/* PRIMARY SCIENTIFIC STATUS BANNER */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 border border-slate-800 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-2.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-teal-400">
              {report.analysisMethod.replace(/-/g, ' ')} • {report.providerUsed}
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-white leading-snug">
              {report.estimatedRange?.label}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">{report.overallSummary}</p>

            {/* Calibrated External Detector Card ONLY when configured */}
            {report.hasCalibratedExternalProvider && report.externalProviderResult && (
              <div className="mt-3 p-4 rounded-xl bg-slate-800/80 border border-teal-500/40 space-y-1.5 text-xs">
                <div className="font-bold text-teal-300 flex items-center justify-between gap-2">
                  <span>
                    External Calibrated Detector: {report.externalProviderResult.providerName} (
                    {report.externalProviderResult.modelVersion})
                  </span>
                  {report.externalProviderResult.scoreValue !== undefined && (
                    <span className="font-mono text-base text-white tabular-nums">
                      {report.externalProviderResult.scoreValue}%
                    </span>
                  )}
                </div>
                <div className="text-slate-200">{report.externalProviderResult.scoreLabel}</div>
                <div className="text-[11px] text-slate-400">
                  {report.externalProviderResult.calibrationNote} • Language:{' '}
                  {report.externalProviderResult.supportedLanguage}
                </div>
              </div>
            )}
          </div>

          {/* Core Statistical Indicators */}
          <div className="lg:col-span-4 grid grid-cols-2 gap-2.5 text-xs font-mono tabular-nums">
            <div className="p-3 rounded-xl bg-slate-800/70 border border-slate-700">
              <div className="text-[11px] text-slate-400 font-sans">Words / Sentences</div>
              <div className="text-sm font-bold text-white mt-0.5">
                {report.wordCount.toLocaleString()} / {metrics?.sentenceCount ?? 0}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-800/70 border border-slate-700">
              <div className="text-[11px] text-slate-400 font-sans">Mean Sentence ± SD</div>
              <div className="text-sm font-bold text-teal-300 mt-0.5">
                {metrics?.avgSentenceLength ?? 0} ± {metrics?.sentenceLengthStdDev ?? 0}w
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-800/70 border border-slate-700">
              <div className="text-[11px] text-slate-400 font-sans">Lexical TTR</div>
              <div className="text-sm font-bold text-white mt-0.5">{metrics?.lexicalDiversityTTR ?? 0}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-800/70 border border-slate-700">
              <div className="text-[11px] text-slate-400 font-sans">Cross-Section Index</div>
              <div className="text-sm font-bold text-white mt-0.5">
                {report.consistencyReport?.consistencyScore ?? 100}/100
              </div>
            </div>
          </div>
        </div>

        {/* Notices: Coverage / Short Text / Disclaimer */}
        {(report.shortTextLimitationApplied || report.coverageNote || report.ocrNotice) && (
          <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-100 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              {report.shortTextLimitationApplied && (
                <div>
                  <strong>Short Text Notice:</strong> This passage is shorter than recommended sample length; confidence in statistical variance is reduced.
                </div>
              )}
              {report.coverageNote && <div>{report.coverageNote}</div>}
              {report.ocrNotice && <div>{report.ocrNotice}</div>}
            </div>
          </div>
        )}

        <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 text-slate-300 text-[11px] flex items-start gap-2">
          <Scale className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{report.mandatoryDisclaimer || MANDATORY_AI_DETECTOR_DISCLAIMER}</span>
        </div>
      </div>

      {/* RESULTS SUB-NAVIGATION */}
      <div className="flex items-center gap-1.5 overflow-x-auto bg-white p-2 rounded-2xl border border-slate-200">
        {[
          { id: 'overview-highlights', label: 'Metrics & Highlighted Text', icon: BarChart3 },
          { id: 'sections', label: `Sections (${report.sections?.length || 0})`, icon: Layers },
          { id: 'consistency', label: 'Consistency & Style Shifts', icon: GitCompare },
          { id: 'repetition', label: 'Repetition & Transitions', icon: Repeat },
          ...(enablePlagiarismCheck
            ? [{ id: 'plagiarism', label: 'Similarity / Plagiarism Check', icon: Search }]
            : []),
          { id: 'comparison-limitations', label: 'Human vs AI & Limitations', icon: HelpCircle },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as ResultsSubTab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
                active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: COMPUTED METRICS + INTERACTIVE HIGHLIGHTED TEXT */}
      {subTab === 'overview-highlights' && (
        <div className="space-y-5">
          {metrics && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2">
                <div className="font-bold text-slate-900">Sentence &amp; Paragraph Structure</div>
                <div className="space-y-1 text-slate-600 font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span>Sentences:</span>
                    <strong className="text-slate-900">{metrics.sentenceCount}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Paragraphs:</span>
                    <strong className="text-slate-900">{metrics.paragraphCount}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Range (Min–Max):</span>
                    <strong className="text-slate-900">
                      {metrics.minSentenceLength}–{metrics.maxSentenceLength} words
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Coeff. of Variation:</span>
                    <strong className="text-slate-900">{metrics.sentenceLengthCV}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Paragraph Mean ± SD:</span>
                    <strong className="text-slate-900">
                      {metrics.paragraphLengthStats.meanWords} ± {metrics.paragraphLengthStats.stdDevWords}w
                    </strong>
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2">
                <div className="font-bold text-slate-900">Vocabulary &amp; N-Gram Repetition</div>
                <div className="space-y-1 text-slate-600 font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span>Unique Words:</span>
                    <strong className="text-slate-900">{metrics.uniqueWordCount.toLocaleString()}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Type-Token Ratio:</span>
                    <strong className="text-slate-900">{metrics.lexicalDiversityTTR}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Bigram Repeat Ratio:</span>
                    <strong className="text-slate-900">{metrics.nGramRepetition.bigramRepeatRatio}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Trigram Repeat Ratio:</span>
                    <strong className="text-slate-900">{metrics.nGramRepetition.trigramRepeatRatio}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Uniformity Index:</span>
                    <strong className="text-slate-900">{report.patternReport.uniformityMetric.score}/100</strong>
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2">
                <div className="font-bold text-slate-900">Academic &amp; Punctuation Safeguards</div>
                <div className="space-y-1 text-slate-600 font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span>Citations Detected:</span>
                    <strong className="text-slate-900">
                      {report.patternReport.citationHeavyAdjustment.citationCount} (
                      {report.patternReport.citationHeavyAdjustment.detectedCitationDensity})
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Technical Density:</span>
                    <strong className="text-slate-900">
                      {report.patternReport.technicalSectionAdjustment.technicalDensityScore}/100
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Commas / Semicolons:</span>
                    <strong className="text-slate-900">
                      {metrics.punctuationDistribution.commas} / {metrics.punctuationDistribution.semicolons}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Parentheses / Colons:</span>
                    <strong className="text-slate-900">
                      {metrics.punctuationDistribution.parentheses} / {metrics.punctuationDistribution.colons}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Interactive Highlighted Document Viewer */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Interactive Linguistic Highlighting ({report.highlightedSpans?.length || 0} flagged observations)
                </h4>
                <p className="text-xs text-slate-500">
                  Click any highlighted span in the text to inspect why it was flagged and optional editorial steps.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setActiveSpanFilter('all')}
                  className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                    activeSpanFilter === 'all'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  All ({report.highlightedSpans?.length || 0})
                </button>
                {(Object.keys(HIGHLIGHT_STYLES) as HighlightCategory[]).map((cat) => {
                  const count = (report.highlightedSpans || []).filter((s) => s.category === cat).length;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveSpanFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                        activeSpanFilter === cat
                          ? 'bg-slate-900 text-white border-slate-900'
                          : HIGHLIGHT_STYLES[cat].chip
                      }`}
                    >
                      {HIGHLIGHT_STYLES[cat].label} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedSpan && (
              <div className="p-3.5 rounded-xl bg-slate-900 text-white text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-teal-400">
                    {HIGHLIGHT_STYLES[selectedSpan.category]?.label}
                  </span>
                  {enableWritingImprovement && (
                    <button
                      type="button"
                      onClick={() => onImproveWritingClick(selectedSpan.text)}
                      className="px-2.5 py-1 rounded-md bg-teal-500 text-slate-950 font-semibold text-[11px] cursor-pointer"
                    >
                      Refine Passage
                    </button>
                  )}
                </div>
                <p className="text-slate-200">{selectedSpan.reason}</p>
                {selectedSpan.suggestion && (
                  <p className="text-slate-400 text-[11px]">Suggestion: {selectedSpan.suggestion}</p>
                )}
              </div>
            )}

            {report.extractedText ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 leading-relaxed whitespace-pre-wrap max-h-96 overflow-y-auto font-sans">
                {renderedDocumentSegments.map((piece, idx) =>
                  piece.span ? (
                    <span
                      key={`${piece.span.id}-${idx}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedSpan(piece.span!)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedSpan(piece.span!);
                      }}
                      title={piece.span.reason}
                      className={`px-0.5 rounded-xs cursor-pointer ${
                        HIGHLIGHT_STYLES[piece.span.category]?.bg || 'bg-amber-200'
                      }`}
                    >
                      {piece.text}
                    </span>
                  ) : (
                    <React.Fragment key={idx}>{piece.text}</React.Fragment>
                  )
                )}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                {report.retentionNotice} Raw text is omitted from saved history for privacy minimization.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SECTION-BY-SECTION BREAKDOWN */}
      {subTab === 'sections' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-2">
            {(report.sections || []).map((sec) => {
              const active = sec.id === activeSection?.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setSelectedSectionId(sec.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold truncate">{sec.sectionName}</div>
                  <div
                    className={`text-[11px] mt-1 flex justify-between font-mono tabular-nums ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    <span>{sec.wordCount} words</span>
                    <span>{sec.estimatedRange}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8">
            {activeSection && (
              <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h4 className="text-base font-bold text-slate-900">{activeSection.sectionName}</h4>
                    <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      {activeSection.wordCount} words • Uniformity profile: {activeSection.estimatedRange}
                    </div>
                  </div>
                  {enableWritingImprovement && activeSection.sampleExcerpt && (
                    <button
                      type="button"
                      onClick={() => onImproveWritingClick(activeSection.sampleExcerpt!)}
                      className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Improve Excerpt
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-slate-500 text-[11px] font-sans">Sentence Uniformity</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {activeSection.metrics.sentenceUniformity}/100
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-slate-500 text-[11px] font-sans">Lexical Repetition</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {activeSection.metrics.lexicalRepetition}/100
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-slate-500 text-[11px] font-sans">Transition Index</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {activeSection.metrics.transitionPredictability}/100
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-slate-500 text-[11px] font-sans">Natural Variance</div>
                    <div className="font-bold text-emerald-700 mt-0.5">
                      {activeSection.metrics.naturalVariance}/100
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="font-bold text-slate-800">Section Observations</div>
                  <ul className="space-y-1 text-slate-600 list-disc pl-5">
                    {(activeSection.summaryObservations || []).map((obs, idx) => (
                      <li key={idx}>{obs}</li>
                    ))}
                  </ul>
                  <p className="text-slate-700 pt-2 leading-relaxed">{activeSection.detailedExplanation}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CROSS-SECTION CONSISTENCY & SIMILARITY */}
      {subTab === 'consistency' && report.consistencyReport && (
        <div className="space-y-5">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Cross-Section Writing Consistency Comparison
                </h4>
                <p className="text-xs text-slate-500">
                  Compares sentence rhythm, formality index, vocabulary diversity, and transition rate across sections.
                </p>
              </div>
              <div className="font-mono tabular-nums text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-100 text-slate-900">
                Consistency: {report.consistencyReport.consistencyScore}/100 (
                {report.consistencyReport.consistencyLevel})
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono tabular-nums">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500 font-sans">Sentence Length Spread</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {report.consistencyReport.sentenceLengthSpread} words
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500 font-sans">Lexical TTR Spread</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {report.consistencyReport.vocabDiversitySpread}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500 font-sans">Formality Index Spread</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {report.consistencyReport.formalitySpread}
                </div>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              {report.consistencyReport.stylisticShiftObservations.map((obs, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
                  {obs}
                </div>
              ))}
            </div>

            {/* Section Profile Matrix */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Section</th>
                    <th className="py-2 px-3 font-semibold">Avg Sentence</th>
                    <th className="py-2 px-3 font-semibold">Lexical TTR</th>
                    <th className="py-2 px-3 font-semibold">Formality</th>
                    <th className="py-2 pl-3 font-semibold">Transitions / 100w</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {report.consistencyReport.sectionProfiles.map((sp) => (
                    <tr key={sp.sectionId}>
                      <td className="py-2.5 pr-3 font-sans font-semibold text-slate-900">{sp.sectionName}</td>
                      <td className="py-2.5 px-3 text-slate-700">{sp.avgSentenceLength}w</td>
                      <td className="py-2.5 px-3 text-slate-700">{sp.lexicalDiversityTTR}</td>
                      <td className="py-2.5 px-3 text-slate-700">{sp.formalityIndex}</td>
                      <td className="py-2.5 pl-3 text-slate-700">{sp.transitionRatePer100Words}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {report.consistencyReport.sectionSimilarities.length > 0 && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3 text-xs">
              <h4 className="text-sm font-bold text-slate-900">Pairwise Section Overlap &amp; Similarity</h4>
              <div className="space-y-2">
                {report.consistencyReport.sectionSimilarities.map((pair, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between font-semibold text-slate-900">
                      <span>
                        {pair.sectionATitle} ↔ {pair.sectionBTitle}
                      </span>
                      <span className="font-mono tabular-nums">{pair.lexicalOverlapScore}% overlap</span>
                    </div>
                    <div className="text-slate-600">{pair.note}</div>
                    {pair.sharedKeyPhrases.length > 0 && (
                      <div className="text-[11px] text-slate-500">
                        Shared phrases: {pair.sharedKeyPhrases.join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: REPETITION DETECTOR */}
      {subTab === 'repetition' && metrics && (
        <div className="space-y-4 text-xs">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
            <h4 className="text-sm font-bold text-slate-900">
              Exact &amp; Near-Duplicate Sentences ({metrics.repeatedSentences.length})
            </h4>
            {metrics.repeatedSentences.length === 0 ? (
              <p className="text-slate-500">No duplicated or near-duplicate full sentences detected.</p>
            ) : (
              <div className="space-y-2">
                {metrics.repeatedSentences.map((item, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1">
                    <div className="flex items-center justify-between font-semibold text-amber-950">
                      <span>{item.kind.replace(/-/g, ' ')}</span>
                      <span className="font-mono tabular-nums">{item.count} occurrences</span>
                    </div>
                    <p className="text-slate-900 font-mono text-[11px]">"{item.text}"</p>
                    <div className="text-[11px] text-slate-600">
                      Sections: {item.sectionTitles.join(', ')} • Offsets:{' '}
                      {item.locations.map((l) => l.charOffset).join(', ')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
              <h4 className="text-sm font-bold text-slate-900">
                Repeated Phrases &amp; Top N-Grams
              </h4>
              {metrics.repeatedPhrases.length === 0 && metrics.nGramRepetition.topRepeatedNGrams.length === 0 ? (
                <p className="text-slate-500">No frequent multi-word phrase repetition observed.</p>
              ) : (
                <div className="space-y-2">
                  {metrics.repeatedPhrases.map((rp, i) => (
                    <div key={i} className="flex justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="font-mono text-slate-800">"{rp.text}"</span>
                      <span className="font-mono tabular-nums font-bold text-slate-900">{rp.count}x</span>
                    </div>
                  ))}
                  {metrics.nGramRepetition.topRepeatedNGrams.map((ng, i) => (
                    <div key={`ng-${i}`} className="flex justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="font-mono text-slate-700">{ng.phrase}</span>
                      <span className="font-mono tabular-nums text-slate-900">{ng.count}x</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
              <h4 className="text-sm font-bold text-slate-900">
                Formulaic Transitions &amp; Sentence Openers
              </h4>
              {metrics.genericTransitionsFound.length === 0 && metrics.formulaicOpenersFound.length === 0 ? (
                <p className="text-slate-500">Minimal reliance on formulaic transition adverbs.</p>
              ) : (
                <div className="space-y-2">
                  {metrics.genericTransitionsFound.map((gt, i) => (
                    <div key={i} className="flex justify-between p-2.5 rounded-lg bg-violet-50/60 border border-violet-200">
                      <span className="font-semibold text-violet-950">{gt.phrase}</span>
                      <span className="font-mono tabular-nums text-violet-900">{gt.count}x</span>
                    </div>
                  ))}
                  {metrics.formulaicOpenersFound.map((fo, i) => (
                    <div key={`fo-${i}`} className="flex justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="font-medium text-slate-800">{fo.phrase}</span>
                      <span className="font-mono tabular-nums text-slate-900">{fo.count}x</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SEPARATED SIMILARITY / PLAGIARISM CHECK */}
      {subTab === 'plagiarism' && enablePlagiarismCheck && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                Separated Similarity / Plagiarism Check
              </h4>
              <p className="text-slate-500 mt-0.5">
                Plagiarism source comparison is separated from AI linguistic analysis and never fabricates web or publisher matches.
              </p>
            </div>
            <button
              type="button"
              disabled={plagiarismLoading}
              onClick={handleRunPlagiarismCheck}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center gap-2 cursor-pointer"
            >
              {plagiarismLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Checking Provider...
                </>
              ) : (
                <>
                  <Search className="w-3.5 h-3.5" />
                  Run External Similarity Check
                </>
              )}
            </button>
          </div>

          {plagiarismError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800">
              {plagiarismError}
            </div>
          )}

          {plagiarismResult && (
            <div className="space-y-3 border-t border-slate-100 pt-4">
              <div
                className={`p-4 rounded-xl border ${
                  plagiarismResult.providerConfigured
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                <div className="font-bold mb-1">
                  Status: {plagiarismResult.status.replace(/_/g, ' ').toUpperCase()}
                  {plagiarismResult.similarityIndexPercent !== undefined
                    ? ` (${plagiarismResult.similarityIndexPercent}%)`
                    : ''}
                </div>
                <p className="leading-relaxed">{plagiarismResult.notice}</p>
              </div>

              {plagiarismResult.internalSelfOverlapNotes.length > 0 && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-900">Internal Document Self-Overlap Notes</div>
                  {plagiarismResult.internalSelfOverlapNotes.map((note, idx) => (
                    <div key={idx} className="text-slate-700">
                      • {note}
                    </div>
                  ))}
                </div>
              )}

              {plagiarismResult.matchedSources.length > 0 && (
                <div className="space-y-2">
                  <div className="font-bold text-slate-900">Matched External Sources</div>
                  {plagiarismResult.matchedSources.map((src, i) => (
                    <div key={i} className="p-3 rounded-xl border border-slate-200 flex justify-between items-center">
                      <div>
                        <div className="font-semibold text-slate-900">{src.title}</div>
                        {src.url && (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-teal-700 underline inline-flex items-center gap-1"
                          >
                            {src.url} <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <span className="font-mono tabular-nums font-bold">{src.similarityPercent}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: HUMAN VS AI GUIDE & LIMITATIONS */}
      {subTab === 'comparison-limitations' && (
        <div className="space-y-5 text-xs">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
            <h4 className="text-sm font-bold text-slate-900">Observed Linguistic Trait Comparison</h4>
            <div className="space-y-2.5">
              {(report.humanVsAiComparison?.comparisonTraits || []).map((tr, i) => (
                <div key={i} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                  <div className="flex items-center justify-between font-bold text-slate-900">
                    <span>{tr.traitName}</span>
                    <span className="font-mono text-[11px] text-slate-600">{tr.observedInDocument}</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] text-slate-600">
                    <div>
                      <strong className="text-slate-800">Typical Human Pattern:</strong> {tr.humanDescription}
                    </div>
                    <div>
                      <strong className="text-slate-800">Typical Uniform / AI Pattern:</strong> {tr.aiDescription}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-2.5">
            <h4 className="text-sm font-bold text-slate-900">Documented Methodological Limitations</h4>
            {(report.limitations || []).map((lim, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
                {idx + 1}. {lim}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
