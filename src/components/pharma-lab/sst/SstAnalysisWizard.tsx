import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Save,
  Settings2,
  ShieldAlert,
} from 'lucide-react';
import { calculateStandardPrep } from '../../../lib/hplcSstEngine';
import { EDUCATIONAL_SIMULATION_INJECTIONS } from '../../../data/hplcSstSeedData';
import type {
  SSTAnalysisRecord,
  SSTAnalysisType,
  SSTInstrumentConfig,
  SSTMethodRecord,
  SSTWidthConvention,
} from '../../../types/hplcSst';

interface Props {
  methods: SSTMethodRecord[];
  savedInstruments: SSTInstrumentConfig[];
  allowSimulations: boolean;
  isAuthenticated: boolean;
  userEmail?: string;
  onSaveInstrument: (inst: SSTInstrumentConfig) => Promise<void>;
  onCreateAnalysis: (payload: Partial<SSTAnalysisRecord>) => Promise<void>;
  onCancel: () => void;
}

const EMPTY_INSTRUMENT: SSTInstrumentConfig = {
  manufacturer: '',
  model: '',
  instrumentId: '',
  detectorType: 'UV-Vis / PDA',
  columnManufacturer: '',
  columnName: '',
  stationaryPhase: 'C18 (L1)',
  columnLengthMm: 250,
  internalDiameterMm: 4.6,
  particleSizeUm: 5,
  mobilePhase: '',
  flowRateMlMin: 1.0,
  columnTempC: 30,
  detectionWavelengthNm: 254,
  injectionVolumeUl: 20,
  runTimeMin: 10,
  elutionMode: 'isocratic',
  diluent: '',
  holdUpTimeMin: null,
};

function numOrNull(v: string): number | null {
  if (v.trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export const SstAnalysisWizard: React.FC<Props> = ({
  methods,
  savedInstruments,
  allowSimulations,
  isAuthenticated,
  userEmail,
  onSaveInstrument,
  onCreateAnalysis,
  onCancel,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Analysis Information
  const [title, setTitle] = useState('');
  const [productName, setProductName] = useState('');
  const [analyteName, setAnalyteName] = useState('');
  const [analysisDate, setAnalysisDate] = useState(new Date().toISOString().slice(0, 10));
  const [analyst, setAnalyst] = useState(userEmail || '');
  const [laboratoryName, setLaboratoryName] = useState('');
  const [analysisType, setAnalysisType] = useState<SSTAnalysisType>('actual');

  // Step 2: HPLC Instrument Configuration
  const [inst, setInst] = useState<SSTInstrumentConfig>({ ...EMPTY_INSTRUMENT });
  const [instSaving, setInstSaving] = useState(false);

  // Step 3: Standard Preparation (purity NEVER silently assumed 100%)
  const [stdName, setStdName] = useState('');
  const [stdLot, setStdLot] = useState('');
  const [purityStr, setPurityStr] = useState('');
  const [weightStr, setWeightStr] = useState('');
  const [volStr, setVolStr] = useState('');
  const [dfStr, setDfStr] = useState('1');
  const [solvent, setSolvent] = useState('');
  const [prepDate, setPrepDate] = useState(new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState('');

  // Step 4: Method & Criteria Selection
  const [selectedMethodDocId, setSelectedMethodDocId] = useState<string>('');
  const [resConv, setResConv] = useState<SSTWidthConvention>('baseline');
  const [platesConv, setPlatesConv] = useState<SSTWidthConvention>('half-height');
  const [reqReplicatesStr, setReqReplicatesStr] = useState('6');
  const [loadSimDataset, setLoadSimDataset] = useState(true);

  const selectedMethod = useMemo(
    () => methods.find((m) => m.id === selectedMethodDocId) || null,
    [methods, selectedMethodDocId]
  );

  const liveStdPrep = useMemo(
    () =>
      calculateStandardPrep({
        referenceStandardName: stdName,
        batchOrLot: stdLot,
        purityPercent: numOrNull(purityStr),
        weightMg: numOrNull(weightStr),
        finalVolumeMl: numOrNull(volStr),
        dilutionFactor: numOrNull(dfStr),
        solventOrDiluent: solvent,
        preparationDate: prepDate,
        expiryOrValidity: expiryDate,
      }),
    [stdName, stdLot, purityStr, weightStr, volStr, dfStr, solvent, prepDate, expiryDate]
  );

  const applySavedInstrument = (id: string) => {
    const found = savedInstruments.find((s) => s.id === id);
    if (found) setInst({ ...found });
  };

  const applyMethodPreset = (docId: string) => {
    setSelectedMethodDocId(docId);
    const m = methods.find((x) => x.id === docId);
    if (!m) return;
    setResConv(m.preferredResolutionConvention);
    setPlatesConv(m.preferredPlatesConvention);
    if (m.requiredReplicateCount) setReqReplicatesStr(String(m.requiredReplicateCount));
    if (!productName) setProductName(m.productName);
    if (!analyteName) setAnalyteName(m.analyteName);
    if (!title) setTitle(`${m.analyteName} SST — ${analysisType === 'simulation' ? 'Educational Run' : 'Analysis'}`);
    if (!inst.instrumentId) setInst({ ...m.instrumentConfig });
  };

  const handleSaveInst = async () => {
    setInstSaving(true);
    setError(null);
    try {
      await onSaveInstrument({ ...inst, label: `${inst.instrumentId || 'LC'} — ${inst.columnName || 'Column'}` });
    } catch (e: any) {
      setError(e?.message || 'Failed to save instrument config.');
    } finally {
      setInstSaving(false);
    }
  };

  const handleCreate = async () => {
    setError(null);
    if (!isAuthenticated) {
      setError('Sign in required to create and persist an SST analysis.');
      return;
    }
    if (!title.trim()) {
      setError('Enter an analysis title in Step 1.');
      setStep(1);
      return;
    }
    if (analysisType !== 'simulation' && selectedMethod?.isSimulationOnly) {
      setError('Educational-example methods cannot be applied silently to actual/uploaded analyses. Choose a controlled method or switch to Educational Simulation.');
      return;
    }

    setSaving(true);
    try {
      const isSim = analysisType === 'simulation';
      await onCreateAnalysis({
        title: title.trim(),
        productName: productName.trim(),
        analyteName: analyteName.trim(),
        methodId: selectedMethod?.methodId || 'CUSTOM-DRAFT',
        methodVersion: selectedMethod?.version || '1.0',
        methodTitle: selectedMethod?.title || 'Custom Method (Criteria Not Yet Assigned)',
        analysisDate,
        analyst: analyst.trim(),
        instrumentId: inst.instrumentId.trim(),
        laboratoryName: laboratoryName.trim(),
        analysisType,
        instrumentConfig: inst,
        standardPrep: liveStdPrep,
        requiredReplicateCount: numOrNull(reqReplicatesStr),
        resolutionConvention: resConv,
        platesConvention: platesConv,
        criteriaSnapshot: selectedMethod ? selectedMethod.criteria.map((c) => ({ ...c })) : [],
        injections: isSim && loadSimDataset ? EDUCATIONAL_SIMULATION_INJECTIONS.map((r) => ({ ...r })) : [],
        provenance: isSim && loadSimDataset
          ? [
              {
                originalFilename: 'RxScholar_Educational_Simulation_Dataset',
                importedAt: new Date().toISOString(),
                source: 'simulation',
                dataFormat: 'internal/educational-simulation',
                importedBy: analyst || 'learner',
                sha256Hash: 'educational-simulation-not-actual-data',
                rowCount: EDUCATIONAL_SIMULATION_INJECTIONS.length,
                immutableRawSnapshot: EDUCATIONAL_SIMULATION_INJECTIONS,
              },
            ]
          : [],
      });
    } catch (e: any) {
      setError(e?.message || 'Failed to create SST analysis.');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500';
  const labelCls = 'block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1';

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-teal-600" />
            Create New HPLC SST Analysis
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Guided 4-step setup preserving strict provenance separation (actual / uploaded / simulation).
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline"
        >
          Cancel
        </button>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { n: 1, label: '1. Analysis Info' },
          { n: 2, label: '2. HPLC Config' },
          { n: 3, label: '3. Standard Prep' },
          { n: 4, label: '4. Method & Criteria' },
        ].map((s) => (
          <button
            key={s.n}
            type="button"
            onClick={() => setStep(s.n as 1 | 2 | 3 | 4)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors text-left ${
              step === s.n
                ? 'bg-teal-600 text-white border-teal-600'
                : step > s.n
                ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800'
                : 'bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* STEP 1 */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {([
              { id: 'actual', title: 'Actual User-Entered Data', desc: 'Manually entered measurements from your laboratory run.' },
              { id: 'uploaded', title: 'Uploaded Data', desc: 'CSV / XLSX / JSON dataset imported with SHA-256 provenance.' },
              { id: 'simulation', title: 'Educational Simulation', desc: 'Clearly flagged training example; excluded from QC pass/fail KPIs.' },
            ] as const).map((opt) => {
              const disabled = opt.id === 'simulation' && !allowSimulations;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => setAnalysisType(opt.id)}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    analysisType === opt.id
                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-400'
                  } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <div className="text-xs font-bold text-slate-900 dark:text-white">{opt.title}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{opt.desc}</div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className={labelCls}>Analysis Title *</label>
              <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Metformin HCl RP-HPLC SST Run 01" />
            </div>
            <div>
              <label className={labelCls}>Analysis Date</label>
              <input type="date" className={inputCls} value={analysisDate} onChange={(e) => setAnalysisDate(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Product / Formulation</label>
              <input className={inputCls} value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="e.g., Metformin 500 mg Tablets" />
            </div>
            <div>
              <label className={labelCls}>Analyte</label>
              <input className={inputCls} value={analyteName} onChange={(e) => setAnalyteName(e.target.value)} placeholder="e.g., Metformin" />
            </div>
            <div>
              <label className={labelCls}>Analyst</label>
              <input className={inputCls} value={analyst} onChange={(e) => setAnalyst(e.target.value)} placeholder="Full name or email" />
            </div>
            <div>
              <label className={labelCls}>Laboratory / Department</label>
              <input className={inputCls} value={laboratoryName} onChange={(e) => setLaboratoryName(e.target.value)} placeholder="e.g., Analytical QC Lab 2" />
            </div>
          </div>
        </div>
      )}

      {/* STEP 2 */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-lg p-3">
            <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <Settings2 className="w-4 h-4 text-teal-600" />
              <span>Load reusable instrument config:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md"
                defaultValue=""
                onChange={(e) => applySavedInstrument(e.target.value)}
              >
                <option value="">Select saved config…</option>
                {savedInstruments.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label || s.instrumentId}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={instSaving || !isAuthenticated}
                onClick={handleSaveInst}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-teal-600 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {instSaving ? 'Saving…' : 'Save Config'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div><label className={labelCls}>Manufacturer</label><input className={inputCls} value={inst.manufacturer} onChange={(e) => setInst({ ...inst, manufacturer: e.target.value })} /></div>
            <div><label className={labelCls}>Model</label><input className={inputCls} value={inst.model} onChange={(e) => setInst({ ...inst, model: e.target.value })} /></div>
            <div><label className={labelCls}>Instrument ID</label><input className={inputCls} value={inst.instrumentId} onChange={(e) => setInst({ ...inst, instrumentId: e.target.value })} placeholder="LC-QC-01" /></div>
            <div><label className={labelCls}>Detector Type</label><input className={inputCls} value={inst.detectorType} onChange={(e) => setInst({ ...inst, detectorType: e.target.value })} /></div>
            <div><label className={labelCls}>Column Manufacturer</label><input className={inputCls} value={inst.columnManufacturer} onChange={(e) => setInst({ ...inst, columnManufacturer: e.target.value })} /></div>
            <div><label className={labelCls}>Column Name</label><input className={inputCls} value={inst.columnName} onChange={(e) => setInst({ ...inst, columnName: e.target.value })} /></div>
            <div><label className={labelCls}>Stationary Phase</label><input className={inputCls} value={inst.stationaryPhase} onChange={(e) => setInst({ ...inst, stationaryPhase: e.target.value })} /></div>
            <div>
              <label className={labelCls}>Elution Mode</label>
              <select className={inputCls} value={inst.elutionMode} onChange={(e) => setInst({ ...inst, elutionMode: e.target.value as 'isocratic' | 'gradient' })}>
                <option value="isocratic">Isocratic</option>
                <option value="gradient">Gradient</option>
              </select>
            </div>
            <div><label className={labelCls}>Column Length (mm)</label><input type="number" className={`${inputCls} font-mono`} value={inst.columnLengthMm ?? ''} onChange={(e) => setInst({ ...inst, columnLengthMm: numOrNull(e.target.value) })} /></div>
            <div><label className={labelCls}>Internal Diameter (mm)</label><input type="number" step="0.1" className={`${inputCls} font-mono`} value={inst.internalDiameterMm ?? ''} onChange={(e) => setInst({ ...inst, internalDiameterMm: numOrNull(e.target.value) })} /></div>
            <div><label className={labelCls}>Particle Size (µm)</label><input type="number" step="0.1" className={`${inputCls} font-mono`} value={inst.particleSizeUm ?? ''} onChange={(e) => setInst({ ...inst, particleSizeUm: numOrNull(e.target.value) })} /></div>
            <div><label className={labelCls}>Hold-up Time t0 (min, opt.)</label><input type="number" step="0.01" className={`${inputCls} font-mono`} value={inst.holdUpTimeMin ?? ''} onChange={(e) => setInst({ ...inst, holdUpTimeMin: numOrNull(e.target.value) })} placeholder="Needed for k' & α" /></div>
            <div className="sm:col-span-2"><label className={labelCls}>Mobile Phase</label><input className={inputCls} value={inst.mobilePhase} onChange={(e) => setInst({ ...inst, mobilePhase: e.target.value })} /></div>
            <div><label className={labelCls}>Flow Rate (mL/min)</label><input type="number" step="0.05" className={`${inputCls} font-mono`} value={inst.flowRateMlMin ?? ''} onChange={(e) => setInst({ ...inst, flowRateMlMin: numOrNull(e.target.value) })} /></div>
            <div><label className={labelCls}>Column Temp (°C)</label><input type="number" className={`${inputCls} font-mono`} value={inst.columnTempC ?? ''} onChange={(e) => setInst({ ...inst, columnTempC: numOrNull(e.target.value) })} /></div>
            <div><label className={labelCls}>Detection λ (nm)</label><input type="number" className={`${inputCls} font-mono`} value={inst.detectionWavelengthNm ?? ''} onChange={(e) => setInst({ ...inst, detectionWavelengthNm: numOrNull(e.target.value) })} /></div>
            <div><label className={labelCls}>Injection Vol (µL)</label><input type="number" className={`${inputCls} font-mono`} value={inst.injectionVolumeUl ?? ''} onChange={(e) => setInst({ ...inst, injectionVolumeUl: numOrNull(e.target.value) })} /></div>
            <div><label className={labelCls}>Run Time (min)</label><input type="number" className={`${inputCls} font-mono`} value={inst.runTimeMin ?? ''} onChange={(e) => setInst({ ...inst, runTimeMin: numOrNull(e.target.value) })} /></div>
            <div><label className={labelCls}>Diluent</label><input className={inputCls} value={inst.diluent} onChange={(e) => setInst({ ...inst, diluent: e.target.value })} /></div>
          </div>
        </div>
      )}

      {/* STEP 3 */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="p-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Standard purity/potency (%) is <strong>never</strong> silently assumed to be 100%. Enter the exact certified CoA potency to validate the preparation chain.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div><label className={labelCls}>Reference Standard Name</label><input className={inputCls} value={stdName} onChange={(e) => setStdName(e.target.value)} placeholder="e.g., Paracetamol WS" /></div>
            <div><label className={labelCls}>Batch / Lot Number</label><input className={inputCls} value={stdLot} onChange={(e) => setStdLot(e.target.value)} /></div>
            <div><label className={labelCls}>Certified Purity / Potency (%) *</label><input type="number" step="0.01" className={`${inputCls} font-mono`} value={purityStr} onChange={(e) => setPurityStr(e.target.value)} placeholder="e.g., 99.6" /></div>
            <div><label className={labelCls}>Weight Taken (mg) *</label><input type="number" step="0.01" className={`${inputCls} font-mono`} value={weightStr} onChange={(e) => setWeightStr(e.target.value)} placeholder="e.g., 50" /></div>
            <div><label className={labelCls}>Final Volume (mL) *</label><input type="number" step="0.1" className={`${inputCls} font-mono`} value={volStr} onChange={(e) => setVolStr(e.target.value)} placeholder="e.g., 100" /></div>
            <div><label className={labelCls}>Dilution Factor (≥ 1) *</label><input type="number" step="0.1" className={`${inputCls} font-mono`} value={dfStr} onChange={(e) => setDfStr(e.target.value)} /></div>
            <div><label className={labelCls}>Solvent / Diluent</label><input className={inputCls} value={solvent} onChange={(e) => setSolvent(e.target.value)} /></div>
            <div><label className={labelCls}>Preparation Date</label><input type="date" className={inputCls} value={prepDate} onChange={(e) => setPrepDate(e.target.value)} /></div>
            <div><label className={labelCls}>Expiry / Validity Date</label><input type="date" className={inputCls} value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} /></div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40">
            {liveStdPrep.validationErrors.length === 0 ? (
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  Valid Potency-Corrected Preparation Chain
                </div>
                <div className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white">
                  {liveStdPrep.calculatedConcUgMl?.toFixed(3)} µg/mL ({liveStdPrep.calculatedConcMgMl?.toFixed(5)} mg/mL)
                </div>
              </div>
            ) : (
              <ul className="space-y-1 text-xs text-rose-700 dark:text-rose-300 list-disc pl-4">
                {liveStdPrep.validationErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* STEP 4 */}
      {step === 4 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Method & Criteria Profile</label>
              <select
                className={inputCls}
                value={selectedMethodDocId}
                onChange={(e) => applyMethodPreset(e.target.value)}
              >
                <option value="">No method selected (criteria will be NOT EVALUATED)</option>
                {methods.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.methodId} v{m.version} — {m.title} [{m.approvalStatus}{m.isSimulationOnly ? ' · SIM' : ''}]
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Required Replicate Injections</label>
              <input type="number" min="2" className={`${inputCls} font-mono`} value={reqReplicatesStr} onChange={(e) => setReqReplicatesStr(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Resolution (Rs) Width Convention</label>
              <select className={inputCls} value={resConv} onChange={(e) => setResConv(e.target.value as SSTWidthConvention)}>
                <option value="baseline">Baseline tangent width (W): 2(tR2−tR1)/(W1+W2)</option>
                <option value="half-height">Half-height width (W0.5): 1.18(tR2−tR1)/(W0.5,1+W0.5,2)</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Theoretical Plates (N) Convention</label>
              <select className={inputCls} value={platesConv} onChange={(e) => setPlatesConv(e.target.value as SSTWidthConvention)}>
                <option value="baseline">Baseline tangent width (W): 16(tR/W)²</option>
                <option value="half-height">Half-height width (W0.5): 5.54(tR/W0.5)²</option>
              </select>
            </div>
          </div>

          {analysisType === 'simulation' && (
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 rounded-lg p-3 cursor-pointer">
              <input type="checkbox" checked={loadSimDataset} onChange={(e) => setLoadSimDataset(e.target.checked)} />
              Pre-populate with the 7-row educational simulation injection dataset (clearly flagged as SIMULATED).
            </label>
          )}

          {selectedMethod && (
            <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-3 space-y-2">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Snapshot of {selectedMethod.criteria.length} method criterion/criteria ({selectedMethod.sourceType})
              </div>
              <div className="text-[11px] text-slate-500">
                {selectedMethod.sourceReference}
              </div>
              {selectedMethod.isSimulationOnly && analysisType !== 'simulation' && (
                <div className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                  Warning: This is an educational-example method and cannot be applied to an actual/uploaded analysis.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Navigation Footer */}
      <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => (step === 1 ? onCancel() : setStep((step - 1) as 1 | 2 | 3 | 4))}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {step === 1 ? 'Back' : 'Previous'}
        </button>

        {step < 4 ? (
          <button
            type="button"
            onClick={() => setStep((step + 1) as 1 | 2 | 3 | 4)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-700"
          >
            Next Step
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={handleCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Creating…' : 'Create Analysis Workspace'}
          </button>
        )}
      </div>
    </div>
  );
};
