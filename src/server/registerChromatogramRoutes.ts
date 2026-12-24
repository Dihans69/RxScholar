import express from 'express';
import {
  ChromatogramForbiddenError,
  ChromatogramNotFoundError,
  ChromatogramRepository,
  ChromatogramValidationError,
} from './chromatogramRepository';
import { ChromatogramAIService } from './chromatogramAIService';
import { IntegrationConfigService } from './integrationConfigService';
import type { AdminPermissionKey } from '../types/firebasePhase1';
import type { UserActor } from './registerResearchDrugLabRoutes';
import type { ChromatogramAITaskType, ChromatogramReviewStatus } from '../types/chromatogram';

const VALID_AI_TASKS: ChromatogramAITaskType[] = [
  'explain_pattern',
  'explain_parameters',
  'integration_issues',
  'baseline_issues',
  'troubleshooting',
  'compare_std_sample',
  'peak_overlap',
  'summary',
  'sst_explanation',
];

const VALID_REVIEW_STATUSES: ChromatogramReviewStatus[] = [
  'Pending Review',
  'Reviewed - Accepted',
  'Reviewed - Returned',
  'Rejected',
];

function sendError(res: express.Response, err: any, fallback: string) {
  if (
    err instanceof ChromatogramForbiddenError ||
    err instanceof ChromatogramNotFoundError ||
    err instanceof ChromatogramValidationError
  ) {
    return res.status(err.status).json({ success: false, error: err.message });
  }
  return res.status(err?.status || 400).json({ success: false, error: err?.message || fallback });
}

export function registerChromatogramRoutes(
  app: express.Express,
  resolveUserActor: (req: express.Request) => Promise<UserActor>,
  _requireAIPermission: (perms: AdminPermissionKey[]) => express.RequestHandler
): void {
  const jsonParser = express.json({ limit: '16mb' });

  const resolveActor = async (req: express.Request) => {
    const base = await resolveUserActor(req);
    let canManageContent = base.isAdmin;
    let canReview = base.isAdmin;
    let canTransferSST = base.isAdmin;
    let canManageSettings = base.isAdmin;
    let canViewAuditLogs = base.isAdmin;
    let isPro = base.isAdmin;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      const verified = await IntegrationConfigService.verifyFirebaseIdToken(token);
      if (verified) {
        const p = verified.permissions || {};
        canManageContent = verified.superAdmin || Boolean(p.manageChromatogramContent);
        canReview = verified.superAdmin || Boolean(p.reviewChromatogramAnalyses);
        canTransferSST = verified.superAdmin || Boolean(p.transferChromatogramToSST);
        canManageSettings =
          verified.superAdmin ||
          Boolean(p.manageChromatogramSettings) ||
          Boolean(p.manageSystemSettings);
        canViewAuditLogs =
          verified.superAdmin || canReview || canManageSettings || Boolean(p.viewAuditLogs);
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
      canManageContent,
      canReview,
      canTransferSST,
      canManageSettings,
      canViewAuditLogs,
      isPro,
    };
  };

  // --- Bootstrap ---
  app.get('/api/chromatogram/bootstrap', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      const payload = ChromatogramRepository.getBootstrap({
        userId: actor.isAuthenticated ? actor.uid : undefined,
        isAuthenticated: actor.isAuthenticated,
        canViewAll: actor.canReview || actor.canManageSettings,
        canViewAuditLogs: actor.canViewAuditLogs,
      });
      res.json({
        success: true,
        ...payload,
        permissions: {
          canManageContent: actor.canManageContent,
          canReview: actor.canReview,
          canTransferSST: actor.canTransferSST,
          canManageSettings: actor.canManageSettings,
          canViewAuditLogs: actor.canViewAuditLogs,
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load Chromatogram Analyzer.' });
    }
  });

  // --- List Analyses (Protected) ---
  app.get('/api/chromatogram/analyses', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) {
        return res.status(401).json({ success: false, error: 'Sign in to view saved chromatogram analyses.' });
      }
      const payload = ChromatogramRepository.getBootstrap({
        userId: actor.uid,
        isAuthenticated: true,
        canViewAll: actor.canReview || actor.canManageSettings,
        canViewAuditLogs: actor.canViewAuditLogs,
      });
      res.json({ success: true, analyses: payload.analyses, stats: payload.stats });
    } catch (err: any) {
      sendError(res, err, 'Failed to list chromatogram analyses.');
    }
  });

  // --- Hydrate Single Analysis with Full Raw & Processed Signal ---
  app.get('/api/chromatogram/analyses/:id', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const analysis = ChromatogramRepository.getAnalysisById(
        req.params.id,
        actor.uid,
        actor.canReview || actor.canManageSettings
      );
      res.json({ success: true, analysis });
    } catch (err: any) {
      sendError(res, err, 'Failed to load chromatogram analysis.');
    }
  });

  // --- Create / Upload New Analysis ---
  app.post('/api/chromatogram/analyses', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) {
        return res.status(401).json({ success: false, error: 'Sign in to upload and save chromatograms.' });
      }
      const settings = ChromatogramRepository.getSettings();
      const body = req.body || {};
      const maxBytes = Math.max(1, settings.maxFileSizeMb) * 1024 * 1024;
      const rawText = typeof body.originalFileInfo?.rawTextContent === 'string'
        ? body.originalFileInfo.rawTextContent
        : '';
      if (Buffer.byteLength(rawText, 'utf8') > maxBytes) {
        return res.status(413).json({
          success: false,
          error: `Uploaded file exceeds maximum allowed size of ${settings.maxFileSizeMb} MB.`,
        });
      }

      const format = String(body.originalFileInfo?.format || 'csv').toLowerCase();
      if (format !== 'simulation' && !settings.supportedExtensions.map((e) => e.toLowerCase()).includes(format)) {
        return res.status(400).json({
          success: false,
          error: `File format ".${format}" is not enabled. Allowed: ${settings.supportedExtensions.join(', ')}.`,
        });
      }

      const analysis = ChromatogramRepository.createAnalysis({
        userId: actor.uid,
        actorEmail: actor.email || actor.uid,
        title: body.title,
        metadata: body.metadata,
        rawPoints: body.rawPoints,
        validationReport: body.validationReport,
        originalFileInfo: body.originalFileInfo,
        processingConfig: body.processingConfig,
        detectionConfig: body.detectionConfig,
        isSimulation: Boolean(body.isSimulation),
      });
      res.status(201).json({ success: true, analysis });
    } catch (err: any) {
      sendError(res, err, 'Failed to save chromatogram analysis.');
    }
  });

  // --- Reprocess Signal (Always from Immutable rawPoints) ---
  app.post('/api/chromatogram/analyses/:id/process', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const analysis = ChromatogramRepository.reprocessAnalysis({
        id: req.params.id,
        actorUid: actor.uid,
        actorEmail: actor.email || actor.uid,
        isAdminOverride: actor.canReview || actor.canManageSettings,
        processingConfig: req.body?.processingConfig,
        detectionConfig: req.body?.detectionConfig,
        note: req.body?.note,
        metadataPatch: req.body?.metadataPatch,
      });
      res.json({ success: true, analysis });
    } catch (err: any) {
      sendError(res, err, 'Failed to reprocess chromatogram.');
    }
  });

  // --- Manual Peak Edit / Boundary / Split / Merge / Review ---
  app.put('/api/chromatogram/analyses/:id/peaks', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      if (!req.body?.mutation?.type) {
        return res.status(400).json({ success: false, error: 'Peak mutation payload is required.' });
      }
      const analysis = ChromatogramRepository.mutatePeaks({
        id: req.params.id,
        actorUid: actor.uid,
        actorEmail: actor.email || actor.uid,
        isAdminOverride: actor.canReview || actor.canManageSettings,
        mutation: req.body.mutation,
      });
      res.json({ success: true, analysis });
    } catch (err: any) {
      sendError(res, err, 'Failed to update peak.');
    }
  });

  // --- Peak Identification Against Reference Standards ---
  app.post('/api/chromatogram/analyses/:id/identify', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const analysis = ChromatogramRepository.identifyPeaks({
        id: req.params.id,
        actorUid: actor.uid,
        actorEmail: actor.email || actor.uid,
        isAdminOverride: actor.canReview || actor.canManageSettings,
        standards: Array.isArray(req.body?.standards) ? req.body.standards : [],
        referencePeakRtMin: typeof req.body?.referencePeakRtMin === 'number' ? req.body.referencePeakRtMin : null,
      });
      res.json({ success: true, analysis });
    } catch (err: any) {
      sendError(res, err, 'Failed to identify peaks.');
    }
  });

  // --- Overall Analysis Review Decision ---
  app.post('/api/chromatogram/analyses/:id/review', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      const decision = req.body?.decision as ChromatogramReviewStatus;
      if (!VALID_REVIEW_STATUSES.includes(decision)) {
        return res.status(400).json({ success: false, error: 'Invalid review decision.' });
      }
      if (decision !== 'Pending Review' && !actor.canReview) {
        return res.status(403).json({
          success: false,
          error: 'Reviewer permission (reviewChromatogramAnalyses) is required to approve or reject analyses.',
        });
      }
      const analysis = ChromatogramRepository.reviewAnalysis({
        id: req.params.id,
        actorUid: actor.uid,
        actorEmail: actor.email || actor.uid,
        decision,
        notes: req.body?.notes,
      });
      res.json({ success: true, analysis });
    } catch (err: any) {
      sendError(res, err, 'Failed to record review decision.');
    }
  });

  // --- Direct Phase 2 HPLC SST Transfer ---
  app.post('/api/chromatogram/sst-transfer', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) {
        return res.status(401).json({ success: false, error: 'Authentication required to transfer peak data to SST.' });
      }
      const result = ChromatogramRepository.transferToSST({
        actorUid: actor.uid,
        actorEmail: actor.email || actor.uid,
        isAdminOverride: actor.canTransferSST || actor.canReview || actor.canManageSettings,
        selections: Array.isArray(req.body?.selections) ? req.body.selections : [],
        targetMode: req.body?.targetMode === 'append' ? 'append' : 'create',
        targetSstAnalysisId: req.body?.targetSstAnalysisId,
        newSstTitle: req.body?.newSstTitle,
        productName: req.body?.productName,
        analyteName: req.body?.analyteName,
        methodId: req.body?.methodId,
        notes: req.body?.notes,
      });
      res.status(201).json({ success: true, ...result });
    } catch (err: any) {
      sendError(res, err, 'Failed to transfer peak data to SST Analysis.');
    }
  });

  // --- AI Chromatogram Assistant ---
  app.post('/api/chromatogram/ai/assist', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) {
        return res.status(401).json({ success: false, error: 'Sign in to use the AI Chromatogram Assistant.' });
      }
      const settings = ChromatogramRepository.getSettings();
      if (!settings.aiEnabled) {
        return res.status(403).json({ success: false, error: 'AI Chromatogram Assistant is disabled by administrator.' });
      }
      const taskType = (VALID_AI_TASKS.includes(req.body?.taskType)
        ? req.body.taskType
        : 'explain_pattern') as ChromatogramAITaskType;
      const quota = ChromatogramRepository.checkAndIncrementAIUsage(actor.uid, actor.isPro);
      if (!quota.allowed) {
        return res.status(429).json({
          success: false,
          error: `Daily AI assistant limit reached (${quota.used}/${quota.limit}).`,
        });
      }
      const response = await ChromatogramAIService.assist({
        taskType,
        prompt: String(req.body?.prompt || ''),
        context: settings.allowRawAiDataTransmission ? String(req.body?.context || '') : undefined,
        systemPromptOverride: settings.aiSystemPromptOverride,
      });
      res.json({ success: true, response, quota });
    } catch (err: any) {
      sendError(res, err, 'AI assistant request failed.');
    }
  });

  // --- Audit Logs ---
  app.get('/api/chromatogram/audit-logs', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      if (!actor.canViewAuditLogs) {
        return res.status(403).json({ success: false, error: 'Audit log access denied.' });
      }
      const payload = ChromatogramRepository.getBootstrap({
        userId: actor.uid,
        isAuthenticated: true,
        canViewAll: true,
        canViewAuditLogs: true,
      });
      res.json({ success: true, auditLogs: payload.auditLogs });
    } catch (err: any) {
      sendError(res, err, 'Failed to fetch audit logs.');
    }
  });

  // --- Admin Settings ---
  app.patch('/api/chromatogram/admin/settings', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      if (!actor.canManageSettings) {
        return res.status(403).json({
          success: false,
          error: 'Administrator permission (manageChromatogramSettings) required.',
        });
      }
      const settings = ChromatogramRepository.updateSettings(
        req.body || {},
        actor.uid,
        actor.email || actor.uid
      );
      res.json({ success: true, settings });
    } catch (err: any) {
      sendError(res, err, 'Failed to update settings.');
    }
  });

  // --- Archive / Delete Analysis ---
  app.delete('/api/chromatogram/analyses/:id', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }
      ChromatogramRepository.deleteOrArchiveAnalysis({
        id: req.params.id,
        actorUid: actor.uid,
        actorEmail: actor.email || actor.uid,
        isAdminOverride: actor.canManageSettings,
        hardDelete: req.query.hard === 'true',
      });
      res.json({ success: true });
    } catch (err: any) {
      sendError(res, err, 'Failed to remove chromatogram analysis.');
    }
  });
}
