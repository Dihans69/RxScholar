import React, { useMemo, useState } from 'react';
import { Plus, Trash2, AlertTriangle, GitCompare, Search } from 'lucide-react';
import { alignRetentionTimesShift } from '../../../lib/chromatogramEngine';
import { InteractiveChromatogramViewer, type OverlaySeries } from './InteractiveChromatogramViewer';
import type {
  ChromatogramAnalysisRecord,
  ChromatogramReferenceStandard,
} from '../../../types/chromatogram';

interface ComparisonAndIDProps {
  mode: 'identification' | 'comparison' | 'overlay';
  analysis: ChromatogramAnalysisRecord;
  allAnalyses: ChromatogramAnalysisRecord[];
  onLoadAnalysisSignals: (id: string) => Promise<ChromatogramAnalysisRecord>;
  onIdentifyPeaks: (
    standards: ChromatogramReferenceStandard[],
    referencePeakRtMin?: number | null
  ) => Promise<void>;
}

const OVERLAY_COLORS = ['#0284c7', '#dc2626', '#16a34a', '#9333ea', '#ea580c'];
const OVERLAY_DASHES = ['6,3', '2,2', '8,3,2,3', '4,4', ''];

export const ChromatogramComparisonAndID: React.FC<ComparisonAndIDProps> = ({
  mode,
  analysis,
  allAnalyses,
  onLoadAnalysisSignals,
  onIdentifyPeaks,
}) => {
  // Peak Identification state
  const [standards, setStandards] = useState<ChromatogramReferenceStandard[]>([
    {
      id: 'std-1',
      name: 'Reference Peak A',
      batch: '',
      expectedRtMin: analysis.peaks[0]?.retentionTimeMin ?? 4.0,
      rtToleranceMin: 0.1,
      concentrationUgMl: null,
      purityPercent: null,
    },
  ]);
  const [refRt, setRefRt] = useState('');
  const [running, setRunning] = useState(false);

  // Overlay state
  const [selectedOverlayIds, setSelectedOverlayIds] = useState<string[]>([]);
  const [hydratedMap, setHydratedMap] = useState<Record<string, ChromatogramAnalysisRecord>>({});
  const [rtShiftMin, setRtShiftMin] = useState(0);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const handleToggleOverlay = async (id: string) => {
    if (selectedOverlayIds.includes(id)) {
      setSelectedOverlayIds((prev) => prev.filter((x) => x !== id));
      return;
    }
    if (!hydratedMap[id]) {
      setLoadingId(id);
      try {
        const full = await onLoadAnalysisSignals(id);
        setHydratedMap((prev) => ({ ...prev, [id]: full }));
      } finally {
        setLoadingId(null);
      }
    }
    setSelectedOverlayIds((prev) => [...prev, id]);
  };

  const overlaySeries: OverlaySeries[] = useMemo(() => {
    return selectedOverlayIds
      .map((id, idx) => {
        const rec = hydratedMap[id];
        if (!rec || !rec.processedPoints) return null;
        const pts =
          rtShiftMin !== 0 ? alignRetentionTimesShift(rec.processedPoints, rtShiftMin) : rec.processedPoints;
        return {
          id: rec.id,
          label: `${rec.analysisCode} (${rec.metadata.dataRole})${rtShiftMin !== 0 ? ` [${rtShiftMin >= 0 ? '+' : ''}${rtShiftMin.toFixed(2)}m]` : ''}`,
          color: OVERLAY_COLORS[idx % OVERLAY_COLORS.length],
          dash: OVERLAY_DASHES[idx % OVERLAY_DASHES.length] || undefined,
          points: pts,
        };
      })
      .filter(Boolean) as OverlaySeries[];
  }, [selectedOverlayIds, hydratedMap, rtShiftMin]);

  if (mode === 'identification') {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-200 flex gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Retention time matching alone is <strong>never definitive chemical identification</strong>. Orthogonal confirmation (PDA/UV spectrum, MS, reference co-injection) is required.
          </span>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Search className="w-4 h-4 text-sky-600" />
              Reference Standards Table
            </h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  setStandards((prev) => [
                    ...prev,
                    {
                      id: `std-${Date.now()}`,
                      name: '',
                      batch: '',
                      expectedRtMin: 0,
                      rtToleranceMin: 0.1,
                      concentrationUgMl: null,
                      purityPercent: null,
                    },
                  ])
                }
                className="px-3 py-1.5 rounded-lg text-xs border border-slate-300 dark:border-slate-700 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Standard
              </button>
              <button
                type="button"
                disabled={running}
                onClick={async () => {
                  setRunning(true);
                  try {
                    await onIdentifyPeaks(
                      standards.filter((s) => s.name.trim()),
                      refRt.trim() ? Number(refRt) : null
                    );
                  } finally {
                    setRunning(false);
                  }
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {running ? 'Matching...' : 'Run RT Matching'}
              </button>
            </div>
          </div>

          <div className="grid gap-2">
            {standards.map((s, i) => (
              <div key={s.id} className="grid grid-cols-1 md:grid-cols-5 gap-2 items-center">
                <input
                  value={s.name}
                  placeholder="Standard name"
                  onChange={(e) =>
                    setStandards((prev) => prev.map((x, idx) => (idx === i ? { ...x, name: e.target.value } : x)))
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                />
                <input
                  value={s.batch}
                  placeholder="Batch / Lot"
                  onChange={(e) =>
                    setStandards((prev) => prev.map((x, idx) => (idx === i ? { ...x, batch: e.target.value } : x)))
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                />
                <input
                  type="number"
                  step="0.01"
                  value={s.expectedRtMin}
                  placeholder="Expected RT (min)"
                  onChange={(e) =>
                    setStandards((prev) =>
                      prev.map((x, idx) => (idx === i ? { ...x, expectedRtMin: Number(e.target.value) } : x))
                    )
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono"
                />
                <input
                  type="number"
                  step="0.01"
                  value={s.rtToleranceMin}
                  placeholder="Tolerance ±min"
                  onChange={(e) =>
                    setStandards((prev) =>
                      prev.map((x, idx) => (idx === i ? { ...x, rtToleranceMin: Number(e.target.value) } : x))
                    )
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => setStandards((prev) => prev.filter((_, idx) => idx !== i))}
                  className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 w-fit"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-400">
            Optional Reference Peak RT for RRT calculation (min):
            <input
              type="number"
              step="0.01"
              value={refRt}
              onChange={(e) => setRefRt(e.target.value)}
              className="ml-2 w-28 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono"
            />
          </div>
        </div>

        {/* Results Table */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                <th className="py-2.5 px-3">Peak</th>
                <th className="py-2.5 px-3">Observed tR</th>
                <th className="py-2.5 px-3">Matched Standard</th>
                <th className="py-2.5 px-3">ΔtR (min)</th>
                <th className="py-2.5 px-3">RRT</th>
                <th className="py-2.5 px-3">Classification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
              {analysis.identifications.map((id) => (
                <tr key={id.peakId}>
                  <td className="py-2 px-3 font-sans font-semibold">{id.peakLabel}</td>
                  <td className="py-2 px-3">{id.observedRtMin.toFixed(3)}</td>
                  <td className="py-2 px-3 font-sans">{id.expectedStandardName}</td>
                  <td className="py-2 px-3">{id.rtDeltaMin !== null ? id.rtDeltaMin.toFixed(3) : '—'}</td>
                  <td className="py-2 px-3">{id.relativeRt !== null ? id.relativeRt.toFixed(3) : '—'}</td>
                  <td className="py-2 px-3 font-sans font-semibold">
                    <span className={
                      id.matchLabel === 'Possible match'
                        ? 'text-sky-700 dark:text-sky-400'
                        : id.matchLabel === 'Manual review required'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-500'
                    }>
                      {id.matchLabel}
                    </span>
                  </td>
                </tr>
              ))}
              {analysis.identifications.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400 font-sans">
                    No matching results yet. Define reference standards and click "Run RT Matching".
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Comparison / Overlay mode
  const candidates = allAnalyses.filter((a) => a.id !== analysis.id);
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <GitCompare className="w-4 h-4 text-sky-600" />
            {mode === 'comparison' ? 'Standard vs Sample Comparison' : 'Multi-Chromatogram Overlay'}
          </div>
          <label className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
            Display RT Shift Alignment (min, preserves original times):
            <input
              type="number"
              step="0.05"
              value={rtShiftMin}
              onChange={(e) => setRtShiftMin(Number(e.target.value) || 0)}
              className="w-20 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          {candidates.length === 0 ? (
            <span className="text-xs text-slate-500">Upload or simulate a second chromatogram to compare/overlay.</span>
          ) : (
            candidates.map((c) => {
              const selected = selectedOverlayIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  disabled={loadingId === c.id}
                  onClick={() => handleToggleOverlay(c.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs border transition ${
                    selected
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-sky-400'
                  }`}
                >
                  {loadingId === c.id ? 'Loading...' : `${c.analysisCode} · ${c.metadata.dataRole} · ${c.title}`}
                </button>
              );
            })
          )}
        </div>
      </div>

      <InteractiveChromatogramViewer
        title={`Primary: ${analysis.analysisCode} (${analysis.metadata.dataRole}) + ${overlaySeries.length} Overlay(s)`}
        processedPoints={analysis.processedPoints}
        baselinePoints={analysis.baselinePoints}
        peaks={analysis.peaks}
        overlays={overlaySeries}
        responseUnit={analysis.metadata.responseUnit}
        isSimulation={analysis.isSimulation}
        exportFilename={`${analysis.analysisCode}_overlay`}
      />

      {selectedOverlayIds.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                <th className="py-2 px-3">Chromatogram</th>
                <th className="py-2 px-3">Role</th>
                <th className="py-2 px-3">Peaks</th>
                <th className="py-2 px-3">Main Peak tR (min)</th>
                <th className="py-2 px-3">Main Peak Area</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
              {[analysis, ...selectedOverlayIds.map((id) => hydratedMap[id]).filter(Boolean)].map((rec) => {
                const main = [...rec.peaks].sort((a, b) => b.peakArea - a.peakArea)[0];
                return (
                  <tr key={rec.id}>
                    <td className="py-2 px-3 font-sans font-semibold">{rec.analysisCode} — {rec.title}</td>
                    <td className="py-2 px-3 font-sans">{rec.metadata.dataRole}</td>
                    <td className="py-2 px-3">{rec.peaks.length}</td>
                    <td className="py-2 px-3">{main ? main.retentionTimeMin.toFixed(3) : '—'}</td>
                    <td className="py-2 px-3">{main ? main.peakArea.toFixed(2) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
