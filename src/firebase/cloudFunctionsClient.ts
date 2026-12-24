import { httpsCallable } from 'firebase/functions';
import { functions } from './config';
import {
  AdminAuditLogDoc,
  AdminDashboardMetrics,
  AdminPermissionsMap,
  AdminProfileDoc,
  AppSettingsDoc,
  EducationalContentDoc,
  FirestoreUserDoc,
  IntegrationCategory,
  IntegrationConfigDoc,
  IntegrationPublicConfig,
  IntegrationTestResult,
  PubMedArticleRecord,
  PubMedImportResult,
  PubMedSearchFilters,
  PubMedSearchResponse,
  ResearchJobDoc,
  ResearchPaperDoc,
  ResearchTopicDoc,
  AIConfigurationDoc,
  AIFeatureKey,
  AIGeneratedContentDoc,
  AIGenerationJobDoc,
  AIModelConfig,
  AIPromptTemplateDoc,
  AIPromptVersionDoc,
  AIUsageSummaryMetrics,
  DiagramSpecification,
  OutputTemplateDoc,
  ResearchAnalysisDoc,
  ResearchGapReportDoc,
} from '../types/firebasePhase1';

function extractCallableErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const anyErr = err as { code?: string; message?: string };
    if (anyErr.message) {
      return anyErr.message.replace(/^Firebase:\s*/i, '');
    }
  }
  return fallback;
}

async function callCloudFn<TReq, TRes>(name: string, payload?: TReq): Promise<TRes> {
  try {
    const callable = httpsCallable<TReq | undefined, TRes>(functions, name);
    const res = await callable(payload);
    return res.data;
  } catch (err) {
    throw new Error(extractCallableErrorMessage(err, `Cloud Function '${name}' failed.`));
  }
}

export const firebaseCloudFunctions = {
  // User lifecycle & auth
  updateLastLogin: () => callCloudFn<undefined, { success: boolean; accountStatus: string }>('updateLastLogin'),

  requestAccountDeletion: (reason?: string) =>
    callCloudFn<{ reason?: string }, { success: boolean; status: string }>('requestAccountDeletion', { reason }),

  // Admin bootstrap & management
  bootstrapInitialAdmin: (bootstrapSecret: string, displayName?: string) =>
    callCloudFn<
      { bootstrapSecret: string; displayName?: string },
      { success: boolean; uid: string; adminRole: 'super_admin' }
    >('bootstrapInitialAdmin', { bootstrapSecret, displayName }),

  createAdmin: (payload: {
    email: string;
    displayName: string;
    adminRole: 'admin' | 'super_admin';
    permissions: Partial<AdminPermissionsMap>;
    initialPassword?: string;
  }) =>
    callCloudFn<typeof payload, { success: boolean; adminProfile: AdminProfileDoc; passwordResetLink?: string }>(
      'createAdmin',
      payload
    ),

  updateAdminRole: (targetUid: string, adminRole: 'admin' | 'super_admin') =>
    callCloudFn<{ targetUid: string; adminRole: 'admin' | 'super_admin' }, { success: boolean }>(
      'updateAdminRole',
      { targetUid, adminRole }
    ),

  updateAdminPermissions: (targetUid: string, permissions: Partial<AdminPermissionsMap>) =>
    callCloudFn<{ targetUid: string; permissions: Partial<AdminPermissionsMap> }, { success: boolean }>(
      'updateAdminPermissions',
      { targetUid, permissions }
    ),

  deactivateAdmin: (targetUid: string, reactivate = false) =>
    callCloudFn<{ targetUid: string; reactivate?: boolean }, { success: boolean; status: 'active' | 'disabled' }>(
      'deactivateAdmin',
      { targetUid, reactivate }
    ),

  listAdminProfiles: () =>
    callCloudFn<undefined, { success: boolean; admins: AdminProfileDoc[] }>('listAdminProfiles'),

  // User management
  getUserManagementList: (params?: {
    pageSize?: number;
    cursorUid?: string;
    search?: string;
    roleFilter?: string;
    statusFilter?: string;
  }) =>
    callCloudFn<
      typeof params,
      {
        success: boolean;
        users: FirestoreUserDoc[];
        totalCount: number;
        nextCursorUid: string | null;
      }
    >('getUserManagementList', params),

  updateUserStatus: (payload: {
    targetUid: string;
    accountStatus: 'active' | 'suspended' | 'disabled';
    reason?: string;
  }) => callCloudFn<typeof payload, { success: boolean; accountStatus: string }>('updateUserStatus', payload),

  // Educational content governance
  createEducationalContent: (payload: {
    title: string;
    slug?: string;
    description: string;
    category: string;
    subcategory?: string;
    educationLevels?: string[];
    contentType: EducationalContentDoc['contentType'];
    difficulty: EducationalContentDoc['difficulty'];
    content: string | Record<string, unknown>;
    references?: EducationalContentDoc['references'];
  }) => callCloudFn<typeof payload, { success: boolean; contentId: string }>('createEducationalContent', payload),

  updateEducationalContent: (payload: {
    contentId: string;
    updates: Partial<EducationalContentDoc>;
    changeSummary?: string;
  }) => callCloudFn<typeof payload, { success: boolean; version: number }>('updateEducationalContent', payload),

  publishEducationalContent: (contentId: string, reviewComments?: string) =>
    callCloudFn<{ contentId: string; reviewComments?: string }, { success: boolean; version: number }>(
      'publishEducationalContent',
      { contentId, reviewComments }
    ),

  archiveEducationalContent: (contentId: string, reason?: string) =>
    callCloudFn<{ contentId: string; reason?: string }, { success: boolean }>('archiveEducationalContent', {
      contentId,
      reason,
    }),

  // Dashboard, Settings & Audit Logs
  getAdminDashboard: () =>
    callCloudFn<undefined, { success: boolean; metrics: AdminDashboardMetrics }>('getAdminDashboard'),

  getAppSettings: () => callCloudFn<undefined, { success: boolean; settings: AppSettingsDoc }>('getAppSettings'),

  updateAppSettings: (payload: Partial<AppSettingsDoc>) =>
    callCloudFn<typeof payload, { success: boolean; settings: AppSettingsDoc }>('updateAppSettings', payload),

  getAuditLogs: (params?: { pageSize?: number; actionFilter?: string; resultFilter?: string; cursorId?: string }) =>
    callCloudFn<
      typeof params,
      { success: boolean; logs: AdminAuditLogDoc[]; nextCursorId: string | null }
    >('getAuditLogs', params),

  // External Integrations & API Configuration Manager
  getIntegrationList: (params?: { category?: string; search?: string }) =>
    callCloudFn<
      typeof params,
      {
        items: IntegrationConfigDoc[];
        categories: IntegrationCategory[];
        canManageSecrets: boolean;
      }
    >('getIntegrationList', params),

  createIntegration: (payload: {
    integrationId?: string;
    name: string;
    provider?: string;
    category: IntegrationCategory;
    description?: string;
    publicConfig?: IntegrationPublicConfig;
    requiredFields?: string[];
    secretFields?: ('apiKey' | 'secretKey' | 'webhookSecret')[];
    secrets?: { apiKey?: string; secretKey?: string; webhookSecret?: string };
    isEnabled?: boolean;
    documentationUrl?: string;
    setupInstructions?: string;
  }) => callCloudFn<typeof payload, { integration: IntegrationConfigDoc }>('createIntegration', payload),

  updateIntegration: (payload: {
    integrationId: string;
    name?: string;
    description?: string;
    category?: IntegrationCategory;
    publicConfig?: IntegrationPublicConfig;
    requiredFields?: string[];
    documentationUrl?: string;
    setupInstructions?: string;
  }) => callCloudFn<typeof payload, { integration: IntegrationConfigDoc }>('updateIntegration', payload),

  updateIntegrationSecret: (payload: {
    integrationId: string;
    apiKey?: string;
    secretKey?: string;
    webhookSecret?: string;
  }) =>
    callCloudFn<
      typeof payload,
      { integration: IntegrationConfigDoc; storageMode: 'secret_manager' | 'encrypted_vault' }
    >('updateIntegrationSecret', payload),

  deleteIntegration: (integrationId: string) =>
    callCloudFn<{ integrationId: string }, { success: boolean; integrationId: string }>('deleteIntegration', {
      integrationId,
    }),

  toggleIntegration: (integrationId: string, isEnabled: boolean) =>
    callCloudFn<{ integrationId: string; isEnabled: boolean }, { integration: IntegrationConfigDoc }>(
      'toggleIntegration',
      { integrationId, isEnabled }
    ),

  testIntegrationConnection: (integrationId: string) =>
    callCloudFn<
      { integrationId: string },
      IntegrationTestResult & { integration: IntegrationConfigDoc }
    >('testIntegrationConnection', { integrationId }),

  getIntegrationStatus: (integrationId: string) =>
    callCloudFn<{ integrationId: string }, Partial<IntegrationConfigDoc>>('getIntegrationStatus', {
      integrationId,
    }),

  // Phase 2: PubMed Research Integration
  searchPubMed: (filters: PubMedSearchFilters) =>
    callCloudFn<PubMedSearchFilters, { success: boolean } & PubMedSearchResponse>('searchPubMed', filters),

  importPubMedPapers: (payload: {
    pmids?: string[];
    articles?: PubMedArticleRecord[];
    topicId?: string;
    researchArea?: string;
    queryUsed?: string;
    defaultPublicationStatus?: 'draft' | 'pending_review' | 'published';
  }) => callCloudFn<typeof payload, { success: boolean; summary: PubMedImportResult }>('importPubMedPapers', payload),

  importAllPubMedResults: (payload: {
    searchInput: PubMedSearchFilters;
    topicId?: string;
    researchArea?: string;
    maxImportCap?: number;
    defaultPublicationStatus?: 'draft' | 'pending_review' | 'published';
  }) =>
    callCloudFn<typeof payload, { success: boolean; summary: PubMedImportResult }>(
      'importAllPubMedResultsFn',
      payload
    ),

  getPubMedRelatedPapers: (pmid: string) =>
    callCloudFn<{ pmid: string }, { success: boolean; items: PubMedArticleRecord[] }>(
      'getPubMedRelatedPapers',
      { pmid }
    ),

  listResearchPapers: (filters?: {
    search?: string;
    category?: string;
    publicationStatus?: string;
    verificationStatus?: string;
    fullTextAvailability?: string;
    journal?: string;
    topicId?: string;
    limitCount?: number;
  }) => callCloudFn<typeof filters, { success: boolean; items: ResearchPaperDoc[]; total: number }>('listResearchPapersFn', filters),

  updateResearchPaperMeta: (payload: {
    paperId: string;
    researchArea?: string;
    keywords?: string[];
    topicIds?: string[];
    editorialNotes?: string;
  }) => callCloudFn<typeof payload, { success: boolean; paper: ResearchPaperDoc }>('updateResearchPaperMetaFn', payload),

  reviewResearchPaper: (payload: {
    paperId: string;
    action: 'approve_publish' | 'mark_pending_review' | 'archive' | 'reject';
    editorialNotes?: string;
  }) => callCloudFn<typeof payload, { success: boolean; paper: ResearchPaperDoc }>('reviewResearchPaperFn', payload),

  listResearchTopics: () =>
    callCloudFn<undefined, { success: boolean; items: ResearchTopicDoc[] }>('listResearchTopicsFn'),

  upsertResearchTopic: (payload: {
    id?: string;
    topicName: string;
    description?: string;
    category: string;
    keywords: string[];
    searchQuery: string;
    updateFrequency: 'daily' | 'weekly' | 'monthly' | 'manual';
    isActive: boolean;
    autoDiscoveryEnabled?: boolean;
    dateWindowDays?: number;
    overlapHours?: number;
    maxResultsPerRun?: number;
    sortBy?: 'most_recent' | 'publication_date' | 'best_match';
  }) => callCloudFn<typeof payload, { success: boolean; topic: ResearchTopicDoc }>('upsertResearchTopicFn', payload),

  deleteResearchTopic: (topicId: string) =>
    callCloudFn<{ topicId: string }, { success: boolean; topicId: string }>('deleteResearchTopicFn', { topicId }),

  runTopicDiscoveryNow: (topicId: string) =>
    callCloudFn<{ topicId: string }, { success: boolean; summary: PubMedImportResult }>(
      'runTopicDiscoveryNowFn',
      { topicId }
    ),

  listResearchJobs: (filters?: { status?: string; topicId?: string; limitCount?: number }) =>
    callCloudFn<typeof filters, { success: boolean; items: ResearchJobDoc[] }>('listResearchJobsFn', filters),

  cancelResearchJob: (jobId: string) =>
    callCloudFn<{ jobId: string }, { success: boolean; job: ResearchJobDoc }>('cancelResearchJobFn', { jobId }),

  retryResearchJob: (jobId: string) =>
    callCloudFn<{ jobId: string }, { success: boolean; summary: PubMedImportResult }>('retryResearchJobFn', { jobId }),

  // Phase 3: Admin-Controlled AI Configuration, Prompts & Templates
  getAIConfiguration: () =>
    callCloudFn<undefined, { success: boolean; config: AIConfigurationDoc }>('getAIConfigurationFn'),

  updateAIConfiguration: (updates: Partial<AIConfigurationDoc>) =>
    callCloudFn<Partial<AIConfigurationDoc>, { success: boolean; config: AIConfigurationDoc }>(
      'updateAIConfigurationFn',
      updates
    ),

  listAIModels: () =>
    callCloudFn<
      undefined,
      {
        success: boolean;
        activeModel: string;
        fallbackModel: string;
        fallbackChain: string[];
        models: AIModelConfig[];
        featureModels: Partial<Record<AIFeatureKey, string>>;
      }
    >('listAIModelsFn'),

  upsertAIModel: (modelInput: Partial<AIModelConfig> & { modelId: string }) =>
    callCloudFn<typeof modelInput, { success: boolean; config: AIConfigurationDoc }>('upsertAIModelFn', modelInput),

  setDefaultAndFallbackModel: (payload: {
    activeModel: string;
    fallbackModel: string;
    fallbackChain?: string[];
    featureModels?: Partial<Record<AIFeatureKey, string>>;
  }) =>
    callCloudFn<typeof payload, { success: boolean; config: AIConfigurationDoc }>(
      'setDefaultAndFallbackModelFn',
      payload
    ),

  listPromptTemplates: (featureKey?: string) =>
    callCloudFn<{ featureKey?: string }, { success: boolean; items: AIPromptTemplateDoc[] }>(
      'listPromptTemplatesFn',
      { featureKey }
    ),

  createPromptTemplate: (payload: Partial<AIPromptTemplateDoc> & { name: string; featureKey: string; userPromptTemplate: string }) =>
    callCloudFn<typeof payload, { success: boolean; prompt: AIPromptTemplateDoc }>('createPromptTemplateFn', payload),

  updatePromptTemplate: (payload: {
    promptId: string;
    updates: Partial<AIPromptTemplateDoc> & { changeNote?: string };
  }) =>
    callCloudFn<typeof payload, { success: boolean; prompt: AIPromptTemplateDoc }>('updatePromptTemplateFn', payload),

  getPromptVersions: (promptId: string) =>
    callCloudFn<{ promptId: string }, { success: boolean; versions: AIPromptVersionDoc[] }>(
      'getPromptVersionsFn',
      { promptId }
    ),

  rollbackPromptVersion: (promptId: string, versionNumber: number) =>
    callCloudFn<{ promptId: string; versionNumber: number }, { success: boolean; prompt: AIPromptTemplateDoc }>(
      'rollbackPromptVersionFn',
      { promptId, versionNumber }
    ),

  deletePromptTemplate: (promptId: string) =>
    callCloudFn<{ promptId: string }, { success: boolean; promptId: string }>('deletePromptTemplateFn', {
      promptId,
    }),

  testPromptTemplate: (payload: {
    featureKey?: AIFeatureKey;
    systemInstruction: string;
    userPromptTemplate: string;
    variables?: Record<string, string>;
    modelOverride?: string;
    expectJson?: boolean;
  }) =>
    callCloudFn<
      typeof payload,
      {
        success: boolean;
        output: string;
        executedModel: string;
        requestedModel: string;
        fallbackUsed: boolean;
        tokenUsage: { inputTokens: number; outputTokens: number; totalTokens: number; estimatedCostUsd: number };
        latencyMs: number;
      }
    >('testPromptTemplateFn', payload),

  listOutputTemplates: (featureKey?: string) =>
    callCloudFn<{ featureKey?: string }, { success: boolean; items: OutputTemplateDoc[] }>(
      'listOutputTemplatesFn',
      { featureKey }
    ),

  upsertOutputTemplate: (payload: Partial<OutputTemplateDoc> & { name: string; featureKey: string }) =>
    callCloudFn<typeof payload, { success: boolean; template: OutputTemplateDoc }>('upsertOutputTemplateFn', payload),

  deleteOutputTemplate: (templateId: string) =>
    callCloudFn<{ templateId: string }, { success: boolean; templateId: string }>('deleteOutputTemplateFn', {
      templateId,
    }),

  getAIUsageSummary: (limitCount = 150) =>
    callCloudFn<
      { limitCount?: number },
      { success: boolean; summary: AIUsageSummaryMetrics; quotas: AIConfigurationDoc['quotas'] }
    >('getAIUsageSummaryFn', { limitCount }),

  // Phase 3: Research Intelligence
  analyzeResearchPaper: (payload: {
    paperId: string;
    inlinePaper?: Record<string, unknown>;
    language?: string;
    writingStyle?: string;
    promptId?: string;
    outputTemplateId?: string;
    modelOverride?: string;
  }) =>
    callCloudFn<typeof payload, { success: boolean; analysis: ResearchAnalysisDoc }>(
      'analyzeResearchPaperFn',
      payload
    ),

  askPaperQuestion: (payload: {
    paperId: string;
    inlinePaper?: Record<string, unknown>;
    question: string;
    language?: string;
  }) =>
    callCloudFn<
      typeof payload,
      {
        success: boolean;
        answer: string;
        directEvidenceFromPaper: string[];
        limitationsOrMissingDetails: string;
        confidenceLevel: string;
        modelUsed: string;
        fallbackUsed: boolean;
      }
    >('askPaperQuestionFn', payload),

  generateLiteratureReview: (payload: {
    topic: string;
    paperIds: string[];
    inlinePapers?: Array<Record<string, unknown>>;
    writingStyle?: string;
    language?: string;
    category?: string;
    educationLevel?: string;
  }) =>
    callCloudFn<typeof payload, { success: boolean; content: AIGeneratedContentDoc }>(
      'generateLiteratureReviewFn',
      payload
    ),

  analyzeResearchGaps: (payload: {
    topicOrCategory: string;
    paperIds: string[];
    inlinePapers?: Array<Record<string, unknown>>;
    language?: string;
    writingStyle?: string;
    isPublic?: boolean;
  }) =>
    callCloudFn<typeof payload, { success: boolean; report: ResearchGapReportDoc }>('analyzeResearchGapsFn', payload),

  generateResearchQuestions: (payload: {
    topic: string;
    paperIds?: string[];
    inlinePapers?: Array<Record<string, unknown>>;
    educationLevel?: string;
    language?: string;
  }) => callCloudFn<typeof payload, { success: boolean } & Record<string, unknown>>('generateResearchQuestionsFn', payload),

  compareResearchPapers: (payload: {
    paperIds: string[];
    inlinePapers?: Array<Record<string, unknown>>;
    focusCriteria?: string;
    language?: string;
  }) => callCloudFn<typeof payload, { success: boolean } & Record<string, unknown>>('compareResearchPapersFn', payload),

  listResearchAnalyses: () =>
    callCloudFn<undefined, { success: boolean; items: ResearchAnalysisDoc[] }>('listResearchAnalysesFn'),

  listResearchGapReports: () =>
    callCloudFn<undefined, { success: boolean; items: ResearchGapReportDoc[] }>('listResearchGapReportsFn'),

  // Phase 3: Content Generation & Review
  generatePharmacyNotes: (payload: Record<string, unknown>) =>
    callCloudFn<typeof payload, { success: boolean; content: AIGeneratedContentDoc }>('generatePharmacyNotesFn', payload),

  generatePharmacyMcqs: (payload: Record<string, unknown>) =>
    callCloudFn<typeof payload, { success: boolean; content: AIGeneratedContentDoc }>('generatePharmacyMcqsFn', payload),

  generatePharmacyTutorial: (payload: Record<string, unknown>) =>
    callCloudFn<typeof payload, { success: boolean; content: AIGeneratedContentDoc }>('generatePharmacyTutorialFn', payload),

  generateResearchArticle: (payload: Record<string, unknown>) =>
    callCloudFn<typeof payload, { success: boolean; content: AIGeneratedContentDoc }>('generateResearchArticleFn', payload),

  generateTopicOrDrugExplanation: (payload: Record<string, unknown>) =>
    callCloudFn<typeof payload, { success: boolean; content: AIGeneratedContentDoc }>(
      'generateTopicOrDrugExplanationFn',
      payload
    ),

  generateDiagramSpecification: (payload: {
    topic: string;
    diagramType?: DiagramSpecification['diagramType'];
    contextText?: string;
    language?: string;
  }) =>
    callCloudFn<typeof payload, { success: boolean; diagramSpec: DiagramSpecification; modelUsed: string }>(
      'generateDiagramSpecificationFn',
      payload
    ),

  listGeneratedContent: (filters?: {
    contentType?: string;
    publicationStatus?: string;
    category?: string;
    limitCount?: number;
  }) =>
    callCloudFn<typeof filters, { success: boolean; items: AIGeneratedContentDoc[] }>(
      'listGeneratedContentFn',
      filters
    ),

  reviewGeneratedContent: (payload: {
    contentId: string;
    action: 'submit_review' | 'approve' | 'reject' | 'request_revision' | 'publish' | 'edit';
    reviewComments?: string;
    title?: string;
    markdownBody?: string;
    structuredBody?: Record<string, unknown>;
  }) =>
    callCloudFn<typeof payload, { success: boolean; content: AIGeneratedContentDoc }>(
      'reviewGeneratedContentFn',
      payload
    ),

  restoreGeneratedContentVersion: (contentId: string, targetVersion: number) =>
    callCloudFn<{ contentId: string; targetVersion: number }, { success: boolean; content: AIGeneratedContentDoc }>(
      'restoreGeneratedContentVersionFn',
      { contentId, targetVersion }
    ),

  batchGenerateFromPapers: (payload: {
    paperIds: string[];
    operations: Array<'summarize' | 'notes' | 'mcqs' | 'article'>;
    educationLevel?: string;
    language?: string;
    writingStyle?: string;
  }) =>
    callCloudFn<
      typeof payload,
      { success: boolean; jobId: string; processedItems: number; failedItems: number; resultIds: string[] }
    >('batchGenerateFromPapersFn', payload),

  listAIGenerationJobs: () =>
    callCloudFn<undefined, { success: boolean; items: AIGenerationJobDoc[] }>('listAIGenerationJobsFn'),

  // Writing Studio Cloud Functions v2
  createWritingDocument: (payload: Record<string, unknown>) =>
    callCloudFn<typeof payload, { success: boolean; document: Record<string, unknown> }>('createWritingDocumentFn', payload),

  updateWritingDocument: (payload: {
    docId: string;
    updates: Record<string, unknown>;
    expectedRevision?: number;
    createSnapshot?: boolean;
    snapshotLabel?: string;
    snapshotType?: string;
    changeSummary?: string;
  }) =>
    callCloudFn<typeof payload, { success: boolean; document: Record<string, unknown>; revisionNumber: number }>(
      'updateWritingDocumentFn',
      payload
    ),

  manageWritingShareLink: (docId: string, permission: 'private' | 'view' | 'comment' | 'edit') =>
    callCloudFn<
      { docId: string; permission: 'private' | 'view' | 'comment' | 'edit' },
      { success: boolean; shareSettings: { isEnabled: boolean; permission: string; shareToken: string; updatedAt: string } }
    >('manageWritingShareLinkFn', { docId, permission }),

  resolveWritingShareToken: (token: string) =>
    callCloudFn<{ token: string }, { success: boolean; permission: 'view' | 'comment' | 'edit'; document: Record<string, unknown> }>(
      'resolveWritingShareTokenFn',
      { token }
    ),

  runWritingAIAction: (payload: Record<string, unknown>) =>
    callCloudFn<
      typeof payload,
      {
        success: boolean;
        modelUsed: string;
        fallbackUsed: boolean;
        inputTokens: number;
        outputTokens: number;
        estimatedCostUsd: number;
        result: Record<string, unknown>;
      }
    >('writingAIActionFn', payload),

  adminUpdateWritingSettings: (payload: Record<string, unknown>) =>
    callCloudFn<typeof payload, { success: boolean; settings: Record<string, unknown> }>('adminUpdateWritingSettingsFn', payload),

  adminUpsertWritingDocType: (payload: Record<string, unknown>) =>
    callCloudFn<typeof payload, { success: boolean; docType: Record<string, unknown> }>('adminUpsertWritingDocTypeFn', payload),

  adminUpsertWritingPrompt: (payload: Record<string, unknown>) =>
    callCloudFn<typeof payload, { success: boolean; prompt: Record<string, unknown> }>('adminUpsertWritingPromptFn', payload),

  adminGetWritingAnalytics: () =>
    callCloudFn<undefined, { success: boolean } & Record<string, unknown>>('adminGetWritingAnalyticsFn'),
};
