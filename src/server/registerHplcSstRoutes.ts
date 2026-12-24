import express from 'express';
import {
  HplcSSTRepository,
  SSTConflictError,
  SSTForbiddenError,
  SSTNotFoundError,
} from './hplcSstRepository';
import { HplcSSTAIService } from './hplcSstAIService';
import { IntegrationConfigService } from './integrationConfigService';
import type { AdminPermissionKey } from '../types/firebasePhase1';
import type { UserActor } from './registerResearchDrugLabRoutes';
import type { SSTAITaskType, SSTReviewStatus } from '../types/hplcSst';

const VALID_AI_TASKS: SSTAITaskType[] = [
  'rsd_calculation',
  'explain_failure',
  'compare_analyses',
  'missing_parameters',
  'draft_report',
  'simple_explanation',
  'troubleshooting',
  'viva_questions',
];

const VALID_REVIEW_DECISIONS: SSTReviewStatus[] = [
  'Reviewed - Accepted',
  'Reviewed - Returned',
  'Rejected',
];

function sendError(res: express.Response, err: any, fallback: string) {
  if (
    err instanceof SSTForbiddenError ||
    err instanceof SSTNotFoundError ||
    err instanceof SSTConflictError
  ) {
    return res.status(err.status).json({ success: false, error: err.message });
  }
  return res.status(400).json({ success: false, error: err?.message || fallback });
}

export function registerHplcSstRoutes(
  app: express.Express,
  resolveUserActor: (req: express.Request) => Promise<UserActor>,
  _requireAIPermission: (perms: AdminPermissionKey[]) => express.RequestHandler
): void {
  const jsonParser = express.json({ limit: '6mb' });

  const resolveSSTActor = async (req: express.Request) => {
    const base = await resolveUserActor(req);
    let canManageMethods = base.isAdmin;
    let canApproveCriteria = base.isAdmin;
    let canReviewAnalyses = base.isAdmin;
    let canManageSettings = base.isAdmin;
    let canViewAuditLogs = base.isAdmin;
    let isPro = base.isAdmin;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      const verified = await IntegrationConfigService.verifyFirebaseIdToken(token);
      if (verified) {
        const p = verified.permissions || {};
        canManageMethods = verified.superAdmin || Boolean(p.manageSSTMethods);
        canApproveCriteria = verified.superAdmin || Boolean(p.approveSSTCriteria);
        canReviewAnalyses = verified.superAdmin || Boolean(p.reviewSSTAnalyses);
        canManageSettings = verified.superAdmin || Boolean(p.manageSSTSettings) || Boolean(p.manageSystemSettings);
        canViewAuditLogs = verified.superAdmin || canReviewAnalyses || canManageSettings || Boolean(p.viewAuditLogs);
        isPro = verified.superAdmin || verified.admin || isPro;
      }
    }

    const isAuthenticated = Boolean(
      base.uid &&
        base.uid !== 'anonymous' &&
        base.uid !== 'guest' &&
        !base.uid.startsWith('guest_')
    );
    return {
      ...base,
      isAuthenticated,
      canManageMethods,
      canApproveCriteria,
      canReviewAnalyses,
      canManageSettings,
      canViewAuditLogs,
      isPro,
    };
  };

  // --- Bootstrap ---
  app.get('/api/sst/bootstrap', async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      const payload = HplcSSTRepository.getBootstrap({
        userId: actor.isAuthenticated ? actor.uid : undefined,
        isAuthenticated: actor.isAuthenticated,
        canViewAllAnalyses: actor.canReviewAnalyses || actor.canManageSettings,
        canViewAuditLogs: actor.canViewAuditLogs,
      });
      res.json({
        success: true,
        ...payload,
        permissions: {
          canManageMethods: actor.canManageMethods,
          canApproveCriteria: actor.canApproveCriteria,
          canReviewAnalyses: actor.canReviewAnalyses,
          canManageSettings: actor.canManageSettings,
          canViewAuditLogs: actor.canViewAuditLogs,
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load HPLC SST workspace.' });
    }
  });

  // --- Methods & Criteria ---
  app.get('/api/sst/methods', (_req, res) => {
    res.json({ success: true, methods: HplcSSTRepository.listMethods() });
  });

  app.post('/api/sst/methods', jsonParser, async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required to create methods.' });
      const method = HplcSSTRepository.createMethod(req.body || {}, actor.uid, actor.email || actor.uid);
      res.status(201).json({ success: true, method });
    } catch (err: any) {
      sendError(res, err, 'Failed to create method.');
    }
  });

  app.patch('/api/sst/methods/:id', jsonParser, async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const method = HplcSSTRepository.updateMethod(
        String(req.params.id),
        req.body || {},
        actor.uid,
        actor.email || actor.uid,
        actor.canApproveCriteria || actor.canManageMethods
      );
      res.json({ success: true, method });
    } catch (err: any) {
      sendError(res, err, 'Failed to update method.');
    }
  });

  app.post('/api/sst/methods/:id/approve', async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      if (!actor.canApproveCriteria) {
        return res.status(403).json({ success: false, error: 'Approval permission (approveSSTCriteria) required.' });
      }
      const method = HplcSSTRepository.approveMethod(String(req.params.id), actor.uid, actor.email || actor.uid);
      res.json({ success: true, method });
    } catch (err: any) {
      sendError(res, err, 'Failed to approve method.');
    }
  });

  app.post('/api/sst/methods/:id/criteria', jsonParser, async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const criterion = HplcSSTRepository.addCriterionToMethod(
        String(req.params.id),
        req.body || {},
        actor.uid,
        actor.email || actor.uid
      );
      res.status(201).json({ success: true, criterion });
    } catch (err: any) {
      sendError(res, err, 'Failed to add acceptance criterion.');
    }
  });

  app.post('/api/sst/criteria/:id/approve', async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      if (!actor.canApproveCriteria) {
        return res.status(403).json({ success: false, error: 'Approval permission (approveSSTCriteria) required.' });
      }
      const criterion = HplcSSTRepository.approveCriterion(String(req.params.id), actor.uid, actor.email || actor.uid);
      res.json({ success: true, criterion });
    } catch (err: any) {
      sendError(res, err, 'Failed to approve criterion.');
    }
  });

  // --- Reusable Instrument Configs ---
  app.post('/api/sst/instruments', jsonParser, async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const instrument = HplcSSTRepository.saveInstrument(req.body || {}, actor.uid, actor.email || actor.uid);
      res.status(201).json({ success: true, instrument });
    } catch (err: any) {
      sendError(res, err, 'Failed to save instrument config.');
    }
  });

  // --- Analyses ---
  app.get('/api/sst/analyses', async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required to access SST analyses.' });
      const analyses = HplcSSTRepository.listAnalyses(
        actor.uid,
        actor.canReviewAnalyses || actor.canManageSettings
      );
      res.json({ success: true, analyses });
    } catch (err: any) {
      sendError(res, err, 'Failed to load analyses.');
    }
  });

  app.post('/api/sst/analyses', jsonParser, async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required to create SST analyses.' });
      const analysis = HplcSSTRepository.createAnalysis(actor.uid, actor.email || actor.uid, req.body || {});
      res.status(201).json({ success: true, analysis });
    } catch (err: any) {
      sendError(res, err, 'Failed to create SST analysis.');
    }
  });

  app.put('/api/sst/analyses/:id', jsonParser, async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const analysis = HplcSSTRepository.updateAnalysis(
        String(req.params.id),
        req.body || {},
        actor.uid,
        actor.email || actor.uid,
        actor.canManageSettings
      );
      res.json({ success: true, analysis });
    } catch (err: any) {
      sendError(res, err, 'Failed to update SST analysis.');
    }
  });

  app.post('/api/sst/analyses/:id/evaluate', async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const analysis = HplcSSTRepository.evaluateAnalysis(
        String(req.params.id),
        actor.uid,
        actor.email || actor.uid,
        actor.canReviewAnalyses || actor.canManageSettings
      );
      res.json({ success: true, analysis });
    } catch (err: any) {
      sendError(res, err, 'Failed to evaluate SST analysis.');
    }
  });

  app.post('/api/sst/analyses/:id/submit-review', async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const analysis = HplcSSTRepository.submitForReview(
        String(req.params.id),
        actor.uid,
        actor.email || actor.uid,
        actor.canManageSettings
      );
      res.json({ success: true, analysis });
    } catch (err: any) {
      sendError(res, err, 'Failed to submit analysis for review.');
    }
  });

  app.post('/api/sst/analyses/:id/review', jsonParser, async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      if (!actor.canReviewAnalyses) {
        return res.status(403).json({ success: false, error: 'Reviewer permission (reviewSSTAnalyses) required.' });
      }
      const decision = String(req.body?.decision || '') as SSTReviewStatus;
      if (!VALID_REVIEW_DECISIONS.includes(decision)) {
        return res.status(400).json({ success: false, error: 'Invalid review decision.' });
      }
      const analysis = HplcSSTRepository.recordReviewDecision(
        String(req.params.id),
        decision,
        String(req.body?.comments || ''),
        actor.uid,
        actor.email || actor.uid
      );
      res.json({ success: true, analysis });
    } catch (err: any) {
      sendError(res, err, 'Failed to record review decision.');
    }
  });

  app.delete('/api/sst/analyses/:id', async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const deleted = HplcSSTRepository.deleteAnalysis(
        String(req.params.id),
        actor.uid,
        actor.email || actor.uid,
        actor.canManageSettings
      );
      res.json({ success: true, deleted });
    } catch (err: any) {
      sendError(res, err, 'Failed to delete analysis.');
    }
  });

  // --- AI HPLC SST Assistant ---
  app.post('/api/sst/ai/assist', jsonParser, async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      const settings = HplcSSTRepository.getSettings();
      if (!settings.aiEnabled) {
        return res.status(403).json({ success: false, error: 'AI HPLC SST Assistant is currently disabled by administrator.' });
      }
      const taskType = (VALID_AI_TASKS.includes(req.body?.taskType)
        ? req.body.taskType
        : 'simple_explanation') as SSTAITaskType;
      const quotaKey = actor.isAuthenticated ? actor.uid : `guest:${req.ip || 'anon'}`;
      const usage = HplcSSTRepository.checkAndIncrementAIUsage(quotaKey, actor.isPro);
      if (!usage.allowed) {
        return res.status(429).json({
          success: false,
          error: `Daily AI SST quota reached (${usage.used}/${usage.limit}).`,
        });
      }
      const response = await HplcSSTAIService.assist({
        taskType,
        prompt: String(req.body?.prompt || ''),
        context: req.body?.context ? String(req.body.context) : undefined,
        systemPromptOverride: settings.aiSystemPromptOverride,
      });
      res.json({ success: true, ...response, quota: usage });
    } catch (err: any) {
      sendError(res, err, 'AI SST Assistant failed.');
    }
  });

  // --- Audit Logs & Admin Settings ---
  app.get('/api/sst/audit-logs', async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      if (!actor.canViewAuditLogs) {
        return res.status(403).json({ success: false, error: 'Audit log permission required.' });
      }
      res.json({ success: true, logs: HplcSSTRepository.listAuditLogs(250) });
    } catch (err: any) {
      sendError(res, err, 'Failed to fetch audit logs.');
    }
  });

  app.patch('/api/sst/admin/settings', jsonParser, async (req, res) => {
    try {
      const actor = await resolveSSTActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      if (!actor.canManageSettings) {
        return res.status(403).json({ success: false, error: 'Admin permission (manageSSTSettings) required.' });
      }
      const settings = HplcSSTRepository.updateSettings(req.body || {}, actor.uid, actor.email || actor.uid);
      res.json({ success: true, settings });
    } catch (err: any) {
      sendError(res, err, 'Failed to update SST settings.');
    }
  });
}
