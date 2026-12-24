import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileUp,
  Image as ImageIcon,
  Layers,
  Plus,
  RotateCw,
  Save,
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
  calculateCalibrationCurve,
  calculateRfFromPlateCoords,
  generateSimulatedHPTLCDensitogram,
  quantifyUnknownSample,
} from '../../../lib/gcHptlcEngine';
import { formatFixed } from '../../../lib/pharmaCalcEngine';
import type {
  CalibrationPoint,
  HPTLCDensitogramRecord,
  HPTLCMethodRecord,
  HPTLCPlateRecord,
  HPTLCSpot,
  HPTLCSpotSource,
  HPTLCSSTCriterion,
  HPTLCSuitabilityCategory,
  HPTLCTrack,
  HPTLCVisualizationMode,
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

export type HptlcSubTab = 'plate-viewer' | 'densitometry' | 'methods' | 'calibration' | 'sst';

interface HptlcWorkspaceProps {
  data: Phase4BootstrapPayload;
  permissions: Phase4Permissions;
  isAuthenticated: boolean;
  initialTab?: HptlcSubTab;
  onRefresh: () => Promise<void>;
  notify: (msg: string, kind?: 'ok' | 'err') => void;
}

export const HptlcWorkspace: React.FC<HptlcWorkspaceProps> = ({
  data,
  permissions,
  isAuthenticated,
  initialTab = 'plate-viewer',
  onRefresh,
  notify,
}) => {
  const [tab, setTab] = useState<HptlcSubTab>(initialTab);
  const [busy, setBusy] = useState(false);

  // --- Plate Viewer State ---
  const [plateTitle, setPlateTitle] = useState('');
  const [plateViz, setPlateViz] = useState<HPTLCVisualizationMode>('UV-254');
  const [plateMethodId, setPlateMethodId] = useState(data.hptlcMethods[0]?.id || '');
  const [activePlate, setActivePlate] = useState<HPTLCPlateRecord | null>(null);
  const [toolMode, setToolMode] = useState<'none' | 'origin' | 'front' | 'track' | 'spot'>('spot');
  const [spotSource, setSpotSource] = useState<HPTLCSpotSource>('user-marked');
  const imgRef = useRef<HTMLImageElement | null>(null);

  // --- Densitometry State ---
  const [activeDens, setActiveDens] = useState<HPTLCDensitogramRecord | null>(null);
  const [densTitle, setDensTitle] = useState('');
  const [densTrackLabel, setDensTrackLabel] = useState('Track 1');
  const [densWavelength, setDensWavelength] = useState('425');
  const [densSimPreset, setDensSimPreset] = useState<'curcuminoids' | 'paracetamol-caffeine'>('curcuminoids');

  // --- Method Form ---
  const [mForm, setMForm] = useState({
    methodId: '',
    methodName: '',
    version: '1.0',
    stationaryPhase: 'Silica gel 60 F254',
    plateDimensionsMm: '200 x 100 mm',
    mobilePhaseComposition: '',
    chamberSaturationMin: '20',
    developmentDistanceMm: '80',
    applicationVolumeUl: '2.0',
    bandWidthMm: '8',
    detectionWavelengthNm: '254',
    scanningMode: 'absorbance' as HPTLCMethodRecord['scanningMode'],
    derivatizationReagent: '',
    referenceSource: '',
  });

  // --- HPTLC Calibration ---
  const [calTitle, setCalTitle] = useState('HPTLC Curcumin Calibration');
  const [calAnalyte, setCalAnalyte] = useState('Curcumin');
  const [calUnit, setCalUnit] = useState('ng/band');
  const [calBasis, setCalBasis] = useState<'peak_area' | 'peak_height'>('peak_area');
  const [calPoints, setCalPoints] = useState<CalibrationPoint[]>([
    { id: 'h1', levelLabel: 'B1', concentration: 200, unit: 'ng/band', response: 1450, included: true },
    { id: 'h2', levelLabel: 'B2', concentration: 400, unit: 'ng/band', response: 2890, included: true },
    { id: 'h3', levelLabel: 'B3', concentration: 600, unit: 'ng/band', response: 4310, included: true },
    { id: 'h4', levelLabel: 'B4', concentration: 800, unit: 'ng/band', response: 5720, included: true },
    { id: 'h5', levelLabel: 'B5', concentration: 1000, unit: 'ng/band', response: 7100, included: true },
  ]);
  const [smpResp, setSmpResp] = useState('4020');
  const [smpDf, setSmpDf] = useState('1');
  const [smpExp, setSmpExp] = useState('');

  // --- HPTLC Suitability ---
  const [sstTitle, setSstTitle] = useState('HPTLC Suitability Check');
  const [sstMethodId, setSstMethodId] = useState(data.hptlcMethods[0]?.id || '');
  const [sstPlateIds, setSstPlateIds] = useState<string[]>([]);
  const [sstDensIds, setSstDensIds] = useState<string[]>([]);
  const [sstCalR2, setSstCalR2] = useState('');
  const [critCat, setCritCat] = useState<HPTLCSuitabilityCategory>('plate-development');
  const [critParam, setCritParam] = useState<HPTLCSSTCriterion['parameter']>('rf_repeatability_sd');
  const [critLabel, setCritLabel] = useState('Rf Repeatability SD');
  const [critOp, setCritOp] = useState<HPTLCSSTCriterion['operator']>('lte');
  const [critMax, setCritMax] = useState('0.03');
  const [critMin, setCritMin] = useState('');

  const liveCal = useMemo(
    () => calculateCalibrationCurve({ mode: 'external', regressionType: 'linear', points: calPoints }),
    [calPoints]
  );
  const liveSample = useMemo(
    () =>
      quantifyUnknownSample({
        calibration: liveCal,
        sampleLabel: 'Sample Track',
        sampleResponse: Number(smpResp) || 0,
        dilutionFactor: Number(smpDf) || 1,
        unit: calUnit,
        expectedSpikedConc: smpExp ? Number(smpExp) : null,
      }),
    [liveCal, smpResp, smpDf, smpExp, calUnit]
  );

  // --- Plate Upload & Synthetic Educational Plate Generator ---
  const handlePlateUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isAuthenticated) return notify('Sign in to upload HPTLC plate images.', 'err');
    setBusy(true);
    try {
      const reader = new FileReader();
      const dataUrl: string = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const m = data.hptlcMethods.find((x) => x.id === plateMethodId);
      const res = await GcHptlcService.createHptlcPlate({
        title: plateTitle.trim() || file.name.replace(/\.[^.]+$/, ''),
        methodDocId: plateMethodId || undefined,
        methodCode: m?.methodId || '',
        visualizationMode: plateViz,
        originalFilename: file.name,
        mimeType: file.type || 'image/png',
        imageDataUrl: dataUrl,
        physicalDevelopmentDistanceCm: 8.0,
        isSimulation: false,
      });
      setActivePlate(res.plate);
      await onRefresh();
      notify(`Uploaded plate ${res.plate.code}. Original image preserved immutably.`);
    } catch (err: any) {
      notify(err.message || 'Plate upload failed.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateEducationalPlate = async () => {
    if (!isAuthenticated) return notify('Sign in to save an educational plate simulation.', 'err');
    setBusy(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 760;
      canvas.height = 420;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#0f2f2b';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      // Faint fluorescence grid texture
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      for (let x = 0; x < 760; x += 38) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 420); ctx.stroke();
      }
      const tracksX = [120, 230, 340, 450, 560, 650];
      const drawBand = (cx: number, y: number, color: string, w = 44, h = 14) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(cx - w / 2, y - h / 2, w, h, 5);
        ctx.fill();
      };
      tracksX.forEach((x, idx) => {
        // origin y ~ 361 (86%), front y ~ 59 (14%) -> span = 302
        drawBand(x, 361 - 0.28 * 302, 'rgba(250, 204, 21, 0.72)');
        drawBand(x, 361 - 0.44 * 302, 'rgba(251, 146, 60, 0.80)');
        if (idx !== 2) drawBand(x, 361 - 0.62 * 302, 'rgba(234, 179, 8, 0.92)');
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.font = '12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`T${idx + 1}`, x, 392);
      });
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('EDUCATIONAL SIMULATED HPTLC PLATE (NOT REAL SAMPLE DATA)', 18, 24);
      const dataUrl = canvas.toDataURL('image/png');
      const res = await GcHptlcService.createHptlcPlate({
        title: 'SIMULATION: Curcuminoids UV-366 Plate',
        methodDocId: plateMethodId || undefined,
        visualizationMode: 'UV-366',
        originalFilename: 'edu_sim_hptlc_plate.png',
        mimeType: 'image/png',
        imageDataUrl: dataUrl,
        physicalDevelopmentDistanceCm: 8.0,
        isSimulation: true,
      });
      setActivePlate(res.plate);
      await onRefresh();
      notify(`Created labeled simulated plate ${res.plate.code}.`);
    } catch (err: any) {
      notify(err.message || 'Simulation plate failed.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenPlate = async (id: string) => {
    setBusy(true);
    try {
      const res = await GcHptlcService.getHptlcPlate(id);
      setActivePlate(res.plate);
    } catch (err: any) {
      notify(err.message || 'Failed to load plate.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handlePlateCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!activePlate || toolMode === 'none') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));

    if (toolMode === 'origin') {
      setActivePlate({ ...activePlate, originLineYPercent: Number(yPct.toFixed(2)) });
      return;
    }
    if (toolMode === 'front') {
      setActivePlate({ ...activePlate, solventFrontYPercent: Number(yPct.toFixed(2)) });
      return;
    }
    if (toolMode === 'track') {
      const n = activePlate.tracks.length + 1;
      const newTrack: HPTLCTrack = {
        id: `trk_${Date.now()}`,
        trackNumber: n,
        label: `Track ${n}`,
        role: n === 1 ? 'standard' : 'sample',
        xPercent: Number(xPct.toFixed(2)),
        sampleName: '',
        applicationVolumeUl: 2,
        notes: '',
      };
      setActivePlate({ ...activePlate, tracks: [...activePlate.tracks, newTrack] });
      return;
    }
    if (toolMode === 'spot') {
      const rf = calculateRfFromPlateCoords({
        spotYPercent: yPct,
        originLineYPercent: activePlate.originLineYPercent,
        solventFrontYPercent: activePlate.solventFrontYPercent,
        physicalDevelopmentDistanceCm: activePlate.physicalDevelopmentDistanceCm,
      });
      // Nearest track if any
      const nearestTrack = [...activePlate.tracks].sort(
        (a, b) => Math.abs(a.xPercent - xPct) - Math.abs(b.xPercent - xPct)
      )[0];
      const newSpot: HPTLCSpot = {
        id: `spt_${Date.now()}`,
        trackId: nearestTrack?.id || '',
        label: `S${activePlate.spots.length + 1}`,
        yPercent: Number(yPct.toFixed(2)),
        radiusPercent: 2.2,
        compoundGuess: '',
        source: spotSource,
        colorHint: spotSource === 'manually-confirmed' ? '#10b981' : spotSource === 'ai-suggested' ? '#a855f7' : '#38bdf8',
        distanceFromOriginCm: rf.distanceFromOriginCm,
        solventFrontDistanceCm: rf.solventFrontDistanceCm,
        rfValue: rf.rfValue,
        rfStatus: rf.status,
        rfWarning: rf.warning,
        notes: '',
      };
      setActivePlate({ ...activePlate, spots: [...activePlate.spots, newSpot] });
    }
  };

  const handleSavePlateAnnotations = async () => {
    if (!activePlate) return;
    setBusy(true);
    try {
      const res = await GcHptlcService.updateHptlcPlate(activePlate.id, {
        title: activePlate.title,
        visualizationMode: activePlate.visualizationMode,
        viewSettings: activePlate.viewSettings,
        originLineYPercent: activePlate.originLineYPercent,
        solventFrontYPercent: activePlate.solventFrontYPercent,
        physicalDevelopmentDistanceCm: activePlate.physicalDevelopmentDistanceCm,
        tracks: activePlate.tracks,
        spots: activePlate.spots,
      });
      setActivePlate(res.plate);
      await onRefresh();
      notify(`Saved annotations & server-validated Rf values for ${res.plate.code}.`);
    } catch (err: any) {
      notify(err.message || 'Failed to save plate annotations.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleExportAnnotatedPlatePng = () => {
    if (!activePlate || !imgRef.current) return;
    const img = imgRef.current;
    const canvas = document.createElement('canvas');
    const w = img.naturalWidth || 760;
    const h = img.naturalHeight || 420;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.filter = `brightness(${activePlate.viewSettings.brightness}%) contrast(${activePlate.viewSettings.contrast}%)`;
    ctx.drawImage(img, 0, 0, w, h);
    ctx.filter = 'none';

    if (activePlate.originLineYPercent !== null) {
      const y = (activePlate.originLineYPercent / 100) * h;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 5]);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('ORIGIN', 10, y - 6);
    }
    if (activePlate.solventFrontYPercent !== null) {
      const y = (activePlate.solventFrontYPercent / 100) * h;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 5]);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('SOLVENT FRONT', 10, y + 16);
    }
    ctx.setLineDash([]);
    activePlate.tracks.forEach((tr) => {
      const x = (tr.xPercent / 100) * w;
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(tr.label, x - 20, h - 10);
    });
    activePlate.spots.forEach((sp, i) => {
      const tr = activePlate.tracks.find((t) => t.id === sp.trackId);
      const x = tr ? (tr.xPercent / 100) * w : ((i + 1) / (activePlate.spots.length + 1)) * w;
      const y = (sp.yPercent / 100) * h;
      ctx.strokeStyle = sp.colorHint || '#10b981';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`${sp.label}${sp.rfValue !== null ? ` Rf=${sp.rfValue.toFixed(2)}` : ''}`, x + 18, y + 4);
    });

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${activePlate.code}_annotated.png`;
    a.click();
  };

  // --- Densitogram Upload & Simulation ---
  const handleDensUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isAuthenticated) return notify('Sign in to upload densitogram data.', 'err');
    const unsupported = checkUnsupportedInstrumentFormat(file.name);
    if (unsupported) return notify(unsupported, 'err');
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
      const res = await GcHptlcService.createHptlcDensitogram({
        title: densTitle.trim() || file.name.replace(/\.[^.]+$/, ''),
        plateId: activePlate?.id,
        trackLabel: densTrackLabel,
        wavelengthNm: densWavelength ? Number(densWavelength) : null,
        responseMode: 'absorbance',
        xAxisType: Math.max(...points.map((p) => p.t)) <= 1.5 ? 'rf' : 'distance-mm',
        rawPoints: points,
        validationReport: report,
        originalFilename: file.name,
        format: preview.format as any,
        rawTextContent: new TextDecoder().decode(new Uint8Array(buf)),
        isSimulation: false,
      });
      setActiveDens(res.densitogram);
      await onRefresh();
      notify(`Uploaded densitogram ${res.densitogram.code}.`);
    } catch (err: any) {
      notify(err.message || 'Densitogram import failed.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleDensSim = async () => {
    if (!isAuthenticated) return notify('Sign in to run a simulated densitogram.', 'err');
    setBusy(true);
    try {
      const pts = generateSimulatedHPTLCDensitogram(densSimPreset, Math.floor(Math.random() * 1000) + 1);
      const res = await GcHptlcService.createHptlcDensitogram({
        title: `SIMULATION: HPTLC ${densSimPreset}`,
        trackLabel: densTrackLabel,
        wavelengthNm: densSimPreset === 'curcuminoids' ? 425 : 254,
        responseMode: 'absorbance',
        xAxisType: 'rf',
        rawPoints: pts,
        originalFilename: `sim_hptlc_${densSimPreset}.json`,
        format: 'simulation',
        isSimulation: true,
      });
      setActiveDens(res.densitogram);
      await onRefresh();
      notify(`Generated simulated densitogram ${res.densitogram.code}.`);
    } catch (err: any) {
      notify(err.message || 'Failed to generate densitogram simulation.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return notify('Sign in to save HPTLC methods.', 'err');
    setBusy(true);
    try {
      await GcHptlcService.createHptlcMethod({
        methodId: mForm.methodId.trim(),
        methodName: mForm.methodName.trim(),
        version: mForm.version.trim() || '1.0',
        stationaryPhase: mForm.stationaryPhase,
        plateDimensionsMm: mForm.plateDimensionsMm,
        mobilePhaseComposition: mForm.mobilePhaseComposition,
        chamberSaturationMin: mForm.chamberSaturationMin ? Number(mForm.chamberSaturationMin) : null,
        developmentDistanceMm: mForm.developmentDistanceMm ? Number(mForm.developmentDistanceMm) : null,
        applicationVolumeUl: mForm.applicationVolumeUl ? Number(mForm.applicationVolumeUl) : null,
        bandWidthMm: mForm.bandWidthMm ? Number(mForm.bandWidthMm) : null,
        detectionWavelengthNm: mForm.detectionWavelengthNm ? Number(mForm.detectionWavelengthNm) : null,
        scanningMode: mForm.scanningMode,
        derivatizationReagent: mForm.derivatizationReagent,
        referenceSource: mForm.referenceSource,
      });
      setMForm((p) => ({ ...p, methodId: '', methodName: '' }));
      await onRefresh();
      notify('Draft HPTLC method saved.');
    } catch (err: any) {
      notify(err.message || 'Failed to save HPTLC method.', 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3">
        {(
          [
            ['plate-viewer', 'Plate & Image Viewer (Rf)'],
            ['densitometry', 'Densitometry & Peaks'],
            ['methods', 'HPTLC Method Library'],
            ['calibration', 'Quantitative Calibration'],
            ['sst', 'HPTLC Suitability (4 Categories)'],
          ] as Array<[HptlcSubTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              tab === id
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* --- HPTLC PLATE VIEWER --- */}
      {tab === 'plate-viewer' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-4 space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-emerald-600" /> Upload HPTLC Plate Image
              </h3>
              <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-2">
                Photographs are qualitative visual aids only and do NOT substitute for calibrated quantitative densitometry. Originals are preserved immutably.
              </p>
              <input value={plateTitle} onChange={(e) => setPlateTitle(e.target.value)} placeholder="Plate title" className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <div className="grid grid-cols-2 gap-2">
                <select value={plateViz} onChange={(e) => setPlateViz(e.target.value as HPTLCVisualizationMode)} className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="UV-254">UV 254 nm</option>
                  <option value="UV-366">UV 366 nm</option>
                  <option value="Visible">Visible</option>
                  <option value="Derivatized">Derivatized</option>
                </select>
                <select value={plateMethodId} onChange={(e) => setPlateMethodId(e.target.value)} className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="">Link method</option>
                  {data.hptlcMethods.map((m) => <option key={m.id} value={m.id}>{m.methodId}</option>)}
                </select>
              </div>
              <label className="block w-full text-center px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer">
                Upload PNG / JPG / TIFF
                <input type="file" accept=".png,.jpg,.jpeg,.tif,.tiff" className="hidden" onChange={handlePlateUpload} disabled={busy} />
              </label>
              <button type="button" onClick={handleGenerateEducationalPlate} disabled={busy} className="w-full py-1.5 rounded-lg border border-amber-400 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-xs font-semibold">
                Load Labeled Educational Simulated Plate
              </button>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Saved Plates ({data.hptlcPlates.length})</h3>
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {data.hptlcPlates.map((p) => (
                  <div key={p.id} onClick={() => handleOpenPlate(p.id)} className={`p-2 rounded-lg border cursor-pointer flex items-center justify-between ${activePlate?.id === p.id ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30' : 'border-slate-200 dark:border-slate-800'}`}>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{p.code} · {p.title}</p>
                      <p className="text-[10px] text-slate-500 font-mono">{p.visualizationMode} · {p.spots.length} spots{p.isSimulation ? ' · SIM' : ''}</p>
                    </div>
                    <button type="button" onClick={async (e) => { e.stopPropagation(); await GcHptlcService.deleteHptlcPlate(p.id); if (activePlate?.id === p.id) setActivePlate(null); await onRefresh(); }} className="text-slate-400 hover:text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="xl:col-span-8 space-y-4">
            {activePlate ? (
              <>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{activePlate.code} — {activePlate.title}</h3>
                      <p className="text-[11px] font-mono text-slate-500">Original SHA-256: {activePlate.sha256Hash.slice(0, 12)} · Mode: {activePlate.visualizationMode}{activePlate.isSimulation ? ' · SIMULATION' : ''}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" onClick={handleExportAnnotatedPlatePng} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"><Download className="w-3 h-3" /> Export PNG</button>
                      <button type="button" onClick={handleSavePlateAnnotations} disabled={busy} className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"><Save className="w-3 h-3" /> Save Annotations</button>
                    </div>
                  </div>

                  {/* Tool & Non-destructive Image Controls */}
                  <div className="flex flex-wrap items-center gap-2 text-xs bg-slate-50 dark:bg-slate-800/60 p-2 rounded-lg">
                    {(['origin', 'front', 'track', 'spot', 'none'] as const).map((mode) => (
                      <button key={mode} type="button" onClick={() => setToolMode(mode)} className={`px-2.5 py-1 rounded font-semibold capitalize ${toolMode === mode ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700'}`}>
                        {mode === 'origin' ? 'Set Origin' : mode === 'front' ? 'Set Front' : mode === 'track' ? '+ Track' : mode === 'spot' ? '+ Spot' : 'Inspect'}
                      </button>
                    ))}
                    <select value={spotSource} onChange={(e) => setSpotSource(e.target.value as HPTLCSpotSource)} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]">
                      <option value="user-marked">User-marked</option>
                      <option value="manually-confirmed">Manually confirmed</option>
                      <option value="auto-detected">Auto-detected</option>
                      <option value="ai-suggested">AI-suggested</option>
                    </select>
                    <label className="flex items-center gap-1 ml-auto text-[11px]">
                      Dev dist (cm)
                      <input type="number" step="0.1" value={activePlate.physicalDevelopmentDistanceCm ?? ''} onChange={(e) => setActivePlate({ ...activePlate, physicalDevelopmentDistanceCm: e.target.value ? Number(e.target.value) : null })} className="w-14 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-3 text-[11px] text-slate-600 dark:text-slate-300">
                    <label className="flex items-center gap-2">Brightness ({activePlate.viewSettings.brightness}%)<input type="range" min={40} max={200} value={activePlate.viewSettings.brightness} onChange={(e) => setActivePlate({ ...activePlate, viewSettings: { ...activePlate.viewSettings, brightness: Number(e.target.value) } })} className="flex-1" /></label>
                    <label className="flex items-center gap-2">Contrast ({activePlate.viewSettings.contrast}%)<input type="range" min={40} max={200} value={activePlate.viewSettings.contrast} onChange={(e) => setActivePlate({ ...activePlate, viewSettings: { ...activePlate.viewSettings, contrast: Number(e.target.value) } })} className="flex-1" /></label>
                    <button type="button" onClick={() => setActivePlate({ ...activePlate, viewSettings: { ...activePlate.viewSettings, rotationDeg: (activePlate.viewSettings.rotationDeg + 90) % 360 } })} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 flex items-center justify-center gap-1"><RotateCw className="w-3 h-3" /> Rotate ({activePlate.viewSettings.rotationDeg}°)</button>
                  </div>

                  {/* Interactive Plate Surface */}
                  <div className="relative overflow-hidden rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-950 select-none cursor-crosshair" onClick={handlePlateCanvasClick}>
                    {activePlate.imageDataUrl ? (
                      <img
                        ref={imgRef}
                        src={activePlate.imageDataUrl}
                        alt={activePlate.title}
                        className="w-full block"
                        style={{
                          filter: `brightness(${activePlate.viewSettings.brightness}%) contrast(${activePlate.viewSettings.contrast}%)`,
                          transform: `rotate(${activePlate.viewSettings.rotationDeg}deg)`,
                        }}
                      />
                    ) : (
                      <div className="h-64 flex items-center justify-center text-slate-400 text-xs">Image unavailable</div>
                    )}

                    {/* Origin line */}
                    {activePlate.originLineYPercent !== null && (
                      <div className="absolute left-0 right-0 border-t-2 border-dashed border-sky-400 pointer-events-none" style={{ top: `${activePlate.originLineYPercent}%` }}>
                        <span className="bg-sky-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-r">ORIGIN</span>
                      </div>
                    )}
                    {/* Solvent front line */}
                    {activePlate.solventFrontYPercent !== null && (
                      <div className="absolute left-0 right-0 border-t-2 border-dashed border-amber-400 pointer-events-none" style={{ top: `${activePlate.solventFrontYPercent}%` }}>
                        <span className="bg-amber-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-r">SOLVENT FRONT</span>
                      </div>
                    )}
                    {/* Tracks */}
                    {activePlate.tracks.map((tr) => (
                      <div key={tr.id} className="absolute top-0 bottom-0 border-l border-white/40 pointer-events-none" style={{ left: `${tr.xPercent}%` }}>
                        <span className="absolute bottom-1 -translate-x-1/2 bg-black/70 text-white text-[9px] px-1 rounded">{tr.label}</span>
                      </div>
                    ))}
                    {/* Spots */}
                    {activePlate.spots.map((sp, i) => {
                      const tr = activePlate.tracks.find((t) => t.id === sp.trackId);
                      const leftPct = tr ? tr.xPercent : ((i + 1) / (activePlate.spots.length + 1)) * 100;
                      return (
                        <div key={sp.id} className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none" style={{ left: `${leftPct}%`, top: `${sp.yPercent}%` }}>
                          <div className="w-6 h-6 rounded-full border-2" style={{ borderColor: sp.colorHint }} />
                          <span className="absolute left-7 top-0 bg-black/80 text-white font-mono text-[9px] px-1 py-0.5 rounded whitespace-nowrap">
                            {sp.label}{sp.rfValue !== null ? ` Rf=${sp.rfValue.toFixed(2)}` : ''}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Rf Data Table */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
                    Marked Spots & Exact Rf Table (Rf = d_spot / d_front) — Never claim identity from Rf alone
                  </h4>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-1.5 pr-2">Spot</th>
                        <th className="py-1.5 pr-2">Source</th>
                        <th className="py-1.5 pr-2">d_spot (cm)</th>
                        <th className="py-1.5 pr-2">d_front (cm)</th>
                        <th className="py-1.5 pr-2">Rf</th>
                        <th className="py-1.5 pr-2">Status</th>
                        <th className="py-1.5"></th>
                      </tr>
                    </thead>
                    <tbody className="font-mono tabular-nums">
                      {activePlate.spots.map((sp) => (
                        <tr key={sp.id} className="border-b border-slate-100 dark:border-slate-800/60">
                          <td className="py-1.5 pr-2 font-sans font-semibold">{sp.label}</td>
                          <td className="py-1.5 pr-2 font-sans text-[11px]">{sp.source}</td>
                          <td className="py-1.5 pr-2">{sp.distanceFromOriginCm !== null ? formatFixed(sp.distanceFromOriginCm, 2) : '—'}</td>
                          <td className="py-1.5 pr-2">{sp.solventFrontDistanceCm !== null ? formatFixed(sp.solventFrontDistanceCm, 2) : '—'}</td>
                          <td className="py-1.5 pr-2 font-bold">{sp.rfValue !== null ? formatFixed(sp.rfValue, 3) : '—'}</td>
                          <td className="py-1.5 pr-2 font-sans text-[10px]">{sp.rfStatus}{sp.rfWarning ? ` — ${sp.rfWarning}` : ''}</td>
                          <td className="py-1.5"><button type="button" onClick={() => setActivePlate({ ...activePlate, spots: activePlate.spots.filter((x) => x.id !== sp.id) })} className="text-slate-400 hover:text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 text-center space-y-2">
                <Layers className="w-8 h-8 mx-auto text-slate-400" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Upload or simulate an HPTLC plate</p>
                <p className="text-xs text-slate-500">Mark Origin, Solvent Front, Tracks, and Spots with non-destructive adjustments and exact Rf calculation.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- HPTLC DENSITOMETRY --- */}
      {tab === 'densitometry' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-4 space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2"><FileUp className="w-4 h-4 text-emerald-600" /> Import Densitogram Data</h3>
              <input value={densTitle} onChange={(e) => setDensTitle(e.target.value)} placeholder="Densitogram title" className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <div className="grid grid-cols-2 gap-2">
                <input value={densTrackLabel} onChange={(e) => setDensTrackLabel(e.target.value)} placeholder="Track label" className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                <input value={densWavelength} onChange={(e) => setDensWavelength(e.target.value)} placeholder="λ (nm)" className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <label className="block w-full text-center px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer">
                Choose CSV / XLSX / TXT / JSON
                <input type="file" accept=".csv,.xlsx,.xls,.txt,.tsv,.json" className="hidden" onChange={handleDensUpload} disabled={busy} />
              </label>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex gap-2">
                <select value={densSimPreset} onChange={(e) => setDensSimPreset(e.target.value as any)} className="flex-1 px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="curcuminoids">Curcuminoids (3 peaks)</option>
                  <option value="paracetamol-caffeine">Paracetamol + Caffeine</option>
                </select>
                <button type="button" onClick={handleDensSim} disabled={busy} className="px-3 py-1.5 rounded bg-amber-600 text-white text-xs font-semibold">Run Sim</button>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1.5 max-h-64 overflow-y-auto">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Saved Densitograms ({data.hptlcDensitograms.length})</h3>
              {data.hptlcDensitograms.map((d) => (
                <div key={d.id} onClick={async () => { const res = await GcHptlcService.getHptlcDensitogram(d.id); setActiveDens(res.densitogram); }} className={`p-2 rounded border cursor-pointer flex items-center justify-between ${activeDens?.id === d.id ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30' : 'border-slate-200 dark:border-slate-800'}`}>
                  <div className="min-w-0"><p className="text-xs font-semibold truncate">{d.code} · {d.title}</p><p className="text-[10px] font-mono text-slate-500">{d.trackLabel} · {d.peaks.length} peaks{d.isSimulation ? ' · SIM' : ''}</p></div>
                  <button type="button" onClick={async (e) => { e.stopPropagation(); await GcHptlcService.deleteHptlcDensitogram(d.id); if (activeDens?.id === d.id) setActiveDens(null); await onRefresh(); }} className="text-slate-400 hover:text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          </div>

          <div className="xl:col-span-8">
            {activeDens ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                <InteractiveChromatogramViewer
                  title={`${activeDens.code} — ${activeDens.title}`}
                  subtitle={`${activeDens.trackLabel} · ${activeDens.wavelengthNm ?? '—'} nm · x-axis: ${activeDens.xAxisType}`}
                  rawPoints={activeDens.rawPoints}
                  processedPoints={activeDens.processedPoints}
                  baselinePoints={activeDens.baselinePoints}
                  peaks={activeDens.peaks}
                  responseUnit="AU / RFU"
                  isSimulation={activeDens.isSimulation}
                  height={350}
                  exportFilename={`${activeDens.code}_dens`}
                />
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-10 text-center text-xs text-slate-500">
                Upload or simulate an HPTLC densitogram trace to detect and integrate peaks using the Phase 3 signal engine.
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- HPTLC METHOD LIBRARY --- */}
      {tab === 'methods' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form onSubmit={handleCreateMethod} className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Create HPTLC Method</h3>
            <div className="grid grid-cols-3 gap-2">
              <input required value={mForm.methodId} onChange={(e) => setMForm((p) => ({ ...p, methodId: e.target.value }))} placeholder="Method ID" className="col-span-2 px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input value={mForm.version} onChange={(e) => setMForm((p) => ({ ...p, version: e.target.value }))} placeholder="Ver" className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <input required value={mForm.methodName} onChange={(e) => setMForm((p) => ({ ...p, methodName: e.target.value }))} placeholder="Method Name" className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input value={mForm.stationaryPhase} onChange={(e) => setMForm((p) => ({ ...p, stationaryPhase: e.target.value }))} placeholder="Stationary phase" className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <input value={mForm.mobilePhaseComposition} onChange={(e) => setMForm((p) => ({ ...p, mobilePhaseComposition: e.target.value }))} placeholder="Mobile phase composition (user-defined)" className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            <div className="grid grid-cols-3 gap-2">
              <input value={mForm.chamberSaturationMin} onChange={(e) => setMForm((p) => ({ ...p, chamberSaturationMin: e.target.value }))} placeholder="Sat (min)" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input value={mForm.developmentDistanceMm} onChange={(e) => setMForm((p) => ({ ...p, developmentDistanceMm: e.target.value }))} placeholder="Dist (mm)" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input value={mForm.detectionWavelengthNm} onChange={(e) => setMForm((p) => ({ ...p, detectionWavelengthNm: e.target.value }))} placeholder="λ (nm)" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <button type="submit" disabled={busy} className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Save Draft HPTLC Method</button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {data.hptlcMethods.map((m) => (
              <div key={m.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">{m.methodId} v{m.version}</span>
                    <span className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${m.approvalStatus === 'Approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>{m.approvalStatus}</span>
                    {m.isEducationalExample && <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-amber-100 text-amber-800">Educational Example</span>}
                  </div>
                  {(permissions.manageHPTLCMethods || permissions.approveHPTLCCriteria) && m.approvalStatus !== 'Approved' && (
                    <button type="button" onClick={async () => { await GcHptlcService.approveHptlcMethod(m.id, 'Approved'); await onRefresh(); }} className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-semibold flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Approve</button>
                  )}
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">{m.methodName}</h4>
                <p className="text-xs text-slate-600 dark:text-slate-400">{m.stationaryPhase} · {m.plateDimensionsMm} · Dev: {m.developmentDistanceMm ?? '—'} mm · λ: {m.detectionWavelengthNm ?? '—'} nm ({m.scanningMode})</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* --- HPTLC CALIBRATION --- */}
      {tab === 'calibration' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">HPTLC Quantitative Densitometry Calibration</h3>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (!isAuthenticated) return notify('Sign in to save HPTLC calibration.', 'err');
                  await GcHptlcService.saveHptlcCalibration({
                    title: calTitle,
                    analyteName: calAnalyte,
                    unit: calUnit,
                    responseBasis: calBasis,
                    points: calPoints,
                    samples: [{ sampleLabel: 'Sample Track', sampleResponse: Number(smpResp) || 0, dilutionFactor: Number(smpDf) || 1, expectedSpikedConc: smpExp ? Number(smpExp) : null }],
                  });
                  await onRefresh();
                  notify('HPTLC calibration saved.');
                }}
                className="px-3 py-1.5 rounded bg-emerald-600 text-white text-xs font-semibold"
              >
                Save Calibration
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input value={calAnalyte} onChange={(e) => setCalAnalyte(e.target.value)} placeholder="Analyte" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <input value={calUnit} onChange={(e) => setCalUnit(e.target.value)} placeholder="Unit" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <select value={calBasis} onChange={(e) => setCalBasis(e.target.value as any)} className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="peak_area">Peak Area</option>
                <option value="peak_height">Peak Height</option>
              </select>
            </div>
            <table className="w-full text-xs">
              <thead><tr className="text-left border-b border-slate-200 dark:border-slate-800 text-slate-500"><th className="py-1">Use</th><th className="py-1">Band</th><th className="py-1">Mass ({calUnit})</th><th className="py-1">Response</th><th></th></tr></thead>
              <tbody className="font-mono">
                {calPoints.map((pt, i) => (
                  <tr key={pt.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td><input type="checkbox" checked={pt.included} onChange={(e) => setCalPoints((a) => a.map((x, j) => (j === i ? { ...x, included: e.target.checked } : x)))} /></td>
                    <td>{pt.levelLabel}</td>
                    <td><input type="number" value={pt.concentration} onChange={(e) => setCalPoints((a) => a.map((x, j) => (j === i ? { ...x, concentration: Number(e.target.value) } : x)))} className="w-24 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></td>
                    <td><input type="number" value={pt.response} onChange={(e) => setCalPoints((a) => a.map((x, j) => (j === i ? { ...x, response: Number(e.target.value) } : x)))} className="w-24 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" /></td>
                    <td><button type="button" onClick={() => setCalPoints((a) => a.filter((_, j) => j !== i))} className="text-slate-400 hover:text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button type="button" onClick={() => setCalPoints((a) => [...a, { id: `h${Date.now()}`, levelLabel: `B${a.length + 1}`, concentration: 1200, unit: calUnit, response: 8500, included: true }])} className="text-xs text-emerald-600 font-semibold flex items-center gap-1"><Plus className="w-3 h-3" /> Add Band</button>
          </div>
          <div className="xl:col-span-5 space-y-3">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2 text-xs">
              <p className="font-mono font-bold text-sm">{liveCal.equation}</p>
              <p className="font-mono">R² = {liveCal.rSquared !== null ? formatFixed(liveCal.rSquared, 5) : '—'} · Range: {liveCal.minConc ?? '—'}–{liveCal.maxConc ?? '—'} {calUnit}</p>
              {liveCal.warnings.map((w, i) => <p key={i} className="text-[11px] text-amber-700 dark:text-amber-300 flex gap-1"><AlertTriangle className="w-3.5 h-3.5 shrink-0" />{w}</p>)}
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2 text-xs">
              <p className="font-bold">Sample Track Quantitation</p>
              <div className="grid grid-cols-3 gap-2">
                <label>Response<input type="number" value={smpResp} onChange={(e) => setSmpResp(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></label>
                <label>DF<input type="number" value={smpDf} onChange={(e) => setSmpDf(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></label>
                <label>Expected<input type="number" value={smpExp} onChange={(e) => setSmpExp(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" /></label>
              </div>
              <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800 font-mono">
                <p>Dilution-Corrected: <strong>{liveSample.dilutionCorrectedConc !== null ? `${formatFixed(liveSample.dilutionCorrectedConc, 2)} ${calUnit}` : '—'}</strong></p>
                {liveSample.recoveryPercent !== null && <p>% Recovery: <strong>{formatFixed(liveSample.recoveryPercent, 2)}%</strong></p>}
                {liveSample.warnings.map((w, i) => <p key={i} className="text-rose-600 font-sans text-[11px]">{w}</p>)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- HPTLC 4-CATEGORY SUITABILITY --- */}
      {tab === 'sst' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-5 space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <h3 className="text-sm font-bold flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-emerald-600" /> Add HPTLC Suitability Criterion</h3>
              <select value={sstMethodId} onChange={(e) => setSstMethodId(e.target.value)} className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="">Select HPTLC method</option>
                {data.hptlcMethods.map((m) => <option key={m.id} value={m.id}>{m.methodId}</option>)}
              </select>
              <select value={critCat} onChange={(e) => setCritCat(e.target.value as HPTLCSuitabilityCategory)} className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="instrument">1. Instrument Suitability</option>
                <option value="plate-development">2. Plate & Development Suitability</option>
                <option value="method-suitability">3. Method Suitability</option>
                <option value="calibration">4. Quantitative Calibration Suitability</option>
              </select>
              <select value={critParam} onChange={(e) => setCritParam(e.target.value as any)} className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                <option value="rf_repeatability_sd">Rf Repeatability (SD)</option>
                <option value="rf_range_check">Rf Operating Range</option>
                <option value="band_uniformity_cv">Band Uniformity (%CV)</option>
                <option value="peak_area_rsd_pct">Peak Area %RSD</option>
                <option value="peak_resolution">Densitogram Peak Resolution</option>
                <option value="calibration_r2">Calibration R²</option>
              </select>
              <input value={critLabel} onChange={(e) => setCritLabel(e.target.value)} placeholder="Label" className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <div className="grid grid-cols-3 gap-2">
                <select value={critOp} onChange={(e) => setCritOp(e.target.value as any)} className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="lte">≤</option><option value="gte">≥</option><option value="between">Between</option>
                </select>
                <input value={critMin} onChange={(e) => setCritMin(e.target.value)} placeholder="Min" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                <input value={critMax} onChange={(e) => setCritMax(e.target.value)} placeholder="Max" className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (!isAuthenticated || !sstMethodId) return notify('Sign in and select an HPTLC method.', 'err');
                  await GcHptlcService.createHptlcCriterion({
                    methodDocId: sstMethodId,
                    category: critCat,
                    parameter: critParam,
                    label: critLabel,
                    operator: critOp,
                    limitMin: critMin ? Number(critMin) : null,
                    limitMax: critMax ? Number(critMax) : null,
                  });
                  await onRefresh();
                  notify('Draft HPTLC suitability criterion created.');
                }}
                className="w-full py-1.5 rounded bg-slate-900 dark:bg-emerald-600 text-white text-xs font-semibold"
              >
                Add Draft Criterion
              </button>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5 text-xs">
              <h3 className="text-sm font-bold">Evaluate HPTLC Suitability</h3>
              <input value={sstTitle} onChange={(e) => setSstTitle(e.target.value)} className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
              <div className="space-y-1 max-h-24 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded p-2">
                <p className="text-[10px] font-bold text-slate-500">Plates</p>
                {data.hptlcPlates.map((p) => (
                  <label key={p.id} className="flex items-center gap-2"><input type="checkbox" checked={sstPlateIds.includes(p.id)} onChange={(e) => setSstPlateIds((a) => (e.target.checked ? [...a, p.id] : a.filter((id) => id !== p.id)))} />{p.code} · {p.title}</label>
                ))}
              </div>
              <div className="space-y-1 max-h-24 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded p-2">
                <p className="text-[10px] font-bold text-slate-500">Densitograms</p>
                {data.hptlcDensitograms.map((d) => (
                  <label key={d.id} className="flex items-center gap-2"><input type="checkbox" checked={sstDensIds.includes(d.id)} onChange={(e) => setSstDensIds((a) => (e.target.checked ? [...a, d.id] : a.filter((id) => id !== d.id)))} />{d.code} · {d.title}</label>
                ))}
              </div>
              <input value={sstCalR2} onChange={(e) => setSstCalR2(e.target.value)} placeholder="Calibration R² (optional)" className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
              <button
                type="button"
                onClick={async () => {
                  if (!isAuthenticated || !sstMethodId) return notify('Sign in and select method.', 'err');
                  try {
                    const res = await GcHptlcService.runHptlcSst({ title: sstTitle, methodDocId: sstMethodId, plateIds: sstPlateIds, densitogramIds: sstDensIds, calibrationR2: sstCalR2 ? Number(sstCalR2) : null });
                    await onRefresh();
                    notify(`HPTLC Suitability ${res.analysis.code}: ${res.analysis.overallStatus}`);
                  } catch (err: any) {
                    notify(err.message, 'err');
                  }
                }}
                className="w-full py-2 rounded-lg bg-emerald-600 text-white font-semibold"
              >
                Run HPTLC Suitability
              </button>
            </div>
          </div>

          <div className="xl:col-span-7 space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Criteria ({data.hptlcCriteria.length})</h3>
              {data.hptlcCriteria.map((c) => (
                <div key={c.id} className="p-2 rounded border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold">{c.label}</span> <span className="text-[10px] font-mono text-slate-500">[{c.category}] · {c.approvalStatus}</span>
                  </div>
                  {permissions.approveHPTLCCriteria && c.approvalStatus !== 'Approved' && (
                    <button type="button" onClick={async () => { await GcHptlcService.approveHptlcCriterion(c.id); await onRefresh(); }} className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-semibold">Approve</button>
                  )}
                </div>
              ))}
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Suitability Evaluations ({data.hptlcSstAnalyses.length})</h3>
              {data.hptlcSstAnalyses.map((s) => (
                <div key={s.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-mono font-bold">{s.code} · {s.title}</span>
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${STATUS_BADGE[s.overallStatus]}`}>{s.overallStatus}</span>
                  </div>
                  <p className="text-[10px] text-amber-700 dark:text-amber-300">{s.disclaimer}</p>
                  {permissions.reviewHPTLCAnalyses && !s.isLocked && (
                    <div className="flex gap-1.5">
                      {(['Reviewed - Accepted', 'Reviewed - Returned', 'Rejected'] as ReviewStatus[]).map((dec) => (
                        <button key={dec} type="button" onClick={async () => { await GcHptlcService.reviewHptlcSst(s.id, dec, ''); await onRefresh(); }} className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-[10px] font-semibold">{dec.replace('Reviewed - ', '')}</button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
