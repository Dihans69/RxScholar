import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Download,
  FileCode2,
  History,
  MessageSquarePlus,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  PvCenterService,
  type PVBootstrapPayload,
  type PVCaseDetailPayload,
} from '../../services/pvCenterService';
import type {
  PVCaseRecord,
  PVCaseStatus,
  PVDuplicateCandidate,
  PVE2BR3ValidationResult,
  PVTerminologyEntry,
  PVWHOUMCCategory,
} from '../../types/pharmacovigilanceCenter';

interface PvCaseWorkspaceProps {
  bootstrap: PVBootstrapPayload;
  selectedCaseId?: string;
  onAskAIForCase?: (caseId: string, prompt: string, taskType: any) => void;
}

const CASE_STATUSES: PVCaseStatus[] = [
  'Received',
  'Awaiting Validation',
  'Incomplete',
  'Duplicate Under Review',
  'Validated',
  'Medical Review',
  'Assessment Pending',
  'Follow-up Required',
  'Quality Review',
  'Closed',
  'Archived',
];

const WHO_UMC_CATEGORIES: PVWHOUMCCategory[] = [
  'Certain',
  'Probable / Likely',
  'Possible',
  'Unlikely',
  'Conditional / Unclassified',
  'Unassessable / Unclassifiable',
];

type DossierTab = 'overview' | 'validation' | 'duplicates' | 'coding' | 'causality' | 'followups' | 'e2b' | 'audit';

export const PvCaseWorkspace: React.FC<PvCaseWorkspaceProps> = ({
  bootstrap,
  selectedCaseId,
  onAskAIForCase,
}) => {
  const [cases, setCases] = useState<PVCaseRecord[]>([]);
  const [includeSim, setIncludeSim] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [activeId, setActiveId] = useState<string | null>(selectedCaseId || null);
  const [detail, setDetail] = useState<PVCaseDetailPayload | null>(null);
  const [tab, setTab] = useState<DossierTab>('overview');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Status / Narrative
  const [narrativeDraft, setNarrativeDraft] = useState('');
  const [newStatus, setNewStatus] = useState<PVCaseStatus>('Awaiting Validation');
  const [statusReason, setStatusReason] = useState('');

  // Follow-up
  const [fuQuestion, setFuQuestion] = useState('');
  const [fuReason, setFuReason] = useState('');
  const [fuResponse, setFuResponse] = useState('');

  // Coding
  const [termQuery, setTermQuery] = useState('');
  const [termResults, setTermResults] = useState<PVTerminologyEntry[]>([]);
  const [codeVerbatim, setCodeVerbatim] = useState('');
  const [codeTerm, setCodeTerm] = useState('');
  const [codeValue, setCodeValue] = useState('');

  // Causality (WHO-UMC + Optional Naranjo)
  const [whoCategory, setWhoCategory] = useState<PVWHOUMCCategory>('Possible');
  const [whoJustification, setWhoJustification] = useState('');
  const [naranjoAnswers, setNaranjoAnswers] = useState<Record<number, 'yes' | 'no' | 'unknown'>>({});

  // E2B(R3)
  const [e2b, setE2b] = useState<PVE2BR3ValidationResult | null>(null);

  const loadCases = async () => {
    setLoading(true);
    try {
      const res = await PvCenterService.listCases(includeSim);
      setCases(res.cases);
      if (!activeId && res.cases.length > 0) setActiveId(res.cases[0].id);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Could not load cases.' });
    } finally {
      setLoading(false);
    }
  };

  const loadDetail = async (id: string) => {
    try {
      const d = await PvCenterService.getCaseDetail(id);
      setDetail(d);
      setNarrativeDraft(d.pvCase.narrative || '');
      setNewStatus(d.pvCase.status);
      setCodeVerbatim(d.pvCase.reactionTerms[0] || '');
      setE2b(null);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to open case dossier.' });
    }
  };

  useEffect(() => {
    void loadCases();
  }, [includeSim]);

  useEffect(() => {
    if (selectedCaseId) setActiveId(selectedCaseId);
  }, [selectedCaseId]);

  useEffect(() => {
    if (activeId) void loadDetail(activeId);
  }, [activeId]);

  useEffect(() => {
    let cancel = false;
    PvCenterService.listTerminology(termQuery)
      .then((res) => {
        if (!cancel) setTermResults(res.entries.slice(0, 12));
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, [termQuery]);

  const filtered = cases.filter((c) => {
    const q = search.toLowerCase().trim();
    if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
    if (!q) return true;
    return (
      c.internalCaseId.toLowerCase().includes(q) ||
      c.suspectedDrugs.some((d) => d.toLowerCase().includes(q)) ||
      c.reactionTerms.some((r) => r.toLowerCase().includes(q))
    );
  });

  const handleStatusUpdate = async () => {
    if (!detail) return;
    try {
      await PvCenterService.updateCaseStatus(detail.pvCase.id, {
        status: newStatus,
        narrative: narrativeDraft,
        reason: statusReason || `Updated workflow status to ${newStatus}`,
      });
      setStatusReason('');
      setFeedback({ type: 'ok', text: 'Case status and narrative saved with audit entry.' });
      await loadDetail(detail.pvCase.id);
      await loadCases();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Update failed.' });
    }
  };

  const handleFollowUp = async () => {
    if (!detail || (!fuQuestion.trim() && !fuResponse.trim())) return;
    try {
      await PvCenterService.addFollowUp(detail.pvCase.id, {
        requestedInformation: fuQuestion || 'Reporter follow-up update',
        reason: fuReason || 'Clarification requested',
        responseText: fuResponse || undefined,
      });
      setFuQuestion('');
      setFuReason('');
      setFuResponse('');
      setFeedback({ type: 'ok', text: 'Follow-up recorded without overwriting original report.' });
      await loadDetail(detail.pvCase.id);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to add follow-up.' });
    }
  };

  const handleAssignCode = async () => {
    if (!detail || !codeTerm.trim()) return;
    try {
      await PvCenterService.addCoding(detail.pvCase.id, {
        targetType: 'reaction',
        verbatimText: codeVerbatim || detail.pvCase.reactionTerms[0] || 'Reaction',
        terminologySystem: 'RxScholar Basic Classification (Unlicensed)',
        terminologyVersion: 'Unlicensed Basic Mode',
        codedCode: codeValue || 'UNLICENSED-LOCAL',
        codedTerm: codeTerm,
        isLicenseVerified: false,
      });
      setCodeTerm('');
      setCodeValue('');
      setFeedback({ type: 'ok', text: 'Terminology code saved (labeled Unlicensed Basic Mode).' });
      await loadDetail(detail.pvCase.id);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Coding failed.' });
    }
  };

  const handleSaveWHOUMC = async () => {
    if (!detail) return;
    try {
      await PvCenterService.saveAssessment(detail.pvCase.id, {
        method: 'WHO-UMC',
        whoUmc: {
          method: 'WHO-UMC',
          category: whoCategory,
          prompts: {
            temporalRelationship: 'Reviewed from case dates',
            alternativeExplanations: 'Assessed against concomitant meds/history',
            dechallengeResponse: detail.report.reactions[0]?.dechallenge || 'unknown',
            rechallengeResponse: detail.report.reactions[0]?.rechallenge || 'unknown',
            biologicalPlausibility: 'Requires medical reviewer confirmation',
            knownReactionInfo: 'Cross-check Drug Safety Profile',
            clinicalEvidence: detail.report.reactions[0]?.clinicalFindings || 'Not provided',
            documentationCompleteness: detail.pvCase.validation?.isValidMinimumICSR ? 'Minimum ICSR met' : 'Incomplete',
          },
        },
        finalCategory: whoCategory,
        justification: whoJustification || 'Drafted by reviewer; awaits qualified medical approval.',
        evidenceReviewed: 'Internal RxScholar report record',
      });
      setWhoJustification('');
      setFeedback({ type: 'ok', text: 'WHO-UMC assessment saved as pending medical review.' });
      await loadDetail(detail.pvCase.id);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Assessment failed.' });
    }
  };

  const handleSaveNaranjo = async () => {
    if (!detail) return;
    try {
      await PvCenterService.saveAssessment(detail.pvCase.id, {
        method: 'Naranjo (Educational/Optional)',
        naranjoAnswers,
        justification: 'Optional educational Naranjo calculation (never replaces qualified WHO-UMC clinical judgement).',
      });
      setFeedback({ type: 'ok', text: 'Naranjo educational assessment recorded.' });
      await loadDetail(detail.pvCase.id);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Naranjo calculation failed.' });
    }
  };

  const handleReviewAssessment = async (assessmentId: string, decision: 'approved' | 'rejected') => {
    if (!detail) return;
    try {
      await PvCenterService.reviewAssessment(
        detail.pvCase.id,
        assessmentId,
        decision,
        decision === 'approved' ? 'Approved by qualified medical reviewer.' : 'Returned for additional clinical clarification.'
      );
      setFeedback({ type: 'ok', text: `Assessment ${decision}.` });
      await loadDetail(detail.pvCase.id);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Approval requires managePVMedicalReview permission.' });
    }
  };

  const handleDuplicateResolve = async (dup: PVDuplicateCandidate, resolution: PVDuplicateCandidate['status']) => {
    try {
      await PvCenterService.resolveDuplicate(dup.id, resolution, `Resolved as ${resolution} during human triage.`);
      setFeedback({ type: 'ok', text: `Duplicate flag updated to ${resolution}. Originals preserved.` });
      if (detail) await loadDetail(detail.pvCase.id);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Could not resolve duplicate.' });
    }
  };

  const handleLoadE2B = async () => {
    if (!detail) return;
    try {
      const res = await PvCenterService.getE2BR3(detail.pvCase.id);
      setE2b(res.e2b);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'E2B(R3) generation failed.' });
    }
  };

  const isReviewer = bootstrap.actor.isReviewer;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            ICSR Case Processing Workspace
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isReviewer
              ? 'Full reviewer mode — you can validate, code, review duplicates, record follow-ups, and run causality workflows.'
              : 'Reporter mode — you can inspect and add follow-ups ONLY to your own saved reports.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => PvCenterService.downloadCasesCsv(filtered)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV (De-identified)
          </button>
          <button
            type="button"
            onClick={loadCases}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-3 py-2 text-xs flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
              : 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-[11px] underline">Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Queue */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col max-h-[720px]">
          <div className="p-3 border-b border-slate-100 dark:border-slate-800 space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, drug, or reaction…"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-[11px] flex-1"
              >
                <option value="ALL">All Statuses</option>
                {CASE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                <input type="checkbox" checked={includeSim} onChange={(e) => setIncludeSim(e.target.checked)} />
                Show Sims
              </label>
            </div>
          </div>

          <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 flex-1">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No permitted ICSR records yet. Submit a report in the Reporting Center to begin case processing. RxScholar never seeds fake ADR cases.
              </div>
            ) : (
              filtered.map((c) => {
                const selected = c.id === activeId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveId(c.id)}
                    className={`w-full text-left p-3 transition-colors ${
                      selected
                        ? 'bg-teal-50/70 dark:bg-teal-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {c.internalCaseId}
                      </span>
                      <span className={`text-[10px] font-semibold uppercase ${c.isSerious ? 'text-red-700 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'}`}>
                        {c.isSerious ? 'Serious' : 'Non-Serious'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 truncate mt-1">
                      {c.suspectedDrugs.join(', ')} → {c.reactionTerms.join(', ')}
                    </p>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap gap-x-1.5">
                      <span>{c.status}</span>
                      <span>·</span>
                      <span>{c.pathway}</span>
                      {c.isEducationalSimulation && (
                        <>
                          <span>·</span>
                          <span className="text-indigo-600 dark:text-indigo-400 font-medium">Simulation</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Dossier */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
          {!detail ? (
            <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
              Select a case from the queue to view its complete dossier, validation checklist, duplicates, coding, causality, follow-ups, E2B(R3) readiness, and audit trail.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {detail.pvCase.internalCaseId}
                    </h4>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      v{detail.pvCase.currentVersion} · {detail.pvCase.status} · {detail.pvCase.isSerious ? 'Serious (ICH E2A)' : 'Non-Serious'} · Severity: {detail.pvCase.severity}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {detail.pvCase.suspectedDrugs.join(', ')} — {detail.pvCase.reactionTerms.join(', ')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {onAskAIForCase && (
                    <button
                      type="button"
                      onClick={() =>
                        onAskAIForCase(
                          detail.pvCase.id,
                          'Summarize this de-identified case, highlight missing clinically important fields, and suggest a neutral pharmacovigilance narrative draft.',
                          'summarize_case'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 px-2.5 py-1.5 text-xs font-medium text-teal-800 dark:text-teal-300"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> PV Assistant
                    </button>
                  )}
                  {detail.receipt && (
                    <button
                      type="button"
                      onClick={() => PvCenterService.downloadReceiptPdf(detail.receipt!, detail.report)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      <Download className="w-3.5 h-3.5" /> PDF Receipt
                    </button>
                  )}
                </div>
              </div>

              {/* Dossier Tabs */}
              <div className="flex flex-wrap gap-1 border-b border-slate-100 dark:border-slate-800 pb-2 text-xs">
                {([
                  ['overview', 'Overview & Status', ClipboardCheck],
                  ['validation', 'Validation', ShieldCheck],
                  ['duplicates', `Duplicates (${detail.duplicates.length})`, AlertTriangle],
                  ['coding', `Coding (${detail.coding.length})`, Code2],
                  ['causality', `Causality (${detail.assessments.length})`, Scale],
                  ['followups', `Follow-ups (${detail.followUps.length})`, MessageSquarePlus],
                  ['e2b', 'E2B(R3)', FileCode2],
                  ['audit', 'Audit Trail', History],
                ] as const).map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setTab(id);
                      if (id === 'e2b' && !e2b) void handleLoadE2B();
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-medium transition-colors ${
                      tab === id
                        ? 'bg-slate-900 text-white dark:bg-teal-700'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {label}
                  </button>
                ))}
              </div>

              {/* TAB CONTENT */}
              {tab === 'overview' && (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3">
                    <div><span className="text-slate-500 block">Patient Code</span><strong>{detail.report.patient.codedIdentifier}</strong></div>
                    <div><span className="text-slate-500 block">Age / Sex</span><strong>{detail.report.patient.ageYears ?? detail.report.patient.ageGroup ?? '—'} · {detail.report.patient.sex || 'unknown'}</strong></div>
                    <div><span className="text-slate-500 block">Outcome</span><strong>{detail.report.overallOutcome}</strong></div>
                    <div><span className="text-slate-500 block">Regulatory Status</span><strong className="text-amber-700 dark:text-amber-400">Not submitted to regulator</strong></div>
                  </div>
                  <div className="space-y-2">
                    <label className="font-semibold text-slate-700 dark:text-slate-300 block">Case Narrative</label>
                    <textarea
                      rows={4}
                      value={narrativeDraft}
                      onChange={(e) => setNarrativeDraft(e.target.value)}
                      disabled={!isReviewer}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs disabled:opacity-75"
                    />
                  </div>
                  {isReviewer && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <select value={newStatus} onChange={(e) => setNewStatus(e.target.value as PVCaseStatus)} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs">
                        {CASE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <input value={statusReason} onChange={(e) => setStatusReason(e.target.value)} placeholder="Change reason (logged in audit)" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs" />
                      <button type="button" onClick={handleStatusUpdate} className="rounded-lg bg-teal-700 hover:bg-teal-800 text-white px-3 py-2 text-xs font-medium">
                        Save Status & Narrative
                      </button>
                    </div>
                  )}
                </div>
              )}

              {tab === 'validation' && detail.pvCase.validation && (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {Object.entries(detail.pvCase.validation.minimumElements).map(([k, ok]) => (
                      <div key={k} className={`rounded-lg border p-2.5 ${ok ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20' : 'border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/20'}`}>
                        <div className="flex items-center gap-1.5 font-medium">
                          {ok ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
                          {k.replace(/([A-Z])/g, ' $1')}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                    <p className="font-semibold">Missing Minimum / PvPI Checklist Fields</p>
                    <p className="text-slate-600 dark:text-slate-400">
                      {[...detail.pvCase.validation.missingFields, ...detail.pvCase.validation.pvpiChecklistMissing].join(', ') || 'None — core checklist complete.'}
                    </p>
                  </div>
                </div>
              )}

              {tab === 'duplicates' && (
                <div className="space-y-3 text-xs">
                  {detail.duplicates.length === 0 ? (
                    <p className="text-slate-500">No duplicate candidates flagged for this record.</p>
                  ) : (
                    detail.duplicates.map((d) => (
                      <div key={d.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                        <div className="flex flex-wrap justify-between gap-2">
                          <span className="font-mono font-semibold">{d.candidateInternalCaseId}</span>
                          <span className="tabular-nums text-amber-700 dark:text-amber-400 font-medium">
                            Similarity {(d.similarityScore * 100).toFixed(0)}% · Status: {d.status}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-400">Matched fields: {d.matchedFields.join(', ')}</p>
                        {isReviewer && (
                          <div className="flex flex-wrap gap-2">
                            {(['not_duplicate', 'linked', 'merged', 'confirmed_duplicate'] as const).map((res) => (
                              <button
                                key={res}
                                type="button"
                                onClick={() => handleDuplicateResolve(d, res)}
                                className="rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                Mark {res.replace('_', ' ')}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === 'coding' && (
                <div className="space-y-3 text-xs">
                  <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/25 p-2.5 text-amber-900 dark:text-amber-200">
                    MedDRA / WHO-ART License Notice: <strong>{bootstrap.settings.meddraVersionLabel}</strong>. Never represent local unlicensed entries as official MedDRA codes.
                  </div>
                  {isReviewer && (
                    <div className="space-y-2">
                      <input value={termQuery} onChange={(e) => setTermQuery(e.target.value)} placeholder="Search basic reference terminology (rash, nausea, ATC…)" className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
                      <div className="flex flex-wrap gap-1.5">
                        {termResults.map((tr) => (
                          <button
                            key={tr.id}
                            type="button"
                            onClick={() => {
                              setCodeTerm(tr.term);
                              setCodeValue(tr.code);
                            }}
                            className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 hover:border-teal-500 text-[11px]"
                          >
                            {tr.term} ({tr.code})
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <input value={codeVerbatim} onChange={(e) => setCodeVerbatim(e.target.value)} placeholder="Verbatim term" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5" />
                        <input value={codeTerm} onChange={(e) => setCodeTerm(e.target.value)} placeholder="Coded term" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5" />
                        <input value={codeValue} onChange={(e) => setCodeValue(e.target.value)} placeholder="Code" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5" />
                        <button type="button" onClick={handleAssignCode} className="rounded-lg bg-teal-700 text-white px-3 py-1.5 font-medium">Assign Code</button>
                      </div>
                    </div>
                  )}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                    {detail.coding.length === 0 ? (
                      <p className="p-3 text-slate-500">No terminology codes assigned yet.</p>
                    ) : (
                      detail.coding.map((c) => (
                        <div key={c.id} className="p-2.5 flex flex-wrap justify-between gap-2">
                          <span><strong>{c.verbatimText}</strong> → {c.codedTerm} ({c.codedCode})</span>
                          <span className="text-slate-500">{c.terminologySystem} · {c.isLicenseVerified ? 'Licensed' : 'Unlicensed'}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {tab === 'causality' && (
                <div className="space-y-4 text-xs">
                  {isReviewer && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
                        <p className="font-semibold">WHO-UMC Causality (Primary Method)</p>
                        <select value={whoCategory} onChange={(e) => setWhoCategory(e.target.value as PVWHOUMCCategory)} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5">
                          {WHO_UMC_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                        <textarea rows={3} value={whoJustification} onChange={(e) => setWhoJustification(e.target.value)} placeholder="Clinical justification, confounders & evidence reviewed…" className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2" />
                        <button type="button" onClick={handleSaveWHOUMC} className="rounded-lg bg-teal-700 text-white px-3 py-1.5 font-medium">
                          Save Draft (Pending Medical Review)
                        </button>
                      </div>

                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2 max-h-64 overflow-y-auto">
                        <p className="font-semibold">Naranjo Scale (Optional / Educational)</p>
                        {bootstrap.naranjoQuestions.map((q) => (
                          <div key={q.num} className="flex items-center justify-between gap-2 text-[11px] border-b border-slate-100 dark:border-slate-800 pb-1.5">
                            <span className="flex-1">{q.num}. {q.question}</span>
                            <select
                              value={naranjoAnswers[q.num] || 'unknown'}
                              onChange={(e) => setNaranjoAnswers((prev) => ({ ...prev, [q.num]: e.target.value as any }))}
                              className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-0.5 text-[11px]"
                            >
                              <option value="unknown">DK</option>
                              <option value="yes">Yes</option>
                              <option value="no">No</option>
                            </select>
                          </div>
                        ))}
                        <button type="button" onClick={handleSaveNaranjo} className="rounded-lg border border-teal-600 text-teal-700 dark:text-teal-400 px-3 py-1.5 font-medium">
                          Compute & Record Naranjo
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <p className="font-semibold">Recorded Assessments (Mandatory Human Medical Approval)</p>
                    {detail.assessments.length === 0 ? (
                      <p className="text-slate-500">No causality assessments recorded yet.</p>
                    ) : (
                      detail.assessments.map((a) => (
                        <div key={a.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                          <div className="flex flex-wrap justify-between gap-2">
                            <span className="font-semibold">{a.method}: {a.finalCategory}</span>
                            <span className="text-slate-500">v{a.versionNumber} · {a.approvalStatus} {a.aiAssisted ? '· AI-Assisted' : ''}</span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-400">{a.justification}</p>
                          {a.naranjo && <p className="text-[11px] tabular-nums">Naranjo Score: <strong>{a.naranjo.totalScore}</strong> ({a.naranjo.interpretation})</p>}
                          {bootstrap.actor.canMedicalReview && a.approvalStatus !== 'approved' && (
                            <div className="flex gap-2 pt-1">
                              <button type="button" onClick={() => handleReviewAssessment(a.id, 'approved')} className="rounded bg-emerald-700 text-white px-2.5 py-1 text-[11px] font-medium">Approve Assessment</button>
                              <button type="button" onClick={() => handleReviewAssessment(a.id, 'rejected')} className="rounded border border-red-300 text-red-700 px-2.5 py-1 text-[11px] font-medium">Request Clarification</button>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {tab === 'followups' && (
                <div className="space-y-3 text-xs">
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                    <p className="font-semibold">Add Follow-Up Version (Original Report Never Overwritten)</p>
                    <input value={fuQuestion} onChange={(e) => setFuQuestion(e.target.value)} placeholder="Requested missing information / follow-up question" className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input value={fuReason} onChange={(e) => setFuReason(e.target.value)} placeholder="Reason for follow-up" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5" />
                      <input value={fuResponse} onChange={(e) => setFuResponse(e.target.value)} placeholder="New information / response (optional)" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5" />
                    </div>
                    <button type="button" onClick={handleFollowUp} className="rounded-lg bg-teal-700 text-white px-3 py-1.5 font-medium">Save Follow-Up</button>
                  </div>
                  {detail.followUps.map((f) => (
                    <div key={f.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                      <div className="flex justify-between"><strong>Follow-up v{f.versionNumber}</strong><span className="text-slate-500">{f.requestDate} · {f.responseStatus}</span></div>
                      <p>{f.requestedInformation}</p>
                      {f.responseText && <p className="text-emerald-700 dark:text-emerald-400">Response: {f.responseText}</p>}
                    </div>
                  ))}
                </div>
              )}

              {tab === 'e2b' && (
                <div className="space-y-3 text-xs">
                  {!e2b ? (
                    <button type="button" onClick={handleLoadE2B} className="rounded-lg bg-teal-700 text-white px-3 py-1.5">Validate & Build E2B(R3) Preview</button>
                  ) : (
                    <>
                      <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/25 p-2.5 text-amber-900 dark:text-amber-200">
                        {e2b.disclaimer}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                          <p className="font-semibold mb-1">Validation Errors ({e2b.validationErrors.length})</p>
                          <ul className="list-disc pl-4 space-y-0.5 text-red-700 dark:text-red-400">
                            {e2b.validationErrors.length ? e2b.validationErrors.map((x) => <li key={x}>{x}</li>) : <li className="text-emerald-700 list-none -ml-4">No blocking errors.</li>}
                          </ul>
                        </div>
                        <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                          <p className="font-semibold mb-1">Warnings ({e2b.validationWarnings.length})</p>
                          <ul className="list-disc pl-4 space-y-0.5 text-amber-700 dark:text-amber-400">
                            {e2b.validationWarnings.length ? e2b.validationWarnings.map((x) => <li key={x}>{x}</li>) : <li className="list-none -ml-4 text-slate-500">None.</li>}
                          </ul>
                        </div>
                      </div>
                      <pre className="rounded-lg bg-slate-950 text-slate-200 p-3 text-[11px] overflow-x-auto max-h-64">{e2b.xmlPreview}</pre>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => PvCenterService.downloadXml(`${e2b.internalCaseId}-e2b-r3-draft.xml`, e2b.xmlPreview)} className="inline-flex items-center gap-1 rounded-lg bg-teal-700 text-white px-3 py-1.5 font-medium">
                          <Download className="w-3.5 h-3.5" /> Download Draft XML
                        </button>
                        <button type="button" onClick={() => PvCenterService.downloadJson(`${e2b.internalCaseId}-e2b-r3-draft.json`, e2b.mappedPayload)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-medium">
                          <Download className="w-3.5 h-3.5" /> Download JSON
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {tab === 'audit' && (
                <div className="space-y-1.5 text-xs max-h-80 overflow-y-auto">
                  {detail.auditLogs.length === 0 ? (
                    <p className="text-slate-500">No audit records yet.</p>
                  ) : (
                    detail.auditLogs.map((l) => (
                      <div key={l.id} className="rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 flex flex-wrap justify-between gap-2">
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">{l.action}</span>
                          <span className="text-slate-500 ml-2">{l.details}</span>
                        </div>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {l.actorEmail} · {new Date(l.timestamp).toLocaleString()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
