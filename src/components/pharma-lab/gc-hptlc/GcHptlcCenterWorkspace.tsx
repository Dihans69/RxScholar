import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Database,
  FileText,
  FlaskConical,
  GitCompare,
  Layers,
  RefreshCw,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { GcHptlcService, type Phase4Permissions } from '../../../services/gcHptlcService';
import { GcWorkspace } from './GcWorkspace';
import { HptlcWorkspace } from './HptlcWorkspace';
import {
  ComparisonPanel,
  DataAndHistoryPanel,
  LearningAcademyPanel,
  ReportsPanel,
  TroubleshootingAndAIPanel,
} from './Phase4SharedPanels';
import type {
  Phase4BootstrapPayload,
  Phase4SectionId,
} from '../../../types/gcHptlc';

const DEFAULT_PERMS: Phase4Permissions = {
  manageGCMethods: false,
  approveGCCriteria: false,
  reviewGCAnalyses: false,
  manageHPTLCMethods: false,
  approveHPTLCCriteria: false,
  reviewHPTLCAnalyses: false,
  managePhase4Settings: false,
  viewAuditLogs: false,
};

const MODULES: Array<{
  id: Phase4SectionId;
  label: string;
  group: 'GC' | 'HPTLC' | 'Shared';
  desc: string;
}> = [
  { id: 'gc-analysis', label: 'GC Analysis', group: 'GC', desc: 'GC signal import, peak integration & quantitative calibration.' },
  { id: 'gc-sst', label: 'GC System Suitability', group: 'GC', desc: 'Method-specific GC SST evaluation with approval gates.' },
  { id: 'gc-viewer', label: 'GC Chromatogram Analyzer', group: 'GC', desc: 'Interactive GC peak viewer & immutable reprocessing.' },
  { id: 'gc-methods', label: 'GC Method Library', group: 'GC', desc: 'Oven ramps, columns, carrier gas & detector configs.' },
  { id: 'gc-injections', label: 'GC Injection Workspace', group: 'GC', desc: 'Editable injection sequence builder with CSV export.' },
  { id: 'hptlc-analysis', label: 'HPTLC Analysis', group: 'HPTLC', desc: 'Plate visualization, Rf validation & densitometry.' },
  { id: 'hptlc-densitometry', label: 'HPTLC Densitometry', group: 'HPTLC', desc: 'Numerical scan traces, peaks & Kubelka–Munk quantitation.' },
  { id: 'hptlc-sst', label: 'HPTLC Suitability', group: 'HPTLC', desc: '4-category method-specific HPTLC suitability checks.' },
  { id: 'hptlc-plate-viewer', label: 'HPTLC Image & Plate Analysis', group: 'HPTLC', desc: 'Non-destructive plate viewer, tracks, spots & exact Rf.' },
  { id: 'hptlc-methods', label: 'HPTLC Method Library', group: 'HPTLC', desc: 'Sorbents, chambers, saturation & visualization SOPs.' },
  { id: 'comparison', label: 'Standard vs Sample / Compare', group: 'Shared', desc: 'Side-by-side technique matrix & non-interchangeability guard.' },
  { id: 'data-management', label: 'Chromatographic Data Mgmt', group: 'Shared', desc: 'Immutable originals, SHA-256 hashes & simulation separation.' },
  { id: 'history', label: 'Analysis History', group: 'Shared', desc: 'Complete GC & HPTLC evaluation and upload log.' },
  { id: 'reports', label: 'Reports (PDF / XLSX)', group: 'Shared', desc: 'Export GC and HPTLC records with disclaimers.' },
  { id: 'learning', label: 'Learning Academy', group: 'Shared', desc: 'B.Pharm & M.Pharm GC and HPTLC fundamentals.' },
  { id: 'troubleshooting', label: 'Troubleshooting & AI', group: 'Shared', desc: 'Structured checklists + guarded AI assistant.' },
];

export const GcHptlcCenterWorkspace: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const { user } = useAuth();
  const isAuthenticated = Boolean(user?.uid);

  const [section, setSection] = useState<Phase4SectionId>('overview');
  const [data, setData] = useState<Phase4BootstrapPayload | null>(null);
  const [permissions, setPermissions] = useState<Phase4Permissions>(DEFAULT_PERMS);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; kind: 'ok' | 'err' } | null>(null);

  const notify = useCallback((msg: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ msg, kind });
    setTimeout(() => setToast((t) => (t?.msg === msg ? null : t)), 4500);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await GcHptlcService.bootstrap();
      setData(res);
      setPermissions(res.permissions || DEFAULT_PERMS);
    } catch (err: any) {
      notify(err.message || 'Failed to load Phase 4 GC & HPTLC Center.', 'err');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    refresh();
  }, [refresh, user?.uid]);

  const navButtons: Array<{ id: Phase4SectionId; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Center Overview', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'gc-analysis', label: 'GC Workspace', icon: <FlaskConical className="w-3.5 h-3.5" /> },
    { id: 'hptlc-analysis', label: 'HPTLC Workspace', icon: <Activity className="w-3.5 h-3.5" /> },
    { id: 'comparison', label: 'Comparison', icon: <GitCompare className="w-3.5 h-3.5" /> },
    { id: 'data-management', label: 'Data & History', icon: <Database className="w-3.5 h-3.5" /> },
    { id: 'reports', label: 'Reports', icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'learning', label: 'Academy', icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: 'troubleshooting', label: 'Troubleshooting & AI', icon: <Wrench className="w-3.5 h-3.5" /> },
  ];

  const isGcSection = ['gc-analysis', 'gc-methods', 'gc-injections', 'gc-viewer', 'gc-sst'].includes(section);
  const isHptlcSection = ['hptlc-analysis', 'hptlc-methods', 'hptlc-plate-viewer', 'hptlc-densitometry', 'hptlc-sst'].includes(section);

  const gcInitialTab =
    section === 'gc-methods'
      ? 'methods'
      : section === 'gc-injections'
      ? 'injections'
      : section === 'gc-sst'
      ? 'sst'
      : 'viewer';

  const hptlcInitialTab =
    section === 'hptlc-methods'
      ? 'methods'
      : section === 'hptlc-densitometry'
      ? 'densitometry'
      : section === 'hptlc-sst'
      ? 'sst'
      : 'plate-viewer';

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            {onBack && (
              <button type="button" onClick={onBack} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
              Pharma Lab → Chromatography → Phase 4
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            Advanced GC & HPTLC Center
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-3xl">
            Separate analytical workspaces for Gas Chromatography (GC) and High-Performance Thin-Layer Chromatography (HPTLC) with immutable raw storage, validated Rf calculation, weighted calibration, method-specific suitability, and AI educational guidance.
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {toast && (
        <div className={`px-4 py-2.5 rounded-lg border text-xs font-semibold ${toast.kind === 'err' ? 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200' : 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'}`}>
          {toast.msg}
        </div>
      )}

      {/* Top Navigation */}
      <div className="flex flex-wrap gap-1.5">
        {navButtons.map((b) => {
          const active =
            section === b.id ||
            (b.id === 'gc-analysis' && isGcSection) ||
            (b.id === 'hptlc-analysis' && isHptlcSection) ||
            (b.id === 'data-management' && section === 'history');
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => setSection(b.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                active
                  ? 'bg-slate-900 text-white dark:bg-cyan-600'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {b.icon} {b.label}
            </button>
          );
        })}
      </div>

      {loading || !data ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
          Loading Phase 4 GC & HPTLC Center…
        </div>
      ) : (
        <>
          {/* Overview Dashboard */}
          {section === 'overview' && (
            <div className="space-y-4">
              {/* Real-Data KPI Strip */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: 'GC Methods', value: data.stats.gcMethodsCount, tone: 'text-cyan-600' },
                  { label: 'GC Chromatograms', value: data.stats.gcChromatogramsCount, tone: 'text-cyan-600' },
                  { label: 'GC SST Runs', value: data.stats.gcSstCount, tone: 'text-cyan-600' },
                  { label: 'HPTLC Plates', value: data.stats.hptlcPlatesCount, tone: 'text-emerald-600' },
                  { label: 'HPTLC Densitograms', value: data.stats.hptlcDensitogramsCount, tone: 'text-emerald-600' },
                  { label: 'Simulations (Labeled)', value: data.stats.simulationCount, tone: 'text-amber-600' },
                ].map((k) => (
                  <div key={k.label} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{k.label}</p>
                    <p className={`text-2xl font-bold font-mono tabular-nums mt-1 ${k.tone}`}>{k.value}</p>
                  </div>
                ))}
              </div>

              {!isAuthenticated && (
                <div className="bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 rounded-xl p-3.5 text-xs text-sky-900 dark:text-sky-200 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  Sign in to upload GC signals, HPTLC plate images, save sequences/calibrations, and evaluate suitability records.
                </div>
              )}

              {/* 16 Module Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {MODULES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSection(m.id)}
                    className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-cyan-500 dark:hover:border-cyan-500 rounded-xl p-4 transition-colors space-y-1.5"
                  >
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                        m.group === 'GC'
                          ? 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300'
                          : m.group === 'HPTLC'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {m.group}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{m.label}</h3>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">{m.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {isGcSection && (
            <GcWorkspace
              key={gcInitialTab}
              data={data}
              permissions={permissions}
              isAuthenticated={isAuthenticated}
              initialTab={gcInitialTab}
              onRefresh={refresh}
              notify={notify}
            />
          )}

          {isHptlcSection && (
            <HptlcWorkspace
              key={hptlcInitialTab}
              data={data}
              permissions={permissions}
              isAuthenticated={isAuthenticated}
              initialTab={hptlcInitialTab}
              onRefresh={refresh}
              notify={notify}
            />
          )}

          {section === 'comparison' && <ComparisonPanel data={data} />}
          {(section === 'data-management' || section === 'history') && <DataAndHistoryPanel data={data} />}
          {section === 'reports' && <ReportsPanel data={data} notify={notify} />}
          {section === 'learning' && <LearningAcademyPanel />}
          {section === 'troubleshooting' && (
            <TroubleshootingAndAIPanel data={data} isAuthenticated={isAuthenticated} notify={notify} />
          )}
        </>
      )}
    </div>
  );
};
