import express from 'express';
import { IndustrialPharmacyRepository } from './industrialPharmacyRepository';
import { INDUSTRIAL_CALCULATOR_REGISTRY, runIndustrialCalculation } from './industrialPharmacyCalcEngine';
import { IndustrialPharmacyAIService } from './industrialPharmacyAIService';
import { ScientificApisService } from './scientificApisService';
import { IntegrationConfigService } from './integrationConfigService';
import type { AdminPermissionKey } from '../types/firebasePhase1';
import type { UserActor } from './registerResearchDrugLabRoutes';
import type { IndustrialAITaskType, IndustrialQARecordStatus } from '../types/industrialPharmacyHub';

const VALID_AI_TASKS: IndustrialAITaskType[] = [
  'concept_explanation',
  'manufacturing_workflow',
  'formula_walkthrough',
  'equipment_guide',
  'formulation_critique',
  'troubleshooting',
  'sop_draft',
  'qa_record_draft',
  'gmp_interpretation',
  'validation_outline',
  'qc_method_guide',
  'packaging_guidance',
  'case_study_coach',
  'exam_viva_tutor',
];

export function registerIndustrialPharmacyRoutes(
  app: express.Express,
  resolveUserActor: (req: express.Request) => Promise<UserActor>,
  requireAIPermission: (perms: AdminPermissionKey[]) => express.RequestHandler
): void {
  const jsonParser = express.json({ limit: '4mb' });

  const resolveIndustrialActor = async (req: express.Request) => {
    const base = await resolveUserActor(req);
    let canApprove = base.isAdmin;
    let isPro = base.isAdmin;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      const verified = await IntegrationConfigService.verifyFirebaseIdToken(token);
      if (verified) {
        const p = verified.permissions || {};
        canApprove = verified.superAdmin || Boolean(p.approveIndustrialContent);
        isPro = verified.superAdmin || verified.admin || isPro;
      }
    }
    const isAuthenticated = Boolean(base.uid && base.uid !== 'anonymous' && base.uid !== 'guest');
    return { ...base, isAuthenticated, canApprove, isPro };
  };

  // --- Bootstrap & Global Search ---
  app.get('/api/industrial/bootstrap', async (req, res) => {
    try {
      const actor = await resolveIndustrialActor(req);
      const payload = IndustrialPharmacyRepository.getBootstrap(actor.isAuthenticated ? actor.uid : undefined);
      res.json({
        success: true,
        ...payload,
        calculators: INDUSTRIAL_CALCULATOR_REGISTRY,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load Industrial Pharmacy Hub.' });
    }
  });

  app.get('/api/industrial/search', (req, res) => {
    try {
      const q = String(req.query.q || '');
      res.json({ success: true, ...IndustrialPharmacyRepository.searchAll(q) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Search failed.' });
    }
  });

  // --- Deterministic Verified Calculations ---
  app.get('/api/industrial/calculators', (_req, res) => {
    res.json({ success: true, calculators: INDUSTRIAL_CALCULATOR_REGISTRY });
  });

  app.post('/api/industrial/calculate', jsonParser, async (req, res) => {
    try {
      const result = runIndustrialCalculation({
        calculatorId: String(req.body?.calculatorId || ''),
        inputs: req.body?.inputs || {},
        saveToHistory: Boolean(req.body?.saveToHistory),
        label: req.body?.label,
      });
      let savedRecord = null;
      if (req.body?.saveToHistory) {
        const actor = await resolveIndustrialActor(req);
        if (actor.isAuthenticated) {
          savedRecord = IndustrialPharmacyRepository.saveCalcHistory(actor.uid, {
            calculatorId: result.calculatorId,
            label: String(req.body?.label || result.calculatorTitle),
            inputs: req.body?.inputs || {},
            result,
          });
        }
      }
      res.json({ success: true, result, savedRecord });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Invalid calculation inputs.' });
    }
  });

  app.get('/api/industrial/calculator-history', async (req, res) => {
    try {
      const actor = await resolveIndustrialActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      res.json({ success: true, items: IndustrialPharmacyRepository.listCalcHistory(actor.uid) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load calculation history.' });
    }
  });

  // --- Formulations & Versioning ---
  app.get('/api/industrial/formulations', async (req, res) => {
    try {
      const actor = await resolveIndustrialActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      res.json({ success: true, items: IndustrialPharmacyRepository.listFormulations(actor.uid) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load formulations.' });
    }
  });

  app.post('/api/industrial/formulations', jsonParser, async (req, res) => {
    try {
      const actor = await resolveIndustrialActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required to save formulations.' });
      const item = IndustrialPharmacyRepository.saveFormulation(actor.uid, req.body || {});
      res.json({ success: true, item });
    } catch (err: any) {
      const msg = err?.message || 'Failed to save formulation.';
      res.status(msg.startsWith('FORBIDDEN') ? 403 : 400).json({ success: false, error: msg });
    }
  });

  app.delete('/api/industrial/formulations/:id', async (req, res) => {
    try {
      const actor = await resolveIndustrialActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const deleted = IndustrialPharmacyRepository.deleteFormulation(actor.uid, req.params.id);
      if (!deleted) return res.status(404).json({ success: false, error: 'Formulation not found.' });
      res.json({ success: true });
    } catch (err: any) {
      const msg = err?.message || 'Delete failed.';
      res.status(msg.startsWith('FORBIDDEN') ? 403 : 400).json({ success: false, error: msg });
    }
  });

  // --- QA Workspace Records (7-Status Workflow) ---
  app.get('/api/industrial/qa-records', async (req, res) => {
    try {
      const actor = await resolveIndustrialActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      res.json({ success: true, items: IndustrialPharmacyRepository.listQARecords(actor.uid, actor.canApprove) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load QA records.' });
    }
  });

  app.post('/api/industrial/qa-records', jsonParser, async (req, res) => {
    try {
      const actor = await resolveIndustrialActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const item = IndustrialPharmacyRepository.createQARecord(actor.uid, actor.email, req.body || {});
      res.status(201).json({ success: true, item });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to create QA record.' });
    }
  });

  app.put('/api/industrial/qa-records/:id/status', jsonParser, async (req, res) => {
    try {
      const actor = await resolveIndustrialActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const nextStatus = req.body?.status as IndustrialQARecordStatus;
      const item = IndustrialPharmacyRepository.transitionQARecordStatus(
        req.params.id,
        nextStatus,
        { uid: actor.uid, email: actor.email, isApprover: actor.canApprove },
        req.body?.comment
      );
      res.json({ success: true, item });
    } catch (err: any) {
      const msg = err?.message || 'Status update failed.';
      res.status(msg.startsWith('FORBIDDEN') ? 403 : 400).json({ success: false, error: msg });
    }
  });

  // --- Validation Draft Documents ---
  app.get('/api/industrial/validation-docs', async (req, res) => {
    try {
      const actor = await resolveIndustrialActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      res.json({ success: true, items: IndustrialPharmacyRepository.listValidationDocs(actor.uid) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load validation drafts.' });
    }
  });

  app.post('/api/industrial/validation-docs', jsonParser, async (req, res) => {
    try {
      const actor = await resolveIndustrialActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const item = IndustrialPharmacyRepository.saveValidationDoc(actor.uid, req.body || {});
      res.json({ success: true, item });
    } catch (err: any) {
      const msg = err?.message || 'Failed to save validation draft.';
      res.status(msg.startsWith('FORBIDDEN') ? 403 : 400).json({ success: false, error: msg });
    }
  });

  // --- Learning Progress, Bookmarks, Quizzes & Certificates ---
  app.get('/api/industrial/progress', async (req, res) => {
    try {
      const actor = await resolveIndustrialActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      res.json({ success: true, progress: IndustrialPharmacyRepository.getProgress(actor.uid) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load progress.' });
    }
  });

  app.post('/api/industrial/progress', jsonParser, async (req, res) => {
    try {
      const actor = await resolveIndustrialActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const out = IndustrialPharmacyRepository.updateProgress(actor.uid, req.body || {});
      res.json({ success: true, ...out });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Progress update failed.' });
    }
  });

  // --- Live Industrial Research Library (Reuses ScientificApisService) ---
  app.post('/api/industrial/research/search', jsonParser, async (req, res) => {
    try {
      const query = String(req.body?.query || '').trim();
      if (!query) return res.status(400).json({ success: false, error: 'Search query is required.' });
      const yearFrom = req.body?.yearFrom ? Number(req.body.yearFrom) : undefined;
      const limitPerSource = Math.min(8, Math.max(2, Number(req.body?.limitPerSource || 4)));
      const sources = Array.isArray(req.body?.sources) && req.body.sources.length
        ? req.body.sources
        : ['pubmed', 'europe_pmc', 'crossref', 'openalex'];

      const data = await ScientificApisService.searchLiterature({
        query,
        sources,
        limitPerSource,
        yearFrom,
      });
      res.json({ success: true, query, ...data });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Live scientific literature search failed.' });
    }
  });

  // --- AI Industrial Pharmacy Assistant ---
  app.post('/api/industrial/ai/assist', jsonParser, async (req, res) => {
    try {
      const actor = await resolveIndustrialActor(req);
      if (!actor.isAuthenticated) {
        return res.status(401).json({ success: false, error: 'Please sign in to use the AI Industrial Pharmacy Assistant.' });
      }
      const taskType = String(req.body?.taskType || 'concept_explanation') as IndustrialAITaskType;
      if (!VALID_AI_TASKS.includes(taskType)) {
        return res.status(400).json({ success: false, error: `Unsupported AI taskType: ${taskType}` });
      }
      const quota = IndustrialPharmacyRepository.consumeAIQuota(actor.uid, actor.isPro);
      if (!quota.allowed) {
        return res.status(429).json({
          success: false,
          error: quota.limit === 0 ? 'AI Assistant is currently disabled by administrator.' : `Daily AI quota reached (${quota.limit}).`,
        });
      }
      const response = await IndustrialPharmacyAIService.assist({
        taskType,
        prompt: String(req.body?.prompt || ''),
        context: req.body?.context ? String(req.body.context) : undefined,
        level: req.body?.level ? String(req.body.level) : undefined,
      });
      res.json({ success: true, response, quotaRemaining: quota.remaining });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'AI Assistant request failed.' });
    }
  });

  // --- Admin Panel CMS, Settings, Analytics & Audit Logs ---
  app.get(
    '/api/admin/industrial/overview',
    requireAIPermission(['manageIndustrialContent', 'viewIndustrialAnalytics', 'manageIndustrialSettings', 'approveIndustrialContent']),
    (_req, res) => {
      try {
        res.json({ success: true, ...IndustrialPharmacyRepository.getAdminOverview() });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Failed to load admin overview.' });
      }
    }
  );

  app.post(
    '/api/admin/industrial/topics',
    requireAIPermission(['manageIndustrialContent', 'approveIndustrialContent']),
    jsonParser,
    async (req, res) => {
      try {
        const actor = await resolveIndustrialActor(req);
        const topic = IndustrialPharmacyRepository.upsertAdminTopic(
          { uid: actor.uid, email: actor.email, canApprove: actor.canApprove },
          req.body || {}
        );
        res.json({ success: true, topic });
      } catch (err: any) {
        const msg = err?.message || 'Failed to save topic.';
        res.status(msg.startsWith('FORBIDDEN') ? 403 : 400).json({ success: false, error: msg });
      }
    }
  );

  app.put(
    '/api/admin/industrial/settings',
    requireAIPermission(['manageIndustrialSettings']),
    jsonParser,
    async (req, res) => {
      try {
        const actor = await resolveIndustrialActor(req);
        const settings = IndustrialPharmacyRepository.updateSettings(
          { uid: actor.uid, email: actor.email },
          req.body || {}
        );
        res.json({ success: true, settings });
      } catch (err: any) {
        res.status(400).json({ success: false, error: err?.message || 'Failed to update settings.' });
      }
    }
  );

  app.get(
    '/api/admin/industrial/audit-logs',
    requireAIPermission(['viewIndustrialAnalytics', 'manageIndustrialSettings', 'viewAuditLogs']),
    (_req, res) => {
      try {
        const overview = IndustrialPharmacyRepository.getAdminOverview();
        res.json({ success: true, logs: overview.auditLogs });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Failed to load audit logs.' });
      }
    }
  );
}
