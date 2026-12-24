import React, { useEffect, useState } from 'react';
import {
  Beaker,
  CheckCircle2,
  Download,
  FlaskConical,
  Layers,
  Microscope,
  Plus,
  Save,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { researchDrugLabService } from '../../services/researchDrugLabService';
import type {
  AnalyticalInstrumentType,
  AnalyticalMethodRecord,
  DoEDesignMethod,
  DoEExperimentDesign,
  DoEFactorSpec,
  DoEResponseSpec,
  FormulationBatchRecord,
  FormulationExcipientRow,
  FormulationTypeCategory,
  SharedLabAIMode,
} from '../../types/researchDrugLab';

const DOE_METHODS: DoEDesignMethod[] = [
  'Full Factorial',
  'Fractional Factorial',
  'Box-Behnken',
  'Central Composite',
  'Mixture Design',
  'Screening Design',
];

const FORMULATION_FORMS: FormulationTypeCategory[] = [
  'Tablets',
  'Capsules',
  'Liquids & Solutions',
  'Suspensions',
  'Emulsions',
  'Topicals & Creams',
  'Gels',
  'Ointments',
  'Injectables & Parenterals',
  'Liposomes',
  'Nanoparticles',
  'SLNs (Solid Lipid Nanoparticles)',
  'NLCs (Nanostructured Lipid Carriers)',
  'Microspheres',
  'Sustained Release Formulations',
  'Targeted Drug Delivery',
  'Transdermal Patches',
  'Ophthalmics',
  'Inhalation Formulations',
];

const INSTRUMENTS: AnalyticalInstrumentType[] = [
  'UV-Vis Spectrophotometry',
  'HPLC',
  'UPLC',
  'LC-MS',
  'GC',
  'GC-MS',
  'FTIR',
  'DSC',
  'XRD / PXRD',
  'NMR',
  'DLS (Dynamic Light Scattering)',
  'SEM / TEM',
];

interface DoEAndFormulationLabProps {
  mode: 'doe' | 'formulation' | 'analytical';
  projectId?: string;
  designs: DoEExperimentDesign[];
  formulations: FormulationBatchRecord[];
  analyticalMethods: AnalyticalMethodRecord[];
  incomingCompoundSeed?: { name: string; pubchemCid?: number; logP?: string } | null;
  onDesignSaved: (design: DoEExperimentDesign) => void;
  onFormulationSaved: (batch: FormulationBatchRecord) => void;
  onAnalyticalSaved: (method: AnalyticalMethodRecord) => void;
  onOpenAI: (mode: SharedLabAIMode, context: Record<string, unknown>) => void;
}

export const DoEAndFormulationLab: React.FC<DoEAndFormulationLabProps> = ({
  mode,
  projectId,
  designs,
  formulations,
  analyticalMethods,
  incomingCompoundSeed,
  onDesignSaved,
  onFormulationSaved,
  onAnalyticalSaved,
  onOpenAI,
}) => {
  // ---------------- DoE State ----------------
  const [doeTitle, setDoeTitle] = useState('Lipid-Polymer Nanoparticle Optimization DoE');
  const [doeMethod, setDoeMethod] = useState<DoEDesignMethod>('Box-Behnken');
  const [factors, setFactors] = useState<DoEFactorSpec[]>([
    { id: 'f1', name: 'Polymer Concentration', unit: '% w/v', lowLevel: 1, centerLevel: 2, highLevel: 3 },
    { id: 'f2', name: 'Surfactant (PVA)', unit: '% w/v', lowLevel: 0.5, centerLevel: 1.25, highLevel: 2 },
    { id: 'f3', name: 'Sonication Time', unit: 'min', lowLevel: 2, centerLevel: 5, highLevel: 8 },
  ]);
  const [responses, setResponses] = useState<DoEResponseSpec[]>([
    { id: 'r1', name: 'Particle Size', unit: 'nm', targetGoal: 'minimize' },
    { id: 'r2', name: 'Entrapment Efficiency', unit: '%', targetGoal: 'maximize' },
  ]);
  const [activeDesign, setActiveDesign] = useState<DoEExperimentDesign | null>(designs[0] || null);
  const [doeSaving, setDoeSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // ---------------- Formulation State ----------------
  const [batchCode, setBatchCode] = useState(`F-${new Date().getFullYear()}-01`);
  const [formTitle, setFormTitle] = useState('Sustained-Release Matrix / Nanocarrier Batch');
  const [dosageForm, setDosageForm] = useState<FormulationTypeCategory>('Nanoparticles');
  const [apiName, setApiName] = useState(incomingCompoundSeed?.name || 'Curcumin');
  const [apiDoseMg, setApiDoseMg] = useState(50);
  const [apiCid, setApiCid] = useState<number | undefined>(incomingCompoundSeed?.pubchemCid);
  const [bcsClass, setBcsClass] = useState<'Class I' | 'Class II' | 'Class III' | 'Class IV'>('Class II');
  const [solubilityMgMl, setSolubilityMgMl] = useState('');
  const [logP, setLogP] = useState(incomingCompoundSeed?.logP || '');
  const [mfgMethod, setMfgMethod] = useState('Nanoprecipitation / High-Pressure Homogenization');
  const [excipients, setExcipients] = useState<FormulationExcipientRow[]>([
    { id: 'ex1', name: 'PLGA (50:50)', functionRole: 'Matrix Polymer / Lipid Core', percentW: 65, grade: 'Pharmaceutical Grade' },
    { id: 'ex2', name: 'Poloxamer 188', functionRole: 'Stabilizer / Surfactant', percentW: 20, grade: 'USP/NF' },
    { id: 'ex3', name: 'Trehalose Dihydrate', functionRole: 'Cryoprotectant', percentW: 15, grade: 'EP/USP' },
  ]);
  const [obsParticleSize, setObsParticleSize] = useState<string>('');
  const [obsPdi, setObsPdi] = useState<string>('');
  const [obsZeta, setObsZeta] = useState<string>('');
  const [obsEe, setObsEe] = useState<string>('');
  const [obsDissT80, setObsDissT80] = useState<string>('');
  const [stabilityCond, setStabilityCond] = useState('25°C / 60% RH & 40°C / 75% RH (ICH Q1A)');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  useEffect(() => {
    if (incomingCompoundSeed) {
      setApiName(incomingCompoundSeed.name);
      setApiCid(incomingCompoundSeed.pubchemCid);
      if (incomingCompoundSeed.logP) setLogP(incomingCompoundSeed.logP);
      setNotice(`Loaded ${incomingCompoundSeed.name} from Drug Lab into Formulation Designer.`);
    }
  }, [incomingCompoundSeed]);

  // ---------------- Analytical State ----------------
  const [methodTitle, setMethodTitle] = useState('RP-HPLC Stability-Indicating Assay');
  const [analyteName, setAnalyteName] = useState('Active Pharmaceutical Ingredient');
  const [instrument, setInstrument] = useState<AnalyticalInstrumentType>('HPLC');
  const [stationaryPhase, setStationaryPhase] = useState('C18 (250 × 4.6 mm, 5 µm)');
  const [mobilePhase, setMobilePhase] = useState('Acetonitrile : 0.1% Formic Acid Buffer (60:40 v/v)');
  const [wavelengthOrMass, setWavelengthOrMass] = useState('254 nm');
  const [flowRate, setFlowRate] = useState('1.0 mL/min');
  const [linearityRange, setLinearityRange] = useState('5 – 100 µg/mL');
  const [obsR2, setObsR2] = useState('');
  const [obsRecovery, setObsRecovery] = useState('');
  const [obsRsd, setObsRsd] = useState('');
  const [specificityCrit, setSpecificityCrit] = useState('No blank/excipient interference at analyte retention time');

  // Handlers: DoE
  const handleGenerateDoE = async () => {
    setDoeSaving(true);
    setError(null);
    setNotice(null);
    try {
      const generated = await researchDrugLabService.generateDoEMatrix({
        projectId,
        title: doeTitle.trim() || 'Experimental Design Matrix',
        method: doeMethod,
        factors,
        responses,
      });
      setActiveDesign(generated);
      onDesignSaved(generated);
      setNotice(`Generated ${generated.runs.length} planned experimental runs (${generated.method}). Observed response cells remain blank until you enter lab measurements.`);
    } catch (err: any) {
      setError(err?.message || 'Could not generate DoE matrix.');
    } finally {
      setDoeSaving(false);
    }
  };

  const handleUpdateObservedCell = (runOrder: number, respId: string, valueStr: string) => {
    if (!activeDesign) return;
    const numeric = valueStr.trim() === '' ? null : Number(valueStr);
    const updatedRuns = activeDesign.runs.map((r) => {
      if (r.runOrder !== runOrder) return r;
      const nextObs = { ...r.observedResponses, [respId]: Number.isFinite(numeric as number) ? numeric : null };
      const hasAnyObs = Object.values(nextObs).some((v) => v !== null);
      return {
        ...r,
        observedResponses: nextObs,
        runStatus: hasAnyObs ? ('completed' as const) : ('planned' as const),
        recordedAt: hasAnyObs ? new Date().toISOString() : undefined,
      };
    });
    setActiveDesign({ ...activeDesign, runs: updatedRuns });
  };

  const handleSaveObservedDoE = async () => {
    if (!activeDesign) return;
    setDoeSaving(true);
    setError(null);
    try {
      const saved = await researchDrugLabService.updateDoEMatrix(activeDesign.id, { runs: activeDesign.runs });
      setActiveDesign(saved);
      onDesignSaved(saved);
      setNotice('Saved DoE matrix with recorded laboratory observations.');
    } catch (err: any) {
      setError(err?.message || 'Failed to save DoE observations.');
    } finally {
      setDoeSaving(false);
    }
  };

  // Handlers: Formulation
  const handleSaveFormulation = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const saved = await researchDrugLabService.saveFormulation({
        projectId,
        batchCode,
        title: formTitle,
        dosageForm,
        apiName,
        apiDoseMg: Number(apiDoseMg) || 0,
        apiPubChemCid: apiCid,
        preformulationProfile: {
          bcsClass,
          solubilityMgMl: solubilityMgMl || undefined,
          logP: logP || undefined,
        },
        excipients,
        manufacturingMethod: mfgMethod,
        processParameters: {},
        observedEvaluations: {
          particleSizeNm: obsParticleSize ? Number(obsParticleSize) : undefined,
          pdi: obsPdi ? Number(obsPdi) : undefined,
          zetaPotentialMv: obsZeta ? Number(obsZeta) : undefined,
          entrapmentEfficiencyPct: obsEe ? Number(obsEe) : undefined,
          dissolutionT80Min: obsDissT80 ? Number(obsDissT80) : undefined,
          observedAt: obsParticleSize || obsPdi || obsEe || obsDissT80 ? new Date().toISOString() : undefined,
        },
        stabilityCondition: stabilityCond,
        dataOrigin: obsParticleSize || obsEe ? 'User Lab Batch' : 'Template Draft',
      });
      onFormulationSaved(saved);
      setNotice(`Saved formulation batch ${saved.batchCode} (${saved.dosageForm}).`);
    } catch (err: any) {
      setError(err?.message || 'Could not save formulation batch.');
    }
  };

  // Handlers: Analytical
  const handleSaveAnalytical = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const saved = await researchDrugLabService.saveAnalyticalMethod({
        projectId,
        title: methodTitle,
        analyteName,
        instrument,
        stationaryPhaseOrCell: stationaryPhase,
        mobilePhaseOrMedium: mobilePhase,
        wavelengthOrMass,
        flowRate,
        ichQ2Parameters: {
          specificityCriterion: specificityCrit,
          linearityRange,
          r2Observed: obsR2 ? Number(obsR2) : undefined,
          accuracyRecoveryPctObserved: obsRecovery ? Number(obsRecovery) : undefined,
          precisionRsdPctObserved: obsRsd ? Number(obsRsd) : undefined,
          robustnessNotes: 'Track ±2% flow / ±2 nm wavelength verification during protocol validation.',
        },
        calibrationPoints: [],
        systemSuitability: {},
      });
      onAnalyticalSaved(saved);
      setNotice(`Saved analytical method "${saved.title}" (${saved.instrument}).`);
    } catch (err: any) {
      setError(err?.message || 'Could not save analytical method.');
    }
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* ==================================================== */}
      {/* VIEW 1: EXPERIMENTAL DESIGN / DoE LAB */}
      {/* ==================================================== */}
      {mode === 'doe' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-blue-600" />
                  Experimental Design (DoE) & QbD Matrix Generator
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Planned factor levels are algorithmically structured; observed responses strictly remain empty until benchtop measurements are entered.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenAI('Research Planner', {
                    doeMethod,
                    factors,
                    responses,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-semibold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Ask AI DoE Advisor
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Design Title
                </label>
                <input
                  type="text"
                  value={doeTitle}
                  onChange={(e) => setDoeTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Experimental Design Methodology
                </label>
                <select
                  value={doeMethod}
                  onChange={(e) => setDoeMethod(e.target.value as DoEDesignMethod)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  {DOE_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Factors Editor */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Independent Factors (CPPs / CMAs)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setFactors((prev) => [
                      ...prev,
                      {
                        id: `f-${Date.now()}`,
                        name: `Factor ${prev.length + 1}`,
                        unit: 'units',
                        lowLevel: 1,
                        centerLevel: 5,
                        highLevel: 10,
                      },
                    ])
                  }
                  className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Factor
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {factors.map((f, idx) => (
                  <div
                    key={f.id}
                    className="grid grid-cols-2 sm:grid-cols-6 gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs"
                  >
                    <input
                      value={f.name}
                      onChange={(e) =>
                        setFactors((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                      }
                      placeholder="Factor name"
                      className="sm:col-span-2 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <input
                      value={f.unit}
                      onChange={(e) =>
                        setFactors((prev) => prev.map((x, i) => (i === idx ? { ...x, unit: e.target.value } : x)))
                      }
                      placeholder="Unit"
                      className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <input
                      type="number"
                      step="any"
                      value={f.lowLevel}
                      onChange={(e) =>
                        setFactors((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, lowLevel: Number(e.target.value) } : x))
                        )
                      }
                      placeholder="Low (-1)"
                      className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                    />
                    <input
                      type="number"
                      step="any"
                      value={f.centerLevel}
                      onChange={(e) =>
                        setFactors((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, centerLevel: Number(e.target.value) } : x))
                        )
                      }
                      placeholder="Center (0)"
                      className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                    />
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="any"
                        value={f.highLevel}
                        onChange={(e) =>
                          setFactors((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, highLevel: Number(e.target.value) } : x))
                          )
                        }
                        placeholder="High (+1)"
                        className="w-full px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                      />
                      {factors.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setFactors((prev) => prev.filter((_, i) => i !== idx))}
                          className="px-2 py-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950 rounded cursor-pointer"
                          title="Remove factor"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Responses Editor */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Response Variables (CQAs)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setResponses((prev) => [
                      ...prev,
                      { id: `r-${Date.now()}`, name: `Response ${prev.length + 1}`, unit: '%', targetGoal: 'maximize' },
                    ])
                  }
                  className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Response
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {responses.map((r, idx) => (
                  <div
                    key={r.id}
                    className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs"
                  >
                    <input
                      value={r.name}
                      onChange={(e) =>
                        setResponses((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                      }
                      className="flex-1 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <input
                      value={r.unit}
                      onChange={(e) =>
                        setResponses((prev) => prev.map((x, i) => (i === idx ? { ...x, unit: e.target.value } : x)))
                      }
                      className="w-20 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <select
                      value={r.targetGoal}
                      onChange={(e) =>
                        setResponses((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, targetGoal: e.target.value as any } : x))
                        )
                      }
                      className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="maximize">Maximize</option>
                      <option value="minimize">Minimize</option>
                      <option value="target">Target</option>
                      <option value="in_range">In Range</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex flex-wrap items-center gap-2">
                {designs.length > 0 && (
                  <select
                    value={activeDesign?.id || ''}
                    onChange={(e) => setActiveDesign(designs.find((d) => d.id === e.target.value) || null)}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    {designs.map((d) => (
                      <option key={d.id} value={d.id}>
                        Saved: {d.title} ({d.runs.length} runs)
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <button
                type="button"
                disabled={doeSaving}
                onClick={handleGenerateDoE}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg transition cursor-pointer"
              >
                {doeSaving ? 'Generating...' : 'Generate Planned DoE Matrix'}
              </button>
            </div>
          </div>

          {activeDesign && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {activeDesign.title} · {activeDesign.method} ({activeDesign.runs.length} runs)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Blue columns = Planned factor settings. Amber columns = User-entered observed benchtop measurements.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const headers = [
                        'Run',
                        'Status',
                        ...activeDesign.factors.map((f) => `${f.name} (${f.unit}) [Planned]`),
                        ...activeDesign.responses.map((r) => `${r.name} (${r.unit}) [Observed]`),
                      ];
                      const rows = activeDesign.runs.map((run) => {
                        const row: Record<string, unknown> = { Run: run.runOrder, Status: run.runStatus };
                        activeDesign.factors.forEach((f) => {
                          row[`${f.name} (${f.unit}) [Planned]`] = run.factorValues[f.id];
                        });
                        activeDesign.responses.forEach((r) => {
                          row[`${r.name} (${r.unit}) [Observed]`] = run.observedResponses[r.id] ?? '';
                        });
                        return row;
                      });
                      researchDrugLabService.exportCsv(headers, rows, activeDesign.title);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Export Matrix CSV
                  </button>
                  <button
                    type="button"
                    disabled={doeSaving}
                    onClick={handleSaveObservedDoE}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Save Observed Results
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="p-2.5 font-semibold">Run</th>
                      <th className="p-2.5 font-semibold">Status</th>
                      {activeDesign.factors.map((f) => (
                        <th key={f.id} className="p-2.5 font-semibold text-blue-700 dark:text-blue-300">
                          {f.name} ({f.unit})
                          <span className="block text-[10px] font-normal text-slate-400">Planned Parameter</span>
                        </th>
                      ))}
                      {activeDesign.responses.map((r) => (
                        <th key={r.id} className="p-2.5 font-semibold text-amber-700 dark:text-amber-300">
                          {r.name} ({r.unit})
                          <span className="block text-[10px] font-normal text-slate-400">Observed Lab Result</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activeDesign.runs.map((run) => (
                      <tr key={run.runOrder} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="p-2.5 font-mono font-bold">#{run.runOrder}</td>
                        <td className="p-2.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              run.runStatus === 'completed'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {run.runStatus}
                          </span>
                        </td>
                        {activeDesign.factors.map((f) => (
                          <td key={f.id} className="p-2.5 font-mono">
                            {run.factorValues[f.id]}
                            <span className="text-[10px] text-slate-400 ml-1">({run.codedValues[f.id]})</span>
                          </td>
                        ))}
                        {activeDesign.responses.map((r) => (
                          <td key={r.id} className="p-2">
                            <input
                              type="number"
                              step="any"
                              placeholder="Enter observed..."
                              value={run.observedResponses[r.id] ?? ''}
                              onChange={(e) => handleUpdateObservedCell(run.runOrder, r.id, e.target.value)}
                              className="w-28 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================================================== */}
      {/* VIEW 2: FORMULATION & NANOTECHNOLOGY LAB (19 FORMS) */}
      {/* ==================================================== */}
      {mode === 'formulation' && (
        <div className="space-y-5">
          <form
            onSubmit={handleSaveFormulation}
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-teal-600" />
                  Formulation & Nanotechnology Lab (19 Dosage & Nanocarrier Systems)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Covers conventional dosage forms plus Liposomes, Nanoparticles, SLNs, NLCs, Microspheres, Sustained Release, Targeted, Transdermal, Ophthalmic & Inhalation systems.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenAI('Formulation Scientist', {
                    dosageForm,
                    apiName,
                    bcsClass,
                    excipients,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-semibold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> Ask Formulation AI
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Dosage / Nanocarrier Type</label>
                <select
                  value={dosageForm}
                  onChange={(e) => setDosageForm(e.target.value as FormulationTypeCategory)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {FORMULATION_FORMS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Batch Code</label>
                <input
                  value={batchCode}
                  onChange={(e) => setBatchCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Active Pharmaceutical Ingredient</label>
                <input
                  value={apiName}
                  onChange={(e) => setApiName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Dose / Load (mg)</label>
                <input
                  type="number"
                  step="any"
                  value={apiDoseMg}
                  onChange={(e) => setApiDoseMg(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Formulation Title</label>
                <input
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">BCS Classification</label>
                <select
                  value={bcsClass}
                  onChange={(e) => setBcsClass(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="Class I">Class I (High Sol / High Perm)</option>
                  <option value="Class II">Class II (Low Sol / High Perm)</option>
                  <option value="Class III">Class III (High Sol / Low Perm)</option>
                  <option value="Class IV">Class IV (Low Sol / Low Perm)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">LogP / Solubility (mg/mL)</label>
                <div className="flex gap-1.5">
                  <input
                    value={logP}
                    onChange={(e) => setLogP(e.target.value)}
                    placeholder="LogP"
                    className="w-1/2 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                  <input
                    value={solubilityMgMl}
                    onChange={(e) => setSolubilityMgMl(e.target.value)}
                    placeholder="mg/mL"
                    className="w-1/2 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Excipient Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-slate-500">
                  Excipient & Carrier Formula (% w/w)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setExcipients((prev) => [
                      ...prev,
                      { id: `ex-${Date.now()}`, name: 'New Excipient', functionRole: 'Modifier', percentW: 5 },
                    ])
                  }
                  className="text-blue-600 font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Excipient
                </button>
              </div>
              <div className="space-y-1.5">
                {excipients.map((ex, idx) => (
                  <div key={ex.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                    <input
                      value={ex.name}
                      onChange={(e) =>
                        setExcipients((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                      }
                      placeholder="Excipient name"
                      className="sm:col-span-4 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <input
                      value={ex.functionRole}
                      onChange={(e) =>
                        setExcipients((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, functionRole: e.target.value } : x))
                        )
                      }
                      placeholder="Functional role"
                      className="sm:col-span-4 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <input
                      type="number"
                      step="any"
                      value={ex.percentW}
                      onChange={(e) =>
                        setExcipients((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, percentW: Number(e.target.value) } : x))
                        )
                      }
                      placeholder="% w/w"
                      className="sm:col-span-2 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums"
                    />
                    <div className="sm:col-span-2 flex items-center gap-1">
                      <input
                        value={ex.grade || ''}
                        onChange={(e) =>
                          setExcipients((prev) => prev.map((x, i) => (i === idx ? { ...x, grade: e.target.value } : x)))
                        }
                        placeholder="Grade"
                        className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      />
                      {excipients.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setExcipients((prev) => prev.filter((_, i) => i !== idx))}
                          className="px-2 py-1 text-rose-600 cursor-pointer"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Observed Nanocarrier & QC Measurements */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
              <div className="font-bold text-slate-700 dark:text-slate-200">
                Observed Lab Characterization (Optional — Leave blank if formulation is a planned draft)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <input
                  type="number"
                  step="any"
                  value={obsParticleSize}
                  onChange={(e) => setObsParticleSize(e.target.value)}
                  placeholder="Particle Size (nm)"
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
                <input
                  type="number"
                  step="any"
                  value={obsPdi}
                  onChange={(e) => setObsPdi(e.target.value)}
                  placeholder="PDI (0.00–1.00)"
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
                <input
                  type="number"
                  step="any"
                  value={obsZeta}
                  onChange={(e) => setObsZeta(e.target.value)}
                  placeholder="Zeta Potential (mV)"
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
                <input
                  type="number"
                  step="any"
                  value={obsEe}
                  onChange={(e) => setObsEe(e.target.value)}
                  placeholder="Entrapment Eff. (%)"
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
                <input
                  type="number"
                  step="any"
                  value={obsDissT80}
                  onChange={(e) => setObsDissT80(e.target.value)}
                  placeholder="Dissolution T80 (min)"
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  value={mfgMethod}
                  onChange={(e) => setMfgMethod(e.target.value)}
                  placeholder="Manufacturing process method"
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  value={stabilityCond}
                  onChange={(e) => setStabilityCond(e.target.value)}
                  placeholder="ICH Stability Protocol"
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold rounded-lg transition cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Save Formulation Batch
              </button>
            </div>
          </form>

          {/* Saved Formulation Batches & Comparison */}
          {formulations.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-teal-600" />
                  Saved Batches & Side-by-Side Comparison ({formulations.length})
                </h4>
                <span className="text-[11px] text-slate-500">Select batches below to compare</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="p-2">Compare</th>
                      <th className="p-2">Batch</th>
                      <th className="p-2">Dosage Form</th>
                      <th className="p-2">API</th>
                      <th className="p-2">Origin</th>
                      <th className="p-2">Size (nm)</th>
                      <th className="p-2">PDI</th>
                      <th className="p-2">Zeta (mV)</th>
                      <th className="p-2">EE (%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {formulations.map((b) => (
                      <tr key={b.id}>
                        <td className="p-2">
                          <input
                            type="checkbox"
                            checked={compareIds.includes(b.id)}
                            onChange={() =>
                              setCompareIds((prev) =>
                                prev.includes(b.id) ? prev.filter((id) => id !== b.id) : [...prev, b.id]
                              )
                            }
                          />
                        </td>
                        <td className="p-2 font-mono font-bold">{b.batchCode}</td>
                        <td className="p-2">{b.dosageForm}</td>
                        <td className="p-2">
                          {b.apiName} ({b.apiDoseMg} mg)
                        </td>
                        <td className="p-2">{b.dataOrigin}</td>
                        <td className="p-2 font-mono">{b.observedEvaluations?.particleSizeNm ?? '—'}</td>
                        <td className="p-2 font-mono">{b.observedEvaluations?.pdi ?? '—'}</td>
                        <td className="p-2 font-mono">{b.observedEvaluations?.zetaPotentialMv ?? '—'}</td>
                        <td className="p-2 font-mono">{b.observedEvaluations?.entrapmentEfficiencyPct ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {compareIds.length >= 2 && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
                  <div className="font-bold text-slate-800 dark:text-slate-100">
                    Selected Batch Comparison ({compareIds.length} batches)
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {formulations
                      .filter((f) => compareIds.includes(f.id))
                      .map((f) => (
                        <div key={f.id} className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                          <div className="font-bold">{f.batchCode} · {f.dosageForm}</div>
                          <div className="text-slate-500">{f.manufacturingMethod}</div>
                          <div className="font-mono text-[11px] tabular-nums">
                            Excipients: {f.excipients.map((e) => `${e.name} (${e.percentW}%)`).join(', ')}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================================================== */}
      {/* VIEW 3: ANALYTICAL LAB & ICH Q2 PLANNER (12 INSTRUMENTS) */}
      {/* ==================================================== */}
      {mode === 'analytical' && (
        <div className="space-y-5">
          <form
            onSubmit={handleSaveAnalytical}
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Microscope className="w-4 h-4 text-indigo-600" />
                  Analytical Chemistry & ICH Q2(R2) Method Planner (12 Instruments)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Configure chromatographic, spectroscopic, thermal, diffraction, and nanoparticle sizing protocols with ICH Q2 validation tracking.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenAI('Formulation Scientist', {
                    instrument,
                    analyteName,
                    stationaryPhase,
                    mobilePhase,
                    linearityRange,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-semibold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> AI Method Troubleshooting
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Analytical Instrument</label>
                <select
                  value={instrument}
                  onChange={(e) => setInstrument(e.target.value as AnalyticalInstrumentType)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {INSTRUMENTS.map((inst) => (
                    <option key={inst} value={inst}>
                      {inst}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Method Title</label>
                <input
                  value={methodTitle}
                  onChange={(e) => setMethodTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Target Analyte</label>
                <input
                  value={analyteName}
                  onChange={(e) => setAnalyteName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <input
                value={stationaryPhase}
                onChange={(e) => setStationaryPhase(e.target.value)}
                placeholder="Column / Probe / Cell"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <input
                value={mobilePhase}
                onChange={(e) => setMobilePhase(e.target.value)}
                placeholder="Mobile Phase / Solvent"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <input
                value={wavelengthOrMass}
                onChange={(e) => setWavelengthOrMass(e.target.value)}
                placeholder="Detection (nm or m/z)"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <input
                value={flowRate}
                onChange={(e) => setFlowRate(e.target.value)}
                placeholder="Flow / Scan Rate"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="font-bold text-slate-700 dark:text-slate-200">
                ICH Q2 Validation Criteria & Observed Validation Metrics
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                <input
                  value={linearityRange}
                  onChange={(e) => setLinearityRange(e.target.value)}
                  placeholder="Linearity range"
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  value={specificityCrit}
                  onChange={(e) => setSpecificityCrit(e.target.value)}
                  placeholder="Specificity criterion"
                  className="sm:col-span-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="number"
                  step="any"
                  value={obsR2}
                  onChange={(e) => setObsR2(e.target.value)}
                  placeholder="Observed R²"
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
                <input
                  type="number"
                  step="any"
                  value={obsRecovery}
                  onChange={(e) => setObsRecovery(e.target.value)}
                  placeholder="Observed % Recovery"
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
                <input
                  type="number"
                  step="any"
                  value={obsRsd}
                  onChange={(e) => setObsRsd(e.target.value)}
                  placeholder="Observed % RSD"
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg transition cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Save Analytical Method
              </button>
            </div>
          </form>

          {analyticalMethods.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-2.5">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Beaker className="w-4 h-4 text-indigo-600" />
                Saved Analytical Protocols ({analyticalMethods.length})
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {analyticalMethods.map((m) => (
                  <div key={m.id} className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white">{m.title}</span>
                      <span className="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-mono text-[10px]">
                        {m.instrument}
                      </span>
                    </div>
                    <div className="text-slate-500">Analyte: {m.analyteName} · Range: {m.ichQ2Parameters.linearityRange}</div>
                    <div className="font-mono text-[11px] tabular-nums text-slate-700 dark:text-slate-300">
                      R²: {m.ichQ2Parameters.r2Observed ?? '—'} · Recovery: {m.ichQ2Parameters.accuracyRecoveryPctObserved ?? '—'}% · %RSD: {m.ichQ2Parameters.precisionRsdPctObserved ?? '—'}%
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
