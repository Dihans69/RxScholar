import express from 'express';
import fs from 'node:fs';
import { IntegrationConfigService } from './integrationConfigService';
import type { AdminPermissionKey } from '../types/firebasePhase1';
import type { UserActor } from './registerResearchDrugLabRoutes';
import {
  discoverOpenAccessLocations,
  executeUnifiedLiteratureSearch,
  resolveIdentifier,
} from './literatureSearchService';
import {
  LiteratureError,
  LiteratureRepository,
  RISK_OF_BIAS_TOOLS,
  computePRISMACounts,
} from './literatureRepository';
import { LiteratureAIService } from './literatureAIService';
import { DuplicateDetectionService, sha256Hex } from './duplicateDetectionService';
import type { LiteratureSearchFilters } from '../types/literatureCenter';

export function registerLiteratureCenterRoutes(
  app: express.Express,
  resolveUserActor: (req: express.Request) => Promise<UserActor>,
  _requireAIPermission: (perms: AdminPermissionKey[]) => express.RequestHandler
): void {
  const jsonParser = express.json({ limit: '25mb' });

  const resolveActor = async (req: express.Request) => {
    const base = await resolveUserActor(req);
    const isAuthed = !base.uid.startsWith('guest_');
    let manageLiteratureProviders = base.isAdmin;
    let manageLiteratureSettings = base.isAdmin;
    let reviewLiteratureDuplicates = base.isAdmin;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      const verified = await IntegrationConfigService.verifyFirebaseIdToken(token);
      if (verified) {
        const p = verified.permissions || {};
        manageLiteratureProviders = verified.superAdmin || Boolean(p.manageLiteratureProviders) || Boolean(p.manageIntegrations);
        manageLiteratureSettings = verified.superAdmin || Boolean(p.manageLiteratureSettings) || Boolean(p.manageSystemSettings);
        reviewLiteratureDuplicates = verified.superAdmin || Boolean(p.reviewLiteratureDuplicates) || Boolean(p.manageResearch);
      }
    }

    return {
      ...base,
      isAuthed,
      manageLiteratureProviders,
      manageLiteratureSettings,
      reviewLiteratureDuplicates,
    };
  };

  const handleErr = (res: express.Response, err: unknown) => {
    if (err instanceof LiteratureError) {
      return res.status(err.status).json({ success: false, error: err.message });
    }
    const msg = err instanceof Error ? err.message : 'Unexpected server error';
    return res.status(500).json({ success: false, error: msg });
  };

  // GET /api/literature/bootstrap
  app.get('/api/literature/bootstrap', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      const data = LiteratureRepository.getUserBootstrap(actor.uid);
      res.json({
        success: true,
        ...data,
        riskOfBiasTools: RISK_OF_BIAS_TOOLS,
        permissions: {
          manageLiteratureProviders: actor.manageLiteratureProviders,
          manageLiteratureSettings: actor.manageLiteratureSettings,
          reviewLiteratureDuplicates: actor.reviewLiteratureDuplicates,
        },
      });
    } catch (e) {
      handleErr(res, e);
    }
  });

  // POST /api/literature/search (public multi-database live search)
  app.post('/api/literature/search', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      const body = req.body || {};
      const filters: LiteratureSearchFilters = {
        query: String(body.query || '').trim(),
        mode: body.mode || 'basic',
        providers: Array.isArray(body.providers) ? body.providers : ['pubmed', 'europepmc', 'openalex', 'crossref'],
        yearFrom: body.yearFrom ? Number(body.yearFrom) : undefined,
        yearTo: body.yearTo ? Number(body.yearTo) : undefined,
        author: body.author ? String(body.author).trim() : undefined,
        journal: body.journal ? String(body.journal).trim() : undefined,
        publicationType: body.publicationType ? String(body.publicationType) : undefined,
        openAccessOnly: Boolean(body.openAccessOnly),
        language: body.language ? String(body.language) : undefined,
        studyDesign: body.studyDesign ? String(body.studyDesign) : undefined,
        species: body.species ? String(body.species) : undefined,
        trialPhase: body.trialPhase ? String(body.trialPhase) : undefined,
        sortBy: body.sortBy || 'relevance',
        page: Math.max(1, Number(body.page) || 1),
        pageSize: Math.min(25, Math.max(5, Number(body.pageSize) || 12)),
      };
      const { providers } = LiteratureRepository.getState();
      const { response, duplicates } = await executeUnifiedLiteratureSearch(filters, providers);
      LiteratureRepository.recordSearchMetrics(
        actor.isAuthed ? actor.uid : null,
        filters.query,
        filters.mode,
        filters.providers,
        response.returnedCount,
        response.providerStatus,
        duplicates
      );
      res.json({ success: true, ...response });
    } catch (e) {
      handleErr(res, e);
    }
  });

  // GET /api/literature/resolve?id=...
  app.get('/api/literature/resolve', async (req, res) => {
    try {
      const rawId = String(req.query.id || '').trim();
      if (!rawId) return res.status(400).json({ success: false, error: 'Identifier (DOI, PMID, or NCT) is required.' });
      const paper = await resolveIdentifier(rawId);
      if (!paper) return res.status(404).json({ success: false, error: `No verified record found for identifier "${rawId}".` });
      res.json({ success: true, paper });
    } catch (e) {
      handleErr(res, e);
    }
  });

  // POST /api/literature/fulltext/discover
  app.post('/api/literature/fulltext/discover', jsonParser, async (req, res) => {
    try {
      const { doi, pmid, pmcId } = req.body || {};
      const locations = await discoverOpenAccessLocations({ doi, pmid, pmcId });
      res.json({ success: true, locations });
    } catch (e) {
      handleErr(res, e);
    }
  });

  // ---- Personal Library (Auth Required) ----
  app.post('/api/literature/library', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Sign in to save papers to your library.' });
      if (!req.body?.paper?.id || !req.body?.paper?.title) {
        return res.status(400).json({ success: false, error: 'Valid paper payload required.' });
      }
      const p = req.body.paper;
      const dupCheck = await DuplicateDetectionService.checkAndRegisterPaper({
        ownerId: actor.uid,
        canonicalPaperId: String(p.id),
        title: String(p.title),
        authors: p.authors,
        year: p.year,
        doi: p.doi,
        pmid: p.pmid,
        pmcid: p.pmcId || p.pmcid,
        source: String(p.source || 'Literature Center'),
      });
      const entry = LiteratureRepository.savePaperToLibrary(
        actor.uid,
        p,
        Array.isArray(req.body.collectionIds) ? req.body.collectionIds : []
      );
      res.json({ success: true, entry, duplicate: dupCheck.duplicate });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.patch('/api/literature/library/:paperId', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      const entry = LiteratureRepository.updateLibraryEntry(actor.uid, req.params.paperId, req.body || {});
      res.json({ success: true, entry });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.delete('/api/literature/library/:paperId', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      LiteratureRepository.removeLibraryEntry(actor.uid, req.params.paperId);
      res.json({ success: true });
    } catch (e) {
      handleErr(res, e);
    }
  });

  // ---- Private PDF Upload & Stream ----
  app.post('/api/literature/library/:paperId/pdf', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Sign in to upload personal PDFs.' });
      const { fileName, base64Data, extractedText, pageCount, allowNewVersion } = req.body || {};
      if (!fileName || !base64Data) {
        return res.status(400).json({ success: false, error: 'fileName and base64Data are required.' });
      }
      const rawB64 = String(base64Data).includes(',') ? String(base64Data).split(',')[1] : String(base64Data);
      const buffer = Buffer.from(rawB64, 'base64');
      const fileHash = sha256Hex(buffer);
      const reg = await DuplicateDetectionService.registerFileAtomic({
        ownerId: actor.uid,
        sha256: fileHash,
        originalFilename: String(fileName),
        sizeBytes: buffer.length,
        mimeType: 'application/pdf',
        storagePath: `literature/${req.params.paperId}`,
        sourceModule: 'Literature Center',
        allowNewVersion: Boolean(allowNewVersion),
      });
      if (reg.duplicate.isDuplicate && !allowNewVersion) {
        return res.status(409).json({
          success: false,
          duplicate: reg.duplicate,
          error: reg.duplicate.message,
        });
      }
      const entry = LiteratureRepository.saveUploadedPdf(
        actor.uid,
        req.params.paperId,
        String(fileName),
        String(base64Data),
        String(extractedText || ''),
        typeof pageCount === 'number' ? pageCount : null
      );
      res.json({ success: true, entry, fileRegistry: reg.record, sha256: fileHash });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.get('/api/literature/library/:paperId/pdf', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      const info = LiteratureRepository.getUserPdfFilePath(actor.uid, req.params.paperId);
      if (!info) return res.status(404).json({ success: false, error: 'PDF not found for this paper.' });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(info.fileName)}"`);
      fs.createReadStream(info.path).pipe(res);
    } catch (e) {
      handleErr(res, e);
    }
  });

  // ---- Collections ----
  app.post('/api/literature/collections', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!req.body?.name?.trim()) return res.status(400).json({ success: false, error: 'Collection name required.' });
      const collection = LiteratureRepository.createCollection(actor.uid, req.body);
      res.json({ success: true, collection });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.delete('/api/literature/collections/:id', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      LiteratureRepository.deleteCollection(actor.uid, req.params.id);
      res.json({ success: true });
    } catch (e) {
      handleErr(res, e);
    }
  });

  // ---- Annotations & Reading Progress ----
  app.get('/api/literature/annotations/:paperId', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      const items = LiteratureRepository.getAnnotations(actor.uid, req.params.paperId);
      res.json({ success: true, items });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/literature/annotations', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      const annotation = LiteratureRepository.addAnnotation(actor.uid, req.body || {});
      res.json({ success: true, annotation });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.delete('/api/literature/annotations/:id', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      LiteratureRepository.deleteAnnotation(actor.uid, req.params.id);
      res.json({ success: true });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.put('/api/literature/progress/:paperId', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      const progress = LiteratureRepository.updateReadingProgress(actor.uid, req.params.paperId, req.body || {});
      res.json({ success: true, progress });
    } catch (e) {
      handleErr(res, e);
    }
  });

  // ---- AI Paper Analyzer, Q&A, Comparison & Review Synthesis ----
  app.post('/api/literature/ai/analyze', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Sign in to run AI paper analysis.' });
      const { paper, fullTextExcerpt } = req.body || {};
      if (!paper?.id || !paper?.title) return res.status(400).json({ success: false, error: 'Paper object required.' });
      const raw = await LiteratureAIService.analyzePaper(actor.uid, paper, fullTextExcerpt);
      const saved = LiteratureRepository.saveAIAnalysis(raw);
      res.json({ success: true, analysis: saved });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.get('/api/literature/ai/analyses/:paperId', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      const items = LiteratureRepository.getPaperAnalyses(actor.uid, req.params.paperId);
      res.json({ success: true, items });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/literature/ai/ask', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Sign in to ask paper questions.' });
      const { paper, question, fullTextExcerpt } = req.body || {};
      if (!paper?.title || !question?.trim()) {
        return res.status(400).json({ success: false, error: 'paper and question required.' });
      }
      const result = await LiteratureAIService.askPaperQuestion(paper, String(question), fullTextExcerpt);
      res.json({ success: true, ...result });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/literature/ai/compare', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Sign in to compare papers.' });
      const maxPapers = LiteratureRepository.getState().settings.maxComparisonPapers || 5;
      const papers = Array.isArray(req.body?.papers) ? req.body.papers.slice(0, maxPapers) : [];
      if (papers.length < 2) return res.status(400).json({ success: false, error: 'Select at least 2 papers to compare.' });
      const result = await LiteratureAIService.comparePapers(papers);
      res.json({ success: true, result });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/literature/ai/synthesize', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Sign in to synthesize literature reviews.' });
      const { papers, topic, style } = req.body || {};
      if (!Array.isArray(papers) || papers.length === 0) {
        return res.status(400).json({ success: false, error: 'Select at least 1 paper.' });
      }
      const result = await LiteratureAIService.synthesizeLiteratureReview(
        papers.slice(0, 12),
        String(topic || 'Selected Literature'),
        style || 'Academic English'
      );
      res.json({ success: true, ...result });
    } catch (e) {
      handleErr(res, e);
    }
  });

  // ---- Literature Review & Systematic Review Workspace ----
  app.post('/api/literature/reviews', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!req.body?.title?.trim() || !req.body?.researchQuestion?.trim()) {
        return res.status(400).json({ success: false, error: 'title and researchQuestion are required.' });
      }
      const review = LiteratureRepository.createReviewProject(actor.uid, req.body);
      res.json({ success: true, review, prisma: computePRISMACounts(review) });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.patch('/api/literature/reviews/:id', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      const review = LiteratureRepository.updateReviewProject(actor.uid, req.params.id, req.body || {});
      res.json({ success: true, review, prisma: computePRISMACounts(review) });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/literature/reviews/:id/papers', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      const papers = Array.isArray(req.body?.papers) ? req.body.papers : [];
      const review = LiteratureRepository.addPapersToReview(actor.uid, req.params.id, papers);
      res.json({ success: true, review, prisma: computePRISMACounts(review) });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.patch('/api/literature/reviews/:id/records/:recordId', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      const review = LiteratureRepository.screenReviewRecord(actor.uid, req.params.id, req.params.recordId, {
        ...(req.body || {}),
        reviewerId: req.body?.reviewerId || actor.uid,
        reviewerName: req.body?.reviewerName || actor.email || 'Reviewer',
      });
      res.json({ success: true, review, prisma: computePRISMACounts(review) });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.delete('/api/literature/reviews/:id', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      LiteratureRepository.deleteReviewProject(actor.uid, req.params.id);
      res.json({ success: true });
    } catch (e) {
      handleErr(res, e);
    }
  });

  // ---- Alerts & Recommendations ----
  app.post('/api/literature/alerts', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!req.body?.name?.trim() || !req.body?.query?.trim()) {
        return res.status(400).json({ success: false, error: 'Alert name and query are required.' });
      }
      const alert = LiteratureRepository.createAlert(actor.uid, req.body);
      res.json({ success: true, alert });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.patch('/api/literature/alerts/:id', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      const alert = LiteratureRepository.updateAlert(actor.uid, req.params.id, req.body || {});
      res.json({ success: true, alert });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.delete('/api/literature/alerts/:id', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      LiteratureRepository.deleteAlert(actor.uid, req.params.id);
      res.json({ success: true });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/literature/alerts/:id/run', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      const alert = LiteratureRepository.getState().alerts.find((a) => a.id === req.params.id && a.userId === actor.uid);
      if (!alert) return res.status(404).json({ success: false, error: 'Alert not found' });
      const { response } = await executeUnifiedLiteratureSearch(
        {
          query: alert.query,
          mode: 'basic',
          providers: ['pubmed', 'europepmc'],
          author: alert.author,
          sortBy: 'newest',
          page: 1,
          pageSize: 8,
        },
        LiteratureRepository.getState().providers
      );
      LiteratureRepository.recordAlertNotification(
        actor.uid,
        alert.id,
        `Alert: ${alert.name}`,
        `Manual check found ${response.returnedCount} recent paper(s) matching "${alert.query}".`,
        response.results.map((r) => r.id)
      );
      res.json({ success: true, results: response.results, count: response.returnedCount });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.get('/api/literature/recommendations', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) {
        return res.json({ success: true, enabled: false, reason: 'Sign in for personalized recommendations.', results: [] });
      }
      const info = LiteratureRepository.getRecommendationQuery(actor.uid);
      if (!info.enabled || !info.query) {
        return res.json({ success: true, ...info, results: [] });
      }
      const { response } = await executeUnifiedLiteratureSearch(
        {
          query: info.query,
          mode: 'basic',
          providers: ['pubmed', 'openalex'],
          sortBy: 'newest',
          page: 1,
          pageSize: 6,
        },
        LiteratureRepository.getState().providers
      );
      res.json({ success: true, ...info, results: response.results });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.put('/api/literature/preferences', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      LiteratureRepository.setRecommendationOptIn(
        actor.uid,
        Boolean(req.body?.recommendationsEnabled),
        Array.isArray(req.body?.researchInterests) ? req.body.researchInterests.map(String) : []
      );
      res.json({ success: true });
    } catch (e) {
      handleErr(res, e);
    }
  });

  // ---- Admin Literature Management ----
  app.get('/api/literature/admin/overview', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!actor.manageLiteratureProviders && !actor.manageLiteratureSettings && !actor.reviewLiteratureDuplicates) {
        return res.status(403).json({ success: false, error: 'Admin literature permission required' });
      }
      const db = LiteratureRepository.getState();
      res.json({
        success: true,
        providers: db.providers,
        settings: db.settings,
        duplicateReviews: db.duplicateReviews.slice(0, 80),
        auditLogs: db.auditLogs.slice(0, 100),
        stats: {
          totalLibraryEntries: db.libraryEntries.length,
          totalCollections: db.collections.length,
          totalAnnotations: db.annotations.length,
          totalReviews: db.reviews.length,
          totalAlerts: db.alerts.length,
          totalSearches: db.searchHistory.length,
          totalAnalyses: db.aiAnalyses.length,
        },
      });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.patch('/api/literature/admin/providers/:key', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!actor.manageLiteratureProviders) return res.status(403).json({ success: false, error: 'Forbidden' });
      const provider = LiteratureRepository.updateProviderConfig(
        req.params.key as any,
        req.body || {},
        { uid: actor.uid, email: actor.email || actor.uid }
      );
      res.json({ success: true, provider });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.patch('/api/literature/admin/settings', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!actor.manageLiteratureSettings) return res.status(403).json({ success: false, error: 'Forbidden' });
      const settings = LiteratureRepository.updateSettings(req.body || {}, { uid: actor.uid, email: actor.email || actor.uid });
      res.json({ success: true, settings });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/literature/admin/duplicates/:id/resolve', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!actor.reviewLiteratureDuplicates) return res.status(403).json({ success: false, error: 'Forbidden' });
      const status = req.body?.status === 'kept-separate' ? 'kept-separate' : 'merged';
      const dup = LiteratureRepository.resolveDuplicateReview(req.params.id, status, { uid: actor.uid, email: actor.email || actor.uid });
      res.json({ success: true, duplicate: dup });
    } catch (e) {
      handleErr(res, e);
    }
  });
}
