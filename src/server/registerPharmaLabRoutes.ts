import express from 'express';
import { PharmaLabRepository } from './pharmaLabRepository';
import { PharmaLabAIService } from './pharmaLabAIService';
import { PHARMA_CALC_DEFINITIONS, runPharmaCalculation } from '../lib/pharmaCalcEngine';
import { IntegrationConfigService } from './integrationConfigService';
import type { AdminPermissionKey } from '../types/firebasePhase1';
import type { UserActor } from './registerResearchDrugLabRoutes';
import type { PharmaLabAITaskType, PharmaLabStatus } from '../types/pharmaLab';

const VALID_TASKS: PharmaLabAITaskType[] = [
  'concept_explanation',
  'calculation_walkthrough',
  'troubleshooting',
  'experiment_design',
  'data_interpretation',
  'instrument_guide',
];

const VALID_STATUSES: PharmaLabStatus[] = ['Draft', 'Review', 'Published', 'Archived'];

export function registerPharmaLabRoutes(
  app: express.Express,
  resolveUserActor: (req: express.Request) => Promise<UserActor>,
  requireAIPermission: (perms: AdminPermissionKey[]) => express.RequestHandler
): void {
  const jsonParser = express.json({ limit: '4mb' });

  const resolveLabActor = async (req: express.Request) => {
    const base = await resolveUserActor(req);
    let canManageContent = base.isAdmin;
    let canManageSettings = base.isAdmin;
    let isPro = base.isAdmin;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      const verified = await IntegrationConfigService.verifyFirebaseIdToken(token);
      if (verified) {
        const p = verified.permissions || {};
        canManageContent = verified.superAdmin || Boolean(p.managePharmaLabContent) || Boolean(p.manageContent);
        canManageSettings = verified.superAdmin || Boolean(p.managePharmaLabSettings) || Boolean(p.manageSystemSettings);
        isPro = verified.superAdmin || verified.admin || isPro;
      }
    }
    const isAuthenticated = Boolean(base.uid && base.uid !== 'anonymous' && base.uid !== 'guest');
    return { ...base, isAuthenticated, canManageContent, canManageSettings, isPro };
  };

  // --- Bootstrap & Global Search ---
  app.get('/api/pharma-lab/bootstrap', async (req, res) => {
    try {
      const actor = await resolveLabActor(req);
      const includeUnpublished = req.query.admin === '1' && actor.canManageContent;
      const payload = PharmaLabRepository.getBootstrap(
        actor.isAuthenticated ? actor.uid : undefined,
        includeUnpublished
      );
      res.json({ success: true, ...payload });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load Pharma Lab.' });
    }
  });

  app.get('/api/pharma-lab/search', (req, res) => {
    try {
      const q = String(req.query.q || '');
      res.json({ success: true, ...PharmaLabRepository.searchAll(q) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Search failed.' });
    }
  });

  // --- Verified Calculations ---
  app.get('/api/pharma-lab/calculators', (_req, res) => {
    const settings = PharmaLabRepository.getSettings();
    const disabled = new Set(settings.disabledCalculatorIds || []);
    res.json({
      success: true,
      calculators: PHARMA_CALC_DEFINITIONS.map((c) => ({ ...c, enabled: !disabled.has(c.id) })),
    });
  });

  app.post('/api/pharma-lab/calculate', jsonParser, async (req, res) => {
    try {
      const calculatorId = String(req.body?.calculatorId || '');
      const settings = PharmaLabRepository.getSettings();
      if ((settings.disabledCalculatorIds || []).includes(calculatorId)) {
        return res.status(403).json({ success: false, error: 'This calculator is currently disabled by administrator settings.' });
      }
      const result = runPharmaCalculation(calculatorId, req.body?.inputs || {});
      let savedRecord = null;
      if (req.body?.saveToHistory) {
        const actor = await resolveLabActor(req);
        if (!actor.isAuthenticated) {
          return res.status(401).json({ success: false, error: 'Sign in required to save calculation history.' });
        }
        savedRecord = PharmaLabRepository.saveHistory(actor.uid, {
          calculatorId: result.calculatorId,
          calculatorTitle: result.calculatorTitle,
          category: result.category,
          label: String(req.body?.label || result.calculatorTitle).trim(),
          inputs: result.inputs,
          primaryFormatted: result.primaryFormatted,
          primaryUnit: result.primaryUnit,
          formulaUsed: result.formulaUsed,
          interpretation: result.interpretation,
          steps: result.steps,
          secondaryMetrics: result.secondaryMetrics,
        });
      }
      res.json({ success: true, result, savedRecord });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Invalid calculation inputs.' });
    }
  });

  app.get('/api/pharma-lab/history', async (req, res) => {
    try {
      const actor = await resolveLabActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      res.json({ success: true, items: PharmaLabRepository.listHistory(actor.uid) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load history.' });
    }
  });

  app.delete('/api/pharma-lab/history/:id', async (req, res) => {
    try {
      const actor = await resolveLabActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const deleted = PharmaLabRepository.deleteHistory(actor.uid, String(req.params.id));
      res.json({ success: true, deleted });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Delete failed.' });
    }
  });

  // --- Digital Laboratory Notebook (Owner-scoped + immutable snapshot) ---
  app.get('/api/pharma-lab/notebook', async (req, res) => {
    try {
      const actor = await resolveLabActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      res.json({ success: true, entries: PharmaLabRepository.listNotebook(actor.uid) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load notebook.' });
    }
  });

  app.post('/api/pharma-lab/notebook', jsonParser, async (req, res) => {
    try {
      const actor = await resolveLabActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const entry = PharmaLabRepository.createNotebookEntry(actor.uid, actor.email || actor.uid || 'Researcher', req.body || {});
      res.status(201).json({ success: true, entry });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to create notebook entry.' });
    }
  });

  app.put('/api/pharma-lab/notebook/:id', jsonParser, async (req, res) => {
    try {
      const actor = await resolveLabActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const entry = PharmaLabRepository.updateNotebookEntry(
        actor.uid,
        actor.email || actor.uid || 'Researcher',
        String(req.params.id),
        req.body || {}
      );
      res.json({ success: true, entry });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to update notebook entry.' });
    }
  });

  app.delete('/api/pharma-lab/notebook/:id', async (req, res) => {
    try {
      const actor = await resolveLabActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const deleted = PharmaLabRepository.deleteNotebookEntry(actor.uid, String(req.params.id));
      res.json({ success: true, deleted });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to delete notebook entry.' });
    }
  });

  // --- Progress / Bookmarks / Recent Tools ---
  app.get('/api/pharma-lab/progress', async (req, res) => {
    try {
      const actor = await resolveLabActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      res.json({ success: true, progress: PharmaLabRepository.getProgress(actor.uid) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load progress.' });
    }
  });

  app.post('/api/pharma-lab/progress', jsonParser, async (req, res) => {
    try {
      const actor = await resolveLabActor(req);
      if (!actor.isAuthenticated) return res.status(401).json({ success: false, error: 'Sign in required.' });
      const progress = PharmaLabRepository.updateProgress(actor.uid, req.body || {});
      res.json({ success: true, progress });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to update progress.' });
    }
  });

  // --- AI Pharma Lab Assistant ---
  app.post('/api/pharma-lab/ai/assist', jsonParser, async (req, res) => {
    try {
      const settings = PharmaLabRepository.getSettings();
      if (!settings.aiEnabled) {
        return res.status(403).json({ success: false, error: 'AI Pharma Lab Assistant is disabled by administrator settings.' });
      }
      const actor = await resolveLabActor(req);
      if (!actor.isAuthenticated) {
        return res.status(401).json({ success: false, error: 'Please sign in to use the AI Pharma Lab Assistant.' });
      }
      const quota = PharmaLabRepository.checkAndConsumeAiQuota(actor.uid, actor.isPro);
      if (!quota.allowed) {
        return res.status(429).json({
          success: false,
          error: `Daily AI Lab limit reached (${quota.used}/${quota.limit}).`,
        });
      }
      const taskType = VALID_TASKS.includes(req.body?.taskType) ? req.body.taskType : 'concept_explanation';
      const response = await PharmaLabAIService.assist({
        taskType,
        prompt: String(req.body?.prompt || ''),
        context: req.body?.context ? String(req.body.context) : undefined,
        level: req.body?.level ? String(req.body.level) : settings.defaultLearningLevel,
      });
      res.json({ success: true, response, quota: { used: quota.used, limit: quota.limit } });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'AI Pharma Lab request failed.' });
    }
  });

  // --- Admin Panel → Pharma Lab Management (Strictly RBAC protected) ---
  const requireContent = requireAIPermission(['managePharmaLabContent', 'manageContent']);
  const requireSettings = requireAIPermission(['managePharmaLabSettings', 'manageSystemSettings']);

  app.get('/api/pharma-lab/admin/overview', requireContent, (_req, res) => {
    const payload = PharmaLabRepository.getBootstrap(undefined, true);
    res.json({ success: true, ...payload });
  });

  app.patch('/api/pharma-lab/admin/categories/:id', requireContent, jsonParser, (req, res) => {
    try {
      const updated = PharmaLabRepository.updateCategory(String(req.params.id), req.body || {});
      res.json({ success: true, category: updated });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Category update failed.' });
    }
  });

  app.patch('/api/pharma-lab/admin/topics/:id/status', requireContent, jsonParser, (req, res) => {
    try {
      const status = String(req.body?.status || '') as PharmaLabStatus;
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({ success: false, error: 'Invalid publication status.' });
      }
      const tier = req.body?.membershipTier === 'pro' || req.body?.membershipTier === 'free' ? req.body.membershipTier : undefined;
      const topic = PharmaLabRepository.updateTopicStatus(String(req.params.id), status, tier);
      res.json({ success: true, topic });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Topic status update failed.' });
    }
  });

  app.patch('/api/pharma-lab/admin/instruments/:id/status', requireContent, jsonParser, (req, res) => {
    try {
      const status = String(req.body?.status || '') as PharmaLabStatus;
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({ success: false, error: 'Invalid publication status.' });
      }
      const tier = req.body?.membershipTier === 'pro' || req.body?.membershipTier === 'free' ? req.body.membershipTier : undefined;
      const instrument = PharmaLabRepository.updateInstrumentStatus(String(req.params.id), status, tier);
      res.json({ success: true, instrument });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Instrument status update failed.' });
    }
  });

  app.patch('/api/pharma-lab/admin/settings', requireSettings, jsonParser, (req, res) => {
    try {
      const settings = PharmaLabRepository.updateSettings(req.body || {});
      res.json({ success: true, settings });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Settings update failed.' });
    }
  });
}
