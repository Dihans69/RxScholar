import express from 'express';
import { PharmaSuiteRepository, SuiteError } from './pharmaSuiteRepository';
import { PharmaSuiteAIService } from './pharmaSuiteAIService';
import { IntegrationConfigService } from './integrationConfigService';
import type { AdminPermissionKey } from '../types/firebasePhase1';
import type { UserActor } from './registerResearchDrugLabRoutes';
import type { SuiteApprovalStatus } from '../types/pharmaSuite';

const VALID_APPROVALS: SuiteApprovalStatus[] = ['Draft', 'Pending Review', 'Approved', 'Returned', 'Archived'];

export function registerPharmaSuiteRoutes(
  app: express.Express,
  resolveUserActor: (req: express.Request) => Promise<UserActor>,
  _requireAIPermission: (perms: AdminPermissionKey[]) => express.RequestHandler
): void {
  const jsonParser = express.json({ limit: '16mb' });

  const resolveActor = async (req: express.Request) => {
    const base = await resolveUserActor(req);
    let managePharmaSuiteContent = base.isAdmin;
    let reviewPharmaSuiteRecords = base.isAdmin;
    let approvePharmaSuiteRecords = base.isAdmin;
    let managePharmaSuiteSettings = base.isAdmin;
    let viewAuditLogs = base.isAdmin;
    let isPro = base.isAdmin;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      const verified = await IntegrationConfigService.verifyFirebaseIdToken(token);
      if (verified) {
        const p = verified.permissions || {};
        managePharmaSuiteContent = verified.superAdmin || Boolean(p.managePharmaSuiteContent);
        reviewPharmaSuiteRecords = verified.superAdmin || Boolean(p.reviewPharmaSuiteRecords);
        approvePharmaSuiteRecords = verified.superAdmin || Boolean(p.approvePharmaSuiteRecords);
        managePharmaSuiteSettings =
          verified.superAdmin || Boolean(p.managePharmaSuiteSettings) || Boolean(p.manageSystemSettings);
        viewAuditLogs =
          verified.superAdmin ||
          reviewPharmaSuiteRecords ||
          managePharmaSuiteSettings ||
          Boolean(p.viewAuditLogs);
        isPro = verified.superAdmin || verified.admin || isPro;
      }
    }

    const isAuthenticated = Boolean(
      base.uid && base.uid !== 'anonymous' && base.uid !== 'guest' && !base.uid.startsWith('guest_')
    );

    return {
      ...base,
      isAuthenticated,
      managePharmaSuiteContent,
      reviewPharmaSuiteRecords,
      approvePharmaSuiteRecords,
      managePharmaSuiteSettings,
      viewAuditLogs,
      isPro,
    };
  };

  app.get('/api/pharma-suite/bootstrap', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      const payload = PharmaSuiteRepository.getBootstrap({
        userId: actor.isAuthenticated ? actor.uid : undefined,
        isAuthenticated: actor.isAuthenticated,
        canViewAll: actor.reviewPharmaSuiteRecords || actor.managePharmaSuiteSettings,
        canViewAuditLogs: actor.viewAuditLogs,
      });
      res.json({
        success: true,
        ...payload,
        permissions: {
          managePharmaSuiteContent: actor.managePharmaSuiteContent,
          reviewPharmaSuiteRecords: actor.reviewPharmaSuiteRecords,
          approvePharmaSuiteRecords: actor.approvePharmaSuiteRecords,
          managePharmaSuiteSettings: actor.managePharmaSuiteSettings,
          viewAuditLogs: actor.viewAuditLogs,
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load Pharma Lab Suite.' });
    }
  });

  app.post('/api/pharma-suite/ai/assist', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in to use the Unified AI Pharma Lab Assistant.' });
      const settings = PharmaSuiteRepository.getSettings();
      if (!settings.aiEnabled) return res.status(403).json({ success: false, error: 'AI Assistant is disabled by administrator.' });
      const quota = PharmaSuiteRepository.checkAndIncrementAIUsage(actor.uid, actor.isPro);
      if (!quota.allowed) return res.status(429).json({ success: false, error: `Daily AI limit reached (${quota.used}/${quota.limit}).` });
      const response = await PharmaSuiteAIService.assist({
        moduleId: String(req.body?.moduleId || 'phase15-research'),
        prompt: String(req.body?.prompt || ''),
        context: String(req.body?.context || ''),
        systemPromptOverride: settings.aiSystemPromptOverride,
      });
      res.json({ success: true, response, quota });
    } catch (err: any) {
      res.status(err instanceof SuiteError ? err.status : 400).json({ success: false, error: err?.message || 'AI request failed.' });
    }
  });

  app.get('/api/pharma-suite/audit-logs', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      if (!actor.viewAuditLogs) return res.status(403).json({ success: false, error: 'Audit log access denied.' });
      const payload = PharmaSuiteRepository.getBootstrap({ userId: actor.uid, isAuthenticated: true, canViewAll: true, canViewAuditLogs: true });
      res.json({ success: true, auditLogs: payload.auditLogs });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to fetch audit logs.' });
    }
  });

  app.patch('/api/pharma-suite/admin/settings', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      if (!actor.managePharmaSuiteSettings) return res.status(403).json({ success: false, error: 'Permission (managePharmaSuiteSettings) required.' });
      const settings = PharmaSuiteRepository.updateSettings(req.body || {}, actor.uid, actor.email || actor.uid);
      res.json({ success: true, settings });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to update settings.' });
    }
  });

  // Generic owner-scoped CRUD + RBAC approval for all 10 Phase 6–15 collections
  app.post('/api/pharma-suite/:collection', jsonParser, async (req, res) => {
    try {
      const col = req.params.collection;
      if (!PharmaSuiteRepository.isValidCollection(col)) {
        return res.status(404).json({ success: false, error: `Unknown collection: ${col}` });
      }
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const record = PharmaSuiteRepository.createRecord(col, req.body || {}, actor.uid, actor.email || actor.uid);
      res.status(201).json({ success: true, record });
    } catch (err: any) {
      res.status(err instanceof SuiteError ? err.status : 400).json({ success: false, error: err?.message || 'Create failed.' });
    }
  });

  app.put('/api/pharma-suite/:collection/:id', jsonParser, async (req, res) => {
    try {
      const col = req.params.collection;
      if (!PharmaSuiteRepository.isValidCollection(col)) {
        return res.status(404).json({ success: false, error: `Unknown collection: ${col}` });
      }
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const record = PharmaSuiteRepository.updateRecord(
        col,
        req.params.id,
        req.body || {},
        actor.uid,
        actor.email || actor.uid,
        actor.reviewPharmaSuiteRecords || actor.managePharmaSuiteSettings
      );
      res.json({ success: true, record });
    } catch (err: any) {
      res.status(err instanceof SuiteError ? err.status : 400).json({ success: false, error: err?.message || 'Update failed.' });
    }
  });

  app.post('/api/pharma-suite/:collection/:id/approve', jsonParser, async (req, res) => {
    try {
      const col = req.params.collection;
      if (!PharmaSuiteRepository.isValidCollection(col)) {
        return res.status(404).json({ success: false, error: `Unknown collection: ${col}` });
      }
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      if (!actor.approvePharmaSuiteRecords) {
        return res.status(403).json({ success: false, error: 'Permission (approvePharmaSuiteRecords) required.' });
      }
      const status: SuiteApprovalStatus = VALID_APPROVALS.includes(req.body?.status) ? req.body.status : 'Approved';
      const record = PharmaSuiteRepository.approveRecord(col, req.params.id, status, actor.uid, actor.email || actor.uid);
      res.json({ success: true, record });
    } catch (err: any) {
      res.status(err instanceof SuiteError ? err.status : 400).json({ success: false, error: err?.message || 'Approval failed.' });
    }
  });

  app.delete('/api/pharma-suite/:collection/:id', async (req, res) => {
    try {
      const col = req.params.collection;
      if (!PharmaSuiteRepository.isValidCollection(col)) {
        return res.status(404).json({ success: false, error: `Unknown collection: ${col}` });
      }
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      PharmaSuiteRepository.deleteRecord(
        col,
        req.params.id,
        actor.uid,
        actor.email || actor.uid,
        actor.reviewPharmaSuiteRecords || actor.managePharmaSuiteSettings
      );
      res.json({ success: true });
    } catch (err: any) {
      res.status(err instanceof SuiteError ? err.status : 400).json({ success: false, error: err?.message || 'Delete failed.' });
    }
  });
}
