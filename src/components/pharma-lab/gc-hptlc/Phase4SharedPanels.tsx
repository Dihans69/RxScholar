import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  GitCompare,
  Send,
  Wrench,
} from 'lucide-react';
import {
  GC_ACADEMY_TOPICS,
  HPTLC_ACADEMY_TOPICS,
  PHASE4_REFERENCES,
  PHASE4_TROUBLESHOOTING,
  TECHNIQUE_COMPARISON_MATRIX,
} from '../../../data/gcHptlcSeedData';
import {
  exportGcPdf,
  exportGcXlsxBlob,
  exportHptlcPdf,
  exportHptlcXlsxBlob,
} from '../../../lib/gcHptlcExport';
import { GcHptlcService } from '../../../services/gcHptlcService';
import type {
  Phase4AIResponse,
  Phase4AITaskType,
  Phase4BootstrapPayload,
} from '../../../types/gcHptlc';

const AI_TASKS: Array<{ id: Phase4AITaskType; label: string }> = [
  { id: 'gc_method_interpretation', label: 'GC: Method Interpretation' },
  { id: 'gc_carrier_column', label: 'GC: Carrier Gas & Column' },
  { id: 'gc_peak_shape', label: 'GC: Peak Shape & Asymmetry' },
  { id: 'gc_sst_explanation', label: 'GC: SST Parameters' },
  { id: 'gc_calibration', label: 'GC: External/Internal Calibration' },
  { id: 'gc_troubleshooting', label: 'GC: Troubleshooting' },
  { id: 'hptlc_plate_education', label: 'HPTLC: Plate Features (Edu)' },
  { id: 'hptlc_rf_explanation', label: 'HPTLC: Rf & Edge Effects' },
  { id: 'hptlc_mobile_phase', label: 'HPTLC: Mobile Phase Concepts' },
  { id: 'hptlc_densitogram', label: 'HPTLC: Densitogram Analysis' },
  { id: 'hptlc_quantitation', label: 'HPTLC: Quantitation & Kubelka–Munk' },
  { id: 'hptlc_troubleshooting', label: 'HPTLC: Troubleshooting' },
];

export const ComparisonPanel: React.FC<{ data: Phase4BootstrapPayload }> = ({ data }) => (
  <div className="space-y-4">
    <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-4 flex items-start gap-3">
      <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
      <p className="text-xs text-amber-900 dark:text-amber-200">
        <strong>Critical Distinction:</strong> Gas Chromatography (GC) retention times (tR) and HPTLC retardation factors (Rf) are fundamentally different physical separation metrics. Results from GC and HPTLC are <strong>NOT directly interchangeable</strong> and serve as complementary/orthogonal analytical techniques.
      </p>
    </div>

    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
      <h3 className="text-sm font-bold flex items-center gap-2 mb-3 text-slate-900 dark:text-white">
        <GitCompare className="w-4 h-4 text-indigo-600" /> GC vs HPTLC Technical Comparison Matrix
      </h3>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <th className="py-2 pr-3">Attribute</th>
            <th className="py-2 pr-3 text-cyan-700 dark:text-cyan-400">Gas Chromatography (GC)</th>
            <th className="py-2 text-emerald-700 dark:text-emerald-400">HPTLC</th>
          </tr>
        </thead>
        <tbody>
          {TECHNIQUE_COMPARISON_MATRIX.map((row) => (
            <tr key={row.attribute} className="border-b border-slate-100 dark:border-slate-800/60">
              <td className="py-2 pr-3 font-semibold text-slate-900 dark:text-white">{row.attribute}</td>
              <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">{row.gc}</td>
              <td className="py-2 text-slate-600 dark:text-slate-300">{row.hptlc}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-600 mb-2">GC Summary ({data.gcChromatograms.length} runs)</h4>
        {data.gcChromatograms.slice(0, 6).map((c) => (
          <div key={c.id} className="text-xs py-1 border-b border-slate-100 dark:border-slate-800/60 flex justify-between">
            <span>{c.code} · {c.title}</span>
            <span className="font-mono text-slate-500">{c.gcMetadata.detectorType} · {c.peaks.length} pk</span>
          </div>
        ))}
        {data.gcChromatograms.length === 0 && <p className="text-xs text-slate-500">No GC runs recorded yet.</p>}
      </div>
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-600 mb-2">HPTLC Summary ({data.hptlcPlates.length} plates, {data.hptlcDensitograms.length} scans)</h4>
        {data.hptlcPlates.slice(0, 6).map((p) => (
          <div key={p.id} className="text-xs py-1 border-b border-slate-100 dark:border-slate-800/60 flex justify-between">
            <span>{p.code} · {p.title}</span>
            <span className="font-mono text-slate-500">{p.visualizationMode} · {p.spots.length} spots</span>
          </div>
        ))}
        {data.hptlcPlates.length === 0 && <p className="text-xs text-slate-500">No HPTLC plates recorded yet.</p>}
      </div>
    </div>
  </div>
);

export const DataAndHistoryPanel: React.FC<{ data: Phase4BootstrapPayload }> = ({ data }) => (
  <div className="space-y-4">
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
      <h3 className="text-sm font-bold flex items-center gap-2 text-slate-900 dark:text-white">
        <Database className="w-4 h-4 text-slate-600" /> Chromatographic Data Integrity & Immutable Originals
      </h3>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        All uploaded GC signal files and HPTLC plate photographs are stored separately from processed outputs and annotations with SHA-256 checksums. Educational simulations are tracked separately ({data.stats.simulationCount} simulated record(s)).
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1.5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-600">GC History ({data.gcChromatograms.length + data.gcSstAnalyses.length})</h4>
        {data.gcChromatograms.map((c) => (
          <div key={c.id} className="text-[11px] flex justify-between border-b border-slate-100 dark:border-slate-800/60 py-1">
            <span className="truncate pr-2">{c.code} · {c.title}{c.isSimulation ? ' [SIM]' : ''}</span>
            <span className="font-mono text-slate-500">{c.sha256Hash.slice(0, 8)}</span>
          </div>
        ))}
        {data.gcSstAnalyses.map((s) => (
          <div key={s.id} className="text-[11px] flex justify-between border-b border-slate-100 dark:border-slate-800/60 py-1">
            <span className="truncate pr-2">{s.code} · {s.title}</span>
            <span className="font-mono font-semibold">{s.overallStatus}</span>
          </div>
        ))}
      </div>
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1.5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-600">HPTLC History ({data.hptlcPlates.length + data.hptlcSstAnalyses.length})</h4>
        {data.hptlcPlates.map((p) => (
          <div key={p.id} className="text-[11px] flex justify-between border-b border-slate-100 dark:border-slate-800/60 py-1">
            <span className="truncate pr-2">{p.code} · {p.title}{p.isSimulation ? ' [SIM]' : ''}</span>
            <span className="font-mono text-slate-500">{p.sha256Hash.slice(0, 8)}</span>
          </div>
        ))}
        {data.hptlcSstAnalyses.map((s) => (
          <div key={s.id} className="text-[11px] flex justify-between border-b border-slate-100 dark:border-slate-800/60 py-1">
            <span className="truncate pr-2">{s.code} · {s.title}</span>
            <span className="font-mono font-semibold">{s.overallStatus}</span>
          </div>
        ))}
      </div>
    </div>
  </div>
);

export const ReportsPanel: React.FC<{ data: Phase4BootstrapPayload; notify: (m: string, k?: 'ok' | 'err') => void }> = ({ data, notify }) => {
  const downloadBlob = (blob: Blob, name: string) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <FileText className="w-4 h-4 text-cyan-600" /> GC Analytical Reports
        </h3>
        <p className="text-xs text-slate-500">Exports saved GC chromatograms, peak tables, calibration summaries, SST results, and compliance disclaimer.</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              if (!data.gcChromatograms[0]) {
                notify('Upload or simulate a GC chromatogram first before exporting a GC PDF report.', 'err');
                return;
              }
              const doc = exportGcPdf({
                chrom: data.gcChromatograms[0],
                sst: data.gcSstAnalyses[0],
                calibration: data.gcCalibrations[0],
                disclaimer: data.settings.reportDisclaimer,
              });
              doc.save('RxScholar_GC_Report.pdf');
              notify('Downloaded GC PDF report.');
            }}
            className="px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export GC PDF
          </button>
          <button
            type="button"
            onClick={() => {
              if (!data.gcChromatograms[0]) {
                notify('Upload or simulate a GC chromatogram first before exporting a GC Excel workbook.', 'err');
                return;
              }
              const blob = exportGcXlsxBlob({
                chrom: data.gcChromatograms[0],
                sst: data.gcSstAnalyses[0],
                calibration: data.gcCalibrations[0],
              });
              downloadBlob(blob, 'RxScholar_GC_Report.xlsx');
              notify('Downloaded GC Excel workbook.');
            }}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Export GC XLSX
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <FileText className="w-4 h-4 text-emerald-600" /> HPTLC Analytical Reports
        </h3>
        <p className="text-xs text-slate-500">Exports saved HPTLC plate tracks, validated Rf tables, densitograms, calibration results, and suitability records.</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              const doc = exportHptlcPdf({
                plate: data.hptlcPlates[0],
                densitogram: data.hptlcDensitograms[0],
                sst: data.hptlcSstAnalyses[0],
                calibration: data.hptlcCalibrations[0],
                disclaimer: data.settings.reportDisclaimer,
              });
              doc.save('RxScholar_HPTLC_Report.pdf');
              notify('Downloaded HPTLC PDF report.');
            }}
            className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export HPTLC PDF
          </button>
          <button
            type="button"
            onClick={() => {
              const blob = exportHptlcXlsxBlob({
                plate: data.hptlcPlates[0],
                densitogram: data.hptlcDensitograms[0],
                sst: data.hptlcSstAnalyses[0],
                calibration: data.hptlcCalibrations[0],
              });
              downloadBlob(blob, 'RxScholar_HPTLC_Report.xlsx');
              notify('Downloaded HPTLC Excel workbook.');
            }}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Export HPTLC XLSX
          </button>
        </div>
      </div>
    </div>
  );
};

export const LearningAcademyPanel: React.FC = () => {
  const [domain, setDomain] = useState<'gc' | 'hptlc'>('gc');
  const topics = domain === 'gc' ? GC_ACADEMY_TOPICS : HPTLC_ACADEMY_TOPICS;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold flex items-center gap-2 text-slate-900 dark:text-white">
          <BookOpen className="w-4 h-4 text-indigo-600" /> B.Pharm & M.Pharm Learning Academy
        </h3>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setDomain('gc')} className={`px-3 py-1 rounded text-xs font-semibold ${domain === 'gc' ? 'bg-cyan-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>GC Fundamentals ({GC_ACADEMY_TOPICS.length})</button>
          <button type="button" onClick={() => setDomain('hptlc')} className={`px-3 py-1 rounded text-xs font-semibold ${domain === 'hptlc' ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>HPTLC Fundamentals ({HPTLC_ACADEMY_TOPICS.length})</button>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {topics.map((t) => (
          <div key={t.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">{t.title}</h4>
            <p className="text-xs text-slate-700 dark:text-slate-300"><strong className="text-cyan-700 dark:text-cyan-400">B.Pharm:</strong> {t.bpharmSummary}</p>
            <p className="text-xs text-slate-600 dark:text-slate-400"><strong className="text-indigo-700 dark:text-indigo-400">M.Pharm:</strong> {t.mpharmDetail}</p>
          </div>
        ))}
      </div>
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1.5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Official Guidance Concept References (Not Reproduced SOPs)</h4>
        {PHASE4_REFERENCES.map((r) => (
          <p key={r.code} className="text-xs text-slate-600 dark:text-slate-400"><strong className="font-mono text-slate-900 dark:text-white">{r.code}:</strong> {r.title}</p>
        ))}
      </div>
    </div>
  );
};

export const TroubleshootingAndAIPanel: React.FC<{
  data: Phase4BootstrapPayload;
  isAuthenticated: boolean;
  notify: (m: string, k?: 'ok' | 'err') => void;
}> = ({ data, isAuthenticated, notify }) => {
  const [taskType, setTaskType] = useState<Phase4AITaskType>('gc_troubleshooting');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState<Phase4AIResponse | null>(null);

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return notify('Sign in to use the AI GC & HPTLC Assistant.', 'err');
    if (!prompt.trim()) return;
    setLoading(true);
    try {
      const ctx = `GC records: ${data.stats.gcChromatogramsCount} runs, ${data.stats.gcSstCount} SSTs. HPTLC records: ${data.stats.hptlcPlatesCount} plates, ${data.stats.hptlcDensitogramsCount} densitograms.`;
      const res = await GcHptlcService.aiAssist({ taskType, prompt, context: ctx });
      setReply(res.response);
    } catch (err: any) {
      notify(err.message || 'AI request failed.', 'err');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-6 space-y-3">
        <h3 className="text-sm font-bold flex items-center gap-2 text-slate-900 dark:text-white"><Wrench className="w-4 h-4 text-amber-600" /> GC & HPTLC Troubleshooting Guide</h3>
        {PHASE4_TROUBLESHOOTING.map((item, i) => (
          <div key={i} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <strong className="text-slate-900 dark:text-white">{item.symptom}</strong>
              <span className="px-1.5 py-0.5 rounded uppercase text-[10px] font-bold bg-slate-100 dark:bg-slate-800">{item.domain}</span>
            </div>
            <p className="text-slate-600 dark:text-slate-400"><strong>Possible Causes:</strong> {item.causes}</p>
            <p className="text-slate-700 dark:text-slate-300"><strong>Recommended Checks:</strong> {item.actions}</p>
          </div>
        ))}
      </div>

      <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-bold flex items-center gap-2 text-slate-900 dark:text-white"><Bot className="w-4 h-4 text-indigo-600" /> AI GC & HPTLC Assistant</h3>
        <p className="text-[11px] text-slate-500">Educational assistant with strict anti-fabrication guardrails. Never invents data, confirms identity from RT/Rf alone, or approves SST/batch release.</p>
        <form onSubmit={handleAsk} className="space-y-2.5">
          <select value={taskType} onChange={(e) => setTaskType(e.target.value as Phase4AITaskType)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
            {AI_TASKS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={4} placeholder="Ask about GC oven programming, carrier gas, peak tailing, HPTLC saturation, Rf warnings, or Kubelka–Munk densitometry..." className="w-full px-3 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
          <button type="submit" disabled={loading} className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5">
            <Send className="w-3.5 h-3.5" /> {loading ? 'Analyzing...' : 'Ask Assistant'}
          </button>
        </form>
        {reply && (
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 space-y-2 text-xs">
            <p className="text-[10px] font-mono uppercase text-slate-500">Source: {reply.source}{reply.model ? ` (${reply.model})` : ''}</p>
            <p className="whitespace-pre-wrap text-slate-800 dark:text-slate-200">{reply.answer}</p>
            {reply.evidenceSummary.length > 0 && (
              <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-300">
                {reply.evidenceSummary.map((x, i) => <li key={i}>{x}</li>)}
              </ul>
            )}
            <p className="text-[10px] text-amber-700 dark:text-amber-300 border-t border-slate-200 dark:border-slate-700 pt-1.5">{reply.disclaimer}</p>
          </div>
        )}
      </div>
    </div>
  );
};
