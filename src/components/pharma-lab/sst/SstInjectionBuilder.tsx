import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  FileSpreadsheet,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  exportInjectionsToCsv,
  parseInjectionsFromCsv,
  parseInjectionsFromJson,
  parseInjectionsFromXlsx,
} from '../../../lib/hplcSstImport';
import { triggerFileDownload } from '../../../services/pharmaLabService';
import type {
  SSTAnalysisRecord,
  SSTDatasetProvenance,
  SSTInjectionRecord,
  SSTInjectionType,
} from '../../../types/hplcSst';

interface Props {
  analysis: SSTAnalysisRecord;
  userEmail: string;
  onSaveInjections: (
    injections: SSTInjectionRecord[],
    provenance: SSTDatasetProvenance[]
  ) => Promise<void>;
}

const INJ_TYPES: SSTInjectionType[] = [
  'Blank',
  'Standard',
  'SST Replicate',
  'Sample',
  'Bracketing Standard',
  'System Wash',
  'Equilibration',
];

function parseNullableNum(val: string): number | null {
  if (val.trim() === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export const SstInjectionBuilder: React.FC<Props> = ({
  analysis,
  userEmail,
  onSaveInjections,
}) => {
  const [rows, setRows] = useState<SSTInjectionRecord[]>(analysis.injections);
  const [prov, setProv] = useState<SSTDatasetProvenance[]>(analysis.provenance || []);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showProvenance, setShowProvenance] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const locked = analysis.isLocked;

  const renumber = (list: SSTInjectionRecord[]) =>
    list.map((r, i) => ({ ...r, injectionNumber: i + 1 }));

  const addRow = (type: SSTInjectionType = 'SST Replicate') => {
    const next: SSTInjectionRecord = {
      id: `inj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      injectionNumber: rows.length + 1,
      injectionType: type,
      vialPosition: `A${rows.length + 1}`,
      sampleName: `${type} ${rows.length + 1}`,
      injectionVolumeUl: analysis.instrumentConfig.injectionVolumeUl,
      expectedAnalyte: analysis.analyteName || 'Analyte',
      peakLabel: analysis.analyteName || '',
      retentionTimeMin: null,
      peakArea: null,
      peakHeight: null,
      widthBaselineMin: null,
      widthHalfHeightMin: null,
      width5PctMin: null,
      leadingEdge5PctMin: null,
      noiseHeight: null,
      status: type === 'Blank' || type === 'System Wash' ? 'Valid' : 'Pending',
      notes: '',
    };
    setRows([...rows, next]);
  };

  const updateField = <K extends keyof SSTInjectionRecord>(
    id: string,
    key: K,
    value: SSTInjectionRecord[K]
  ) => {
    setRows(rows.map((r) => (r.id === id ? { ...r, [key]: value } : r)));
  };

  const duplicateRow = (row: SSTInjectionRecord) => {
    const idx = rows.findIndex((r) => r.id === row.id);
    const copy: SSTInjectionRecord = {
      ...row,
      id: `inj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sampleName: `${row.sampleName} (copy)`,
    };
    const next = [...rows];
    next.splice(idx + 1, 0, copy);
    setRows(renumber(next));
  };

  const moveRow = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[idx], next[target]] = [next[target], next[idx]];
    setRows(renumber(next));
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setNotice(null);
    try {
      const lower = file.name.toLowerCase();
      let res;
      if (lower.endsWith('.csv')) {
        const text = await file.text();
        res = await parseInjectionsFromCsv(text, file.name, userEmail || 'user');
      } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        const buf = await file.arrayBuffer();
        res = await parseInjectionsFromXlsx(buf, file.name, userEmail || 'user');
      } else if (lower.endsWith('.json')) {
        const text = await file.text();
        res = await parseInjectionsFromJson(text, file.name, userEmail || 'user');
      } else {
        throw new Error('Unsupported format. Please upload .csv, .xlsx, or .json.');
      }
      setRows(renumber(res.injections));
      setProv([res.provenance, ...prov]);
      setNotice(`Imported ${res.injections.length} injections from "${file.name}" (SHA-256: ${res.provenance.sha256Hash.slice(0, 12)}…). Save changes to persist & recalculate.`);
    } catch (err: any) {
      setNotice(`Import failed: ${err?.message || 'Unknown error'}`);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setNotice(null);
    try {
      await onSaveInjections(rows, prov);
      setNotice('Injection sequence saved and deterministic SST calculations updated.');
    } catch (err: any) {
      setNotice(`Save failed: ${err?.message}`);
    } finally {
      setSaving(false);
    }
  };

  const cellInput =
    'w-full min-w-[70px] px-1.5 py-1 text-[11px] font-mono tabular-nums bg-transparent border border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-teal-500 focus:bg-white dark:focus:bg-slate-950 rounded focus:outline-none text-slate-900 dark:text-slate-100';

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-teal-600" />
            Standard Injection & Sequence Workspace — {analysis.analysisCode}
            {locked && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                <Lock className="w-3.5 h-3.5" /> Locked
              </span>
            )}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Leave unmeasured fields blank — missing measurements are never guessed or filled silently.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls,.json" onChange={handleImport} className="hidden" />
          <button
            type="button"
            disabled={locked}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" /> Import CSV/XLSX/JSON
          </button>
          <button
            type="button"
            onClick={() => triggerFileDownload(`${analysis.analysisCode}_injections.csv`, exportInjectionsToCsv(rows), 'text/csv')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => setShowProvenance(!showProvenance)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600" /> Provenance ({prov.length})
          </button>
          {!locked && (
            <>
              <button
                type="button"
                onClick={() => addRow('SST Replicate')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-teal-600 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40"
              >
                <Plus className="w-3.5 h-3.5" /> Add Row
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" /> {saving ? 'Saving…' : 'Save & Recalculate'}
              </button>
            </>
          )}
        </div>
      </div>

      {notice && (
        <div className="p-2.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs text-teal-800 dark:text-teal-200">
          {notice}
        </div>
      )}

      {showProvenance && (
        <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-3 bg-slate-50 dark:bg-slate-800/40 space-y-2">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">Dataset Import Provenance (Immutable Snapshot Log)</div>
          {prov.length === 0 ? (
            <div className="text-[11px] text-slate-500">No file imports recorded yet (manual entry).</div>
          ) : (
            <div className="space-y-1.5">
              {prov.map((p, i) => (
                <div key={i} className="text-[11px] font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded p-2">
                  <div><strong>{p.originalFilename}</strong> [{p.source.toUpperCase()}] · {p.rowCount} rows · by {p.importedBy}</div>
                  <div className="text-slate-500 break-all">SHA-256: {p.sha256Hash} · {p.importedAt}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Editable Table */}
      <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
        <table className="w-full text-left border-collapse text-[11px]">
          <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 uppercase tracking-wide text-[10px]">
            <tr>
              <th className="p-2">#</th>
              <th className="p-2">Type</th>
              <th className="p-2">Vial</th>
              <th className="p-2">Sample Name</th>
              <th className="p-2">Peak</th>
              <th className="p-2">tR (min)</th>
              <th className="p-2">Area</th>
              <th className="p-2">Height</th>
              <th className="p-2">W (base)</th>
              <th className="p-2">W0.5</th>
              <th className="p-2">W0.05</th>
              <th className="p-2">f (5%)</th>
              <th className="p-2">Noise</th>
              <th className="p-2">Status</th>
              {!locked && <th className="p-2 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={15} className="p-8 text-center text-slate-500">
                  No injections yet. Click <strong>Add Row</strong> or <strong>Import CSV/XLSX/JSON</strong>.
                </td>
              </tr>
            ) : (
              rows.map((r, idx) => (
                <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="p-1.5 font-mono text-slate-500">{r.injectionNumber}</td>
                  <td className="p-1.5">
                    <select disabled={locked} className="text-[11px] bg-transparent border border-slate-200 dark:border-slate-700 rounded px-1 py-0.5" value={r.injectionType} onChange={(e) => updateField(r.id, 'injectionType', e.target.value as SSTInjectionType)}>
                      {INJ_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </td>
                  <td className="p-1.5"><input disabled={locked} className={`${cellInput} min-w-[46px]`} value={r.vialPosition} onChange={(e) => updateField(r.id, 'vialPosition', e.target.value)} /></td>
                  <td className="p-1.5"><input disabled={locked} className={`${cellInput} font-sans min-w-[110px]`} value={r.sampleName} onChange={(e) => updateField(r.id, 'sampleName', e.target.value)} /></td>
                  <td className="p-1.5"><input disabled={locked} className={`${cellInput} font-sans min-w-[80px]`} value={r.peakLabel || ''} onChange={(e) => updateField(r.id, 'peakLabel', e.target.value)} /></td>
                  <td className="p-1.5"><input disabled={locked} type="number" step="any" className={cellInput} value={r.retentionTimeMin ?? ''} onChange={(e) => updateField(r.id, 'retentionTimeMin', parseNullableNum(e.target.value))} /></td>
                  <td className="p-1.5"><input disabled={locked} type="number" step="any" className={cellInput} value={r.peakArea ?? ''} onChange={(e) => updateField(r.id, 'peakArea', parseNullableNum(e.target.value))} /></td>
                  <td className="p-1.5"><input disabled={locked} type="number" step="any" className={cellInput} value={r.peakHeight ?? ''} onChange={(e) => updateField(r.id, 'peakHeight', parseNullableNum(e.target.value))} /></td>
                  <td className="p-1.5"><input disabled={locked} type="number" step="any" className={cellInput} value={r.widthBaselineMin ?? ''} onChange={(e) => updateField(r.id, 'widthBaselineMin', parseNullableNum(e.target.value))} /></td>
                  <td className="p-1.5"><input disabled={locked} type="number" step="any" className={cellInput} value={r.widthHalfHeightMin ?? ''} onChange={(e) => updateField(r.id, 'widthHalfHeightMin', parseNullableNum(e.target.value))} /></td>
                  <td className="p-1.5"><input disabled={locked} type="number" step="any" className={cellInput} value={r.width5PctMin ?? ''} onChange={(e) => updateField(r.id, 'width5PctMin', parseNullableNum(e.target.value))} /></td>
                  <td className="p-1.5"><input disabled={locked} type="number" step="any" className={cellInput} value={r.leadingEdge5PctMin ?? ''} onChange={(e) => updateField(r.id, 'leadingEdge5PctMin', parseNullableNum(e.target.value))} /></td>
                  <td className="p-1.5"><input disabled={locked} type="number" step="any" className={cellInput} value={r.noiseHeight ?? ''} onChange={(e) => updateField(r.id, 'noiseHeight', parseNullableNum(e.target.value))} /></td>
                  <td className="p-1.5">
                    <select disabled={locked} className="text-[11px] bg-transparent border border-slate-200 dark:border-slate-700 rounded px-1 py-0.5" value={r.status} onChange={(e) => updateField(r.id, 'status', e.target.value as SSTInjectionRecord['status'])}>
                      <option value="Valid">Valid</option>
                      <option value="Missing Peak">Missing Peak</option>
                      <option value="Excluded">Excluded</option>
                      <option value="Pending">Pending</option>
                    </select>
                  </td>
                  {!locked && (
                    <td className="p-1.5 text-right whitespace-nowrap">
                      <button type="button" title="Move up" onClick={() => moveRow(idx, -1)} className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"><ArrowUp className="w-3.5 h-3.5" /></button>
                      <button type="button" title="Move down" onClick={() => moveRow(idx, 1)} className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"><ArrowDown className="w-3.5 h-3.5" /></button>
                      <button type="button" title="Duplicate" onClick={() => duplicateRow(r)} className="p-1 text-slate-400 hover:text-teal-600"><Copy className="w-3.5 h-3.5" /></button>
                      {confirmDeleteId === r.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            setRows(renumber(rows.filter((x) => x.id !== r.id)));
                            setConfirmDeleteId(null);
                          }}
                          className="px-1.5 py-0.5 text-[10px] font-bold text-white bg-rose-600 rounded"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button type="button" title="Delete" onClick={() => setConfirmDeleteId(r.id)} className="p-1 text-slate-400 hover:text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                      )}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
