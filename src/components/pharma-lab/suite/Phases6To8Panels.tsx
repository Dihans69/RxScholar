import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  AlertTriangle,
  Box,
  Download,
  FlaskConical,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import {
  EXCIPIENT_REFERENCE_DB,
  FORMULATION_DOSAGE_FORMS,
  ICH_STABILITY_CONDITIONS,
  PREFORMULATION_INSTRUMENTS,
} from '../../../data/pharmaSuiteSeedData';
import {
  analyzeStabilityKinetics,
  calculateBatchFormula,
  calculateCrystallinityPct,
  calculateFmeaRpn,
  calculateHendersonHasselbalch,
  calculatePartitionCoefficient,
  calculatePowderFlow,
  calculatePsdSpan,
  fitDoE2FactorInteraction,
} from '../../../lib/pharmaSuiteCalcPartA';
import { formatFixed } from '../../../lib/pharmaCalcEngine';
import { exportSuiteJson, exportSuitePdf, exportSuiteXlsx } from '../../../lib/pharmaSuiteExport';
import { PharmaSuiteService } from '../../../services/pharmaSuiteService';
import type {
  DoERunRow,
  FmeaRiskRow,
  FormulationIngredient,
  FormulationProjectRecord,
  PreformulationStudyRecord,
  StabilityStudyRecord,
} from '../../../types/pharmaSuite';

// ============================================================================
// PHASE 6 — Formulation Development & QbD Studio
// ============================================================================
export const FormulationQbdWorkspace: React.FC<{
  projects: FormulationProjectRecord[];
  isAuthenticated: boolean;
  disclaimer: string;
  onRefresh: () => Promise<void>;
}> = ({ projects, isAuthenticated, disclaimer, onRefresh }) => {
  const [tab, setTab] = useState<'formula' | 'qbd' | 'doe' | 'excipients' | 'saved'>('formula');
  const [title, setTitle] = useState('');
  const [apiName, setApiName] = useState('');
  const [dosageForm, setDosageForm] = useState(FORMULATION_DOSAGE_FORMS[0]);
  const [targetUnits, setTargetUnits] = useState('10000');
  const [lossPct, setLossPct] = useState('2');
  const [ingredients, setIngredients] = useState<FormulationIngredient[]>([
    { id: 'i1', name: 'Active Drug (API)', role: 'API', quantityPerUnitMg: 100, overagePercent: 0 },
    { id: 'i2', name: 'Microcrystalline Cellulose', role: 'Diluent/Filler', quantityPerUnitMg: 220, overagePercent: 0 },
    { id: 'i3', name: 'Croscarmellose Sodium', role: 'Disintegrant', quantityPerUnitMg: 15, overagePercent: 0 },
    { id: 'i4', name: 'Magnesium Stearate', role: 'Lubricant', quantityPerUnitMg: 5, overagePercent: 0 },
  ]);
  const [qtpp, setQtpp] = useState('Immediate-release oral tablet, uniform assay, rapid dissolution per approved method.');
  const [cqas, setCqas] = useState('Assay, Content Uniformity, Dissolution, Hardness, Friability');
  const [cmas, setCmas] = useState('API PSD (D50), Excipient moisture, Polymer viscosity');
  const [cpps, setCpps] = useState('Blending time, Compression force, Drying LOD temp');
  const [fmea, setFmea] = useState<FmeaRiskRow[]>([
    { id: 'f1', factor: 'API PSD', affectedCqa: 'Dissolution', failureMode: 'Coarse API lowers dissolution rate', severity: 8, occurrence: 4, detection: 4, rpn: 128, mitigation: 'Tighten micronized D90 spec' },
    { id: 'f2', factor: 'Mg Stearate Blend Time', affectedCqa: 'Hardness / Dissolution', failureMode: 'Over-lubrication', severity: 6, occurrence: 5, detection: 3, rpn: 90, mitigation: 'Control final blend duration' },
  ]);
  const [doeType, setDoeType] = useState<FormulationProjectRecord['doeDesignType']>('full-factorial');
  const [factor1Name, setFactor1Name] = useState('Binder % (X₁)');
  const [factor2Name, setFactor2Name] = useState('Compression Force kN (X₂)');
  const [respName, setRespName] = useState('Hardness (N)');
  const [doeRuns, setDoeRuns] = useState<DoERunRow[]>([
    { id: 'r1', runLabel: 'Run 1 (−, −)', x1: -1, x2: -1, response: null },
    { id: 'r2', runLabel: 'Run 2 (+, −)', x1: 1, x2: -1, response: null },
    { id: 'r3', runLabel: 'Run 3 (−, +)', x1: -1, x2: 1, response: null },
    { id: 'r4', runLabel: 'Run 4 (+, +)', x1: 1, x2: 1, response: null },
    { id: 'r5', runLabel: 'Center (0, 0)', x1: 0, x2: 0, response: null },
  ]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const batchCalc = useMemo(
    () =>
      calculateBatchFormula({
        ingredients,
        targetBatchUnits: Number(targetUnits) || 1000,
        processLossPercent: Number(lossPct) || 0,
      }),
    [ingredients, targetUnits, lossPct]
  );

  const doeFit = useMemo(() => fitDoE2FactorInteraction(doeRuns), [doeRuns]);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || !doeFit.valid) return;
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    const size = 260;
    const margin = 36;
    const inner = size - margin * 2;
    const g = svg.append('g').attr('transform', `translate(${margin},${margin})`);
    const gridN = 12;
    const step = 2 / gridN;
    const vals: number[] = [];
    for (let i = 0; i < gridN; i++) {
      for (let j = 0; j < gridN; j++) {
        const x1 = -1 + (i + 0.5) * step;
        const x2 = -1 + (j + 0.5) * step;
        vals.push(doeFit.b0 + doeFit.b1 * x1 + doeFit.b2 * x2 + doeFit.b12 * x1 * x2);
      }
    }
    const minV = d3.min(vals) ?? 0;
    const maxV = d3.max(vals) ?? 1;
    const color = d3.scaleSequential(d3.interpolateViridis).domain([minV, maxV === minV ? minV + 1 : maxV]);
    const cell = inner / gridN;
    let k = 0;
    for (let i = 0; i < gridN; i++) {
      for (let j = 0; j < gridN; j++) {
        g.append('rect')
          .attr('x', i * cell)
          .attr('y', inner - (j + 1) * cell)
          .attr('width', cell + 0.5)
          .attr('height', cell + 0.5)
          .attr('fill', color(vals[k++]));
      }
    }
    svg.append('text').attr('x', size / 2).attr('y', size - 8).attr('text-anchor', 'middle').attr('fill', 'currentColor').style('font-size', '10px').text(`${factor1Name} (−1 to +1)`);
    svg.append('text').attr('transform', 'rotate(-90)').attr('x', -size / 2).attr('y', 14).attr('text-anchor', 'middle').attr('fill', 'currentColor').style('font-size', '10px').text(`${factor2Name} (−1 to +1)`);
  }, [doeFit, factor1Name, factor2Name]);

  const handleSave = async () => {
    if (!title.trim()) return setMsg('Enter a formulation project title.');
    setBusy(true);
    setMsg('');
    try {
      await PharmaSuiteService.create('formulationProjects', {
        title: title.trim(),
        dosageForm,
        apiName: apiName.trim(),
        targetStrengthMg: ingredients.find((i) => i.role === 'API')?.quantityPerUnitMg || 0,
        targetBatchUnits: Number(targetUnits) || 1000,
        processLossPercent: Number(lossPct) || 0,
        version: '1.0',
        ingredients,
        qtppSummary: qtpp,
        cqas: cqas.split(',').map((s) => s.trim()).filter(Boolean),
        cmas: cmas.split(',').map((s) => s.trim()).filter(Boolean),
        cpps: cpps.split(',').map((s) => s.trim()).filter(Boolean),
        ishikawa: { Material: cmas.split(',').map((s) => s.trim()).filter(Boolean), Method: ['Blending', 'Drying'], Machine: ['Press', 'Coater'], Measurement: ['Assay', 'Dissolution'], Environment: ['RH', 'Temp'], Manpower: ['Trained Operator'] },
        fmea,
        controlStrategy: 'Monitor high-RPN CMAs/CPPs via IPC checks and approved specifications.',
        compatibilityNotes: '',
        doeDesignType: doeType,
        doeFactor1Name: factor1Name,
        doeFactor2Name: factor2Name,
        doeResponseName: respName,
        doeRuns,
        observations: '',
        provenance: 'lab-entered',
        approvalStatus: 'Draft',
      });
      setMsg('Formulation & QbD project saved.');
      await onRefresh();
    } catch (err: any) {
      setMsg(err.message || 'Save failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap gap-1.5">
        {([
          ['formula', 'Batch Formula & Design'],
          ['qbd', 'QbD · Ishikawa · FMEA'],
          ['doe', 'DoE & Response Surface'],
          ['excipients', 'Excipient Selection DB'],
          ['saved', `Saved Projects (${projects.length})`],
        ] as const).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={`px-3 py-1.5 rounded-lg font-semibold border ${tab === id ? 'bg-teal-600 text-white border-teal-600' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'}`}>
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() =>
            exportSuitePdf({
              title: `Formulation & QbD Report — ${title || 'Working Draft'}`,
              subtitle: `${dosageForm} | Batch: ${targetUnits} units | Total: ${formatFixed(batchCalc.totalBatchKg, 4)} kg`,
              provenance: 'User-entered formulation design (not an approved manufacturing master record)',
              sections: [
                { heading: 'Batch Formula', lines: batchCalc.rows.map((r) => `${r.name} (${r.role}): ${formatFixed(r.qtyWithOverageMg, 2)} mg/unit (${formatFixed(r.pctWw, 2)}% w/w) → ${formatFixed(r.batchMassG, 2)} g`) },
                { heading: 'QTPP & Attributes', lines: [`QTPP: ${qtpp}`, `CQAs: ${cqas}`, `CMAs: ${cmas}`, `CPPs: ${cpps}`] },
                { heading: 'FMEA Summary', lines: fmea.map((f) => `${f.factor} → ${f.affectedCqa}: RPN=${f.rpn} (S${f.severity}×O${f.occurrence}×D${f.detection})`) },
                { heading: 'DoE Equation', lines: [doeFit.equation] },
              ],
              disclaimer,
              filename: `${(title || 'formulation').replace(/\s+/g, '-')}-qbd.pdf`,
            })
          }
          className="ml-auto px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold inline-flex items-center gap-1"
        >
          <Download className="w-3.5 h-3.5" /> PDF
        </button>
        <button
          type="button"
          onClick={() =>
            exportSuiteXlsx(
              [{ name: 'Formula', rows: [['Ingredient', 'Role', 'mg/unit', 'Overage %', '% w/w', 'Batch (g)'], ...batchCalc.rows.map((r) => [r.name, r.role, r.quantityPerUnitMg, r.overagePercent, Number(formatFixed(r.pctWw, 3)), Number(formatFixed(r.batchMassG, 3))])] }],
              `${(title || 'formulation').replace(/\s+/g, '-')}-formula.xlsx`
            )
          }
          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold inline-flex items-center gap-1"
        >
          <Download className="w-3.5 h-3.5" /> XLSX
        </button>
      </div>

      {msg && <div className="p-2.5 rounded-lg bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800 text-cyan-900 dark:text-cyan-200">{msg}</div>}

      {tab === 'formula' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <label className="lg:col-span-2">Project Title *<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., IR Tablet Optimization v1" className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
            <label>API Name<input value={apiName} onChange={(e) => setApiName(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
            <label>Dosage Form<select value={dosageForm} onChange={(e) => setDosageForm(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">{FORMULATION_DOSAGE_FORMS.map((d) => <option key={d} value={d}>{d}</option>)}</select></label>
            <div className="grid grid-cols-2 gap-1.5">
              <label>Batch Units<input type="number" min={1} value={targetUnits} onChange={(e) => setTargetUnits(e.target.value)} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
              <label>Loss %<input type="number" step="0.1" min={0} value={lossPct} onChange={(e) => setLossPct(e.target.value)} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-950 text-[10px] uppercase font-mono text-slate-500">
                <tr><th className="p-2">Ingredient</th><th className="p-2">Role</th><th className="p-2">mg / unit</th><th className="p-2">Overage %</th><th className="p-2">% w/w</th><th className="p-2">Batch (g)</th><th className="p-2" /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {batchCalc.rows.map((r, i) => (
                  <tr key={r.id}>
                    <td className="p-1.5"><input value={r.name} onChange={(e) => setIngredients((p) => p.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></td>
                    <td className="p-1.5"><select value={r.role} onChange={(e) => setIngredients((p) => p.map((x, j) => (j === i ? { ...x, role: e.target.value as any } : x)))} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">{['API','Diluent/Filler','Binder','Disintegrant','Lubricant','Glidant','Polymer/Release Modifier','Coating','Surfactant/Wetting Agent','Solvent/Vehicle','Preservative','Buffer','Stabilizer','Lipid','Other'].map((role) => <option key={role} value={role}>{role}</option>)}</select></td>
                    <td className="p-1.5"><input type="number" step="any" value={r.quantityPerUnitMg} onChange={(e) => setIngredients((p) => p.map((x, j) => (j === i ? { ...x, quantityPerUnitMg: Number(e.target.value) } : x)))} className="w-24 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></td>
                    <td className="p-1.5"><input type="number" step="0.1" value={r.overagePercent} onChange={(e) => setIngredients((p) => p.map((x, j) => (j === i ? { ...x, overagePercent: Number(e.target.value) } : x)))} className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></td>
                    <td className="p-2 font-mono font-semibold">{formatFixed(r.pctWw, 2)}%</td>
                    <td className="p-2 font-mono font-bold text-teal-700 dark:text-teal-400">{formatFixed(r.batchMassG, 2)} g</td>
                    <td className="p-1.5"><button type="button" onClick={() => setIngredients((p) => p.filter((_, j) => j !== i))} className="text-rose-500 p-1"><Trash2 className="w-3.5 h-3.5" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={() => setIngredients((p) => [...p, { id: `i_${Date.now()}`, name: 'New Excipient', role: 'Other', quantityPerUnitMg: 10, overagePercent: 0 }])} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 font-semibold inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Add Ingredient</button>
            <div className="font-mono text-xs text-slate-600 dark:text-slate-300">
              Unit Mass: <strong>{formatFixed(batchCalc.unitTotalMg, 2)} mg</strong> · Total Batch: <strong className="text-teal-700 dark:text-teal-400">{formatFixed(batchCalc.totalBatchKg, 4)} kg</strong>
            </div>
            <button type="button" disabled={busy || !isAuthenticated} onClick={handleSave} className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5"><Save className="w-3.5 h-3.5" /> Save Project</button>
          </div>
        </div>
      )}

      {tab === 'qbd' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="sm:col-span-2">Quality Target Product Profile (QTPP)<textarea rows={2} value={qtpp} onChange={(e) => setQtpp(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
            <label>Critical Quality Attributes (CQAs)<input value={cqas} onChange={(e) => setCqas(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
            <label>Critical Material Attributes (CMAs)<input value={cmas} onChange={(e) => setCmas(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
            <label className="sm:col-span-2">Critical Process Parameters (CPPs)<input value={cpps} onChange={(e) => setCpps(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
          </div>

          {/* Ishikawa Fishbone SVG */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="font-bold text-slate-900 dark:text-white mb-2">Ishikawa (Fishbone) Diagram — 6M Root Factors</div>
            <svg viewBox="0 0 720 190" className="w-full h-auto text-slate-700 dark:text-slate-300">
              <line x1="40" y1="95" x2="590" y2="95" stroke="#0d9488" strokeWidth="3" />
              <rect x="590" y="72" width="115" height="46" rx="8" fill="#0d9488" />
              <text x="647" y="99" textAnchor="middle" fill="white" fontSize="11" fontWeight="bold">Target CQAs</text>
              {[
                { label: 'Material (CMAs)', x: 130, y: 26, endX: 185 },
                { label: 'Method', x: 310, y: 26, endX: 365 },
                { label: 'Machine (CPPs)', x: 480, y: 26, endX: 535 },
                { label: 'Measurement', x: 130, y: 164, endX: 185 },
                { label: 'Environment', x: 310, y: 164, endX: 365 },
                { label: 'Manpower', x: 480, y: 164, endX: 535 },
              ].map((b) => (
                <g key={b.label}>
                  <line x1={b.x} y1={b.y} x2={b.endX} y2="95" stroke="currentColor" strokeWidth="1.5" />
                  <rect x={b.x - 58} y={b.y < 95 ? b.y - 16 : b.y + 2} width="116" height="20" rx="4" className="fill-slate-100 dark:fill-slate-800" stroke="#0d9488" strokeWidth="0.8" />
                  <text x={b.x} y={b.y < 95 ? b.y - 2 : b.y + 15} textAnchor="middle" fill="currentColor" fontSize="9.5" fontWeight="600">{b.label}</text>
                </g>
              ))}
            </svg>
          </div>

          {/* FMEA Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 overflow-x-auto">
            <div className="flex items-center justify-between">
              <div className="font-bold text-slate-900 dark:text-white">FMEA Risk Matrix (RPN = Severity × Occurrence × Detection)</div>
              <button type="button" onClick={() => setFmea((p) => [...p, { id: `f_${Date.now()}`, factor: 'New Factor', affectedCqa: 'Assay', failureMode: '', severity: 5, occurrence: 3, detection: 3, rpn: 45, mitigation: '' }])} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 font-semibold">+ Add Row</button>
            </div>
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-950 text-[10px] uppercase font-mono text-slate-500">
                <tr><th className="p-2">Factor</th><th className="p-2">CQA</th><th className="p-2">S (1–10)</th><th className="p-2">O (1–10)</th><th className="p-2">D (1–10)</th><th className="p-2">RPN</th><th className="p-2">Mitigation</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {fmea.map((row, idx) => {
                  const res = calculateFmeaRpn(row.severity, row.occurrence, row.detection);
                  const upd = (patch: Partial<FmeaRiskRow>) => {
                    const merged = { ...row, ...patch };
                    merged.rpn = calculateFmeaRpn(merged.severity, merged.occurrence, merged.detection).rpn;
                    setFmea((p) => p.map((x, j) => (j === idx ? merged : x)));
                  };
                  return (
                    <tr key={row.id}>
                      <td className="p-1.5"><input value={row.factor} onChange={(e) => upd({ factor: e.target.value })} className="w-32 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></td>
                      <td className="p-1.5"><input value={row.affectedCqa} onChange={(e) => upd({ affectedCqa: e.target.value })} className="w-28 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></td>
                      <td className="p-1.5"><input type="number" min={1} max={10} value={row.severity} onChange={(e) => upd({ severity: Number(e.target.value) })} className="w-14 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></td>
                      <td className="p-1.5"><input type="number" min={1} max={10} value={row.occurrence} onChange={(e) => upd({ occurrence: Number(e.target.value) })} className="w-14 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></td>
                      <td className="p-1.5"><input type="number" min={1} max={10} value={row.detection} onChange={(e) => upd({ detection: Number(e.target.value) })} className="w-14 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></td>
                      <td className="p-2 font-mono font-bold"><span className={`px-2 py-0.5 rounded ${res.riskLevel === 'High' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300' : res.riskLevel === 'Medium' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'}`}>{res.rpn} · {res.riskLevel}</span></td>
                      <td className="p-1.5"><input value={row.mitigation} onChange={(e) => upd({ mitigation: e.target.value })} className="w-full min-w-[140px] px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'doe' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <label>Design<select value={doeType} onChange={(e) => setDoeType(e.target.value as any)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"><option value="full-factorial">Full Factorial</option><option value="fractional-factorial">Fractional Factorial</option><option value="ccd">Central Composite (CCD)</option><option value="box-behnken">Box–Behnken</option><option value="screening">Screening</option></select></label>
              <label>Factor X₁<input value={factor1Name} onChange={(e) => setFactor1Name(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
              <label>Factor X₂<input value={factor2Name} onChange={(e) => setFactor2Name(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
              <label>Response Y<input value={respName} onChange={(e) => setRespName(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
            </div>
            <p className="text-[11px] text-slate-500">Enter actual experimental responses (blank runs are excluded — never fabricated).</p>
            <table className="w-full text-left font-mono text-[11px] border border-slate-200 dark:border-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-950"><tr><th className="p-2">Run</th><th className="p-2">X₁</th><th className="p-2">X₂</th><th className="p-2">{respName}</th></tr></thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {doeRuns.map((r, i) => (
                  <tr key={r.id}>
                    <td className="p-2">{r.runLabel}</td>
                    <td className="p-2">{r.x1}</td>
                    <td className="p-2">{r.x2}</td>
                    <td className="p-1.5"><input type="number" step="any" placeholder="—" value={r.response ?? ''} onChange={(e) => setDoeRuns((p) => p.map((x, j) => (j === i ? { ...x, response: e.target.value === '' ? null : Number(e.target.value) } : x)))} className="w-24 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono">
              <div className="font-bold text-teal-700 dark:text-teal-400">{doeFit.equation}</div>
              {doeFit.rSquared !== null && <div className="text-[11px] mt-1">R² = {formatFixed(doeFit.rSquared, 4)} (n = {doeFit.n} runs)</div>}
            </div>
          </div>
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col items-center justify-center">
            <div className="font-bold text-slate-900 dark:text-white mb-2">2D Response Surface Heatmap</div>
            {doeFit.valid ? (
              <svg ref={svgRef} viewBox="0 0 260 260" className="w-full max-w-[260px] text-slate-700 dark:text-slate-300" />
            ) : (
              <p className="text-slate-500 text-center py-10">Enter ≥ 4 experimental responses to generate the OLS contour heatmap.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'excipients' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-950 text-[10px] uppercase font-mono text-slate-500">
              <tr><th className="p-3">Excipient</th><th className="p-3">Function / Role</th><th className="p-3">Typical Range</th><th className="p-3">Dosage Forms</th><th className="p-3">Compatibility Notes</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {EXCIPIENT_REFERENCE_DB.map((ex) => (
                <tr key={ex.name}>
                  <td className="p-3 font-bold text-slate-900 dark:text-white">{ex.name}</td>
                  <td className="p-3">{ex.role}</td>
                  <td className="p-3 font-mono">{ex.range}</td>
                  <td className="p-3">{ex.forms}</td>
                  <td className="p-3 text-slate-600 dark:text-slate-400">{ex.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'saved' && (
        <div className="space-y-2">
          {projects.length === 0 ? (
            <div className="p-6 text-center text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">No formulation projects saved yet.</div>
          ) : (
            projects.map((p) => (
              <div key={p.id} className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-[11px] text-teal-700 dark:text-teal-400">{p.code} · v{p.version}</div>
                  <div className="font-bold text-slate-900 dark:text-white">{p.title} ({p.dosageForm})</div>
                  <div className="text-[11px] text-slate-500">{p.ingredients.length} ingredients · {p.targetBatchUnits} units</div>
                </div>
                <button type="button" onClick={() => exportSuiteJson(p, `${p.code}.json`)} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 font-semibold">JSON</button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// PHASE 7 — Preformulation & Drug Characterization Lab
// ============================================================================
export const PreformulationLabWorkspace: React.FC<{
  studies: PreformulationStudyRecord[];
  isAuthenticated: boolean;
  onRefresh: () => Promise<void>;
}> = ({ studies, isAuthenticated, onRefresh }) => {
  const [drugName, setDrugName] = useState('');
  const [massG, setMassG] = useState('50');
  const [vBulk, setVBulk] = useState('100');
  const [vTap, setVTap] = useState('80');
  const [pileH, setPileH] = useState('3');
  const [pileR, setPileR] = useState('5');
  const [pKa, setPKa] = useState('4.5');
  const [pH, setPH] = useState('6.8');
  const [ionType, setIonType] = useState<'weak-acid' | 'weak-base'>('weak-acid');
  const [cOct, setCOct] = useState('100');
  const [cAq, setCAq] = useState('10');
  const [d10, setD10] = useState('10');
  const [d50, setD50] = useState('50');
  const [d90, setD90] = useState('110');
  const [crystArea, setCrystArea] = useState('72');
  const [totArea, setTotArea] = useState('100');
  const [msg, setMsg] = useState('');

  const flow = useMemo(() => {
    try { return calculatePowderFlow({ massG: Number(massG), bulkVolumeMl: Number(vBulk), tappedVolumeMl: Number(vTap), pileHeightCm: Number(pileH), pileRadiusCm: Number(pileR) }); } catch { return null; }
  }, [massG, vBulk, vTap, pileH, pileR]);

  const hh = useMemo(() => calculateHendersonHasselbalch({ pKa: Number(pKa), pH: Number(pH), type: ionType }), [pKa, pH, ionType]);
  const part = useMemo(() => { try { return calculatePartitionCoefficient(Number(cOct), Number(cAq)); } catch { return null; } }, [cOct, cAq]);
  const psd = useMemo(() => { try { return calculatePsdSpan(Number(d10), Number(d50), Number(d90)); } catch { return null; } }, [d10, d50, d90]);
  const cryst = useMemo(() => { try { return calculateCrystallinityPct(Number(crystArea), Number(totArea)); } catch { return null; } }, [crystArea, totArea]);

  const handleSave = async () => {
    if (!drugName.trim()) return setMsg('Enter a drug name to save study.');
    try {
      await PharmaSuiteService.create('preformulationStudies', {
        drugName: drugName.trim(),
        lotNumber: '',
        solubilityMgMl: null,
        solubilityMedium: '',
        solubilityTempC: 37,
        pKa: Number(pKa),
        ionType,
        logP: part?.logP ?? null,
        meltingPointC: null,
        hygroscopicityClass: 'Not tested',
        bulkDensityGml: flow?.bulkDensityGml ?? null,
        tappedDensityGml: flow?.tappedDensityGml ?? null,
        hausnerRatio: flow?.hausnerRatio ?? null,
        carrIndexPct: flow?.carrIndexPct ?? null,
        angleOfReposeDeg: flow?.angleOfReposeDeg ?? null,
        d10Um: Number(d10),
        d50Um: Number(d50),
        d90Um: Number(d90),
        crystallinityPct: cryst ?? null,
        polymorphNotes: '',
        compatibilitySummary: '',
        instrumentObservations: {},
        provenance: 'lab-entered',
      });
      setMsg('Preformulation study saved.');
      await onRefresh();
    } catch (e: any) {
      setMsg(e.message || 'Save failed.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="font-bold text-sm text-slate-900 dark:text-white">Powder Flow Properties (Hausner, Carr&apos;s Index, Angle of Repose)</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <label>Mass (g)<input type="number" step="any" value={massG} onChange={(e) => setMassG(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>V_bulk (mL)<input type="number" step="any" value={vBulk} onChange={(e) => setVBulk(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>V_tapped (mL)<input type="number" step="any" value={vTap} onChange={(e) => setVTap(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Pile Height (cm)<input type="number" step="any" value={pileH} onChange={(e) => setPileH(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Pile Radius (cm)<input type="number" step="any" value={pileR} onChange={(e) => setPileR(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          </div>
          {flow && (
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono space-y-1">
              <div className="text-sm font-bold text-teal-700 dark:text-teal-400">HR: {formatFixed(flow.hausnerRatio, 3)} · Carr&apos;s: {formatFixed(flow.carrIndexPct, 2)}% ({flow.flowClass})</div>
              {flow.angleOfReposeDeg !== null && <div>Angle of Repose (θ): {formatFixed(flow.angleOfReposeDeg, 2)}°</div>}
              {flow.formulaSteps.map((s) => <div key={s} className="text-[11px] text-slate-500">{s}</div>)}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="font-bold text-sm text-slate-900 dark:text-white">Ionization (pKa), Partition Coefficient (Log P), PSD &amp; Crystallinity</div>
          <div className="grid grid-cols-3 gap-2">
            <label>pKa<input type="number" step="0.1" value={pKa} onChange={(e) => setPKa(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>pH<input type="number" step="0.1" value={pH} onChange={(e) => setPH(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Type<select value={ionType} onChange={(e) => setIonType(e.target.value as any)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"><option value="weak-acid">Weak Acid</option><option value="weak-base">Weak Base</option></select></label>
            <label>C_octanol<input type="number" step="any" value={cOct} onChange={(e) => setCOct(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>C_aqueous<input type="number" step="any" value={cAq} onChange={(e) => setCAq(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <div className="p-2 rounded bg-slate-50 dark:bg-slate-950 font-mono text-[11px] flex flex-col justify-center"><div>Log P: <strong>{part ? formatFixed(part.logP, 3) : '—'}</strong></div><div>Ionized: <strong>{formatFixed(hh.percentIonized, 1)}%</strong></div></div>
            <label>D10 (µm)<input type="number" step="any" value={d10} onChange={(e) => setD10(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>D50 (µm)<input type="number" step="any" value={d50} onChange={(e) => setD50(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>D90 (µm)<input type="number" step="any" value={d90} onChange={(e) => setD90(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Cryst Area<input type="number" step="any" value={crystArea} onChange={(e) => setCrystArea(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Total Area<input type="number" step="any" value={totArea} onChange={(e) => setTotArea(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <div className="p-2 rounded bg-slate-50 dark:bg-slate-950 font-mono text-[11px] flex flex-col justify-center"><div>Span: <strong>{psd ? formatFixed(psd.span, 2) : '—'}</strong></div><div>Cryst: <strong>{cryst !== null ? `${formatFixed(cryst, 1)}%` : '—'}</strong></div></div>
          </div>
          <div className="flex gap-2 pt-1">
            <input value={drugName} onChange={(e) => setDrugName(e.target.value)} placeholder="Drug / API name to save study" className="flex-1 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" />
            <button type="button" disabled={!isAuthenticated} onClick={handleSave} className="px-3.5 py-1.5 rounded-lg bg-teal-600 text-white font-semibold disabled:opacity-50">Save Study</button>
          </div>
          {msg && <p className="text-emerald-700 dark:text-emerald-400">{msg}</p>}
        </div>
      </div>

      {/* 10 Solid-State & Characterization Instruments */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2"><FlaskConical className="w-4 h-4 text-cyan-600" /> Characterization Instrumentation Library (10 Instruments)</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {PREFORMULATION_INSTRUMENTS.map((inst) => (
            <div key={inst.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="font-bold text-slate-900 dark:text-white flex items-center justify-between gap-1">
                <span>{inst.name}</span>
                {inst.has3D && <span className="inline-flex items-center gap-0.5 text-[9px] font-mono text-cyan-600"><Box className="w-3 h-3" />3D</span>}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">{inst.principle}</p>
              <p className="text-[10px] text-teal-700 dark:text-teal-400 font-medium">{inst.apps}</p>
            </div>
          ))}
        </div>
      </div>

      {studies.length > 0 && (
        <div className="text-[11px] font-mono text-slate-500">Saved Preformulation Records: {studies.map((s) => `${s.code} (${s.drugName})`).join(' · ')}</div>
      )}
    </div>
  );
};

// ============================================================================
// PHASE 8 — Pharmaceutical Stability Testing Center
// ============================================================================
export const StabilityCenterWorkspace: React.FC<{
  studies: StabilityStudyRecord[];
  isAuthenticated: boolean;
  onRefresh: () => Promise<void>;
}> = ({ studies, isAuthenticated, onRefresh }) => {
  const [productName, setProductName] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [condId, setCondId] = useState(ICH_STABILITY_CONDITIONS[0].id);
  const [specLow, setSpecLow] = useState('90');
  const [rawData, setRawData] = useState('0, 100.0\n3, 99.1\n6, 98.2\n12, 96.4');
  const [msg, setMsg] = useState('');
  const svgRef = useRef<SVGSVGElement | null>(null);

  const cond = ICH_STABILITY_CONDITIONS.find((c) => c.id === condId) || ICH_STABILITY_CONDITIONS[0];

  const points = useMemo(
    () =>
      rawData
        .split('\n')
        .map((l) => l.split(',').map((x) => Number(x.trim())))
        .filter((pair) => pair.length >= 2 && Number.isFinite(pair[0]) && Number.isFinite(pair[1]))
        .map(([month, assayPct]) => ({ month, assayPct })),
    [rawData]
  );

  const kinetics = useMemo(
    () => analyzeStabilityKinetics({ points, specLowerPct: Number(specLow) || 90 }),
    [points, specLow]
  );

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || points.length < 2) return;
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    const w = 640, h = 230, m = { top: 18, right: 20, bottom: 38, left: 48 };
    const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);
    const x = d3.scaleLinear().domain([0, Math.max(12, d3.max(points, (p) => p.month) || 12)]).range([0, w - m.left - m.right]);
    const y = d3.scaleLinear().domain([Math.min(Number(specLow) - 2, d3.min(points, (p) => p.assayPct) || 88), 104]).range([h - m.top - m.bottom, 0]);
    g.append('line').attr('x1', 0).attr('x2', w - m.left - m.right).attr('y1', y(Number(specLow))).attr('y2', y(Number(specLow))).attr('stroke', '#e11d48').attr('stroke-dasharray', '4 3');
    g.append('g').attr('transform', `translate(0,${h - m.top - m.bottom})`).call(d3.axisBottom(x).ticks(6)).selectAll('text').attr('fill', 'currentColor').style('font-family', 'monospace');
    g.append('g').call(d3.axisLeft(y).ticks(5)).selectAll('text').attr('fill', 'currentColor').style('font-family', 'monospace');
    const line = d3.line<typeof points[number]>().x((d) => x(d.month)).y((d) => y(d.assayPct));
    g.append('path').datum(points).attr('fill', 'none').attr('stroke', '#0284c7').attr('stroke-width', 2.4).attr('d', line);
    g.selectAll('circle').data(points).enter().append('circle').attr('cx', (d) => x(d.month)).attr('cy', (d) => y(d.assayPct)).attr('r', 4).attr('fill', '#0284c7');
  }, [points, specLow]);

  const handleSave = async () => {
    if (!productName.trim()) return setMsg('Enter a product name.');
    try {
      await PharmaSuiteService.create('stabilityStudies', {
        productName: productName.trim(),
        dosageForm: 'Immediate-release tablets',
        batchNumber: batchNumber.trim(),
        packaging: 'Blister / HDPE (specify)',
        studyType: cond.id.includes('accel') ? 'Accelerated' : cond.id.includes('inter') ? 'Intermediate' : cond.id.includes('photo') ? 'Photostability' : 'Long-Term',
        climaticZone: cond.label,
        storageCondition: cond.guideline,
        temperatureC: cond.temp,
        relativeHumidityPct: cond.rh,
        guidelineRef: cond.guideline,
        specLowerAssayPct: Number(specLow) || 90,
        specUpperAssayPct: 110,
        startDate: new Date().toISOString().slice(0, 10),
        plannedEndDate: '',
        timePoints: points.map((p) => ({ month: p.month, assayPct: p.assayPct, impurityPct: null, dissolutionPct: null, waterPct: null, appearance: '', notes: '' })),
        provenance: 'lab-entered',
        approvalStatus: 'Draft',
      });
      setMsg('Stability study saved.');
      await onRefresh();
    } catch (e: any) {
      setMsg(e.message || 'Save failed.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span><strong>ICH Q1E Safeguard:</strong> {kinetics.disclaimer}</span>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <label className="block">Product Name<input value={productName} onChange={(e) => setProductName(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
          <div className="grid grid-cols-2 gap-2">
            <label>Batch #<input value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Lower Spec (%)<input type="number" step="0.1" value={specLow} onChange={(e) => setSpecLow(e.target.value)} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          </div>
          <label className="block">ICH Storage Condition<select value={condId} onChange={(e) => setCondId(e.target.value)} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">{ICH_STABILITY_CONDITIONS.map((c) => <option key={c.id} value={c.id}>{c.label} — {c.guideline}</option>)}</select></label>
          <label className="block">Data Points (<span className="font-mono">month, assay%</span> per line)<textarea rows={5} value={rawData} onChange={(e) => setRawData(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          <button type="button" disabled={!isAuthenticated} onClick={handleSave} className="px-4 py-2 rounded-lg bg-teal-600 text-white font-semibold disabled:opacity-50">Save Stability Study</button>
          {msg && <p className="text-emerald-700 dark:text-emerald-400">{msg}</p>}
        </div>
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="font-bold text-sm text-slate-900 dark:text-white">Degradation Trend &amp; Kinetics</div>
          <svg ref={svgRef} viewBox="0 0 640 230" className="w-full h-auto text-slate-700 dark:text-slate-300" />
          {kinetics.valid && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-[11px]">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="font-bold">Zero-Order</div>
                <div>k₀ = {kinetics.zeroOrder?.rateK !== null ? formatFixed(kinetics.zeroOrder!.rateK!, 4) : '—'} %/mo</div>
                <div>R² = {kinetics.zeroOrder?.r2 !== null ? formatFixed(kinetics.zeroOrder!.r2!, 4) : '—'}</div>
                <div>Tentative to {specLow}%: <strong>{kinetics.zeroOrder?.tentativeMonthsToSpec ? `${formatFixed(kinetics.zeroOrder.tentativeMonthsToSpec, 1)} mo` : '—'}</strong></div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="font-bold">First-Order</div>
                <div>k₁ = {kinetics.firstOrder?.rateK !== null ? formatFixed(kinetics.firstOrder!.rateK!, 5) : '—'} /mo</div>
                <div>R² = {kinetics.firstOrder?.r2 !== null ? formatFixed(kinetics.firstOrder!.r2!, 4) : '—'}</div>
                <div>Tentative to {specLow}%: <strong>{kinetics.firstOrder?.tentativeMonthsToSpec ? `${formatFixed(kinetics.firstOrder.tentativeMonthsToSpec, 1)} mo` : '—'}</strong></div>
              </div>
            </div>
          )}
          {studies.length > 0 && <div className="text-[11px] font-mono text-slate-500">Saved Studies: {studies.map((s) => `${s.code} (${s.productName})`).join(' · ')}</div>}
        </div>
      </div>
    </div>
  );
};
