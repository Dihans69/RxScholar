import express from 'express';
import { ResearchDrugLabRepository, ALL_RESEARCH_PROJECT_TYPES } from './researchDrugLabRepository';
import { ScientificApisService } from './scientificApisService';
import { ResearchDrugLabComputeService } from './researchDrugLabComputeService';
import { ResearchDrugLabAIService } from './researchDrugLabAIService';
import { IntegrationConfigService } from './integrationConfigService';
import type { AdminPermissionKey } from '../types/firebasePhase1';
import type { ResearchDataSourceId } from '../types/researchDrugLab';

export interface UserActor {
  uid: string;
  email?: string;
  isAdmin: boolean;
}

export function registerResearchDrugLabRoutes(
  app: express.Express,
  resolveUserActor: (req: express.Request) => Promise<UserActor>,
  requireAIPermission: (perms: AdminPermissionKey[]) => express.RequestHandler
): void {
  const jsonParser = express.json({ limit: '16mb' });

  // ====================================================
  // 1. WORKSPACE BOOTSTRAP
  // ====================================================
  app.get('/api/research-drug-lab/workspace', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const uid = actor.uid;
      const settings = ResearchDrugLabRepository.getSettings();
      const dockingRt = IntegrationConfigService.getRuntimeConfig('docking_engine');
      const admetRt = IntegrationConfigService.getRuntimeConfig('admet_engine');

      res.json({
        success: true,
        settings,
        allResearchTypes: ALL_RESEARCH_PROJECT_TYPES,
        dataSources: ResearchDrugLabRepository.listDataSources(),
        externalEngines: {
          dockingConfigured: Boolean(dockingRt.isEnabled && dockingRt.publicConfig.endpoint?.trim()),
          admetConfigured: Boolean(admetRt.isEnabled && admetRt.publicConfig.endpoint?.trim()),
          geminiConfigured: IntegrationConfigService.isGeminiAvailable(),
        },
        workspace: {
          projects: ResearchDrugLabRepository.listProjects(uid),
          collections: ResearchDrugLabRepository.listCollections(uid),
          questions: ResearchDrugLabRepository.listQuestions(uid),
          experimentalDesigns: ResearchDrugLabRepository.listDoEDesigns(uid),
          formulations: ResearchDrugLabRepository.listFormulations(uid),
          analyticalMethods: ResearchDrugLabRepository.listAnalyticalMethods(uid),
          datasets: ResearchDrugLabRepository.listDatasets(uid).map(({ allRows: _allRows, ...meta }) => meta),
          notebookEntries: ResearchDrugLabRepository.listNotebookEntries(uid),
          discoveryProjects: ResearchDrugLabRepository.listDiscoveryProjects(uid),
          savedCompounds: ResearchDrugLabRepository.listSavedCompounds(uid),
          pkpdSimulations: ResearchDrugLabRepository.listPkpdSimulations(uid),
          jobs: ResearchDrugLabRepository.listJobs(uid),
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load Research & Drug Lab workspace' });
    }
  });

  // ====================================================
  // 2. RESEARCH PROJECTS
  // ====================================================
  app.post('/api/research-drug-lab/projects', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const body = req.body || {};
      if (!body.title?.trim()) return res.status(400).json({ success: false, error: 'Project title is required.' });
      const project = ResearchDrugLabRepository.saveProject({
        ...body,
        userId: actor.uid,
      });
      res.json({ success: true, project });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save project' });
    }
  });

  app.delete('/api/research-drug-lab/projects/:id', async (req, res) => {
    const actor = await resolveUserActor(req);
    const deleted = ResearchDrugLabRepository.deleteProject(actor.uid, req.params.id);
    if (!deleted) return res.status(404).json({ success: false, error: 'Project not found' });
    res.json({ success: true });
  });

  // ====================================================
  // 3. LIVE SCIENTIFIC LITERATURE, COMPOUND, BIOINFORMATICS & UNIFIED SEARCH
  // ====================================================
  app.post('/api/research-drug-lab/literature/search', jsonParser, async (req, res) => {
    try {
      const { query, sources, limitPerSource, yearFrom } = req.body || {};
      const result = await ScientificApisService.searchLiterature({
        query: String(query || ''),
        sources,
        limitPerSource,
        yearFrom: yearFrom ? Number(yearFrom) : undefined,
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Literature search failed' });
    }
  });

  app.post('/api/research-drug-lab/literature/collections', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const body = req.body || {};
      if (!body.name?.trim()) return res.status(400).json({ success: false, error: 'Collection name is required.' });
      const collection = ResearchDrugLabRepository.saveCollection({
        ...body,
        userId: actor.uid,
        paperIds: Array.isArray(body.papers) ? body.papers.map((p: any) => p.id) : body.paperIds || [],
        papers: Array.isArray(body.papers) ? body.papers : [],
        tags: Array.isArray(body.tags) ? body.tags : [],
      });
      res.json({ success: true, collection });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save literature collection' });
    }
  });

  app.get('/api/research-drug-lab/drug/lookup', async (req, res) => {
    try {
      const q = String(req.query.q || '').trim();
      const compound = await ScientificApisService.lookupDrugOrCompound(q);
      res.json({ success: true, compound });
    } catch (err: any) {
      res.status(404).json({ success: false, error: err?.message || 'Compound lookup failed' });
    }
  });

  app.get('/api/research-drug-lab/bioinformatics/lookup', async (req, res) => {
    try {
      const q = String(req.query.q || '').trim();
      const protein = await ScientificApisService.lookupProteinTarget(q);
      res.json({ success: true, protein });
    } catch (err: any) {
      res.status(404).json({ success: false, error: err?.message || 'Protein target lookup failed' });
    }
  });

  app.post('/api/research-drug-lab/drug/interactions', jsonParser, async (req, res) => {
    try {
      const drugs = Array.isArray(req.body?.drugs) ? req.body.drugs : [];
      const analysis = await ScientificApisService.analyzeDrugSafetyAndInteractions(drugs);
      res.json({ success: true, analysis });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Drug safety analysis failed' });
    }
  });

  app.get('/api/research-drug-lab/search', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const q = String(req.query.q || '').trim();
      const results = await ScientificApisService.unifiedSearch(actor.uid, q);
      res.json({ success: true, results });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Unified search failed' });
    }
  });

  // ====================================================
  // 4. SHARED AI ASSISTANT & EVIDENCE-LINKED ANALYZERS
  // ====================================================
  app.post('/api/research-drug-lab/ai/chat', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const quota = ResearchDrugLabRepository.checkDailyQuota(actor.uid, 'ai', actor.isAdmin);
      if (!quota.allowed) {
        return res.status(429).json({ success: false, error: `Daily AI request quota reached (${quota.used}/${quota.limit}).` });
      }
      const result = await ResearchDrugLabAIService.chatWithLabAssistant({
        userId: actor.uid,
        mode: req.body?.mode || 'Research Planner',
        message: String(req.body?.message || ''),
        contextPayload: req.body?.contextPayload,
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(503).json({ success: false, error: err?.message || 'AI Assistant unavailable' });
    }
  });

  app.post('/api/research-drug-lab/ai/gap-analysis', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const quota = ResearchDrugLabRepository.checkDailyQuota(actor.uid, 'ai', actor.isAdmin);
      if (!quota.allowed) return res.status(429).json({ success: false, error: 'Daily AI quota exceeded.' });

      const result = await ResearchDrugLabAIService.analyzeResearchGaps({
        userId: actor.uid,
        topic: String(req.body?.topic || 'Pharmaceutical Research'),
        papers: Array.isArray(req.body?.papers) ? req.body.papers : [],
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Gap analysis failed' });
    }
  });

  app.post('/api/research-drug-lab/ai/question-builder', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const built = await ResearchDrugLabAIService.buildQuestionAndHypothesis({
        userId: actor.uid,
        topic: String(req.body?.topic || ''),
        framework: req.body?.framework || 'PICO',
        contextNotes: req.body?.contextNotes,
      });
      const saved = ResearchDrugLabRepository.saveQuestion({
        userId: actor.uid,
        projectId: req.body?.projectId,
        framework: req.body?.framework || 'PICO',
        topic: String(req.body?.topic || ''),
        researchQuestion: built.researchQuestion,
        nullHypothesis: built.nullHypothesis,
        alternativeHypothesis: built.alternativeHypothesis,
        variables: built.variables,
        feasibilityCheck: built.feasibilityCheck,
        status: 'draft',
      });
      res.json({ success: true, question: saved, modelUsed: built.modelUsed });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Question builder failed' });
    }
  });

  app.post('/api/research-drug-lab/ai/protein-explain', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      if (!req.body?.protein) return res.status(400).json({ success: false, error: 'Protein record required.' });
      const result = await ResearchDrugLabAIService.explainProteinAndTarget({
        userId: actor.uid,
        protein: req.body.protein,
        question: req.body?.question,
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(503).json({ success: false, error: err?.message || 'Protein AI explanation failed' });
    }
  });

  app.post('/api/research-drug-lab/ai/stat-interpret', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      if (!req.body?.result) return res.status(400).json({ success: false, error: 'Statistical test output required.' });
      const out = await ResearchDrugLabAIService.interpretStatisticalResult({
        userId: actor.uid,
        result: req.body.result,
        context: req.body?.context,
      });
      res.json({ success: true, ...out });
    } catch (err: any) {
      res.status(503).json({ success: false, error: err?.message || 'Statistical interpretation failed' });
    }
  });

  // ====================================================
  // 5. DoE MATRIX, FORMULATIONS, ANALYTICAL METHODS & VERSIONED NOTEBOOK
  // ====================================================
  app.post('/api/research-drug-lab/doe/generate', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const design = ResearchDrugLabComputeService.generateDoEMatrix({
        userId: actor.uid,
        projectId: req.body?.projectId,
        title: String(req.body?.title || 'DoE Matrix'),
        method: req.body?.method || 'Full Factorial',
        factors: Array.isArray(req.body?.factors) ? req.body.factors : [],
        responses: Array.isArray(req.body?.responses) ? req.body.responses : [],
      });
      res.json({ success: true, design });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to generate DoE matrix' });
    }
  });

  app.put('/api/research-drug-lab/doe/:id', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const existing = ResearchDrugLabRepository.listDoEDesigns(actor.uid).find((d) => d.id === req.params.id);
      if (!existing) return res.status(404).json({ success: false, error: 'DoE design not found' });
      const updated = ResearchDrugLabRepository.saveDoEDesign({ ...existing, ...req.body, id: existing.id, userId: actor.uid });
      res.json({ success: true, design: updated });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to update DoE design' });
    }
  });

  app.post('/api/research-drug-lab/formulations', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const formulation = ResearchDrugLabRepository.saveFormulation({
        ...req.body,
        userId: actor.uid,
      });
      res.json({ success: true, formulation });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save formulation' });
    }
  });

  app.post('/api/research-drug-lab/analytical-methods', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const method = ResearchDrugLabRepository.saveAnalyticalMethod({
        ...req.body,
        userId: actor.uid,
      });
      res.json({ success: true, method });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save analytical method' });
    }
  });

  app.post('/api/research-drug-lab/notebooks', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const entry = ResearchDrugLabRepository.saveNotebookEntry({
        ...req.body,
        userId: actor.uid,
        editedBy: actor.email || actor.uid,
      });
      res.json({ success: true, entry });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save lab notebook entry' });
    }
  });

  // ====================================================
  // 6. REAL DATA ANALYSIS & XLSX PARSING / EXPORT
  // ====================================================
  app.post('/api/research-drug-lab/datasets/ingest', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const { fileName, content, projectId, isBase64 } = req.body || {};
      if (!fileName || typeof content !== 'string') {
        return res.status(400).json({ success: false, error: 'fileName and file content are required.' });
      }
      const ext = String(fileName).split('.').pop()?.toLowerCase() || '';
      if (!['csv', 'tsv', 'json', 'xlsx'].includes(ext)) {
        return res.status(400).json({ success: false, error: 'Only CSV, TSV, JSON, and XLSX files are supported.' });
      }
      const dataset = await ResearchDrugLabComputeService.ingestDataset({
        userId: actor.uid,
        projectId,
        fileName: String(fileName),
        content,
        isBase64: Boolean(isBase64),
      });
      res.json({ success: true, dataset });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Dataset parsing failed' });
    }
  });

  app.post('/api/research-drug-lab/datasets/:datasetId/clean', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const dataset = ResearchDrugLabComputeService.cleanDataset(
        actor.uid,
        req.params.datasetId,
        req.body?.action || 'drop_missing'
      );
      res.json({ success: true, dataset });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Dataset cleaning failed' });
    }
  });

  app.post('/api/research-drug-lab/datasets/:datasetId/analyze', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const result = ResearchDrugLabComputeService.runStatisticalAnalysis({
        userId: actor.uid,
        datasetId: req.params.datasetId,
        testType: req.body?.testType,
        columnA: req.body?.columnA,
        columnB: req.body?.columnB,
        groupColumn: req.body?.groupColumn,
      });
      res.json({ success: true, result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Statistical test failed' });
    }
  });

  app.post('/api/research-drug-lab/datasets/:datasetId/export-xlsx', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const ds = ResearchDrugLabRepository.getDataset(actor.uid, req.params.datasetId);
      if (!ds) return res.status(404).json({ success: false, error: 'Dataset not found' });
      const buf = await ResearchDrugLabComputeService.buildXlsxBuffer(
        ds.columns.map((c) => c.name),
        ds.allRows
      );
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${ds.fileName.replace(/\.[^.]+$/, '')}.xlsx"`);
      res.send(buf);
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'XLSX export failed' });
    }
  });

  // ====================================================
  // 7. DRUG LAB PIPELINES, SIMILARITY, PK/PD & COMPUTATIONAL JOBS
  // ====================================================
  app.post('/api/research-drug-lab/drug/saved-compounds', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      if (!req.body?.compound) return res.status(400).json({ success: false, error: 'Compound payload required.' });
      const saved = ResearchDrugLabRepository.saveCompound(actor.uid, req.body.compound);
      res.json({ success: true, saved });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save compound' });
    }
  });

  app.post('/api/research-drug-lab/drug/pipelines', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const pipeline = ResearchDrugLabRepository.createDiscoveryProject({
        userId: actor.uid,
        title: String(req.body?.title || 'Drug Discovery Program'),
        therapeuticArea: String(req.body?.therapeuticArea || 'Oncology / Metabolic'),
        targetName: String(req.body?.targetName || 'Target Protein'),
        uniprotAccession: req.body?.uniprotAccession,
        pdbId: req.body?.pdbId,
        leadCompoundName: req.body?.leadCompoundName,
        leadSmiles: req.body?.leadSmiles,
      });
      res.json({ success: true, pipeline });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to create pipeline' });
    }
  });

  app.patch('/api/research-drug-lab/drug/pipelines/:projectId/stages/:stageNumber', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const updated = ResearchDrugLabRepository.updateDiscoveryProjectStage(
        actor.uid,
        req.params.projectId,
        Number(req.params.stageNumber),
        req.body || {}
      );
      if (!updated) return res.status(404).json({ success: false, error: 'Discovery pipeline not found' });
      res.json({ success: true, pipeline: updated });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Stage update failed' });
    }
  });

  app.post('/api/research-drug-lab/drug/similarity', jsonParser, (req, res) => {
    try {
      const { smilesA, smilesB } = req.body || {};
      if (!smilesA || !smilesB) return res.status(400).json({ success: false, error: 'Provide both smilesA and smilesB.' });
      const result = ResearchDrugLabComputeService.computeSmilesSimilarity(String(smilesA), String(smilesB));
      res.json({ success: true, result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Similarity computation failed' });
    }
  });

  app.post('/api/research-drug-lab/drug/pkpd', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const result = ResearchDrugLabComputeService.runPkPdSimulation(req.body?.parameters);
      let savedRecord = null;
      if (req.body?.save) {
        savedRecord = ResearchDrugLabRepository.savePkpdSimulation(
          actor.uid,
          String(req.body?.title || 'PK/PD Educational Simulation'),
          result
        );
      }
      res.json({ success: true, result, savedRecord });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'PK/PD simulation failed' });
    }
  });

  app.post('/api/research-drug-lab/jobs/docking', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const quota = ResearchDrugLabRepository.checkDailyQuota(actor.uid, 'compute', actor.isAdmin);
      if (!quota.allowed) return res.status(429).json({ success: false, error: 'Daily computational job quota exceeded.' });

      const job = await ResearchDrugLabComputeService.dispatchDockingJob({
        userId: actor.uid,
        projectId: req.body?.projectId,
        targetPdbId: String(req.body?.targetPdbId || ''),
        ligandSmiles: String(req.body?.ligandSmiles || ''),
        ligandName: String(req.body?.ligandName || 'Ligand'),
        gridCenter: req.body?.gridCenter,
        boxSize: req.body?.boxSize,
      });
      res.json({ success: true, job });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Docking job dispatch failed' });
    }
  });

  app.post('/api/research-drug-lab/jobs/admet', jsonParser, async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const quota = ResearchDrugLabRepository.checkDailyQuota(actor.uid, 'compute', actor.isAdmin);
      if (!quota.allowed) return res.status(429).json({ success: false, error: 'Daily computational job quota exceeded.' });

      const job = await ResearchDrugLabComputeService.dispatchAdmetJob({
        userId: actor.uid,
        projectId: req.body?.projectId,
        compoundName: String(req.body?.compoundName || 'Compound'),
        smiles: String(req.body?.smiles || ''),
      });
      res.json({ success: true, job });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'ADMET job dispatch failed' });
    }
  });

  app.post('/api/research-drug-lab/jobs/:jobId/cancel', async (req, res) => {
    const actor = await resolveUserActor(req);
    const job = ResearchDrugLabRepository.cancelJob(actor.uid, req.params.jobId);
    if (!job) return res.status(404).json({ success: false, error: 'Job not found' });
    res.json({ success: true, job });
  });

  // ====================================================
  // 8. ADMIN CMS ROUTES FOR RESEARCH & DRUG LAB
  // ====================================================
  app.get(
    '/api/admin/research-drug-lab/overview',
    requireAIPermission(['manageResearchLab', 'manageDrugLab', 'manageDrugDataSources', 'manageComputationalServices', 'manageResearchContent', 'manageResearchSettings']),
    (_req, res) => {
      const dockingRt = IntegrationConfigService.getRuntimeConfig('docking_engine');
      const admetRt = IntegrationConfigService.getRuntimeConfig('admet_engine');
      res.json({
        success: true,
        settings: ResearchDrugLabRepository.getSettings(),
        allResearchTypes: ALL_RESEARCH_PROJECT_TYPES,
        dataSources: ResearchDrugLabRepository.listDataSources(),
        prompts: ResearchDrugLabRepository.listPrompts(),
        analytics: ResearchDrugLabRepository.getAnalyticsSummary(),
        auditLogs: ResearchDrugLabRepository.listAuditLogs().slice(0, 100),
        externalEngines: {
          dockingEndpoint: dockingRt.publicConfig.endpoint || '',
          dockingEnabled: dockingRt.isEnabled,
          admetEndpoint: admetRt.publicConfig.endpoint || '',
          admetEnabled: admetRt.isEnabled,
          geminiEnabled: IntegrationConfigService.isGeminiAvailable(),
        },
      });
    }
  );

  app.put(
    '/api/admin/research-drug-lab/settings',
    requireAIPermission(['manageResearchSettings', 'manageResearchLab', 'manageDrugLab']),
    jsonParser,
    (req, res) => {
      const actor = (req as any).aiActor;
      const settings = ResearchDrugLabRepository.updateSettings(
        req.body || {},
        actor?.uid || 'admin',
        actor?.email || 'admin@rxscholar.edu'
      );
      res.json({ success: true, settings });
    }
  );

  app.put(
    '/api/admin/research-drug-lab/data-sources/:sourceId',
    requireAIPermission(['manageDrugDataSources', 'manageResearchSettings']),
    jsonParser,
    (req, res) => {
      const actor = (req as any).aiActor;
      const updated = ResearchDrugLabRepository.updateDataSource(
        req.params.sourceId as ResearchDataSourceId,
        req.body || {},
        actor?.uid || 'admin',
        actor?.email || 'admin@rxscholar.edu'
      );
      if (!updated) return res.status(404).json({ success: false, error: 'Data source not found' });
      res.json({ success: true, dataSource: updated });
    }
  );

  app.put(
    '/api/admin/research-drug-lab/prompts/:promptId',
    requireAIPermission(['manageResearchContent', 'manageResearchSettings', 'manageAIPrompts']),
    jsonParser,
    (req, res) => {
      const actor = (req as any).aiActor;
      const updated = ResearchDrugLabRepository.updatePrompt(
        req.params.promptId,
        req.body || {},
        actor?.uid || 'admin',
        actor?.email || 'admin@rxscholar.edu'
      );
      if (!updated) return res.status(404).json({ success: false, error: 'Prompt not found' });
      res.json({ success: true, prompt: updated });
    }
  );
}
