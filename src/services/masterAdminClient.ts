/**
 * Frontend API client for the RxScholar Universal Master Admin Control Center.
 */

import { adminAuthService } from './adminAuthService';
import type {
  FeatureManifestInput,
  MasterAuditEntry,
  MasterBackupRecord,
  MasterConfigVersion,
  MasterPlatformConfig,
  PublicPlatformConfig,
  WorkflowExecutionLog,
} from '../types/masterAdmin';
import type {
  ConfigDiffPreview,
  DiagnosticTestResult,
  PersistedSetupState,
  PropagationTelemetry,
  SetupScanReport,
} from '../types/setupWizard';

export interface MasterAdminStatePayload {
  versionNumber: number;
  publishedAt: string;
  hasUnpublishedChanges: boolean;
  changedSections: string[];
  published: MasterPlatformConfig;
  draft: MasterPlatformConfig;
  versionsCount: number;
  backupsCount: number;
}

export interface MasterMonitoringStats {
  uptimeSeconds: number;
  nodeVersion: string;
  memoryRssMb: number;
  memoryHeapUsedMb: number;
  dataFilesCount: number;
  dataSizeKb: number;
  versionNumber: number;
  publishedAt: string;
  hasUnpublishedChanges: boolean;
  totalFeatures: number;
  enabledFeatures: number;
  freeFeatures: number;
  premiumFeatures: number;
  totalSafetyServices: number;
  operationalSafety: number;
  totalWorkflows: number;
  activeWorkflows: number;
  backupsCount: number;
  versionsCount: number;
  auditCount: number;
  buildRequestsPending: number;
  maintenanceMode: boolean;
  geminiAvailable: boolean;
  integrationsTotal: number;
  integrationsEnabled: number;
}

async function authHeaders(): Promise<HeadersInit> {
  return adminAuthService.getLiveBearerHeaders();
}

export const masterAdminClient = {
  async fetchPublicConfig(): Promise<PublicPlatformConfig | null> {
    try {
      const res = await fetch('/api/platform/config');
      if (!res.ok) return null;
      const data = await res.json();
      return data?.success && data.config ? (data.config as PublicPlatformConfig) : null;
    } catch {
      return null;
    }
  },

  async getState(): Promise<MasterAdminStatePayload> {
    const res = await fetch('/api/master-admin/state', { headers: await authHeaders() });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load Master Admin state.');
    return data.state;
  },

  async saveDraftSection(section: keyof MasterPlatformConfig, value: unknown): Promise<MasterAdminStatePayload> {
    const res = await fetch(`/api/master-admin/draft/${encodeURIComponent(String(section))}`, {
      method: 'PUT',
      headers: await authHeaders(),
      body: JSON.stringify({ value }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || `Failed to save draft for ${String(section)}.`);
    return data.state;
  },

  async discardDraft(): Promise<MasterAdminStatePayload> {
    const res = await fetch('/api/master-admin/draft/discard', {
      method: 'POST',
      headers: await authHeaders(),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to discard draft.');
    return data.state;
  },

  async validateDraft(): Promise<{ valid: boolean; errors: string[]; warnings: string[] }> {
    const res = await fetch('/api/master-admin/validate', {
      method: 'POST',
      headers: await authHeaders(),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Validation request failed.');
    return { valid: data.valid, errors: data.errors || [], warnings: data.warnings || [] };
  },

  async publishDraft(summary: string): Promise<{ state: MasterAdminStatePayload; warnings: string[] }> {
    const res = await fetch('/api/master-admin/publish', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ summary }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || (data.errors || []).join(' ') || 'Failed to publish configuration.');
    }
    return { state: data.state, warnings: data.warnings || [] };
  },

  async listVersions(): Promise<Array<Omit<MasterConfigVersion, 'snapshot'>>> {
    const res = await fetch('/api/master-admin/versions', { headers: await authHeaders() });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load version history.');
    return data.versions || [];
  },

  async rollback(versionId: string): Promise<MasterAdminStatePayload> {
    const res = await fetch(`/api/master-admin/rollback/${encodeURIComponent(versionId)}`, {
      method: 'POST',
      headers: await authHeaders(),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Rollback failed.');
    return data.state;
  },

  async restorePromptVersion(promptId: string, version: number): Promise<MasterAdminStatePayload> {
    const res = await fetch(`/api/master-admin/prompts/${encodeURIComponent(promptId)}/restore/${version}`, {
      method: 'POST',
      headers: await authHeaders(),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to restore prompt version.');
    return data.state;
  },

  async registerFeatureManifest(manifest: FeatureManifestInput): Promise<MasterAdminStatePayload> {
    const res = await fetch('/api/master-admin/features/register', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify(manifest),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to register feature manifest.');
    return data.state;
  },

  async testWorkflow(id: string, sampleContext: Record<string, string> = {}): Promise<WorkflowExecutionLog> {
    const res = await fetch(`/api/master-admin/workflows/${encodeURIComponent(id)}/test`, {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ sampleContext }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Workflow dry-run failed.');
    return data.log;
  },

  async getWorkflowLogs(): Promise<WorkflowExecutionLog[]> {
    const res = await fetch('/api/master-admin/workflows/logs', { headers: await authHeaders() });
    const data = await res.json();
    if (!res.ok || !data.success) return [];
    return data.logs || [];
  },

  async getAuditLogs(limit = 100): Promise<MasterAuditEntry[]> {
    const res = await fetch(`/api/master-admin/audit?limit=${limit}`, { headers: await authHeaders() });
    const data = await res.json();
    if (!res.ok || !data.success) return [];
    return data.logs || [];
  },

  async getMonitoring(): Promise<MasterMonitoringStats> {
    const res = await fetch('/api/master-admin/monitoring', { headers: await authHeaders() });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to fetch monitoring metrics.');
    return data.stats;
  },

  async listBackups(): Promise<MasterBackupRecord[]> {
    const res = await fetch('/api/master-admin/backups', { headers: await authHeaders() });
    const data = await res.json();
    if (!res.ok || !data.success) return [];
    return data.backups || [];
  },

  async createBackup(label: string): Promise<MasterBackupRecord> {
    const res = await fetch('/api/master-admin/backups', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ label }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to create backup.');
    return data.backup;
  },

  async downloadBackup(backupId: string, filename: string): Promise<void> {
    const res = await fetch(`/api/master-admin/backups/${encodeURIComponent(backupId)}/download`, {
      headers: await authHeaders(),
    });
    if (!res.ok) throw new Error('Failed to download backup.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  async restoreBackup(backupId: string): Promise<MasterAdminStatePayload> {
    const res = await fetch(`/api/master-admin/backups/${encodeURIComponent(backupId)}/restore`, {
      method: 'POST',
      headers: await authHeaders(),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to restore backup.');
    return data.state;
  },

  async sendSyncAck(payload: {
    clientId: string;
    platform: 'web' | 'mobile_web' | 'android';
    appVersion: string;
    appliedVersion: number;
    status?: 'ok' | 'failed';
    lastError?: string;
  }): Promise<void> {
    try {
      await fetch('/api/platform/sync-ack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      // non-fatal telemetry
    }
  },

  async getDiffPreview(): Promise<ConfigDiffPreview> {
    const res = await fetch('/api/master-admin/preview-diff', { headers: await authHeaders() });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to generate diff preview.');
    return data.preview;
  },

  async getPropagationTelemetry(): Promise<PropagationTelemetry> {
    const res = await fetch('/api/master-admin/propagation', { headers: await authHeaders() });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load propagation telemetry.');
    return data.telemetry;
  },

  async runSetupScan(): Promise<SetupScanReport> {
    const res = await fetch('/api/master-admin/setup/scan', { headers: await authHeaders() });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Setup scan failed.');
    return data.report;
  },

  async updateSetupState(
    patch: Partial<Pick<PersistedSetupState, 'welcomeDismissed' | 'activeEnvironment' | 'reviewedStages' | 'notes'>>
  ): Promise<PersistedSetupState> {
    const res = await fetch('/api/master-admin/setup/state', {
      method: 'PUT',
      headers: await authHeaders(),
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to update setup state.');
    return data.setupState;
  },

  async runDiagnosticTest(testKey: string): Promise<DiagnosticTestResult> {
    const res = await fetch(`/api/master-admin/setup/test/${encodeURIComponent(testKey)}`, {
      method: 'POST',
      headers: await authHeaders(),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Diagnostic test failed.');
    return data.result;
  },

  async runAllDiagnostics(): Promise<{ results: DiagnosticTestResult[]; report: SetupScanReport }> {
    const res = await fetch('/api/master-admin/setup/test-all', {
      method: 'POST',
      headers: await authHeaders(),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'System diagnostics failed.');
    return { results: data.results, report: data.report };
  },

  async completeInitialSetup(allowWithWarnings = false): Promise<{ setupState: PersistedSetupState; report: SetupScanReport }> {
    const res = await fetch('/api/master-admin/setup/complete', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ allowWithWarnings }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(
        data.error ||
          (Array.isArray(data.blockers) ? data.blockers.join(' · ') : 'Cannot complete setup yet.')
      );
    }
    return { setupState: data.setupState, report: data.report };
  },

  async reopenInitialSetup(): Promise<PersistedSetupState> {
    const res = await fetch('/api/master-admin/setup/reopen', {
      method: 'POST',
      headers: await authHeaders(),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to reopen setup wizard.');
    return data.setupState;
  },
};
