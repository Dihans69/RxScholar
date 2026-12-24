import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FileUp,
  FlaskConical,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { GcHptlcService, type Phase4Permissions } from '../../../services/gcHptlcService';
import { InteractiveChromatogramViewer } from '../chromatogram/InteractiveChromatogramViewer';
import {
  checkUnsupportedInstrumentFormat,
  extractAndValidateSignal,
  parseChromatogramFile,
} from '../../../lib/chromatogramImport';
import {
  DEFAULT_DETECTION_CONFIG,
  DEFAULT_PROCESSING_CONFIG,
} from '../../../lib/chromatogramEngine';
import {
  calculateCalibrationCurve,
  generateSimulatedGCChromatogram,
  quantifyUnknownSample,
} from '../../../lib/gcHptlcEngine';
import { exportGcCsv } from '../../../lib/gcHptlcExport';
import { formatFixed } from '../../../lib/pharmaCalcEngine';
import type {
  CalibrationPoint,
  GCCarrierGas,
  GCChromatogramRecord,
  GCDetectorType,
  GCInjectionMode,
  GCInjectionRole,
  GCInjectionRow,
  GCMethodRecord,
  GCOvenRampStep,
  GCSSTCriterion,
  Phase4BootstrapPayload,
  ReviewStatus,
  SuiteEvalStatus,
} from '../../../types/gcHptlc';

const STATUS_BADGE: Record<SuiteEvalStatus, string> = {
  PASS: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  FAIL: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
  'NOT EVALUATED': 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  'INSUFFICIENT DATA': 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  'MANUAL REVIEW': 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800',
  'PENDING APPROVAL': 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800',
};

const INJECTION_ROLES: GCInjectionRole[] = [
  'Blank',
  'Standard',
  'Replicate Standard',
  'Sample',
  'Replicate Sample',
  'Bracketing Standard',
  'Control Sample',
  'Wash',
  'Equilibration',
];

export type GcSubTab = 'methods' | 'injections' | 'viewer' | 'calibration' | 'sst';

interface GcWorkspaceProps {
  data: Phase4BootstrapPayload;
  permissions: Phase4Permissions;
  isAuthenticated: boolean;
  initialTab?: GcSubTab;
  onRefresh: () => Promise<void>;
  notify: (msg: string, kind?: 'ok' | 'err') => void;
}

export const GcWorkspace: React.FC<GcWorkspaceProps> = ({
  data,
  permissions,
  isAuthenticated,
  initialTab = 'viewer',
  onRefresh,
  notify,
}) => {
  const [tab, setTab] = useState<GcSubTab>(initialTab);
  const [busy, setBusy] = useState(false);

  // --- GC Method Form ---
  const [methodForm, setMethodForm] = useState({
    methodId: '',
    methodName: '',
    version: '1.0',
    detectorType: 'FID' as GCDetectorType,
    carrierGas: 'Helium' as GCCarrierGas,
    carrierFlowMlMin: '1.5',
    columnType: 'capillary' as 'capillary' | 'packed',
    stationaryPhase: 'DB-5 / 5% phenyl methylpolysiloxane',
    columnLengthM: '30',
    internalDiameterMm: '0.32',
    filmThicknessUm: '0.25',
    injectionMode: 'split' as GCInjectionMode,
    splitRatio: '20:1',
    injectionVolumeUl: '1.0',
    injectorTempC: '250',
    detectorTempC: '280',
    initialOvenTempC: '50',
    initialHoldMin: '2',
    runTimeMin: '15',
    solventDelayMin: '1.0',
    referenceSource: '',
    notes: '',
  });
  const [ramps, setRamps] = useState<GCOvenRampStep[]>([
    { id: 'r1', rateCPerMin: 10, targetTempC: 200, holdTimeMin: 2 },
  ]);

  // --- GC Injection Sequence Builder ---
  const [seqName, setSeqName] = useState('GC Residual Solvents Run Sequence');
  const [seqMethodDocId, setSeqMethodDocId] = useState(data.gcMethods[0]?.id || '');
  const [seqRows, setSeqRows] = useState<GCInjectionRow[]>([
    { id: 'i1', order: 1, role: 'Equilibration', sampleId: 'EQ-01', vialPosition: 'A1', injectionVolumeUl: 1, methodId: data.gcMethods[0]?.methodId || '', notes: '' },
    { id: 'i2', order: 2, role: 'Blank', sampleId: 'BLK-01', vialPosition: 'A2', injectionVolumeUl: 1, methodId: data.gcMethods[0]?.methodId || '', notes: '' },
    { id: 'i3', order: 3, role: 'Standard', sampleId: 'STD-01', vialPosition: 'A3', injectionVolumeUl: 1, methodId: data.gcMethods[0]?.methodId || '', notes: '' },
    { id: 'i4', order: 4, role: 'Sample', sampleId: 'SMP-01', vialPosition: 'A4', injectionVolumeUl: 1, methodId: data.gcMethods[0]?.methodId || '', notes: '' },
  ]);

  // --- GC Chromatogram Import & Viewer ---
  const [activeChrom, setActiveChrom] = useState<GCChromatogramRecord | null>(null);
  const [selectedPeakId, setSelectedPeakId] = useState<string | null>(null);
  const [importTitle, setImportTitle] = useState('');
  const [importMethodDocId, setImportMethodDocId] = useState(data.gcMethods[0]?.id || '');
  const [importDetector, setImportDetector] = useState<GCDetectorType>('FID');
  const [importCarrier, setImportCarrier] = useState<GCCarrierGas>('Helium');
  const [simPreset, setSimPreset] = useState<'residual-solvents' | 'fatty-acid-fame' | 'menthol-is'>('residual-solvents');
  const [baselineMethod, setBaselineMethod] = useState<'asls' | 'straight-line' | 'rolling-minimum' | 'polynomial'>('asls');
  const [smoothingMethod, setSmoothingMethod] = useState<'none' | 'savitzky-golay' | 'moving-average'>('savitzky-golay');

  // --- GC Quantitative Calibration ---
  const [calTitle, setCalTitle] = useState('GC Ethanol Calibration');
  const [calAnalyte, setCalAnalyte] = useState('Ethanol');
  const [calUnit, setCalUnit] = useState('µg/mL');
  const [calMode, setCalMode] = useState<'external' | 'internal'>('external');
  const [calReg, setCalReg] = useState<'linear' | 'weighted-1x' | 'weighted-1x2' | 'single-point'>('linear');
  const [calPoints, setCalPoints] = useState<CalibrationPoint[]>([
    { id: 'p1', levelLabel: 'L1', concentration: 10, unit: 'µg/mL', response: 1020, internalStdResponse: 5000, internalStdConc: 50, included: true },
    { id: 'p2', levelLabel: 'L2', concentration: 25, unit: 'µg/mL', response: 2510, internalStdResponse: 5010, internalStdConc: 50, included: true },
    { id: 'p3', levelLabel: 'L3', concentration: 50, unit: 'µg/mL', response: 4990, internalStdResponse: 4980, internalStdConc: 50, included: true },
    { id: 'p4', levelLabel: 'L4', concentration: 100, unit: 'µg/mL', response: 10040, internalStdResponse: 5020, internalStdConc: 50, included: true },
    { id: 'p5', levelLabel: 'L5', concentration: 150, unit: 'µg/mL', response: 14950, internalStdResponse: 4995, internalStdConc: 50, included: true },
  ]);
  const [sampleResp, setSampleResp] = useState('7600');
  const [sampleIsResp, setSampleIsResp] = useState('5000');
  const [sampleDf, setSampleDf] = useState('2');
  const [sampleExpected, setSampleExpected] = useState('');

  // --- GC SST ---
  const [sstTitle, setSstTitle] = useState('GC SST Evaluation Run');
  const [sstMethodId, setSstMethodId] = useState(data.gcMethods[0]?.id || '');
  const [sstChromIds, setSstChromIds] = useState<string[]>([]);
  const [sstAnalyteLabel, setSstAnalyteLabel] = useState('');
  const [critParam, setCritParam] = useState<GCSSTCriterion['parameter']>('resolution_baseline');
  const [critLabel, setCritLabel] = useState('Resolution (baseline W)');
  const [critOp, setCritOp] = useState<GCSSTCriterion['operator']>('gte');
  const [critMin, setCritMin] = useState('1.5');
  const [critMax, setCritMax] = useState('');
  const [critUnit, setCritUnit] = useState('');
  const [critSource, setCritSource] = useState('');

  const liveCal = useMemo(
    () => calculateCalibrationCurve({ mode: calMode, regressionType: calReg, points: calPoints }),
    [calMode, calReg, calPoints]
  );

  const liveSample = useMemo(
    () =>
      quantifyUnknownSample({
        calibration: liveCal,
        sampleLabel: 'Unknown Sample 1',
        sampleResponse: Number(sampleResp) || 0,
        internalStdResponse: calMode === 'internal' ? Number(sampleIsResp) || 0 : null,
        internalStdConc: calMode === 'internal' ? 50 : null,
        dilutionFactor: Number(sampleDf) || 1,
        unit: calUnit,
        expectedSpikedConc: sampleExpected ? Number(sampleExpected) : null,
      }),
    [liveCal, sampleResp, sampleIsResp, sampleDf, sampleExpected, calMode, calUnit]
  );

  const handleCreateMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return notify('Sign in to save GC methods.', 'err');
    setBusy(true);
    try {
      await GcHptlcService.createGcMethod({
        methodId: methodForm.methodId.trim(),
        methodName: methodForm.methodName.trim(),
        version: methodForm.version.trim() || '1.0',
        detectorType: methodForm.detectorType,
        carrierGas: methodForm.carrierGas,
        carrierFlowMlMin: methodForm.carrierFlowMlMin ? Number(methodForm.carrierFlowMlMin) : null,
        columnType: methodForm.columnType,
        stationaryPhase: methodForm.stationaryPhase,
        columnLengthM: methodForm.columnLengthM ? Number(methodForm.columnLengthM) : null,
        internalDiameterMm: methodForm.internalDiameterMm ? Number(methodForm.internalDiameterMm) : null,
        filmThicknessUm: methodForm.filmThicknessUm ? Number(methodForm.filmThicknessUm) : null,
        injectionMode: methodForm.injectionMode,
        splitRatio: methodForm.splitRatio,
        injectionVolumeUl: methodForm.injectionVolumeUl ? Number(methodForm.injectionVolumeUl) : null,
        injectorTempC: methodForm.injectorTempC ? Number(methodForm.injectorTempC) : null,
        detectorTempC: methodForm.detectorTempC ? Number(methodForm.detectorTempC) : null,
        initialOvenTempC: methodForm.initialOvenTempC ? Number(methodForm.initialOvenTempC) : null,
        initialHoldMin: methodForm.initialHoldMin ? Number(methodForm.initialHoldMin) : null,
        temperatureProgram: ramps,
        runTimeMin: methodForm.runTimeMin ? Number(methodForm.runTimeMin) : null,
        solventDelayMin: methodForm.solventDelayMin ? Number(methodForm.solventDelayMin) : null,
        referenceSource: methodForm.referenceSource,
        notes: methodForm.notes,
      });
      setMethodForm((p) => ({ ...p, methodId: '', methodName: '' }));
      await onRefresh();
      notify('Draft GC method saved.');
    } catch (err: any) {
      notify(err.message || 'Failed to save GC method.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSequence = async () => {
    if (!isAuthenticated) return notify('Sign in to save GC sequences.', 'err');
    setBusy(true);
    try {
      const m = data.gcMethods.find((x) => x.id === seqMethodDocId);
      await GcHptlcService.saveGcSequence({
        name: seqName,
        methodDocId: seqMethodDocId,
        methodCode: m?.methodId || '',
        injections: seqRows,
      });
      await onRefresh();
      notify('GC injection sequence saved.');
    } catch (err: any) {
      notify(err.message || 'Failed to save sequence.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleExportSeqCsv = () => {
    const header = 'Order,Role,Sample ID,Vial,Volume (uL),Method ID,Notes';
    const body = seqRows.map((r, i) =>
      [i + 1, r.role, r.sampleId, r.vialPosition, r.injectionVolumeUl ?? '', r.methodId, `"${(r.notes || '').replace(/"/g, '""')}"`].join(',')
    );
    const blob = new Blob([[header, ...body].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${seqName.replace(/[^a-z0-9-_]/gi, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isAuthenticated) return notify('Sign in to upload GC chromatogram data.', 'err');

    const unsupported = checkUnsupportedInstrumentFormat(file.name);
    if (unsupported) {
      return notify(unsupported, 'err');
    }

    setBusy(true);
    try {
      const buf = await file.arrayBuffer();
      const preview = await parseChromatogramFile(file.name, buf, file.size);
      const { points, report } = extractAndValidateSignal(
        preview.rows,
        preview.suggestedTimeColumn,
        preview.suggestedResponseColumn,
        'min'
      );
      if (points.length < 5) {
        return notify('Uploaded file has fewer than 5 valid numeric time/signal rows.', 'err');
      }
      const m = data.gcMethods.find((x) => x.id === importMethodDocId);
      const res = await GcHptlcService.createGcChromatogram({
        title: importTitle.trim() || file.name.replace(/\.[^.]+$/, ''),
        methodDocId: importMethodDocId || undefined,
        methodCode: m?.methodId || '',
        gcMetadata: {
          detectorType: importDetector,
          carrierGas: importCarrier,
          columnSummary: m ? `${m.stationaryPhase} (${m.columnLengthM ?? '?'}m × ${m.internalDiameterMm ?? '?'}mm)` : '',
          ovenProgramSummary: m ? `${m.initialOvenTempC ?? '?'}°C init, ${m.temperatureProgram.length} ramp(s)` : '',
          injectionMode: m?.injectionMode || 'split',
          splitRatio: m?.splitRatio || '',
          injectorTempC: m?.injectorTempC ?? null,
          detectorTempC: m?.detectorTempC ?? null,
        },
        rawPoints: points,
        validationReport: report,
        originalFilename: file.name,
        format: preview.format as GCChromatogramRecord['format'],
        rawTextContent: new TextDecoder().decode(new Uint8Array(buf)),
        isSimulation: false,
      });
      setActiveChrom(res.chromatogram);
      await onRefresh();
      notify(`Uploaded ${res.chromatogram.code} (${res.chromatogram.peaks.length} peaks detected).`);
    } catch (err: any) {
      notify(err.message || 'Failed to parse GC file.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadSimulation = async () => {
    if (!isAuthenticated) return notify('Sign in to generate and save a labeled GC simulation.', 'err');
    setBusy(true);
    try {
      const pts = generateSimulatedGCChromatogram(simPreset, Math.floor(Math.random() * 1000) + 1);
      const res = await GcHptlcService.createGcChromatogram({
        title: `SIMULATION: GC ${simPreset.replace(/-/g, ' ')}`,
        methodDocId: importMethodDocId || undefined,
        gcMetadata: {
          detectorType: 'FID',
          carrierGas: 'Helium',
          columnSummary: 'Educational capillary column simulation',
          ovenProgramSummary: 'Simulated ramp program',
          injectionMode: 'split',
          splitRatio: '20:1',
        },
        rawPoints: pts,
        originalFilename: `sim_gc_${simPreset}.json`,
        format: 'simulation',
        isSimulation: true,
      });
      setActiveChrom(res.chromatogram);
      await onRefresh();
      notify(`Generated labeled simulation ${res.chromatogram.code}.`);
    } catch (err: any) {
      notify(err.message || 'Failed to create GC simulation.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenChrom = async (id: string) => {
    setBusy(true);
    try {
      const res = await GcHptlcService.getGcChromatogram(id);
      setActiveChrom(res.chromatogram);
      setBaselineMethod((res.chromatogram.processingConfig.baseline.method as any) || 'asls');
      setSmoothingMethod((res.chromatogram.processingConfig.smoothingMethod as any) || 'savitzky-golay');
    } catch (err: any) {
      notify(err.message || 'Failed to load chromatogram.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleReprocess = async () => {
    if (!activeChrom) return;
    setBusy(true);
    try {
      const res = await GcHptlcService.reprocessGcChromatogram(activeChrom.id, {
        processingConfig: {
          ...DEFAULT_PROCESSING_CONFIG,
          smoothingMethod,
          baseline: { ...DEFAULT_PROCESSING_CONFIG.baseline, method: baselineMethod },
        },
        detectionConfig: DEFAULT_DETECTION_CONFIG,
      });
      setActiveChrom(res.chromatogram);
      await onRefresh();
      notify(`Reprocessed ${res.chromatogram.code} (v${res.chromatogram.processingVersion}, ${res.chromatogram.peaks.length} peaks).`);
    } catch (err: any) {
      notify(err.message || 'Reprocessing failed.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadCsv = (c: GCChromatogramRecord) => {
    const csv = exportGcCsv(c);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `${c.code}_peaks.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleSaveCalibration = async () => {
    if (!isAuthenticated) return notify('Sign in to save GC calibration records.', 'err');
    setBusy(true);
    try {
      await GcHptlcService.saveGcCalibration({
        title: calTitle,
        methodDocId: importMethodDocId || undefined,
        analyteName: calAnalyte,
        unit: calUnit,
        mode: calMode,
        regressionType: calReg,
        points: calPoints,
        samples: [
          {
            sampleLabel: 'Unknown Sample 1',
            sampleResponse: Number(sampleResp) || 0,
            internalStdResponse: calMode === 'internal' ? Number(sampleIsResp) || 0 : null,
            internalStdConc: calMode === 'internal' ? 50 : null,
            dilutionFactor: Number(sampleDf) || 1,
            expectedSpikedConc: sampleExpected ? Number(sampleExpected) : null,
          },
        ],
        isSimulation: false,
      });
      await onRefresh();
      notify('GC quantitative calibration saved.');
    } catch (err: any) {
      notify(err.message || 'Failed to save calibration.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCriterion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return notify('Sign in to define GC SST criteria.', 'err');
    if (!sstMethodId) return notify('Select a GC method first.', 'err');
    setBusy(true);
    try {
      await GcHptlcService.createGcCriterion({
        methodDocId: sstMethodId,
        methodVersion: data.gcMethods.find((m) => m.id === sstMethodId)?.version || '1.0',
        parameter: critParam,
        label: critLabel.trim() || critParam,
        operator: critOp,
        limitMin: critMin !== '' ? Number(critMin) : null,
        limitMax: critMax !== '' ? Number(critMax) : null,
        unit: critUnit.trim(),
        referenceSource: critSource.trim() || 'User-defined method SOP',
      });
      await onRefresh();
      notify('Draft GC SST criterion created (requires authorized approval before evaluation).');
    } catch (err: any) {
      notify(err.message || 'Failed to create criterion.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleRunSst = async () => {
    if (!isAuthenticated) return notify('Sign in to run GC SST evaluation.', 'err');
    if (!sstMethodId || sstChromIds.length === 0) {
      return notify('Select a GC method and at least one chromatogram.', 'err');
    }
    setBusy(true);
    try {
      const res = await GcHptlcService.runGcSst({
        title: sstTitle,
        methodDocId: sstMethodId,
        chromatogramIds: sstChromIds,
        analytePeakLabel: sstAnalyteLabel,
      });
      await onRefresh();
      notify(`GC SST ${res.analysis.code} evaluated: ${res.analysis.overallStatus}`);
    } catch (err: any) {
      notify(err.message || 'GC SST evaluation failed.', 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3">
        {(
          [
            ['viewer', 'GC Chromatogram Analyzer'],
            ['methods', 'GC Method Library'],
            ['injections', 'Injection Workspace'],
            ['calibration', 'Quantitative Calibration'],
            ['sst', 'GC System Suitability'],
          ] as Array<[GcSubTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              tab === id
                ? 'bg-cyan-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* --- GC CHROMATOGRAM ANALYZER --- */}
      {tab === 'viewer' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-4 space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileUp className="w-4 h-4 text-cyan-600" /> Import GC Signal (CSV/XLSX/TXT/JSON)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Proprietary vendor binaries (.d, .raw, .qgd, .lcd) are rejected cleanly with guidance to export open CSV/XLSX/TXT/JSON. Raw uploads are stored immutably with SHA-256 hash.
              </p>
              <input
                value={importTitle}
                onChange={(e) => setImportTitle(e.target.value)}
                placeholder="Analysis title (optional)"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={importDetector}
                  onChange={(e) => setImportDetector(e.target.value as GCDetectorType)}
                  className="px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {['FID', 'TCD', 'ECD', 'NPD', 'GC-MS', 'Other'].map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <select
                  value={importCarrier}
                  onChange={(e) => setImportCarrier(e.target.value as GCCarrierGas)}
                  className="px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {['Helium', 'Hydrogen', 'Nitrogen', 'Argon', 'Other'].map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <select
                value={importMethodDocId}
                onChange={(e) => setImportMethodDocId(e.target.value)}
                className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="">Link GC method (optional)</option>
                {data.gcMethods.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.methodId} — {m.methodName}{m.isEducationalExample ? ' [Example]' : ''}
                  </option>
                ))}
              </select>
              <label className="block w-full text-center px-3 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold cursor-pointer">
                Choose GC Data File
                <input type="file" accept=".csv,.xlsx,.xls,.txt,.tsv,.json,.d,.raw,.qgd,.lcd" className="hidden" onChange={handleFileUpload} disabled={busy} />
              </label>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Educational Simulation (Labeled Separately)
                </p>
                <div className="flex gap-2">
                  <select
                    value={simPreset}
                    onChange={(e) => setSimPreset(e.target.value as any)}
                    className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="residual-solvents">Residual Solvents (4 peaks)</option>
                    <option value="fatty-acid-fame">Fatty Acid FAME (4 peaks)</option>
                    <option value="menthol-is">Menthol + IS (2 peaks)</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleLoadSimulation}
                    disabled={busy}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                  >
                    Run Sim
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Saved GC Chromatograms ({data.gcChromatograms.length})</h3>
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {data.gcChromatograms.length === 0 && (
                  <p className="text-xs text-slate-500 py-3">No GC chromatograms uploaded yet.</p>
                )}
                {data.gcChromatograms.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => handleOpenChrom(c.id)}
                    className={`p-2.5 rounded-lg border cursor-pointer flex items-center justify-between gap-2 ${
                      activeChrom?.id === c.id
                        ? 'border-cyan-500 bg-cyan-50 dark:bg-cyan-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {c.code} · {c.title}
                      </p>
                      <p className="text-[10px] text-slate-500 font-mono">
                        {c.gcMetadata.detectorType} · {c.gcMetadata.carrierGas} · {c.peaks.length} peaks{c.isSimulation ? ' · SIMULATION' : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        await GcHptlcService.deleteGcChromatogram(c.id);
                        if (activeChrom?.id === c.id) setActiveChrom(null);
                        await onRefresh();
                        notify(`Archived ${c.code}.`);
                      }}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="xl:col-span-8 space-y-4">
            {activeChrom ? (
              <>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {activeChrom.code} — {activeChrom.title}
                      </h3>
                      <p className="text-[11px] font-mono text-slate-500">
                        {activeChrom.gcMetadata.detectorType} · {activeChrom.gcMetadata.carrierGas} · v{activeChrom.processingVersion} · SHA-256: {activeChrom.sha256Hash.slice(0, 12)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={baselineMethod}
                        onChange={(e) => setBaselineMethod(e.target.value as any)}
                        className="px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="asls">AsLS Baseline</option>
                        <option value="straight-line">Straight-Line</option>
                        <option value="rolling-minimum">Rolling Minimum</option>
                        <option value="polynomial">Polynomial</option>
                      </select>
                      <select
                        value={smoothingMethod}
                        onChange={(e) => setSmoothingMethod(e.target.value as any)}
                        className="px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="none">No Smoothing</option>
                        <option value="savitzky-golay">Savitzky–Golay</option>
                        <option value="moving-average">Moving Average</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleReprocess}
                        disabled={busy}
                        className="px-3 py-1 rounded bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" /> Reprocess
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadCsv(activeChrom)}
                        className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" /> CSV
                      </button>
                    </div>
                  </div>
                  <InteractiveChromatogramViewer
                    title={`${activeChrom.code} (${activeChrom.gcMetadata.detectorType})`}
                    subtitle={`${activeChrom.originalFilename} · ${activeChrom.peaks.length} peaks`}
                    rawPoints={activeChrom.rawPoints}
                    processedPoints={activeChrom.processedPoints}
                    baselinePoints={activeChrom.baselinePoints}
                    peaks={activeChrom.peaks}
                    selectedPeakId={selectedPeakId}
                    onSelectPeak={setSelectedPeakId}
                    responseUnit="Signal"
                    isSimulation={activeChrom.isSimulation}
                    height={360}
                    exportFilename={`${activeChrom.code}_gc`}
                  />
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Detected GC Peaks ({activeChrom.peaks.length}) — Retention time alone never confirms identity
                    </h4>
                  </div>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-1.5 pr-2">Peak</th>
                        <th className="py-1.5 pr-2">tR (min)</th>
                        <th className="py-1.5 pr-2">Height</th>
                        <th className="py-1.5 pr-2">Area</th>
                        <th className="py-1.5 pr-2">Area %</th>
                        <th className="py-1.5 pr-2">W (base)</th>
                        <th className="py-1.5 pr-2">W0.5</th>
                        <th className="py-1.5">S/N</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono tabular-nums">
                      {activeChrom.peaks.map((pk) => (
                        <tr
                          key={pk.id}
                          onClick={() => setSelectedPeakId(pk.id)}
                          className={`border-b border-slate-100 dark:border-slate-800/60 cursor-pointer ${
                            selectedPeakId === pk.id ? 'bg-cyan-50 dark:bg-cyan-950/30' : ''
                          }`}
                        >
                          <td className="py-1.5 pr-2 font-sans font-semibold">{pk.label}</td>
                          <td className="py-1.5 pr-2">{formatFixed(pk.retentionTimeMin, 3)}</td>
                          <td className="py-1.5 pr-2">{formatFixed(pk.peakHeight, 2)}</td>
                          <td className="py-1.5 pr-2">{formatFixed(pk.peakArea, 2)}</td>
                          <td className="py-1.5 pr-2">{formatFixed(pk.areaPercent, 2)}%</td>
                          <td className="py-1.5 pr-2">{pk.widthBaselineMin !== null ? formatFixed(pk.widthBaselineMin, 3) : '—'}</td>
                          <td className="py-1.5 pr-2">{pk.widthHalfHeightMin !== null ? formatFixed(pk.widthHalfHeightMin, 3) : '—'}</td>
                          <td className="py-1.5">{pk.signalToNoise !== null ? formatFixed(pk.signalToNoise, 1) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 text-center space-y-2">
                <FlaskConical className="w-8 h-8 mx-auto text-slate-400" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Select, upload, or simulate a GC chromatogram</p>
                <p className="text-xs text-slate-500">Reuses the Phase 3 interactive peak detection, baseline correction, and D3 chart engine.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- GC METHOD LIBRARY --- */}
      {tab === 'methods' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form onSubmit={handleCreateMethod} className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Create Versioned GC Method</h3>
            <div className="grid grid-cols-3 gap-2">
              <input required value={methodForm.methodId} onChange={(e) => setMethodForm((p) => ({ ...p, methodId: e.target.value }))} placeholder="Method ID" className="col-span-2 px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input value={methodForm.version} onChange={(e) => setMethodForm((p) => ({ ...p, version: e.target.value }))} placeholder="Ver" className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <input required value={methodForm.methodName} onChange={(e) => setMethodForm((p) => ({ ...p, methodName: e.target.value }))} placeholder="Method Name" className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <div className="grid grid-cols-3 gap-2">
              <select value={methodForm.detectorType} onChange={(e) => setMethodForm((p) => ({ ...p, detectorType: e.target.value as GCDetectorType }))} className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                {['FID', 'TCD', 'ECD', 'NPD', 'GC-MS', 'Other'].map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <select value={methodForm.carrierGas} onChange={(e) => setMethodForm((p) => ({ ...p, carrierGas: e.target.value as GCCarrierGas }))} className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                {['Helium', 'Hydrogen', 'Nitrogen', 'Argon', 'Other'].map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
              <select value={methodForm.injectionMode} onChange={(e) => setMethodForm((p) => ({ ...p, injectionMode: e.target.value as GCInjectionMode }))} className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                {['split', 'splitless', 'on-column', 'headspace', 'manual'].map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <input value={methodForm.stationaryPhase} onChange={(e) => setMethodForm((p) => ({ ...p, stationaryPhase: e.target.value }))} placeholder="Stationary phase" className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <div className="grid grid-cols-3 gap-2">
              <input value={methodForm.columnLengthM} onChange={(e) => setMethodForm((p) => ({ ...p, columnLengthM: e.target.value }))} placeholder="Len (m)" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input value={methodForm.internalDiameterMm} onChange={(e) => setMethodForm((p) => ({ ...p, internalDiameterMm: e.target.value }))} placeholder="ID (mm)" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input value={methodForm.filmThicknessUm} onChange={(e) => setMethodForm((p) => ({ ...p, filmThicknessUm: e.target.value }))} placeholder="Film (µm)" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input value={methodForm.injectorTempC} onChange={(e) => setMethodForm((p) => ({ ...p, injectorTempC: e.target.value }))} placeholder="Inj °C" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input value={methodForm.detectorTempC} onChange={(e) => setMethodForm((p) => ({ ...p, detectorTempC: e.target.value }))} placeholder="Det °C" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input value={methodForm.splitRatio} onChange={(e) => setMethodForm((p) => ({ ...p, splitRatio: e.target.value }))} placeholder="Split (20:1)" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <div className="space-y-1.5 border-t border-slate-200 dark:border-slate-800 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Oven Temperature Ramp Program</span>
                <button type="button" onClick={() => setRamps((r) => [...r, { id: `r${Date.now()}`, rateCPerMin: 15, targetTempC: 240, holdTimeMin: 2 }])} className="text-[11px] text-cyan-600 font-semibold">+ Add Ramp</button>
              </div>
              {ramps.map((r, i) => (
                <div key={r.id} className="grid grid-cols-4 gap-1.5 items-center text-xs">
                  <input type="number" value={r.rateCPerMin} onChange={(e) => setRamps((arr) => arr.map((x, j) => (j === i ? { ...x, rateCPerMin: Number(e.target.value) } : x)))} placeholder="°C/min" className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                  <input type="number" value={r.targetTempC} onChange={(e) => setRamps((arr) => arr.map((x, j) => (j === i ? { ...x, targetTempC: Number(e.target.value) } : x)))} placeholder="Target °C" className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                  <input type="number" value={r.holdTimeMin} onChange={(e) => setRamps((arr) => arr.map((x, j) => (j === i ? { ...x, holdTimeMin: Number(e.target.value) } : x)))} placeholder="Hold min" className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                  <button type="button" onClick={() => setRamps((arr) => arr.filter((_, j) => j !== i))} className="text-slate-400 hover:text-rose-600 justify-self-center"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
            <button type="submit" disabled={busy} className="w-full py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold">
              Save Draft GC Method
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {data.gcMethods.map((m: GCMethodRecord) => (
              <div key={m.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-cyan-600 dark:text-cyan-400">{m.methodId} v{m.version}</span>
                      <span className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${m.approvalStatus === 'Approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300'}`}>
                        {m.approvalStatus}
                      </span>
                      {m.isEducationalExample && (
                        <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                          Educational Example
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{m.methodName}</h4>
                  </div>
                  {(permissions.manageGCMethods || permissions.approveGCCriteria) && m.approvalStatus !== 'Approved' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await GcHptlcService.approveGcMethod(m.id, 'Approved');
                        await onRefresh();
                        notify(`Approved ${m.methodId}.`);
                      }}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3" /> Approve
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {m.detectorType} · {m.carrierGas} ({m.carrierFlowMlMin ?? '—'} mL/min) · {m.stationaryPhase} ({m.columnLengthM ?? '—'}m × {m.internalDiameterMm ?? '—'}mm × {m.filmThicknessUm ?? '—'}µm) · {m.injectionMode} ({m.splitRatio || '—'})
                </p>
                {m.referenceSource && <p className="text-[11px] text-slate-500 italic">{m.referenceSource}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* --- GC INJECTION WORKSPACE --- */}
      {tab === 'injections' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2 flex-1">
                <input value={seqName} onChange={(e) => setSeqName(e.target.value)} className="px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 w-64" placeholder="Sequence name" />
                <select value={seqMethodDocId} onChange={(e) => setSeqMethodDocId(e.target.value)} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="">Select method</option>
                  {data.gcMethods.map((m) => <option key={m.id} value={m.id}>{m.methodId}</option>)}
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setSeqRows((r) => [...r, { id: `i${Date.now()}`, order: r.length + 1, role: 'Sample', sampleId: `SMP-${r.length + 1}`, vialPosition: '', injectionVolumeUl: 1, methodId: '', notes: '' }])} className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"><Plus className="w-3 h-3" /> Add Row</button>
                <button type="button" onClick={handleExportSeqCsv} className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"><Download className="w-3 h-3" /> Export CSV</button>
                <button type="button" onClick={handleSaveSequence} disabled={busy} className="px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold">Save Sequence</button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-1.5 pr-2">#</th>
                    <th className="py-1.5 pr-2">Role</th>
                    <th className="py-1.5 pr-2">Sample ID</th>
                    <th className="py-1.5 pr-2">Vial</th>
                    <th className="py-1.5 pr-2">Vol (µL)</th>
                    <th className="py-1.5 pr-2">Notes</th>
                    <th className="py-1.5">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {seqRows.map((row, idx) => (
                    <tr key={row.id} className="border-b border-slate-100 dark:border-slate-800/60">
                      <td className="py-1.5 pr-2 font-mono">{idx + 1}</td>
                      <td className="py-1.5 pr-2">
                        <select value={row.role} onChange={(e) => setSeqRows((arr) => arr.map((x, j) => (j === idx ? { ...x, role: e.target.value as GCInjectionRole } : x)))} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                          {INJECTION_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </td>
                      <td className="py-1.5 pr-2"><input value={row.sampleId} onChange={(e) => setSeqRows((arr) => arr.map((x, j) => (j === idx ? { ...x, sampleId: e.target.value } : x)))} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 w-28" /></td>
                      <td className="py-1.5 pr-2"><input value={row.vialPosition} onChange={(e) => setSeqRows((arr) => arr.map((x, j) => (j === idx ? { ...x, vialPosition: e.target.value } : x)))} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 w-16" /></td>
                      <td className="py-1.5 pr-2"><input type="number" step="0.1" value={row.injectionVolumeUl ?? ''} onChange={(e) => setSeqRows((arr) => arr.map((x, j) => (j === idx ? { ...x, injectionVolumeUl: e.target.value === '' ? null : Number(e.target.value) } : x)))} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 w-16" /></td>
                      <td className="py-1.5 pr-2"><input value={row.notes} onChange={(e) => setSeqRows((arr) => arr.map((x, j) => (j === idx ? { ...x, notes: e.target.value } : x)))} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 w-40" /></td>
                      <td className="py-1.5 flex items-center gap-1">
                        <button type="button" disabled={idx === 0} onClick={() => setSeqRows((a) => { const n = [...a]; [n[idx - 1], n[idx]] = [n[idx], n[idx - 1]]; return n; })} className="p-1 text-slate-500 disabled:opacity-30"><ArrowUp className="w-3.5 h-3.5" /></button>
                        <button type="button" disabled={idx === seqRows.length - 1} onClick={() => setSeqRows((a) => { const n = [...a]; [n[idx + 1], n[idx]] = [n[idx], n[idx + 1]]; return n; })} className="p-1 text-slate-500 disabled:opacity-30"><ArrowDown className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={() => setSeqRows((a) => a.filter((_, j) => j !== idx))} className="p-1 text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.gcSequences.map((s) => (
              <div key={s.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">{s.name}</p>
                  <p className="text-[11px] text-slate-500">{s.methodCode || 'No method'} · {s.injections.length} injections</p>
                </div>
                <button type="button" onClick={async () => { await GcHptlcService.deleteGcSequence(s.id); await onRefresh(); }} className="text-slate-400 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* --- GC QUANTITATIVE CALIBRATION --- */}
      {tab === 'calibration' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">GC Calibration Curve Engine</h3>
              <button type="button" onClick={handleSaveCalibration} disabled={busy} className="px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold">Save Calibration</button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <input value={calTitle} onChange={(e) => setCalTitle(e.target.value)} placeholder="Title" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input value={calAnalyte} onChange={(e) => setCalAnalyte(e.target.value)} placeholder="Analyte" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <select value={calMode} onChange={(e) => setCalMode(e.target.value as any)} className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="external">External Standard</option>
                <option value="internal">Internal Standard (IS)</option>
              </select>
              <select value={calReg} onChange={(e) => setCalReg(e.target.value as any)} className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="linear">Linear (unweighted)</option>
                <option value="weighted-1x">Weighted 1/x</option>
                <option value="weighted-1x2">Weighted 1/x²</option>
                <option value="single-point">Single-Point</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-1.5 pr-2">Use</th>
                    <th className="py-1.5 pr-2">Level</th>
                    <th className="py-1.5 pr-2">Conc ({calUnit})</th>
                    <th className="py-1.5 pr-2">Area</th>
                    {calMode === 'internal' && <th className="py-1.5 pr-2">IS Area</th>}
                    <th className="py-1.5"></th>
                  </tr>
                </thead>
                <tbody className="font-mono">
                  {calPoints.map((pt, i) => (
                    <tr key={pt.id} className="border-b border-slate-100 dark:border-slate-800/60">
                      <td className="py-1 pr-2"><input type="checkbox" checked={pt.included} onChange={(e) => setCalPoints((a) => a.map((x, j) => (j === i ? { ...x, included: e.target.checked } : x)))} /></td>
                      <td className="py-1 pr-2"><input value={pt.levelLabel} onChange={(e) => setCalPoints((a) => a.map((x, j) => (j === i ? { ...x, levelLabel: e.target.value } : x)))} className="w-14 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></td>
                      <td className="py-1 pr-2"><input type="number" value={pt.concentration} onChange={(e) => setCalPoints((a) => a.map((x, j) => (j === i ? { ...x, concentration: Number(e.target.value) } : x)))} className="w-24 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></td>
                      <td className="py-1 pr-2"><input type="number" value={pt.response} onChange={(e) => setCalPoints((a) => a.map((x, j) => (j === i ? { ...x, response: Number(e.target.value) } : x)))} className="w-28 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></td>
                      {calMode === 'internal' && (
                        <td className="py-1 pr-2"><input type="number" value={pt.internalStdResponse ?? 0} onChange={(e) => setCalPoints((a) => a.map((x, j) => (j === i ? { ...x, internalStdResponse: Number(e.target.value) } : x)))} className="w-24 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></td>
                      )}
                      <td className="py-1"><button type="button" onClick={() => setCalPoints((a) => a.filter((_, j) => j !== i))} className="text-slate-400 hover:text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button type="button" onClick={() => setCalPoints((a) => [...a, { id: `p${Date.now()}`, levelLabel: `L${a.length + 1}`, concentration: 200, unit: calUnit, response: 20000, internalStdResponse: 5000, internalStdConc: 50, included: true }])} className="mt-2 text-xs font-semibold text-cyan-600">+ Add Calibration Level</button>
            </div>
          </div>

          <div className="xl:col-span-5 space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Regression Summary</p>
              <p className="text-sm font-mono font-bold text-slate-900 dark:text-white">{liveCal.equation}</p>
              <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                <div className="p-2 rounded bg-slate-50 dark:bg-slate-800"><span className="text-slate-500 block text-[10px]">R²</span>{liveCal.rSquared !== null ? formatFixed(liveCal.rSquared, 5) : '—'}</div>
                <div className="p-2 rounded bg-slate-50 dark:bg-slate-800"><span className="text-slate-500 block text-[10px]">r</span>{liveCal.correlationR !== null ? formatFixed(liveCal.correlationR, 5) : '—'}</div>
                <div className="p-2 rounded bg-slate-50 dark:bg-slate-800"><span className="text-slate-500 block text-[10px]">Range</span>{liveCal.minConc ?? '—'}–{liveCal.maxConc ?? '—'}</div>
              </div>
              {liveCal.warnings.map((w, i) => (
                <p key={i} className="text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-1.5"><AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />{w}</p>
              ))}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <p className="text-xs font-bold text-slate-900 dark:text-white">Quantify Unknown Sample</p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label>Peak Area<input type="number" value={sampleResp} onChange={(e) => setSampleResp(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></label>
                {calMode === 'internal' && (
                  <label>IS Area<input type="number" value={sampleIsResp} onChange={(e) => setSampleIsResp(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></label>
                )}
                <label>Dilution Factor<input type="number" value={sampleDf} onChange={(e) => setSampleDf(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></label>
                <label>Spiked Expected (opt)<input type="number" value={sampleExpected} onChange={(e) => setSampleExpected(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></label>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 font-mono text-xs space-y-1">
                <p>Raw Conc: <strong>{liveSample.rawCalculatedConc !== null ? `${formatFixed(liveSample.rawCalculatedConc, 4)} ${calUnit}` : '—'}</strong></p>
                <p>Dilution-Corrected: <strong>{liveSample.dilutionCorrectedConc !== null ? `${formatFixed(liveSample.dilutionCorrectedConc, 4)} ${calUnit}` : '—'}</strong></p>
                {liveSample.recoveryPercent !== null && <p>% Recovery: <strong>{formatFixed(liveSample.recoveryPercent, 2)}%</strong></p>}
                {liveSample.warnings.map((w, i) => <p key={i} className="text-rose-600 dark:text-rose-400 font-sans text-[11px]">{w}</p>)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- GC SYSTEM SUITABILITY --- */}
      {tab === 'sst' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-5 space-y-4">
            <form onSubmit={handleCreateCriterion} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-cyan-600" /> Method-Specific GC Criterion (No Universal Limits)
              </h3>
              <select value={sstMethodId} onChange={(e) => setSstMethodId(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="">Select GC method</option>
                {data.gcMethods.map((m) => <option key={m.id} value={m.id}>{m.methodId} — {m.methodName}</option>)}
              </select>
              <select value={critParam} onChange={(e) => setCritParam(e.target.value as any)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="resolution_baseline">Resolution (baseline W)</option>
                <option value="resolution_half_height">Resolution (half-height W0.5)</option>
                <option value="plates_baseline">Theoretical Plates (N, W)</option>
                <option value="plates_half_height">Theoretical Plates (N, W0.5)</option>
                <option value="tailing_factor">Tailing Factor (T)</option>
                <option value="area_rsd_pct">Peak Area %RSD</option>
                <option value="rt_rsd_pct">Retention Time %RSD</option>
                <option value="signal_to_noise">Signal-to-Noise (S/N)</option>
              </select>
              <input value={critLabel} onChange={(e) => setCritLabel(e.target.value)} placeholder="Criterion label" className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <div className="grid grid-cols-3 gap-2">
                <select value={critOp} onChange={(e) => setCritOp(e.target.value as any)} className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="gte">≥</option><option value="lte">≤</option><option value="between">Between</option>
                </select>
                <input value={critMin} onChange={(e) => setCritMin(e.target.value)} placeholder="Min / Limit" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                <input value={critMax} onChange={(e) => setCritMax(e.target.value)} placeholder="Max" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input value={critUnit} onChange={(e) => setCritUnit(e.target.value)} placeholder="Unit (e.g. %)" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                <input value={critSource} onChange={(e) => setCritSource(e.target.value)} placeholder="SOP / Reference source" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <button type="submit" disabled={busy} className="w-full py-1.5 rounded bg-slate-900 dark:bg-cyan-600 text-white text-xs font-semibold">Add Draft Criterion</button>
            </form>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Run GC SST Evaluation</h3>
              <input value={sstTitle} onChange={(e) => setSstTitle(e.target.value)} placeholder="Evaluation title" className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input value={sstAnalyteLabel} onChange={(e) => setSstAnalyteLabel(e.target.value)} placeholder="Target peak label (blank = largest peak)" className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <div className="max-h-40 overflow-y-auto space-y-1 border border-slate-200 dark:border-slate-800 rounded-lg p-2">
                {data.gcChromatograms.length === 0 && <p className="text-xs text-slate-500">Upload GC chromatograms first.</p>}
                {data.gcChromatograms.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={sstChromIds.includes(c.id)}
                      onChange={(e) =>
                        setSstChromIds((prev) =>
                          e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)
                        )
                      }
                    />
                    <span className="truncate">{c.code} · {c.title}{c.isSimulation ? ' [SIM]' : ''}</span>
                  </label>
                ))}
              </div>
              <button type="button" onClick={handleRunSst} disabled={busy} className="w-full py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold">Evaluate GC SST</button>
            </div>
          </div>

          <div className="xl:col-span-7 space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Configured GC Criteria ({data.gcCriteria.length})</h3>
              {data.gcCriteria.length === 0 && <p className="text-xs text-slate-500">No criteria defined yet. Unapproved criteria yield PENDING APPROVAL status.</p>}
              {data.gcCriteria.map((c) => (
                <div key={c.id} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{c.label} <span className="font-mono text-slate-500">({c.operator} {c.limitMin ?? ''}{c.limitMax ? `–${c.limitMax}` : ''} {c.unit})</span></p>
                    <p className="text-[10px] text-slate-500">{c.approvalStatus} · {c.referenceSource}</p>
                  </div>
                  {permissions.approveGCCriteria && c.approvalStatus !== 'Approved' && (
                    <button type="button" onClick={async () => { await GcHptlcService.approveGcCriterion(c.id); await onRefresh(); notify('Criterion approved.'); }} className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-semibold">Approve</button>
                  )}
                </div>
              ))}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">GC SST Evaluations ({data.gcSstAnalyses.length})</h3>
              {data.gcSstAnalyses.map((s) => (
                <div key={s.id} className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-mono font-bold text-slate-900 dark:text-white">{s.code} · {s.title}</span>
                      <span className="ml-2 text-[10px] text-slate-500 uppercase">{s.analysisType}</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${STATUS_BADGE[s.overallStatus]}`}>{s.overallStatus}</span>
                  </div>
                  {s.results.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                      {s.results.map((r) => (
                        <div key={r.criterionId} className="p-1.5 rounded bg-slate-50 dark:bg-slate-800 flex justify-between items-center">
                          <span>{r.label}: <strong className="font-mono">{r.formattedValue}</strong> ({r.limitText})</span>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${STATUS_BADGE[r.status]}`}>{r.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-slate-500">Review: <strong>{s.reviewStatus}</strong></span>
                    {permissions.reviewGCAnalyses && !s.isLocked && (
                      <div className="flex gap-1.5">
                        {(['Reviewed - Accepted', 'Reviewed - Returned', 'Rejected'] as ReviewStatus[]).map((dec) => (
                          <button key={dec} type="button" onClick={async () => { await GcHptlcService.reviewGcSst(s.id, dec, ''); await onRefresh(); notify(`${s.code} → ${dec}`); }} className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[10px] font-semibold">
                            {dec.replace('Reviewed - ', '')}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
