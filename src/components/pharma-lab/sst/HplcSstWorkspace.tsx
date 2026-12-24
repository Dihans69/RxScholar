import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  History,
  LayoutDashboard,
  PlusCircle,
  Search,
  ShieldCheck,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { HplcSstService, type SSTPermissions } from '../../../services/hplcSstService';
import { DEFAULT_SST_SETTINGS, SEED_SST_METHODS } from '../../../data/hplcSstSeedData';
import type {
  SSTAcceptanceCriterion,
  SSTAnalysisRecord,
  SSTDatasetProvenance,
  SSTInjectionRecord,
  SSTInstrumentConfig,
  SSTMethodRecord,
  SSTReviewStatus,
  SSTSectionId,
  SSTSettings,
} from '../../../types/hplcSst';
import { SstAnalysisWizard } from './SstAnalysisWizard';
import { SstInjectionBuilder } from './SstInjectionBuilder';
import { SstResultsDashboard } from './SstResultsDashboard';
import { SstMethodCriteriaManager } from './SstMethodCriteriaManager';
import { SstReportGenerator } from './SstReportGenerator';
import { SstTroubleshootingAndLearning } from './SstTroubleshootingAndLearning';

const NAV_ITEMS: Array<{ id: SSTSectionId; label: string; icon: React.ReactNode }> = [
  { id: 'overview', label: 'SST Overview', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
  { id: 'new-analysis', label: 'Create New SST Analysis', icon: <PlusCircle className="w-3.5 h-3.5" /> },
  { id: 'methods', label: 'HPLC Method Library', icon: <BookOpen className="w-3.5 h-3.5" /> },
  { id: 'injections', label: 'Standard Injection Workspace', icon: <FileSpreadsheet className="w-3.5 h-3.5" /> },
  { id: 'calculator', label: 'SST Calculation Engine', icon: <Calculator className="w-3.5 h-3.5" /> },
  { id: 'parameters', label: 'Chromatographic Parameters', icon: <Activity className="w-3.5 h-3.5" /> },
  { id: 'criteria', label: 'Acceptance Criteria', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
  { id: 'evaluation', label: 'SST Evaluation', icon: <ClipboardCheck className="w-3.5 h-3.5" /> },
  { id: 'history', label: 'SST History', icon: <History className="w-3.5 h-3.5" /> },
  { id: 'reports', label: 'SST Report Generator', icon: <FileText className="w-3.5 h-3.5" /> },
  { id: 'troubleshooting', label: 'SST Troubleshooting', icon: <Wrench className="w-3.5 h-3.5" /> },
  { id: 'learning', label: 'SST Learning Center', icon: <GraduationCap className="w-3.5 h-3.5" /> },
];

export const HplcSstWorkspace: React.FC = () => {
  const { user } = useAuth();
  const isAuthenticated = Boolean(user?.uid);

  const [section, setSection] = useState<SSTSectionId>('overview');
  const [loading, setLoading] = useState(true);
  const [methods, setMethods] = useState<SSTMethodRecord[]>(SEED_SST_METHODS);
  const [analyses, setAnalyses] = useState<SSTAnalysisRecord[]>([]);
  const [savedInstruments, setSavedInstruments] = useState<SSTInstrumentConfig[]>([]);
  const [settings, setSettings] = useState<SSTSettings>(DEFAULT_SST_SETTINGS);
  const [permissions, setPermissions] = useState<SSTPermissions>({
    canManageMethods: false,
    canApproveCriteria: false,
    canReviewAnalyses: false,
    canManageSettings: false,
    canViewAuditLogs: false,
  });
  const [stats, setStats] = useState({
    totalAnalyses: 0,
    passedAnalyses: 0,
    failedAnalyses: 0,
    pendingReviews: 0,
    draftMethods: 0,
    simulatedCount: 0,
    actualAndUploadedCount: 0,
  });

  const [activeAnalysisId, setActiveAnalysisId] = useState<string | null>(null);
  const [historySearch, setHistorySearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'actual' | 'uploaded' | 'simulation'>('all');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await HplcSstService.bootstrap();
      setMethods(res.methods);
      setAnalyses(res.analyses);
      setSavedInstruments(res.savedInstruments);
      setSettings(res.settings);
      setPermissions(res.permissions);
      setStats(res.stats);
      setActiveAnalysisId((prev) => prev && res.analyses.some((a) => a.id === prev) ? prev : res.analyses[0]?.id || null);
    } catch (e: any) {
      setLoadError(e?.message || 'Unable to load SST workspace data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap, user?.uid]);

  const activeAnalysis = useMemo(
    () => analyses.find((a) => a.id === activeAnalysisId) || null,
    [analyses, activeAnalysisId]
  );

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return analyses.filter((a) => {
      if (historyFilter !== 'all' && a.analysisType !== historyFilter) return false;
      if (!q) return true;
      return (
        a.analysisCode.toLowerCase().includes(q) ||
        a.title.toLowerCase().includes(q) ||
        a.methodId.toLowerCase().includes(q) ||
        a.analyteName.toLowerCase().includes(q)
      );
    });
  }, [analyses, historySearch, historyFilter]);

  const replaceAnalysis = (updated: SSTAnalysisRecord) => {
    setAnalyses((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    loadBootstrap();
  };

  const handleCreateAnalysis = async (payload: Partial<SSTAnalysisRecord>) => {
    const res = await HplcSstService.createAnalysis(payload);
    setActiveAnalysisId(res.analysis.id);
    await loadBootstrap();
    setSection('injections');
  };

  const handleSaveInjections = async (
    injections: SSTInjectionRecord[],
    provenance: SSTDatasetProvenance[]
  ) => {
    if (!activeAnalysis) return;
    const res = await HplcSstService.updateAnalysis(activeAnalysis.id, { injections, provenance });
    replaceAnalysis(res.analysis);
  };

  const handleEvaluate = async () => {
    if (!activeAnalysis) return;
    const res = await HplcSstService.evaluateAnalysis(activeAnalysis.id);
    replaceAnalysis(res.analysis);
  };

  const handleSubmitReview = async () => {
    if (!activeAnalysis) return;
    const res = await HplcSstService.submitForReview(activeAnalysis.id);
    replaceAnalysis(res.analysis);
  };

  const handleRecordReview = async (decision: SSTReviewStatus, comments: string) => {
    if (!activeAnalysis) return;
    const res = await HplcSstService.recordReview(activeAnalysis.id, decision, comments);
    replaceAnalysis(res.analysis);
  };

  const handleDeleteAnalysis = async (id: string) => {
    await HplcSstService.deleteAnalysis(id);
    await loadBootstrap();
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 2 ? [...prev, id] : [prev[1], id]
    );
  };

  const needAnalysisState = (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-3">
      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">No active SST analysis selected.</p>
      <p className="text-xs text-slate-500">
        {isAuthenticated
          ? 'Create a new actual, uploaded, or educational simulation analysis to begin.'
          : 'Sign in to create and save persistent HPLC SST analyses.'}
      </p>
      <button
        type="button"
        onClick={() => setSection('new-analysis')}
        className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-700"
      >
        Create New SST Analysis
      </button>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono uppercase text-teal-700 dark:text-teal-400 font-semibold">
              Pharma Lab → Phase 2 QC Engine
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              HPLC System Suitability Testing (SST)
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-3xl">
              Deterministic USP &lt;621&gt; / Ph. Eur. 2.2.46 system suitability calculator, method-specific criteria manager, provenance-tracked injection builder, and audit-logged review workflow.
            </p>
          </div>
          {activeAnalysis && (
            <div className="text-right">
              <div className="text-[10px] uppercase text-slate-400 font-semibold">Active Analysis</div>
              <select
                value={activeAnalysisId || ''}
                onChange={(e) => setActiveAnalysisId(e.target.value)}
                className="mt-0.5 px-2.5 py-1.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg max-w-[260px]"
              >
                {analyses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.analysisCode} · {a.title.slice(0, 26)} [{a.analysisType}]
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* 12-Section Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                section === item.id
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-500'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {loadError && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
          {loadError}
        </div>
      )}

      {/* 1. SST OVERVIEW */}
      {section === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total SST Analyses', val: stats.totalAnalyses, note: `${stats.actualAndUploadedCount} controlled · ${stats.simulatedCount} sim` },
              { label: 'Passed (Controlled)', val: stats.passedAnalyses, note: 'Excludes simulations' },
              { label: 'Failed (Controlled)', val: stats.failedAnalyses, note: 'Excludes simulations' },
              { label: 'Pending Reviews', val: stats.pendingReviews, note: 'Awaiting human review' },
              { label: 'Draft Methods', val: stats.draftMethods, note: 'Pending approval' },
              { label: 'Educational Sims', val: stats.simulatedCount, note: 'Labelled separately' },
            ].map((k) => (
              <div key={k.label} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
                <div className="text-[11px] text-slate-500 font-medium">{k.label}</div>
                <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white mt-1">
                  {loading ? '—' : k.val}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">{k.note}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <div className="text-sm font-bold text-slate-900 dark:text-white">Recently Evaluated Methods</div>
              <div className="space-y-2">
                {methods.slice(0, 5).map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{m.title}</div>
                      <div className="text-[11px] font-mono text-slate-500">{m.methodId} v{m.version} · {m.sourceType}</div>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500">{m.approvalStatus}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <div className="text-sm font-bold text-slate-900 dark:text-white">Quick Actions</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <button type="button" onClick={() => setSection('new-analysis')} className="p-3 rounded-lg border border-teal-300 dark:border-teal-800 bg-teal-50/60 dark:bg-teal-950/30 text-left font-semibold text-teal-800 dark:text-teal-200 hover:border-teal-500">
                  + Create New SST Analysis
                </button>
                <button type="button" onClick={() => setSection('methods')} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 text-left font-semibold hover:border-teal-500">
                  Browse HPLC Method Library
                </button>
                <button type="button" onClick={() => setSection('troubleshooting')} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 text-left font-semibold hover:border-teal-500">
                  16-Problem Troubleshooting Guide
                </button>
                <button type="button" onClick={() => setSection('learning')} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 text-left font-semibold hover:border-teal-500">
                  SST Learning Center & AI
                </button>
              </div>
              {!isAuthenticated && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                  Sign in to persist analyses, import CSV/XLSX/JSON files, and save audit-logged evaluations. Dashboard statistics reflect authorized database records only.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. CREATE NEW ANALYSIS WIZARD */}
      {section === 'new-analysis' && (
        <SstAnalysisWizard
          methods={methods}
          savedInstruments={savedInstruments}
          allowSimulations={settings.allowEducationalSimulations}
          isAuthenticated={isAuthenticated}
          userEmail={user?.email || undefined}
          onSaveInstrument={async (inst) => {
            const res = await HplcSstService.saveInstrument(inst);
            setSavedInstruments((prev) => [res.instrument, ...prev.filter((i) => i.id !== res.instrument.id)]);
          }}
          onCreateAnalysis={handleCreateAnalysis}
          onCancel={() => setSection('overview')}
        />
      )}

      {/* 3 & 7. METHOD LIBRARY / ACCEPTANCE CRITERIA */}
      {(section === 'methods' || section === 'criteria') && (
        <SstMethodCriteriaManager
          methods={methods}
          viewMode={section}
          canApprove={permissions.canApproveCriteria}
          isAuthenticated={isAuthenticated}
          onCreateMethod={async (p) => { await HplcSstService.createMethod(p); await loadBootstrap(); }}
          onApproveMethod={async (id) => { await HplcSstService.approveMethod(id); await loadBootstrap(); }}
          onAddCriterion={async (mId, c: Omit<SSTAcceptanceCriterion, 'id' | 'methodId' | 'methodVersion' | 'approvalStatus' | 'version' | 'approvedBy' | 'approvedAt'>) => {
            await HplcSstService.addCriterion(mId, c);
            await loadBootstrap();
          }}
          onApproveCriterion={async (cId) => { await HplcSstService.approveCriterion(cId); await loadBootstrap(); }}
        />
      )}

      {/* 4. STANDARD INJECTION WORKSPACE */}
      {section === 'injections' &&
        (activeAnalysis ? (
          <SstInjectionBuilder
            key={activeAnalysis.id}
            analysis={activeAnalysis}
            userEmail={user?.email || 'user'}
            onSaveInjections={handleSaveInjections}
          />
        ) : (
          needAnalysisState
        ))}

      {/* 5, 6, 8. CALC ENGINE / PARAMETERS / EVALUATION */}
      {(section === 'calculator' || section === 'parameters' || section === 'evaluation') &&
        (activeAnalysis ? (
          <SstResultsDashboard
            analysis={activeAnalysis}
            mode={section}
            canReview={permissions.canReviewAnalyses}
            onEvaluate={handleEvaluate}
            onSubmitForReview={handleSubmitReview}
            onRecordReview={handleRecordReview}
          />
        ) : (
          needAnalysisState
        ))}

      {/* 9. SST HISTORY & COMPARISON */}
      {section === 'history' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <History className="w-4 h-4 text-teal-600" /> SST Analysis History
            </h3>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search code, title, analyte…"
                  className="pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <select
                value={historyFilter}
                onChange={(e) => setHistoryFilter(e.target.value as any)}
                className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="all">All Types</option>
                <option value="actual">Actual Only</option>
                <option value="uploaded">Uploaded Only</option>
                <option value="simulation">Simulations Only</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="p-2">Compare</th>
                  <th className="p-2">Code</th>
                  <th className="p-2">Title</th>
                  <th className="p-2">Type</th>
                  <th className="p-2">Technical Status</th>
                  <th className="p-2">Reviewer</th>
                  <th className="p-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredHistory.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="p-2">
                      <input type="checkbox" checked={compareIds.includes(a.id)} onChange={() => toggleCompare(a.id)} />
                    </td>
                    <td className="p-2 font-mono">{a.analysisCode}</td>
                    <td className="p-2 font-semibold">{a.title}</td>
                    <td className="p-2 font-mono uppercase text-[10px]">{a.analysisType}</td>
                    <td className="p-2 font-mono text-[11px]">{a.evaluation?.overallTechnicalStatus || 'NOT EVALUATED'}</td>
                    <td className="p-2 text-[11px]">{a.reviewStatus}</td>
                    <td className="p-2 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => { setActiveAnalysisId(a.id); setSection('evaluation'); }}
                        className="text-teal-700 dark:text-teal-400 font-semibold hover:underline"
                      >
                        Open
                      </button>
                      {!a.isLocked && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAnalysis(a.id)}
                          className="text-rose-600 hover:underline inline-flex items-center gap-0.5"
                        >
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredHistory.length === 0 && (
                  <tr><td colSpan={7} className="p-6 text-center text-slate-500">No SST records match the current filter.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {compareIds.length === 2 && (
            <div className="border border-teal-200 dark:border-teal-800 bg-teal-50/40 dark:bg-teal-950/20 rounded-lg p-3 space-y-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600" /> Side-by-Side Comparison
              </div>
              {(() => {
                const a1 = analyses.find((x) => x.id === compareIds[0]);
                const a2 = analyses.find((x) => x.id === compareIds[1]);
                if (!a1 || !a2) return null;
                const keys = ['area_rsd', 'rt_rsd', 'resolution', 'plates', 'tailing_factor', 'retention_factor'];
                return (
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="text-[10px] uppercase text-slate-500">
                        <th className="py-1">Parameter</th>
                        <th className="py-1 font-mono">{a1.analysisCode} ({a1.analysisType})</th>
                        <th className="py-1 font-mono">{a2.analysisCode} ({a2.analysisType})</th>
                      </tr>
                    </thead>
                    <tbody>
                      {keys.map((k) => {
                        const c1 = a1.calculations.find((c) => c.parameterKey === k);
                        const c2 = a2.calculations.find((c) => c.parameterKey === k);
                        return (
                          <tr key={k} className="border-t border-slate-200 dark:border-slate-700">
                            <td className="py-1 font-medium">{c1?.parameterName || c2?.parameterName || k}</td>
                            <td className="py-1 font-mono">{c1?.available ? `${c1.formattedValue} ${c1.unit}` : 'N/A'}</td>
                            <td className="py-1 font-mono">{c2?.available ? `${c2.formattedValue} ${c2.unit}` : 'N/A'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* 10. REPORT GENERATOR */}
      {section === 'reports' &&
        (activeAnalysis ? (
          <SstReportGenerator analysis={activeAnalysis} footerDisclaimer={settings.reportFooterDisclaimer} />
        ) : (
          needAnalysisState
        ))}

      {/* 11 & 12. TROUBLESHOOTING & LEARNING + AI ASSISTANT */}
      {(section === 'troubleshooting' || section === 'learning') && (
        <SstTroubleshootingAndLearning
          mode={section}
          activeAnalysis={activeAnalysis}
          aiEnabled={settings.aiEnabled}
        />
      )}
    </div>
  );
};
