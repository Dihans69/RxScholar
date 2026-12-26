/**
 * Express API Routes for the RxScholar Universal No-Code Master Admin Control Center.
 * Only GET /api/platform/config is public (strictly non-secret published fields).
 * Every /api/master-admin/* route requires verified administrator authorization.
 */

import express from 'express';
import {
  EDITABLE_CONFIG_SECTIONS,
  MasterAdminRepository,
  type EditableConfigSection,
} from './masterAdminRepository';
import { IntegrationConfigService } from './integrationConfigService';
import { SetupScannerService } from './setupScannerService';
import type { AdminPermissionKey } from '../types/firebasePhase1';

function actorInfo(req: express.Request): { actor: string; actorRole: string } {
  const aiActor = (req as any).aiActor;
  if (aiActor) {
    return {
      actor: aiActor.email || aiActor.username || aiActor.uid || 'admin',
      actorRole: aiActor.role || 'ADMIN',
    };
  }
  return { actor: 'admin', actorRole: 'ADMIN' };
}

export function registerMasterAdminRoutes(
  app: express.Express,
  requireAIPermission: (perms: AdminPermissionKey[]) => express.RequestHandler
): void {
  const jsonParser = express.json({ limit: '6mb' });

  // 1. Public non-secret published configuration consumed by web/mobile-web clients
  app.get('/api/platform/config', (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.json({ success: true, config: MasterAdminRepository.getPublicConfig() });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to read platform configuration.' });
    }
  });

  // 1b. Public lightweight non-PII client sync acknowledgement (for Propagation Monitor)
  app.post('/api/platform/sync-ack', express.json({ limit: '4kb' }), (req, res) => {
    try {
      const body = req.body || {};
      const clientId = typeof body.clientId === 'string' ? body.clientId : '';
      if (!clientId) {
        return res.status(400).json({ success: false, error: 'clientId required.' });
      }
      const ua = String(req.headers['user-agent'] || '').slice(0, 60);
      const ack = MasterAdminRepository.recordClientSyncAck({
        clientId,
        platform: typeof body.platform === 'string' ? body.platform : 'web',
        appVersion: typeof body.appVersion === 'string' ? body.appVersion : '2.0.0',
        appliedVersion: Number(body.appliedVersion || 0),
        status: typeof body.status === 'string' ? body.status : 'ok',
        userAgent: ua,
        lastError: typeof body.lastError === 'string' ? body.lastError : undefined,
      });
      res.json({ success: true, ...ack });
    } catch {
      res.status(500).json({ success: false });
    }
  });

  // 2. Protected Admin State (Draft + Published + Diff)
  app.get(
    '/api/master-admin/state',
    requireAIPermission(['manageSystemSettings', 'manageDiscoveryAI', 'viewAuditLogs']),
    (_req, res) => {
      try {
        res.json({ success: true, state: MasterAdminRepository.getAdminState() });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Failed to load master admin state.' });
      }
    }
  );

  // 3. Save a section to Draft (never alters live production until published)
  app.put(
    '/api/master-admin/draft/:section',
    requireAIPermission(['manageSystemSettings']),
    jsonParser,
    (req, res) => {
      const section = req.params.section as EditableConfigSection;
      if (!EDITABLE_CONFIG_SECTIONS.includes(section)) {
        return res.status(400).json({ success: false, error: `Unknown configuration section: ${section}` });
      }
      const { actor, actorRole } = actorInfo(req);
      const result = MasterAdminRepository.updateDraftSection(section, req.body?.value, actor, actorRole);
      if (!result.ok) {
        return res.status(400).json({ success: false, error: result.error });
      }
      res.json({
        success: true,
        changedSections: result.changedSections,
        state: MasterAdminRepository.getAdminState(),
      });
    }
  );

  // 4. Discard unpublished Draft
  app.post(
    '/api/master-admin/draft/discard',
    requireAIPermission(['manageSystemSettings']),
    (req, res) => {
      const { actor, actorRole } = actorInfo(req);
      MasterAdminRepository.discardDraft(actor, actorRole);
      res.json({ success: true, state: MasterAdminRepository.getAdminState() });
    }
  );

  // 5. Validate Draft
  app.post(
    '/api/master-admin/validate',
    requireAIPermission(['manageSystemSettings']),
    (_req, res) => {
      const state = MasterAdminRepository.getAdminState();
      const validation = MasterAdminRepository.validateConfig(state.draft);
      res.json({ success: true, ...validation });
    }
  );

  // 6. Publish Draft -> Live Production + Snapshot
  app.post(
    '/api/master-admin/publish',
    requireAIPermission(['manageSystemSettings']),
    jsonParser,
    (req, res) => {
      const { actor, actorRole } = actorInfo(req);
      const summary = typeof req.body?.summary === 'string' ? req.body.summary : '';
      const result = MasterAdminRepository.publishDraft(summary, actor, actorRole);
      if (!result.ok) {
        return res.status(400).json({
          success: false,
          errors: result.errors,
          warnings: result.warnings,
          error: (result.errors || ['Validation failed']).join(' '),
        });
      }
      res.json({
        success: true,
        warnings: result.warnings,
        version: result.version
          ? {
              versionId: result.version.versionId,
              versionNumber: result.version.versionNumber,
              summary: result.version.summary,
              publishedAt: result.version.publishedAt,
            }
          : undefined,
        state: MasterAdminRepository.getAdminState(),
      });
    }
  );

  // 7. Version History & Rollback
  app.get(
    '/api/master-admin/versions',
    requireAIPermission(['manageSystemSettings', 'viewAuditLogs']),
    (_req, res) => {
      res.json({ success: true, versions: MasterAdminRepository.listVersions() });
    }
  );

  app.post(
    '/api/master-admin/rollback/:versionId',
    requireAIPermission(['manageSystemSettings']),
    (req, res) => {
      const { actor, actorRole } = actorInfo(req);
      const result = MasterAdminRepository.rollbackToVersion(req.params.versionId, actor, actorRole);
      if (!result.ok) {
        return res.status(404).json({ success: false, error: result.error });
      }
      res.json({
        success: true,
        versionNumber: result.version?.versionNumber,
        state: MasterAdminRepository.getAdminState(),
      });
    }
  );

  // 8. Prompt Version Restore
  app.post(
    '/api/master-admin/prompts/:id/restore/:version',
    requireAIPermission(['manageAIPrompts', 'manageSystemSettings']),
    (req, res) => {
      const { actor, actorRole } = actorInfo(req);
      const version = Number(req.params.version);
      if (!Number.isFinite(version)) {
        return res.status(400).json({ success: false, error: 'Invalid prompt version number.' });
      }
      const result = MasterAdminRepository.restorePromptVersion(req.params.id, version, actor, actorRole);
      if (!result.ok) {
        return res.status(404).json({ success: false, error: result.error });
      }
      res.json({ success: true, state: MasterAdminRepository.getAdminState() });
    }
  );

  // 9. Future Feature Registration SDK Endpoint
  app.post(
    '/api/master-admin/features/register',
    requireAIPermission(['manageSystemSettings']),
    jsonParser,
    (req, res) => {
      const { actor, actorRole } = actorInfo(req);
      const result = MasterAdminRepository.registerFeatureManifest(req.body || {}, actor, actorRole);
      if (!result.ok) {
        return res.status(400).json({ success: false, error: result.error });
      }
      res.json({
        success: true,
        featureId: result.featureId,
        state: MasterAdminRepository.getAdminState(),
      });
    }
  );

  // 10. Safe Workflow Automation Dry-Run / Test & Logs
  app.get(
    '/api/master-admin/workflows/logs',
    requireAIPermission(['manageSystemSettings', 'viewAuditLogs']),
    (_req, res) => {
      res.json({ success: true, logs: MasterAdminRepository.getWorkflowLogs() });
    }
  );

  app.post(
    '/api/master-admin/workflows/:id/test',
    requireAIPermission(['manageSystemSettings']),
    jsonParser,
    (req, res) => {
      const { actor } = actorInfo(req);
      const sampleContext = req.body?.sampleContext && typeof req.body.sampleContext === 'object'
        ? req.body.sampleContext
        : {};
      const result = MasterAdminRepository.testWorkflow(req.params.id, actor, sampleContext);
      if (!result.ok) {
        return res.status(404).json({ success: false, error: result.error });
      }
      res.json({ success: true, log: result.log });
    }
  );

  // 11. Audit Logs & Monitoring Telemetry
  app.get(
    '/api/master-admin/audit',
    requireAIPermission(['viewAuditLogs', 'manageSystemSettings']),
    (req, res) => {
      const limit = Number(req.query.limit || 100);
      res.json({ success: true, logs: MasterAdminRepository.getAuditLogs(limit) });
    }
  );

  app.get(
    '/api/master-admin/monitoring',
    requireAIPermission(['viewAuditLogs', 'manageSystemSettings']),
    async (_req, res) => {
      try {
        const stats = MasterAdminRepository.getMonitoringStats();
        let integrationsTotal = 0;
        let integrationsEnabled = 0;
        try {
          const list = await IntegrationConfigService.listIntegrations();
          integrationsTotal = list.length;
          integrationsEnabled = list.filter((i: any) => i.isEnabled).length;
        } catch {
          // ignore if unavailable
        }
        res.json({
          success: true,
          stats: {
            ...stats,
            geminiAvailable: IntegrationConfigService.isGeminiAvailable(),
            integrationsTotal,
            integrationsEnabled,
          },
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Monitoring check failed.' });
      }
    }
  );

  // 12. Global Master Admin Search
  app.get(
    '/api/master-admin/search',
    requireAIPermission(['manageSystemSettings', 'viewAuditLogs']),
    (req, res) => {
      const q = String(req.query.q || '');
      res.json({ success: true, ...MasterAdminRepository.globalSearch(q) });
    }
  );

  // 13. Backups & Recovery
  app.get(
    '/api/master-admin/backups',
    requireAIPermission(['manageSystemSettings']),
    (_req, res) => {
      res.json({ success: true, backups: MasterAdminRepository.listBackups() });
    }
  );

  app.post(
    '/api/master-admin/backups',
    requireAIPermission(['manageSystemSettings']),
    jsonParser,
    (req, res) => {
      try {
        const { actor, actorRole } = actorInfo(req);
        const label = typeof req.body?.label === 'string' ? req.body.label : 'Manual Backup';
        const record = MasterAdminRepository.createBackup(label, actor, actorRole);
        res.json({ success: true, backup: record });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Backup creation failed.' });
      }
    }
  );

  app.get(
    '/api/master-admin/backups/:id/download',
    requireAIPermission(['manageSystemSettings']),
    (req, res) => {
      const result = MasterAdminRepository.readBackupContent(req.params.id);
      if (!result.ok || !result.content || !result.record) {
        return res.status(404).json({ success: false, error: result.error });
      }
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${result.record.filename}"`);
      res.send(result.content);
    }
  );

  app.post(
    '/api/master-admin/backups/:id/restore',
    requireAIPermission(['manageSystemSettings']),
    (req, res) => {
      const { actor, actorRole } = actorInfo(req);
      const result = MasterAdminRepository.restoreBackup(req.params.id, actor, actorRole);
      if (!result.ok) {
        return res.status(400).json({ success: false, error: result.error });
      }
      res.json({
        success: true,
        versionNumber: result.versionNumber,
        state: MasterAdminRepository.getAdminState(),
      });
    }
  );

  // 14. Configuration Diff Preview (draft vs published, masked sensitive values)
  app.get(
    '/api/master-admin/preview-diff',
    requireAIPermission(['manageSystemSettings', 'viewAuditLogs']),
    (_req, res) => {
      try {
        res.json({ success: true, preview: MasterAdminRepository.buildConfigDiffPreview() });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Failed to generate configuration diff preview.' });
      }
    }
  );

  // 15. Propagation & Client Sync Telemetry
  app.get(
    '/api/master-admin/propagation',
    requireAIPermission(['manageSystemSettings', 'viewAuditLogs']),
    (_req, res) => {
      try {
        res.json({ success: true, telemetry: MasterAdminRepository.getPropagationTelemetry() });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Failed to load propagation telemetry.' });
      }
    }
  );

  // 16. First-Time Setup Wizard & Continuous Setup Health Scanner
  app.get(
    '/api/master-admin/setup/scan',
    requireAIPermission(['manageSystemSettings', 'viewAuditLogs']),
    async (_req, res) => {
      try {
        const report = await SetupScannerService.runFullScan();
        res.json({ success: true, report });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Project setup scan failed.' });
      }
    }
  );

  app.get(
    '/api/master-admin/setup/state',
    requireAIPermission(['manageSystemSettings', 'viewAuditLogs']),
    (_req, res) => {
      res.json({ success: true, setupState: MasterAdminRepository.getSetupState() });
    }
  );

  app.put(
    '/api/master-admin/setup/state',
    requireAIPermission(['manageSystemSettings']),
    jsonParser,
    (req, res) => {
      const { actor, actorRole } = actorInfo(req);
      const next = MasterAdminRepository.updateSetupState(req.body || {}, actor, actorRole);
      res.json({ success: true, setupState: next });
    }
  );

  app.post(
    '/api/master-admin/setup/test/:testKey',
    requireAIPermission(['manageSystemSettings']),
    async (req, res) => {
      try {
        const { actor } = actorInfo(req);
        const testKey = String(req.params.testKey || '').slice(0, 80);
        const result = await SetupScannerService.runDiagnosticTest(testKey, actor);
        res.json({ success: true, result });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Diagnostic test failed.' });
      }
    }
  );

  app.post(
    '/api/master-admin/setup/test-all',
    requireAIPermission(['manageSystemSettings']),
    async (req, res) => {
      try {
        const { actor } = actorInfo(req);
        const keys = [
          'backend_api',
          'firebase_config',
          'firebase_auth',
          'firestore_config',
          'storage_rules',
          'cloud_functions',
          'gemini_ai',
          'scientific_apis',
          'payments',
          'domain_https',
          'privacy_legal',
          'security_audit',
        ];
        const results = await Promise.all(keys.map((k) => SetupScannerService.runDiagnosticTest(k, actor)));
        const report = await SetupScannerService.runFullScan();
        res.json({ success: true, results, report });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'System diagnostics failed.' });
      }
    }
  );

  app.post(
    '/api/master-admin/setup/complete',
    requireAIPermission(['manageSystemSettings']),
    async (req, res) => {
      try {
        const { actor, actorRole } = actorInfo(req);
        const report = await SetupScannerService.runFullScan();
        const force = Boolean(req.body?.allowWithWarnings);
        if (!report.readinessChecks.canCompleteInitialSetup && !force) {
          return res.status(400).json({
            success: false,
            error: 'Required setup blockers remain unresolved.',
            blockers: report.readinessChecks.blockers,
          });
        }
        const setupState = MasterAdminRepository.completeInitialSetup(actor, actorRole);
        res.json({ success: true, setupState, report });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Failed to complete initial setup.' });
      }
    }
  );

  app.post(
    '/api/master-admin/setup/reopen',
    requireAIPermission(['manageSystemSettings']),
    (req, res) => {
      const { actor, actorRole } = actorInfo(req);
      const setupState = MasterAdminRepository.reopenInitialSetup(actor, actorRole);
      res.json({ success: true, setupState });
    }
  );
}
