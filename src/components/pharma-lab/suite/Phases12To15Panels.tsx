import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import {
  AlertTriangle,
  Atom,
  BookOpen,
  Download,
  Factory,
  FlaskConical,
  Link2,
} from 'lucide-react';
import {
  MANUFACTURING_WORKFLOWS,
  NANO_SYSTEM_TYPES,
  RESEARCH_18_STEPS,
} from '../../../data/pharmaSuiteSeedData';
import {
  calculateEducationalBioequivalence,
  calculateLevelAIvivc,
  calculateNanotechMetrics,
  calculateNca,
  calculateScaleUpParameters,
  simulateOneCompartmentOral,
  simulateTabletProcessTrends,
} from '../../../lib/pharmaSuiteCalcPartB';
import { analyzeReleaseKinetics } from '../../../lib/dissolutionEngine';
import { formatFixed } from '../../../lib/pharmaCalcEngine';
import { exportSuiteJson, exportSuitePdf } from '../../../lib/pharmaSuiteExport';
import { PharmaSuiteService } from '../../../services/pharmaSuiteService';
import type {
  ManufacturingStudyRecord,
  NanoFormulationRecord,
  PharmaResearchProjectRecord,
  PharmaSuiteBootstrapPayload,
  PkStudyRecord,
} from '../../../types/pharmaSuite';

// ============================================================================
// PHASE 12 — Manufacturing & Scale-Up Simulator
// ============================================================================
export const ManufacturingScaleUpWorkspace: React.FC<{
  studies: ManufacturingStudyRecord[];
  isAuthenticated: boolean;
  onRefresh: () => Promise<void>;
}> = ({ studies, isAuthenticated, onRefresh }) => {
  const [formType, setFormType] = useState('Tablet');
  const [labUnits, setLabUnits] = useState('1000');
  const [commUnits, setCommUnits] = useState('100000');
  const [unitMass, setUnitMass] = useState('500');
  const [labRpm, setLabRpm] = useState('120');
  const [d1, setD1] = useState('0.2');
  const [d2, setD2] = useState('0.6');
  const [capKg, setCapKg] = useState('80');
  const [mixMin, setMixMin] = useState(15);
  const [binder, setBinder] = useState(3);
  const [dryT, setDryT] = useState(55);
  const [force, setForce] = useState(18);
  const [spray, setSpray] = useState(40);
  const [msg, setMsg] = useState('');

  const scale = useMemo(() => {
    try {
      return calculateScaleUpParameters({
        labBatchUnits: Number(labUnits),
        targetCommercialUnits: Number(commUnits),
        unitMassMg: Number(unitMass),
        labSpeedRpm: Number(labRpm),
        labDiameterM: Number(d1),
        commercialDiameterM: Number(d2),
        equipmentCapacityKg: Number(capKg),
      });
    } catch {
      return null;
    }
  }, [labUnits, commUnits, unitMass, labRpm, d1, d2, capKg]);

  const sim = useMemo(
    () => simulateTabletProcessTrends({ mixingTimeMin: mixMin, granulationBinderPct: binder, dryingTempC: dryT, compressionForceKN: force, coatingSprayRateGmin: spray }),
    [mixMin, binder, dryT, force, spray]
  );

  const handleSave = async () => {
    try {
      await PharmaSuiteService.create('manufacturingStudies', {
        title: `${formType} Scale-Up (${commUnits} units)`,
        dosageForm: formType,
        labBatchUnits: Number(labUnits),
        targetCommercialUnits: Number(commUnits),
        equipmentName: 'Commercial Unit',
        equipmentCapacityKg: Number(capKg),
        unitMassMg: Number(unitMass),
        labSpeedRpm: Number(labRpm),
        labDiameterM: Number(d1),
        commercialDiameterM: Number(d2),
        cppNotes: '',
        cqaNotes: '',
        simulationParams: { mixingTimeMin: mixMin, granulationBinderPct: binder, dryingTempC: dryT, compressionForceKN: force, coatingSprayRateGmin: spray },
        provenance: 'simulation',
      });
      setMsg('Scale-up study saved (labeled as educational simulation).');
      await onRefresh();
    } catch (e: any) {
      setMsg(e.message || 'Save failed.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap gap-1.5">
        {Object.keys(MANUFACTURING_WORKFLOWS).map((k) => (
          <button key={k} type="button" onClick={() => setFormType(k)} className={`px-3 py-1.5 rounded-lg font-semibold border ${formType === k ? 'bg-teal-600 text-white border-teal-600' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'}`}>{k}</button>
        ))}
        <span className="ml-auto text-[11px] font-mono text-cyan-700 dark:text-cyan-400 inline-flex items-center gap-1"><Factory className="w-3.5 h-3.5" /> Reuses existing 3D Equipment Lab &amp; Industrial Pharmacy Hub</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {MANUFACTURING_WORKFLOWS[formType].map((st, idx) => (
          <div key={st.step} className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
            <div className="font-mono text-[10px] text-teal-700 dark:text-teal-400 font-bold">STEP {idx + 1} · {st.equip}</div>
            <div className="font-bold text-slate-900 dark:text-white">{st.step}</div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400"><strong>CPP:</strong> {st.cpp}</div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400"><strong>CQA:</strong> {st.cqa}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="font-bold text-sm text-slate-900 dark:text-white">Batch Scale-Up &amp; Tip-Speed Calculator</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <label>Lab Units<input type="number" value={labUnits} onChange={(e) => setLabUnits(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Commercial Units<input type="number" value={commUnits} onChange={(e) => setCommUnits(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Unit Mass (mg)<input type="number" value={unitMass} onChange={(e) => setUnitMass(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Lab rpm<input type="number" value={labRpm} onChange={(e) => setLabRpm(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Lab D₁ (m)<input type="number" step="0.05" value={d1} onChange={(e) => setD1(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Comm D₂ (m)<input type="number" step="0.05" value={d2} onChange={(e) => setD2(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label className="col-span-2">Equipment Rated Capacity (kg)<input type="number" value={capKg} onChange={(e) => setCapKg(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          </div>
          {scale && (
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 font-mono space-y-1">
              <div className="font-bold text-teal-700 dark:text-teal-400">Scale: {formatFixed(scale.scaleFactor, 1)}× · Commercial Mass: {formatFixed(scale.commercialMassKg, 2)} kg</div>
              <div>Matched Speed N₂: <strong>{formatFixed(scale.matchedSpeedRpm, 1)} rpm</strong> · Fill: <strong>{scale.equipmentFillRatioPct !== null ? `${formatFixed(scale.equipmentFillRatioPct, 1)}%` : '—'}</strong></div>
              {scale.warning && <div className="text-amber-600 font-sans flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> {scale.warning}</div>}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between"><span className="font-bold text-sm text-slate-900 dark:text-white">Process Parameter Simulator</span><span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[10px] font-bold">EDUCATIONAL SIMULATION</span></div>
          <div className="space-y-2">
            <label className="block">Mixing Time: <strong className="font-mono">{mixMin} min</strong><input type="range" min={5} max={35} value={mixMin} onChange={(e) => setMixMin(Number(e.target.value))} className="w-full" /></label>
            <label className="block">Binder %: <strong className="font-mono">{binder}%</strong><input type="range" min={0} max={8} step={0.5} value={binder} onChange={(e) => setBinder(Number(e.target.value))} className="w-full" /></label>
            <label className="block">Drying Inlet Temp: <strong className="font-mono">{dryT} °C</strong><input type="range" min={35} max={80} value={dryT} onChange={(e) => setDryT(Number(e.target.value))} className="w-full" /></label>
            <label className="block">Compression Force: <strong className="font-mono">{force} kN</strong><input type="range" min={5} max={35} value={force} onChange={(e) => setForce(Number(e.target.value))} className="w-full" /></label>
            <label className="block">Coating Spray Rate: <strong className="font-mono">{spray} g/min</strong><input type="range" min={15} max={100} value={spray} onChange={(e) => setSpray(Number(e.target.value))} className="w-full" /></label>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-[11px]">
            <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">Blend Unif: <strong>{formatFixed(sim.blendUniformityPct, 1)}%</strong></div>
            <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">LOD: <strong>{formatFixed(sim.moistureLodPct, 2)}%</strong></div>
            <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">Hardness: <strong>{formatFixed(sim.predictedHardnessN, 0)} N</strong></div>
            <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">Friability: <strong>{formatFixed(sim.predictedFriabilityPct, 2)}%</strong></div>
            <div className="p-2 rounded bg-slate-50 dark:bg-slate-950 col-span-2">Coating Risk: <strong>{sim.coatingRoughnessRisk}</strong></div>
          </div>
          <button type="button" disabled={!isAuthenticated} onClick={handleSave} className="px-3.5 py-1.5 rounded-lg bg-teal-600 text-white font-semibold disabled:opacity-50">Save Study</button>
          {msg && <p className="text-emerald-700 dark:text-emerald-400">{msg}</p>}
          {studies.length > 0 && <div className="text-[10px] font-mono text-slate-500">Saved: {studies.map((s) => s.code).join(' · ')}</div>}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// PHASE 13 — Advanced Drug Delivery & Nanotechnology Lab
// ============================================================================
export const NanotechLabWorkspace: React.FC<{
  formulations: NanoFormulationRecord[];
  isAuthenticated: boolean;
  onRefresh: () => Promise<void>;
}> = ({ formulations, isAuthenticated, onRefresh }) => {
  const [sysType, setSysType] = useState<NanoFormulationRecord['systemType']>('Liposome');
  const [title, setTitle] = useState('');
  const [totalDrug, setTotalDrug] = useState('20');
  const [freeDrug, setFreeDrug] = useState('4');
  const [carrier, setCarrier] = useState('84');
  const [theoMass, setTheoMass] = useState('100');
  const [recMass, setRecMass] = useState('82');
  const [pdi, setPdi] = useState('0.18');
  const [zeta, setZeta] = useState('-34');
  const [relRaw, setRelRaw] = useState('30, 18\n60, 29\n120, 44\n240, 62\n480, 81');
  const [msg, setMsg] = useState('');

  const metrics = useMemo(() => {
    try {
      return calculateNanotechMetrics({
        totalDrugAddedMg: Number(totalDrug),
        freeDrugMg: Number(freeDrug),
        totalCarrierMassMg: Number(carrier),
        theoreticalTotalMassMg: Number(theoMass),
        recoveredMassMg: Number(recMass),
        pdi: pdi === '' ? null : Number(pdi),
        zetaPotentialMv: zeta === '' ? null : Number(zeta),
      });
    } catch { return null; }
  }, [totalDrug, freeDrug, carrier, theoMass, recMass, pdi, zeta]);

  const releasePts = useMemo(
    () => relRaw.split('\n').map((l) => l.split(',').map((x) => Number(x.trim()))).filter((p) => p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(([timeMin, percentReleased]) => ({ timeMin, percentReleased })),
    [relRaw]
  );

  // Reuse Phase 5 release kinetics engine!
  const kinetics = useMemo(() => (releasePts.length >= 3 ? analyzeReleaseKinetics({ timePoints: releasePts, geometry: 'sphere' }) : []), [releasePts]);

  const handleSave = async () => {
    if (!title.trim()) return setMsg('Enter a nano-formulation title.');
    try {
      await PharmaSuiteService.create('nanoFormulations', {
        title: title.trim(),
        systemType: sysType,
        drugName: '',
        carrierMaterial: '',
        surfactantStabilizer: '',
        solvent: '',
        preparationMethod: '',
        totalDrugAddedMg: Number(totalDrug),
        freeDrugMg: Number(freeDrug),
        totalCarrierMassMg: Number(carrier),
        theoreticalTotalMassMg: Number(theoMass),
        recoveredMassMg: Number(recMass),
        particleSizeNm: null,
        pdi: pdi === '' ? null : Number(pdi),
        zetaPotentialMv: zeta === '' ? null : Number(zeta),
        releasePoints: releasePts,
        hypothesisNotes: '',
        provenance: 'lab-entered',
      });
      setMsg('Nanotechnology formulation saved.');
      await onRefresh();
    } catch (e: any) {
      setMsg(e.message || 'Save failed.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Conceptual Schematic */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5"><Atom className="w-4 h-4 text-cyan-600" /> Conceptual Carrier Diagram</div>
            <p className="text-[10px] text-amber-700 dark:text-amber-400 mt-0.5">Illustrative educational diagram — NOT an experimental microscopy (SEM/TEM) image.</p>
            <svg viewBox="0 0 220 190" className="w-full max-w-[220px] mx-auto mt-3">
              {/* Outer shell */}
              <circle cx="110" cy="95" r="70" fill="rgba(6,182,212,0.12)" stroke="#0891b2" strokeWidth="4" />
              <circle cx="110" cy="95" r="56" fill="rgba(13,148,136,0.10)" stroke="#0d9488" strokeWidth="2" strokeDasharray={sysType.includes('Liposome') || sysType.includes('Niosome') ? '5 3' : '0'} />
              {/* Core drug payload dots */}
              {[[95,88],[120,82],[108,108],[125,104],[92,107],[110,74]].map(([cx, cy], i) => (
                <circle key={i} cx={cx} cy={cy} r="5" fill="#0f766e" />
              ))}
              {/* Surface functionalization ligands */}
              {[0,60,120,180,240,300].map((deg) => {
                const rad = (deg * Math.PI) / 180;
                const x1 = 110 + 70 * Math.cos(rad), y1 = 95 + 70 * Math.sin(rad);
                const x2 = 110 + 84 * Math.cos(rad), y2 = 95 + 84 * Math.sin(rad);
                return (
                  <g key={deg}>
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#7c3aed" strokeWidth="2" />
                    <circle cx={x2} cy={y2} r="3.5" fill="#7c3aed" />
                  </g>
                );
              })}
              <text x="110" y="185" textAnchor="middle" fontSize="9.5" className="fill-slate-500 font-mono">{sysType}</text>
            </svg>
          </div>
          <select value={sysType} onChange={(e) => setSysType(e.target.value as any)} className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            {NANO_SYSTEM_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>

        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="col-span-2">Title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="PEGylated Liposome Formulation" className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
            <label>Total Drug (mg)<input type="number" step="any" value={totalDrug} onChange={(e) => setTotalDrug(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Free Drug (mg)<input type="number" step="any" value={freeDrug} onChange={(e) => setFreeDrug(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Carrier Mass (mg)<input type="number" step="any" value={carrier} onChange={(e) => setCarrier(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Recovered (mg)<input type="number" step="any" value={recMass} onChange={(e) => setRecMass(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>PDI<input type="number" step="0.01" value={pdi} onChange={(e) => setPdi(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Zeta (mV)<input type="number" step="1" value={zeta} onChange={(e) => setZeta(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          </div>
          {metrics && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
              <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950">EE%: <strong className="text-teal-700 dark:text-teal-400">{formatFixed(metrics.entrapmentEfficiencyPct, 2)}%</strong></div>
              <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950">DL%: <strong>{metrics.drugLoadingPct !== null ? `${formatFixed(metrics.drugLoadingPct, 2)}%` : '—'}</strong></div>
              <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950">Yield: <strong>{metrics.yieldPct !== null ? `${formatFixed(metrics.yieldPct, 2)}%` : '—'}</strong></div>
              <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 font-sans text-[10px]"><div>{metrics.pdiInterpretation}</div><div>{metrics.zetaInterpretation}</div></div>
            </div>
          )}
          <label className="block">In-vitro Release (<span className="font-mono">time_min, %_released</span> — reuses Phase 5 Kinetics Engine)<textarea rows={3} value={relRaw} onChange={(e) => setRelRaw(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          {kinetics.length > 0 && (
            <div className="flex flex-wrap gap-2 font-mono text-[10px]">
              {kinetics.map((m) => (
                <span key={m.model} className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800">{m.label}: R²={m.rSquared !== null ? formatFixed(m.rSquared, 3) : '—'}</span>
              ))}
            </div>
          )}
          <div className="flex items-center gap-3">
            <button type="button" disabled={!isAuthenticated} onClick={handleSave} className="px-4 py-1.5 rounded-lg bg-teal-600 text-white font-semibold disabled:opacity-50">Save Nano Formulation</button>
            {msg && <span className="text-emerald-700 dark:text-emerald-400">{msg}</span>}
            {formulations.length > 0 && <span className="text-[10px] font-mono text-slate-500 ml-auto">Saved: {formulations.length}</span>}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// PHASE 14 — Biopharmaceutics & Pharmacokinetics Lab (NCA, BE, IVIVC, PBPK)
// ============================================================================
export const BiopharmaceuticsPkWorkspace: React.FC<{
  pkStudies: PkStudyRecord[];
  isAuthenticated: boolean;
  onRefresh: () => Promise<void>;
}> = ({ pkStudies, isAuthenticated, onRefresh }) => {
  const [title, setTitle] = useState('');
  const [doseMg, setDoseMg] = useState('100');
  const [rawPk, setRawPk] = useState('0, 0\n0.5, 420\n1, 880\n2, 1120\n4, 790\n6, 510\n8, 340\n12, 150\n24, 30');
  const [semiLog, setSemiLog] = useState(false);
  const [beTest, setBeTest] = useState('4100, 4250, 3980, 4190');
  const [beRef, setBeRef] = useState('4050, 4120, 4090, 4000');
  const [ivivcRaw, setIvivcRaw] = useState('15, 14\n35, 33\n55, 52\n75, 74\n90, 88');
  const [msg, setMsg] = useState('');
  const svgRef = useRef<SVGSVGElement | null>(null);

  const pts = useMemo(
    () => rawPk.split('\n').map((l) => l.split(',').map((x) => Number(x.trim()))).filter((p) => p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(([timeHr, concNgMl]) => ({ timeHr, concNgMl })),
    [rawPk]
  );

  const nca = useMemo(() => { try { return calculateNca({ points: pts, doseMg: Number(doseMg) || 100 }); } catch { return null; } }, [pts, doseMg]);
  const nums = (s: string) => s.split(/[\s,]+/).map(Number).filter(Number.isFinite);
  const be = useMemo(() => calculateEducationalBioequivalence(nums(beTest), nums(beRef)), [beTest, beRef]);
  const ivivc = useMemo(() => {
    const pairs = ivivcRaw.split('\n').map((l) => l.split(',').map((x) => Number(x.trim()))).filter((p) => p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(([pctDissolved, pctAbsorbed]) => ({ pctDissolved, pctAbsorbed }));
    return calculateLevelAIvivc(pairs);
  }, [ivivcRaw]);

  const oralSim = useMemo(() => simulateOneCompartmentOral({ doseMg: Number(doseMg) || 100, kaHr: 1.2, keHr: 0.25, vdL: 35, fBioavail: 0.8 }), [doseMg]);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || pts.length < 2) return;
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    const w = 640, h = 230, m = { top: 18, right: 20, bottom: 38, left: 54 };
    const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`);
    const x = d3.scaleLinear().domain([0, d3.max(pts, (p) => p.timeHr) || 24]).range([0, w - m.left - m.right]);
    const yMax = Math.max(10, d3.max(pts, (p) => p.concNgMl) || 100);
    const y = semiLog ? d3.scaleLog().domain([1, yMax * 1.1]).range([h - m.top - m.bottom, 0]).clamp(true) : d3.scaleLinear().domain([0, yMax * 1.1]).range([h - m.top - m.bottom, 0]);
    g.append('g').attr('transform', `translate(0,${h - m.top - m.bottom})`).call(d3.axisBottom(x).ticks(8)).selectAll('text').attr('fill', 'currentColor').style('font-family', 'monospace');
    g.append('g').call(d3.axisLeft(y).ticks(5)).selectAll('text').attr('fill', 'currentColor').style('font-family', 'monospace');
    const line = d3.line<typeof pts[number]>().x((d) => x(d.timeHr)).y((d) => y(semiLog ? Math.max(1, d.concNgMl) : d.concNgMl));
    g.append('path').datum(pts).attr('fill', 'none').attr('stroke', '#0d9488').attr('stroke-width', 2.4).attr('d', line);
    g.selectAll('circle').data(pts).enter().append('circle').attr('cx', (d) => x(d.timeHr)).attr('cy', (d) => y(semiLog ? Math.max(1, d.concNgMl) : d.concNgMl)).attr('r', 4).attr('fill', '#0d9488');
  }, [pts, semiLog]);

  const handleSave = async () => {
    if (!title.trim()) return setMsg('Enter a PK study title.');
    try {
      await PharmaSuiteService.create('pkStudies', {
        title: title.trim(),
        studyKind: 'NCA',
        drugName: '',
        doseMg: Number(doseMg) || 100,
        route: 'Oral',
        points: pts,
        assumptions: 'Linear trapezoidal rule; terminal phase from final 3 positive points.',
        provenance: 'lab-entered',
      });
      setMsg('PK study saved.');
      await onRefresh();
    } catch (e: any) {
      setMsg(e.message || 'Save failed.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <label className="col-span-2">Study Title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Oral PK NCA Run" className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
            <label>Dose (mg)<input type="number" value={doseMg} onChange={(e) => setDoseMg(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          </div>
          <label className="block">Plasma Data (<span className="font-mono">time_hr, conc_ng_mL</span>)<textarea rows={5} value={rawPk} onChange={(e) => setRawPk(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={semiLog} onChange={(e) => setSemiLog(e.target.checked)} /> Semi-Log Y-Axis</label>
            <button type="button" disabled={!isAuthenticated} onClick={handleSave} className="px-3.5 py-1.5 rounded-lg bg-teal-600 text-white font-semibold disabled:opacity-50">Save Study</button>
          </div>
          {msg && <p className="text-emerald-700 dark:text-emerald-400">{msg}</p>}
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <svg ref={svgRef} viewBox="0 0 640 230" className="w-full h-auto text-slate-700 dark:text-slate-300" />
          {nca && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
              <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">Cmax: <strong>{formatFixed(nca.cmaxNgMl, 1)}</strong> ng/mL</div>
              <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">Tmax: <strong>{formatFixed(nca.tmaxHr, 2)}</strong> hr</div>
              <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">AUC(0–t): <strong>{formatFixed(nca.auc0t, 0)}</strong></div>
              <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">AUC(0–∞): <strong>{nca.auc0Inf !== null ? formatFixed(nca.auc0Inf, 0) : '—'}</strong></div>
              <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">t½: <strong>{nca.halfLifeHr !== null ? formatFixed(nca.halfLifeHr, 2) : '—'}</strong> hr</div>
              <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">MRT: <strong>{nca.mrtHr !== null ? formatFixed(nca.mrtHr, 2) : '—'}</strong> hr</div>
              <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">CL/F: <strong>{nca.clearanceLhr !== null ? formatFixed(nca.clearanceLhr, 2) : '—'}</strong> L/hr</div>
              <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">Vd/F: <strong>{nca.vdL !== null ? formatFixed(nca.vdL, 1) : '—'}</strong> L</div>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="font-bold text-slate-900 dark:text-white">Educational Bioequivalence Helper</div>
          <label className="block">Test AUCs<input value={beTest} onChange={(e) => setBeTest(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          <label className="block">Ref AUCs<input value={beRef} onChange={(e) => setBeRef(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          {be.valid && <div className="font-mono text-[11px]">GMR: <strong>{formatFixed(be.gmrPercent!, 2)}%</strong> · 90% CI: [{formatFixed(be.ci90LowerPct!, 1)}%, {formatFixed(be.ci90UpperPct!, 1)}%]</div>}
          <p className="text-[10px] text-amber-700 dark:text-amber-400">{be.disclaimer}</p>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="font-bold text-slate-900 dark:text-white">Level A IVIVC Regression</div>
          <textarea rows={3} value={ivivcRaw} onChange={(e) => setIvivcRaw(e.target.value)} className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
          <div className="font-mono text-[11px]">R² = <strong>{ivivc?.r2 !== null && ivivc?.r2 !== undefined ? formatFixed(ivivc.r2, 4) : '—'}</strong> · Slope = {ivivc ? formatFixed(ivivc.slope, 3) : '—'}</div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="font-bold text-slate-900 dark:text-white">Conceptual 1-Comp Oral / PBPK Note</div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">Educational Bateman curve simulated for {doseMg} mg (ka=1.2/h, ke=0.25/h, Vd=35 L, F=0.8): peak ≈ <strong>{formatFixed(Math.max(0, ...oralSim.map((p) => p.concNgMl)), 0)} ng/mL</strong>. Not a validated physiological PBPK prediction.</p>
          {pkStudies.length > 0 && <div className="text-[10px] font-mono text-slate-500">Saved PK Studies: {pkStudies.length}</div>}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// PHASE 15 — Integrated Pharmaceutical Research & Publication Studio
// ============================================================================
export const IntegratedResearchStudioWorkspace: React.FC<{
  data: PharmaSuiteBootstrapPayload;
  isAuthenticated: boolean;
  disclaimer: string;
  onRefresh: () => Promise<void>;
}> = ({ data, isAuthenticated, disclaimer, onRefresh }) => {
  const [title, setTitle] = useState('');
  const [area, setArea] = useState('');
  const [hypothesis, setHypothesis] = useState('');
  const [manuscriptType, setManuscriptType] = useState<PharmaResearchProjectRecord['manuscriptType']>('Research Article');
  const [currentStep, setCurrentStep] = useState(1);
  const [observations, setObservations] = useState('');
  const [conclusions, setConclusions] = useState('');
  const [msg, setMsg] = useState('');

  const handleSave = async () => {
    if (!title.trim()) return setMsg('Enter a research project title.');
    try {
      await PharmaSuiteService.create('researchProjects', {
        title: title.trim(),
        researchArea: area.trim(),
        researchQuestion: '',
        hypothesis: hypothesis.trim(),
        studyDesign: 'Integrated multi-phase pharmaceutical study',
        currentStep,
        literatureCitations: [],
        linkedRecords: {
          formulationIds: data.formulationProjects.map((r) => r.id),
          preformulationIds: data.preformulationStudies.map((r) => r.id),
          stabilityIds: data.stabilityStudies.map((r) => r.id),
          validationIds: data.validationStudies.map((r) => r.id),
          qcIds: data.qcTests.map((r) => r.id),
          qaIds: data.qaRecords.map((r) => r.id),
          manufacturingIds: data.manufacturingStudies.map((r) => r.id),
          nanoIds: data.nanoFormulations.map((r) => r.id),
          pkIds: data.pkStudies.map((r) => r.id),
        },
        observations,
        conclusions,
        manuscriptType,
        humanReviewStatus: 'Pending Human Review',
        provenance: 'lab-entered',
      });
      setMsg('Integrated research project saved with links to all current Phase 6–14 records.');
      await onRefresh();
    } catch (e: any) {
      setMsg(e.message || 'Save failed.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="p-3 rounded-lg bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800 text-cyan-900 dark:text-cyan-200 flex items-start gap-2">
        <Link2 className="w-4 h-4 shrink-0 mt-0.5" />
        <span><strong>Cross-Platform Integration:</strong> Links live Phase 6–14 records directly into RxScholar&apos;s existing Research Library, PubMed Integration, Writing Studio, PPT Maker, and 3D Equipment Lab. Human review is required before publication; zero fabricated citations.</span>
      </div>

      {/* 18-Step Progress Grid */}
      <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-9 gap-1.5">
        {RESEARCH_18_STEPS.map((st, idx) => (
          <button
            key={st}
            type="button"
            onClick={() => setCurrentStep(idx + 1)}
            className={`px-2 py-1.5 rounded border text-[10px] font-medium text-left transition-colors ${
              currentStep === idx + 1
                ? 'bg-teal-600 text-white border-teal-600'
                : idx + 1 < currentStep
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5"><BookOpen className="w-4 h-4 text-teal-600" /> Research Project &amp; Manuscript Workbench</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="sm:col-span-2">Project / Manuscript Title *<input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
            <label>Research Area<input value={area} onChange={(e) => setArea(e.target.value)} placeholder="e.g., Oral bioavailability enhancement" className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
            <label>Manuscript Type<select value={manuscriptType} onChange={(e) => setManuscriptType(e.target.value as any)} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">{['Research Article','Review Article','Systematic Review','Thesis','Synopsis','Research Proposal','Case Report','Experimental Report'].map((t) => <option key={t}>{t}</option>)}</select></label>
          </div>
          <label className="block">Hypothesis (clearly separated from experimental observations)<textarea rows={2} value={hypothesis} onChange={(e) => setHypothesis(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
          <label className="block">Verified Observations / Experimental Summary<textarea rows={2} value={observations} onChange={(e) => setObservations(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
          <label className="block">Conclusions (Pending Human Review)<textarea rows={2} value={conclusions} onChange={(e) => setConclusions(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!isAuthenticated} onClick={handleSave} className="px-4 py-2 rounded-lg bg-teal-600 text-white font-semibold disabled:opacity-50">Save Integrated Project</button>
            <button
              type="button"
              onClick={() =>
                exportSuitePdf({
                  title: `Integrated Research Dossier — ${title || 'Draft'}`,
                  subtitle: `${manuscriptType} | Step ${currentStep}/18`,
                  provenance: 'User-entered + linked Pharma Lab suite records (Pending Human Review)',
                  sections: [
                    { heading: 'Hypothesis', lines: [hypothesis || 'Not entered'] },
                    { heading: 'Observations', lines: [observations || 'Not entered'] },
                    { heading: 'Linked Module Records', lines: Object.entries(data.counts).map(([k, v]) => `${k}: ${v} saved`) },
                  ],
                  disclaimer,
                  filename: `${(title || 'research-project').replace(/\s+/g, '-')}.pdf`,
                })
              }
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> PDF Dossier
            </button>
            <button type="button" onClick={() => exportSuiteJson({ title, area, manuscriptType, currentStep, hypothesis, observations, conclusions, linkedCounts: data.counts }, 'research-dossier.json')} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold inline-flex items-center gap-1"><Download className="w-3.5 h-3.5" /> JSON</button>
          </div>
          {msg && <p className="text-emerald-700 dark:text-emerald-400">{msg}</p>}
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5"><FlaskConical className="w-4 h-4 text-indigo-600" /> Auto-Linked Live Pharma Lab Data</div>
          <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
            {Object.entries(data.counts).map(([k, v]) => (
              <div key={k} className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="truncate">{k.replace(/Projects|Studies|Records|Formulations|Tests/, '')}</span>
                <strong className="text-teal-700 dark:text-teal-400">{v}</strong>
              </div>
            ))}
          </div>
          {data.researchProjects.length > 0 && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
              <div className="font-semibold">Saved Research Projects ({data.researchProjects.length})</div>
              {data.researchProjects.map((p) => (
                <div key={p.id} className="text-[11px] font-mono text-slate-600 dark:text-slate-400">{p.code} — {p.title} [{p.humanReviewStatus}]</div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
