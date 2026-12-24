import React, { useState, useRef } from 'react';
import {
  Upload,
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  FileSpreadsheet,
  X,
} from 'lucide-react';
import {
  extractAndValidateSignal,
  parseChromatogramFile,
  type ParsedTablePreview,
} from '../../../lib/chromatogramImport';
import {
  generateEducationalChromatogram,
  type SimulatedChromatogramPreset,
} from '../../../lib/chromatogramEngine';
import { EDUCATIONAL_CHROMATOGRAM_PRESETS } from '../../../data/chromatogramSeedData';
import type {
  ChromatogramDataRole,
  ChromatogramMetadata,
  ChromatogramOriginalFileRef,
  ChromatogramTimeUnit,
  ChromatogramValidationReport,
  SignalPoint,
} from '../../../types/chromatogram';

interface ChromatogramImportModalProps {
  supportedExtensions: string[];
  maxFileSizeMb: number;
  allowSimulations: boolean;
  defaultTimeUnit: ChromatogramTimeUnit;
  onSave: (payload: {
    title: string;
    metadata: ChromatogramMetadata;
    rawPoints: SignalPoint[];
    validationReport: ChromatogramValidationReport;
    originalFileInfo: {
      originalFilename: string;
      mimeType: string;
      format: ChromatogramOriginalFileRef['format'];
      timeColumn: string;
      responseColumn: string;
      rawTextContent?: string;
    };
    isSimulation: boolean;
  }) => Promise<void>;
  onClose?: () => void;
  embedded?: boolean;
}

export const ChromatogramImportModal: React.FC<ChromatogramImportModalProps> = ({
  supportedExtensions,
  maxFileSizeMb,
  allowSimulations,
  defaultTimeUnit,
  onSave,
  onClose,
  embedded = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'upload' | 'simulation'>('upload');
  const [parsedTable, setParsedTable] = useState<ParsedTablePreview | null>(null);
  const [fileMeta, setFileMeta] = useState<{ name: string; mimeType: string; rawText: string } | null>(null);
  const [timeCol, setTimeCol] = useState('');
  const [respCol, setRespCol] = useState('');
  const [timeUnit, setTimeUnit] = useState<ChromatogramTimeUnit>(defaultTimeUnit);
  const [responseUnit, setResponseUnit] = useState('mAU');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [sampleName, setSampleName] = useState('');
  const [dataRole, setDataRole] = useState<ChromatogramDataRole>('standard');
  const [detectorType, setDetectorType] = useState('UV-Vis');
  const [signalChannel, setSignalChannel] = useState('254 nm');
  const [instrumentId, setInstrumentId] = useState('');
  const [methodId, setMethodId] = useState('');
  const [injectionId, setInjectionId] = useState('');
  const [acquisitionDate, setAcquisitionDate] = useState(new Date().toISOString().slice(0, 10));
  const [holdUpTimeMin, setHoldUpTimeMin] = useState('');
  const [notes, setNotes] = useState('');

  const [preview, setPreview] = useState<{
    points: SignalPoint[];
    report: ChromatogramValidationReport;
  } | null>(null);

  const [selectedPreset, setSelectedPreset] = useState<SimulatedChromatogramPreset>('single_peak');
  const [simSeed, setSimSeed] = useState(42);

  const runValidation = (table: ParsedTablePreview, tc: string, rc: string, unit: ChromatogramTimeUnit) => {
    const res = extractAndValidateSignal(table.rows, tc, rc, unit);
    setPreview(res);
  };

  const handleFileSelected = async (file: File) => {
    setError(null);
    setPreview(null);
    if (file.size > maxFileSizeMb * 1024 * 1024) {
      setError(`File exceeds administrator limit of ${maxFileSizeMb} MB.`);
      return;
    }
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const isBinary = ['xlsx', 'xls'].includes(ext);
      const content: string | ArrayBuffer = isBinary ? await file.arrayBuffer() : await file.text();
      const rawText = typeof content === 'string' ? content : '';
      const parsed = await parseChromatogramFile(file.name, content, file.size);
      setParsedTable(parsed);
      setFileMeta({ name: file.name, mimeType: file.type || 'text/plain', rawText });
      setTimeCol(parsed.suggestedTimeColumn);
      setRespCol(parsed.suggestedResponseColumn);
      if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ''));
      if (!sampleName) setSampleName(file.name.replace(/\.[^/.]+$/, ''));
      if (parsed.suggestedTimeColumn && parsed.suggestedResponseColumn) {
        runValidation(parsed, parsed.suggestedTimeColumn, parsed.suggestedResponseColumn, timeUnit);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to parse chromatogram file.');
      setParsedTable(null);
    }
  };

  const handleSaveUpload = async () => {
    if (!parsedTable || !fileMeta || !preview || !preview.report.isValid) {
      setError('Please upload a valid dataset and resolve validation errors before saving.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const t0 = holdUpTimeMin.trim() ? Number(holdUpTimeMin) : null;
      await onSave({
        title: title.trim() || fileMeta.name,
        metadata: {
          sampleName: sampleName.trim() || fileMeta.name,
          dataRole,
          detectorType: detectorType.trim() || 'UV-Vis',
          signalChannel: signalChannel.trim() || 'Default',
          instrumentId: instrumentId.trim(),
          methodId: methodId.trim(),
          injectionId: injectionId.trim(),
          acquisitionDate,
          dataSource: `${parsedTable.format.toUpperCase()} Upload`,
          originalTimeUnit: timeUnit,
          responseUnit: responseUnit.trim() || 'mAU',
          holdUpTimeMin: t0 !== null && Number.isFinite(t0) && t0 > 0 ? t0 : null,
          notes: notes.trim(),
        },
        rawPoints: preview.points,
        validationReport: preview.report,
        originalFileInfo: {
          originalFilename: fileMeta.name,
          mimeType: fileMeta.mimeType,
          format: parsedTable.format,
          timeColumn: timeCol,
          responseColumn: respCol,
          rawTextContent: fileMeta.rawText,
        },
        isSimulation: false,
      });
      onClose?.();
    } catch (err: any) {
      setError(err?.message || 'Failed to save chromatogram.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSimulation = async () => {
    const presetInfo = EDUCATIONAL_CHROMATOGRAM_PRESETS.find((p) => p.id === selectedPreset);
    setSaving(true);
    setError(null);
    try {
      const simPoints = generateEducationalChromatogram(selectedPreset, simSeed);
      const report: ChromatogramValidationReport = {
        isValid: true,
        totalRows: simPoints.length,
        validPoints: simPoints.length,
        missingValues: 0,
        invalidNumbers: 0,
        duplicateTimes: 0,
        nonMonotonicCount: 0,
        abnormalGaps: 0,
        medianStep: simPoints.length > 1 ? simPoints[1].t - simPoints[0].t : null,
        minTime: simPoints[0]?.t ?? 0,
        maxTime: simPoints[simPoints.length - 1]?.t ?? 0,
        minResponse: Math.min(...simPoints.map((p) => p.y)),
        maxResponse: Math.max(...simPoints.map((p) => p.y)),
        issues: [
          {
            severity: 'warning',
            code: 'EDUCATIONAL_SIMULATION',
            message: 'Simulated dataset generated strictly for education & algorithm testing.',
          },
        ],
      };
      await onSave({
        title: title.trim() || `${presetInfo?.title || selectedPreset} (Simulated)`,
        metadata: {
          sampleName: presetInfo?.title || selectedPreset,
          dataRole: 'simulation',
          detectorType: 'UV-Vis (Simulated)',
          signalChannel: '254 nm',
          instrumentId: 'SIM-LC-01',
          methodId: `SIM-${selectedPreset.toUpperCase()}`,
          injectionId: `SIM-${Date.now().toString().slice(-4)}`,
          acquisitionDate: new Date().toISOString().slice(0, 10),
          dataSource: 'Educational Simulation',
          originalTimeUnit: 'min',
          responseUnit: 'mAU',
          holdUpTimeMin: presetInfo?.holdUpTimeMin ?? 1.5,
          notes: presetInfo?.description || '',
        },
        rawPoints: simPoints,
        validationReport: report,
        originalFileInfo: {
          originalFilename: `${selectedPreset}_simulation.json`,
          mimeType: 'application/json',
          format: 'simulation',
          timeColumn: 't',
          responseColumn: 'y',
        },
        isSimulation: true,
      });
      onClose?.();
    } catch (err: any) {
      setError(err?.message || 'Failed to create educational simulation.');
    } finally {
      setSaving(false);
    }
  };

  const content = (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`px-3.5 py-2 rounded-lg text-sm font-medium border flex items-center gap-2 transition ${
              mode === 'upload'
                ? 'bg-sky-600 text-white border-sky-600'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Upload className="w-4 h-4" /> Upload Real Data
          </button>
          {allowSimulations && (
            <button
              type="button"
              onClick={() => setMode('simulation')}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium border flex items-center gap-2 transition ${
                mode === 'simulation'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              <FlaskConical className="w-4 h-4" /> Load Educational Simulation
            </button>
          )}
        </div>
        {onClose && !embedded && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300 flex gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {mode === 'upload' ? (
        <div className="space-y-4">
          {/* Dropzone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) handleFileSelected(f);
            }}
            onClick={() => fileInputRef.current?.click()}
            className="cursor-pointer rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-sky-500 bg-slate-50/70 dark:bg-slate-900/50 p-6 text-center transition"
          >
            <FileSpreadsheet className="w-9 h-9 mx-auto mb-2 text-sky-600 dark:text-sky-400" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {fileMeta ? fileMeta.name : 'Click or drag a chromatogram file here'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Supported: {supportedExtensions.map((e) => `.${e}`).join(', ')} (max {maxFileSizeMb} MB).
              Proprietary raw vendor files (.d, .raw, .lcd, .arw, .wiff, .ch, .uv, .cdf) must be exported to CSV/TXT first.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".csv,.xlsx,.xls,.txt,.tsv,.json"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileSelected(f);
              }}
            />
          </div>

          {parsedTable && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Time Column
                </label>
                <select
                  value={timeCol}
                  onChange={(e) => {
                    setTimeCol(e.target.value);
                    runValidation(parsedTable, e.target.value, respCol, timeUnit);
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  {parsedTable.headers.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Response Column
                </label>
                <select
                  value={respCol}
                  onChange={(e) => {
                    setRespCol(e.target.value);
                    runValidation(parsedTable, timeCol, e.target.value, timeUnit);
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  {parsedTable.headers.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Input Time Unit
                </label>
                <select
                  value={timeUnit}
                  onChange={(e) => {
                    const nextU = e.target.value as ChromatogramTimeUnit;
                    setTimeUnit(nextU);
                    runValidation(parsedTable, timeCol, respCol, nextU);
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  <option value="min">Minutes (min)</option>
                  <option value="s">Seconds (s → converted to min)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Response Unit
                </label>
                <input
                  value={responseUnit}
                  onChange={(e) => setResponseUnit(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                  placeholder="mAU, µV, counts"
                />
              </div>
            </div>
          )}

          {/* Validation Summary */}
          {preview && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                {preview.report.isValid ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                )}
                <span className={preview.report.isValid ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}>
                  {preview.report.isValid ? 'Validation Passed' : 'Validation Failed'} — {preview.report.validPoints.toLocaleString()} valid points
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono text-slate-600 dark:text-slate-300">
                <div>Range: {preview.report.minTime?.toFixed(2)}–{preview.report.maxTime?.toFixed(2)} min</div>
                <div>Missing: {preview.report.missingValues}</div>
                <div>Duplicates: {preview.report.duplicateTimes}</div>
                <div>Non-monotonic: {preview.report.nonMonotonicCount}</div>
              </div>
              {preview.report.issues.length > 0 && (
                <ul className="text-xs space-y-1 text-amber-700 dark:text-amber-300 pt-1">
                  {preview.report.issues.map((iss, idx) => (
                    <li key={idx}>• [{iss.severity.toUpperCase()}] {iss.message}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Metadata Form */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Analysis Title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" placeholder="e.g. Paracetamol Std Inj 1" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Sample Name</label>
              <input value={sampleName} onChange={(e) => setSampleName(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Data Role</label>
              <select value={dataRole} onChange={(e) => setDataRole(e.target.value as ChromatogramDataRole)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm">
                <option value="standard">Reference Standard</option>
                <option value="sample">Test Sample</option>
                <option value="blank">Blank / Diluent</option>
                <option value="qc">QC Check Standard</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Detector Type</label>
              <input value={detectorType} onChange={(e) => setDetectorType(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Channel / Wavelength</label>
              <input value={signalChannel} onChange={(e) => setSignalChannel(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Hold-up Time t0 (min, optional)</label>
              <input type="number" step="0.01" min="0" value={holdUpTimeMin} onChange={(e) => setHoldUpTimeMin(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono" placeholder="Leave blank if unknown" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Instrument ID</label>
              <input value={instrumentId} onChange={(e) => setInstrumentId(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Method ID</label>
              <input value={methodId} onChange={(e) => setMethodId(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Acquisition Date</label>
              <input type="date" value={acquisitionDate} onChange={(e) => setAcquisitionDate(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            {onClose && !embedded && (
              <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-sm border border-slate-300 dark:border-slate-700">
                Cancel
              </button>
            )}
            <button
              type="button"
              disabled={saving || !preview?.report.isValid}
              onClick={handleSaveUpload}
              className="px-5 py-2 rounded-lg text-sm font-semibold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50"
            >
              {saving ? 'Saving & Detecting Peaks...' : 'Save Raw Signal & Auto-Detect Peaks'}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-lg border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-200">
            Simulated chromatograms are strictly labeled <strong>EDUCATIONAL SIMULATION</strong> and stored separately from real QC statistics.
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {EDUCATIONAL_CHROMATOGRAM_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setSelectedPreset(preset.id)}
                className={`text-left p-3.5 rounded-xl border transition ${
                  selectedPreset === preset.id
                    ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/30'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-400'
                }`}
              >
                <div className="text-sm font-semibold text-slate-900 dark:text-white">{preset.title}</div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{preset.description}</p>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Deterministic Seed ({simSeed}):
              <input
                type="number"
                min={1}
                max={9999}
                value={simSeed}
                onChange={(e) => setSimSeed(Number(e.target.value) || 42)}
                className="ml-2 w-24 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleCreateSimulation}
              className="px-5 py-2 rounded-lg text-sm font-semibold bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50"
            >
              {saving ? 'Generating Simulation...' : 'Generate & Analyze Simulation'}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        {content}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl my-8">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
          Import Chromatogram Data
        </h2>
        {content}
      </div>
    </div>
  );
};
