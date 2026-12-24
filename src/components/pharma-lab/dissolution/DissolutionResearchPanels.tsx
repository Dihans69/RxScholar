import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  AlertTriangle,
  Archive,
  BookOpen,
  Bot,
  CheckCircle2,
  Download,
  FileText,
  FlaskConical,
  HelpCircle,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  analyzeReleaseKinetics,
  calculateIvrtIvptFlux,
} from '../../../lib/dissolutionEngine';
import {
  exportDissolutionCsv,
  exportDissolutionPdf,
  exportDissolutionXlsxBlob,
} from '../../../lib/dissolutionExport';
import { formatFixed } from '../../../lib/pharmaCalcEngine';
import {
  DISSOLUTION_ACADEMY_TOPICS,
  DISSOLUTION_MCQS,
  DISSOLUTION_REFERENCES,
  DISSOLUTION_TROUBLESHOOTING,
} from '../../../data/dissolutionSeedData';
import type {
  DissolutionAIResponse,
  DissolutionAITaskType,
  DissolutionEvaluationRecord,
  DissolutionExperimentRecord,
  DissolutionKineticRecord,
  IVRTIVPTStudyRecord,
  KineticModelResult,
} from '../../../types/dissolution';
import { DissolutionService } from '../../../services/dissolutionService';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// 1. Method Development Guide (ICH Q14 / QbD)
// ---------------------------------------------------------------------------
export const MethodDevelopmentPanel: React.FC = () => {
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const steps = [
    { id: 'c1', title: '1. Dosage Form & Target Profile', detail: 'Classify IR, ER, DR/enteric, ODT, or TDDS. Define clinically relevant discriminating goals.' },
    { id: 'c2', title: '2. Solubility & Sink Screening', detail: 'Measure equilibrium solubility across physiological pH (1.2, 4.5, 6.8) at 37 ± 0.5 °C (or 32 ± 0.5 °C for topical). Target sink ratio ≥ 3×.' },
    { id: 'c3', title: '3. Apparatus & Hydrodynamics', detail: 'Select USP 1–7 based on floating/coning risk and dosage form geometry. Justify rpm/flow/dpm mathematically.' },
    { id: 'c4', title: '4. Medium & Degassing Strategy', detail: 'Document surfactant justification if needed; verify medium deaeration to avoid bubble artifacts.' },
    { id: 'c5', title: '5. Filtration & Sample Stability', detail: 'Verify filter adsorption recovery against centrifuged controls and bench-top solution stability.' },
    { id: 'c6', title: '6. Discriminatory Power & Validation', detail: 'Challenge method with altered hardness/coating/API particle size; validate per ICH Q2(R2) (specificity, linearity, accuracy, precision).' },
  ];
  const doneCount = steps.filter((s) => checks[s.id]).length;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Dissolution Method Development Checklist (ICH Q14 Conceptual Workflow)</h3>
          <p className="text-xs text-slate-500">Educational QbD development guide. Always document experimental evidence before method lock.</p>
        </div>
        <span className="font-mono text-xs font-bold text-teal-700 dark:text-teal-400">
          {doneCount} / {steps.length} reviewed
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {steps.map((s) => (
          <label
            key={s.id}
            className={`p-3.5 rounded-xl border cursor-pointer transition-colors flex items-start gap-2.5 ${
              checks[s.id]
                ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800'
                : 'bg-slate-50/60 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800'
            }`}
          >
            <input
              type="checkbox"
              checked={Boolean(checks[s.id])}
              onChange={(e) => setChecks((p) => ({ ...p, [s.id]: e.target.checked }))}
              className="mt-0.5"
            />
            <div>
              <div className="font-bold text-slate-900 dark:text-white">{s.title}</div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">{s.detail}</p>
            </div>
          </label>
        ))}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. Five-Model Drug Release Kinetics Analyzer + D3 Residual Plot
// ---------------------------------------------------------------------------
export const ReleaseKineticsPanel: React.FC<{
  experiment: DissolutionExperimentRecord | null;
  isAuthenticated: boolean;
  onSaved: () => Promise<void>;
}> = ({ experiment, isAuthenticated, onSaved }) => {
  const [geometry, setGeometry] = useState<DissolutionKineticRecord['geometry']>('slab-thin-film');
  const [kpMax, setKpMax] = useState('0.6');
  const [selectedModel, setSelectedModel] = useState<KineticModelResult['model']>('higuchi');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const svgRef = useRef<SVGSVGElement | null>(null);

  const models = useMemo(() => {
    if (!experiment || experiment.timePointStats.length < 3) return [];
    const timePoints = experiment.timePointStats
      .filter((s) => s.meanPct !== null)
      .map((s) => ({ timeMin: s.timeMin, percentReleased: s.meanPct as number }));
    if (timePoints.length < 3) return [];
    return analyzeReleaseKinetics({
      timePoints,
      geometry,
      kpMaxFraction: Number(kpMax) || 0.6,
    });
  }, [experiment, geometry, kpMax]);

  const activeModel = models.find((m) => m.model === selectedModel) || models[0];

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || !activeModel || activeModel.points.length === 0) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    const width = 680;
    const height = 220;
    const margin = { top: 18, right: 24, bottom: 38, left: 52 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const maxAbsRes = Math.max(1, d3.max(activeModel.points, (p) => Math.abs(p.residual)) || 1);
    const x = d3.scaleLinear().domain(d3.extent(activeModel.points, (p) => p.x) as [number, number]).nice().range([0, innerW]);
    const y = d3.scaleLinear().domain([-maxAbsRes * 1.2, maxAbsRes * 1.2]).range([innerH, 0]);

    g.append('line').attr('x1', 0).attr('x2', innerW).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', '#94a3b8').attr('stroke-dasharray', '4 3');
    g.append('g').attr('transform', `translate(0,${innerH})`).call(d3.axisBottom(x).ticks(6)).selectAll('text').attr('fill', 'currentColor').style('font-family', 'monospace');
    g.append('g').call(d3.axisLeft(y).ticks(5)).selectAll('text').attr('fill', 'currentColor').style('font-family', 'monospace');

    g.selectAll('circle.res')
      .data(activeModel.points)
      .enter()
      .append('circle')
      .attr('cx', (d) => x(d.x))
      .attr('cy', (d) => y(d.residual))
      .attr('r', 4.5)
      .attr('fill', (d) => (d.residual >= 0 ? '#0d9488' : '#e11d48'));

    svg.append('text').attr('x', margin.left + innerW / 2).attr('y', height - 8).attr('text-anchor', 'middle').attr('fill', 'currentColor').style('font-size', '10px').text('Transformed X axis');
    svg.append('text').attr('transform', 'rotate(-90)').attr('x', -(margin.top + innerH / 2)).attr('y', 14).attr('text-anchor', 'middle').attr('fill', 'currentColor').style('font-size', '10px').text('Residual (Obs − Pred)');
  }, [activeModel]);

  const handleSave = async () => {
    if (!experiment) return;
    setBusy(true);
    setMsg('');
    try {
      await DissolutionService.saveKinetics({
        experimentId: experiment.id,
        geometry,
        kpMaxFraction: Number(kpMax) || 0.6,
      });
      setMsg('Kinetic model fit saved to backend record.');
      await onSaved();
    } catch (err: any) {
      setMsg(err.message || 'Failed to save kinetics.');
    } finally {
      setBusy(false);
    }
  };

  if (!experiment) {
    return <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-500">Select an experiment with ≥ 3 mean time points to fit kinetic release models.</div>;
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-end justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div className="flex flex-wrap gap-3 items-end">
          <label>
            Geometry (Korsmeyer–Peppas)
            <select value={geometry} onChange={(e) => setGeometry(e.target.value as any)} className="mt-1 block px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              <option value="slab-thin-film">Slab / Thin Film (n≤0.5 Fickian)</option>
              <option value="cylinder">Cylinder (n≤0.45 Fickian)</option>
              <option value="sphere">Sphere (n≤0.43 Fickian)</option>
              <option value="matrix-unspecified">Matrix (unspecified geometry)</option>
            </select>
          </label>
          <label>
            KP Upper Cutoff (Mt/M∞)
            <input type="number" step="0.05" min="0.2" max="1" value={kpMax} onChange={(e) => setKpMax(e.target.value)} className="mt-1 block w-28 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
          </label>
        </div>
        <button type="button" disabled={busy || !isAuthenticated || models.length === 0} onClick={handleSave} className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-semibold">
          {busy ? 'Saving…' : 'Save Fit Record'}
        </button>
      </div>

      {msg && <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200">{msg}</div>}

      <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span><strong>Scientific Safeguard:</strong> Highest R² alone never proves a physical drug release mechanism. Always inspect residuals, dosage geometry, Korsmeyer–Peppas Mt/M∞ ≤ 0.60 restriction, and independent mechanistic evidence.</span>
      </div>

      {models.length === 0 ? (
        <div className="p-6 text-center text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">At least 3 valid mean time points are required for kinetic regression.</div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {models.map((m) => (
              <button
                key={m.model}
                type="button"
                onClick={() => setSelectedModel(m.model)}
                className={`text-left p-4 rounded-xl border transition-colors ${
                  selectedModel === m.model
                    ? 'bg-teal-50/70 dark:bg-teal-950/30 border-teal-500'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-teal-400'
                }`}
              >
                <div className="font-bold text-slate-900 dark:text-white">{m.label}</div>
                <div className="font-mono text-[11px] text-teal-700 dark:text-teal-400 mt-1">{m.equation}</div>
                <div className="mt-2 grid grid-cols-2 gap-1 font-mono text-[11px]">
                  <div>R²: <strong>{m.rSquared !== null ? formatFixed(m.rSquared, 4) : '—'}</strong></div>
                  <div>r: <strong>{m.correlationR !== null ? formatFixed(m.correlationR, 4) : '—'}</strong></div>
                  <div>k: <strong>{m.rateConstant !== null ? formatFixed(m.rateConstant, 5) : '—'}</strong></div>
                  <div>n pts: <strong>{m.pointCount}</strong></div>
                </div>
                {m.exponentN !== undefined && m.exponentN !== null && (
                  <div className="mt-1 font-mono text-[11px] text-cyan-700 dark:text-cyan-400">
                    Exponent n = <strong>{formatFixed(m.exponentN, 3)}</strong>
                  </div>
                )}
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1.5">{m.interpretation}</p>
              </button>
            ))}
          </div>

          {activeModel && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
              <div className="font-bold text-slate-900 dark:text-white">Residual Plot — {activeModel.label}</div>
              <svg ref={svgRef} viewBox="0 0 680 220" className="w-full h-auto text-slate-700 dark:text-slate-300" />
              {activeModel.warnings.map((w) => (
                <div key={w} className="text-[11px] text-amber-700 dark:text-amber-400">• {w}</div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. Separate IVRT / IVPT Franz Diffusion Research Workspace
// ---------------------------------------------------------------------------
export const IvrtIvptWorkspacePanel: React.FC<{
  ivrtStudies: IVRTIVPTStudyRecord[];
  ivptStudies: IVRTIVPTStudyRecord[];
  isAuthenticated: boolean;
  onSaved: () => Promise<void>;
}> = ({ ivrtStudies, ivptStudies, isAuthenticated, onSaved }) => {
  const [studyType, setStudyType] = useState<'IVRT' | 'IVPT'>('IVRT');
  const [title, setTitle] = useState('');
  const [formulationName, setFormulationName] = useState('');
  const [membraneType, setMembraneType] = useState('Synthetic Nylon / Supor 0.45 µm');
  const [areaCm2, setAreaCm2] = useState('1.77');
  const [tempC, setTempC] = useState('32');
  const [rawPoints, setRawPoints] = useState('0.5, 42\n1, 88\n2, 179\n3, 270\n4, 360\n6, 540');
  const [isSimulation, setIsSimulation] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const parsedPoints = useMemo(() => {
    return rawPoints
      .split('\n')
      .map((line) => line.split(',').map((x) => Number(x.trim())))
      .filter((pair) => pair.length >= 2 && Number.isFinite(pair[0]) && Number.isFinite(pair[1]))
      .map(([timeHr, cumulativeAmountMcg]) => ({ timeHr, cumulativeAmountMcg }));
  }, [rawPoints]);

  const fluxResult = useMemo(
    () =>
      calculateIvrtIvptFlux({
        diffusionAreaCm2: Number(areaCm2) || 1,
        points: parsedPoints,
      }),
    [areaCm2, parsedPoints]
  );

  const handleSave = async () => {
    if (!title.trim()) {
      setMsg('Enter a study title.');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      await DissolutionService.saveIvrtIvptStudy({
        studyType,
        title: title.trim(),
        formulationName: formulationName.trim(),
        membraneType: membraneType.trim(),
        receptorMedium: 'Phosphate buffer / hydroalcoholic (specify)',
        diffusionAreaCm2: Number(areaCm2) || 1.77,
        receptorVolumeMl: 12,
        temperatureC: Number(tempC) || 32,
        samplingScheduleNotes: '',
        membraneIntegrityCheck: 'Document TEWL / resistance before dosing',
        points: fluxResult.normalizedPoints,
        isSimulation,
      });
      setMsg(`${studyType} study saved separately from solid oral dissolution records.`);
      await onSaved();
    } catch (err: any) {
      setMsg(err.message || 'Save failed.');
    } finally {
      setBusy(false);
    }
  };

  const existing = studyType === 'IVRT' ? ivrtStudies : ivptStudies;

  return (
    <div className="space-y-4 text-xs">
      <div className="p-3 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 flex items-start gap-2">
        <FlaskConical className="w-4 h-4 shrink-0 mt-0.5" />
        <span><strong>Separate Research Workspace:</strong> IVRT (in vitro release testing) and IVPT (in vitro permeation testing) use Franz diffusion cells, area normalization (µg/cm²), steady-state flux (J), and lag time — kept strictly separate from USP tablet dissolution QC.</span>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={() => setStudyType('IVRT')} className={`px-3 py-1.5 rounded-lg font-semibold border ${studyType === 'IVRT' ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-300 dark:border-slate-700'}`}>IVRT (Release Rate)</button>
        <button type="button" onClick={() => setStudyType('IVPT')} className={`px-3 py-1.5 rounded-lg font-semibold border ${studyType === 'IVPT' ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-300 dark:border-slate-700'}`}>IVPT (Skin Permeation)</button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="col-span-2">Study Title *<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`${studyType} Topical Cream Study`} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
            <label>Formulation<input value={formulationName} onChange={(e) => setFormulationName(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
            <label>Membrane<input value={membraneType} onChange={(e) => setMembraneType(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
            <label>Diffusion Area (cm²)<input type="number" step="any" value={areaCm2} onChange={(e) => setAreaCm2(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Membrane Temp (°C)<input type="number" step="0.1" value={tempC} onChange={(e) => setTempC(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          </div>
          <label className="block">
            Data Points (<span className="font-mono">time_hr, cumulative_mcg</span> per line)
            <textarea rows={5} value={rawPoints} onChange={(e) => setRawPoints(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
          </label>
          <label className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
            <input type="checkbox" checked={isSimulation} onChange={(e) => setIsSimulation(e.target.checked)} />
            Label as illustrative simulation data
          </label>
          <button type="button" disabled={busy || !isAuthenticated} onClick={handleSave} className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold">
            {busy ? 'Saving…' : `Save ${studyType} Study`}
          </button>
          {msg && <p className="text-emerald-700 dark:text-emerald-400">{msg}</p>}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="font-bold text-slate-900 dark:text-white">Flux &amp; Lag Time Readout</div>
          <div className="grid grid-cols-3 gap-2 font-mono">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-500">Flux (J)</div>
              <div className="text-base font-bold text-indigo-700 dark:text-indigo-400">{fluxResult.fluxMcgCm2Hr !== null ? formatFixed(fluxResult.fluxMcgCm2Hr, 3) : '—'}</div>
              <div className="text-[10px] text-slate-500">µg/cm²/hr</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-500">Lag Time</div>
              <div className="text-base font-bold">{fluxResult.lagTimeHr !== null ? formatFixed(fluxResult.lagTimeHr, 3) : '—'}</div>
              <div className="text-[10px] text-slate-500">hours</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-500">Linearity R²</div>
              <div className="text-base font-bold">{fluxResult.rSquared !== null ? formatFixed(fluxResult.rSquared, 4) : '—'}</div>
              <div className="text-[10px] text-slate-500">steady-state</div>
            </div>
          </div>

          <div className="font-semibold text-slate-700 dark:text-slate-300 pt-2">Saved {studyType} Studies ({existing.length})</div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {existing.length === 0 ? (
              <div className="text-slate-500">No saved {studyType} studies yet.</div>
            ) : (
              existing.map((s) => (
                <div key={s.id} className="p-2.5 rounded border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <div className="font-bold">{s.code} — {s.title}</div>
                    <div className="text-[10px] font-mono text-slate-500">J={s.fluxMcgCm2Hr !== null ? formatFixed(s.fluxMcgCm2Hr, 3) : '—'} µg/cm²/hr · R²={s.rSquared !== null ? formatFixed(s.rSquared, 4) : '—'}</div>
                  </div>
                  {s.isSimulation && <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[9px] font-bold">SIM</span>}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. Troubleshooting Center
// ---------------------------------------------------------------------------
export const TroubleshootingPanel: React.FC = () => {
  const [q, setQ] = useState('');
  const filtered = DISSOLUTION_TROUBLESHOOTING.filter((t) =>
    `${t.problem} ${t.causes} ${t.actions}`.toLowerCase().includes(q.toLowerCase())
  );
  return (
    <div className="space-y-4 text-xs">
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search symptoms (coning, floating, bubbles, RSD…)" className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
      </div>
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 dark:bg-slate-950 text-[10px] uppercase font-mono text-slate-500">
            <tr><th className="p-3">Problem / Symptom</th><th className="p-3">Likely Causes</th><th className="p-3">Checks</th><th className="p-3">Corrective Direction</th><th className="p-3">Ref</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((t) => (
              <tr key={t.problem}>
                <td className="p-3 font-bold text-slate-900 dark:text-white">{t.problem}</td>
                <td className="p-3 text-slate-600 dark:text-slate-400">{t.causes}</td>
                <td className="p-3 text-slate-600 dark:text-slate-400">{t.checks}</td>
                <td className="p-3 text-slate-700 dark:text-slate-300">{t.actions}</td>
                <td className="p-3 font-mono text-[10px] text-teal-700 dark:text-teal-400">{t.ref}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 5. Reports Export Panel (PDF / XLSX / CSV)
// ---------------------------------------------------------------------------
export const ReportsPanel: React.FC<{
  experiment: DissolutionExperimentRecord | null;
  evaluations: DissolutionEvaluationRecord[];
  kinetics: DissolutionKineticRecord[];
  disclaimer: string;
}> = ({ experiment, evaluations, kinetics, disclaimer }) => {
  if (!experiment) {
    return <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-500">Select an experiment to generate PDF, XLSX, or CSV reports.</div>;
  }
  const latestEval = evaluations.find((e) => e.experimentId === experiment.id) || null;
  const latestKin = kinetics.find((k) => k.experimentId === experiment.id) || null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs">
      <div className="flex items-start gap-2.5">
        <FileText className="w-5 h-5 text-teal-600 shrink-0" />
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Export Analytical Report — {experiment.code}</h3>
          <p className="text-xs text-slate-500">Includes experiment metadata, sampling correction protocol, mean ± SD statistics, DE%, and attached evaluation/kinetics if saved.</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => {
            const doc = exportDissolutionPdf({ experiment, evaluation: latestEval, kinetics: latestKin, disclaimer });
            doc.save(`${experiment.code}-dissolution-report.pdf`);
          }}
          className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold flex items-center gap-1.5"
        >
          <Download className="w-4 h-4" /> Export PDF Report
        </button>
        <button
          type="button"
          onClick={() => {
            const blob = exportDissolutionXlsxBlob({ experiment, evaluation: latestEval, kinetics: latestKin });
            downloadBlob(blob, `${experiment.code}-dissolution.xlsx`);
          }}
          className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white font-semibold flex items-center gap-1.5"
        >
          <Download className="w-4 h-4" /> Export XLSX Workbook
        </button>
        <button
          type="button"
          onClick={() => {
            const csv = exportDissolutionCsv(experiment);
            downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${experiment.code}-results.csv`);
          }}
          className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold flex items-center gap-1.5"
        >
          <Download className="w-4 h-4" /> Export CSV Data
        </button>
      </div>

      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
        {disclaimer}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 6. Learning Academy + MCQs + AI Dissolution Assistant
// ---------------------------------------------------------------------------
export const LearningAcademyPanel: React.FC<{
  isAuthenticated: boolean;
  aiEnabled: boolean;
}> = ({ isAuthenticated, aiEnabled }) => {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [taskType, setTaskType] = useState<DissolutionAITaskType>('explain_concepts');
  const [prompt, setPrompt] = useState('');
  const [aiResp, setAiResp] = useState<DissolutionAIResponse | null>(null);
  const [aiErr, setAiErr] = useState('');
  const [asking, setAsking] = useState(false);

  const askAI = async () => {
    if (!prompt.trim()) return;
    setAsking(true);
    setAiErr('');
    try {
      const res = await DissolutionService.aiAssist({ taskType, prompt: prompt.trim() });
      setAiResp(res.response);
    } catch (err: any) {
      setAiErr(err.message || 'AI request failed.');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {DISSOLUTION_ACADEMY_TOPICS.map((t) => (
          <div key={t.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
            <div className="text-[10px] font-mono uppercase font-semibold text-teal-700 dark:text-teal-400">{t.level}</div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">{t.title}</h4>
            <p className="text-slate-700 dark:text-slate-300 font-medium">{t.simple}</p>
            <p className="text-[11px] text-slate-500 leading-relaxed">{t.detail}</p>
          </div>
        ))}
      </div>

      {/* MCQs */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-teal-600" /> Practice Check (MCQs)
        </div>
        {DISSOLUTION_MCQS.map((m, idx) => {
          const picked = answers[idx];
          return (
            <div key={idx} className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="font-semibold text-slate-900 dark:text-white">{idx + 1}. {m.q}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {m.options.map((opt, oi) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setAnswers((p) => ({ ...p, [idx]: oi }))}
                    className={`text-left px-3 py-1.5 rounded border transition-colors ${
                      picked === oi
                        ? oi === m.answer
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                          : 'bg-rose-50 border-rose-500 text-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
                        : 'border-slate-200 dark:border-slate-700 hover:border-teal-400'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {picked !== undefined && (
                <div className="text-[11px] text-slate-600 dark:text-slate-400 flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-teal-600" /> {m.explanation}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* AI Dissolution Assistant */}
      <div className="bg-white dark:bg-slate-900 border border-cyan-300 dark:border-cyan-800 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Bot className="w-4 h-4 text-cyan-600" /> AI Dissolution Assistant
          </div>
          <span className="text-[10px] font-mono text-slate-500">Educational aid only — cannot approve QC</span>
        </div>
        {!aiEnabled ? (
          <p className="text-slate-500">AI Dissolution Assistant is currently disabled by administrator.</p>
        ) : !isAuthenticated ? (
          <p className="text-slate-500">Sign in to ask the AI Dissolution Assistant questions.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              <select value={taskType} onChange={(e) => setTaskType(e.target.value as DissolutionAITaskType)} className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="explain_concepts">Explain Concept</option>
                <option value="apparatus_selection">Apparatus Selection</option>
                <option value="sampling_correction">Sampling Correction</option>
                <option value="explain_f2">Explain f₂ Similarity</option>
                <option value="explain_sink">Explain Sink Conditions</option>
                <option value="explain_kinetics">Explain Kinetics</option>
                <option value="troubleshooting">Troubleshooting</option>
              </select>
              <input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Ask about dissolution theory, apparatus, or sampling math…" className="flex-1 min-w-[220px] px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" />
              <button type="button" disabled={asking} onClick={askAI} className="px-4 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white font-semibold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> {asking ? 'Thinking…' : 'Ask'}
              </button>
            </div>
            {aiErr && <div className="text-rose-600 dark:text-rose-400">{aiErr}</div>}
            {aiResp && (
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-[10px] font-mono uppercase text-cyan-700 dark:text-cyan-400">Source: {aiResp.source}{aiResp.model ? ` (${aiResp.model})` : ''}</div>
                <p className="whitespace-pre-wrap text-slate-800 dark:text-slate-200">{aiResp.answer}</p>
                {aiResp.disclaimer && <p className="text-[10px] text-slate-500 pt-1 border-t border-slate-200 dark:border-slate-800">{aiResp.disclaimer}</p>}
              </div>
            )}
          </>
        )}
      </div>

      {/* References */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5"><BookOpen className="w-4 h-4 text-teal-600" /> Authoritative Conceptual References</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {DISSOLUTION_REFERENCES.map((r) => (
            <div key={r.code} className="text-[11px] text-slate-600 dark:text-slate-400">
              <strong className="font-mono text-slate-900 dark:text-slate-200">{r.code}</strong>: {r.title}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 7. History Archive Panel
// ---------------------------------------------------------------------------
export const HistoryPanel: React.FC<{
  experiments: DissolutionExperimentRecord[];
  onSelect: (id: string) => void;
  onRefresh: () => Promise<void>;
}> = ({ experiments, onSelect, onRefresh }) => {
  const [q, setQ] = useState('');
  const [busyId, setBusyId] = useState('');

  const filtered = experiments.filter((e) =>
    `${e.code} ${e.experimentName} ${e.productName} ${e.batchNumber}`.toLowerCase().includes(q.toLowerCase())
  );

  const handleArchive = async (id: string) => {
    setBusyId(id);
    try {
      await DissolutionService.deleteExperiment(id);
      await onRefresh();
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search saved experiments…" className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
      </div>
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 dark:bg-slate-950 text-[10px] uppercase font-mono text-slate-500">
            <tr><th className="p-3">Code</th><th className="p-3">Experiment</th><th className="p-3">Product / Batch</th><th className="p-3">Apparatus</th><th className="p-3">Type</th><th className="p-3">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.length === 0 ? (
              <tr><td colSpan={6} className="p-6 text-center text-slate-500"><Archive className="w-5 h-5 mx-auto mb-1 opacity-50" />No matching experiments saved yet.</td></tr>
            ) : (
              filtered.map((e) => (
                <tr key={e.id}>
                  <td className="p-3 font-mono font-semibold text-teal-700 dark:text-teal-400">{e.code}</td>
                  <td className="p-3 font-bold text-slate-900 dark:text-white">{e.experimentName}</td>
                  <td className="p-3">{e.productName} {e.batchNumber ? `(${e.batchNumber})` : ''}</td>
                  <td className="p-3 font-mono">{e.apparatus.type}</td>
                  <td className="p-3">{e.isSimulation ? <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[10px] font-bold">SIM</span> : 'Lab Data'}</td>
                  <td className="p-3 flex gap-2">
                    <button type="button" onClick={() => onSelect(e.id)} className="px-2.5 py-1 rounded bg-teal-600 text-white font-semibold">Open</button>
                    <button type="button" disabled={busyId === e.id} onClick={() => handleArchive(e.id)} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
