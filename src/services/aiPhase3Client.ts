import { auth } from '../firebase/config';
import { firebaseCloudFunctions } from '../firebase/cloudFunctionsClient';
import { adminAuthService } from './adminAuthService';
import type {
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

export interface PublicAIOptions {
  aiEnabled: boolean;
  enabledFeatures: Record<AIFeatureKey, boolean>;
  activeModelDisplay: string;
  educationLevels: string[];
  researchCategories: string[];
  difficultyLevels: string[];
  supportedLanguages: string[];
  writingStyles: string[];
  allowAbstractOnlyAnalysis: boolean;
  enableDiagramSpecification: boolean;
}

function shouldFallbackToExpress(err: unknown): boolean {
  const msg = String((err as { message?: string })?.message || '').toLowerCase();
  return (
    msg.includes('not found') ||
    msg.includes('internal') ||
    msg.includes('unavailable') ||
    msg.includes('cors') ||
    msg.includes('network')
  );
}

async function getBearerHeaders(preferAdmin = true): Promise<HeadersInit> {
  if (preferAdmin && adminAuthService.isAuthenticated()) {
    return adminAuthService.getLiveBearerHeaders();
  }
  const fbUser = auth.currentUser;
  if (fbUser) {
    try {
      const idToken = await fbUser.getIdToken();
      return { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` };
    } catch {
      // ignore token refresh failure
    }
  }
  if (adminAuthService.isAuthenticated()) {
    return adminAuthService.getLiveBearerHeaders();
  }
  return { 'Content-Type': 'application/json' };
}

async function expressRequest<T>(url: string, init?: RequestInit, preferAdmin = true): Promise<T> {
  const headers = await getBearerHeaders(preferAdmin);
  const res = await fetch(url, {
    ...init,
    headers: {
      ...headers,
      ...(init?.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok || data.success === false) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

function canUseUserCloudFunctions(): boolean {
  return Boolean(auth.currentUser);
}

export const aiPhase3Client = {
  // ---------------- Admin Config & Models ----------------

  async getConfiguration(): Promise<AIConfigurationDoc> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.getAIConfiguration();
        return res.config;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ config: AIConfigurationDoc }>('/api/admin/ai/config');
    return res.config;
  },

  async updateConfiguration(updates: Partial<AIConfigurationDoc>): Promise<AIConfigurationDoc> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.updateAIConfiguration(updates);
        return res.config;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ config: AIConfigurationDoc }>('/api/admin/ai/config', {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    return res.config;
  },

  async upsertModel(modelInput: Partial<AIModelConfig> & { modelId: string }): Promise<AIConfigurationDoc> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.upsertAIModel(modelInput);
        return res.config;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ config: AIConfigurationDoc }>('/api/admin/ai/models', {
      method: 'POST',
      body: JSON.stringify(modelInput),
    });
    return res.config;
  },

  async setModelRouting(payload: {
    activeModel: string;
    fallbackModel: string;
    fallbackChain?: string[];
    featureModels?: Partial<Record<AIFeatureKey, string>>;
  }): Promise<AIConfigurationDoc> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.setDefaultAndFallbackModel(payload);
        return res.config;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ config: AIConfigurationDoc }>('/api/admin/ai/models/routing', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return res.config;
  },

  // ---------------- Prompts & Versioning ----------------

  async listPrompts(featureKey?: string): Promise<AIPromptTemplateDoc[]> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.listPromptTemplates(featureKey);
        return res.items || [];
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const qs = featureKey ? `?featureKey=${encodeURIComponent(featureKey)}` : '';
    const res = await expressRequest<{ items: AIPromptTemplateDoc[] }>(`/api/admin/ai/prompts${qs}`);
    return res.items || [];
  },

  async createPrompt(
    payload: Partial<AIPromptTemplateDoc> & { name: string; featureKey: string; userPromptTemplate: string }
  ): Promise<AIPromptTemplateDoc> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.createPromptTemplate(payload);
        return res.prompt;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ prompt: AIPromptTemplateDoc }>('/api/admin/ai/prompts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.prompt;
  },

  async updatePrompt(
    promptId: string,
    updates: Partial<AIPromptTemplateDoc> & { changeNote?: string }
  ): Promise<AIPromptTemplateDoc> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.updatePromptTemplate({ promptId, updates });
        return res.prompt;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ prompt: AIPromptTemplateDoc }>(
      `/api/admin/ai/prompts/${encodeURIComponent(promptId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ updates }),
      }
    );
    return res.prompt;
  },

  async getPromptVersions(promptId: string): Promise<AIPromptVersionDoc[]> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.getPromptVersions(promptId);
        return res.versions || [];
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ versions: AIPromptVersionDoc[] }>(
      `/api/admin/ai/prompts/${encodeURIComponent(promptId)}/versions`
    );
    return res.versions || [];
  },

  async rollbackPromptVersion(promptId: string, versionNumber: number): Promise<AIPromptTemplateDoc> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.rollbackPromptVersion(promptId, versionNumber);
        return res.prompt;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ prompt: AIPromptTemplateDoc }>(
      `/api/admin/ai/prompts/${encodeURIComponent(promptId)}/rollback`,
      {
        method: 'POST',
        body: JSON.stringify({ versionNumber }),
      }
    );
    return res.prompt;
  },

  async deletePrompt(promptId: string): Promise<void> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        await firebaseCloudFunctions.deletePromptTemplate(promptId);
        return;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    await expressRequest<{ success: boolean }>(`/api/admin/ai/prompts/${encodeURIComponent(promptId)}`, {
      method: 'DELETE',
    });
  },

  async testPrompt(payload: {
    featureKey?: AIFeatureKey;
    systemInstruction: string;
    userPromptTemplate: string;
    variables?: Record<string, string>;
    modelOverride?: string;
    expectJson?: boolean;
  }) {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        return await firebaseCloudFunctions.testPromptTemplate(payload);
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    return expressRequest<{
      output: string;
      executedModel: string;
      requestedModel: string;
      fallbackUsed: boolean;
      tokenUsage: { inputTokens: number; outputTokens: number; totalTokens: number; estimatedCostUsd: number };
      latencyMs: number;
    }>('/api/admin/ai/prompts/test', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // ---------------- Output Templates ----------------

  async listOutputTemplates(featureKey?: string): Promise<OutputTemplateDoc[]> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.listOutputTemplates(featureKey);
        return res.items || [];
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const qs = featureKey ? `?featureKey=${encodeURIComponent(featureKey)}` : '';
    const res = await expressRequest<{ items: OutputTemplateDoc[] }>(`/api/admin/ai/output-templates${qs}`);
    return res.items || [];
  },

  async upsertOutputTemplate(
    payload: Partial<OutputTemplateDoc> & { name: string; featureKey: string }
  ): Promise<OutputTemplateDoc> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.upsertOutputTemplate(payload);
        return res.template;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ template: OutputTemplateDoc }>('/api/admin/ai/output-templates', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.template;
  },

  async deleteOutputTemplate(templateId: string): Promise<void> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        await firebaseCloudFunctions.deleteOutputTemplate(templateId);
        return;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    await expressRequest<{ success: boolean }>(
      `/api/admin/ai/output-templates/${encodeURIComponent(templateId)}`,
      { method: 'DELETE' }
    );
  },

  // ---------------- Usage & Governance ----------------

  async getUsageSummary(
    limitCount = 150
  ): Promise<{ summary: AIUsageSummaryMetrics; quotas: AIConfigurationDoc['quotas'] }> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.getAIUsageSummary(limitCount);
        return { summary: res.summary, quotas: res.quotas };
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    return expressRequest<{ summary: AIUsageSummaryMetrics; quotas: AIConfigurationDoc['quotas'] }>(
      `/api/admin/ai/usage?limitCount=${limitCount}`
    );
  },

  async listGeneratedContent(filters?: {
    contentType?: string;
    publicationStatus?: string;
    category?: string;
  }): Promise<AIGeneratedContentDoc[]> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.listGeneratedContent(filters);
        return res.items || [];
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const qs = new URLSearchParams();
    if (filters?.contentType && filters.contentType !== 'all') qs.set('contentType', filters.contentType);
    if (filters?.publicationStatus && filters.publicationStatus !== 'all') {
      qs.set('publicationStatus', filters.publicationStatus);
    }
    if (filters?.category && filters.category !== 'all') qs.set('category', filters.category);
    const res = await expressRequest<{ items: AIGeneratedContentDoc[] }>(
      `/api/admin/ai/content${qs.toString() ? `?${qs.toString()}` : ''}`
    );
    return res.items || [];
  },

  async adminGenerateContent(payload: {
    mode: 'pharmacy_note' | 'mcq_set' | 'tutorial' | 'research_article' | 'topic_explanation' | 'drug_explanation';
    topic: string;
    category?: string;
    educationLevel?: string;
    difficulty?: string;
    writingStyle?: string;
    language?: string;
    questionCount?: number;
    paperIds?: string[];
    inlinePapers?: Array<Record<string, unknown>>;
    promptId?: string;
    outputTemplateId?: string;
  }): Promise<AIGeneratedContentDoc> {
    const res = await expressRequest<{ content: AIGeneratedContentDoc }>('/api/admin/ai/content/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.content;
  },

  async reviewGeneratedContent(payload: {
    contentId: string;
    action: 'submit_review' | 'approve' | 'reject' | 'request_revision' | 'publish' | 'edit';
    reviewComments?: string;
    title?: string;
    markdownBody?: string;
    structuredBody?: Record<string, unknown>;
  }): Promise<AIGeneratedContentDoc> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.reviewGeneratedContent(payload);
        return res.content;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const { contentId, ...body } = payload;
    const res = await expressRequest<{ content: AIGeneratedContentDoc }>(
      `/api/admin/ai/content/${encodeURIComponent(contentId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );
    return res.content;
  },

  async restoreContentVersion(contentId: string, targetVersion: number): Promise<AIGeneratedContentDoc> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.restoreGeneratedContentVersion(contentId, targetVersion);
        return res.content;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ content: AIGeneratedContentDoc }>(
      `/api/admin/ai/content/${encodeURIComponent(contentId)}/restore`,
      {
        method: 'POST',
        body: JSON.stringify({ targetVersion }),
      }
    );
    return res.content;
  },

  async runBatchPapers(payload: {
    paperIds: string[];
    operations: Array<'summarize' | 'notes' | 'mcqs' | 'article'>;
    educationLevel?: string;
    language?: string;
    writingStyle?: string;
  }): Promise<{ job?: AIGenerationJobDoc; processedItems: number; failedItems: number; resultIds: string[] }> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        return await firebaseCloudFunctions.batchGenerateFromPapers(payload);
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ job: AIGenerationJobDoc }>('/api/admin/ai/batch', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return {
      job: res.job,
      processedItems: res.job.processedItems,
      failedItems: res.job.failedItems,
      resultIds: res.job.resultIds,
    };
  },

  async listJobs(): Promise<AIGenerationJobDoc[]> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.listAIGenerationJobs();
        return res.items || [];
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ items: AIGenerationJobDoc[] }>('/api/admin/ai/jobs');
    return res.items || [];
  },

  async listAnalyses(): Promise<ResearchAnalysisDoc[]> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.listResearchAnalyses();
        return res.items || [];
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ items: ResearchAnalysisDoc[] }>('/api/admin/ai/analyses');
    return res.items || [];
  },

  // ---------------- Public / User Research & Study Intelligence ----------------

  async getPublicOptions(): Promise<PublicAIOptions> {
    return expressRequest<PublicAIOptions>('/api/ai/phase3/public-options', undefined, false);
  },

  async analyzePaper(payload: {
    paperId: string;
    inlinePaper?: Record<string, unknown>;
    language?: string;
    writingStyle?: string;
  }): Promise<ResearchAnalysisDoc> {
    if (canUseUserCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.analyzeResearchPaper(payload);
        return res.analysis;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ analysis: ResearchAnalysisDoc }>(
      '/api/ai/phase3/research/analyze',
      { method: 'POST', body: JSON.stringify(payload) },
      false
    );
    return res.analysis;
  },

  async askPaperQuestion(payload: {
    paperId: string;
    inlinePaper?: Record<string, unknown>;
    question: string;
    language?: string;
  }) {
    if (canUseUserCloudFunctions()) {
      try {
        return await firebaseCloudFunctions.askPaperQuestion(payload);
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    return expressRequest<{
      answer: string;
      directEvidenceFromPaper: string[];
      limitationsOrMissingDetails: string;
      confidenceLevel: string;
      modelUsed: string;
      fallbackUsed: boolean;
    }>('/api/ai/phase3/research/qa', { method: 'POST', body: JSON.stringify(payload) }, false);
  },

  async generateLiteratureReview(payload: {
    topic: string;
    paperIds: string[];
    inlinePapers?: Array<Record<string, unknown>>;
    writingStyle?: string;
    language?: string;
    category?: string;
    educationLevel?: string;
  }): Promise<AIGeneratedContentDoc> {
    if (canUseUserCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.generateLiteratureReview(payload);
        return res.content;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ content: AIGeneratedContentDoc }>(
      '/api/ai/phase3/research/literature-review',
      { method: 'POST', body: JSON.stringify(payload) },
      false
    );
    return res.content;
  },

  async analyzeResearchGaps(payload: {
    topicOrCategory: string;
    paperIds: string[];
    inlinePapers?: Array<Record<string, unknown>>;
    language?: string;
    writingStyle?: string;
    isPublic?: boolean;
  }): Promise<ResearchGapReportDoc> {
    if (canUseUserCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.analyzeResearchGaps(payload);
        return res.report;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ report: ResearchGapReportDoc }>(
      '/api/ai/phase3/research/gaps',
      { method: 'POST', body: JSON.stringify(payload) },
      false
    );
    return res.report;
  },

  async listGapReports(): Promise<ResearchGapReportDoc[]> {
    if (canUseUserCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.listResearchGapReports();
        return res.items || [];
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ items: ResearchGapReportDoc[] }>(
      '/api/ai/phase3/research/gap-reports',
      undefined,
      false
    );
    return res.items || [];
  },

  async generateResearchQuestions(payload: {
    topic: string;
    paperIds?: string[];
    inlinePapers?: Array<Record<string, unknown>>;
    educationLevel?: string;
    language?: string;
  }) {
    if (canUseUserCloudFunctions()) {
      try {
        return await firebaseCloudFunctions.generateResearchQuestions(payload);
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    return expressRequest<Record<string, unknown>>(
      '/api/ai/phase3/research/questions',
      { method: 'POST', body: JSON.stringify(payload) },
      false
    );
  },

  async comparePapers(payload: {
    paperIds: string[];
    inlinePapers?: Array<Record<string, unknown>>;
    focusCriteria?: string;
    language?: string;
  }) {
    if (canUseUserCloudFunctions()) {
      try {
        return await firebaseCloudFunctions.compareResearchPapers(payload);
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    return expressRequest<Record<string, unknown>>(
      '/api/ai/phase3/research/compare',
      { method: 'POST', body: JSON.stringify(payload) },
      false
    );
  },

  async generateStudyContent(payload: {
    mode: 'pharmacy_note' | 'mcq_set' | 'tutorial' | 'research_article' | 'topic_explanation' | 'drug_explanation';
    topic: string;
    category?: string;
    educationLevel?: string;
    difficulty?: string;
    writingStyle?: string;
    language?: string;
    questionCount?: number;
    paperIds?: string[];
    inlinePapers?: Array<Record<string, unknown>>;
  }): Promise<AIGeneratedContentDoc> {
    if (canUseUserCloudFunctions()) {
      try {
        const fnMap = {
          pharmacy_note: firebaseCloudFunctions.generatePharmacyNotes,
          mcq_set: firebaseCloudFunctions.generatePharmacyMcqs,
          tutorial: firebaseCloudFunctions.generatePharmacyTutorial,
          research_article: firebaseCloudFunctions.generateResearchArticle,
          topic_explanation: firebaseCloudFunctions.generateTopicOrDrugExplanation,
          drug_explanation: firebaseCloudFunctions.generateTopicOrDrugExplanation,
        } as const;
        const fn = fnMap[payload.mode];
        const res = await fn(payload);
        return res.content;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressRequest<{ content: AIGeneratedContentDoc }>(
      '/api/ai/phase3/study/generate',
      { method: 'POST', body: JSON.stringify(payload) },
      false
    );
    return res.content;
  },

  async generateDiagramSpec(payload: {
    topic: string;
    diagramType?: DiagramSpecification['diagramType'];
    contextText?: string;
    language?: string;
  }): Promise<{ diagramSpec: DiagramSpecification; modelUsed: string }> {
    if (canUseUserCloudFunctions()) {
      try {
        return await firebaseCloudFunctions.generateDiagramSpecification(payload);
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    return expressRequest<{ diagramSpec: DiagramSpecification; modelUsed: string }>(
      '/api/ai/phase3/study/diagram-spec',
      { method: 'POST', body: JSON.stringify(payload) },
      false
    );
  },
};
