import express from 'express';
import crypto from 'node:crypto';
import {
  PvCenterRepository,
  REGULATORY_UNSUBMITTED_NOTICE,
  DEFAULT_EMERGENCY_GUIDANCE,
} from './pvCenterRepository';
import {
  NARANJO_QUESTIONS,
  buildE2BR3ReadinessExport,
  calculateSignalStatistics,
  computeNaranjoAssessment,
} from './pvCenterEngine';
import { PvCenterAIService, PV_AI_DISCLAIMER } from './pvCenterAIService';
import { ScientificApisService } from './scientificApisService';
import { IntegrationConfigService } from './integrationConfigService';
import type { AdminPermissionKey } from '../types/firebasePhase1';
import type {
  PVCaseStatus,
  PVDuplicateCandidate,
  PVRegulatoryDocumentRecord,
  PVReportRecord,
  PVSafetyAlertRecord,
  PVSafetySignalRecord,
  PVTerminologyEntry,
} from '../types/pharmacovigilanceCenter';
import type { UserActor } from './registerResearchDrugLabRoutes';

// Simple in-memory sliding-window rate limiter for report submissions (per uid/IP)
const submissionRateBuckets = new Map<string, number[]>();
const SUBMISSION_WINDOW_MS = 60_000;
const SUBMISSION_MAX_PER_WINDOW = 15;

function checkSubmissionRateLimit(key: string): boolean {
  const now = Date.now();
  const prev = (submissionRateBuckets.get(key) || []).filter((t) => now - t < SUBMISSION_WINDOW_MS);
  if (prev.length >= SUBMISSION_MAX_PER_WINDOW) {
    submissionRateBuckets.set(key, prev);
    return false;
  }
  prev.push(now);
  submissionRateBuckets.set(key, prev);
  return true;
}

const VALID_CASE_STATUSES: PVCaseStatus[] = [
  'Draft',
  'Received',
  'Awaiting Validation',
  'Incomplete',
  'Duplicate Under Review',
  'Validated',
  'Medical Review',
  'Assessment Pending',
  'Follow-up Required',
  'Quality Review',
  'Closed',
  'Archived',
];

export const ALL_PV_PERMISSIONS: AdminPermissionKey[] = [
  'managePVReports',
  'managePVReviewer',
  'managePVMedicalReview',
  'managePVSafetyAlerts',
  'managePVTerminology',
  'managePVSettings',
  'viewPVAuditLogs',
  'exportPVPatientData',
];

export function registerPvCenterRoutes(
  app: express.Express,
  resolveUserActor: (req: express.Request) => Promise<UserActor>,
  requireAIPermission: (perms: AdminPermissionKey[]) => express.RequestHandler
): void {
  const jsonParser = express.json({ limit: '6mb' });

  const resolvePvActor = async (req: express.Request) => {
    const base = await resolveUserActor(req);
    let isReviewer = base.isAdmin;
    let canMedicalReview = base.isAdmin;
    let canManageAlerts = base.isAdmin;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      const verified = await IntegrationConfigService.verifyFirebaseIdToken(token);
      if (verified) {
        const p = verified.permissions || {};
        isReviewer = verified.superAdmin || verified.admin || Boolean(p.managePVReviewer || p.managePVReports);
        canMedicalReview = verified.superAdmin || Boolean(p.managePVMedicalReview);
        canManageAlerts = verified.superAdmin || Boolean(p.managePVSafetyAlerts);
      }
    }

    return {
      ...base,
      isReviewer,
      canMedicalReview,
      canManageAlerts,
      role: canMedicalReview ? 'medical_reviewer' : isReviewer ? 'pv_reviewer' : 'public_reporter',
    };
  };

  // ====================================================
  // 1. BOOTSTRAP & PUBLIC / USER-SCOPED OVERVIEW
  // ====================================================
  app.get('/api/pv/bootstrap', async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      const includeSimulations = req.query.includeSimulations === 'true';
      const settings = PvCenterRepository.getSettings();
      const analytics = PvCenterRepository.computeAnalytics(
        actor.uid,
        actor.isReviewer,
        includeSimulations
      );

      res.json({
        success: true,
        actor: {
          uid: actor.uid,
          email: actor.email,
          isReviewer: actor.isReviewer,
          canMedicalReview: actor.canMedicalReview,
          canManageAlerts: actor.canManageAlerts,
          role: actor.role,
        },
        settings,
        unsubmittedNotice: REGULATORY_UNSUBMITTED_NOTICE,
        emergencyGuidance: settings.emergencyGuidanceText || DEFAULT_EMERGENCY_GUIDANCE,
        naranjoQuestions: NARANJO_QUESTIONS,
        geminiConfigured: IntegrationConfigService.isGeminiAvailable(),
        analytics,
        alerts: PvCenterRepository.listAlerts(actor.isReviewer),
        subscriptions: PvCenterRepository.getSubscriptions(actor.uid),
        notifications: PvCenterRepository.listNotifications(actor.uid, actor.isReviewer),
        terminologyCount: PvCenterRepository.listTerminology().length,
        aiDisclaimer: PV_AI_DISCLAIMER,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load Pharmacovigilance Center.' });
    }
  });

  // ====================================================
  // 2. REPORTING: DRAFT, SUBMIT, LIST, RECEIPTS
  // ====================================================
  app.post('/api/pv/reports/draft', jsonParser, async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      const body = (req.body || {}) as Partial<PVReportRecord> & { id?: string };
      const draft = PvCenterRepository.saveDraft(body, actor);
      res.json({ success: true, report: draft, unsubmittedNotice: REGULATORY_UNSUBMITTED_NOTICE });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save draft report.' });
    }
  });

  app.post('/api/pv/reports/submit', jsonParser, async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      if (!checkSubmissionRateLimit(actor.uid)) {
        return res.status(429).json({
          success: false,
          error: 'Too many submissions in a short period. Please wait a minute and try again.',
        });
      }
      const body = (req.body || {}) as Partial<PVReportRecord> & { id?: string };
      const result = PvCenterRepository.submitReport(body, actor);
      res.json({
        success: true,
        ...result,
        unsubmittedNotice: REGULATORY_UNSUBMITTED_NOTICE,
      });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to submit report.' });
    }
  });

  app.get('/api/pv/reports', async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      const reports = PvCenterRepository.listReportsForUser(actor.uid, actor.isReviewer);
      res.json({ success: true, reports });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to list reports.' });
    }
  });

  app.get('/api/pv/reports/:id', async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      const report = PvCenterRepository.getReportById(req.params.id, actor.uid, actor.isReviewer);
      if (!report) {
        return res.status(404).json({ success: false, error: 'Report not found or access restricted.' });
      }
      res.json({ success: true, report });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load report.' });
    }
  });

  app.get('/api/pv/receipts', async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      const receipts = PvCenterRepository.listReceiptsForUser(actor.uid, actor.isReviewer);
      res.json({ success: true, receipts });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load receipts.' });
    }
  });

  // ====================================================
  // 3. ICSR CASE PROCESSING WORKSPACE
  // ====================================================
  app.get('/api/pv/cases', async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      const includeSim = req.query.includeSimulations !== 'false';
      let cases = PvCenterRepository.listCases(actor.uid, actor.isReviewer);
      if (!includeSim) cases = cases.filter((c) => !c.isEducationalSimulation);
      res.json({ success: true, cases });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to list cases.' });
    }
  });

  app.get('/api/pv/cases/:id', async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      const detail = PvCenterRepository.getCaseDetail(req.params.id, actor);
      if (!detail) {
        return res.status(404).json({ success: false, error: 'Case not found or access restricted.' });
      }
      res.json({ success: true, ...detail });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load case dossier.' });
    }
  });

  app.put('/api/pv/cases/:id/status', jsonParser, async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      if (!actor.isReviewer) {
        return res.status(403).json({ success: false, error: 'Reviewer permission required to update case workflow status.' });
      }
      const body = req.body || {};
      if (body.status && !VALID_CASE_STATUSES.includes(body.status)) {
        return res.status(400).json({ success: false, error: `Invalid status "${body.status}".` });
      }
      const updated = PvCenterRepository.updateCaseStatus(
        req.params.id,
        {
          status: body.status,
          assignedReviewerUid: body.assignedReviewerUid,
          assignedReviewerEmail: body.assignedReviewerEmail,
          medicalReviewStatus: body.medicalReviewStatus,
          narrative: body.narrative,
          narrativeAiAssisted: body.narrativeAiAssisted,
          seriousnessCriteria: Array.isArray(body.seriousnessCriteria) ? body.seriousnessCriteria : undefined,
          severity: body.severity,
          reason: String(body.reason || 'Case workflow update'),
        },
        actor
      );
      if (!updated) return res.status(404).json({ success: false, error: 'Case not found.' });
      res.json({ success: true, pvCase: updated });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to update case status.' });
    }
  });

  app.post('/api/pv/cases/:id/follow-up', jsonParser, async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      const existing = PvCenterRepository.getReportById(req.params.id, actor.uid, actor.isReviewer);
      if (!existing) {
        return res.status(403).json({ success: false, error: 'Not authorized to add follow-up to this case.' });
      }
      const body = req.body || {};
      if (!String(body.requestedInformation || '').trim() && !String(body.responseText || '').trim()) {
        return res.status(400).json({ success: false, error: 'Provide follow-up request or response details.' });
      }
      const followUp = PvCenterRepository.addFollowUp(
        req.params.id,
        {
          requestedInformation: String(body.requestedInformation || 'Additional reporter information'),
          reason: String(body.reason || 'Follow-up documentation'),
          dueDate: body.dueDate,
          assignedReviewer: body.assignedReviewer,
          responseText: body.responseText ? String(body.responseText) : undefined,
          responseStatus: body.responseStatus,
        },
        actor
      );
      if (!followUp) return res.status(404).json({ success: false, error: 'Case not found.' });
      res.json({ success: true, followUp });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to record follow-up.' });
    }
  });

  app.post('/api/pv/cases/:id/coding', jsonParser, async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      if (!actor.isReviewer) {
        return res.status(403).json({ success: false, error: 'Reviewer permission required for terminology coding.' });
      }
      const b = req.body || {};
      if (!String(b.verbatimText || '').trim() || !String(b.codedTerm || '').trim()) {
        return res.status(400).json({ success: false, error: 'Verbatim text and coded term are required.' });
      }
      const assignment = PvCenterRepository.addCodingAssignment(
        req.params.id,
        {
          targetType: b.targetType === 'drug' ? 'drug' : 'reaction',
          targetId: String(b.targetId || 'manual'),
          verbatimText: String(b.verbatimText),
          terminologySystem: b.terminologySystem || 'RxScholar Basic Classification (Unlicensed)',
          terminologyVersion: String(b.terminologyVersion || 'Unlicensed Basic Mode'),
          codedCode: String(b.codedCode || 'UNLICENSED-LOCAL'),
          codedTerm: String(b.codedTerm),
          hierarchyPath: Array.isArray(b.hierarchyPath) ? b.hierarchyPath : [],
          isLicenseVerified: Boolean(b.isLicenseVerified),
        },
        actor
      );
      if (!assignment) return res.status(404).json({ success: false, error: 'Case not found.' });
      res.json({ success: true, assignment });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to assign code.' });
    }
  });

  app.post('/api/pv/cases/:id/assessments', jsonParser, async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      if (!actor.isReviewer) {
        return res.status(403).json({ success: false, error: 'Reviewer permission required to record causality assessments.' });
      }
      const b = req.body || {};
      const isNaranjo = b.method === 'Naranjo' || b.method === 'Naranjo (Educational/Optional)';
      const method = isNaranjo ? 'Naranjo (Educational/Optional)' : 'WHO-UMC';

      let naranjoPayload = b.naranjo;
      let finalCategory = String(b.finalCategory || b.whoUmc?.category || 'Unassessable / Unclassifiable');
      if (isNaranjo && b.naranjoAnswers && typeof b.naranjoAnswers === 'object') {
        naranjoPayload = computeNaranjoAssessment(b.naranjoAnswers);
        finalCategory = naranjoPayload.interpretation;
      }

      const assessment = PvCenterRepository.saveAssessment(
        req.params.id,
        {
          method,
          whoUmc: b.whoUmc,
          naranjo: naranjoPayload,
          finalCategory,
          justification: String(b.justification || ''),
          evidenceReviewed: String(b.evidenceReviewed || ''),
          aiAssisted: Boolean(b.aiAssisted),
          requiresHumanVerification: true,
          approvalStatus: b.aiAssisted ? 'pending_medical_review' : b.approvalStatus || 'pending_medical_review',
        },
        actor
      );
      if (!assessment) return res.status(404).json({ success: false, error: 'Case not found.' });
      res.json({ success: true, assessment });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save assessment.' });
    }
  });

  app.post('/api/pv/cases/:id/assessments/:assessmentId/review', jsonParser, async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      if (!actor.canMedicalReview) {
        return res.status(403).json({
          success: false,
          error: 'Qualified medical reviewer permission (managePVMedicalReview) is required to approve or reject causality assessments.',
        });
      }
      const decision = req.body?.decision === 'rejected' ? 'rejected' : 'approved';
      const comments = String(req.body?.reviewerComments || '');
      const updated = PvCenterRepository.approveAssessment(
        req.params.id,
        req.params.assessmentId,
        decision,
        comments,
        actor
      );
      if (!updated) return res.status(404).json({ success: false, error: 'Assessment or case not found.' });
      res.json({ success: true, assessment: updated });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to review assessment.' });
    }
  });

  app.post('/api/pv/duplicates/:dupId/resolve', jsonParser, async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      if (!actor.isReviewer) {
        return res.status(403).json({ success: false, error: 'Reviewer permission required to resolve duplicate flags.' });
      }
      const allowed: PVDuplicateCandidate['status'][] = [
        'pending_review',
        'confirmed_duplicate',
        'not_duplicate',
        'linked',
        'merged',
      ];
      const resolution: PVDuplicateCandidate['status'] = allowed.includes(req.body?.resolution)
        ? req.body.resolution
        : 'not_duplicate';
      const note = String(req.body?.note || '');
      const updated = PvCenterRepository.resolveDuplicate(req.params.dupId, resolution, note, actor);
      if (!updated) return res.status(404).json({ success: false, error: 'Duplicate flag not found.' });
      res.json({ success: true, duplicate: updated });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to resolve duplicate.' });
    }
  });

  app.get('/api/pv/cases/:id/e2b-r3', async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      const detail = PvCenterRepository.getCaseDetail(req.params.id, actor);
      if (!detail) {
        return res.status(404).json({ success: false, error: 'Case not found or access restricted.' });
      }
      const e2b = buildE2BR3ReadinessExport(detail.report, detail.pvCase);
      res.json({ success: true, e2b });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to generate E2B(R3) readiness export.' });
    }
  });

  // ====================================================
  // 4. SAFETY INTELLIGENCE: DRUG PROFILES, LITERATURE, SIGNALS & ALERTS
  // ====================================================
  app.get('/api/pv/drug-safety-profile', async (req, res) => {
    try {
      const drug = String(req.query.drug || '').trim();
      if (!drug) return res.status(400).json({ success: false, error: 'Drug name query parameter is required.' });

      const actor = await resolvePvActor(req);
      const lower = drug.toLowerCase();

      const allReports = PvCenterRepository.listReportsForUser(actor.uid, actor.isReviewer).filter(
        (r) =>
          r.status !== 'Draft' &&
          r.products.some(
            (p) =>
              p.genericName?.toLowerCase().includes(lower) ||
              p.brandName?.toLowerCase().includes(lower)
          )
      );
      const realReports = allReports.filter((r) => !r.isEducationalSimulation);
      const simulationReports = allReports.filter((r) => r.isEducationalSimulation);

      const reactionMap = new Map<string, number>();
      realReports.forEach((r) =>
        r.reactions.forEach((rx) => {
          const k = rx.reactionTerm || rx.verbatimTerm || 'Unspecified';
          reactionMap.set(k, (reactionMap.get(k) || 0) + 1);
        })
      );

      let externalProfile: unknown = null;
      let externalError: string | undefined;
      try {
        externalProfile = await ScientificApisService.lookupDrugOrCompound(drug);
      } catch (err: any) {
        externalError = err?.message || 'External drug lookup temporarily unavailable.';
      }

      res.json({
        success: true,
        drug,
        internalSafetySummary: {
          realReportCount: realReports.length,
          seriousRealCount: realReports.filter((r) => r.isSerious).length,
          simulationReportCount: simulationReports.length,
          topReportedReactionsRealOnly: Array.from(reactionMap.entries())
            .map(([term, count]) => ({ term, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 10),
          note: 'Counts reflect ONLY permitted records inside RxScholar and must NOT be interpreted as population incidence.',
        },
        externalProfile,
        externalError,
        relatedSignals: PvCenterRepository.listSignals().filter((s) =>
          s.drugName.toLowerCase().includes(lower)
        ),
        relatedAlerts: PvCenterRepository.listAlerts(actor.isReviewer).filter(
          (a) =>
            a.productName.toLowerCase().includes(lower) ||
            a.title.toLowerCase().includes(lower)
        ),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to build drug safety profile.' });
    }
  });

  app.post('/api/pv/literature/search', jsonParser, async (req, res) => {
    try {
      const { drug, event, query, sources, yearFrom, limitPerSource } = req.body || {};
      const composed = String(
        query ||
          [drug, event, 'adverse drug reaction OR pharmacovigilance']
            .filter(Boolean)
            .join(' ')
      ).trim();
      if (!composed) {
        return res.status(400).json({ success: false, error: 'Provide a drug, adverse event, or search query.' });
      }
      const result = await ScientificApisService.searchLiterature({
        query: composed,
        sources: Array.isArray(sources) && sources.length ? sources : ['pubmed', 'europe_pmc', 'crossref', 'openalex'],
        limitPerSource: limitPerSource ? Number(limitPerSource) : 6,
        yearFrom: yearFrom ? Number(yearFrom) : undefined,
      });
      res.json({ success: true, composedQuery: composed, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Literature monitoring search failed.' });
    }
  });

  app.post('/api/pv/signals/calculate', jsonParser, (req, res) => {
    try {
      const b = req.body || {};
      const settings = PvCenterRepository.getSettings();
      const stats = calculateSignalStatistics(
        {
          datasetSource: String(b.datasetSource || 'User-provided 2×2 contingency table'),
          timeWindow: String(b.timeWindow || 'Not specified'),
          inclusionCriteria: String(b.inclusionCriteria || 'All reports in specified dataset'),
          exclusionCriteria: String(b.exclusionCriteria || 'None specified'),
          missingDataNote: String(b.missingDataNote || 'Spontaneous report denominator unavailable'),
          drugName: String(b.drugName || 'Suspected Drug'),
          eventTerm: String(b.eventTerm || 'Adverse Event'),
          a: Number(b.a),
          b: Number(b.b),
          c: Number(b.c),
          d: Number(b.d),
        },
        settings.signalMinCaseCount,
        settings.signalPrrThreshold
      );
      res.json({ success: true, stats });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Invalid 2×2 table counts.' });
    }
  });

  app.get('/api/pv/signals', (_req, res) => {
    res.json({ success: true, signals: PvCenterRepository.listSignals() });
  });

  app.post('/api/pv/signals', jsonParser, async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      if (!actor.isReviewer) {
        return res.status(403).json({ success: false, error: 'Reviewer permission required to save signal records.' });
      }
      const b = req.body || {};
      if (!String(b.drugName || '').trim() || !String(b.eventTerm || '').trim()) {
        return res.status(400).json({ success: false, error: 'Drug name and event term are required.' });
      }
      const settings = PvCenterRepository.getSettings();
      const statistics = calculateSignalStatistics(
        {
          datasetSource: String(b.datasetSource || 'RxScholar Internal Permitted Dataset'),
          timeWindow: String(b.timeWindow || new Date().getFullYear().toString()),
          inclusionCriteria: String(b.inclusionCriteria || 'Submitted non-simulation records'),
          exclusionCriteria: String(b.exclusionCriteria || 'Drafts and educational simulations excluded'),
          missingDataNote: String(b.missingDataNote || 'Missing onset/outcome counts disclosed in analytics'),
          drugName: String(b.drugName).trim(),
          eventTerm: String(b.eventTerm).trim(),
          a: Number(b.a || 0),
          b: Number(b.b || 0),
          c: Number(b.c || 0),
          d: Number(b.d || 0),
        },
        settings.signalMinCaseCount,
        settings.signalPrrThreshold
      );
      const now = new Date().toISOString();
      const record: PVSafetySignalRecord = {
        id: b.id || `pvsig_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        drugName: String(b.drugName).trim(),
        eventTerm: String(b.eventTerm).trim(),
        status: b.status || 'New potential signal',
        statistics,
        workflowStep: Math.max(1, Math.min(10, Number(b.workflowStep || 1))),
        reviewNotes: String(b.reviewNotes || ''),
        confoundingAssessment: String(b.confoundingAssessment || ''),
        clinicalPlausibility: String(b.clinicalPlausibility || ''),
        literatureSummary: String(b.literatureSummary || ''),
        decisionRationale: b.decisionRationale ? String(b.decisionRationale) : undefined,
        decidedBy: b.decidedBy || undefined,
        decidedAt: b.decidedAt || undefined,
        createdBy: b.createdBy || actor.email || actor.uid,
        createdAt: b.createdAt || now,
        updatedAt: now,
      };
      const saved = PvCenterRepository.saveSignal(record, actor);
      res.json({ success: true, signal: saved });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save signal record.' });
    }
  });

  app.get('/api/pv/alerts', async (req, res) => {
    const actor = await resolvePvActor(req);
    res.json({ success: true, alerts: PvCenterRepository.listAlerts(actor.isReviewer) });
  });

  app.post('/api/pv/alerts', jsonParser, async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      if (!actor.canManageAlerts) {
        return res.status(403).json({
          success: false,
          error: 'Safety alert permission (managePVSafetyAlerts) is required to publish alerts.',
        });
      }
      const b = req.body || {};
      if (!String(b.title || '').trim() || !String(b.source || '').trim()) {
        return res.status(400).json({ success: false, error: 'Alert title and authoritative source are required.' });
      }
      const now = new Date().toISOString();
      const alert: PVSafetyAlertRecord = {
        id: b.id || `pvalert_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        title: String(b.title).trim(),
        productName: String(b.productName || 'General').trim(),
        description: String(b.description || ''),
        source: String(b.source).trim(),
        sourceUrl: String(b.sourceUrl || 'https://www.ipc.gov.in/PvPI/adr.html').trim(),
        issuingAuthority: String(b.issuingAuthority || b.source).trim(),
        publicationDate: b.publicationDate || now.slice(0, 10),
        jurisdiction: String(b.jurisdiction || 'India / Global'),
        reviewDate: b.reviewDate,
        alertStatus:
          b.alertStatus === 'draft' || b.alertStatus === 'under_review' || b.alertStatus === 'archived'
            ? b.alertStatus
            : 'published',
        priority: b.priority || 'Moderate',
        category: b.category || 'New safety information',
        audience: Array.isArray(b.audience) ? b.audience : ['Healthcare professionals', 'Pharmacy students'],
        approvedBy: b.alertStatus === 'published' ? actor.email || actor.uid : undefined,
        approvedAt: b.alertStatus === 'published' ? now : undefined,
        createdBy: actor.email || actor.uid,
        createdAt: b.createdAt || now,
        updatedAt: now,
      };
      const saved = PvCenterRepository.saveAlert(alert, actor);
      res.json({ success: true, alert: saved });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save safety alert.' });
    }
  });

  app.put('/api/pv/subscriptions', jsonParser, async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      const drugs = Array.isArray(req.body?.drugs) ? req.body.drugs.map(String) : [];
      const saved = PvCenterRepository.setSubscriptions(actor.uid, drugs);
      res.json({ success: true, subscriptions: saved });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to update alert subscriptions.' });
    }
  });

  // ====================================================
  // 5. TERMINOLOGY & REGULATORY DOCUMENTS
  // ====================================================
  app.get('/api/pv/terminology', (req, res) => {
    const q = String(req.query.q || '');
    const entries = PvCenterRepository.listTerminology(q);
    res.json({
      success: true,
      entries,
      licenseStatus: PvCenterRepository.getSettings().meddraLicenseStatus,
      licenseNotice:
        'RxScholar runs in Unlicensed Basic Terminology Mode unless an authorized MedDRA/WHO-ART license is configured. Do NOT present unlicensed entries as official MedDRA codes.',
    });
  });

  app.get('/api/pv/regulatory-docs', (_req, res) => {
    res.json({ success: true, docs: PvCenterRepository.listRegulatoryDocs() });
  });

  app.post('/api/pv/regulatory-docs', jsonParser, async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      const b = req.body || {};
      if (!String(b.title || '').trim()) {
        return res.status(400).json({ success: false, error: 'Document title is required.' });
      }
      const now = new Date().toISOString();
      const doc: PVRegulatoryDocumentRecord = {
        id: b.id || `pvdoc_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        docType: b.docType || 'PSUR / PBRER Draft',
        title: String(b.title).trim(),
        drugName: b.drugName ? String(b.drugName).trim() : undefined,
        reportingPeriod: b.reportingPeriod ? String(b.reportingPeriod).trim() : undefined,
        standardReference: b.standardReference || 'ICH E2C(R2)',
        version: String(b.version || '1.0 Draft'),
        content: String(b.content || ''),
        status: b.status === 'in_review' || b.status === 'approved' ? b.status : 'draft',
        createdBy: actor.email || actor.uid,
        createdAt: b.createdAt || now,
        updatedAt: now,
      };
      const saved = PvCenterRepository.saveRegulatoryDoc(doc);
      res.json({ success: true, doc: saved });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save regulatory document.' });
    }
  });

  // ====================================================
  // 6. RXSCHOLAR PV ASSISTANT (DE-IDENTIFIED GEMINI INTERACTIONS)
  // ====================================================
  app.post('/api/pv/ai/assist', jsonParser, async (req, res) => {
    try {
      const actor = await resolvePvActor(req);
      const body = req.body || {};
      const result = await PvCenterAIService.assist(
        {
          taskType: body.taskType || 'chat',
          prompt: String(body.prompt || ''),
          caseId: body.caseId ? String(body.caseId) : undefined,
          reportContext: body.reportContext,
          includeIdentifiers: Boolean(body.includeIdentifiers && actor.isReviewer),
          language: body.language,
        },
        actor
      );
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'PV Assistant request failed.' });
    }
  });

  // ====================================================
  // 7. ADMIN PANEL → PHARMACOVIGILANCE MANAGEMENT
  // ====================================================
  app.get(
    '/api/admin/pv/overview',
    requireAIPermission(ALL_PV_PERMISSIONS),
    (_req, res) => {
      res.json({
        success: true,
        settings: PvCenterRepository.getSettings(),
        analyticsRealOnly: PvCenterRepository.computeAnalytics('admin', true, false),
        analyticsWithSimulations: PvCenterRepository.computeAnalytics('admin', true, true),
        cases: PvCenterRepository.listCases('admin', true),
        signals: PvCenterRepository.listSignals(),
        alerts: PvCenterRepository.listAlerts(true),
        terminology: PvCenterRepository.listTerminology(),
        aiJobs: PvCenterRepository.listAIJobs().slice(0, 60),
        auditLogs: PvCenterRepository.listAuditLogs(),
        adminAuditLogs: PvCenterRepository.listAdminAuditLogs(),
        geminiConfigured: IntegrationConfigService.isGeminiAvailable(),
      });
    }
  );

  app.put(
    '/api/admin/pv/settings',
    requireAIPermission(['managePVSettings']),
    jsonParser,
    (req, res) => {
      try {
        const actor = (req as any).aiActor || { uid: 'admin', email: 'admin@rxscholar.local' };
        const updated = PvCenterRepository.updateSettings(req.body || {}, actor.uid, actor.email || 'admin');
        res.json({ success: true, settings: updated });
      } catch (err: any) {
        res.status(400).json({ success: false, error: err?.message || 'Failed to update PV settings.' });
      }
    }
  );

  app.post(
    '/api/admin/pv/terminology',
    requireAIPermission(['managePVTerminology']),
    jsonParser,
    (req, res) => {
      try {
        const actor = (req as any).aiActor || { uid: 'admin', email: 'admin@rxscholar.local' };
        const b = req.body || {};
        if (!String(b.term || '').trim() || !String(b.code || '').trim()) {
          return res.status(400).json({ success: false, error: 'Term and code are required.' });
        }
        const entry: PVTerminologyEntry = {
          id: b.id || `pvterm_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
          system: b.system === 'ATC / INN' ? 'ATC / INN' : 'RxScholar Basic Classification (Unlicensed)',
          code: String(b.code).trim(),
          term: String(b.term).trim(),
          hierarchy: Array.isArray(b.hierarchy) ? b.hierarchy : [],
          synonyms: Array.isArray(b.synonyms) ? b.synonyms : [],
          version: String(b.version || '1.0-local'),
          isLicenseVerified: Boolean(b.isLicenseVerified),
        };
        const saved = PvCenterRepository.upsertTerminology(entry, actor.uid, actor.email || 'admin');
        res.json({ success: true, entry: saved });
      } catch (err: any) {
        res.status(400).json({ success: false, error: err?.message || 'Failed to save terminology entry.' });
      }
    }
  );

  app.get(
    '/api/admin/pv/audit-logs',
    requireAIPermission(['viewPVAuditLogs']),
    (req, res) => {
      const caseId = req.query.caseId ? String(req.query.caseId) : undefined;
      res.json({
        success: true,
        caseAuditLogs: PvCenterRepository.listAuditLogs(caseId),
        adminAuditLogs: PvCenterRepository.listAdminAuditLogs(),
      });
    }
  );
}
