import React, { useMemo, useState } from 'react';
import { SlidersHorizontal, Activity, Sparkles, Check, RotateCcw, AlertTriangle } from 'lucide-react';
import {
  SENSITIVITY_PRESETS,
  processChromatogramSignal,
  detectChromatogramPeaks,
} from '../../../lib/chromatogramEngine';
import { InteractiveChromatogramViewer } from './InteractiveChromatogramViewer';
import type {
  BaselineMethod,
  ChromatogramAnalysisRecord,
  DetectionSensitivity,
  NormalizationMethod,
  PeakDetectionConfig,
  SignalProcessingConfig,
  SmoothingMethod,
} from '../../../types/chromatogram';

interface ProcessingPanelsProps {
  mode: 'detection' | 'baseline' | 'signal-processing';
  analysis: ChromatogramAnalysisRecord;
  onApplyProcessing: (
    processingConfig: SignalProcessingConfig,
    detectionConfig: PeakDetectionConfig,
    note: string
  ) => Promise<void>;
  saving?: boolean;
}

const BASELINE_METHODS: Array<{ id: BaselineMethod; name: string; desc: string }> = [
  { id: 'straight-line', name: 'Straight Line', desc: 'Linear anchor connecting start and end quiet regions.' },
  { id: 'local', name: 'Local Linear', desc: 'Piecewise minimum anchors across local windows.' },
  { id: 'polynomial', name: 'Polynomial (Iterative)', desc: 'Iterative clipped polynomial fit (deg 1–4) for curved drift.' },
  { id: 'rolling-minimum', name: 'Rolling Minimum', desc: 'Sliding-window minimum envelope for undulating baselines.' },
  { id: 'asls', name: 'AsLS (Eilers–Boelens)', desc: 'Asymmetric least squares smoothing — gold standard for chromatography drift.' },
  { id: 'manual', name: 'Manual Anchors', desc: 'Click chart to place exact baseline knot points.' },
];

export const ChromatogramProcessingPanels: React.FC<ProcessingPanelsProps> = ({
  mode,
  analysis,
  onApplyProcessing,
  saving = false,
}) => {
  const [proc, setProc] = useState<SignalProcessingConfig>(() => structuredClone(analysis.processingConfig));
  const [det, setDet] = useState<PeakDetectionConfig>(() => structuredClone(analysis.detectionConfig));
  const [note, setNote] = useState('');
  const [showPreview, setShowPreview] = useState(true);

  const previewResult = useMemo(() => {
    const raw = analysis.rawPoints || [];
    if (raw.length < 5) return null;
    const processed = processChromatogramSignal(raw, proc);
    const detected = detectChromatogramPeaks(processed.processedPoints, processed.baselinePoints, det);
    return { ...processed, peaks: detected.peaks };
  }, [analysis.rawPoints, proc, det]);

  const overSmoothingWarning =
    proc.smoothingMethod !== 'none' && proc.smoothingWindow >= 15;

  const handleSensitivityChange = (sens: DetectionSensitivity) => {
    if (sens === 'custom') {
      setDet((d) => ({ ...d, sensitivity: 'custom' }));
      return;
    }
    const preset = SENSITIVITY_PRESETS[sens];
    setDet((d) => ({
      ...d,
      sensitivity: sens,
      noiseThresholdMultiplier: preset.noiseMultiplier,
      minWidthMin: preset.minWidthMin,
      minDistanceMin: preset.minDistanceMin,
    }));
  };

  const handleApply = async () => {
    const label =
      note.trim() ||
      (mode === 'baseline'
        ? `Baseline updated to ${proc.baseline.method}`
        : mode === 'signal-processing'
        ? `Smoothing: ${proc.smoothingMethod} (w=${proc.smoothingWindow}), Norm: ${proc.normalization}`
        : `Peak detection (${det.sensitivity}, SNR>=${det.noiseThresholdMultiplier})`);
    await onApplyProcessing(proc, det, label);
    setNote('');
  };

  const handleRevert = () => {
    setProc(structuredClone(analysis.processingConfig));
    setDet(structuredClone(analysis.detectionConfig));
  };

  return (
    <div className="space-y-4">
      {/* Control Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {mode === 'detection' && <Sparkles className="w-5 h-5 text-emerald-600" />}
            {mode === 'baseline' && <Activity className="w-5 h-5 text-sky-600" />}
            {mode === 'signal-processing' && <SlidersHorizontal className="w-5 h-5 text-indigo-600" />}
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {mode === 'detection'
                  ? 'Automated Peak Detection'
                  : mode === 'baseline'
                  ? 'Baseline Correction (6 Methods)'
                  : 'Signal Processing & Normalization'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                All operations re-derive from immutable raw signal (v{analysis.currentProcessingVersion}). Saving creates a new processing version.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <input type="checkbox" checked={showPreview} onChange={(e) => setShowPreview(e.target.checked)} />
              Live preview
            </label>
            <button
              type="button"
              onClick={handleRevert}
              className="px-3 py-1.5 rounded-lg text-xs border border-slate-300 dark:border-slate-700 flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleApply}
              className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white flex items-center gap-1.5 disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              {saving ? 'Saving Version...' : 'Accept & Save Version'}
            </button>
          </div>
        </div>

        {/* Mode-specific controls */}
        {mode === 'baseline' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {BASELINE_METHODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setProc((p) => ({ ...p, baseline: { ...p.baseline, method: m.id } }))}
                  className={`text-left p-3 rounded-lg border transition ${
                    proc.baseline.method === m.id
                      ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                  }`}
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{m.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{m.desc}</div>
                </button>
              ))}
            </div>

            {proc.baseline.method === 'polynomial' && (
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Polynomial Degree ({proc.baseline.polynomialDegree}):
                  <input
                    type="range"
                    min={1}
                    max={4}
                    step={1}
                    value={proc.baseline.polynomialDegree}
                    onChange={(e) =>
                      setProc((p) => ({
                        ...p,
                        baseline: { ...p.baseline, polynomialDegree: Number(e.target.value) },
                      }))
                    }
                    className="ml-2 align-middle"
                  />
                </label>
              </div>
            )}

            {proc.baseline.method === 'rolling-minimum' && (
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300 block">
                Rolling Window ({proc.baseline.rollingWindow} pts):
                <input
                  type="range"
                  min={11}
                  max={251}
                  step={10}
                  value={proc.baseline.rollingWindow}
                  onChange={(e) =>
                    setProc((p) => ({
                      ...p,
                      baseline: { ...p.baseline, rollingWindow: Number(e.target.value) },
                    }))
                  }
                  className="ml-2 align-middle"
                />
              </label>
            )}

            {proc.baseline.method === 'asls' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Smoothness λ: <span className="font-mono">{proc.baseline.aslsLambda.toExponential(0)}</span>
                  <select
                    value={proc.baseline.aslsLambda}
                    onChange={(e) =>
                      setProc((p) => ({
                        ...p,
                        baseline: { ...p.baseline, aslsLambda: Number(e.target.value) },
                      }))
                    }
                    className="ml-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                  >
                    <option value={1e3}>1e3 (Flexible)</option>
                    <option value={1e4}>1e4</option>
                    <option value={1e5}>1e5 (Standard)</option>
                    <option value={1e6}>1e6 (Smooth)</option>
                    <option value={1e7}>1e7 (Very Smooth)</option>
                  </select>
                </label>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Asymmetry p: <span className="font-mono">{proc.baseline.aslsP}</span>
                  <input
                    type="range"
                    min={0.001}
                    max={0.1}
                    step={0.001}
                    value={proc.baseline.aslsP}
                    onChange={(e) =>
                      setProc((p) => ({
                        ...p,
                        baseline: { ...p.baseline, aslsP: Number(e.target.value) },
                      }))
                    }
                    className="ml-2 align-middle"
                  />
                </label>
              </div>
            )}

            {proc.baseline.method === 'manual' && (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-slate-600 dark:text-slate-300">
                  Click directly on the chromatogram chart below to add baseline anchor knots ({proc.baseline.manualAnchors.length} placed).
                </span>
                <button
                  type="button"
                  onClick={() => setProc((p) => ({ ...p, baseline: { ...p.baseline, manualAnchors: [] } }))}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700"
                >
                  Clear Anchors
                </button>
              </div>
            )}
          </div>
        )}

        {mode === 'signal-processing' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Smoothing Filter</label>
                <select
                  value={proc.smoothingMethod}
                  onChange={(e) => setProc((p) => ({ ...p, smoothingMethod: e.target.value as SmoothingMethod }))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  <option value="none">None (Raw signal)</option>
                  <option value="moving-average">Moving Average</option>
                  <option value="savitzky-golay">Savitzky–Golay Polynomial</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Window Size (odd): <span className="font-mono">{proc.smoothingWindow}</span>
                </label>
                <input
                  type="range"
                  min={3}
                  max={25}
                  step={2}
                  disabled={proc.smoothingMethod === 'none'}
                  value={proc.smoothingWindow}
                  onChange={(e) => setProc((p) => ({ ...p, smoothingWindow: Number(e.target.value) }))}
                  className="w-full mt-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">S-G Poly Order</label>
                <select
                  disabled={proc.smoothingMethod !== 'savitzky-golay'}
                  value={proc.polyOrder}
                  onChange={(e) => setProc((p) => ({ ...p, polyOrder: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm disabled:opacity-50"
                >
                  <option value={2}>Order 2 (Quadratic)</option>
                  <option value={3}>Order 3 (Cubic)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Normalization</label>
                <select
                  value={proc.normalization}
                  onChange={(e) => setProc((p) => ({ ...p, normalization: e.target.value as NormalizationMethod }))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  <option value="none">None (Preserve units)</option>
                  <option value="max-peak">Max Peak = 1.0</option>
                  <option value="min-max">Min-Max (0 to 1)</option>
                  <option value="percent-height">Percent Height (0–100%)</option>
                </select>
              </div>
            </div>
            {overSmoothingWarning && (
              <div className="rounded-lg border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/40 p-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Large smoothing window ({proc.smoothingWindow} pts) may broaden sharp peaks, distort W0.5/T, and suppress minor impurities. Compare against the raw overlay.
              </div>
            )}
            {previewResult && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500">MAD Noise σ</div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{previewResult.noiseEstimate.toFixed(4)}</div>
                </div>
                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500">Quiet-Window Noise h</div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{previewResult.baselineNoiseHeight.toFixed(4)}</div>
                </div>
                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500">Preview Peaks</div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{previewResult.peaks.length}</div>
                </div>
                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-slate-500">Raw Signal Preserved</div>
                  <div className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">Yes ({analysis.rawPointCount} pts)</div>
                </div>
              </div>
            )}
          </div>
        )}

        {mode === 'detection' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(['low', 'medium', 'high', 'custom'] as DetectionSensitivity[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleSensitivityChange(s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border uppercase tracking-wide ${
                    det.sensitivity === s
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">SNR Threshold (×σ)</label>
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  value={det.noiseThresholdMultiplier}
                  onChange={(e) => setDet((d) => ({ ...d, sensitivity: 'custom', noiseThresholdMultiplier: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Min Height (blank=auto)</label>
                <input
                  type="number"
                  step="0.1"
                  value={det.minHeight ?? ''}
                  onChange={(e) => setDet((d) => ({ ...d, sensitivity: 'custom', minHeight: e.target.value ? Number(e.target.value) : null }))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Min Area</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={det.minArea}
                  onChange={(e) => setDet((d) => ({ ...d, sensitivity: 'custom', minArea: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Min Distance (min)</label>
                <input
                  type="number"
                  step="0.02"
                  min="0"
                  value={det.minDistanceMin}
                  onChange={(e) => setDet((d) => ({ ...d, sensitivity: 'custom', minDistanceMin: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">RT Window Start (min)</label>
                <input
                  type="number"
                  step="0.1"
                  value={det.rtWindowMin ?? ''}
                  onChange={(e) => setDet((d) => ({ ...d, rtWindowMin: e.target.value ? Number(e.target.value) : null }))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">RT Window End (min)</label>
                <input
                  type="number"
                  step="0.1"
                  value={det.rtWindowMax ?? ''}
                  onChange={(e) => setDet((d) => ({ ...d, rtWindowMax: e.target.value ? Number(e.target.value) : null }))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono"
                />
              </div>
              <div className="flex items-end pb-1">
                <label className="text-xs text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={det.enableOverlapSeparation}
                    onChange={(e) => setDet((d) => ({ ...d, enableOverlapSeparation: e.target.checked }))}
                  />
                  Valley-drop overlap separation
                </label>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional version note (recorded in audit log)..."
            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
          />
          {previewResult && (
            <span className="text-xs font-mono text-slate-500">
              Current: {analysis.peaks.length} peaks → Preview: {previewResult.peaks.length} peaks
            </span>
          )}
        </div>
      </div>

      {/* Live Preview Chart */}
      <InteractiveChromatogramViewer
        title={`${analysis.analysisCode} — ${showPreview ? 'Live Processing Preview' : 'Saved Signal'}`}
        subtitle={`Method: ${proc.baseline.method} · Smoothing: ${proc.smoothingMethod} · Norm: ${proc.normalization}`}
        rawPoints={analysis.rawPoints}
        processedPoints={showPreview && previewResult ? previewResult.processedPoints : analysis.processedPoints}
        baselinePoints={showPreview && previewResult ? previewResult.baselinePoints : analysis.baselinePoints}
        peaks={showPreview && previewResult ? previewResult.peaks : analysis.peaks}
        responseUnit={proc.normalization === 'percent-height' ? '%' : proc.normalization === 'none' ? analysis.metadata.responseUnit : 'norm.'}
        isSimulation={analysis.isSimulation}
        clickHint={
          mode === 'baseline' && proc.baseline.method === 'manual'
            ? 'Click on the chromatogram to append a manual baseline anchor point.'
            : undefined
        }
        onChartClickIndex={
          mode === 'baseline' && proc.baseline.method === 'manual'
            ? (_idx, pt) => {
                setProc((p) => ({
                  ...p,
                  baseline: {
                    ...p.baseline,
                    manualAnchors: [...p.baseline.manualAnchors, { t: pt.t, y: pt.y }].sort((a, b) => a.t - b.t),
                  },
                }));
              }
            : undefined
        }
        exportFilename={`${analysis.analysisCode}_${mode}`}
      />
    </div>
  );
};
