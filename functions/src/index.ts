/**
 * RxScholar — Firebase Cloud Functions v2 Entry Point
 *
 * Deploy with:
 *   cd functions && npm install && npm run build && firebase deploy --only functions
 *
 * Required secrets in Google Cloud Secret Manager / Firebase Functions Secrets:
 *   firebase functions:secrets:set ADMIN_BOOTSTRAP_SECRET
 *   firebase functions:secrets:set GEMINI_API_KEY
 *   firebase functions:secrets:set NCBI_API_KEY
 */
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { adminDb, DEFAULT_FIRESTORE_DATABASE_ID } from './firebaseAdmin';
import { requireAdmin } from './authGuards';
import { resolveIntegrationRuntimeConfig } from './integrations';

const geminiApiKeySecret = defineSecret('GEMINI_API_KEY');
const ncbiApiKeySecret = defineSecret('NCBI_API_KEY');

const PUBMED_BASE = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
const CROSSREF_BASE = 'https://api.crossref.org/works';
const OPENALEX_BASE = 'https://api.openalex.org/works';

async function fetchPubMedIds(
  term: string,
  retmax = 10,
  ncbiKeyFallback?: string
): Promise<string[]> {
  const cfg = await resolveIntegrationRuntimeConfig('pubmed');
  if (!cfg.isEnabled) {
    throw new Error('PubMed integration is currently disabled by administrator.');
  }
  const base = (cfg.publicConfig.endpoint || PUBMED_BASE).replace(/\/+$/, '');
  const apiKey = cfg.secrets.apiKey || ncbiKeyFallback;
  const params = new URLSearchParams({
    db: 'pubmed',
    term,
    retmax: String(retmax),
    retmode: 'json',
    sort: 'pub+date',
    tool: cfg.publicConfig.toolName || 'RxScholar',
  });
  if (cfg.publicConfig.email) params.set('email', cfg.publicConfig.email);
  if (apiKey) params.set('api_key', apiKey);
  const res = await fetch(`${base}/esearch.fcgi?${params.toString()}`);
  if (!res.ok) throw new Error(`PubMed ESearch failed: HTTP ${res.status}`);
  const data = (await res.json()) as any;
  return data?.esearchresult?.idlist || [];
}

async function verifyDoiWithCrossref(doi: string): Promise<'Verified' | 'Unverified' | 'Source Unavailable'> {
  if (!doi) return 'Unverified';
  try {
    const cfg = await resolveIntegrationRuntimeConfig('crossref');
    if (!cfg.isEnabled) return 'Source Unavailable';
    const base = (cfg.publicConfig.endpoint || CROSSREF_BASE).replace(/\/+$/, '');
    const email = cfg.publicConfig.email || 'research@rxscholar.edu';
    const toolName = cfg.publicConfig.toolName || 'RxScholar/2.0';
    const res = await fetch(`${base}/${encodeURIComponent(doi)}`, {
      headers: { 'User-Agent': `${toolName} (mailto:${email})` },
    });
    if (res.status === 404) return 'Unverified';
    if (!res.ok) return 'Source Unavailable';
    return 'Verified';
  } catch {
    return 'Source Unavailable';
  }
}

import { runScheduledPubMedDiscovery } from './services/researchScheduler';

// Preserved Research Intelligence Schedulers & Triggers (using centralized adminDb)
export const dailyResearchDiscoveryScheduler = onSchedule(
  {
    schedule: '0 2 * * *',
    timeZone: 'UTC',
    secrets: [geminiApiKeySecret, ncbiApiKeySecret],
    memory: '512MiB',
    timeoutSeconds: 300,
  },
  async () => {
    await runScheduledPubMedDiscovery('daily', 'dailyResearchDiscoveryScheduler');
  }
);

export const weeklyKnowledgeExpansionScheduler = onSchedule(
  {
    schedule: '0 3 * * 0',
    timeZone: 'UTC',
    secrets: [geminiApiKeySecret],
    memory: '512MiB',
    timeoutSeconds: 540,
  },
  async () => {
    const topicsSnap = await adminDb
      .collection('researchTopics')
      .where('isActive', '==', true)
      .limit(5)
      .get();

    const batch = adminDb.batch();
    const nowIso = new Date().toISOString();
    for (const docSnap of topicsSnap.docs) {
      const topic = docSnap.data();
      const updateId = `upd_${docSnap.id}_${Date.now()}`;
      batch.set(adminDb.collection('researchUpdates').doc(updateId), {
        title: `Scheduled expansion flagged for ${topic.topicName || topic.name || docSnap.id}`,
        summary: 'Automated weekly curriculum expansion check queued for review.',
        paperId: '',
        topicId: docSnap.id,
        source: 'scheduler',
        sourceURL: '',
        publicationDate: nowIso,
        status: 'pending',
        createdAt: nowIso,
        reviewedAt: null,
        reviewedBy: null,
      });
    }
    await batch.commit();
  }
);

export const monthlyIntelligenceFreshnessScheduler = onSchedule(
  {
    schedule: '0 4 1 * *',
    timeZone: 'UTC',
    memory: '256MiB',
    timeoutSeconds: 300,
  },
  async () => {
    const now = Date.now();
    const topicsSnap = await adminDb.collection('researchTopics').where('isActive', '==', true).get();
    for (const docSnap of topicsSnap.docs) {
      const topic = docSnap.data();
      const lastUpdatedVal = topic.lastUpdatedAt?.toDate
        ? topic.lastUpdatedAt.toDate().getTime()
        : topic.lastUpdatedAt
        ? new Date(topic.lastUpdatedAt).getTime()
        : 0;
      const ageDays = Math.floor((now - lastUpdatedVal) / (1000 * 60 * 60 * 24));
      if (ageDays > 90) {
        await adminDb.collection('adminAuditLogs').add({
          actorUid: 'system_scheduler',
          actorEmail: 'scheduler@rxscholar.local',
          action: 'FRESHNESS_OUTDATED_FLAG',
          targetCollection: 'researchTopics',
          targetId: docSnap.id,
          details: { ageDays, topicName: topic.topicName || topic.name || docSnap.id },
          result: 'SUCCESS',
          timestamp: new Date().toISOString(),
        });
      }
    }
  }
);

export const onResearchPaperCreatedTrigger = onDocumentCreated(
  {
    document: 'researchPapers/{paperId}',
    database: DEFAULT_FIRESTORE_DATABASE_ID,
  },
  async (event) => {
    const data = event.data?.data();
    if (!data) return;

    let verificationStatus = data.verificationStatus || data.sourceVerificationStatus || 'Unverified';
    if (data.doi) {
      verificationStatus = await verifyDoiWithCrossref(data.doi);
    }

    let citationCount = data.citationCount ?? 0;
    if (data.doi && verificationStatus === 'Verified') {
      try {
        const oaCfg = await resolveIntegrationRuntimeConfig('openalex');
        if (oaCfg.isEnabled) {
          const oaBase = (oaCfg.publicConfig.endpoint || OPENALEX_BASE).replace(/\/+$/, '');
          const oaParams = new URLSearchParams();
          if (oaCfg.publicConfig.email) oaParams.set('mailto', oaCfg.publicConfig.email);
          if (oaCfg.secrets.apiKey) oaParams.set('api_key', oaCfg.secrets.apiKey);
          const qs = oaParams.toString() ? `?${oaParams.toString()}` : '';
          const oaRes = await fetch(`${oaBase}/https://doi.org/${encodeURIComponent(data.doi)}${qs}`);
          if (oaRes.ok) {
            const oaJson = (await oaRes.json()) as any;
            if (typeof oaJson.cited_by_count === 'number') {
              citationCount = oaJson.cited_by_count;
            }
          }
        }
      } catch {
        // Keep existing citationCount
      }
    }

    await event.data?.ref.update({
      verificationStatus,
      citationCount,
      updatedAt: new Date().toISOString(),
    });
  }
);

export const adminTriggerDiscoveryCallable = onCall(
  { secrets: [ncbiApiKeySecret] },
  async (request) => {
    await requireAdmin(request, 'manageResearch');
    const query = String(request.data?.query || '').trim();
    if (!query) {
      throw new HttpsError('invalid-argument', 'A search query string is required.');
    }
    const pmids = await fetchPubMedIds(query, 10, ncbiApiKeySecret.value() || undefined);
    return { success: true, pmidsCount: pmids.length, pmids };
  }
);

// Phase 1 Cloud Functions v2 Exports
export { onUserCreated, updateLastLogin, requestAccountDeletion } from './authTriggers';
export {
  bootstrapInitialAdmin,
  createAdmin,
  updateAdminRole,
  updateAdminPermissions,
  deactivateAdmin,
  listAdminProfiles,
} from './adminManagement';
export { getUserManagementList, updateUserStatus } from './userManagement';
export {
  createEducationalContent,
  updateEducationalContent,
  publishEducationalContent,
  archiveEducationalContent,
} from './educationalContent';
export {
  getAdminDashboard,
  getAppSettings,
  updateAppSettings,
  getAuditLogs,
} from './dashboard';
export {
  getIntegrationList,
  createIntegration,
  updateIntegration,
  updateIntegrationSecret,
  deleteIntegration,
  toggleIntegration,
  testIntegrationConnection,
  getIntegrationStatus,
} from './integrations';

// Phase 2 PubMed Research Integration Exports
export {
  searchPubMed,
  importPubMedPapers,
  importAllPubMedResultsFn,
  getPubMedRelatedPapers,
} from './functions/pubmedFunctions';
export {
  listResearchPapersFn,
  updateResearchPaperMetaFn,
  reviewResearchPaperFn,
  listResearchTopicsFn,
  upsertResearchTopicFn,
  deleteResearchTopicFn,
  runTopicDiscoveryNowFn,
  listResearchJobsFn,
  cancelResearchJobFn,
  retryResearchJobFn,
} from './functions/researchFunctions';
export {
  scheduledDailyPubMedDiscovery,
  scheduledWeeklyPubMedDiscovery,
  scheduledMonthlyPubMedDiscovery,
} from './functions/scheduledResearch';

// Phase 3 Gemini AI Research Intelligence & Content Engine Exports
export {
  getAIConfigurationFn,
  updateAIConfigurationFn,
  listAIModelsFn,
  upsertAIModelFn,
  setDefaultAndFallbackModelFn,
  listPromptTemplatesFn,
  createPromptTemplateFn,
  updatePromptTemplateFn,
  getPromptVersionsFn,
  rollbackPromptVersionFn,
  deletePromptTemplateFn,
  testPromptTemplateFn,
  listOutputTemplatesFn,
  upsertOutputTemplateFn,
  deleteOutputTemplateFn,
  getAIUsageSummaryFn,
} from './functions/aiFunctions';
export {
  analyzeResearchPaperFn,
  extractPaperEvidenceFn,
  askPaperQuestionFn,
  generateLiteratureReviewFn,
  analyzeResearchGapsFn,
  generateResearchQuestionsFn,
  compareResearchPapersFn,
  listResearchAnalysesFn,
  reviewResearchAnalysisFn,
  listResearchGapReportsFn,
} from './functions/researchIntelligenceFunctions';
export {
  generatePharmacyNotesFn,
  generatePharmacyMcqsFn,
  generatePharmacyTutorialFn,
  generateResearchArticleFn,
  generateTopicOrDrugExplanationFn,
  generateDiagramSpecificationFn,
  listGeneratedContentFn,
  reviewGeneratedContentFn,
  restoreGeneratedContentVersionFn,
  batchGenerateFromPapersFn,
  listAIGenerationJobsFn,
} from './functions/contentGenerationFunctions';
export {
  scheduledDailyAIContentGeneration,
  scheduledWeeklyResearchDigest,
  scheduledWeeklyResearchGapDetection,
  onPaperPublishedAutoExpandTrigger,
} from './functions/aiScheduledFunctions';

// Writing Studio Cloud Functions v2 Exports
export {
  createWritingDocumentFn,
  updateWritingDocumentFn,
  manageWritingShareLinkFn,
  resolveWritingShareTokenFn,
  writingAIActionFn,
  adminUpdateWritingSettingsFn,
  adminUpsertWritingDocTypeFn,
  adminUpsertWritingPromptFn,
  adminGetWritingAnalyticsFn,
} from './functions/writingFunctions';

// AI Pharmacy Notes & Learning Studio Cloud Functions v2 Exports
export {
  savePharmacyNoteFn,
  pharmacyNotesAIActionFn,
  savePharmacyUserSyllabusFn,
  submitPharmacyQuizAttemptFn,
  reviewPharmacyFlashcardSM2Fn,
  adminUpdatePharmacyConfigFn,
  adminPublishPharmacyNoteFn,
} from './functions/pharmacyNotesFunctions';

// AI Writing Detector Cloud Functions v2 Exports
export {
  createDetectorJob,
  processDetectorJob,
  getDetectorReport,
  listDetectorHistory,
  deleteDetectorReport,
  exportDetectorReport,
  getDetectorUsage,
  manageDetectorConfiguration,
  testDetectorProvider,
} from './functions/aiDetectorFunctions';

// AI PPT, Animation & 3D Presentation Studio Cloud Functions v2 Exports
export {
  savePresentationFn,
  logPresentationExportFn,
  upsertPresentation3DModelFn,
  adminManagePresentationConfigFn,
} from './functions/presentationFunctions';
