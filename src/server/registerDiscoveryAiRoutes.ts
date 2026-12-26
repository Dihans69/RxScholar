import express from 'express';
import { DiscoveryScientificService, analyzeProteinSequence } from './discoveryScientificService';
import { DiscoveryAiRepository } from './discoveryAiRepository';
import { DiscoveryAiService } from './discoveryAiService';
import { DuplicateDetectionService } from './duplicateDetectionService';
import { IntegrationConfigService } from './integrationConfigService';
import type { AdminPermissionKey } from '../types/firebasePhase1';
import type { UserActor } from './registerResearchDrugLabRoutes';
import type { DiscoveryComputeProviderId } from '../types/discoveryAi';

function isAuthedActor(actor: UserActor): boolean {
  return Boolean(actor.uid && !actor.uid.startsWith('guest_'));
}

export function registerDiscoveryAiRoutes(
  app: express.Express,
  resolveUserActor: (req: express.Request) => Promise<UserActor>,
  requireAIPermission: (perms: AdminPermissionKey[]) => express.RequestHandler
): void {
  const jsonParser = express.json({ limit: '16mb' });

  // ====================================================
  // 1. BOOTSTRAP & TOOL STATUS
  // ====================================================
  app.get('/api/discovery-ai/bootstrap', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const authed = isAuthedActor(actor);
      const settings = DiscoveryAiRepository.getSettings();
      const toolsStatus = DiscoveryAiService.getToolsStatus();

      res.json({
        success: true,
        isAuthenticated: authed,
        geminiConfigured: IntegrationConfigService.isGeminiAvailable(),
        settings: {
          discoveryEnabled: settings.discoveryEnabled,
          freeTierMonthlyJobs: settings.freeTierMonthlyJobs,
          proTierMonthlyJobs: settings.proTierMonthlyJobs,
          defaultAgentModel: settings.defaultAgentModel,
          enabledDatabases: settings.enabledDatabases,
          toolTierAccess: settings.toolTierAccess,
        },
        toolsStatus,
        workspace: {
          projects: authed ? DiscoveryAiRepository.listProjects(actor.uid) : [],
          proteins: authed ? DiscoveryAiRepository.listProteins(actor.uid) : [],
          compounds: authed ? DiscoveryAiRepository.listCompounds(actor.uid) : [],
          jobs: authed ? DiscoveryAiRepository.listJobs(actor.uid) : [],
          workflows: DiscoveryAiRepository.listWorkflows(authed ? actor.uid : 'system'),
          workflowRuns: authed ? DiscoveryAiRepository.listWorkflowRuns(actor.uid) : [],
          agentSessions: authed ? DiscoveryAiRepository.listAgentSessions(actor.uid) : [],
          leadOptimizations: authed ? DiscoveryAiRepository.listLeadOptimizations(actor.uid) : [],
          reports: authed ? DiscoveryAiRepository.listReports(actor.uid) : [],
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load Discovery AI workspace.' });
    }
  });

  app.get('/api/discovery-ai/tools/status', (_req, res) => {
    res.json({
      success: true,
      geminiConfigured: IntegrationConfigService.isGeminiAvailable(),
      tools: DiscoveryAiService.getToolsStatus(),
    });
  });

  // ====================================================
  // 2. LIVE SCIENTIFIC DATABASE & DETERMINISTIC ANALYSIS
  // ====================================================
  app.post('/api/discovery-ai/proteins/lookup', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const { query, projectId, save } = req.body || {};
      const result = await DiscoveryScientificService.lookupProteinFull(String(query || ''), actor.uid, projectId);
      if (save && isAuthedActor(actor)) {
        DiscoveryAiRepository.saveProtein(result.protein);
      }
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Protein lookup failed.' });
    }
  });

  app.post('/api/discovery-ai/proteins/analyze-sequence', jsonParser, (req, res) => {
    try {
      const { sequence } = req.body || {};
      const analysis = analyzeProteinSequence(String(sequence || ''));
      res.json({ success: true, analysis });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Sequence analysis failed.' });
    }
  });

  app.post('/api/discovery-ai/structures/fetch', jsonParser, async (req, res) => {
    try {
      const { source, id, format } = req.body || {};
      if (source !== 'rcsb' && source !== 'alphafold') {
        return res.status(400).json({ success: false, error: 'Source must be "rcsb" or "alphafold".' });
      }
      const data = await DiscoveryScientificService.fetchStructureText({
        source,
        id: String(id || ''),
        format: format === 'cif' ? 'cif' : 'pdb',
      });
      res.json({ success: true, ...data });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to fetch 3D structure file.' });
    }
  });

  app.post('/api/discovery-ai/compounds/lookup', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const { query, projectId, save } = req.body || {};
      const result = await DiscoveryScientificService.lookupCompoundFull(String(query || ''), actor.uid, projectId);
      if (save && isAuthedActor(actor)) {
        DiscoveryAiRepository.saveCompound(result.compound);
      }
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Compound lookup failed.' });
    }
  });

  app.post('/api/discovery-ai/compounds/similarity', jsonParser, (req, res) => {
    try {
      const { smilesA, smilesB } = req.body || {};
      if (!smilesA || !smilesB) {
        return res.status(400).json({ success: false, error: 'Both smilesA and smilesB are required.' });
      }
      const result = DiscoveryScientificService.computeCompoundSimilarity(String(smilesA), String(smilesB));
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Similarity calculation failed.' });
    }
  });

  app.post('/api/discovery-ai/dti/search', jsonParser, async (req, res) => {
    try {
      const { query } = req.body || {};
      const result = await DiscoveryScientificService.searchDrugTargetInteractions(String(query || ''));
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'DTI search failed.' });
    }
  });

  app.post('/api/discovery-ai/natural-products/search', jsonParser, async (req, res) => {
    try {
      const { query } = req.body || {};
      const result = await DiscoveryScientificService.searchNaturalProducts(String(query || ''));
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Natural product search failed.' });
    }
  });

  app.post('/api/discovery-ai/literature/search', jsonParser, async (req, res) => {
    try {
      const { query, limitPerSource } = req.body || {};
      const result = await DiscoveryScientificService.searchLiterature(String(query || ''), Number(limitPerSource) || 5);
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Literature search failed.' });
    }
  });

  // ====================================================
  // 3. AUTH-REQUIRED PROJECTS, SAVED RECORDS, LEAD OPT, JOBS, WORKFLOWS, AGENT, REPORTS
  // ====================================================
  app.post('/api/discovery-ai/projects', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Sign in to create or update Discovery AI projects.' });
      if (!req.body?.title?.trim()) return res.status(400).json({ success: false, error: 'Project title is required.' });
      const project = DiscoveryAiRepository.saveProject({ ...req.body, userId: actor.uid });
      res.json({ success: true, project });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save project.' });
    }
  });

  app.delete('/api/discovery-ai/projects/:id', async (req, res) => {
    const actor = await resolveUserActor(req);
    if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Authentication required.' });
    const deleted = DiscoveryAiRepository.deleteProject(actor.uid, req.params.id);
    if (!deleted) return res.status(404).json({ success: false, error: 'Project not found.' });
    res.json({ success: true });
  });

  app.post('/api/discovery-ai/proteins/save', jsonParser, async (req, res) => {
    const actor = await resolveUserActor(req);
    if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Sign in to save proteins.' });
    if (!req.body?.protein?.uniprotAccession) return res.status(400).json({ success: false, error: 'Valid protein record required.' });
    const saved = DiscoveryAiRepository.saveProtein({ ...req.body.protein, userId: actor.uid });
    res.json({ success: true, protein: saved });
  });

  app.post('/api/discovery-ai/compounds/save', jsonParser, async (req, res) => {
    const actor = await resolveUserActor(req);
    if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Sign in to save compounds.' });
    if (!req.body?.compound?.name) return res.status(400).json({ success: false, error: 'Valid compound record required.' });
    const saved = DiscoveryAiRepository.saveCompound({ ...req.body.compound, userId: actor.uid });
    res.json({ success: true, compound: saved });
  });

  app.post('/api/discovery-ai/lead-opt', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Sign in to save lead optimization records.' });
      const { parentName, parentSmiles, analogueName, analogueSmiles, modificationNote, projectId } = req.body || {};
      if (!parentSmiles || !analogueSmiles) {
        return res.status(400).json({ success: false, error: 'Both parentSmiles and analogueSmiles are required.' });
      }
      const sim = DiscoveryScientificService.computeCompoundSimilarity(String(parentSmiles), String(analogueSmiles));
      const rec = DiscoveryAiRepository.saveLeadOptimization({
        id: `dlo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        userId: actor.uid,
        projectId,
        parentName: String(parentName || 'Parent Lead'),
        parentSmiles: String(parentSmiles).trim(),
        analogueName: String(analogueName || 'Analogue'),
        analogueSmiles: String(analogueSmiles).trim(),
        modificationNote: String(modificationNote || ''),
        tanimotoSimilarity: sim.tanimotoScore,
        descriptorDelta: { sharedFeaturesCount: sim.sharedFeaturesCount, totalUnionFeatures: sim.totalUnionFeatures },
        validationStatus: DiscoveryAiService.getToolsStatus().find((t) => t.providerId === 'lead_optimization_engine')?.configured
          ? 'format_checked'
          : 'external_rdkit_required',
        evidenceCategory: 'computational_prediction',
        createdAt: new Date().toISOString(),
      });
      res.json({ success: true, record: rec, similarity: sim });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Lead optimization failed.' });
    }
  });

  // Compute Jobs (Honest configuration_required gate when worker is absent)
  app.get('/api/discovery-ai/jobs', async (req, res) => {
    const actor = await resolveUserActor(req);
    if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Authentication required.' });
    res.json({ success: true, jobs: DiscoveryAiRepository.listJobs(actor.uid) });
  });

  app.post('/api/discovery-ai/jobs', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Sign in to submit compute jobs.' });
      const { providerId, jobType, title, inputSummary, parameters, projectId, idempotencyKey } = req.body || {};
      if (!providerId || !jobType || !title) {
        return res.status(400).json({ success: false, error: 'providerId, jobType, and title are required.' });
      }
      const job = await DiscoveryAiService.dispatchComputeJob({
        userId: actor.uid,
        projectId,
        providerId: providerId as DiscoveryComputeProviderId,
        jobType,
        title: String(title),
        inputSummary: inputSummary || {},
        parameters: parameters || {},
        idempotencyKey: idempotencyKey ? String(idempotencyKey) : undefined,
      });
      res.json({ success: true, job });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Job submission failed.' });
    }
  });

  app.post('/api/discovery-ai/jobs/:id/cancel', async (req, res) => {
    const actor = await resolveUserActor(req);
    if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Authentication required.' });
    const job = DiscoveryAiRepository.listJobs(actor.uid).find((j) => j.id === req.params.id);
    if (!job) return res.status(404).json({ success: false, error: 'Job not found.' });
    if (job.status === 'completed' || job.status === 'cancelled') {
      return res.json({ success: true, job });
    }
    job.status = 'cancelled';
    job.updatedAt = new Date().toISOString();
    DiscoveryAiRepository.saveJob(job);
    res.json({ success: true, job });
  });

  // Workflows
  app.get('/api/discovery-ai/workflows', async (req, res) => {
    const actor = await resolveUserActor(req);
    res.json({
      success: true,
      workflows: DiscoveryAiRepository.listWorkflows(isAuthedActor(actor) ? actor.uid : 'system'),
      runs: isAuthedActor(actor) ? DiscoveryAiRepository.listWorkflowRuns(actor.uid) : [],
    });
  });

  app.post('/api/discovery-ai/workflows', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Sign in to save workflows.' });
      const { name, nodes, edges, description, projectId, id } = req.body || {};
      if (!name?.trim() || !Array.isArray(nodes) || !Array.isArray(edges)) {
        return res.status(400).json({ success: false, error: 'Workflow name, nodes, and edges are required.' });
      }
      const workflow = DiscoveryAiRepository.saveWorkflow({ id, userId: actor.uid, projectId, name, description, nodes, edges });
      res.json({ success: true, workflow });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save workflow.' });
    }
  });

  app.delete('/api/discovery-ai/workflows/:id', async (req, res) => {
    const actor = await resolveUserActor(req);
    if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Authentication required.' });
    const ok = DiscoveryAiRepository.deleteWorkflow(actor.uid, req.params.id);
    if (!ok) return res.status(404).json({ success: false, error: 'Workflow not found (templates cannot be deleted).' });
    res.json({ success: true });
  });

  app.post('/api/discovery-ai/workflows/validate', jsonParser, (req, res) => {
    const { nodes, edges } = req.body || {};
    const result = DiscoveryAiService.validateWorkflow({
      nodes: Array.isArray(nodes) ? nodes : [],
      edges: Array.isArray(edges) ? edges : [],
    });
    res.json({ success: true, ...result });
  });

  app.post('/api/discovery-ai/workflows/:id/execute', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Sign in to execute workflows.' });
      const wf = DiscoveryAiRepository.getWorkflow(actor.uid, req.params.id);
      if (!wf) return res.status(404).json({ success: false, error: 'Workflow not found.' });
      const run = await DiscoveryAiService.executeWorkflow(wf, actor.uid, req.body?.projectId || wf.projectId);
      res.json({ success: true, run });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Workflow execution failed.' });
    }
  });

  // Discovery Agent (Gemini Interactions API + Live Grounding)
  app.get('/api/discovery-ai/agent/sessions', async (req, res) => {
    const actor = await resolveUserActor(req);
    if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Authentication required.' });
    res.json({ success: true, sessions: DiscoveryAiRepository.listAgentSessions(actor.uid) });
  });

  app.post('/api/discovery-ai/agent/chat', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Sign in to use the Discovery Agent.' });
      const { message, sessionId, projectId, targetHint, compoundHint } = req.body || {};
      const result = await DiscoveryAiService.runDiscoveryAgent({
        userId: actor.uid,
        sessionId,
        projectId,
        message: String(message || ''),
        targetHint,
        compoundHint,
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Discovery Agent request failed.' });
    }
  });

  // Reports
  app.get('/api/discovery-ai/reports', async (req, res) => {
    const actor = await resolveUserActor(req);
    if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Authentication required.' });
    res.json({ success: true, reports: DiscoveryAiRepository.listReports(actor.uid) });
  });

  app.post('/api/discovery-ai/reports', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Sign in to generate reports.' });
      if (!req.body?.title?.trim() || !req.body?.objective?.trim()) {
        return res.status(400).json({ success: false, error: 'Report title and objective are required.' });
      }
      const report = await DiscoveryAiService.generateDiscoveryReport({
        userId: actor.uid,
        projectId: req.body.projectId,
        title: String(req.body.title),
        objective: String(req.body.objective),
        background: req.body.background,
        targetSummary: req.body.targetSummary,
        methodology: req.body.methodology,
        comparativeAnalysis: req.body.comparativeAnalysis,
        references: Array.isArray(req.body.references) ? req.body.references : [],
        idempotencyKey: req.body.idempotencyKey,
      });
      res.json({ success: true, report });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Report generation failed.' });
    }
  });

  // ====================================================
  // 4. GLOBAL DUPLICATE DETECTION ROUTES (OWNER-SCOPED & PRIVACY-SAFE)
  // ====================================================
  app.post('/api/duplicates/check-file', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Sign in to check file duplicates.' });
      const { sha256, filename, sizeBytes } = req.body || {};
      const result = DuplicateDetectionService.checkFileDuplicate({
        ownerId: actor.uid,
        sha256: String(sha256 || ''),
        filename: String(filename || 'unnamed'),
        sizeBytes: Number(sizeBytes) || 0,
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Duplicate check failed.' });
    }
  });

  app.post('/api/duplicates/register-file', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Sign in to register files.' });
      const { sha256, originalFilename, sizeBytes, mimeType, storagePath, sourceModule, allowNewVersion, parentFileId, note } = req.body || {};
      const outcome = await DuplicateDetectionService.registerFileAtomic({
        ownerId: actor.uid,
        sha256: String(sha256 || ''),
        originalFilename: String(originalFilename || 'unnamed'),
        sizeBytes: Number(sizeBytes) || 0,
        mimeType: String(mimeType || 'application/octet-stream'),
        storagePath: String(storagePath || 'user-library'),
        sourceModule: String(sourceModule || 'general'),
        allowNewVersion: Boolean(allowNewVersion),
        parentFileId,
        note,
      });
      if (outcome.duplicate.isDuplicate && !allowNewVersion) {
        return res.status(409).json({ success: false, duplicate: outcome.duplicate, error: outcome.duplicate.message });
      }
      res.json({ success: true, ...outcome });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'File registration failed.' });
    }
  });

  app.get('/api/duplicates/my-files', async (req, res) => {
    const actor = await resolveUserActor(req);
    if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Authentication required.' });
    res.json({ success: true, files: DuplicateDetectionService.listUserFiles(actor.uid) });
  });

  app.post('/api/duplicates/check-paper', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const outcome = await DuplicateDetectionService.checkAndRegisterPaper({
        ownerId: actor.uid,
        canonicalPaperId: String(req.body?.canonicalPaperId || `paper_${Date.now()}`),
        title: String(req.body?.title || ''),
        authors: req.body?.authors,
        year: req.body?.year,
        doi: req.body?.doi,
        pmid: req.body?.pmid,
        pmcid: req.body?.pmcid,
        externalIds: req.body?.externalIds,
        sha256: req.body?.sha256,
        publicationVersion: req.body?.publicationVersion,
        source: String(req.body?.source || 'manual'),
      });
      res.json({ success: true, ...outcome });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Paper duplicate check failed.' });
    }
  });

  app.post('/api/duplicates/check-compound', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const outcome = await DuplicateDetectionService.checkAndRegisterCompound({
        actorId: actor.uid,
        name: String(req.body?.name || 'Unnamed compound'),
        pubchemCid: req.body?.pubchemCid,
        chemblId: req.body?.chemblId,
        inchiKey: req.body?.inchiKey,
        canonicalSmiles: req.body?.canonicalSmiles,
        source: String(req.body?.source || 'manual'),
      });
      res.json({ success: true, ...outcome });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Compound check failed.' });
    }
  });

  app.post('/api/duplicates/check-protein', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      if (!isAuthedActor(actor)) return res.status(401).json({ success: false, error: 'Authentication required.' });
      const outcome = await DuplicateDetectionService.checkAndRegisterProtein({
        actorId: actor.uid,
        proteinName: String(req.body?.proteinName || 'Unnamed protein'),
        uniprotAccession: req.body?.uniprotAccession,
        isoform: req.body?.isoform,
        pdbId: req.body?.pdbId,
        chain: req.body?.chain,
        organism: req.body?.organism,
        sequenceHash: req.body?.sequenceHash,
        structureHash: req.body?.structureHash,
      });
      res.json({ success: true, ...outcome });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Protein check failed.' });
    }
  });

  // ====================================================
  // 5. ADMIN DISCOVERY AI MANAGER
  // ====================================================
  app.get('/api/admin/discovery-ai/overview', requireAIPermission(['manageDiscoveryAI', 'manageDiscoveryProviders']), (_req, res) => {
    res.json({
      success: true,
      settings: DiscoveryAiRepository.getSettings(),
      tools: DiscoveryAiService.getToolsStatus(),
      geminiConfigured: IntegrationConfigService.isGeminiAvailable(),
      stats: DiscoveryAiRepository.getAdminStats(),
    });
  });

  app.put('/api/admin/discovery-ai/settings', jsonParser, requireAIPermission(['manageDiscoveryAI']), async (req, res) => {
    const actor = await resolveUserActor(req);
    const updated = DiscoveryAiRepository.updateSettings(req.body || {}, actor.uid);
    res.json({ success: true, settings: updated });
  });

  app.post('/api/admin/discovery-ai/tools/:providerId/test', requireAIPermission(['manageDiscoveryProviders', 'manageDiscoveryAI']), async (req, res) => {
    try {
      const result = await DiscoveryAiService.testToolProvider(req.params.providerId as DiscoveryComputeProviderId);
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Provider test failed.' });
    }
  });

  // ====================================================
  // 6. ADMIN DATA INTEGRITY & DUPLICATE MANAGER
  // ====================================================
  app.get('/api/admin/data-integrity/overview', requireAIPermission(['manageDataIntegrity', 'reviewDuplicateRecords']), (_req, res) => {
    res.json({ success: true, overview: DuplicateDetectionService.getAdminOverview() });
  });

  app.put('/api/admin/data-integrity/policies', jsonParser, requireAIPermission(['manageDataIntegrity']), async (req, res) => {
    const actor = await resolveUserActor(req);
    const policies = DuplicateDetectionService.updatePolicies(req.body || {}, actor.uid);
    res.json({ success: true, policies });
  });

  app.post('/api/admin/data-integrity/reviews/:id/resolve', jsonParser, requireAIPermission(['reviewDuplicateRecords', 'manageDataIntegrity']), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const decision = req.body?.decision === 'merge' ? 'merge' : 'keep_separate';
      const item = await DuplicateDetectionService.resolveReview(req.params.id, decision, actor.uid);
      res.json({ success: true, item });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to resolve duplicate review.' });
    }
  });

  app.post('/api/admin/data-integrity/merges/:mergeId/restore', requireAIPermission(['manageDataIntegrity']), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const entry = await DuplicateDetectionService.restoreMerge(req.params.mergeId, actor.uid);
      res.json({ success: true, entry });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to restore merge.' });
    }
  });
}
