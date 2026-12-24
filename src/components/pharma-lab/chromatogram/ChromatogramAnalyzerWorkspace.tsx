import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRightLeft,
  BookOpen,
  Calculator,
  FileText,
  GitCompare,
  History,
  Layers,
  Plus,
  Search,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { ChromatogramService, type ChromatogramPermissions } from '../../../services/chromatogramService';
import {
  DEFAULT_CHROMATOGRAM_SETTINGS,
  EDUCATIONAL_CHROMATOGRAM_PRESETS,
} from '../../../data/chromatogramSeedData';
import { generateEducationalChromatogram, type SimulatedChromatogramPreset } from '../../../lib/chromatogramEngine';
import { InteractiveChromatogramViewer } from './InteractiveChromatogramViewer';
import { ChromatogramImportModal } from './ChromatogramImportModal';
import { ChromatogramProcessingPanels } from './ChromatogramProcessingPanels';
import { ChromatogramPeakWorkspace } from './ChromatogramPeakWorkspace';
import { ChromatogramComparisonAndID } from './ChromatogramComparisonAndID';
import { ChromatogramSSTTransfer } from './ChromatogramSSTTransfer';
import { ChromatogramReportsAndLearning } from './ChromatogramReportsAndLearning';
import type {
  ChromatogramAnalysisRecord,
  ChromatogramDashboardStats,
  ChromatogramReferenceStandard,
  ChromatogramSectionId,
  ChromatogramSettings,
  ChromatogramSSTTransferRecord,
  ChromatogramValidationReport,
  PeakDetectionConfig,
  SignalProcessingConfig,
} from '../../../types/chromatogram';

interface ChromatogramAnalyzerWorkspaceProps {
  onBack?: () => void;
  onOpenHplcSst?: () => void;
}

const NAV_ITEMS: Array<{ id: ChromatogramSectionId; label: string; icon: React.ReactNode }> = [
  { id: 'overview', label: 'Overview', icon: <Activity className="w-4 h-4" /> },
  { id: 'new-analysis', label: 'New Analysis', icon: <Plus className="w-4 h-4" /> },
  { id: 'upload', label: 'Upload Data', icon: <Upload className="w-4 h-4" /> },
  { id: 'viewer', label: 'Live Viewer', icon: <Activity className="w-4 h-4" /> },
  { id: 'peak-detection', label: 'Peak Detection', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'peak-integration', label: 'Peak Integration', icon: <Layers className="w-4 h-4" /> },
  { id: 'manual-integration', label: 'Manual Review', icon: <Scissors className="w-4 h-4" /> },
  { id: 'peak-identification', label: 'Peak ID', icon: <Search className="w-4 h-4" /> },
  { id: 'baseline', label: 'Baseline', icon: <Activity className="w-4 h-4" /> },
  { id: 'signal-processing', label: 'Signal Proc.', icon: <SlidersHorizontal className="w-4 h-4" /> },
  { id: 'comparison', label: 'Std vs Sample', icon: <GitCompare className="w-4 h-4" /> },
  { id: 'overlay', label: 'Overlay', icon: <Layers className="w-4 h-4" /> },
  { id: 'peak-parameters', label: 'Parameters', icon: <Calculator className="w-4 h-4" /> },
  { id: 'sst-transfer', label: 'SST Transfer', icon: <ArrowRightLeft className="w-4 h-4" /> },
  { id: 'history', label: 'History', icon: <History className="w-4 h-4" /> },
  { id: 'reports', label: 'Reports & AI', icon: <FileText className="w-4 h-4" /> },
  { id: 'learning', label: 'Learning', icon: <BookOpen className="w-4 h-4" /> },
];

export const ChromatogramAnalyzerWorkspace: React.FC<ChromatogramAnalyzerWorkspaceProps> = ({
  onBack,
  onOpenHplcSst,
}) => {
  const [section, setSection] = useState<ChromatogramSectionId>('overview');
  const [analyses, setAnalyses] = useState<ChromatogramAnalysisRecord[]>([]);
  const [activeAnalysis, setActiveAnalysis] = useState<ChromatogramAnalysisRecord | null>(null);
  const [selectedPeakId, setSelectedPeakId] = useState<string | null>(null);
  const [transfers, setTransfers] = useState<ChromatogramSSTTransferRecord[]>([]);
  const [settings, setSettings] = useState<ChromatogramSettings>(DEFAULT_CHROMATOGRAM_SETTINGS);
  const [stats, setStats] = useState<ChromatogramDashboardStats>({
    totalChromatograms: 0,
    totalPeaksDetected: 0,
    awaitingReview: 0,
    completedAnalyses: 0,
    sstTransfersCreated: 0,
    simulationCount: 0,
  });
  const [permissions, setPermissions] = useState<ChromatogramPermissions>({
    canManageContent: false,
    canReview: false,
    canTransferSST: false,
    canManageSettings: false,
    canViewAuditLogs: false,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [historySearch, setHistorySearch] = useState('');

  const loadBootstrap = useCallback(async (selectId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await ChromatogramService.bootstrap();
      setAnalyses(res.analyses || []);
      setTransfers(res.sstTransfers || []);
      setSettings(res.settings || DEFAULT_CHROMATOGRAM_SETTINGS);
      setStats(res.stats);
      setPermissions(res.permissions);
      const targetId = selectId || res.analyses?.[0]?.id;
      if (targetId) {
        const full = await ChromatogramService.getAnalysis(targetId).catch(() => null);
        if (full?.analysis) {
          setActiveAnalysis(full.analysis);
          setSelectedPeakId(full.analysis.peaks?.[0]?.id || null);
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load Chromatogram Analyzer workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  const hydrateAnalysis = async (id: string): Promise<ChromatogramAnalysisRecord> => {
    const res = await ChromatogramService.getAnalysis(id);
    return res.analysis;
  };

  const handleSelectAnalysis = async (id: string, nextSection?: ChromatogramSectionId) => {
    setError(null);
    try {
      const full = await hydrateAnalysis(id);
      setActiveAnalysis(full);
      setSelectedPeakId(full.peaks?.[0]?.id || null);
      if (nextSection) setSection(nextSection);
    } catch (err: any) {
      setError(err?.message || 'Could not load chromatogram signals.');
    }
  };

  const handleCreateAnalysis = async (payload: Parameters<typeof ChromatogramService.createAnalysis>[0]) => {
    setError(null);
    const res = await ChromatogramService.createAnalysis(payload);
    setActiveAnalysis(res.analysis);
    setSelectedPeakId(res.analysis.peaks?.[0]?.id || null);
    await loadBootstrap(res.analysis.id);
    setSection('viewer');
  };

  const handleQuickPreset = async (presetId: string) => {
    setError(null);
    setSaving(true);
    try {
      const presetInfo = EDUCATIONAL_CHROMATOGRAM_PRESETS.find((p) => p.id === presetId);
      const simPoints = generateEducationalChromatogram(presetId as SimulatedChromatogramPreset, 42);
      const report: ChromatogramValidationReport = {
        isValid: true,
        totalRows: simPoints.length,
        validPoints: simPoints.length,
        missingValues: 0,
        invalidNumbers: 0,
        duplicateTimes: 0,
        nonMonotonicCount: 0,
        abnormalGaps: 0,
        medianStep: simPoints.length > 1 ? simPoints[1].t - simPoints[0].t : null,
        minTime: simPoints[0]?.t ?? 0,
        maxTime: simPoints[simPoints.length - 1]?.t ?? 0,
        minResponse: Math.min(...simPoints.map((p) => p.y)),
        maxResponse: Math.max(...simPoints.map((p) => p.y)),
        issues: [{ severity: 'warning', code: 'SIMULATION', message: 'Educational simulation dataset.' }],
      };
      await handleCreateAnalysis({
        title: `${presetInfo?.title || presetId.replace(/_/g, ' ')} (Simulated)`,
        metadata: {
          sampleName: presetInfo?.title || presetId,
          dataRole: 'simulation',
          detectorType: 'UV-Vis (Simulated)',
          signalChannel: '254 nm',
          instrumentId: 'SIM-LC-01',
          methodId: `SIM-${presetId.toUpperCase()}`,
          injectionId: `SIM-${Date.now().toString().slice(-4)}`,
          acquisitionDate: new Date().toISOString().slice(0, 10),
          dataSource: 'Educational Simulation',
          originalTimeUnit: 'min',
          responseUnit: 'mAU',
          holdUpTimeMin: presetInfo?.holdUpTimeMin ?? 1.5,
          notes: presetInfo?.description || '',
        },
        rawPoints: simPoints,
        validationReport: report,
        originalFileInfo: {
          originalFilename: `${presetId}.json`,
          mimeType: 'application/json',
          format: 'simulation',
          timeColumn: 't',
          responseColumn: 'y',
        },
        isSimulation: true,
      });
    } catch (err: any) {
      setError(err?.message || 'Sign in to create and save simulated chromatograms.');
    } finally {
      setSaving(false);
    }
  };

  const handleApplyProcessing = async (
    processingConfig: SignalProcessingConfig,
    detectionConfig: PeakDetectionConfig,
    note: string
  ) => {
    if (!activeAnalysis) return;
    setSaving(true);
    setError(null);
    try {
      const res = await ChromatogramService.reprocess(activeAnalysis.id, {
        processingConfig,
        detectionConfig,
        note,
      });
      setActiveAnalysis(res.analysis);
      setSelectedPeakId(res.analysis.peaks?.[0]?.id || null);
      await loadBootstrap(res.analysis.id);
    } catch (err: any) {
      setError(err?.message || 'Failed to apply processing changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleMutatePeak = async (mutation: Record<string, unknown>) => {
    if (!activeAnalysis) return;
    setSaving(true);
    setError(null);
    try {
      const res = await ChromatogramService.mutatePeaks(activeAnalysis.id, mutation);
      setActiveAnalysis(res.analysis);
      await loadBootstrap(res.analysis.id);
    } catch (err: any) {
      setError(err?.message || 'Failed to update peak.');
    } finally {
      setSaving(false);
    }
  };

  const handleIdentifyPeaks = async (
    standards: ChromatogramReferenceStandard[],
    referencePeakRtMin?: number | null
  ) => {
    if (!activeAnalysis) return;
    setError(null);
    try {
      const res = await ChromatogramService.identifyPeaks(activeAnalysis.id, standards, referencePeakRtMin);
      setActiveAnalysis(res.analysis);
    } catch (err: any) {
      setError(err?.message || 'Peak identification failed.');
    }
  };

  const handleReviewAnalysis = async (decision: 'Pending Review' | 'Reviewed - Accepted' | 'Reviewed - Returned' | 'Rejected') => {
    if (!activeAnalysis) return;
    setSaving(true);
    setError(null);
    try {
      const res = await ChromatogramService.reviewAnalysis(activeAnalysis.id, decision);
      setActiveAnalysis(res.analysis);
      await loadBootstrap(res.analysis.id);
    } catch (err: any) {
      setError(err?.message || 'Could not update review status.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveAnalysis = async (id: string) => {
    setError(null);
    try {
      await ChromatogramService.deleteAnalysis(id);
      if (activeAnalysis?.id === id) setActiveAnalysis(null);
      await loadBootstrap();
    } catch (err: any) {
      setError(err?.message || 'Failed to archive analysis.');
    }
  };

  const filteredHistory = analyses.filter((a) => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      a.analysisCode.toLowerCase().includes(q) ||
      a.title.toLowerCase().includes(q) ||
      a.metadata.sampleName.toLowerCase().includes(q) ||
      a.metadata.dataRole.toLowerCase().includes(q)
    );
  });

  const needsActivePrompt =
    !activeAnalysis &&
    ['viewer', 'peak-detection', 'peak-integration', 'manual-integration', 'peak-identification', 'baseline', 'signal-processing', 'comparison', 'overlay', 'peak-parameters'].includes(section);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              Chromatogram Analyzer & Peak Integration Engine
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pharma Lab → Chromatography → Chromatogram Analyzer · Raw signal immutable · Versioned processing · Direct Phase 2 SST transfer
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {analyses.length > 0 && (
            <select
              value={activeAnalysis?.id || ''}
              onChange={(e) => e.target.value && handleSelectAnalysis(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs max-w-[260px]"
            >
              <option value="">Select active chromatogram...</option>
              {analyses.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.analysisCode} — {a.title} ({a.isSimulation ? 'SIM' : a.metadata.dataRole})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" /> Import / Simulate
          </button>
        </div>
      </div>

      {/* Real-Data KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Chromatograms', val: stats.totalChromatograms },
          { label: 'Peaks Detected', val: stats.totalPeaksDetected },
          { label: 'Awaiting Review', val: stats.awaitingReview },
          { label: 'Completed', val: stats.completedAnalyses },
          { label: 'SST Transfers', val: stats.sstTransfersCreated },
          { label: 'Simulations', val: stats.simulationCount },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">{k.label}</div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {k.val}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Horizontal Module Navigation */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
        {NAV_ITEMS.map((item) => {
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`shrink-0 px-3 py-2 rounded-t-lg text-xs font-medium flex items-center gap-1.5 border-b-2 transition ${
                active
                  ? 'border-sky-600 text-sky-700 dark:text-sky-300 bg-sky-50/70 dark:bg-sky-950/40'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading Chromatogram Analyzer...</div>
      ) : needsActivePrompt ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No active chromatogram loaded. Upload a CSV/XLSX/TXT/JSON file or start with an educational simulation.
          </p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-sky-600 text-white"
            >
              Upload Chromatogram Data
            </button>
            {settings.allowEducationalSimulations && (
              <button
                type="button"
                onClick={() => handleQuickPreset('multi_peak_std')}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-600 text-white"
              >
                Load 4-Peak Simulation
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {section === 'overview' && (
            <div className="space-y-4">
              {activeAnalysis && (
                <InteractiveChromatogramViewer
                  title={`Latest: ${activeAnalysis.analysisCode} — ${activeAnalysis.title}`}
                  subtitle={`${activeAnalysis.rawPointCount.toLocaleString()} raw pts · ${activeAnalysis.peaks.length} peaks · v${activeAnalysis.currentProcessingVersion}`}
                  rawPoints={activeAnalysis.rawPoints}
                  processedPoints={activeAnalysis.processedPoints}
                  baselinePoints={activeAnalysis.baselinePoints}
                  peaks={activeAnalysis.peaks}
                  selectedPeakId={selectedPeakId}
                  onSelectPeak={(id) => setSelectedPeakId(id)}
                  responseUnit={activeAnalysis.metadata.responseUnit}
                  isSimulation={activeAnalysis.isSimulation}
                  height={320}
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { id: 'upload' as const, title: 'Upload Chromatogram', desc: 'Import CSV, XLSX, TXT, or JSON with validation report & raw preservation.' },
                  { id: 'baseline' as const, title: 'Baseline Correction', desc: '6 deterministic methods including iterative polynomial & AsLS.' },
                  { id: 'manual-integration' as const, title: 'Manual Peak Review', desc: 'Adjust boundaries, split/merge peaks, approve/reject with audit log.' },
                  { id: 'sst-transfer' as const, title: 'Send to Phase 2 SST', desc: 'Transfer reviewed peak data directly into HPLC System Suitability.' },
                  { id: 'peak-detection' as const, title: 'Peak Detection', desc: 'MAD noise threshold, prominence & overlap valley separation.' },
                  { id: 'signal-processing' as const, title: 'Signal Processing', desc: 'Moving average, Savitzky–Golay smoothing, normalization & S/N.' },
                  { id: 'peak-parameters' as const, title: 'Peak Parameters', desc: 'Exact N, Rs, T, k′, α, and S/N with separate width conventions.' },
                  { id: 'learning' as const, title: 'Learning Center', desc: '20 core topics, interactive simulations, MCQs & viva prep.' },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSection(c.id)}
                    className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-sky-500 transition"
                  >
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{c.title}</div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{c.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {(section === 'new-analysis' || section === 'upload') && (
            <ChromatogramImportModal
              embedded
              supportedExtensions={settings.supportedExtensions}
              maxFileSizeMb={settings.maxFileSizeMb}
              allowSimulations={settings.allowEducationalSimulations}
              defaultTimeUnit={settings.defaultTimeUnit}
              onSave={handleCreateAnalysis}
            />
          )}

          {section === 'viewer' && activeAnalysis && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">{activeAnalysis.analysisCode}</span>
                  <span className="text-slate-500">Status: <strong>{activeAnalysis.reviewStatus}</strong></span>
                  <span className="text-slate-500">Source: {activeAnalysis.metadata.dataSource}</span>
                  <span className="text-slate-500 font-mono">v{activeAnalysis.currentProcessingVersion}</span>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleReviewAnalysis('Pending Review')}
                    className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700"
                  >
                    Submit for Review
                  </button>
                  {permissions.canReview && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleReviewAnalysis('Reviewed - Accepted')}
                      className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Accept Analysis
                    </button>
                  )}
                </div>
              </div>
              <InteractiveChromatogramViewer
                title={`${activeAnalysis.analysisCode} — ${activeAnalysis.title}`}
                subtitle={`${activeAnalysis.metadata.detectorType} · ${activeAnalysis.metadata.signalChannel} · ${activeAnalysis.peaks.length} peaks`}
                rawPoints={activeAnalysis.rawPoints}
                processedPoints={activeAnalysis.processedPoints}
                baselinePoints={activeAnalysis.baselinePoints}
                peaks={activeAnalysis.peaks}
                selectedPeakId={selectedPeakId}
                onSelectPeak={(id) => setSelectedPeakId(id)}
                responseUnit={activeAnalysis.metadata.responseUnit}
                isSimulation={activeAnalysis.isSimulation}
                height={420}
                exportFilename={activeAnalysis.analysisCode}
              />
            </div>
          )}

          {section === 'peak-detection' && activeAnalysis && (
            <ChromatogramProcessingPanels mode="detection" analysis={activeAnalysis} onApplyProcessing={handleApplyProcessing} saving={saving} />
          )}
          {section === 'baseline' && activeAnalysis && (
            <ChromatogramProcessingPanels mode="baseline" analysis={activeAnalysis} onApplyProcessing={handleApplyProcessing} saving={saving} />
          )}
          {section === 'signal-processing' && activeAnalysis && (
            <ChromatogramProcessingPanels mode="signal-processing" analysis={activeAnalysis} onApplyProcessing={handleApplyProcessing} saving={saving} />
          )}

          {section === 'peak-integration' && activeAnalysis && (
            <ChromatogramPeakWorkspace
              mode="integration"
              analysis={activeAnalysis}
              selectedPeakId={selectedPeakId}
              onSelectPeak={setSelectedPeakId}
              onMutatePeak={handleMutatePeak}
              saving={saving}
            />
          )}
          {section === 'manual-integration' && activeAnalysis && (
            <ChromatogramPeakWorkspace
              mode="manual"
              analysis={activeAnalysis}
              selectedPeakId={selectedPeakId}
              onSelectPeak={setSelectedPeakId}
              onMutatePeak={handleMutatePeak}
              saving={saving}
            />
          )}
          {section === 'peak-parameters' && activeAnalysis && (
            <ChromatogramPeakWorkspace
              mode="parameters"
              analysis={activeAnalysis}
              selectedPeakId={selectedPeakId}
              onSelectPeak={setSelectedPeakId}
              onMutatePeak={handleMutatePeak}
              saving={saving}
            />
          )}

          {section === 'peak-identification' && activeAnalysis && (
            <ChromatogramComparisonAndID
              mode="identification"
              analysis={activeAnalysis}
              allAnalyses={analyses}
              onLoadAnalysisSignals={hydrateAnalysis}
              onIdentifyPeaks={handleIdentifyPeaks}
            />
          )}
          {section === 'comparison' && activeAnalysis && (
            <ChromatogramComparisonAndID
              mode="comparison"
              analysis={activeAnalysis}
              allAnalyses={analyses}
              onLoadAnalysisSignals={hydrateAnalysis}
              onIdentifyPeaks={handleIdentifyPeaks}
            />
          )}
          {section === 'overlay' && activeAnalysis && (
            <ChromatogramComparisonAndID
              mode="overlay"
              analysis={activeAnalysis}
              allAnalyses={analyses}
              onLoadAnalysisSignals={hydrateAnalysis}
              onIdentifyPeaks={handleIdentifyPeaks}
            />
          )}

          {section === 'sst-transfer' && (
            <ChromatogramSSTTransfer
              allAnalyses={analyses}
              transfers={transfers}
              onTransferred={() => loadBootstrap(activeAnalysis?.id)}
              onOpenHplcSst={onOpenHplcSst}
            />
          )}

          {section === 'history' && (
            <div className="space-y-3">
              <input
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search by code, sample name, title, or role..."
                className="w-full max-w-md rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
              />
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                      <th className="py-2.5 px-3">Code</th>
                      <th className="py-2.5 px-3">Title</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3">Points</th>
                      <th className="py-2.5 px-3">Peaks</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Updated</th>
                      <th className="py-2.5 px-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredHistory.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2 px-3 font-mono font-semibold">{a.analysisCode}</td>
                        <td className="py-2 px-3">{a.title}</td>
                        <td className="py-2 px-3">{a.isSimulation ? 'SIMULATION' : a.metadata.dataRole}</td>
                        <td className="py-2 px-3 font-mono">{a.rawPointCount.toLocaleString()}</td>
                        <td className="py-2 px-3 font-mono">{a.peaks.length}</td>
                        <td className="py-2 px-3">{a.reviewStatus}</td>
                        <td className="py-2 px-3 font-mono text-slate-500">{new Date(a.updatedAt).toLocaleDateString()}</td>
                        <td className="py-2 px-3 flex gap-2">
                          <button type="button" onClick={() => handleSelectAnalysis(a.id, 'viewer')} className="text-sky-600 hover:underline font-medium">
                            Open
                          </button>
                          <button type="button" onClick={() => handleArchiveAnalysis(a.id)} className="text-red-500 hover:text-red-700" title="Archive">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filteredHistory.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-6 text-center text-slate-400">
                          No saved chromatogram analyses found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {section === 'reports' && (
            <ChromatogramReportsAndLearning
              mode="reports"
              analysis={activeAnalysis}
              settings={settings}
            />
          )}

          {section === 'learning' && (
            <ChromatogramReportsAndLearning
              mode="learning"
              analysis={activeAnalysis}
              settings={settings}
              onLoadSimulationPreset={handleQuickPreset}
            />
          )}
        </>
      )}

      {showImportModal && (
        <ChromatogramImportModal
          supportedExtensions={settings.supportedExtensions}
          maxFileSizeMb={settings.maxFileSizeMb}
          allowSimulations={settings.allowEducationalSimulations}
          defaultTimeUnit={settings.defaultTimeUnit}
          onSave={handleCreateAnalysis}
          onClose={() => setShowImportModal(false)}
        />
      )}
    </div>
  );
};
