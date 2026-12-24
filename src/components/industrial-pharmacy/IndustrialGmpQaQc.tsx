import React, { useEffect, useMemo, useState } from 'react';
import industrialQcLabImg from '../../assets/images/industrial_qc_lab_1797616954940.jpg';
import {
  Calculator,
  CheckSquare,
  Download,
  ExternalLink,
  FileText,
  Package,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Square,
} from 'lucide-react';
import { IndustrialPharmacyService } from '../../services/industrialPharmacyService';
import type {
  GmpDomainResource,
  IndustrialQARecord,
  IndustrialQARecordStatus,
  IndustrialUserProgress,
  IndustrialValidationDoc,
  PackagingResourceRecord,
  QARecordType,
  QCTechniqueRecord,
  ValidationTemplateRecord,
} from '../../types/industrialPharmacyHub';

// ============================================================
// 1. GMP & REGULATORY COMPLIANCE CENTER (18 DOMAINS)
// ============================================================
export const IndustrialGmpSection: React.FC<{
  resources: GmpDomainResource[];
  progress?: IndustrialUserProgress;
  isAuthenticated: boolean;
  onToggleChecklist: (key: string) => void;
  onAskAI: (prompt: string, taskType: 'gmp_interpretation') => void;
}> = ({ resources, progress, isAuthenticated, onToggleChecklist, onAskAI }) => {
  const [framework, setFramework] = useState<string>('All');
  const [selectedId, setSelectedId] = useState<string>(resources[0]?.id || '');

  const frameworks = ['All', 'WHO GMP', 'Indian Schedule M (Revised)', 'US FDA cGMP', 'EU GMP', 'ICH Quality Guidelines'];
  const filtered = useMemo(
    () => (framework === 'All' ? resources : resources.filter((r) => r.framework === framework)),
    [resources, framework]
  );
  const active = filtered.find((r) => r.id === selectedId) || filtered[0];

  const totalItems = resources.reduce((a, r) => a + r.checklistItems.length, 0);
  const checkedCount = Object.values(progress?.gmpChecklistChecked || {}).filter(Boolean).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">GMP & Regulatory Compliance Center</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            18 core GMP domains across WHO GMP, Revised Schedule M, US FDA cGMP, EU GMP, and ICH Q-series with mock audit checklists.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
          Mock Audit Progress: <strong className="text-teal-700 dark:text-teal-400">{checkedCount}/{totalItems}</strong> items
        </div>
      </div>

      <div className="flex items-center gap-4 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800 text-xs">
        {frameworks.map((fw) => (
          <button
            key={fw}
            type="button"
            onClick={() => setFramework(fw)}
            className={`pb-2 border-b-2 whitespace-nowrap shrink-0 font-medium ${
              framework === fw
                ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                : 'border-transparent text-slate-500 dark:text-slate-400'
            }`}
          >
            {fw}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-2 max-h-[640px] overflow-y-auto pr-1">
          {filtered.map((res) => (
            <button
              key={res.id}
              type="button"
              onClick={() => setSelectedId(res.id)}
              className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                active?.id === res.id
                  ? 'bg-teal-50/70 dark:bg-teal-950/30 border-teal-500/60'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{res.domain}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{res.framework} · {res.sourceAuthority}</div>
            </button>
          ))}
        </div>

        {active && (
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  {active.framework} · {active.sourceAuthority}
                </div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mt-1">{active.domain}</h3>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{active.documentTitle}</div>
                <div className="text-xs text-amber-700 dark:text-amber-400 mt-1">{active.revisionOrDateNote}</div>
              </div>
              <a
                href={active.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                Official Source
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{active.summary}</p>

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Mock GMP Audit Checklist
                </h4>
                {!isAuthenticated && <span className="text-xs text-slate-400">Sign in to save checks</span>}
              </div>
              {active.checklistItems.map((item, idx) => {
                const key = `${active.id}:${idx}`;
                const checked = Boolean(progress?.gmpChecklistChecked[key]);
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!isAuthenticated}
                    onClick={() => onToggleChecklist(key)}
                    className="w-full text-left flex items-start gap-2.5 p-2.5 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800/50 text-sm text-slate-700 dark:text-slate-300 disabled:opacity-75"
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <span className={checked ? 'line-through text-slate-400' : ''}>{item}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-4 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
                Practical Compliance Exercise
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">{active.exercisePrompt}</p>
              <button
                type="button"
                onClick={() =>
                  onAskAI(
                    `Help me solve this GMP training exercise for "${active.domain}" (${active.framework}): ${active.exercisePrompt}`,
                    'gmp_interpretation'
                  )
                }
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline pt-1"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Review Exercise with AI Assistant
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================
// 2. QUALITY ASSURANCE WORKSPACE (7-STATUS WORKFLOW + SOPs)
// ============================================================
const QA_TYPES: QARecordType[] = [
  'SOP',
  'BMR / BPR Review',
  'Deviation',
  'CAPA',
  'Change Control',
  'Risk Assessment',
  'Internal Audit',
  'Supplier Qualification',
  'PQR',
  'Customer Complaint',
  'Product Recall',
  'Training Record',
];

export const IndustrialQaWorkspaceSection: React.FC<{
  sops: Array<{ id: string; sopNumber: string; title: string; category: string; version: string; summary: string; sections: Array<{ heading: string; content: string }> }>;
  isAuthenticated: boolean;
  onAskAI: (prompt: string, taskType: 'qa_record_draft' | 'sop_draft') => void;
}> = ({ sops, isAuthenticated, onAskAI }) => {
  const [subTab, setSubTab] = useState<'records' | 'sops'>('records');
  const [records, setRecords] = useState<IndustrialQARecord[]>([]);
  const [selected, setSelected] = useState<IndustrialQARecord | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    recordType: 'Deviation' as QARecordType,
    title: '',
    department: 'Production',
    severity: 'Minor' as IndustrialQARecord['severity'],
    description: '',
    rootCauseOrAssessment: '',
    proposedActionPlan: '',
  });
  const [statusComment, setStatusComment] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadRecords = async () => {
    if (!isAuthenticated) return;
    try {
      const res = await IndustrialPharmacyService.listQARecords();
      setRecords(res.items);
      if (selected) {
        const updated = res.items.find((r) => r.id === selected.id);
        if (updated) setSelected(updated);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadRecords();
  }, [isAuthenticated]);

  const handleCreate = async () => {
    setFeedback(null);
    try {
      const res = await IndustrialPharmacyService.createQARecord(form);
      setShowCreate(false);
      setForm({ ...form, title: '', description: '', rootCauseOrAssessment: '', proposedActionPlan: '' });
      setSelected(res.item);
      setFeedback({ type: 'ok', text: `Created educational draft ${res.item.recordNumber}.` });
      await loadRecords();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to create QA record.' });
    }
  };

  const transition = async (next: IndustrialQARecordStatus) => {
    if (!selected) return;
    setFeedback(null);
    try {
      const res = await IndustrialPharmacyService.updateQARecordStatus(selected.id, next, statusComment || undefined);
      setSelected(res.item);
      setStatusComment('');
      setFeedback({ type: 'ok', text: `Updated ${res.item.recordNumber} → ${res.item.status} (v${res.item.version}).` });
      await loadRecords();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Transition not permitted.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Quality Assurance Workspace</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Educational QA drafts supporting 7-stage lifecycle status tracking (Draft → Submitted → Under review → Returned → Approved → Rejected → Archived).
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium">
          <button type="button" onClick={() => setSubTab('records')} className={`pb-1 border-b-2 whitespace-nowrap ${subTab === 'records' ? 'border-teal-600 text-teal-700 dark:text-teal-400' : 'border-transparent text-slate-500'}`}>
            My QA Drafts
          </button>
          <button type="button" onClick={() => setSubTab('sops')} className={`pb-1 border-b-2 whitespace-nowrap ${subTab === 'sops' ? 'border-teal-600 text-teal-700 dark:text-teal-400' : 'border-transparent text-slate-500'}`}>
            Reference SOP Library
          </button>
        </div>
      </div>

      {subTab === 'records' && (
        <div className="space-y-4">
          {feedback && (
            <div className={`text-xs px-3 py-2 rounded-md border ${feedback.type === 'ok' ? 'bg-teal-50 dark:bg-teal-950/30 border-teal-300 text-teal-800 dark:text-teal-300' : 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 text-rose-800 dark:text-rose-300'}`}>
              {feedback.text}
            </div>
          )}

          {!isAuthenticated ? (
            <div className="p-8 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-600 dark:text-slate-400">
              Sign in to create and manage private educational QA drafts (Deviations, CAPAs, Change Controls, Audits, SOPs).
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowCreate(!showCreate)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showCreate ? 'Cancel Draft Form' : 'New Educational QA Record'}
                </button>

                {showCreate && (
                  <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-slate-500 block mb-1">Type</label>
                        <select value={form.recordType} onChange={(e) => setForm({ ...form, recordType: e.target.value as QARecordType })} className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                          {QA_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="text-slate-500 block mb-1">Severity</label>
                        <select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value as any })} className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                          {['Informational', 'Minor', 'Major', 'Critical'].map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                    </div>
                    <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Record title (e.g., Minor HVAC excursion)" className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                    <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="Department" className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                    <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} placeholder="Factual event/record description (simulated/educational)" className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                    <textarea value={form.proposedActionPlan} onChange={(e) => setForm({ ...form, proposedActionPlan: e.target.value })} rows={2} placeholder="Proposed CAPA / action plan" className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
                    <button type="button" onClick={handleCreate} className="w-full py-2 rounded-md bg-teal-700 text-white font-medium hover:bg-teal-800">
                      Save Draft Record
                    </button>
                  </div>
                )}

                <div className="space-y-2 max-h-[500px] overflow-y-auto">
                  {records.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg text-center">
                      No QA drafts yet. Create one above to test the workflow.
                    </div>
                  ) : (
                    records.map((rec) => (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => setSelected(rec)}
                        className={`w-full text-left p-3.5 rounded-lg border text-xs transition-colors ${
                          selected?.id === rec.id
                            ? 'bg-teal-50/70 dark:bg-teal-950/30 border-teal-500/60'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-teal-700 dark:text-teal-400">{rec.recordNumber}</span>
                          <span className="font-medium text-slate-600 dark:text-slate-300">{rec.status}</span>
                        </div>
                        <div className="font-medium text-slate-900 dark:text-slate-100 mt-1">{rec.title}</div>
                        <div className="text-slate-500 mt-0.5">{rec.recordType} · v{rec.version} · {rec.department}</div>
                      </button>
                    ))
                  )}
                </div>
              </div>

              <div className="lg:col-span-7">
                {selected ? (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                      <div>
                        <div className="text-xs font-mono text-teal-700 dark:text-teal-400">
                          {selected.recordNumber} · {selected.recordType} · {selected.status} · v{selected.version}
                        </div>
                        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mt-1">{selected.title}</h3>
                        <div className="text-xs text-slate-500 mt-0.5">Educational Draft — Not an approved commercial QA record</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAskAI(`Draft an improved QA ${selected.recordType} outline and root-cause checklist for: "${selected.title}" — ${selected.description}`, 'qa_record_draft')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-teal-600/50 text-teal-700 dark:text-teal-400 whitespace-nowrap"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        AI Review
                      </button>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div>
                        <div className="font-semibold text-slate-500 uppercase mb-1">Description</div>
                        <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{selected.description}</p>
                      </div>
                      {selected.proposedActionPlan && (
                        <div>
                          <div className="font-semibold text-slate-500 uppercase mb-1">Proposed Action Plan</div>
                          <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{selected.proposedActionPlan}</p>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <input
                        value={statusComment}
                        onChange={(e) => setStatusComment(e.target.value)}
                        placeholder="Optional transition / review comment"
                        className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                      <div className="flex flex-wrap gap-2">
                        {(['Submitted', 'Under review', 'Returned for correction', 'Approved', 'Rejected', 'Archived'] as IndustrialQARecordStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => void transition(st)}
                            className="px-2.5 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            → {st}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Version & Audit History</div>
                      <div className="space-y-1.5">
                        {selected.versionHistory.map((v) => (
                          <div key={v.version} className="text-xs flex flex-wrap items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800/60">
                            <span className="font-mono text-slate-700 dark:text-slate-300">v{v.version} · {v.status}</span>
                            <span className="text-slate-500">{v.comment}</span>
                            <span className="font-mono text-slate-400">{new Date(v.updatedAt).toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-8 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-500">
                    Select a QA record to inspect workflow status and immutable version history.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'sops' && (
        <div className="space-y-4">
          {sops.map((sop) => (
            <div key={sop.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <div className="text-xs font-mono text-teal-700 dark:text-teal-400">{sop.sopNumber} · {sop.category} · {sop.version}</div>
                  <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{sop.title}</h4>
                </div>
                <button
                  type="button"
                  onClick={() => onAskAI(`Create a concise training summary and viva questions based on educational SOP "${sop.title}".`, 'sop_draft')}
                  className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
                >
                  Generate Training Notes
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">{sop.summary}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2">
                {sop.sections.map((sec, i) => (
                  <div key={i} className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="font-semibold text-slate-800 dark:text-slate-200 mb-1">{sec.heading}</div>
                    <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{sec.content}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================================
// 3. QUALITY CONTROL LABORATORY (11 ANALYTICAL TECHNIQUES)
// ============================================================
export const IndustrialQcLabSection: React.FC<{
  techniques: QCTechniqueRecord[];
  onOpenCalculator: (calcId: string) => void;
  onAskAI: (prompt: string, taskType: 'qc_method_guide') => void;
}> = ({ techniques, onOpenCalculator, onAskAI }) => {
  const [selectedId, setSelectedId] = useState<string>(techniques[0]?.id || '');
  const active = techniques.find((t) => t.id === selectedId) || techniques[0];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="lg:col-span-7 p-6 space-y-2.5">
          <div className="text-xs font-medium text-teal-700 dark:text-teal-400">Raw Material · In-Process · Finished Product Testing</div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Quality Control Analytical Laboratory</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Explore 11 core analytical techniques—from UV-Vis, FTIR, HPLC, and GC to Dissolution, Karl Fischer, Particle Size, Rheology, and Microbiology—paired directly with verified QC calculators.
          </p>
        </div>
        <div className="lg:col-span-5 h-48 lg:h-full min-h-[180px] bg-slate-100 dark:bg-slate-800">
          <img
            src={industrialQcLabImg}
            alt="Pharmaceutical quality control laboratory bench with HPLC, UV-Vis spectrophotometer, dissolution tester, and analytical balance"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-2 max-h-[600px] overflow-y-auto pr-1">
          {techniques.map((qc) => (
            <button
              key={qc.id}
              type="button"
              onClick={() => setSelectedId(qc.id)}
              className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                active?.id === qc.id
                  ? 'bg-teal-50/70 dark:bg-teal-950/30 border-teal-500/60'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{qc.shortName}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{qc.name} · {qc.category}</div>
            </button>
          ))}
        </div>

        {active && (
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <div className="text-xs font-medium text-teal-700 dark:text-teal-400">{active.category}</div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{active.name}</h3>
              </div>
              <div className="flex items-center gap-2">
                {active.linkedCalculatorId && (
                  <button
                    type="button"
                    onClick={() => onOpenCalculator(active.linkedCalculatorId!)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800 whitespace-nowrap"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    Open QC Calculator
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onAskAI(`Summarize troubleshooting and system suitability checks for ${active.name} in pharmaceutical QC.`, 'qc_method_guide')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Guide
                </button>
              </div>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300">{active.principle}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
              <div>
                <h4 className="font-semibold uppercase text-slate-500 mb-2">Typical Applications</h4>
                <ul className="space-y-1 text-slate-700 dark:text-slate-300">{active.typicalApplications.map((a, i) => <li key={i}>• {a}</li>)}</ul>
              </div>
              <div>
                <h4 className="font-semibold uppercase text-slate-500 mb-2">Sample Prep Highlights</h4>
                <ul className="space-y-1 text-slate-700 dark:text-slate-300">{active.samplePrepHighlights.map((a, i) => <li key={i}>• {a}</li>)}</ul>
              </div>
              <div>
                <h4 className="font-semibold uppercase text-slate-500 mb-2">System Suitability / Checks</h4>
                <ul className="space-y-1 text-slate-700 dark:text-slate-300">{active.keySystemSuitabilityOrChecks.map((a, i) => <li key={i}>✓ {a}</li>)}</ul>
              </div>
              <div>
                <h4 className="font-semibold uppercase text-slate-500 mb-2">Common Artifacts & Errors</h4>
                <ul className="space-y-1 text-amber-700 dark:text-amber-400">{active.commonArtifactsOrErrors.map((a, i) => <li key={i}>! {a}</li>)}</ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================
// 4. PROCESS VALIDATION & QUALIFICATION TEMPLATE GENERATOR
// ============================================================
export const IndustrialValidationSection: React.FC<{
  templates: ValidationTemplateRecord[];
  isAuthenticated: boolean;
}> = ({ templates, isAuthenticated }) => {
  const [selectedTpl, setSelectedTpl] = useState<ValidationTemplateRecord>(templates[0]);
  const [title, setTitle] = useState(templates[0]?.title || '');
  const [target, setTarget] = useState('');
  const [sections, setSections] = useState<Array<{ heading: string; content: string }>>(
    templates[0]?.sections.map((s) => ({ heading: s.heading, content: s.promptText })) || []
  );
  const [savedDocs, setSavedDocs] = useState<IndustrialValidationDoc[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadDocs = async () => {
    if (!isAuthenticated) return;
    try {
      const res = await IndustrialPharmacyService.listValidationDocs();
      setSavedDocs(res.items);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadDocs();
  }, [isAuthenticated]);

  const chooseTemplate = (tpl: ValidationTemplateRecord) => {
    setSelectedTpl(tpl);
    setTitle(tpl.title);
    setTarget('');
    setSections(tpl.sections.map((s) => ({ heading: s.heading, content: s.promptText })));
    setFeedback(null);
  };

  const handleSave = async () => {
    if (!isAuthenticated) {
      setFeedback('Sign in to save validation draft documents.');
      return;
    }
    try {
      await IndustrialPharmacyService.saveValidationDoc({
        templateId: selectedTpl.id,
        docType: selectedTpl.docType,
        title,
        equipmentOrProduct: target,
        sections,
      });
      setFeedback('Saved educational validation draft.');
      await loadDocs();
    } catch (err: any) {
      setFeedback(err?.message || 'Save failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Process Validation & Qualification</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Build editable educational drafts for VMP, DQ, IQ, OQ, PQ, Cleaning Validation, and AMV — export directly to DOCX. Never insert fabricated test results or approval signatures.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-2">
          {templates.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => chooseTemplate(tpl)}
              className={`w-full text-left p-3.5 rounded-lg border text-xs transition-colors ${
                selectedTpl.id === tpl.id
                  ? 'bg-teal-50/70 dark:bg-teal-950/30 border-teal-500/60'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="font-semibold text-slate-900 dark:text-slate-100">{tpl.docType}</div>
              <div className="text-slate-500 mt-0.5">{tpl.lifecycleStage}</div>
            </button>
          ))}

          {savedDocs.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="text-xs font-semibold text-slate-500 uppercase">Saved Drafts</div>
              {savedDocs.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setTitle(d.title);
                    setTarget(d.equipmentOrProduct);
                    setSections(d.sections);
                  }}
                  className="w-full text-left p-2.5 rounded border border-slate-200 dark:border-slate-800 text-xs hover:border-teal-500"
                >
                  <div className="font-medium text-slate-900 dark:text-slate-100 truncate">{d.title}</div>
                  <div className="text-slate-500">{d.docType}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
          {feedback && (
            <div className="text-xs px-3 py-2 rounded-md border border-teal-300 bg-teal-50 dark:bg-teal-950/30 text-teal-800 dark:text-teal-300">
              {feedback}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 block mb-1">Draft Title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-1.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">Equipment / Product Target</label>
              <input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="e.g., Rotary Press EQ-TAB-04" className="w-full px-3 py-1.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </div>
          </div>

          <div className="space-y-3">
            {sections.map((s, idx) => (
              <div key={idx}>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-1">
                  <FileText className="w-3.5 h-3.5 text-teal-600" />
                  {s.heading}
                </label>
                <textarea
                  rows={2}
                  value={s.content}
                  onChange={(e) => {
                    const next = [...sections];
                    next[idx] = { ...s, content: e.target.value };
                    setSections(next);
                  }}
                  className="w-full px-3 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <span className="text-xs text-amber-700 dark:text-amber-400">Educational template — signatures & results intentionally blank</span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => void handleSave()} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800">
                <Save className="w-3.5 h-3.5" />
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => void IndustrialPharmacyService.exportValidationDocx({ title, docType: selectedTpl.docType, equipmentOrProduct: target, sections })}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800"
              >
                <Download className="w-3.5 h-3.5" />
                Export DOCX
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================
// 5. PHARMACEUTICAL PACKAGING CENTER
// ============================================================
export const IndustrialPackagingSection: React.FC<{
  resources: PackagingResourceRecord[];
  onAskAI: (prompt: string, taskType: 'packaging_guidance') => void;
}> = ({ resources, onAskAI }) => (
  <div className="space-y-6">
    <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
      <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Pharmaceutical Packaging Center</h2>
      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
        Primary, secondary, tertiary, closures, serialization, packaging defects, and deterministic CCIT concepts.
      </p>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {resources.map((p) => (
        <div key={p.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-teal-700 dark:text-teal-400 inline-flex items-center gap-1">
                <Package className="w-3.5 h-3.5" />
                {p.level}
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{p.title}</h3>
            </div>
            <button
              type="button"
              onClick={() => onAskAI(`Explain material selection and CCIT/defect testing for "${p.title}".`, 'packaging_guidance')}
              className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0"
            >
              AI Help
            </button>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">{p.barrierProperties}</p>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            <strong className="text-slate-700 dark:text-slate-300">Materials:</strong> {p.materials.join(' · ')}
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <div className="font-semibold text-slate-700 dark:text-slate-300 mb-1">Common Defects</div>
              {p.commonDefects.map((d, i) => <div key={i} className="text-amber-700 dark:text-amber-400">! {d}</div>)}
            </div>
            <div>
              <div className="font-semibold text-slate-700 dark:text-slate-300 mb-1">Integrity Tests</div>
              {p.leakOrIntegrityTests.map((t, i) => <div key={i} className="text-slate-600 dark:text-slate-400">• {t}</div>)}
            </div>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 pt-1">{p.regulatoryAndSerializationNotes}</div>
        </div>
      ))}
    </div>
  </div>
);
