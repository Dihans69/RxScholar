import React, { useEffect, useState } from 'react';
import {
  Activity,
  BriefcaseMedical,
  ExternalLink,
  FilePlus2,
  GraduationCap,
  LayoutDashboard,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PvCenterService, type PVBootstrapPayload } from '../../services/pvCenterService';
import { PvReportingForms } from './PvReportingForms';
import { PvCaseWorkspace } from './PvCaseWorkspace';
import { PvSafetyIntelligence } from './PvSafetyIntelligence';
import { PvAcademyAndResearch } from './PvAcademyAndResearch';
import { PvAssistantDrawer } from './PvAssistantDrawer';
import type { PVAIJobRecord } from '../../types/pharmacovigilanceCenter';

interface PharmacovigilanceCenterShellProps {
  onNavigateTab?: (tab: string) => void;
  initialDrug?: string;
}

type MainSection = 'dashboard' | 'reporting' | 'intelligence' | 'cases' | 'academy';

export const PharmacovigilanceCenterShell: React.FC<PharmacovigilanceCenterShellProps> = ({
  initialDrug = '',
}) => {
  const [section, setSection] = useState<MainSection>(initialDrug ? 'intelligence' : 'dashboard');
  const [bootstrap, setBootstrap] = useState<PVBootstrapPayload | null>(null);
  const [includeSim, setIncludeSim] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedCaseId, setSelectedCaseId] = useState<string | undefined>(undefined);
  const [reportPrefillDrug, setReportPrefillDrug] = useState('');
  const [intelDrug, setIntelDrug] = useState(initialDrug);

  // Assistant Drawer
  const [aiOpen, setAiOpen] = useState(false);
  const [aiCaseId, setAiCaseId] = useState<string | undefined>(undefined);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiTask, setAiTask] = useState<PVAIJobRecord['taskType']>('chat');

  const loadBootstrap = async (withSim = includeSim) => {
    setLoading(true);
    setError(null);
    try {
      const data = await PvCenterService.bootstrap(withSim);
      setBootstrap(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load Pharmacovigilance Center.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBootstrap(includeSim);
  }, [includeSim]);

  useEffect(() => {
    if (initialDrug) {
      setIntelDrug(initialDrug);
      setSection('intelligence');
    }
  }, [initialDrug]);

  const openAssistant = (opts?: { caseId?: string; prompt?: string; taskType?: PVAIJobRecord['taskType'] }) => {
    setAiCaseId(opts?.caseId);
    setAiPrompt(opts?.prompt || '');
    setAiTask(opts?.taskType || 'chat');
    setAiOpen(true);
  };

  if (loading && !bootstrap) {
    return (
      <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Loading RxScholar Pharmacovigilance Center…
      </div>
    );
  }

  if (error && !bootstrap) {
    return (
      <div className="p-6 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-300">
        {error}
      </div>
    );
  }

  if (!bootstrap) return null;

  const a = bootstrap.analytics;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Pharmacovigilance Center
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Educational, research, and internal ADR documentation workspace — not an officially authorized PvPI, CDSCO, WHO, or FDA regulatory reporting system.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openAssistant()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 px-3 py-2 text-xs font-medium text-teal-800 dark:text-teal-300 hover:bg-teal-100/70"
          >
            <Sparkles className="w-3.5 h-3.5" /> PV Assistant
          </button>
          <button
            type="button"
            onClick={() => setSection('reporting')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white px-3.5 py-2 text-xs font-semibold"
          >
            <FilePlus2 className="w-3.5 h-3.5" /> New ADR Report
          </button>
        </div>
      </div>

      {/* 5 Main Navigation Areas */}
      <nav className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2 text-xs">
        {([
          ['dashboard', 'PV Dashboard', LayoutDashboard],
          ['reporting', 'Reporting Center', FilePlus2],
          ['intelligence', 'Safety Intelligence', Activity],
          ['cases', 'Professional Workspace (ICSR)', BriefcaseMedical],
          ['academy', 'Learning & Research', GraduationCap],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-medium transition-colors ${
              section === id
                ? 'bg-slate-900 text-white dark:bg-teal-700'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </nav>

      {/* Main Content */}
      {section === 'dashboard' && (
        <div className="space-y-5">
          {/* Honesty Notice & Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 px-4 py-2.5 text-xs text-amber-950 dark:text-amber-200">
            <span className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
              {a.limitationsNote}
            </span>
            <label className="flex items-center gap-1.5 font-medium whitespace-nowrap cursor-pointer">
              <input type="checkbox" checked={includeSim} onChange={(e) => setIncludeSim(e.target.checked)} />
              Include Educational Simulations ({a.simulationReports})
            </label>
          </div>

          {/* KPI Strip — strictly actual permitted records */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 tabular-nums">
            {[
              ['Permitted Reports', a.totalReports, `${a.realReports} real`],
              ['Awaiting Review', a.awaitingReview, `${a.validatedCases} valid ICSR`],
              ['Serious (ICH E2A)', a.seriousCases, `${a.nonSeriousCases} non-serious`],
              ['Follow-up Needed', a.requiringFollowUp, `${a.awaitingCausality} pend. causality`],
              ['Signals in Review', a.signalsUnderReview, `${a.completedAssessments} approved`],
              ['Published Alerts', a.publishedAlerts, `${bootstrap.terminologyCount} ref terms`],
            ].map(([label, val, sub]) => (
              <div key={String(label)} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
                <p className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">{val}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{sub}</p>
              </div>
            ))}
          </div>

          {/* Charts + Missing Data Disclosure */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-3">
                Permitted Reports by Status (Raw Counts — Never Population Incidence)
              </h3>
              {a.byStatus.length === 0 ? (
                <div className="h-52 flex items-center justify-center text-xs text-slate-500 text-center px-6">
                  No submitted reports in your permitted scope yet. RxScholar strictly refuses to display fabricated ADR counts.
                </div>
              ) : (
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={a.byStatus}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#0f766e" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">Data Completeness & Missing Counts</h3>
              <div className="space-y-1.5 tabular-nums">
                <div className="flex justify-between"><span>Missing Age / Group</span><strong>{a.missingDataCounts.missingAgeGroup}</strong></div>
                <div className="flex justify-between"><span>Missing Sex</span><strong>{a.missingDataCounts.missingSex}</strong></div>
                <div className="flex justify-between"><span>Missing Outcome</span><strong>{a.missingDataCounts.missingOutcome}</strong></div>
                <div className="flex justify-between"><span>Missing Onset Date</span><strong>{a.missingDataCounts.missingOnsetDate}</strong></div>
              </div>
              <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Official PvPI Portals</p>
                {bootstrap.settings.pvpiOfficialReferences.map((r) => (
                  <a
                    key={r.url}
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between text-[11px] text-teal-700 dark:text-teal-400 hover:underline"
                  >
                    <span>{r.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {section === 'reporting' && (
        <PvReportingForms
          bootstrap={bootstrap}
          prefillDrug={reportPrefillDrug}
          onSubmitted={(caseId) => {
            setSelectedCaseId(caseId);
            void loadBootstrap();
            setSection('cases');
          }}
        />
      )}

      {section === 'intelligence' && (
        <PvSafetyIntelligence
          bootstrap={bootstrap}
          initialDrug={intelDrug}
          onStartReportForDrug={(drug) => {
            setReportPrefillDrug(drug);
            setSection('reporting');
          }}
        />
      )}

      {section === 'cases' && (
        <PvCaseWorkspace
          bootstrap={bootstrap}
          selectedCaseId={selectedCaseId}
          onAskAIForCase={(cid, prompt, taskType) => openAssistant({ caseId: cid, prompt, taskType })}
        />
      )}

      {section === 'academy' && (
        <PvAcademyAndResearch
          onAskAI={(prompt, taskType) => openAssistant({ prompt, taskType })}
        />
      )}

      <PvAssistantDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        caseId={aiCaseId}
        initialPrompt={aiPrompt}
        initialTaskType={aiTask}
        aiDisclaimer={bootstrap.aiDisclaimer}
      />
    </div>
  );
};
