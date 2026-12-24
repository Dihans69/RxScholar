import express from 'express';
import { IntegrationConfigService } from './integrationConfigService';
import { PharmaNewsAIService } from './pharmaNewsAIService';
import { PharmaNewsIngestionService } from './pharmaNewsIngestionService';
import { PharmaNewsError, PharmaNewsRepository } from './pharmaNewsRepository';
import type { AdminPermissionKey } from '../types/firebasePhase1';
import type { UserActor } from './registerResearchDrugLabRoutes';
import type { PharmaNewsDashboardPayload, PublicationStatus } from '../types/pharmaNews';

let schedulerHandle: NodeJS.Timeout | null = null;
let schedulerIntervalMin = 0;

function syncServerScheduler(): void {
  const { settings } = PharmaNewsRepository.getState();
  if (!settings.schedulerEnabledOnServer) {
    if (schedulerHandle) {
      clearInterval(schedulerHandle);
      schedulerHandle = null;
      schedulerIntervalMin = 0;
    }
    return;
  }
  const mins = Math.max(15, Math.min(1440, Number(settings.updateFrequencyMinutes) || 180));
  if (schedulerHandle && schedulerIntervalMin === mins) return;
  if (schedulerHandle) clearInterval(schedulerHandle);
  schedulerIntervalMin = mins;
  schedulerHandle = setInterval(() => {
    PharmaNewsIngestionService.runIngestion({ triggeredBy: 'server-interval-scheduler' }).catch(() => {});
  }, mins * 60 * 1000);
}

export function registerPharmaNewsRoutes(
  app: express.Express,
  resolveUserActor: (req: express.Request) => Promise<UserActor>,
  _requireAIPermission: (perms: AdminPermissionKey[]) => express.RequestHandler
): void {
  const jsonParser = express.json({ limit: '4mb' });
  syncServerScheduler();

  const resolveActor = async (req: express.Request) => {
    const base = await resolveUserActor(req);
    const isAuthed = !base.uid.startsWith('guest_');
    let managePharmaNews = base.isAdmin;
    let approvePharmaNews = base.isAdmin;
    let managePharmaNewsSettings = base.isAdmin;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      const verified = await IntegrationConfigService.verifyFirebaseIdToken(token);
      if (verified) {
        const p = verified.permissions || {};
        managePharmaNews = verified.superAdmin || Boolean(p.managePharmaNews) || Boolean(p.manageContent);
        approvePharmaNews = verified.superAdmin || Boolean(p.approvePharmaNews);
        managePharmaNewsSettings =
          verified.superAdmin || Boolean(p.managePharmaNewsSettings) || Boolean(p.manageSystemSettings);
      }
    }

    return {
      ...base,
      isAuthed,
      managePharmaNews,
      approvePharmaNews,
      managePharmaNewsSettings,
    };
  };

  const handleErr = (res: express.Response, err: unknown) => {
    if (err instanceof PharmaNewsError) {
      return res.status(err.status).json({ success: false, error: err.message });
    }
    const msg = err instanceof Error ? err.message : 'Unexpected server error';
    return res.status(500).json({ success: false, error: msg });
  };

  // GET /api/pharma-news/dashboard (public reads published; admins see full queue flags)
  app.get('/api/pharma-news/dashboard', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      const state = PharmaNewsRepository.getState();
      const publishedArticles = state.articles.filter((a) => a.publicationStatus === 'Published');
      const publishedAlerts = state.safetyAlerts.filter((a) => a.publicationStatus === 'Published');
      const publishedReg = state.regulatoryUpdates.filter((r) => r.publicationStatus === 'Published');
      const publishedTrials = state.clinicalTrials.filter((t) => t.publicationStatus === 'Published');

      const visibleNotifs = state.notifications.filter(
        (n) => n.userId === '*' || (actor.isAuthed && n.userId === actor.uid)
      );

      const payload: PharmaNewsDashboardPayload = {
        articles: publishedArticles,
        safetyAlerts: publishedAlerts,
        regulatoryUpdates: publishedReg,
        clinicalTrials: publishedTrials,
        sources: state.sources,
        bookmarkedIds: actor.isAuthed ? PharmaNewsRepository.getBookmarkedIds(actor.uid) : [],
        subscription: PharmaNewsRepository.getSubscription(actor.isAuthed ? actor.uid : 'guest'),
        notifications: visibleNotifs,
        settings: state.settings,
        lastIngestionJob: state.ingestionJobs[0] || null,
        stats: {
          totalPublished: publishedArticles.length,
          pendingReview: state.articles.filter((a) => a.publicationStatus === 'Pending Review').length,
          criticalAlerts: publishedAlerts.filter((s) => s.severity === 'critical' || s.severity === 'high').length,
          indiaCount: publishedArticles.filter((a) => a.region === 'India').length,
          globalCount: publishedArticles.filter((a) => a.region !== 'India').length,
          trialCount: publishedTrials.length,
          regulatoryCount: publishedReg.length,
          officialSourceCount: state.sources.filter(
            (s) =>
              s.sourceClassification === 'Official Regulatory Source' ||
              s.sourceClassification === 'Official Government Source'
          ).length,
        },
      };

      res.json({
        success: true,
        ...payload,
        permissions: {
          managePharmaNews: actor.managePharmaNews,
          approvePharmaNews: actor.approvePharmaNews,
          managePharmaNewsSettings: actor.managePharmaNewsSettings,
        },
      });
    } catch (e) {
      handleErr(res, e);
    }
  });

  // GET /api/pharma-news/search
  app.get('/api/pharma-news/search', async (req, res) => {
    try {
      const q = String(req.query.q || '').trim().toLowerCase();
      const category = String(req.query.category || '').trim();
      const region = String(req.query.region || '').trim();
      const officialOnly = String(req.query.officialOnly || '') === 'true';
      const sort = String(req.query.sort || 'latest');

      const state = PharmaNewsRepository.getState();
      let items = state.articles.filter((a) => a.publicationStatus === 'Published');

      if (category && category !== 'All') {
        items = items.filter(
          (a) => a.category === category || a.secondaryCategories.includes(category as any)
        );
      }
      if (region && region !== 'All') {
        items = region === 'Global'
          ? items.filter((a) => a.region !== 'India')
          : items.filter((a) => a.region === region);
      }
      if (officialOnly) {
        items = items.filter(
          (a) =>
            a.sourceClassification === 'Official Regulatory Source' ||
            a.sourceClassification === 'Official Government Source'
        );
      }
      if (q) {
        items = items.filter((a) => {
          const hay = [
            a.headline,
            a.summary,
            a.sourceName,
            a.organization,
            a.country,
            a.trialId || '',
            a.doi || '',
            a.pmid || '',
            ...a.entities.drugs,
            ...a.entities.diseases,
            ...a.entities.technologies,
            ...a.tags,
          ]
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        });
      }
      if (sort === 'important') {
        const rank = { critical: 0, high: 1, normal: 2 };
        items.sort((a, b) => rank[a.priority] - rank[b.priority]);
      } else {
        items.sort((a, b) =>
          (b.publishedAt || b.retrievedAt).localeCompare(a.publishedAt || a.retrievedAt)
        );
      }
      res.json({ success: true, count: items.length, items });
    } catch (e) {
      handleErr(res, e);
    }
  });

  // GET /api/pharma-news/articles/:id (detail with versions & corrections)
  app.get('/api/pharma-news/articles/:id', async (req, res) => {
    try {
      const state = PharmaNewsRepository.getState();
      const article = state.articles.find((a) => a.id === req.params.id);
      if (!article) return res.status(404).json({ success: false, error: 'Article not found' });
      const versions = state.versions.filter((v) => v.articleId === article.id);
      const corrections = state.corrections.filter((c) => c.articleId === article.id);
      res.json({ success: true, article, versions, corrections });
    } catch (e) {
      handleErr(res, e);
    }
  });

  // POST /api/pharma-news/sync (authenticated live ingestion trigger for real sources)
  app.post('/api/pharma-news/sync', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) {
        return res.status(401).json({ success: false, error: 'Sign in required to run live news ingestion.' });
      }
      const sourceIds = Array.isArray(req.body?.sourceIds) ? req.body.sourceIds.map(String) : undefined;
      if (sourceIds && !actor.managePharmaNews && !actor.managePharmaNewsSettings) {
        return res.status(403).json({ success: false, error: 'Admin permission required to target specific sources.' });
      }
      const job = await PharmaNewsIngestionService.runIngestion({
        sourceIds,
        triggeredBy: actor.email || actor.uid,
      });
      res.json({ success: true, job });
    } catch (e) {
      handleErr(res, e);
    }
  });

  // ---- User Personalization (Auth Required) ----
  app.post('/api/pharma-news/bookmarks/toggle', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      const articleId = String(req.body?.articleId || '').trim();
      if (!articleId) return res.status(400).json({ success: false, error: 'articleId required' });
      const bookmarkedIds = PharmaNewsRepository.toggleBookmark(actor.uid, articleId);
      res.json({ success: true, bookmarkedIds });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.put('/api/pharma-news/subscriptions', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      const subscription = PharmaNewsRepository.updateSubscription(actor.uid, req.body || {});
      res.json({ success: true, subscription });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/pharma-news/notifications/read', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      const notifId = String(req.body?.notificationId || 'ALL');
      PharmaNewsRepository.markNotificationRead(actor.uid, notifId);
      res.json({ success: true });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/pharma-news/reports', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      const rec = PharmaNewsRepository.createCorrection(
        {
          articleId: String(req.body?.articleId || ''),
          correctionType: 'User Report',
          description: String(req.body?.description || ''),
        },
        { uid: actor.uid, email: actor.email || actor.uid }
      );
      res.json({ success: true, correction: rec });
    } catch (e) {
      handleErr(res, e);
    }
  });

  // ---- Gemini AI News Intelligence ----
  app.post('/api/pharma-news/ai/summarize', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Sign in required for AI summaries.' });
      const state = PharmaNewsRepository.getState();
      if (!state.settings.aiEnabled) {
        return res.status(403).json({ success: false, error: 'AI News Intelligence is disabled by admin.' });
      }
      const article = state.articles.find((a) => a.id === String(req.body?.articleId || ''));
      if (!article) return res.status(404).json({ success: false, error: 'Article not found' });
      const summary = await PharmaNewsAIService.summarize(
        article,
        state.settings.aiSummaryMaxWords,
        state.settings.aiSystemPromptOverride
      );
      PharmaNewsRepository.updateArticle(
        article.id,
        { aiSummary: summary },
        { uid: actor.uid, email: actor.email || actor.uid },
        `AI summary v${summary.version} (${summary.source})`
      );
      res.json({ success: true, summary });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/pharma-news/ai/explain', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Sign in required for AI explainer.' });
      const state = PharmaNewsRepository.getState();
      const article = state.articles.find((a) => a.id === String(req.body?.articleId || ''));
      if (!article) return res.status(404).json({ success: false, error: 'Article not found' });
      const level = (['Beginner', 'Pharmacy Student', 'Researcher / Professional'].includes(req.body?.level)
        ? req.body.level
        : 'Pharmacy Student') as 'Beginner' | 'Pharmacy Student' | 'Researcher / Professional';
      const result = await PharmaNewsAIService.explain(article, level);
      res.json({ success: true, result });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/pharma-news/ai/compare', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Sign in required for AI comparison.' });
      const ids: string[] = Array.isArray(req.body?.articleIds) ? req.body.articleIds.map(String) : [];
      const state = PharmaNewsRepository.getState();
      const selected = state.articles.filter((a) => ids.includes(a.id)).slice(0, 5);
      if (selected.length < 2) {
        return res.status(400).json({ success: false, error: 'Select at least 2 articles to compare.' });
      }
      const result = await PharmaNewsAIService.compare(selected);
      res.json({ success: true, result });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/pharma-news/ai/impact', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Sign in required for research impact analysis.' });
      const state = PharmaNewsRepository.getState();
      const article = state.articles.find((a) => a.id === String(req.body?.articleId || ''));
      if (!article) return res.status(404).json({ success: false, error: 'Article not found' });
      const result = await PharmaNewsAIService.analyzeResearchImpact(article);
      res.json({ success: true, result });
    } catch (e) {
      handleErr(res, e);
    }
  });

  // ---- Admin Editorial & Configuration Routes ----
  app.get('/api/pharma-news/admin/overview', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!actor.managePharmaNews && !actor.approvePharmaNews && !actor.managePharmaNewsSettings) {
        return res.status(403).json({ success: false, error: 'Admin news permission required' });
      }
      const state = PharmaNewsRepository.getState();
      res.json({
        success: true,
        articles: state.articles,
        safetyAlerts: state.safetyAlerts,
        sources: state.sources,
        ingestionJobs: state.ingestionJobs.slice(0, 20),
        processingLogs: state.processingLogs.slice(0, 60),
        duplicates: state.duplicates.slice(0, 50),
        corrections: state.corrections.slice(0, 50),
        digestJobs: state.digestJobs.slice(0, 20),
        settings: state.settings,
        auditLogs: state.auditLogs.slice(0, 80),
      });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/pharma-news/admin/articles', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!actor.managePharmaNews) return res.status(403).json({ success: false, error: 'Forbidden' });
      const { headline, summary, originalUrl, sourceName } = req.body || {};
      if (!headline || !summary || !originalUrl || !sourceName) {
        return res.status(400).json({ success: false, error: 'headline, summary, originalUrl, and sourceName are required.' });
      }
      const desiredStatus = req.body.publicationStatus === 'Published' && !actor.approvePharmaNews
        ? 'Pending Review'
        : req.body.publicationStatus;
      const article = PharmaNewsRepository.createManualArticle(
        { ...req.body, publicationStatus: desiredStatus },
        { uid: actor.uid, email: actor.email || actor.uid }
      );
      res.status(201).json({ success: true, article });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.patch('/api/pharma-news/admin/articles/:id/status', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!actor.approvePharmaNews && !actor.managePharmaNews) {
        return res.status(403).json({ success: false, error: 'Forbidden' });
      }
      const status = String(req.body?.publicationStatus || '') as PublicationStatus;
      if (['Published', 'Approved'].includes(status) && !actor.approvePharmaNews) {
        return res.status(403).json({ success: false, error: 'approvePharmaNews permission required to publish.' });
      }
      const article = PharmaNewsRepository.setPublicationStatus(
        req.params.id,
        status,
        { uid: actor.uid, email: actor.email || actor.uid },
        req.body?.verificationStatus
      );
      res.json({ success: true, article });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.delete('/api/pharma-news/admin/articles/:id', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!actor.approvePharmaNews) return res.status(403).json({ success: false, error: 'Forbidden' });
      PharmaNewsRepository.deleteArticle(req.params.id, { uid: actor.uid, email: actor.email || actor.uid });
      res.json({ success: true });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/pharma-news/admin/corrections', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!actor.approvePharmaNews && !actor.managePharmaNews) {
        return res.status(403).json({ success: false, error: 'Forbidden' });
      }
      const rec = PharmaNewsRepository.createCorrection(
        {
          articleId: String(req.body?.articleId || ''),
          correctionType: req.body?.correctionType || 'Correction',
          description: String(req.body?.description || ''),
        },
        { uid: actor.uid, email: actor.email || actor.uid }
      );
      res.json({ success: true, correction: rec });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.patch('/api/pharma-news/admin/sources/:id', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!actor.managePharmaNewsSettings) return res.status(403).json({ success: false, error: 'Forbidden' });
      const source = PharmaNewsRepository.updateSource(
        req.params.id,
        req.body || {},
        { uid: actor.uid, email: actor.email || actor.uid }
      );
      res.json({ success: true, source });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.patch('/api/pharma-news/admin/settings', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!actor.managePharmaNewsSettings) return res.status(403).json({ success: false, error: 'Forbidden' });
      const settings = PharmaNewsRepository.updateSettings(
        req.body || {},
        { uid: actor.uid, email: actor.email || actor.uid }
      );
      syncServerScheduler();
      res.json({ success: true, settings });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/pharma-news/admin/digests', jsonParser, async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!actor.managePharmaNews && !actor.managePharmaNewsSettings) {
        return res.status(403).json({ success: false, error: 'Forbidden' });
      }
      const kind = req.body?.kind === 'daily' ? 'daily' : 'weekly';
      const digest = PharmaNewsRepository.generateDigest(kind, { uid: actor.uid, email: actor.email || actor.uid });
      res.json({ success: true, digest });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/pharma-news/admin/duplicates/:id/resolve', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!actor.managePharmaNews) return res.status(403).json({ success: false, error: 'Forbidden' });
      PharmaNewsRepository.resolveDuplicate(req.params.id, { uid: actor.uid, email: actor.email || actor.uid });
      res.json({ success: true });
    } catch (e) {
      handleErr(res, e);
    }
  });

  app.post('/api/pharma-news/admin/jobs/:id/retry', async (req, res) => {
    try {
      const actor = await resolveActor(req);
      if (!actor.isAuthed) return res.status(401).json({ success: false, error: 'Authentication required' });
      if (!actor.managePharmaNewsSettings) return res.status(403).json({ success: false, error: 'Forbidden' });
      const prev = PharmaNewsRepository.getState().ingestionJobs.find((j) => j.id === req.params.id);
      if (!prev) return res.status(404).json({ success: false, error: 'Job not found' });
      const failedIds = prev.errors.map((e) => e.sourceId);
      const job = await PharmaNewsIngestionService.runIngestion({
        sourceIds: failedIds.length > 0 ? failedIds : prev.sourceIds,
        triggeredBy: actor.email || actor.uid,
        retryCount: (prev.retryCount || 0) + 1,
      });
      res.json({ success: true, job });
    } catch (e) {
      handleErr(res, e);
    }
  });
}
