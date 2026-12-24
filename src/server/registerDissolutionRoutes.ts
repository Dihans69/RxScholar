import express from 'express';
import {
  DissolutionForbiddenError,
  DissolutionNotFoundError,
  DissolutionRepository,
  DissolutionValidationError,
} from './dissolutionRepository';
import { DissolutionAIService } from './dissolutionAIService';
import { IntegrationConfigService } from './integrationConfigService';
import type { AdminPermissionKey } from '../types/firebasePhase1';
import type { UserActor } from './registerResearchDrugLabRoutes';
import type { DissolutionAITaskType, DissolutionReviewStatus } from '../types/dissolution';

const VALID_AI_TASKS: DissolutionAITaskType[] = [
  'explain_concepts',
  'apparatus_selection',
  'sampling_correction',
  'interpret_profile',
  'explain_f2',
  'explain_sink',
  'compare_profiles',
  'explain_kinetics',
  'troubleshooting',
  'summarize_report',
  'practice_problems',
];

const VALID_REVIEWS: DissolutionReviewStatus[] = [
  'Not Submitted',
  'Pending Review',
  'Reviewed - Accepted',
  'Reviewed - Returned',
  'Rejected',
];

function sendError(res: express.Response, err: any, fallback: string) {
  if (
    err instanceof DissolutionForbiddenError ||
    err instanceof DissolutionNotFoundError ||
    err instanceof DissolutionValidationError
  ) {
    return res.status(err.status).json({ success: false, error: err.message });
  }
  return res.status(err?.status || 400).json({ success: false, error: err?.message || fallback });
}

export function registerDissolutionRoutes(
  app: express.Express,
  resolveUserActor: (req: express.Request) => Promise<UserActor>,
  _requireAIPermission: (perms: AdminPermissionKey[]) => express.RequestHandler
): void {
  const jsonParser = express.json({ limit: '16mb' });

  const resolveActor = async (req: express.Request) => {
    const base = await resolveUserActor(req);
    let manageDissolutionMethods = base.isAdmin;
    let approveDissolutionCriteria = base.isAdmin;
    let reviewDissolutionAnalyses = base.isAdmin;
    let manageDissolutionSettings = base.isAdmin;
    let viewAuditLogs = base.isAdmin;
    let isPro = base.isAdmin;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      const verified = await IntegrationConfigService.verifyFirebaseIdToken(token);
      if (verified) {
        const p = verified.permissions || {};
        manageDissolutionMethods = verified.superAdmin || Boolean(p.manageDissolutionMethods);
        approveDissolutionCriteria = verified.superAdmin || Boolean(p.approveDissolutionCriteria);
        reviewDissolutionAnalyses = verified.superAdmin || Boolean(p.reviewDissolutionAnalyses);
        manageDissolutionSettings =
          verified.superAdmin || Boolean(p.manageDissolutionSettings) || Boolean(p.manageSystemSettings);
        viewAuditLogs =
          verified.superAdmin ||
          reviewDissolutionAnalyses ||
          manageDissolutionSettings ||
          Boolean(p.viewAuditLogs);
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
      manageDissolutionMethods,
      approveDissolutionCriteria,
      reviewDissolutionAnalyses,
      manageDissolutionSettings,
      viewAuditLogs,
      isPro,
    };
  };

  app.get('/api/dissolution/bootstrap', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      const payload = DissolutionRepository.getBootstrap({
        userId: actor.isAuthenticated ? actor.uid : undefined,
        isAuthenticated: actor.isAuthenticated,
        canViewAll: actor.reviewDissolutionAnalyses || actor.manageDissolutionSettings,
        canViewAuditLogs: actor.viewAuditLogs,
      });
      res.json({
        success: true,
        ...payload,
        permissions: {
          manageDissolutionMethods: actor.manageDissolutionMethods,
          approveDissolutionCriteria: actor.approveDissolutionCriteria,
          reviewDissolutionAnalyses: actor.reviewDissolutionAnalyses,
          manageDissolutionSettings: actor.manageDissolutionSettings,
          viewAuditLogs: actor.viewAuditLogs,
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load Dissolution Testing Center.' });
    }
  });

  // --- Methods ---
  app.post('/api/dissolution/methods', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const method = DissolutionRepository.saveMethod(req.body || {}, actor.uid, actor.email || actor.uid);
      res.status(201).json({ success: true, method });
    } catch (err: any) {
      sendError(res, err, 'Failed to create dissolution method.');
    }
  });

  app.post('/api/dissolution/methods/:id/approve', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      if (!actor.manageDissolutionMethods && !actor.approveDissolutionCriteria) {
        return res.status(403).json({ success: false, error: 'Method approval permission required.' });
      }
      const status = (['Approved', 'Archived', 'Draft'].includes(req.body?.status) ? req.body.status : 'Approved') as 'Approved' | 'Archived' | 'Draft';
      const method = DissolutionRepository.approveMethod(req.params.id, status, actor.uid, actor.email || actor.uid);
      res.json({ success: true, method });
    } catch (err: any) {
      sendError(res, err, 'Failed to approve dissolution method.');
    }
  });

  // --- Experiments ---
  app.get('/api/dissolution/experiments', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const payload = DissolutionRepository.getBootstrap({
        userId: actor.uid,
        isAuthenticated: true,
        canViewAll: actor.reviewDissolutionAnalyses || actor.manageDissolutionSettings,
        canViewAuditLogs: false,
      });
      res.json({ success: true, experiments: payload.experiments });
    } catch (err: any) {
      sendError(res, err, 'Failed to list dissolution experiments.');
    }
  });

  app.post('/api/dissolution/experiments', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const experiment = DissolutionRepository.createExperiment({
        userId: actor.uid,
        actorEmail: actor.email || actor.uid,
        input: req.body?.experiment || req.body || {},
        rawTextContent: req.body?.rawTextContent,
        originalFilename: req.body?.originalFilename,
      });
      res.status(201).json({ success: true, experiment });
    } catch (err: any) {
      sendError(res, err, 'Failed to create dissolution experiment.');
    }
  });

  app.put('/api/dissolution/experiments/:id', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const experiment = DissolutionRepository.updateExperiment({
        id: req.params.id,
        actorUid: actor.uid,
        actorEmail: actor.email || actor.uid,
        isAdmin: actor.reviewDissolutionAnalyses || actor.manageDissolutionSettings,
        patch: req.body?.patch || req.body || {},
        rawTextContent: req.body?.rawTextContent,
        originalFilename: req.body?.originalFilename,
      });
      res.json({ success: true, experiment });
    } catch (err: any) {
      sendError(res, err, 'Failed to update dissolution experiment.');
    }
  });

  app.delete('/api/dissolution/experiments/:id', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      DissolutionRepository.deleteExperiment(
        req.params.id,
        actor.uid,
        actor.email || actor.uid,
        actor.reviewDissolutionAnalyses || actor.manageDissolutionSettings
      );
      res.json({ success: true });
    } catch (err: any) {
      sendError(res, err, 'Failed to archive experiment.');
    }
  });

  // --- Criteria & Evaluation ---
  app.post('/api/dissolution/criteria', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const criterion = DissolutionRepository.createCriterion(req.body || {}, actor.uid, actor.email || actor.uid);
      res.status(201).json({ success: true, criterion });
    } catch (err: any) {
      sendError(res, err, 'Failed to create acceptance criterion.');
    }
  });

  app.post('/api/dissolution/criteria/:id/approve', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      if (!actor.approveDissolutionCriteria) {
        return res.status(403).json({ success: false, error: 'Permission (approveDissolutionCriteria) required.' });
      }
      const criterion = DissolutionRepository.approveCriterion(req.params.id, actor.uid, actor.email || actor.uid);
      res.json({ success: true, criterion });
    } catch (err: any) {
      sendError(res, err, 'Failed to approve acceptance criterion.');
    }
  });

  app.post('/api/dissolution/evaluations', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const evaluation = DissolutionRepository.evaluateExperiment({
        experimentId: req.body?.experimentId,
        criterionId: req.body?.criterionId,
        actorUid: actor.uid,
        actorEmail: actor.email || actor.uid,
        isAdmin: actor.reviewDissolutionAnalyses || actor.manageDissolutionSettings,
      });
      res.status(201).json({ success: true, evaluation });
    } catch (err: any) {
      sendError(res, err, 'Failed to evaluate dissolution experiment.');
    }
  });

  app.post('/api/dissolution/evaluations/:id/review', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      if (!actor.reviewDissolutionAnalyses) {
        return res.status(403).json({ success: false, error: 'Permission (reviewDissolutionAnalyses) required.' });
      }
      const decision = req.body?.decision as DissolutionReviewStatus;
      if (!VALID_REVIEWS.includes(decision)) return res.status(400).json({ success: false, error: 'Invalid review decision.' });
      const evaluation = DissolutionRepository.reviewEvaluation(req.params.id, decision, String(req.body?.notes || ''), actor.uid, actor.email || actor.uid);
      res.json({ success: true, evaluation });
    } catch (err: any) {
      sendError(res, err, 'Failed to review dissolution evaluation.');
    }
  });

  // --- f2 Comparison ---
  app.post('/api/dissolution/f2-compare', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const result = DissolutionRepository.computeF2FromExperiments({
        refExpId: req.body?.refExpId,
        testExpId: req.body?.testExpId,
        actorUid: actor.uid,
        isAdmin: actor.reviewDissolutionAnalyses || actor.manageDissolutionSettings,
      });
      res.json({ success: true, result });
    } catch (err: any) {
      sendError(res, err, 'Failed to calculate f2 similarity.');
    }
  });

  // --- Kinetics ---
  app.post('/api/dissolution/kinetics', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const record = DissolutionRepository.saveKineticAnalysis({
        experimentId: req.body?.experimentId,
        geometry: req.body?.geometry || 'slab-thin-film',
        kpMaxFraction: Number(req.body?.kpMaxFraction) || 0.6,
        actorUid: actor.uid,
        actorEmail: actor.email || actor.uid,
        isAdmin: actor.reviewDissolutionAnalyses || actor.manageDissolutionSettings,
      });
      res.status(201).json({ success: true, record });
    } catch (err: any) {
      sendError(res, err, 'Failed to compute drug release kinetics.');
    }
  });

  // --- IVRT / IVPT ---
  app.post('/api/dissolution/ivrt-ivpt', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const study = DissolutionRepository.saveIvrtIvptStudy({
        ...req.body,
        userId: actor.uid,
        actorEmail: actor.email || actor.uid,
        studyType: req.body?.studyType === 'IVPT' ? 'IVPT' : 'IVRT',
      });
      res.status(201).json({ success: true, study });
    } catch (err: any) {
      sendError(res, err, 'Failed to save IVRT/IVPT study.');
    }
  });

  // --- AI Assistant ---
  app.post('/api/dissolution/ai/assist', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in to use the AI Dissolution Assistant.' });
      const settings = DissolutionRepository.getSettings();
      if (!settings.aiEnabled) return res.status(403).json({ success: false, error: 'AI Dissolution Assistant is disabled by administrator.' });
      const taskType = (VALID_AI_TASKS.includes(req.body?.taskType) ? req.body.taskType : 'explain_concepts') as DissolutionAITaskType;
      const quota = DissolutionRepository.checkAndIncrementAIUsage(actor.uid, actor.isPro);
      if (!quota.allowed) return res.status(429).json({ success: false, error: `Daily AI limit reached (${quota.used}/${quota.limit}).` });
      const response = await DissolutionAIService.assist({
        taskType,
        prompt: String(req.body?.prompt || ''),
        context: String(req.body?.context || ''),
        systemPromptOverride: settings.aiSystemPromptOverride,
      });
      res.json({ success: true, response, quota });
    } catch (err: any) {
      sendError(res, err, 'Dissolution AI assistant failed.');
    }
  });

  // --- Audit Logs & Admin Settings ---
  app.get('/api/dissolution/audit-logs', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      if (!actor.viewAuditLogs) return res.status(403).json({ success: false, error: 'Audit log access denied.' });
      const payload = DissolutionRepository.getBootstrap({ userId: actor.uid, isAuthenticated: true, canViewAll: true, canViewAuditLogs: true });
      res.json({ success: true, auditLogs: payload.auditLogs });
    } catch (err: any) {
      sendError(res, err, 'Failed to fetch dissolution audit logs.');
    }
  });

  app.patch('/api/dissolution/admin/settings', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      if (!actor.manageDissolutionSettings) return res.status(403).json({ success: false, error: 'Administrator permission (manageDissolutionSettings) required.' });
      const settings = DissolutionRepository.updateSettings(req.body || {}, actor.uid, actor.email || actor.uid);
      res.json({ success: true, settings });
    } catch (err: any) {
      sendError(res, err, 'Failed to update dissolution settings.');
    }
  });
}
