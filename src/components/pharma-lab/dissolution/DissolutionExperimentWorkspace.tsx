import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  calculateConcentrationFromAbsorbance,
  calculateCumulativeDrugRelease,
  calculateSimilarityF2,
  calculateSinglePointDrugRelease,
  calculateSinkCondition,
  DEFAULT_F2_RULES,
} from '../../../lib/dissolutionEngine';
import { formatFixed } from '../../../lib/pharmaCalcEngine';
import { parseChromatogramFile } from '../../../lib/chromatogramImport';
import { USP_APPARATUS_LIBRARY } from '../../../data/dissolutionSeedData';
import type {
  ConcUnit,
  DissolutionAcceptanceCriterion,
  DissolutionEvaluationRecord,
  DissolutionExperimentRecord,
  DissolutionMethodRecord,
  DissolutionReviewStatus,
  DissolutionSamplingPoint,
  DissolutionVesselMeasurement,
  DosageFormType,
  MassUnit,
  SamplingProtocolType,
  SimilarityF2Result,
  USPApparatusId,
  VolumeUnit,
} from '../../../types/dissolution';
import { DissolutionService, type DissolutionPermissions } from '../../../services/dissolutionService';

const DOSAGE_FORMS: DosageFormType[] = [
  'Immediate-release tablets',
  'Immediate-release capsules',
  'Extended-release tablets',
  'Delayed-release tablets',
  'Enteric-coated tablets',
  'Modified-release capsules',
  'Orally disintegrating tablets',
  'Suspensions',
  'Other',
];

const SERIES_COLORS = ['#0d9488', '#0284c7', '#d97706', '#7c3aed', '#e11d48', '#16a34a'];

function triggerSvgDownload(svgEl: SVGSVGElement | null, filename: string) {
  if (!svgEl) return;
  const serialized = new XMLSerializer().serializeToString(svgEl);
  const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function triggerPngDownload(svgEl: SVGSVGElement | null, filename: string) {
  if (!svgEl) return;
  const rect = svgEl.getBoundingClientRect();
  const width = Math.max(640, Math.round(rect.width || 720));
  const height = Math.max(320, Math.round(rect.height || 360));
  const serialized = new XMLSerializer().serializeToString(svgEl);
  const img = new Image();
  const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width * 2;
    canvas.height = height * 2;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (!blob) return;
        const pUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = pUrl;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(pUrl);
      }, 'image/png');
    }
    URL.revokeObjectURL(url);
  };
  img.src = url;
}

// ---------------------------------------------------------------------------
// 1. New Experiment Wizard
// ---------------------------------------------------------------------------
export const NewExperimentPanel: React.FC<{
  methods: DissolutionMethodRecord[];
  isAuthenticated: boolean;
  onCreated: (exp: DissolutionExperimentRecord) => void;
}> = ({ methods, isAuthenticated, onCreated }) => {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({
    experimentName: '',
    productName: '',
    productCode: '',
    dosageForm: 'Immediate-release tablets' as DosageFormType,
    strengthLabel: '',
    labelClaimMg: '100',
    batchNumber: '',
    analyst: '',
    purpose: 'Batch Dissolution Study',
    referenceMethod: '',
    methodDocId: '',
    apparatusType: 'USP-2' as USPApparatusId,
    numberOfUnits: '6',
    speedOrFlow: '50',
    speedOrFlowUnit: 'rpm' as 'rpm' | 'mL/min' | 'dpm',
    temperatureC: '37',
    samplingProtocol: 'constant-volume-full-replacement' as SamplingProtocolType,
    mediumName: 'Phosphate buffer pH 6.8',
    mediumPH: '6.8',
    mediumVolumeMl: '900',
    mediumComposition: '',
    analyticalSource: 'UV-Visible' as DissolutionExperimentRecord['analyticalSource'],
    calibrationRef: '',
    isSimulation: false,
  });

  const handleMethodSelect = (id: string) => {
    const m = methods.find((x) => x.id === id);
    if (!m) {
      setForm((f) => ({ ...f, methodDocId: '' }));
      return;
    }
    setForm((f) => ({
      ...f,
      methodDocId: m.id,
      dosageForm: m.dosageForm,
      apparatusType: m.apparatusId,
      speedOrFlow: m.rpmOrFlowValue ? String(m.rpmOrFlowValue) : '',
      speedOrFlowUnit: m.rpmOrFlowUnit,
      temperatureC: m.temperatureC ? String(m.temperatureC) : '37',
      mediumName: m.mediumSummary,
      mediumVolumeMl: String(m.mediumVolumeMl),
      samplingProtocol: m.samplingProtocol,
      analyticalSource: m.analyticalMethod,
      referenceMethod: `${m.methodCode} v${m.version}`,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setErr('Sign in to save dissolution experiments.');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const nUnits = Math.max(1, Math.min(24, Number(form.numberOfUnits) || 6));
      const lc = Number(form.labelClaimMg);
      if (!Number.isFinite(lc) || lc <= 0) throw new Error('Label claim (mg) must be positive.');
      const volMl = Number(form.mediumVolumeMl) || 900;

      const defaultTimes = [5, 10, 15, 30, 45, 60];
      const schedule: DissolutionSamplingPoint[] = defaultTimes.map((t, idx) => ({
        id: `sp_${idx + 1}`,
        order: idx + 1,
        plannedTimeMin: t,
        actualTimeMin: null,
        sampleVolumeMl: 10,
        replacementVolumeMl: form.samplingProtocol === 'no-replacement' ? 0 : 10,
        replacementMedium: form.mediumName,
        stageNumber: 1,
        status: 'Planned',
        deviationNote: '',
        notes: '',
      }));

      const res = await DissolutionService.createExperiment({
        experiment: {
          experimentName: form.experimentName.trim(),
          productName: form.productName.trim(),
          productCode: form.productCode.trim(),
          dosageForm: form.dosageForm,
          strengthLabel: form.strengthLabel.trim() || `${lc} mg`,
          labelClaimMg: lc,
          batchNumber: form.batchNumber.trim(),
          analyst: form.analyst.trim(),
          purpose: form.purpose.trim(),
          referenceMethod: form.referenceMethod.trim(),
          methodDocId: form.methodDocId || undefined,
          experimentDate: new Date().toISOString().slice(0, 10),
          apparatus: {
            type: form.apparatusType,
            manufacturer: '',
            model: '',
            instrumentId: '',
            numberOfUnits: nUnits,
            speedOrFlow: form.speedOrFlow ? Number(form.speedOrFlow) : null,
            speedOrFlowUnit: form.speedOrFlowUnit,
            temperatureC: form.temperatureC ? Number(form.temperatureC) : null,
            samplingPosition: 'Midway between surface and top of paddle/basket',
            sinkConditionStatus: 'Not Verified',
          },
          media: [
            {
              id: 'med_1',
              name: form.mediumName.trim(),
              category: 'Phosphate Buffer',
              composition: form.mediumComposition.trim(),
              pH: form.mediumPH ? Number(form.mediumPH) : null,
              volumeMl: volMl,
              temperatureC: form.temperatureC ? Number(form.temperatureC) : null,
              preparationMethod: '',
              mediumBatch: '',
              preparationDate: new Date().toISOString().slice(0, 10),
              referenceSource: form.referenceMethod.trim(),
              stageNumber: 1,
              stageStartMin: 0,
              stageEndMin: null,
            },
          ],
          samplingProtocol: form.samplingProtocol,
          samplingSchedule: schedule,
          measurements: [],
          analyticalSource: form.analyticalSource,
          calibrationRef: form.calibrationRef.trim(),
          isSimulation: form.isSimulation,
        },
      });
      onCreated(res.experiment);
    } catch (e2: any) {
      setErr(e2.message || 'Failed to create experiment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs"
    >
      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Create Dissolution Experiment</h3>
        <p className="text-xs text-slate-500">
          No simulated laboratory values are inserted automatically. Enter real readings or import raw files after creating the experiment.
        </p>
      </div>
      {err && <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200">{err}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <label className="sm:col-span-3">
          Link Method Template (optional)
          <select
            value={form.methodDocId}
            onChange={(e) => handleMethodSelect(e.target.value)}
            className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="">— Standalone custom configuration —</option>
            {methods.map((m) => (
              <option key={m.id} value={m.id}>
                {m.methodCode} · {m.name} ({m.apparatusId}){m.isEducationalExample ? ' [Educational Template]' : ''}
              </option>
            ))}
          </select>
        </label>
        <label>
          Experiment Name *
          <input required value={form.experimentName} onChange={(e) => setForm({ ...form, experimentName: e.target.value })} placeholder="IR Tablet Dissolution Run #1" className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
        </label>
        <label>
          Product Name *
          <input required value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value })} placeholder="Product name" className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
        </label>
        <label>
          Batch Number
          <input value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} placeholder="LOT-2025-01" className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
        </label>
        <label>
          Dosage Form
          <select value={form.dosageForm} onChange={(e) => setForm({ ...form, dosageForm: e.target.value as DosageFormType })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            {DOSAGE_FORMS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        <label>
          Label Claim (mg) *
          <input required type="number" step="any" min="0.001" value={form.labelClaimMg} onChange={(e) => setForm({ ...form, labelClaimMg: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
        </label>
        <label>
          Number of Units / Vessels
          <input type="number" min={1} max={24} value={form.numberOfUnits} onChange={(e) => setForm({ ...form, numberOfUnits: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
        </label>
        <label>
          Apparatus
          <select value={form.apparatusType} onChange={(e) => setForm({ ...form, apparatusType: e.target.value as USPApparatusId })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            {USP_APPARATUS_LIBRARY.map((a) => <option key={a.id} value={a.id}>{a.id} · {a.shortTitle}</option>)}
          </select>
        </label>
        <label>
          Speed / Flow
          <div className="mt-1 flex gap-1.5">
            <input type="number" step="any" value={form.speedOrFlow} onChange={(e) => setForm({ ...form, speedOrFlow: e.target.value })} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
            <select value={form.speedOrFlowUnit} onChange={(e) => setForm({ ...form, speedOrFlowUnit: e.target.value as any })} className="px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
              <option value="rpm">rpm</option>
              <option value="mL/min">mL/min</option>
              <option value="dpm">dpm</option>
            </select>
          </div>
        </label>
        <label>
          Temperature (°C)
          <input type="number" step="0.1" value={form.temperatureC} onChange={(e) => setForm({ ...form, temperatureC: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
        </label>
        <label>
          Dissolution Medium
          <input value={form.mediumName} onChange={(e) => setForm({ ...form, mediumName: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
        </label>
        <label>
          Medium Volume (mL)
          <input type="number" step="any" min="1" value={form.mediumVolumeMl} onChange={(e) => setForm({ ...form, mediumVolumeMl: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
        </label>
        <label>
          Medium pH
          <input type="number" step="0.01" value={form.mediumPH} onChange={(e) => setForm({ ...form, mediumPH: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
        </label>
        <label className="sm:col-span-2">
          Sampling Correction Protocol
          <select value={form.samplingProtocol} onChange={(e) => setForm({ ...form, samplingProtocol: e.target.value as SamplingProtocolType })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="constant-volume-full-replacement">Constant volume — full replacement (M_n = C_n·V + Vs·ΣC_i)</option>
            <option value="partial-replacement">Partial replacement (generalized mass balance)</option>
            <option value="no-replacement">No replacement (shrinking volume mass balance)</option>
            <option value="variable-volume-general">Variable volume (generalized mass balance)</option>
          </select>
        </label>
        <label>
          Analyst Name
          <input value={form.analyst} onChange={(e) => setForm({ ...form, analyst: e.target.value })} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
        </label>
      </div>

      <label className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200">
        <input type="checkbox" checked={form.isSimulation} onChange={(e) => setForm({ ...form, isSimulation: e.target.checked })} />
        Mark as Educational Simulation / Practice Dataset (kept separate from real QC records)
      </label>

      <div className="flex justify-end">
        <button type="submit" disabled={busy || !isAuthenticated} className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-semibold flex items-center gap-1.5">
          <Plus className="w-4 h-4" /> {busy ? 'Creating…' : 'Create Experiment'}
        </button>
      </div>
    </form>
  );
};

// ---------------------------------------------------------------------------
// 2. Sampling Schedule & Vessel Readings Workspace
// ---------------------------------------------------------------------------
export const SamplingWorkspacePanel: React.FC<{
  experiment: DissolutionExperimentRecord | null;
  onUpdated: (exp: DissolutionExperimentRecord) => void;
}> = ({ experiment, onUpdated }) => {
  const [schedule, setSchedule] = useState<DissolutionSamplingPoint[]>([]);
  const [measurements, setMeasurements] = useState<DissolutionVesselMeasurement[]>([]);
  const [concUnit, setConcUnit] = useState<ConcUnit>('mg/L');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setSchedule(experiment?.samplingSchedule || []);
    setMeasurements(experiment?.measurements || []);
    setMsg('');
  }, [experiment?.id, experiment?.updatedAt]);

  if (!experiment) {
    return (
      <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-500">
        Select or create a dissolution experiment first to manage sampling points and vessel readings.
      </div>
    );
  }

  const vesselCount = experiment.apparatus.numberOfUnits || 6;
  const defaultVolMl = experiment.media[0]?.volumeMl || 900;

  const getCell = (v: number, t: number) =>
    measurements.find((m) => m.vesselNumber === v && m.timeMin === t);

  const setCellValue = (v: number, sp: DissolutionSamplingPoint, raw: string) => {
    const num = raw.trim() === '' ? null : Number(raw);
    const val = num !== null && Number.isFinite(num) ? num : null;
    setMeasurements((prev) => {
      const idx = prev.findIndex((m) => m.vesselNumber === v && m.timeMin === sp.plannedTimeMin);
      const nextItem: DissolutionVesselMeasurement = {
        id: idx >= 0 ? prev[idx].id : `m_${v}_${sp.plannedTimeMin}`,
        vesselNumber: v,
        unitNumber: v,
        sampleId: `V${v}-T${sp.plannedTimeMin}`,
        timeMin: sp.plannedTimeMin,
        actualTimeMin: sp.actualTimeMin,
        stageNumber: sp.stageNumber,
        concentration: val,
        concentrationUnit: concUnit,
        dilutionFactor: idx >= 0 ? prev[idx].dilutionFactor : 1,
        sampleVolumeMl: sp.sampleVolumeMl,
        replacementVolumeMl: sp.replacementVolumeMl,
        mediumVolumeMl: defaultVolMl,
        calibrationRef: experiment.calibrationRef || '',
        analyticalMethodRef: experiment.referenceMethod || '',
        isMissing: val === null,
      };
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = nextItem;
        return copy;
      }
      return [...prev, nextItem];
    });
  };

  const addPoint = () => {
    const last = schedule[schedule.length - 1]?.plannedTimeMin ?? 0;
    setSchedule((prev) => [
      ...prev,
      {
        id: `sp_${Date.now()}`,
        order: prev.length + 1,
        plannedTimeMin: last + 15,
        actualTimeMin: null,
        sampleVolumeMl: 10,
        replacementVolumeMl: experiment.samplingProtocol === 'no-replacement' ? 0 : 10,
        replacementMedium: experiment.media[0]?.name || '',
        stageNumber: 1,
        status: 'Planned',
        deviationNote: '',
        notes: '',
      },
    ]);
  };

  const saveAll = async () => {
    setBusy(true);
    setMsg('');
    try {
      const res = await DissolutionService.updateExperiment(experiment.id, {
        patch: { samplingSchedule: schedule, measurements },
      });
      onUpdated(res.experiment);
      setMsg('Schedule, deviations, and vessel readings saved & recalculated.');
    } catch (err: any) {
      setMsg(err.message || 'Save failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Sampling Workspace — {experiment.code} ({experiment.experimentName})
          </h3>
          <p className="text-[11px] text-slate-500">
            Blank cells remain missing (never imputed). Log actual vs planned collection times and deviations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={addPoint} className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 font-semibold flex items-center gap-1">
            <Plus className="w-3.5 h-3.5" /> Add Time Point
          </button>
          <button type="button" disabled={busy} onClick={saveAll} className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold flex items-center gap-1.5">
            <Save className="w-3.5 h-3.5" /> {busy ? 'Saving…' : 'Save & Recalculate'}
          </button>
        </div>
      </div>

      {msg && <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200">{msg}</div>}

      {/* Sampling Schedule & Deviation Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 dark:bg-slate-950 text-[10px] uppercase font-mono text-slate-500">
            <tr>
              <th className="p-2.5">Planned (min)</th>
              <th className="p-2.5">Actual (min)</th>
              <th className="p-2.5">Sample Vol (mL)</th>
              <th className="p-2.5">Replace Vol (mL)</th>
              <th className="p-2.5">Status</th>
              <th className="p-2.5">Deviation Note</th>
              <th className="p-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {schedule.map((sp, i) => (
              <tr key={sp.id}>
                <td className="p-2"><input type="number" step="any" value={sp.plannedTimeMin} onChange={(e) => setSchedule((prev) => prev.map((x, j) => (j === i ? { ...x, plannedTimeMin: Number(e.target.value) } : x)))} className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></td>
                <td className="p-2"><input type="number" step="any" value={sp.actualTimeMin ?? ''} placeholder="—" onChange={(e) => setSchedule((prev) => prev.map((x, j) => (j === i ? { ...x, actualTimeMin: e.target.value === '' ? null : Number(e.target.value) } : x)))} className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></td>
                <td className="p-2"><input type="number" step="any" value={sp.sampleVolumeMl} onChange={(e) => setSchedule((prev) => prev.map((x, j) => (j === i ? { ...x, sampleVolumeMl: Number(e.target.value) } : x)))} className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></td>
                <td className="p-2"><input type="number" step="any" value={sp.replacementVolumeMl} onChange={(e) => setSchedule((prev) => prev.map((x, j) => (j === i ? { ...x, replacementVolumeMl: Number(e.target.value) } : x)))} className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></td>
                <td className="p-2">
                  <select value={sp.status} onChange={(e) => setSchedule((prev) => prev.map((x, j) => (j === i ? { ...x, status: e.target.value as any } : x)))} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                    <option value="Planned">Planned</option>
                    <option value="Collected">Collected</option>
                    <option value="Delayed">Delayed</option>
                    <option value="Missed">Missed</option>
                  </select>
                </td>
                <td className="p-2"><input value={sp.deviationNote} onChange={(e) => setSchedule((prev) => prev.map((x, j) => (j === i ? { ...x, deviationNote: e.target.value } : x)))} placeholder="Optional note" className="w-full min-w-[140px] px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></td>
                <td className="p-2"><button type="button" onClick={() => setSchedule((prev) => prev.filter((_, j) => j !== i))} className="text-rose-500 p-1"><Trash2 className="w-3.5 h-3.5" /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Concentration Entry Grid */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-bold text-slate-900 dark:text-white">Measured Vessel Concentrations</div>
          <label className="flex items-center gap-2">
            Unit:
            <select value={concUnit} onChange={(e) => setConcUnit(e.target.value as ConcUnit)} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono">
              <option value="mg/L">mg/L (mcg/mL)</option>
              <option value="mg/mL">mg/mL</option>
              <option value="g/L">g/L</option>
            </select>
          </label>
        </div>
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 dark:bg-slate-950 text-[10px] uppercase font-mono text-slate-500">
            <tr>
              <th className="p-2">Time (min)</th>
              {Array.from({ length: vesselCount }, (_, idx) => (
                <th key={idx + 1} className="p-2">Vessel {idx + 1}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {schedule.map((sp) => (
              <tr key={sp.id}>
                <td className="p-2 font-mono font-semibold">{sp.plannedTimeMin} min</td>
                {Array.from({ length: vesselCount }, (_, idx) => {
                  const v = idx + 1;
                  const cell = getCell(v, sp.plannedTimeMin);
                  return (
                    <td key={v} className="p-1.5">
                      <input
                        type="number"
                        step="any"
                        placeholder="—"
                        value={cell?.concentration ?? ''}
                        onChange={(e) => setCellValue(v, sp, e.target.value)}
                        className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono tabular-nums"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. CSV / XLSX / TXT / JSON Import Panel (Reuses parseChromatogramFile)
// ---------------------------------------------------------------------------
export const DataImportPanel: React.FC<{
  experiment: DissolutionExperimentRecord | null;
  onUpdated: (exp: DissolutionExperimentRecord) => void;
}> = ({ experiment, onUpdated }) => {
  const [filename, setFilename] = useState('');
  const [rawText, setRawText] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [mapCols, setMapCols] = useState({ vessel: '', time: '', conc: '', sampleVol: '', replaceVol: '', mediumVol: '', df: '' });
  const [concUnit, setConcUnit] = useState<ConcUnit>('mg/L');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  if (!experiment) {
    return (
      <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-500">
        Select an experiment first before importing raw CSV / XLSX / TXT / JSON dissolution measurements.
      </div>
    );
  }

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg('');
    try {
      const isBinary = file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls');
      const buf = isBinary ? await file.arrayBuffer() : await file.text();
      const preview = await parseChromatogramFile(file.name, buf, file.size);
      setFilename(file.name);
      setRawText(typeof buf === 'string' ? buf : `[binary:${file.name}:${file.size}]`);
      setHeaders(preview.headers);
      setRows(preview.rows);
      const find = (kws: string[]) => preview.headers.find((h) => kws.some((k) => h.toLowerCase().includes(k))) || '';
      setMapCols({
        vessel: find(['vessel', 'unit']),
        time: find(['time', 'min']),
        conc: find(['conc', 'c_', 'mg/l', 'mcg']),
        sampleVol: find(['sample', 'vs']),
        replaceVol: find(['replace', 'vr']),
        mediumVol: find(['medium', 'vol']),
        df: find(['df', 'dilut']),
      });
    } catch (err: any) {
      setMsg(err.message || 'Could not parse file.');
    }
  };

  const handleImport = async () => {
    if (!mapCols.time || !mapCols.conc) {
      setMsg('Map at least Time and Concentration columns.');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      const defaultVol = experiment.media[0]?.volumeMl || 900;
      const imported: DissolutionVesselMeasurement[] = rows
        .map((r, i) => {
          const timeMin = Number(r[mapCols.time]);
          if (!Number.isFinite(timeMin)) return null;
          const rawC = r[mapCols.conc];
          const conc = rawC === '' || rawC === null || rawC === undefined ? null : Number(rawC);
          const vessel = mapCols.vessel ? Math.max(1, Number(r[mapCols.vessel]) || 1) : 1;
          return {
            id: `imp_${i}_${Date.now()}`,
            vesselNumber: vessel,
            unitNumber: vessel,
            sampleId: `V${vessel}-T${timeMin}`,
            timeMin,
            concentration: conc !== null && Number.isFinite(conc) ? conc : null,
            concentrationUnit: concUnit,
            dilutionFactor: mapCols.df ? Number(r[mapCols.df]) || 1 : 1,
            sampleVolumeMl: mapCols.sampleVol ? Number(r[mapCols.sampleVol]) || 10 : 10,
            replacementVolumeMl: mapCols.replaceVol
              ? Number(r[mapCols.replaceVol]) || 0
              : experiment.samplingProtocol === 'no-replacement'
              ? 0
              : 10,
            mediumVolumeMl: mapCols.mediumVol ? Number(r[mapCols.mediumVol]) || defaultVol : defaultVol,
            calibrationRef: '',
            analyticalMethodRef: '',
            isMissing: conc === null || !Number.isFinite(conc),
          } as DissolutionVesselMeasurement;
        })
        .filter((x): x is DissolutionVesselMeasurement => Boolean(x));

      const res = await DissolutionService.updateExperiment(experiment.id, {
        patch: { measurements: imported },
        rawTextContent: rawText || undefined,
        originalFilename: filename || undefined,
      });
      onUpdated(res.experiment);
      setMsg(`Imported ${imported.length} measurement rows with immutable SHA-256 raw file hash preserved.`);
    } catch (err: any) {
      setMsg(err.message || 'Import failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs">
      <div className="flex items-start gap-2.5">
        <FileSpreadsheet className="w-5 h-5 text-teal-600 shrink-0" />
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Import Raw Dissolution Data (CSV / XLSX / TXT / JSON)</h3>
          <p className="text-xs text-slate-500">Original file content is hashed (SHA-256) and stored separately before calculation.</p>
        </div>
      </div>

      <label className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 cursor-pointer hover:border-teal-500 transition-colors">
        <Upload className="w-4 h-4 text-teal-600" />
        <span className="font-semibold">{filename || 'Choose CSV, XLSX, TXT, or JSON file'}</span>
        <input type="file" accept=".csv,.xlsx,.xls,.txt,.tsv,.json" onChange={handleFile} className="hidden" />
      </label>

      {msg && <div className="p-2.5 rounded-lg bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800 text-cyan-900 dark:text-cyan-200">{msg}</div>}

      {headers.length > 0 && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ['vessel', 'Vessel #'],
              ['time', 'Time (min) *'],
              ['conc', 'Concentration *'],
              ['df', 'Dilution Factor'],
              ['sampleVol', 'Sample Vol (mL)'],
              ['replaceVol', 'Replace Vol (mL)'],
              ['mediumVol', 'Medium Vol (mL)'],
            ].map(([key, label]) => (
              <label key={key}>
                {label}
                <select
                  value={(mapCols as any)[key]}
                  onChange={(e) => setMapCols((m) => ({ ...m, [key]: e.target.value }))}
                  className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="">— None —</option>
                  {headers.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </label>
            ))}
            <label>
              Concentration Unit
              <select value={concUnit} onChange={(e) => setConcUnit(e.target.value as ConcUnit)} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono">
                <option value="mg/L">mg/L (mcg/mL)</option>
                <option value="mg/mL">mg/mL</option>
                <option value="g/L">g/L</option>
              </select>
            </label>
          </div>

          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg max-h-48">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="bg-slate-50 dark:bg-slate-950">
                <tr>{headers.map((h) => <th key={h} className="p-2">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.slice(0, 6).map((r, i) => (
                  <tr key={i}>{headers.map((h) => <td key={h} className="p-2">{String(r[h] ?? '')}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <button type="button" disabled={busy} onClick={handleImport} className="px-4 py-2 rounded-lg bg-teal-600 text-white font-semibold">
              {busy ? 'Importing…' : `Import ${rows.length} Rows into ${experiment.code}`}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. Drug Release Calculator Panel
// ---------------------------------------------------------------------------
export const DrugReleaseCalculatorPanel: React.FC = () => {
  const [conc, setConc] = useState('10');
  const [concUnit, setConcUnit] = useState<ConcUnit>('mg/L');
  const [vol, setVol] = useState('900');
  const [volUnit, setVolUnit] = useState<VolumeUnit>('mL');
  const [lc, setLc] = useState('100');
  const [lcUnit, setLcUnit] = useState<MassUnit>('mg');

  const [abs, setAbs] = useState('0.45');
  const [slope, setSlope] = useState('0.04');
  const [intercept, setIntercept] = useState('0.01');
  const [df, setDf] = useState('1');

  const [c1, setC1] = useState('10');
  const [c2, setC2] = useState('20');
  const [vs, setVs] = useState('10');
  const [proto, setProto] = useState<SamplingProtocolType>('constant-volume-full-replacement');

  const singleRes = useMemo(() => {
    try {
      return calculateSinglePointDrugRelease({
        concentration: Number(conc),
        concentrationUnit: concUnit,
        mediumVolume: Number(vol),
        mediumVolumeUnit: volUnit,
        labelClaim: Number(lc),
        labelClaimUnit: lcUnit,
      });
    } catch {
      return null;
    }
  }, [conc, concUnit, vol, volUnit, lc, lcUnit]);

  const absRes = useMemo(
    () =>
      calculateConcentrationFromAbsorbance({
        absorbance: Number(abs),
        slope: Number(slope),
        intercept: Number(intercept),
        dilutionFactor: Number(df),
      }),
    [abs, slope, intercept, df]
  );

  const cumulRes = useMemo(() => {
    try {
      const mVol = Number(volUnit === 'L' ? Number(vol) * 1000 : vol) || 900;
      const vsVal = Number(vs) || 10;
      const lcMg = lcUnit === 'g' ? Number(lc) * 1000 : lcUnit === 'mcg' || lcUnit === 'ug' ? Number(lc) / 1000 : Number(lc);
      return calculateCumulativeDrugRelease({
        labelClaimMg: lcMg || 100,
        protocol: proto,
        measurements: [
          {
            id: '1', vesselNumber: 1, unitNumber: 1, sampleId: 'S1', timeMin: 15,
            concentration: Number(c1), concentrationUnit: concUnit, dilutionFactor: 1,
            sampleVolumeMl: vsVal, replacementVolumeMl: proto === 'no-replacement' ? 0 : vsVal,
            mediumVolumeMl: mVol, calibrationRef: '', analyticalMethodRef: '',
          },
          {
            id: '2', vesselNumber: 1, unitNumber: 1, sampleId: 'S2', timeMin: 30,
            concentration: Number(c2), concentrationUnit: concUnit, dilutionFactor: 1,
            sampleVolumeMl: vsVal, replacementVolumeMl: proto === 'no-replacement' ? 0 : vsVal,
            mediumVolumeMl: mVol, calibrationRef: '', analyticalMethodRef: '',
          },
        ],
      });
    } catch {
      return [];
    }
  }, [c1, c2, vs, vol, volUnit, lc, lcUnit, concUnit, proto]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Calculator className="w-4 h-4 text-teal-600" /> Single-Point Drug Release
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <label>Conc <div className="flex gap-1 mt-1"><input type="number" step="any" value={conc} onChange={(e) => setConc(e.target.value)} className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /><select value={concUnit} onChange={(e) => setConcUnit(e.target.value as ConcUnit)} className="px-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"><option value="mg/L">mg/L</option><option value="mg/mL">mg/mL</option><option value="g/L">g/L</option></select></div></label>
          <label>Volume <div className="flex gap-1 mt-1"><input type="number" step="any" value={vol} onChange={(e) => setVol(e.target.value)} className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /><select value={volUnit} onChange={(e) => setVolUnit(e.target.value as VolumeUnit)} className="px-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"><option value="mL">mL</option><option value="L">L</option></select></div></label>
          <label className="col-span-2">Label Claim <div className="flex gap-1 mt-1"><input type="number" step="any" value={lc} onChange={(e) => setLc(e.target.value)} className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /><select value={lcUnit} onChange={(e) => setLcUnit(e.target.value as MassUnit)} className="px-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"><option value="mg">mg</option><option value="g">g</option><option value="mcg">mcg</option></select></div></label>
        </div>
        {singleRes && (
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1 font-mono">
            <div className="text-base font-bold text-teal-700 dark:text-teal-400">
              {formatFixed(singleRes.amountMg, 4)} mg · {formatFixed(singleRes.percentReleased, 3)}%
            </div>
            {singleRes.formulaSteps.map((s) => <div key={s} className="text-[11px] text-slate-600 dark:text-slate-400">{s}</div>)}
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <div className="font-bold text-slate-900 dark:text-white">Absorbance → Concentration (Calibration Curve)</div>
        <div className="grid grid-cols-2 gap-2.5">
          <label>Absorbance (A)<input type="number" step="any" value={abs} onChange={(e) => setAbs(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          <label>Slope (m)<input type="number" step="any" value={slope} onChange={(e) => setSlope(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          <label>Intercept (b)<input type="number" step="any" value={intercept} onChange={(e) => setIntercept(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          <label>Dilution Factor<input type="number" step="any" value={df} onChange={(e) => setDf(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono space-y-1">
          <div className="text-base font-bold text-cyan-700 dark:text-cyan-400">
            {absRes.correctedConc !== null ? formatFixed(absRes.correctedConc, 5) : '—'} (calibration conc. unit)
          </div>
          {absRes.formulaSteps.map((s) => <div key={s} className="text-[11px] text-slate-600 dark:text-slate-400">{s}</div>)}
        </div>
      </div>

      <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <div className="font-bold text-slate-900 dark:text-white">Two-Point Sampling Volume Correction Verifier</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <label>C₁ ({concUnit})<input type="number" step="any" value={c1} onChange={(e) => setC1(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          <label>C₂ ({concUnit})<input type="number" step="any" value={c2} onChange={(e) => setC2(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          <label>Sample Vol Vs (mL)<input type="number" step="any" value={vs} onChange={(e) => setVs(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          <label>Protocol<select value={proto} onChange={(e) => setProto(e.target.value as SamplingProtocolType)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"><option value="constant-volume-full-replacement">Full replacement</option><option value="no-replacement">No replacement</option><option value="partial-replacement">Partial replacement</option></select></label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-[11px] border border-slate-200 dark:border-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-950">
              <tr><th className="p-2">Time</th><th className="p-2">C (mg/L)</th><th className="p-2">Uncorrected (mg)</th><th className="p-2">Withdrawn Prev (mg)</th><th className="p-2">Cumulative (mg)</th><th className="p-2">% Released</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {cumulRes.map((p) => (
                <tr key={p.timeMin}>
                  <td className="p-2">{p.timeMin} min</td>
                  <td className="p-2">{p.concentrationMgPerL !== null ? formatFixed(p.concentrationMgPerL, 3) : '—'}</td>
                  <td className="p-2">{p.amountUncorrectedMg !== null ? formatFixed(p.amountUncorrectedMg, 4) : '—'}</td>
                  <td className="p-2">{p.cumulativeWithdrawnMg !== null ? formatFixed(p.cumulativeWithdrawnMg, 4) : '—'}</td>
                  <td className="p-2 font-bold">{p.cumulativeAmountMg !== null ? formatFixed(p.cumulativeAmountMg, 4) : '—'}</td>
                  <td className="p-2 font-bold text-teal-700 dark:text-teal-400">{p.percentReleased !== null ? `${formatFixed(p.percentReleased, 3)}%` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 5. Sink Condition Calculator
// ---------------------------------------------------------------------------
export const SinkConditionPanel: React.FC = () => {
  const [doseValue, setDoseValue] = useState('100');
  const [doseUnit, setDoseUnit] = useState<MassUnit>('mg');
  const [solValue, setSolValue] = useState('0.5');
  const [solUnit, setSolUnit] = useState<ConcUnit>('mg/mL');
  const [volValue, setVolValue] = useState('900');
  const [volUnit, setVolUnit] = useState<VolumeUnit>('mL');
  const [temp, setTemp] = useState('37');
  const [pH, setPH] = useState('6.8');
  const [mediumName, setMediumName] = useState('');
  const [source, setSource] = useState('');

  const result = useMemo(
    () =>
      calculateSinkCondition({
        doseValue: Number(doseValue),
        doseUnit,
        solubilityValue: Number(solValue),
        solubilityUnit: solUnit,
        mediumVolumeValue: Number(volValue),
        mediumVolumeUnit: volUnit,
        temperatureC: temp === '' ? null : Number(temp),
        mediumPH: pH === '' ? null : Number(pH),
        mediumName,
        solubilitySource: source,
      }),
    [doseValue, doseUnit, solValue, solUnit, volValue, volUnit, temp, pH, mediumName, source]
  );

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs">
      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Sink Condition Calculator</h3>
        <p className="text-xs text-slate-500">Never assume solubility values — enter measured or literature-cited equilibrium solubility at the exact test pH &amp; temperature.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label>Dose<div className="flex gap-1 mt-1"><input type="number" step="any" value={doseValue} onChange={(e) => setDoseValue(e.target.value)} className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /><select value={doseUnit} onChange={(e) => setDoseUnit(e.target.value as MassUnit)} className="px-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"><option value="mg">mg</option><option value="g">g</option><option value="mcg">mcg</option></select></div></label>
        <label>API Solubility<div className="flex gap-1 mt-1"><input type="number" step="any" value={solValue} onChange={(e) => setSolValue(e.target.value)} className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /><select value={solUnit} onChange={(e) => setSolUnit(e.target.value as ConcUnit)} className="px-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"><option value="mg/mL">mg/mL</option><option value="mg/L">mg/L</option><option value="g/L">g/L</option></select></div></label>
        <label>Medium Volume<div className="flex gap-1 mt-1"><input type="number" step="any" value={volValue} onChange={(e) => setVolValue(e.target.value)} className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /><select value={volUnit} onChange={(e) => setVolUnit(e.target.value as VolumeUnit)} className="px-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"><option value="mL">mL</option><option value="L">L</option></select></div></label>
        <label>Temperature (°C)<input type="number" step="0.1" value={temp} onChange={(e) => setTemp(e.target.value)} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
        <label>Medium pH<input type="number" step="0.01" value={pH} onChange={(e) => setPH(e.target.value)} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
        <label>Medium Name<input value={mediumName} onChange={(e) => setMediumName(e.target.value)} placeholder="e.g., pH 6.8 buffer" className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
        <label className="sm:col-span-3">Solubility Source Reference<input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Lab report ID, peer-reviewed citation, or supplier CoA" className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
      </div>

      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-lg font-bold text-slate-900 dark:text-white">
            Sink Ratio: {result.sinkRatio !== null ? `${formatFixed(result.sinkRatio, 2)}×` : '—'}
          </div>
          <span
            className={`px-2.5 py-1 rounded font-mono text-[11px] font-bold ${
              result.status.startsWith('SINK MET')
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : result.status.startsWith('BORDERLINE')
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
            }`}
          >
            {result.status}
          </span>
        </div>
        <p className="text-slate-700 dark:text-slate-300">{result.interpretation}</p>
        <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400 space-y-0.5">
          {result.formulaSteps.map((s) => <div key={s}>{s}</div>)}
        </div>
        {result.warnings.length > 0 && (
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1 text-amber-700 dark:text-amber-400">
            {result.warnings.map((w) => (
              <div key={w} className="flex items-start gap-1.5"><AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" /> {w}</div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 6. D3 Interactive Dissolution Profile Analyzer
// ---------------------------------------------------------------------------
export const ProfileAnalyzerPanel: React.FC<{
  experiment: DissolutionExperimentRecord | null;
}> = ({ experiment }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [showVessels, setShowVessels] = useState(true);
  const [showErrorBars, setShowErrorBars] = useState(true);
  const [logScale, setLogScale] = useState(false);

  const stats = experiment?.timePointStats || [];
  const calcPoints = experiment?.calculatedPoints || [];

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || stats.length === 0) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const width = 760;
    const height = 360;
    const margin = { top: 24, right: 28, bottom: 48, left: 56 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const maxT = d3.max(stats, (d) => d.timeMin) || 60;
    const maxY = Math.max(100, (d3.max(stats, (d) => (d.meanPct ?? 0) + (d.sampleSdPct ?? 0)) || 100) * 1.05);

    const x = d3.scaleLinear().domain([0, maxT]).range([0, innerW]);
    const y = logScale
      ? d3.scaleLog().domain([1, maxY]).range([innerH, 0]).clamp(true)
      : d3.scaleLinear().domain([0, maxY]).range([innerH, 0]);

    // Gridlines
    g.append('g')
      .attr('stroke', '#94a3b8')
      .attr('stroke-opacity', 0.2)
      .call(d3.axisLeft(y).ticks(6).tickSize(-innerW).tickFormat(() => ''));

    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(x).ticks(8))
      .selectAll('text')
      .attr('fill', 'currentColor')
      .style('font-family', 'monospace');

    g.append('g')
      .call(d3.axisLeft(y).ticks(6))
      .selectAll('text')
      .attr('fill', 'currentColor')
      .style('font-family', 'monospace');

    // Axis labels
    svg.append('text').attr('x', margin.left + innerW / 2).attr('y', height - 10).attr('text-anchor', 'middle').attr('fill', 'currentColor').style('font-size', '11px').text('Time (min)');
    svg.append('text').attr('transform', 'rotate(-90)').attr('x', -(margin.top + innerH / 2)).attr('y', 16).attr('text-anchor', 'middle').attr('fill', 'currentColor').style('font-size', '11px').text(logScale ? 'Log % Drug Released' : '% Drug Released (Cumulative)');

    // Individual vessels overlay
    if (showVessels) {
      const grouped = d3.group(calcPoints.filter((p) => p.percentReleased !== null), (p) => p.vesselNumber);
      for (const [, pts] of grouped) {
        const sorted = [...pts].sort((a, b) => a.timeMin - b.timeMin);
        const line = d3.line<typeof sorted[number]>()
          .x((d) => x(d.timeMin))
          .y((d) => y(logScale ? Math.max(1, d.percentReleased ?? 1) : d.percentReleased ?? 0));
        g.append('path')
          .datum(sorted)
          .attr('fill', 'none')
          .attr('stroke', '#64748b')
          .attr('stroke-opacity', 0.45)
          .attr('stroke-width', 1.2)
          .attr('d', line);
      }
    }

    // Mean line
    const validStats = stats.filter((s) => s.meanPct !== null);
    const meanLine = d3.line<typeof validStats[number]>()
      .x((d) => x(d.timeMin))
      .y((d) => y(logScale ? Math.max(1, d.meanPct ?? 1) : d.meanPct ?? 0));

    g.append('path')
      .datum(validStats)
      .attr('fill', 'none')
      .attr('stroke', '#0d9488')
      .attr('stroke-width', 2.8)
      .attr('d', meanLine);

    // Error bars (Mean ± Sample SD)
    if (showErrorBars) {
      for (const s of validStats) {
        if (s.sampleSdPct === null || s.meanPct === null) continue;
        const lo = logScale ? Math.max(1, s.meanPct - s.sampleSdPct) : Math.max(0, s.meanPct - s.sampleSdPct);
        const hi = s.meanPct + s.sampleSdPct;
        const cx = x(s.timeMin);
        g.append('line').attr('x1', cx).attr('x2', cx).attr('y1', y(lo)).attr('y2', y(hi)).attr('stroke', '#0d9488').attr('stroke-width', 1.5);
        g.append('line').attr('x1', cx - 5).attr('x2', cx + 5).attr('y1', y(hi)).attr('y2', y(hi)).attr('stroke', '#0d9488').attr('stroke-width', 1.5);
        g.append('line').attr('x1', cx - 5).attr('x2', cx + 5).attr('y1', y(lo)).attr('y2', y(lo)).attr('stroke', '#0d9488').attr('stroke-width', 1.5);
      }
    }

    // Points
    g.selectAll('circle.mean-pt')
      .data(validStats)
      .enter()
      .append('circle')
      .attr('class', 'mean-pt')
      .attr('cx', (d) => x(d.timeMin))
      .attr('cy', (d) => y(logScale ? Math.max(1, d.meanPct ?? 1) : d.meanPct ?? 0))
      .attr('r', 4.5)
      .attr('fill', '#0d9488')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.5)
      .append('title')
      .text((d) => `t=${d.timeMin} min | Mean=${formatFixed(d.meanPct ?? 0, 2)}% | SD=${d.sampleSdPct !== null ? formatFixed(d.sampleSdPct, 2) : '—'} | n=${d.n}`);
  }, [stats, calcPoints, showVessels, showErrorBars, logScale]);

  if (!experiment) {
    return <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-500">Select an experiment to view its interactive dissolution profile.</div>;
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Dissolution Profile — {experiment.code} {experiment.isSimulation && <span className="ml-2 px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[10px]">SIMULATION</span>}
          </h3>
          {experiment.dissolutionEfficiency?.valuePercent !== null && experiment.dissolutionEfficiency && (
            <p className="text-[11px] font-mono text-teal-700 dark:text-teal-400">
              Dissolution Efficiency (DE {experiment.dissolutionEfficiency.intervalStartMin}–{experiment.dissolutionEfficiency.intervalEndMin} min):{' '}
              <strong>{formatFixed(experiment.dissolutionEfficiency.valuePercent!, 2)}%</strong>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={showVessels} onChange={(e) => setShowVessels(e.target.checked)} /> Individual Vessels</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={showErrorBars} onChange={(e) => setShowErrorBars(e.target.checked)} /> Mean ± SD (ddof=1)</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={logScale} onChange={(e) => setLogScale(e.target.checked)} /> Log Y-Axis</label>
          <button type="button" onClick={() => triggerSvgDownload(svgRef.current, `${experiment.code}-profile.svg`)} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 flex items-center gap-1"><Download className="w-3 h-3" /> SVG</button>
          <button type="button" onClick={() => triggerPngDownload(svgRef.current, `${experiment.code}-profile.png`)} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 flex items-center gap-1"><Download className="w-3 h-3" /> PNG</button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        {stats.length === 0 ? (
          <div className="py-12 text-center text-slate-500">No measurements entered yet. Use Sampling Workspace or Data Import.</div>
        ) : (
          <svg ref={svgRef} viewBox="0 0 760 360" className="w-full h-auto text-slate-700 dark:text-slate-300" />
        )}
      </div>

      {stats.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-left font-mono text-[11px]">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
              <tr><th className="p-2">Time</th><th className="p-2">n</th><th className="p-2">Mean %</th><th className="p-2">Sample SD</th><th className="p-2">Pop SD</th><th className="p-2">SE</th><th className="p-2">%RSD</th><th className="p-2">Min–Max</th><th className="p-2">Missing</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {stats.map((s) => (
                <tr key={s.timeMin}>
                  <td className="p-2 font-semibold">{s.timeMin} min</td>
                  <td className="p-2">{s.n}</td>
                  <td className="p-2 font-bold text-teal-700 dark:text-teal-400">{s.meanPct !== null ? `${formatFixed(s.meanPct, 2)}%` : '—'}</td>
                  <td className="p-2">{s.sampleSdPct !== null ? formatFixed(s.sampleSdPct, 2) : '—'}</td>
                  <td className="p-2">{s.popSdPct !== null ? formatFixed(s.popSdPct, 2) : '—'}</td>
                  <td className="p-2">{s.sePct !== null ? formatFixed(s.sePct, 2) : '—'}</td>
                  <td className="p-2">{s.rsdPct !== null ? `${formatFixed(s.rsdPct, 2)}%` : '—'}</td>
                  <td className="p-2">{s.minPct !== null && s.maxPct !== null ? `${formatFixed(s.minPct, 1)}–${formatFixed(s.maxPct, 1)}%` : '—'}</td>
                  <td className="p-2">{s.missingCount > 0 ? <span className="text-amber-600 font-bold">{s.missingCount}</span> : '0'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 7. Batch Comparison & Similarity Factor (f2) Calculator
// ---------------------------------------------------------------------------
export const ComparisonAndF2Panel: React.FC<{
  experiments: DissolutionExperimentRecord[];
}> = ({ experiments }) => {
  const [refId, setRefId] = useState(experiments[0]?.id || '');
  const [testId, setTestId] = useState(experiments[1]?.id || experiments[0]?.id || '');
  const [selectedOverlay, setSelectedOverlay] = useState<string[]>(() => experiments.slice(0, 2).map((e) => e.id));
  const [f2Res, setF2Res] = useState<SimilarityF2Result | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const runF2 = () => {
    const refExp = experiments.find((e) => e.id === refId);
    const testExp = experiments.find((e) => e.id === testId);
    if (!refExp || !testExp) return;
    const conditionMismatches: string[] = [];
    if (refExp.apparatus.type !== testExp.apparatus.type) conditionMismatches.push('apparatus');
    if ((refExp.media[0]?.name || '').trim().toLowerCase() !== (testExp.media[0]?.name || '').trim().toLowerCase()) {
      conditionMismatches.push('medium');
    }
    if ((refExp.media[0]?.volumeMl || 0) !== (testExp.media[0]?.volumeMl || 0)) conditionMismatches.push('volume');
    if (refExp.apparatus.speedOrFlow !== testExp.apparatus.speedOrFlow) conditionMismatches.push('speed/flow');
    if (refExp.apparatus.temperatureC !== testExp.apparatus.temperatureC) conditionMismatches.push('temperature');

    setF2Res(
      calculateSimilarityF2({
        reference: refExp.timePointStats
          .filter((s) => s.meanPct !== null)
          .map((s) => ({ timeMin: s.timeMin, meanPct: s.meanPct as number, rsdPct: s.rsdPct })),
        test: testExp.timePointStats
          .filter((s) => s.meanPct !== null)
          .map((s) => ({ timeMin: s.timeMin, meanPct: s.meanPct as number, rsdPct: s.rsdPct })),
        refUnits: refExp.apparatus.numberOfUnits,
        testUnits: testExp.apparatus.numberOfUnits,
        conditionMismatches,
        rules: DEFAULT_F2_RULES,
      })
    );
  };

  useEffect(() => {
    const svgEl = svgRef.current;
    const chosen = experiments.filter((e) => selectedOverlay.includes(e.id));
    if (!svgEl || chosen.length === 0) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    const width = 760;
    const height = 280;
    const margin = { top: 20, right: 20, bottom: 42, left: 50 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const allPts = chosen.flatMap((e) => e.timePointStats);
    const maxT = d3.max(allPts, (p) => p.timeMin) || 60;
    const maxY = Math.max(100, d3.max(allPts, (p) => p.meanPct ?? 0) || 100);
    const x = d3.scaleLinear().domain([0, maxT]).range([0, innerW]);
    const y = d3.scaleLinear().domain([0, maxY]).range([innerH, 0]);

    g.append('g').attr('transform', `translate(0,${innerH})`).call(d3.axisBottom(x).ticks(8)).selectAll('text').attr('fill', 'currentColor').style('font-family', 'monospace');
    g.append('g').call(d3.axisLeft(y).ticks(5)).selectAll('text').attr('fill', 'currentColor').style('font-family', 'monospace');

    chosen.forEach((exp, idx) => {
      const color = SERIES_COLORS[idx % SERIES_COLORS.length];
      const valid = exp.timePointStats.filter((s) => s.meanPct !== null);
      const line = d3.line<typeof valid[number]>().x((d) => x(d.timeMin)).y((d) => y(d.meanPct ?? 0));
      g.append('path').datum(valid).attr('fill', 'none').attr('stroke', color).attr('stroke-width', 2.4).attr('d', line);
      g.selectAll(`circle.s${idx}`).data(valid).enter().append('circle').attr('cx', (d) => x(d.timeMin)).attr('cy', (d) => y(d.meanPct ?? 0)).attr('r', 3.5).attr('fill', color);
    });
  }, [experiments, selectedOverlay]);

  return (
    <div className="space-y-4 text-xs">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Overlay Batch Comparison</h3>
        <div className="flex flex-wrap gap-2">
          {experiments.map((e, idx) => (
            <label key={e.id} className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedOverlay.includes(e.id)}
                onChange={(ev) =>
                  setSelectedOverlay((prev) => (ev.target.checked ? [...prev, e.id] : prev.filter((x) => x !== e.id)))
                }
              />
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }} />
              <span className="font-mono">{e.code}</span> {e.experimentName}
            </label>
          ))}
        </div>
        {experiments.length === 0 ? (
          <p className="text-slate-500 py-6 text-center">Create at least two experiments to compare dissolution curves.</p>
        ) : (
          <svg ref={svgRef} viewBox="0 0 760 280" className="w-full h-auto text-slate-700 dark:text-slate-300" />
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Similarity Factor (f₂) Calculator</h3>
        <p className="text-[11px] text-slate-500">Enforces matching apparatus/medium/volume/speed/temperature, unit count, RSD, and &gt;85% cutoff rules. <strong>f₂ alone never proves clinical bioequivalence.</strong></p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <label>Reference Batch<select value={refId} onChange={(e) => setRefId(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">{experiments.map((e) => <option key={e.id} value={e.id}>{e.code} — {e.experimentName}</option>)}</select></label>
          <label>Test Batch<select value={testId} onChange={(e) => setTestId(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">{experiments.map((e) => <option key={e.id} value={e.id}>{e.code} — {e.experimentName}</option>)}</select></label>
          <button type="button" disabled={experiments.length < 1} onClick={runF2} className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold">Calculate f₂</button>
        </div>

        {f2Res && (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-lg font-mono font-bold text-slate-900 dark:text-white">
                {f2Res.eligible ? `f₂ = ${formatFixed(f2Res.f2Value ?? 0, 2)}` : 'f₂ calculation not appropriate for the selected dataset.'}
              </div>
              <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${f2Res.eligible ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'}`}>
                {f2Res.eligible ? 'ELIGIBLE' : 'INELIGIBLE'}
              </span>
            </div>
            <p className="text-slate-700 dark:text-slate-300">{f2Res.interpretation}</p>
            {f2Res.rejectionReasons.map((r) => (
              <div key={r} className="text-rose-700 dark:text-rose-400 flex items-start gap-1.5"><AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" /> {r}</div>
            ))}
            {f2Res.warnings.map((w) => (
              <div key={w} className="text-amber-700 dark:text-amber-400 flex items-start gap-1.5"><AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" /> {w}</div>
            ))}
            <p className="text-[10px] text-slate-500 pt-1 border-t border-slate-200 dark:border-slate-800">{f2Res.disclaimer}</p>
          </div>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 8. Acceptance Criteria (Q Value) & Staged S1/S2/S3 Evaluation
// ---------------------------------------------------------------------------
export const AcceptanceCriteriaPanel: React.FC<{
  experiment: DissolutionExperimentRecord | null;
  methods: DissolutionMethodRecord[];
  criteria: DissolutionAcceptanceCriterion[];
  evaluations: DissolutionEvaluationRecord[];
  permissions: DissolutionPermissions;
  isAuthenticated: boolean;
  onRefresh: () => Promise<void>;
}> = ({ experiment, methods, criteria, evaluations, permissions, isAuthenticated, onRefresh }) => {
  const [selectedCritId, setSelectedCritId] = useState(criteria[0]?.id || '');
  const [showCreate, setShowCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState({
    methodDocId: methods[0]?.id || '',
    productName: '',
    qValuePercent: '80',
    samplingTimeMin: '30',
    pharmacopoeiaRef: 'USP <711> — Method-specific Q required',
    referenceSource: '',
    effectiveDate: new Date().toISOString().slice(0, 10),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      await DissolutionService.createCriterion({
        methodDocId: form.methodDocId,
        productName: form.productName.trim(),
        qValuePercent: Number(form.qValuePercent),
        samplingTimeMin: Number(form.samplingTimeMin),
        pharmacopoeiaRef: form.pharmacopoeiaRef.trim(),
        referenceSource: form.referenceSource.trim(),
        effectiveDate: form.effectiveDate,
        enableStagedEvaluation: true,
      });
      setShowCreate(false);
      setMsg('Acceptance criterion created as Pending Approval. An approver must approve it before PASS/FAIL evaluation.');
      await onRefresh();
    } catch (err: any) {
      setMsg(err.message || 'Failed to create criterion.');
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async (id: string) => {
    setBusy(true);
    try {
      await DissolutionService.approveCriterion(id);
      setMsg('Criterion approved.');
      await onRefresh();
    } catch (err: any) {
      setMsg(err.message || 'Approval failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleEvaluate = async () => {
    if (!experiment || !selectedCritId) return;
    setBusy(true);
    setMsg('');
    try {
      await DissolutionService.evaluateExperiment(experiment.id, selectedCritId);
      setMsg('Staged evaluation recorded. Note: Passing Q does not authorize batch release.');
      await onRefresh();
    } catch (err: any) {
      setMsg(err.message || 'Evaluation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleReview = async (id: string, decision: DissolutionReviewStatus) => {
    setBusy(true);
    try {
      await DissolutionService.reviewEvaluation(id, decision, `Reviewer action: ${decision}`);
      await onRefresh();
    } catch (err: any) {
      setMsg(err.message || 'Review failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Method-Specific Acceptance Criteria (Q Value) &amp; Staged S1/S2/S3 Evaluation</h3>
          <p className="text-[11px] text-slate-500">Unapproved criteria cannot return PASS. Passing evaluation never authorizes pharmaceutical batch release.</p>
        </div>
        {isAuthenticated && (
          <button type="button" onClick={() => setShowCreate((v) => !v)} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white font-semibold flex items-center gap-1">
            <Plus className="w-3.5 h-3.5" /> {showCreate ? 'Cancel' : 'New Q Criterion'}
          </button>
        )}
      </div>

      {msg && <div className="p-2.5 rounded-lg bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800 text-cyan-900 dark:text-cyan-200">{msg}</div>}

      {showCreate && (
        <form onSubmit={handleCreate} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label>Product Name *<input required value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value })} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
          <label>Q Value (%) *<input required type="number" step="0.1" min="1" max="100" value={form.qValuePercent} onChange={(e) => setForm({ ...form, qValuePercent: e.target.value })} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          <label>Time Point (min) *<input required type="number" step="any" min="1" value={form.samplingTimeMin} onChange={(e) => setForm({ ...form, samplingTimeMin: e.target.value })} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          <label className="sm:col-span-2">Monograph / SOP Reference *<input required value={form.referenceSource} onChange={(e) => setForm({ ...form, referenceSource: e.target.value })} placeholder="Exact monograph citation or internal spec ID" className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
          <label>Effective Date<input type="date" value={form.effectiveDate} onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          <div className="sm:col-span-3 flex justify-end"><button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-teal-600 text-white font-semibold">Create Criterion</button></div>
        </form>
      )}

      {/* Run evaluation */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-end gap-3">
        <label className="flex-1 min-w-[220px]">
          Criterion to Evaluate Against {experiment ? `(${experiment.code})` : ''}
          <select value={selectedCritId} onChange={(e) => setSelectedCritId(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            <option value="">— Select criterion —</option>
            {criteria.map((c) => (
              <option key={c.id} value={c.id}>
                {c.productName} | Q={c.qValuePercent}% @ {c.samplingTimeMin} min [{c.approvalStatus}]
              </option>
            ))}
          </select>
        </label>
        <button type="button" disabled={busy || !experiment || !selectedCritId || !isAuthenticated} onClick={handleEvaluate} className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white font-semibold">
          Run Staged Evaluation
        </button>
      </div>

      {/* Criteria list */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {criteria.map((c) => (
          <div key={c.id} className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <div className="font-bold text-slate-900 dark:text-white">{c.productName} — Q={c.qValuePercent}% @ {c.samplingTimeMin} min</div>
              <div className="text-[11px] text-slate-500">Ref: {c.referenceSource || 'Not cited'} · Status: <strong>{c.approvalStatus}</strong></div>
            </div>
            {permissions.approveDissolutionCriteria && c.approvalStatus !== 'Approved' && (
              <button type="button" disabled={busy} onClick={() => handleApprove(c.id)} className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold flex items-center gap-1 shrink-0">
                <CheckCircle2 className="w-3 h-3" /> Approve
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Evaluations list */}
      {evaluations.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-left font-mono text-[11px]">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
              <tr><th className="p-2.5">Exp</th><th className="p-2.5">Stage</th><th className="p-2.5">Q Target</th><th className="p-2.5">Mean %</th><th className="p-2.5">Status</th><th className="p-2.5">Review</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {evaluations.map((ev) => (
                <tr key={ev.id}>
                  <td className="p-2.5 font-semibold">{ev.experimentCode}</td>
                  <td className="p-2.5">{ev.stageEvaluated}</td>
                  <td className="p-2.5">{ev.criterionSnapshot.qValuePercent}% @ {ev.criterionSnapshot.samplingTimeMin}m</td>
                  <td className="p-2.5">{ev.meanPct !== null ? `${formatFixed(ev.meanPct, 2)}%` : '—'}</td>
                  <td className="p-2.5">
                    <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${ev.overallStatus === 'PASS' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : ev.overallStatus === 'FAIL' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'}`}>
                      {ev.overallStatus}
                    </span>
                  </td>
                  <td className="p-2.5">
                    {permissions.reviewDissolutionAnalyses ? (
                      <div className="flex gap-1">
                        <button type="button" onClick={() => handleReview(ev.id, 'Reviewed - Accepted')} className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px]">Accept</button>
                        <button type="button" onClick={() => handleReview(ev.id, 'Reviewed - Returned')} className="px-2 py-0.5 rounded bg-amber-600 text-white text-[10px]">Return</button>
                      </div>
                    ) : (
                      <span>{ev.reviewStatus}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
