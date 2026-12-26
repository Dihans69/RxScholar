import React, { useEffect, useState } from 'react';
import { Bot, Workflow, Shield, Save, Play, RotateCcw, Plus, Trash2, Lock } from 'lucide-react';
import { masterAdminClient } from '../../../services/masterAdminClient';
import type {
  AdminRoleDefinition,
  MasterAiConfig,
  WorkflowActionType,
  WorkflowConditionField,
  WorkflowExecutionLog,
  WorkflowRule,
  WorkflowTriggerType,
} from '../../../types/masterAdmin';

interface MasterAiWorkflowAndRolesViewProps {
  mode: 'ai' | 'workflows' | 'roles';
  aiConfig: MasterAiConfig;
  workflows: WorkflowRule[];
  adminRoles: AdminRoleDefinition[];
  busy: boolean;
  onSaveAiConfig: (next: MasterAiConfig) => Promise<void>;
  onRestorePrompt: (promptId: string, version: number) => Promise<void>;
  onSaveWorkflows: (next: WorkflowRule[]) => Promise<void>;
  onSaveRoles: (next: AdminRoleDefinition[]) => Promise<void>;
}

const TRIGGERS: WorkflowTriggerType[] = [
  'user_registered',
  'user_login',
  'pv_alert_created',
  'subscription_purchased',
  'subscription_expired',
  'payment_verified',
  'feature_toggled',
  'config_published',
  'scheduled_digest',
  'safety_timer_expired',
];

const CONDITION_FIELDS: WorkflowConditionField[] = [
  'always',
  'user_role',
  'subscription_plan',
  'payment_status',
  'feature_enabled',
  'service_available',
];

const ACTIONS: WorkflowActionType[] = [
  'send_in_app_notification',
  'create_admin_alert',
  'queue_email_template',
  'record_audit_note',
  'toggle_feature_flag',
];

export const MasterAiWorkflowAndRolesView: React.FC<MasterAiWorkflowAndRolesViewProps> = ({
  mode,
  aiConfig,
  workflows,
  adminRoles,
  busy,
  onSaveAiConfig,
  onRestorePrompt,
  onSaveWorkflows,
  onSaveRoles,
}) => {
  const [ai, setAi] = useState<MasterAiConfig>(aiConfig);
  const [rules, setRules] = useState<WorkflowRule[]>(workflows);
  const [roles, setRoles] = useState<AdminRoleDefinition[]>(adminRoles);
  const [wfLogs, setWfLogs] = useState<WorkflowExecutionLog[]>([]);
  const [testingId, setTestingId] = useState<string | null>(null);

  useEffect(() => {
    if (mode === 'workflows') {
      masterAdminClient.getWorkflowLogs().then(setWfLogs).catch(() => {});
    }
  }, [mode]);

  const handleTestWorkflow = async (wf: WorkflowRule) => {
    setTestingId(wf.id);
    try {
      const log = await masterAdminClient.testWorkflow(wf.id, {
        user_role: 'student',
        subscription_plan: 'free',
        payment_status: 'verified',
      });
      setWfLogs((prev) => [log, ...prev].slice(0, 30));
    } catch {
      // handled silently in log view
    } finally {
      setTestingId(null);
    }
  };

  const addWorkflow = () => {
    setRules((prev) => [
      ...prev,
      {
        id: `wf-${Date.now()}`,
        name: 'New Automation Rule',
        description: 'Dry-run verified allowlisted workflow rule.',
        enabled: false,
        isSafetyCritical: false,
        trigger: 'config_published',
        condition: { field: 'always', operator: 'exists', value: '' },
        action: { type: 'record_audit_note', target: 'admin-log', message: 'Configuration updated.' },
        runCount: 0,
        createdAt: new Date().toISOString(),
      },
    ]);
  };

  const addRole = () => {
    const id = `role_${Date.now().toString().slice(-5)}`;
    setRoles((prev) => [
      ...prev,
      {
        id,
        name: 'Custom Editor Role',
        description: 'Custom scoped administrator role.',
        isSystemProtected: false,
        canEditMasterConfig: false,
        canPublishMasterConfig: false,
        canManageBackups: false,
        canManageRoles: false,
        permissions: {},
        createdAt: new Date().toISOString(),
      },
    ]);
  };

  if (mode === 'ai') {
    return (
      <div className="space-y-4 text-xs">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="font-bold text-sm text-white flex items-center gap-2">
              <Bot className="w-4 h-4 text-emerald-400" /> AI Provider, Model & Quota Controls
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => onSaveAiConfig(ai)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save AI Config
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="text-slate-400 font-semibold">Default Provider</span>
              <select
                value={ai.defaultProvider}
                onChange={(e) =>
                  setAi((p) => ({ ...p, defaultProvider: e.target.value as MasterAiConfig['defaultProvider'] }))
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              >
                <option value="gemini">Google Gemini (Server-side configured)</option>
                <option value="openai">OpenAI (API Key required)</option>
                <option value="anthropic">Anthropic (API Key required)</option>
                <option value="custom_server">Custom Inference Server</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-400 font-semibold">Primary Model</span>
              <input
                value={ai.defaultModel}
                onChange={(e) => setAi((p) => ({ ...p, defaultModel: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400 font-semibold">Backup Model</span>
              <input
                value={ai.backupModel}
                onChange={(e) => setAi((p) => ({ ...p, backupModel: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400 font-semibold">Temperature ({ai.temperature})</span>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={ai.temperature}
                onChange={(e) => setAi((p) => ({ ...p, temperature: Number(e.target.value) }))}
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400 font-semibold">Daily Quota / User</span>
              <input
                type="number"
                min={1}
                value={ai.dailyQuotaPerUser}
                onChange={(e) => setAi((p) => ({ ...p, dailyQuotaPerUser: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400 font-semibold">Monthly Cost Ceiling (USD)</span>
              <input
                type="number"
                min={0}
                value={ai.monthlyCostLimitUsd}
                onChange={(e) => setAi((p) => ({ ...p, monthlyCostLimitUsd: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
          </div>
        </div>

        <div className="space-y-3">
          {ai.prompts.map((prompt) => (
            <div key={prompt.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-100">{prompt.name}</span>{' '}
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 font-mono text-[10px] text-emerald-300">
                    v{prompt.version}
                  </span>
                  <div className="text-[11px] text-slate-400">{prompt.description}</div>
                </div>
                <span className="text-[10px] font-mono text-slate-400">feature: {prompt.featureId}</span>
              </div>
              <textarea
                rows={4}
                value={prompt.systemPrompt}
                onChange={(e) =>
                  setAi((prev) => ({
                    ...prev,
                    prompts: prev.prompts.map((pr) =>
                      pr.id === prompt.id ? { ...pr, systemPrompt: e.target.value } : pr
                    ),
                  }))
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 font-mono text-[11px]"
              />
              {prompt.history.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[10px] text-slate-500">Restore previous:</span>
                  {prompt.history.slice(0, 5).map((h) => (
                    <button
                      key={h.version}
                      type="button"
                      disabled={busy}
                      onClick={() => onRestorePrompt(prompt.id, h.version)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-200 cursor-pointer"
                    >
                      <RotateCcw className="w-2.5 h-2.5" /> v{h.version}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'workflows') {
    return (
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-slate-400 flex items-center gap-2">
            <Workflow className="w-4 h-4 text-emerald-400" />
            Safe allowlisted IF/THEN automation rules (no arbitrary code execution).
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={addWorkflow}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Rule
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onSaveWorkflows(rules)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save Workflows
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {rules.map((wf) => (
            <div key={wf.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  value={wf.name}
                  onChange={(e) =>
                    setRules((p) => p.map((r) => (r.id === wf.id ? { ...r, name: e.target.value } : r)))
                  }
                  className="font-bold text-sm text-white bg-transparent border-b border-transparent focus:border-slate-600 focus:outline-hidden"
                />
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={wf.enabled}
                      onChange={(e) =>
                        setRules((p) => p.map((r) => (r.id === wf.id ? { ...r, enabled: e.target.checked } : r)))
                      }
                    />
                    Active
                  </label>
                  <button
                    type="button"
                    disabled={testingId === wf.id}
                    onClick={() => handleTestWorkflow(wf)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/30 text-sky-300 font-semibold cursor-pointer"
                  >
                    <Play className="w-3 h-3" /> {testingId === wf.id ? 'Testing...' : 'Dry-Run Test'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRules((p) => p.filter((r) => r.id !== wf.id))}
                    className="p-1.5 rounded bg-rose-950/60 text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                <select
                  value={wf.trigger}
                  onChange={(e) =>
                    setRules((p) =>
                      p.map((r) => (r.id === wf.id ? { ...r, trigger: e.target.value as WorkflowTriggerType } : r))
                    )
                  }
                  className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  {TRIGGERS.map((t) => (
                    <option key={t} value={t}>ON: {t}</option>
                  ))}
                </select>
                <select
                  value={wf.condition.field}
                  onChange={(e) =>
                    setRules((p) =>
                      p.map((r) =>
                        r.id === wf.id
                          ? {
                              ...r,
                              condition: { ...r.condition, field: e.target.value as WorkflowConditionField },
                            }
                          : r
                      )
                    )
                  }
                  className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  {CONDITION_FIELDS.map((f) => (
                    <option key={f} value={f}>IF: {f}</option>
                  ))}
                </select>
                <select
                  value={wf.action.type}
                  onChange={(e) =>
                    setRules((p) =>
                      p.map((r) =>
                        r.id === wf.id
                          ? { ...r, action: { ...r.action, type: e.target.value as WorkflowActionType } }
                          : r
                      )
                    )
                  }
                  className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  {ACTIONS.map((a) => (
                    <option key={a} value={a}>THEN: {a}</option>
                  ))}
                </select>
                <input
                  value={wf.action.message}
                  onChange={(e) =>
                    setRules((p) =>
                      p.map((r) =>
                        r.id === wf.id ? { ...r, action: { ...r.action, message: e.target.value } } : r
                      )
                    )
                  }
                  placeholder="Action message"
                  className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="font-bold text-slate-200">Recent Workflow Execution Logs</div>
          {wfLogs.length === 0 ? (
            <div className="text-slate-500 text-[11px]">No workflow runs yet. Click Dry-Run Test on any saved rule above.</div>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {wfLogs.map((log) => (
                <div key={log.id} className="p-2 rounded bg-slate-950 border border-slate-800 flex flex-wrap justify-between gap-2 text-[11px]">
                  <div>
                    <span className="font-bold text-slate-200">{log.workflowName}</span>{' '}
                    <span className="text-sky-300 font-mono">[{log.mode}]</span>{' '}
                    <span className="text-slate-400">— {log.message}</span>
                  </div>
                  <span className="text-slate-500 font-mono">{new Date(log.timestamp).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-slate-400 flex items-center gap-2">
          <Shield className="w-4 h-4 text-rose-400" />
          Protected system roles (<code className="font-mono">master_admin</code>, <code className="font-mono">super_admin</code>) cannot be deleted or downgraded.
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={addRole}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Custom Role
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onSaveRoles(roles)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save Roles Matrix
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {roles.map((role) => (
          <div key={role.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-bold text-sm text-white flex items-center gap-1.5">
                  {role.isSystemProtected && <Lock className="w-3.5 h-3.5 text-amber-400" />}
                  {role.name}
                </div>
                <div className="text-[11px] text-slate-400">{role.description}</div>
              </div>
              {!role.isSystemProtected && (
                <button
                  type="button"
                  onClick={() => setRoles((p) => p.filter((r) => r.id !== role.id))}
                  className="p-1.5 rounded bg-rose-950/60 text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              {(
                [
                  ['canEditMasterConfig', 'Edit Master Draft'],
                  ['canPublishMasterConfig', 'Publish Live'],
                  ['canManageBackups', 'Manage Backups'],
                  ['canManageRoles', 'Manage Roles'],
                ] as const
              ).map(([field, label]) => (
                <label key={field} className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(role[field])}
                    disabled={role.isSystemProtected}
                    onChange={(e) =>
                      setRoles((p) =>
                        p.map((r) => (r.id === role.id ? { ...r, [field]: e.target.checked } : r))
                      )
                    }
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
