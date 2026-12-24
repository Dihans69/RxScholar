import React, { useMemo, useRef, useState } from 'react';
import {
  FileDown,
  FileSpreadsheet,
  FileText,
  BookOpen,
  Sparkles,
  CheckCircle2,
  XCircle,
  FlaskConical,
  Send,
} from 'lucide-react';
import {
  calculatePeakParameters,
  generateEducationalChromatogram,
} from '../../../lib/chromatogramEngine';
import {
  exportChromatogramPdf,
  exportChromatogramXlsxBlob,
  exportPeaksToCsv,
  rasterizeSvgToPngDataUrl,
} from '../../../lib/chromatogramExport';
import {
  CHROMATOGRAM_LEARNING_TOPICS,
  CHROMATOGRAM_MCQS,
  CHROMATOGRAM_VIVA,
} from '../../../data/chromatogramSeedData';
import { ChromatogramService } from '../../../services/chromatogramService';
import { InteractiveChromatogramViewer } from './InteractiveChromatogramViewer';
import type {
  ChromatogramAIResponse,
  ChromatogramAITaskType,
  ChromatogramAnalysisRecord,
  ChromatogramSettings,
} from '../../../types/chromatogram';

interface ReportsAndLearningProps {
  mode: 'reports' | 'learning';
  analysis: ChromatogramAnalysisRecord | null;
  settings: ChromatogramSettings;
  onLoadSimulationPreset?: (presetId: string) => Promise<void>;
}

const AI_TASKS: Array<{ id: ChromatogramAITaskType; label: string }> = [
  { id: 'explain_pattern', label: 'Explain Pattern' },
  { id: 'explain_parameters', label: 'Explain Formulas' },
  { id: 'integration_issues', label: 'Integration Issues' },
  { id: 'baseline_issues', label: 'Baseline Issues' },
  { id: 'peak_overlap', label: 'Peak Overlap' },
  { id: 'troubleshooting', label: 'Troubleshooting' },
  { id: 'summary', label: 'Technical Summary' },
  { id: 'sst_explanation', label: 'SST Link' },
];

export const ChromatogramReportsAndLearning: React.FC<ReportsAndLearningProps> = ({
  mode,
  analysis,
  settings,
  onLoadSimulationPreset,
}) => {
  const chartSvgRef = useRef<SVGSVGElement | null>(null);
  const [exporting, setExporting] = useState(false);

  // Learning state
  const [activeTopicId, setActiveTopicId] = useState(CHROMATOGRAM_LEARNING_TOPICS[0].id);
  const [mcqSelections, setMcqSelections] = useState<Record<string, number>>({});

  // AI Assistant state
  const [aiTask, setAiTask] = useState<ChromatogramAITaskType>('explain_pattern');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<ChromatogramAIResponse | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const parameters = useMemo(() => {
    if (!analysis) return [];
    return calculatePeakParameters(
      analysis.peaks,
      analysis.metadata.holdUpTimeMin,
      analysis.baselineNoiseHeight
    );
  }, [analysis]);

  const activeTopic =
    CHROMATOGRAM_LEARNING_TOPICS.find((t) => t.id === activeTopicId) ||
    CHROMATOGRAM_LEARNING_TOPICS[0];

  const topicPreviewPoints = useMemo(() => {
    if (!activeTopic.presetRef) return [];
    return generateEducationalChromatogram(activeTopic.presetRef, 42);
  }, [activeTopic.presetRef]);

  const handleDownloadCsv = () => {
    if (!analysis) return;
    const csv = exportPeaksToCsv(analysis);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${analysis.analysisCode}_peaks.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadXlsx = () => {
    if (!analysis) return;
    const blob = exportChromatogramXlsxBlob(analysis, parameters);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${analysis.analysisCode}_report.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = async () => {
    if (!analysis) return;
    setExporting(true);
    try {
      let pngUrl: string | null = null;
      if (chartSvgRef.current) {
        pngUrl = await rasterizeSvgToPngDataUrl(chartSvgRef.current, 2);
      }
      const doc = exportChromatogramPdf(
        analysis,
        parameters,
        settings.reportFooterDisclaimer,
        pngUrl
      );
      doc.save(`${analysis.analysisCode}_report.pdf`);
    } finally {
      setExporting(false);
    }
  };

  const handleAskAI = async () => {
    const prompt = aiPrompt.trim() || `Help me analyze ${analysis?.analysisCode || 'this chromatogram'} using ${aiTask.replace(/_/g, ' ')}.`;
    setAiLoading(true);
    setAiError(null);
    try {
      const ctx = analysis
        ? JSON.stringify({
            code: analysis.analysisCode,
            sample: analysis.metadata.sampleName,
            role: analysis.metadata.dataRole,
            isSimulation: analysis.isSimulation,
            holdUpTimeMin: analysis.metadata.holdUpTimeMin,
            baselineMethod: analysis.processingConfig.baseline.method,
            smoothing: analysis.processingConfig.smoothingMethod,
            noiseEstimate: analysis.noiseEstimate,
            peaks: analysis.peaks.slice(0, 20).map((p) => ({
              label: p.label,
              tR: p.retentionTimeMin,
              height: p.peakHeight,
              area: p.peakArea,
              areaPct: p.areaPercent,
              W: p.widthBaselineMin,
              W05: p.widthHalfHeightMin,
              W005: p.width5PctMin,
              f: p.leadingEdge5PctMin,
              overlapping: p.isOverlapping,
              asymmetric: p.isAsymmetric,
              reviewed: p.isReviewed,
            })),
          })
        : undefined;
      const res = await ChromatogramService.aiAssist({
        taskType: aiTask,
        prompt,
        context: ctx,
      });
      setAiResult(res.response);
    } catch (err: any) {
      setAiError(err?.message || 'AI request failed.');
    } finally {
      setAiLoading(false);
    }
  };

  if (mode === 'reports') {
    if (!analysis) {
      return (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-500">
          Select or upload a chromatogram analysis first to generate PDF, XLSX, or CSV reports.
        </div>
      );
    }

    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-sky-600" />
                Chromatogram Report Generator — {analysis.analysisCode}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Exports metadata, original file hash, processing version v{analysis.currentProcessingVersion}, peak integration table, separate-convention parameters, manual edit audit trail, and embedded high-resolution chart image.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={exporting}
                onClick={handleDownloadPdf}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white flex items-center gap-1.5 disabled:opacity-50"
              >
                <FileDown className="w-4 h-4" /> {exporting ? 'Rendering PDF...' : 'Export PDF Report'}
              </button>
              <button
                type="button"
                onClick={handleDownloadXlsx}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-4 h-4" /> Export XLSX
              </button>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
              >
                <FileDown className="w-4 h-4" /> Export CSV
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
            <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
              <div className="text-slate-500 font-sans">Original File SHA-256</div>
              <div className="truncate font-semibold">{analysis.originalFile.sha256Hash.slice(0, 14)}…</div>
            </div>
            <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
              <div className="text-slate-500 font-sans">Raw Points Preserved</div>
              <div className="font-semibold">{analysis.rawPointCount.toLocaleString()}</div>
            </div>
            <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
              <div className="text-slate-500 font-sans">Manual Edits Logged</div>
              <div className="font-semibold">{analysis.peakEdits.length}</div>
            </div>
            <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
              <div className="text-slate-500 font-sans">Review Status</div>
              <div className="font-sans font-semibold">{analysis.reviewStatus}</div>
            </div>
          </div>
        </div>

        {/* Chart snapshot source for embedded PDF raster */}
        <InteractiveChromatogramViewer
          title={`${analysis.analysisCode} — Embedded Report Snapshot`}
          processedPoints={analysis.processedPoints}
          baselinePoints={analysis.baselinePoints}
          peaks={analysis.peaks}
          responseUnit={analysis.metadata.responseUnit}
          isSimulation={analysis.isSimulation}
          height={300}
          onSvgReady={(el) => {
            chartSvgRef.current = el;
          }}
        />

        {/* AI Chromatogram Assistant */}
        {settings.aiEnabled && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Sparkles className="w-4 h-4 text-violet-600" />
              AI Chromatogram Assistant (Educational Guidance Only)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {AI_TASKS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAiTask(t.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                    aiTask === t.id
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAskAI();
                }}
                placeholder="Ask about peak tailing, baseline drift, overlap, or SST readiness..."
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
              />
              <button
                type="button"
                disabled={aiLoading}
                onClick={handleAskAI}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" /> {aiLoading ? 'Thinking...' : 'Ask AI'}
              </button>
            </div>
            {aiError && <div className="text-xs text-red-600 dark:text-red-400">{aiError}</div>}
            {aiResult && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                  <span>Source: {aiResult.source}{aiResult.model ? ` (${aiResult.model})` : ''}</span>
                  <span>Does NOT approve SST or batch release</span>
                </div>
                <div className="whitespace-pre-wrap text-slate-800 dark:text-slate-200 leading-relaxed">
                  {aiResult.answer}
                </div>
                {aiResult.keyObservations.length > 0 && (
                  <ul className="list-disc pl-4 text-slate-600 dark:text-slate-400 space-y-0.5">
                    {aiResult.keyObservations.map((o, i) => <li key={i}>{o}</li>)}
                  </ul>
                )}
                <div className="text-[11px] italic text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800">
                  {aiResult.disclaimer}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // Learning Center (20 Topics + Interactive Sim Preview + MCQs + Viva)
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Topic Sidebar */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 max-h-[540px] overflow-y-auto space-y-1">
          <div className="px-2 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" /> 20 Core Topics
          </div>
          {CHROMATOGRAM_LEARNING_TOPICS.map((t, i) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTopicId(t.id)}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs transition ${
                t.id === activeTopicId
                  ? 'bg-sky-600 text-white font-semibold'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {i + 1}. {t.title}
            </button>
          ))}
        </div>

        {/* Topic Detail */}
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">{activeTopic.title}</h3>
              {activeTopic.presetRef && onLoadSimulationPreset && settings.allowEducationalSimulations && (
                <button
                  type="button"
                  onClick={() => onLoadSimulationPreset(activeTopic.presetRef!)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1.5"
                >
                  <FlaskConical className="w-3.5 h-3.5" /> Open Interactive Preset
                </button>
              )}
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">Plain Explanation</div>
              <p className="text-sm text-slate-700 dark:text-slate-300 mt-0.5">{activeTopic.simpleExplanation}</p>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Analytical Principle</div>
              <p className="text-sm text-slate-700 dark:text-slate-300 mt-0.5">{activeTopic.scientificExplanation}</p>
            </div>
            {activeTopic.keyFormula && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3 py-2 font-mono text-sm text-slate-900 dark:text-sky-300">
                {activeTopic.keyFormula}
              </div>
            )}
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-200">
              <strong>Practical Exercise:</strong> {activeTopic.practicalExercise}
            </div>
          </div>

          {topicPreviewPoints.length > 0 && (
            <InteractiveChromatogramViewer
              title={`Simulated Example: ${activeTopic.presetRef}`}
              processedPoints={topicPreviewPoints}
              isSimulation
              showControls={false}
              height={230}
            />
          )}
        </div>
      </div>

      {/* MCQs */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Practice MCQs</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CHROMATOGRAM_MCQS.map((q) => {
            const chosen = mcqSelections[q.id];
            const answered = chosen !== undefined;
            return (
              <div key={q.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">{q.question}</p>
                <div className="space-y-1.5">
                  {q.options.map((opt, idx) => {
                    const isRight = idx === q.answerIdx;
                    const isPicked = idx === chosen;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setMcqSelections((prev) => ({ ...prev, [q.id]: idx }))}
                        className={`w-full text-left px-2.5 py-1.5 rounded text-xs border flex items-center justify-between transition ${
                          answered && isRight
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                            : answered && isPicked && !isRight
                            ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-400'
                        }`}
                      >
                        <span>{opt}</span>
                        {answered && isRight && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                        {answered && isPicked && !isRight && <XCircle className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                {answered && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">{q.explanation}</p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Viva Questions */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Viva Voce Prep</h4>
        <div className="space-y-2.5">
          {CHROMATOGRAM_VIVA.map((v, i) => (
            <div key={i} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1">
              <div className="font-semibold text-slate-900 dark:text-white">Q{i + 1}: {v.q}</div>
              <div className="text-slate-600 dark:text-slate-300">{v.a}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
