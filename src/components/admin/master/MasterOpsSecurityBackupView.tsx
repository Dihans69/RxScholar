import React, { useEffect, useState } from 'react';
import {
  Activity,
  DatabaseBackup,
  Download,
  RotateCcw,
  History,
  Wrench,
  RefreshCw,
  Plus,
  Save,
} from 'lucide-react';
import { masterAdminClient, MasterMonitoringStats } from '../../../services/masterAdminClient';
import type {
  BuildRequirementItem,
  MasterAuditEntry,
  MasterBackupRecord,
  MasterConfigVersion,
} from '../../../types/masterAdmin';

interface MasterOpsSecurityBackupViewProps {
  mode: 'monitoring' | 'backups' | 'versions' | 'capabilities';
  buildRequests: BuildRequirementItem[];
  busy: boolean;
  onRollback: (versionId: string) => Promise<void>;
  onRestoreBackup: (backupId: string) => Promise<void>;
  onSaveBuildRequests: (next: BuildRequirementItem[]) => Promise<void>;
}

export const MasterOpsSecurityBackupView: React.FC<MasterOpsSecurityBackupViewProps> = ({
  mode,
  buildRequests,
  busy,
  onRollback,
  onRestoreBackup,
  onSaveBuildRequests,
}) => {
  const [stats, setStats] = useState<MasterMonitoringStats | null>(null);
  const [backups, setBackups] = useState<MasterBackupRecord[]>([]);
  const [versions, setVersions] = useState<Array<Omit<MasterConfigVersion, 'snapshot'>>>([]);
  const [audits, setAudits] = useState<MasterAuditEntry[]>([]);
  const [backupLabel, setBackupLabel] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [reqList, setReqList] = useState<BuildRequirementItem[]>(buildRequests);

  const loadData = async () => {
    try {
      if (mode === 'monitoring') {
        const [s, a] = await Promise.all([
          masterAdminClient.getMonitoring(),
          masterAdminClient.getAuditLogs(50),
        ]);
        setStats(s);
        setAudits(a);
      } else if (mode === 'backups') {
        setBackups(await masterAdminClient.listBackups());
      } else if (mode === 'versions') {
        setVersions(await masterAdminClient.listVersions());
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to load data.');
    }
  };

  useEffect(() => {
    loadData();
  }, [mode]);

  const handleCreateBackup = async () => {
    setStatusMsg('');
    try {
      const rec = await masterAdminClient.createBackup(
        backupLabel.trim() || `Manual Backup ${new Date().toISOString().slice(0, 10)}`
      );
      setBackupLabel('');
      setBackups((p) => [rec, ...p]);
      setStatusMsg(`Backup created (${rec.filename}, SHA-256 verified).`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Backup creation failed.');
    }
  };

  if (mode === 'monitoring') {
    return (
      <div className="space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <div className="font-bold text-sm text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" /> Live System Health & Master Audit Log
          </div>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ['Live Config Version', `v${stats.versionNumber}`, stats.hasUnpublishedChanges ? 'Draft pending' : 'Synced'],
              ['Enabled Modules', `${stats.enabledFeatures} / ${stats.totalFeatures}`, `${stats.freeFeatures} free · ${stats.premiumFeatures} paid`],
              ['Server Memory', `${stats.memoryHeapUsedMb} MB`, `RSS ${stats.memoryRssMb} MB`],
              ['Uptime', `${Math.floor(stats.uptimeSeconds / 60)}m`, stats.nodeVersion],
              ['Safety Services', `${stats.operationalSafety} / ${stats.totalSafetyServices}`, 'Web operational'],
              ['Workflows Active', `${stats.activeWorkflows} / ${stats.totalWorkflows}`, 'Safe dry-run'],
              ['Data Dir Size', `${stats.dataSizeKb} KB`, `${stats.dataFilesCount} files`],
              ['Gemini API', stats.geminiAvailable ? 'Configured' : 'Unconfigured', `Integrations: ${stats.integrationsEnabled}/${stats.integrationsTotal}`],
            ].map(([label, val, sub]) => (
              <div key={label} className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">{label}</div>
                <div className="text-lg font-extrabold text-white">{val}</div>
                <div className="text-[10px] text-emerald-300">{sub}</div>
              </div>
            ))}
          </div>
        )}

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="font-bold text-slate-200">Recent Master Configuration Audit Trail</div>
          <div className="space-y-1.5 max-h-80 overflow-y-auto">
            {audits.map((a) => (
              <div key={a.id} className="p-2 rounded bg-slate-950 border border-slate-800 flex flex-wrap justify-between gap-2 text-[11px]">
                <div>
                  <span className="font-bold text-rose-300">{a.action}</span>{' '}
                  <span className="text-slate-400">({a.section}) — {a.summary}</span>
                </div>
                <div className="text-slate-500 font-mono">{a.actor} · {new Date(a.timestamp).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'backups') {
    return (
      <div className="space-y-4 text-xs">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
          <DatabaseBackup className="w-5 h-5 text-emerald-400 shrink-0" />
          <input
            value={backupLabel}
            onChange={(e) => setBackupLabel(e.target.value)}
            placeholder="Backup label (e.g., Before Q1 Theme Update)"
            className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
          />
          <button
            type="button"
            disabled={busy}
            onClick={handleCreateBackup}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
          >
            Create Verified Backup
          </button>
        </div>

        {statusMsg && (
          <div className="p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-emerald-200">
            {statusMsg}
          </div>
        )}

        <div className="space-y-2">
          {backups.length === 0 ? (
            <div className="p-6 text-center bg-slate-900 border border-slate-800 rounded-xl text-slate-400">
              No backups created yet.
            </div>
          ) : (
            backups.map((bk) => (
              <div key={bk.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-100">{bk.label}</div>
                  <div className="text-[10px] font-mono text-slate-400">
                    v{bk.configVersion} · {(bk.sizeBytes / 1024).toFixed(1)} KB · SHA-256: {bk.checksumSha256.slice(0, 16)}…
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {new Date(bk.createdAt).toLocaleString()} by {bk.createdBy}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => masterAdminClient.downloadBackup(bk.id, bk.filename)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onRestoreBackup(bk.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/30 text-amber-200 font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Restore
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  if (mode === 'versions') {
    return (
      <div className="space-y-3 text-xs">
        <div className="font-bold text-sm text-white flex items-center gap-2">
          <History className="w-4 h-4 text-emerald-400" /> Published Configuration Versions & Rollback
        </div>
        {versions.map((v, idx) => (
          <div key={v.versionId} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold">v{v.versionNumber}</span>
                <span className="font-bold text-slate-100">{v.summary}</span>
                {idx === 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[10px] font-bold">Current</span>
                )}
              </div>
              <div className="text-[10px] text-slate-400 font-mono">
                {new Date(v.publishedAt).toLocaleString()} by {v.publishedBy} · sections: {v.changedSections.join(', ') || 'initial'}
              </div>
            </div>
            {idx > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onRollback(v.versionId)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/30 text-rose-200 font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Rollback to v{v.versionNumber}
              </button>
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-slate-300 flex items-center gap-2">
          <Wrench className="w-4 h-4 text-amber-400" /> Track native-build and external-credential capabilities honestly.
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              setReqList((p) => [
                ...p,
                {
                  id: `br-${Date.now()}`,
                  title: 'New Build / Integration Request',
                  category: 'integration',
                  capability: 'EXTERNAL_SETUP_REQUIRED',
                  reason: 'Describe why this cannot be completed purely from runtime config.',
                  requiredSteps: 'List required provider setup or build steps.',
                  status: 'pending_review',
                  createdAt: new Date().toISOString(),
                },
              ])
            }
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-800 text-slate-100 font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Request
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onSaveBuildRequests(reqList)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save Tracker
          </button>
        </div>
      </div>

      {reqList.map((item) => (
        <div key={item.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              value={item.title}
              onChange={(e) =>
                setReqList((p) => p.map((r) => (r.id === item.id ? { ...r, title: e.target.value } : r)))
              }
              className="font-bold text-sm text-white bg-transparent border-b border-transparent focus:border-slate-600 focus:outline-hidden flex-1"
            />
            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono text-[10px]">
              {item.capability}
            </span>
            <select
              value={item.status}
              onChange={(e) =>
                setReqList((p) =>
                  p.map((r) =>
                    r.id === item.id ? { ...r, status: e.target.value as BuildRequirementItem['status'] } : r
                  )
                )
              }
              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-200"
            >
              <option value="pending_review">pending review</option>
              <option value="planned">planned</option>
              <option value="external_action_required">external action required</option>
              <option value="completed">completed</option>
            </select>
          </div>
          <p className="text-[11px] text-slate-400">{item.reason}</p>
          <p className="text-[11px] text-slate-300"><strong>Next steps:</strong> {item.requiredSteps}</p>
        </div>
      ))}
    </div>
  );
};
