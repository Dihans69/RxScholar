import express from 'express';
import {
  GcHptlcRepository,
  Phase4ForbiddenError,
  Phase4NotFoundError,
  Phase4ValidationError,
} from './gcHptlcRepository';
import { GcHptlcAIService } from './gcHptlcAIService';
import { IntegrationConfigService } from './integrationConfigService';
import type { AdminPermissionKey } from '../types/firebasePhase1';
import type { UserActor } from './registerResearchDrugLabRoutes';
import type { Phase4AITaskType, ReviewStatus } from '../types/gcHptlc';

const VALID_AI_TASKS: Phase4AITaskType[] = [
  'gc_method_interpretation',
  'gc_carrier_column',
  'gc_peak_shape',
  'gc_troubleshooting',
  'gc_sst_explanation',
  'gc_calibration',
  'hptlc_plate_education',
  'hptlc_rf_explanation',
  'hptlc_mobile_phase',
  'hptlc_densitogram',
  'hptlc_troubleshooting',
  'hptlc_quantitation',
];

const VALID_REVIEWS: ReviewStatus[] = [
  'Not Submitted',
  'Pending Review',
  'Reviewed - Accepted',
  'Reviewed - Returned',
  'Rejected',
];

function sendError(res: express.Response, err: any, fallback: string) {
  if (
    err instanceof Phase4ForbiddenError ||
    err instanceof Phase4NotFoundError ||
    err instanceof Phase4ValidationError
  ) {
    return res.status(err.status).json({ success: false, error: err.message });
  }
  return res.status(err?.status || 400).json({ success: false, error: err?.message || fallback });
}

export function registerGcHptlcRoutes(
  app: express.Express,
  resolveUserActor: (req: express.Request) => Promise<UserActor>,
  _requireAIPermission: (perms: AdminPermissionKey[]) => express.RequestHandler
): void {
  const jsonParser = express.json({ limit: '20mb' });

  const resolveActor = async (req: express.Request) => {
    const base = await resolveUserActor(req);
    let manageGCMethods = base.isAdmin;
    let approveGCCriteria = base.isAdmin;
    let reviewGCAnalyses = base.isAdmin;
    let manageHPTLCMethods = base.isAdmin;
    let approveHPTLCCriteria = base.isAdmin;
    let reviewHPTLCAnalyses = base.isAdmin;
    let managePhase4Settings = base.isAdmin;
    let viewAuditLogs = base.isAdmin;
    let isPro = base.isAdmin;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      const verified = await IntegrationConfigService.verifyFirebaseIdToken(token);
      if (verified) {
        const p = verified.permissions || {};
        manageGCMethods = verified.superAdmin || Boolean(p.manageGCMethods);
        approveGCCriteria = verified.superAdmin || Boolean(p.approveGCCriteria);
        reviewGCAnalyses = verified.superAdmin || Boolean(p.reviewGCAnalyses);
        manageHPTLCMethods = verified.superAdmin || Boolean(p.manageHPTLCMethods);
        approveHPTLCCriteria = verified.superAdmin || Boolean(p.approveHPTLCCriteria);
        reviewHPTLCAnalyses = verified.superAdmin || Boolean(p.reviewHPTLCAnalyses);
        managePhase4Settings =
          verified.superAdmin || Boolean(p.managePhase4Settings) || Boolean(p.manageSystemSettings);
        viewAuditLogs =
          verified.superAdmin ||
          reviewGCAnalyses ||
          reviewHPTLCAnalyses ||
          managePhase4Settings ||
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
      manageGCMethods,
      approveGCCriteria,
      reviewGCAnalyses,
      manageHPTLCMethods,
      approveHPTLCCriteria,
      reviewHPTLCAnalyses,
      managePhase4Settings,
      viewAuditLogs,
      isPro,
    };
  };

  // --- Bootstrap ---
  app.get('/api/phase4/bootstrap', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      const payload = GcHptlcRepository.getBootstrap({
        userId: actor.isAuthenticated ? actor.uid : undefined,
        isAuthenticated: actor.isAuthenticated,
        canViewAll: actor.reviewGCAnalyses || actor.reviewHPTLCAnalyses || actor.managePhase4Settings,
        canViewAuditLogs: actor.viewAuditLogs,
      });
      res.json({
        success: true,
        ...payload,
        permissions: {
          manageGCMethods: actor.manageGCMethods,
          approveGCCriteria: actor.approveGCCriteria,
          reviewGCAnalyses: actor.reviewGCAnalyses,
          manageHPTLCMethods: actor.manageHPTLCMethods,
          approveHPTLCCriteria: actor.approveHPTLCCriteria,
          reviewHPTLCAnalyses: actor.reviewHPTLCAnalyses,
          managePhase4Settings: actor.managePhase4Settings,
          viewAuditLogs: actor.viewAuditLogs,
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load Phase 4 GC & HPTLC Center.' });
    }
  });

  // --- GC Methods ---
  app.post('/api/phase4/gc/methods', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const method = GcHptlcRepository.saveGcMethod(req.body || {}, actor.uid, actor.email || actor.uid, false);
      res.status(201).json({ success: true, method });
    } catch (err: any) {
      sendError(res, err, 'Failed to create GC method.');
    }
  });

  app.put('/api/phase4/gc/methods', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const method = GcHptlcRepository.saveGcMethod(req.body || {}, actor.uid, actor.email || actor.uid, true);
      res.json({ success: true, method });
    } catch (err: any) {
      sendError(res, err, 'Failed to update GC method.');
    }
  });

  app.post('/api/phase4/gc/methods/:id/approve', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      if (!actor.manageGCMethods && !actor.approveGCCriteria) {
        return res.status(403).json({ success: false, error: 'GC method approval permission required.' });
      }
      const status = (['Approved', 'Archived', 'Draft'].includes(req.body?.status)
        ? req.body.status
        : 'Approved') as 'Approved' | 'Archived' | 'Draft';
      const method = GcHptlcRepository.approveGcMethod(req.params.id, status, actor.uid, actor.email || actor.uid);
      res.json({ success: true, method });
    } catch (err: any) {
      sendError(res, err, 'Failed to update GC method approval status.');
    }
  });

  // --- GC Sequences ---
  app.post('/api/phase4/gc/sequences', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const sequence = GcHptlcRepository.saveGcSequence({
        ...req.body,
        actorUid: actor.uid,
        actorEmail: actor.email || actor.uid,
        isAdminOverride: actor.reviewGCAnalyses || actor.managePhase4Settings,
      });
      res.status(201).json({ success: true, sequence });
    } catch (err: any) {
      sendError(res, err, 'Failed to save GC injection sequence.');
    }
  });

  app.put('/api/phase4/gc/sequences', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const sequence = GcHptlcRepository.saveGcSequence({
        ...req.body,
        actorUid: actor.uid,
        actorEmail: actor.email || actor.uid,
        isAdminOverride: actor.reviewGCAnalyses || actor.managePhase4Settings,
      });
      res.json({ success: true, sequence });
    } catch (err: any) {
      sendError(res, err, 'Failed to update GC injection sequence.');
    }
  });

  app.delete('/api/phase4/gc/sequences/:id', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      GcHptlcRepository.deleteGcSequence(
        req.params.id,
        actor.uid,
        actor.email || actor.uid,
        actor.reviewGCAnalyses || actor.managePhase4Settings
      );
      res.json({ success: true });
    } catch (err: any) {
      sendError(res, err, 'Failed to delete GC injection sequence.');
    }
  });

  // --- GC Chromatograms ---
  app.get('/api/phase4/gc/chromatograms', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const payload = GcHptlcRepository.getBootstrap({
        userId: actor.uid,
        isAuthenticated: true,
        canViewAll: actor.reviewGCAnalyses || actor.managePhase4Settings,
        canViewAuditLogs: false,
      });
      res.json({ success: true, gcChromatograms: payload.gcChromatograms });
    } catch (err: any) {
      sendError(res, err, 'Failed to list GC chromatograms.');
    }
  });

  app.get('/api/phase4/gc/chromatograms/:id', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const chromatogram = GcHptlcRepository.getGcChromatogram(
        req.params.id,
        actor.uid,
        actor.reviewGCAnalyses || actor.managePhase4Settings
      );
      res.json({ success: true, chromatogram });
    } catch (err: any) {
      sendError(res, err, 'Failed to load GC chromatogram.');
    }
  });

  app.post('/api/phase4/gc/chromatograms', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const settings = GcHptlcRepository.getSettings();
      const format = String(req.body?.format || 'csv').toLowerCase();
      if (format !== 'simulation' && !settings.supportedChromFormats.map((f) => f.toLowerCase()).includes(format)) {
        return res.status(400).json({
          success: false,
          error: `Unsupported GC format ".${format}". Allowed: ${settings.supportedChromFormats.join(', ')}.`,
        });
      }
      const chromatogram = GcHptlcRepository.createGcChromatogram({
        userId: actor.uid,
        actorEmail: actor.email || actor.uid,
        title: req.body?.title,
        methodDocId: req.body?.methodDocId,
        methodCode: req.body?.methodCode,
        gcMetadata: req.body?.gcMetadata,
        baseMetadata: req.body?.baseMetadata,
        rawPoints: req.body?.rawPoints,
        validationReport: req.body?.validationReport,
        originalFilename: req.body?.originalFilename || 'gc_data.csv',
        format: format as any,
        rawTextContent: req.body?.rawTextContent,
        processingConfig: req.body?.processingConfig,
        detectionConfig: req.body?.detectionConfig,
        isSimulation: Boolean(req.body?.isSimulation),
      });
      res.status(201).json({ success: true, chromatogram });
    } catch (err: any) {
      sendError(res, err, 'Failed to save GC chromatogram.');
    }
  });

  app.post('/api/phase4/gc/chromatograms/:id/process', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const chromatogram = GcHptlcRepository.reprocessGcChromatogram({
        id: req.params.id,
        actorUid: actor.uid,
        actorEmail: actor.email || actor.uid,
        isAdminOverride: actor.reviewGCAnalyses || actor.managePhase4Settings,
        processingConfig: req.body?.processingConfig,
        detectionConfig: req.body?.detectionConfig,
      });
      res.json({ success: true, chromatogram });
    } catch (err: any) {
      sendError(res, err, 'Failed to reprocess GC chromatogram.');
    }
  });

  app.delete('/api/phase4/gc/chromatograms/:id', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      GcHptlcRepository.deleteGcChromatogram(
        req.params.id,
        actor.uid,
        actor.email || actor.uid,
        actor.reviewGCAnalyses || actor.managePhase4Settings
      );
      res.json({ success: true });
    } catch (err: any) {
      sendError(res, err, 'Failed to archive GC chromatogram.');
    }
  });

  // --- GC Criteria & SST ---
  app.post('/api/phase4/gc/criteria', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const criterion = GcHptlcRepository.createGcCriterion(req.body || {}, actor.uid, actor.email || actor.uid);
      res.status(201).json({ success: true, criterion });
    } catch (err: any) {
      sendError(res, err, 'Failed to create GC SST criterion.');
    }
  });

  app.post('/api/phase4/gc/criteria/:id/approve', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      if (!actor.approveGCCriteria) {
        return res.status(403).json({ success: false, error: 'Permission (approveGCCriteria) required.' });
      }
      const criterion = GcHptlcRepository.approveGcCriterion(req.params.id, actor.uid, actor.email || actor.uid);
      res.json({ success: true, criterion });
    } catch (err: any) {
      sendError(res, err, 'Failed to approve GC SST criterion.');
    }
  });

  app.post('/api/phase4/gc/sst', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const analysis = GcHptlcRepository.runGcSst({
        userId: actor.uid,
        actorEmail: actor.email || actor.uid,
        isAdminOverride: actor.reviewGCAnalyses || actor.managePhase4Settings,
        title: req.body?.title,
        methodDocId: req.body?.methodDocId,
        chromatogramIds: Array.isArray(req.body?.chromatogramIds) ? req.body.chromatogramIds : [],
        analytePeakLabel: req.body?.analytePeakLabel,
        analysisType: req.body?.analysisType,
      });
      res.status(201).json({ success: true, analysis });
    } catch (err: any) {
      sendError(res, err, 'Failed to run GC SST evaluation.');
    }
  });

  app.post('/api/phase4/gc/sst/:id/review', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      if (!actor.reviewGCAnalyses) {
        return res.status(403).json({ success: false, error: 'Permission (reviewGCAnalyses) required.' });
      }
      const decision = req.body?.decision as ReviewStatus;
      if (!VALID_REVIEWS.includes(decision)) {
        return res.status(400).json({ success: false, error: 'Invalid review decision.' });
      }
      const analysis = GcHptlcRepository.reviewGcSst(
        req.params.id,
        decision,
        String(req.body?.notes || ''),
        actor.uid,
        actor.email || actor.uid
      );
      res.json({ success: true, analysis });
    } catch (err: any) {
      sendError(res, err, 'Failed to review GC SST analysis.');
    }
  });

  // --- GC Calibration ---
  app.post('/api/phase4/gc/calibrations', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const calibration = GcHptlcRepository.saveGcCalibration({
        ...req.body,
        userId: actor.uid,
        actorEmail: actor.email || actor.uid,
      });
      res.status(201).json({ success: true, calibration });
    } catch (err: any) {
      sendError(res, err, 'Failed to save GC calibration.');
    }
  });

  // --- HPTLC Methods ---
  app.post('/api/phase4/hptlc/methods', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const method = GcHptlcRepository.saveHptlcMethod(req.body || {}, actor.uid, actor.email || actor.uid, false);
      res.status(201).json({ success: true, method });
    } catch (err: any) {
      sendError(res, err, 'Failed to create HPTLC method.');
    }
  });

  app.put('/api/phase4/hptlc/methods', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const method = GcHptlcRepository.saveHptlcMethod(req.body || {}, actor.uid, actor.email || actor.uid, true);
      res.json({ success: true, method });
    } catch (err: any) {
      sendError(res, err, 'Failed to update HPTLC method.');
    }
  });

  app.post('/api/phase4/hptlc/methods/:id/approve', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      if (!actor.manageHPTLCMethods && !actor.approveHPTLCCriteria) {
        return res.status(403).json({ success: false, error: 'HPTLC method approval permission required.' });
      }
      const status = (['Approved', 'Archived', 'Draft'].includes(req.body?.status)
        ? req.body.status
        : 'Approved') as 'Approved' | 'Archived' | 'Draft';
      const method = GcHptlcRepository.approveHptlcMethod(req.params.id, status, actor.uid, actor.email || actor.uid);
      res.json({ success: true, method });
    } catch (err: any) {
      sendError(res, err, 'Failed to approve HPTLC method.');
    }
  });

  // --- HPTLC Plates ---
  app.get('/api/phase4/hptlc/plates', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const payload = GcHptlcRepository.getBootstrap({
        userId: actor.uid,
        isAuthenticated: true,
        canViewAll: actor.reviewHPTLCAnalyses || actor.managePhase4Settings,
        canViewAuditLogs: false,
      });
      res.json({ success: true, hptlcPlates: payload.hptlcPlates });
    } catch (err: any) {
      sendError(res, err, 'Failed to list HPTLC plates.');
    }
  });

  app.get('/api/phase4/hptlc/plates/:id', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const plate = GcHptlcRepository.getHptlcPlate(
        req.params.id,
        actor.uid,
        actor.reviewHPTLCAnalyses || actor.managePhase4Settings
      );
      res.json({ success: true, plate });
    } catch (err: any) {
      sendError(res, err, 'Failed to load HPTLC plate.');
    }
  });

  app.post('/api/phase4/hptlc/plates', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const settings = GcHptlcRepository.getSettings();
      const filename = String(req.body?.originalFilename || 'plate.png');
      const ext = (filename.split('.').pop() || '').toLowerCase();
      if (!settings.supportedImageFormats.map((f) => f.toLowerCase()).includes(ext)) {
        return res.status(400).json({
          success: false,
          error: `Unsupported plate image format ".${ext}". Allowed: ${settings.supportedImageFormats.join(', ')}.`,
        });
      }
      const plate = GcHptlcRepository.createHptlcPlate({
        userId: actor.uid,
        actorEmail: actor.email || actor.uid,
        title: req.body?.title,
        methodDocId: req.body?.methodDocId,
        methodCode: req.body?.methodCode,
        visualizationMode: req.body?.visualizationMode,
        originalFilename: filename,
        mimeType: req.body?.mimeType || 'image/png',
        imageDataUrl: req.body?.imageDataUrl,
        physicalDevelopmentDistanceCm: req.body?.physicalDevelopmentDistanceCm ?? 8.0,
        isSimulation: Boolean(req.body?.isSimulation),
      });
      res.status(201).json({ success: true, plate });
    } catch (err: any) {
      sendError(res, err, 'Failed to save HPTLC plate.');
    }
  });

  app.put('/api/phase4/hptlc/plates/:id', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const plate = GcHptlcRepository.updateHptlcPlate({
        id: req.params.id,
        actorUid: actor.uid,
        actorEmail: actor.email || actor.uid,
        isAdminOverride: actor.reviewHPTLCAnalyses || actor.managePhase4Settings,
        patch: req.body || {},
      });
      res.json({ success: true, plate });
    } catch (err: any) {
      sendError(res, err, 'Failed to update HPTLC plate annotations.');
    }
  });

  app.delete('/api/phase4/hptlc/plates/:id', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      GcHptlcRepository.deleteHptlcPlate(
        req.params.id,
        actor.uid,
        actor.email || actor.uid,
        actor.reviewHPTLCAnalyses || actor.managePhase4Settings
      );
      res.json({ success: true });
    } catch (err: any) {
      sendError(res, err, 'Failed to archive HPTLC plate.');
    }
  });

  // --- HPTLC Densitograms ---
  app.get('/api/phase4/hptlc/densitograms/:id', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const densitogram = GcHptlcRepository.getHptlcDensitogram(
        req.params.id,
        actor.uid,
        actor.reviewHPTLCAnalyses || actor.managePhase4Settings
      );
      res.json({ success: true, densitogram });
    } catch (err: any) {
      sendError(res, err, 'Failed to load HPTLC densitogram.');
    }
  });

  app.post('/api/phase4/hptlc/densitograms', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const densitogram = GcHptlcRepository.createHptlcDensitogram({
        userId: actor.uid,
        actorEmail: actor.email || actor.uid,
        title: req.body?.title,
        plateId: req.body?.plateId,
        trackLabel: req.body?.trackLabel,
        sampleId: req.body?.sampleId,
        standardId: req.body?.standardId,
        role: req.body?.role,
        wavelengthNm: req.body?.wavelengthNm ?? null,
        responseMode: req.body?.responseMode,
        xAxisType: req.body?.xAxisType,
        rawPoints: req.body?.rawPoints,
        validationReport: req.body?.validationReport,
        originalFilename: req.body?.originalFilename || 'densitogram.csv',
        format: req.body?.format || 'csv',
        rawTextContent: req.body?.rawTextContent,
        isSimulation: Boolean(req.body?.isSimulation),
      });
      res.status(201).json({ success: true, densitogram });
    } catch (err: any) {
      sendError(res, err, 'Failed to save HPTLC densitogram.');
    }
  });

  app.delete('/api/phase4/hptlc/densitograms/:id', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      GcHptlcRepository.deleteHptlcDensitogram(
        req.params.id,
        actor.uid,
        actor.email || actor.uid,
        actor.reviewHPTLCAnalyses || actor.managePhase4Settings
      );
      res.json({ success: true });
    } catch (err: any) {
      sendError(res, err, 'Failed to archive HPTLC densitogram.');
    }
  });

  // --- HPTLC Criteria & Suitability ---
  app.post('/api/phase4/hptlc/criteria', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const criterion = GcHptlcRepository.createHptlcCriterion(req.body || {}, actor.uid, actor.email || actor.uid);
      res.status(201).json({ success: true, criterion });
    } catch (err: any) {
      sendError(res, err, 'Failed to create HPTLC criterion.');
    }
  });

  app.post('/api/phase4/hptlc/criteria/:id/approve', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      if (!actor.approveHPTLCCriteria) {
        return res.status(403).json({ success: false, error: 'Permission (approveHPTLCCriteria) required.' });
      }
      const criterion = GcHptlcRepository.approveHptlcCriterion(req.params.id, actor.uid, actor.email || actor.uid);
      res.json({ success: true, criterion });
    } catch (err: any) {
      sendError(res, err, 'Failed to approve HPTLC criterion.');
    }
  });

  app.post('/api/phase4/hptlc/sst', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const analysis = GcHptlcRepository.runHptlcSst({
        userId: actor.uid,
        actorEmail: actor.email || actor.uid,
        isAdminOverride: actor.reviewHPTLCAnalyses || actor.managePhase4Settings,
        title: req.body?.title,
        methodDocId: req.body?.methodDocId,
        plateIds: Array.isArray(req.body?.plateIds) ? req.body.plateIds : [],
        densitogramIds: Array.isArray(req.body?.densitogramIds) ? req.body.densitogramIds : [],
        calibrationR2: req.body?.calibrationR2 ?? null,
        analysisType: req.body?.analysisType,
      });
      res.status(201).json({ success: true, analysis });
    } catch (err: any) {
      sendError(res, err, 'Failed to evaluate HPTLC suitability.');
    }
  });

  app.post('/api/phase4/hptlc/sst/:id/review', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      if (!actor.reviewHPTLCAnalyses) {
        return res.status(403).json({ success: false, error: 'Permission (reviewHPTLCAnalyses) required.' });
      }
      const decision = req.body?.decision as ReviewStatus;
      if (!VALID_REVIEWS.includes(decision)) {
        return res.status(400).json({ success: false, error: 'Invalid review decision.' });
      }
      const analysis = GcHptlcRepository.reviewHptlcSst(
        req.params.id,
        decision,
        String(req.body?.notes || ''),
        actor.uid,
        actor.email || actor.uid
      );
      res.json({ success: true, analysis });
    } catch (err: any) {
      sendError(res, err, 'Failed to review HPTLC suitability.');
    }
  });

  // --- HPTLC Calibration ---
  app.post('/api/phase4/hptlc/calibrations', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const calibration = GcHptlcRepository.saveHptlcCalibration({
        ...req.body,
        userId: actor.uid,
        actorEmail: actor.email || actor.uid,
      });
      res.status(201).json({ success: true, calibration });
    } catch (err: any) {
      sendError(res, err, 'Failed to save HPTLC calibration.');
    }
  });

  // --- AI GC & HPTLC Assistant ---
  app.post('/api/phase4/ai/assist', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) {
        return res.status(401).json({ success: false, error: 'Sign in to use the AI GC & HPTLC Assistant.' });
      }
      const settings = GcHptlcRepository.getSettings();
      if (!settings.aiEnabled) {
        return res.status(403).json({ success: false, error: 'Phase 4 AI Assistant is disabled by administrator.' });
      }
      const taskType = (VALID_AI_TASKS.includes(req.body?.taskType)
        ? req.body.taskType
        : 'gc_method_interpretation') as Phase4AITaskType;
      const quota = GcHptlcRepository.checkAndIncrementAIUsage(actor.uid, actor.isPro);
      if (!quota.allowed) {
        return res.status(429).json({
          success: false,
          error: `Daily AI assistant limit reached (${quota.used}/${quota.limit}).`,
        });
      }
      const response = await GcHptlcAIService.assist({
        taskType,
        prompt: String(req.body?.prompt || ''),
        context: String(req.body?.context || ''),
        systemPromptOverride: taskType.startsWith('hptlc_')
          ? settings.aiSystemPromptHptlc
          : settings.aiSystemPromptGc,
      });
      res.json({ success: true, response, quota });
    } catch (err: any) {
      sendError(res, err, 'Phase 4 AI request failed.');
    }
  });

  // --- Audit Logs ---
  app.get('/api/phase4/audit-logs', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      if (!actor.viewAuditLogs) return res.status(403).json({ success: false, error: 'Audit log access denied.' });
      const payload = GcHptlcRepository.getBootstrap({
        userId: actor.uid,
        isAuthenticated: true,
        canViewAll: true,
        canViewAuditLogs: true,
      });
      res.json({ success: true, auditLogs: payload.auditLogs });
    } catch (err: any) {
      sendError(res, err, 'Failed to fetch Phase 4 audit logs.');
    }
  });

  // --- Admin Settings ---
  app.patch('/api/phase4/admin/settings', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Authentication required.' });
      if (!actor.managePhase4Settings) {
        return res.status(403).json({
          success: false,
          error: 'Administrator permission (managePhase4Settings) required.',
        });
      }
      const settings = GcHptlcRepository.updateSettings(req.body || {}, actor.uid, actor.email || actor.uid);
      res.json({ success: true, settings });
    } catch (err: any) {
      sendError(res, err, 'Failed to update Phase 4 settings.');
    }
  });
}
