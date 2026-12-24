import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { KnowledgeRepository } from './knowledgeRepository';
import { IntegrationConfigService } from './integrationConfigService';
import type { EvidenceType, ResearchPaperRecord } from '../types/researchIntelligence';

// Per Gemini API skill guidelines:
// Standard complex text / synthesis / JSON structured outputs -> 'gemini-4-hydrogen'
// Lightweight high-frequency classification -> 'gemini-3.1-flash-lite'
const MODEL_SYNTHESIS = 'gemini-4-hydrogen';
const MODEL_CLASSIFY = 'gemini-3.1-flash-lite';

// Reference pricing per 1M tokens (USD) for internal budget estimation
const PRICING_PER_M: Record<string, { input: number; output: number }> = {
  'gemini-4-hydrogen': { input: 0.15, output: 0.6 },
  'gemini-3.1-flash-lite': { input: 0.075, output: 0.3 },
};

const STRICT_SOURCE_GROUNDING_PREAMBLE = `You are the RxScholar Scientific Knowledge Engine.
STRICT SCIENTIFIC GROUNDING RULES:
1. Base EVERY factual statement, drug effect, pharmacokinetic figure, analytical parameter, and experimental result STRICTLY on the supplied scientific source data and established peer-reviewed pharmacopoeial/clinical facts provided in context.
2. NEVER fabricate DOIs, PMIDs, PMCIDs, journal titles, author names, sample sizes, p-values, clinical trials, or regulatory approvals.
3. Whenever requested evidence or specific quantitative metrics are missing from the supplied source text, explicitly output "Not reported in the available source." or "Insufficient source evidence."
4. Distinguish clearly between peer-reviewed empirical evidence and computational or theoretical interpretation.`;

const EVIDENCE_TYPES: EvidenceType[] = [
  'Systematic Review',
  'Meta-Analysis',
  'Randomized Controlled Trial',
  'Clinical Study',
  'Observational Study',
  'Preclinical In Vivo Study',
  'In Vitro Study',
  'In Silico Study',
  'Analytical Method Study',
  'Formulation Study',
  'Case Report',
  'Review Article',
  'Regulatory Document',
  'Insufficient Evidence',
];

export interface GeminiExecutionMeta {
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  generatedAt: string;
}

export class BudgetExceededError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BudgetExceededError';
  }
}

export class GeminiUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GeminiUnavailableError';
  }
}

class GeminiKnowledgeEngineClass {
  private activeConcurrency = 0;

  private getClient(): GoogleGenAI {
    try {
      return IntegrationConfigService.getGeminiClient();
    } catch (err: any) {
      throw new GeminiUnavailableError(
        err?.message ||
          'GEMINI_API_KEY is not configured in Settings → API & Integrations or server environment variables.'
      );
    }
  }

  public isConfigured(): boolean {
    return IntegrationConfigService.isGeminiAvailable();
  }

  public checkBudgetBeforeCall(kind: 'summary' | 'expansion' | 'general' = 'general'): void {
    const state = KnowledgeRepository.getState();
    const { budgetConfig, usageTracker } = state;

    if (usageTracker.budgetPaused) {
      throw new BudgetExceededError('AI Pipeline is paused because daily or monthly budget limits were reached.');
    }

    if (usageTracker.dailyEstimatedCostUsd >= budgetConfig.dailyUsdBudget) {
      if (budgetConfig.autoPauseOnBudgetExhausted) {
        usageTracker.budgetPaused = true;
        KnowledgeRepository.persist();
      }
      throw new BudgetExceededError(
        `Daily AI USD budget exhausted ($${usageTracker.dailyEstimatedCostUsd.toFixed(4)} / $${budgetConfig.dailyUsdBudget.toFixed(2)}).`
      );
    }

    if (usageTracker.monthlyEstimatedCostUsd >= budgetConfig.monthlyUsdBudget) {
      if (budgetConfig.autoPauseOnBudgetExhausted) {
        usageTracker.budgetPaused = true;
        KnowledgeRepository.persist();
      }
      throw new BudgetExceededError(
        `Monthly AI USD budget exhausted ($${usageTracker.monthlyEstimatedCostUsd.toFixed(4)} / $${budgetConfig.monthlyUsdBudget.toFixed(2)}).`
      );
    }

    if (kind === 'summary' && usageTracker.dailySummariesGenerated >= budgetConfig.maxAiSummariesPerDay) {
      throw new BudgetExceededError(
        `Daily AI summaries cap reached (${usageTracker.dailySummariesGenerated} / ${budgetConfig.maxAiSummariesPerDay}).`
      );
    }

    if (kind === 'expansion' && usageTracker.weeklyTopicExpansions >= budgetConfig.maxTopicExpansionsPerWeek) {
      throw new BudgetExceededError(
        `Weekly topic expansion cap reached (${usageTracker.weeklyTopicExpansions} / ${budgetConfig.maxTopicExpansionsPerWeek}).`
      );
    }
  }

  private recordUsage(model: string, inputTokens: number, outputTokens: number, kind: 'summary' | 'expansion' | 'general'): number {
    const rate = PRICING_PER_M[model] || PRICING_PER_M[MODEL_SYNTHESIS];
    const cost = (inputTokens / 1_000_000) * rate.input + (outputTokens / 1_000_000) * rate.output;
    const state = KnowledgeRepository.getState();
    const t = state.usageTracker;
    t.dailyRequests += 1;
    t.monthlyRequests += 1;
    t.dailyInputTokens += inputTokens;
    t.dailyOutputTokens += outputTokens;
    t.monthlyInputTokens += inputTokens;
    t.monthlyOutputTokens += outputTokens;
    t.dailyEstimatedCostUsd = Number((t.dailyEstimatedCostUsd + cost).toFixed(6));
    t.monthlyEstimatedCostUsd = Number((t.monthlyEstimatedCostUsd + cost).toFixed(6));
    if (kind === 'summary') t.dailySummariesGenerated += 1;
    if (kind === 'expansion') t.weeklyTopicExpansions += 1;
    t.lastUpdated = new Date().toISOString();
    KnowledgeRepository.persist();
    return Number(cost.toFixed(6));
  }

  private async runStructured<T>(params: {
    model: string;
    prompt: string;
    responseSchema: any;
    kind?: 'summary' | 'expansion' | 'general';
    thinkingLow?: boolean;
  }): Promise<{ data: T; meta: GeminiExecutionMeta }> {
    const kind = params.kind || 'general';
    this.checkBudgetBeforeCall(kind);

    const state = KnowledgeRepository.getState();
    while (this.activeConcurrency >= Math.max(1, state.budgetConfig.maxConcurrency)) {
      await new Promise((r) => setTimeout(r, 150));
    }

    this.activeConcurrency++;
    try {
      const ai = this.getClient();
      const maxAttempts = 3;
      let lastError: any;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const config: any = {
            systemInstruction: STRICT_SOURCE_GROUNDING_PREAMBLE,
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema,
          };
          if (params.thinkingLow && params.model === MODEL_SYNTHESIS) {
            config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
          }

          const response = await ai.models.generateContent({
            model: params.model,
            contents: params.prompt,
            config,
          });

          const rawText = response.text || '{}';
          const parsed = JSON.parse(rawText) as T;
          const usageMeta = (response as any).usageMetadata || {};
          const inputTokens = Number(usageMeta.promptTokenCount || Math.ceil(params.prompt.length / 4));
          const outputTokens = Number(usageMeta.candidatesTokenCount || Math.ceil(rawText.length / 4));
          const cost = this.recordUsage(params.model, inputTokens, outputTokens, kind);

          return {
            data: parsed,
            meta: {
              modelUsed: params.model,
              inputTokens,
              outputTokens,
              estimatedCostUsd: cost,
              generatedAt: new Date().toISOString(),
            },
          };
        } catch (err: any) {
          lastError = err;
          const status = err?.status || err?.code;
          const isRateLimit = status === 429 || String(err?.message || '').includes('429');
          const isTransient = isRateLimit || status === 503 || status === 500;
          const tracker = KnowledgeRepository.getState().usageTracker;
          if (isRateLimit) tracker.rateLimitHits += 1;

          if (attempt < maxAttempts && isTransient) {
            tracker.retriedCalls += 1;
            KnowledgeRepository.persist();
            const delay = Math.pow(2, attempt) * 600 + Math.floor(Math.random() * 250);
            await new Promise((r) => setTimeout(r, delay));
            continue;
          }

          tracker.failedCalls += 1;
          KnowledgeRepository.persist();
          throw err;
        }
      }
      throw lastError;
    } finally {
      this.activeConcurrency = Math.max(0, this.activeConcurrency - 1);
    }
  }

  // ------------------------------------------------------------------
  // 1. classifyResearch
  // ------------------------------------------------------------------
  public async classifyResearch(paper: {
    title: string;
    abstract: string;
    journal?: string;
    publicationTypes?: string[];
  }): Promise<{
    data: {
      categories: string[];
      evidenceType: EvidenceType;
      relatedTopics: string[];
      keywords: string[];
      clinicalSafetyFlag: boolean;
      policyReason: string;
    };
    meta: GeminiExecutionMeta;
  }> {
    return this.runStructured({
      model: MODEL_CLASSIFY,
      kind: 'general',
      prompt: `Classify this pharmaceutical/biomedical paper strictly from the supplied title, abstract, and publication types.
Determine whether it touches clinical dosage, contraindications, adverse events/safety, regulatory decisions, or direct patient treatment guidelines (clinicalSafetyFlag = true if yes).
Choose evidenceType strictly from: ${EVIDENCE_TYPES.join(', ')}.

Title: ${paper.title}
Journal: ${paper.journal || 'Not reported'}
Publication Types: ${(paper.publicationTypes || []).join(', ') || 'Not reported'}
Abstract: ${paper.abstract}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          categories: { type: Type.ARRAY, items: { type: Type.STRING } },
          evidenceType: { type: Type.STRING, enum: EVIDENCE_TYPES },
          relatedTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
          keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          clinicalSafetyFlag: { type: Type.BOOLEAN },
          policyReason: { type: Type.STRING },
        },
        required: ['categories', 'evidenceType', 'relatedTopics', 'keywords', 'clinicalSafetyFlag', 'policyReason'],
      },
    });
  }

  // ------------------------------------------------------------------
  // 2. summarizeResearch
  // ------------------------------------------------------------------
  public async summarizeResearch(paper: {
    title: string;
    abstract: string;
    journal: string;
    publicationYear: number;
    pmid?: string;
    doi?: string;
  }): Promise<{
    data: {
      overview: string;
      methodologySummary: string;
      keyResults: string[];
      clinicalOrScientificSignificance: string;
      evidenceStrength: string;
      gapsAndLimitations: string[];
    };
    meta: GeminiExecutionMeta;
  }> {
    return this.runStructured({
      model: MODEL_SYNTHESIS,
      kind: 'summary',
      thinkingLow: true,
      prompt: `Generate a structured academic research summary strictly grounded in this paper metadata and abstract.
If methodology or results or limitations are not reported in the abstract, write "Not reported in the available source." — never extrapolate or invent numbers.

Title: ${paper.title}
Journal (${paper.publicationYear}): ${paper.journal}
PMID: ${paper.pmid || 'N/A'} | DOI: ${paper.doi || 'N/A'}
Abstract: ${paper.abstract}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overview: { type: Type.STRING },
          methodologySummary: { type: Type.STRING },
          keyResults: { type: Type.ARRAY, items: { type: Type.STRING } },
          clinicalOrScientificSignificance: { type: Type.STRING },
          evidenceStrength: { type: Type.STRING },
          gapsAndLimitations: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'overview',
          'methodologySummary',
          'keyResults',
          'clinicalOrScientificSignificance',
          'evidenceStrength',
          'gapsAndLimitations',
        ],
      },
    });
  }

  // ------------------------------------------------------------------
  // 3. extractEvidence
  // ------------------------------------------------------------------
  public async extractEvidence(paper: { title: string; abstract: string }): Promise<{
    data: {
      studyDesign: string;
      populationOrModel: string;
      interventionOrMethod: string;
      comparator: string;
      primaryOutcomes: string[];
      safetySignals: string[];
      evidenceConfidence: number;
      sourceCoverageNotes: string;
    };
    meta: GeminiExecutionMeta;
  }> {
    return this.runStructured({
      model: MODEL_SYNTHESIS,
      kind: 'general',
      thinkingLow: true,
      prompt: `Extract structured scientific evidence strictly from the provided abstract. Do not invent sample sizes or comparators if missing; state "Not reported in the available source."

Title: ${paper.title}
Abstract: ${paper.abstract}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          studyDesign: { type: Type.STRING },
          populationOrModel: { type: Type.STRING },
          interventionOrMethod: { type: Type.STRING },
          comparator: { type: Type.STRING },
          primaryOutcomes: { type: Type.ARRAY, items: { type: Type.STRING } },
          safetySignals: { type: Type.ARRAY, items: { type: Type.STRING } },
          evidenceConfidence: { type: Type.NUMBER },
          sourceCoverageNotes: { type: Type.STRING },
        },
        required: [
          'studyDesign',
          'populationOrModel',
          'interventionOrMethod',
          'comparator',
          'primaryOutcomes',
          'safetySignals',
          'evidenceConfidence',
          'sourceCoverageNotes',
        ],
      },
    });
  }

  // ------------------------------------------------------------------
  // 4. expandTopic
  // ------------------------------------------------------------------
  public async expandTopic(params: {
    topicName: string;
    category: string;
    depth: 'basic' | 'detailed' | 'advanced';
    linkedPapers: Array<{ title: string; pmid?: string; doi?: string; abstract: string }>;
  }): Promise<{
    data: {
      introduction: string;
      learningObjectives: string[];
      overview: string;
      fundamentals: string;
      mechanismsOrPrinciples: string;
      practicalApplications: string;
      examplesAndCaseStudies: string;
      tablesOrComparisons: Array<{ title: string; headers: string[]; rows: string[][] }>;
      diagramsOrVisualDescriptions: Array<{ title: string; description: string; labels: string[] }>;
      examPreparationSummary: string;
      commonMisconceptions: string[];
    };
    meta: GeminiExecutionMeta;
  }> {
    const papersContext = params.linkedPapers.length
      ? params.linkedPapers
          .slice(0, 5)
          .map((p, i) => `[${i + 1}] ${p.title} (PMID:${p.pmid || 'N/A'}, DOI:${p.doi || 'N/A'})\n${p.abstract.slice(0, 500)}`)
          .join('\n\n')
      : 'No external papers attached yet — rely strictly on established pharmacopoeial and textbook pharmacology principles, and state "Insufficient source evidence." for unverified claims.';

    return this.runStructured({
      model: MODEL_SYNTHESIS,
      kind: 'expansion',
      prompt: `Generate a comprehensive ${params.depth}-level academic pharmacy module for topic "${params.topicName}" (${params.category}).
Include all required educational sections, comparison table(s), visual diagram descriptions, and exam preparation highlights.

Grounded Source Literature:
${papersContext}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          introduction: { type: Type.STRING },
          learningObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
          overview: { type: Type.STRING },
          fundamentals: { type: Type.STRING },
          mechanismsOrPrinciples: { type: Type.STRING },
          practicalApplications: { type: Type.STRING },
          examplesAndCaseStudies: { type: Type.STRING },
          tablesOrComparisons: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                headers: { type: Type.ARRAY, items: { type: Type.STRING } },
                rows: { type: Type.ARRAY, items: { type: Type.ARRAY, items: { type: Type.STRING } } },
              },
              required: ['title', 'headers', 'rows'],
            },
          },
          diagramsOrVisualDescriptions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                labels: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['title', 'description', 'labels'],
            },
          },
          examPreparationSummary: { type: Type.STRING },
          commonMisconceptions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'introduction',
          'learningObjectives',
          'overview',
          'fundamentals',
          'mechanismsOrPrinciples',
          'practicalApplications',
          'examplesAndCaseStudies',
          'tablesOrComparisons',
          'diagramsOrVisualDescriptions',
          'examPreparationSummary',
          'commonMisconceptions',
        ],
      },
    });
  }

  // ------------------------------------------------------------------
  // 5. generateEducationalNotes
  // ------------------------------------------------------------------
  public async generateEducationalNotes(params: {
    topicTitle: string;
    subject: string;
    course: string;
    semester: string;
    sourceText?: string;
  }): Promise<{
    data: {
      title: string;
      summary: string;
      keyTakeaways: string[];
      structuredMarkdownNotes: string;
    };
    meta: GeminiExecutionMeta;
  }> {
    return this.runStructured({
      model: MODEL_SYNTHESIS,
      kind: 'expansion',
      prompt: `Create structured university pharmacy study notes for "${params.topicTitle}" (${params.course} ${params.semester}, Subject: ${params.subject}).
${params.sourceText ? `Source Context:\n${params.sourceText}` : ''}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          keyTakeaways: { type: Type.ARRAY, items: { type: Type.STRING } },
          structuredMarkdownNotes: { type: Type.STRING },
        },
        required: ['title', 'summary', 'keyTakeaways', 'structuredMarkdownNotes'],
      },
    });
  }

  // ------------------------------------------------------------------
  // 6. generateMCQs
  // ------------------------------------------------------------------
  public async generateMCQs(params: {
    topicTitle: string;
    subject: string;
    count?: number;
    context?: string;
  }): Promise<{
    data: {
      mcqs: Array<{
        question: string;
        options: string[];
        correctIndex: number;
        explanation: string;
        difficulty: 'easy' | 'medium' | 'hard';
      }>;
    };
    meta: GeminiExecutionMeta;
  }> {
    const count = Math.min(Math.max(1, params.count || 4), 10);
    return this.runStructured({
      model: MODEL_SYNTHESIS,
      kind: 'general',
      thinkingLow: true,
      prompt: `Generate ${count} GPAT/Pharm.D standard multiple-choice questions on "${params.topicTitle}" (${params.subject}). Each question must have exactly 4 options and a rigorous scientific rationale.
${params.context ? `Context:\n${params.context}` : ''}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          mcqs: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctIndex: { type: Type.NUMBER },
                explanation: { type: Type.STRING },
                difficulty: { type: Type.STRING, enum: ['easy', 'medium', 'hard'] },
              },
              required: ['question', 'options', 'correctIndex', 'explanation', 'difficulty'],
            },
          },
        },
        required: ['mcqs'],
      },
    });
  }

  // ------------------------------------------------------------------
  // 7. generateResearchQuestions
  // ------------------------------------------------------------------
  public async generateResearchQuestions(params: {
    topicName: string;
    papers: Array<{ title: string; abstract: string }>;
  }): Promise<{
    data: {
      questions: Array<{
        question: string;
        hypothesis: string;
        suggestedMethodology: string;
        feasibility: 'High' | 'Moderate' | 'Exploratory';
      }>;
    };
    meta: GeminiExecutionMeta;
  }> {
    return this.runStructured({
      model: MODEL_SYNTHESIS,
      kind: 'general',
      prompt: `Formulate 4 testable pharmaceutical research questions for "${params.topicName}" grounded strictly in the gaps visible across these studies:\n${params.papers
        .slice(0, 4)
        .map((p) => `- ${p.title}: ${p.abstract.slice(0, 300)}`)
        .join('\n')}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                hypothesis: { type: Type.STRING },
                suggestedMethodology: { type: Type.STRING },
                feasibility: { type: Type.STRING, enum: ['High', 'Moderate', 'Exploratory'] },
              },
              required: ['question', 'hypothesis', 'suggestedMethodology', 'feasibility'],
            },
          },
        },
        required: ['questions'],
      },
    });
  }

  // ------------------------------------------------------------------
  // 8. generateResearchGapAnalysis
  // ------------------------------------------------------------------
  public async generateResearchGapAnalysis(params: {
    topicName: string;
    papers: Array<{ title: string; abstract: string; publicationYear: number }>;
  }): Promise<{
    data: {
      synthesisSummary: string;
      identifiedGaps: string[];
      methodologicalWeaknesses: string[];
      priorityFutureDirections: string[];
    };
    meta: GeminiExecutionMeta;
  }> {
    return this.runStructured({
      model: MODEL_SYNTHESIS,
      kind: 'general',
      prompt: `Perform an evidence-grounded research gap analysis for "${params.topicName}" across the provided studies. If fewer than 2 studies are provided, state "Insufficient source evidence." for cross-study comparisons.\n${params.papers
        .slice(0, 6)
        .map((p) => `- (${p.publicationYear}) ${p.title}\n  ${p.abstract.slice(0, 350)}`)
        .join('\n')}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          synthesisSummary: { type: Type.STRING },
          identifiedGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
          methodologicalWeaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
          priorityFutureDirections: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['synthesisSummary', 'identifiedGaps', 'methodologicalWeaknesses', 'priorityFutureDirections'],
      },
    });
  }

  // ------------------------------------------------------------------
  // 9. compareResearchPapers
  // ------------------------------------------------------------------
  public async compareResearchPapers(papers: ResearchPaperRecord[]): Promise<{
    data: {
      comparisonSummary: string;
      agreements: string[];
      disagreementsOrContradictions: string[];
      evidenceStrengthRanking: Array<{ paperId: string; title: string; rationale: string }>;
    };
    meta: GeminiExecutionMeta;
  }> {
    return this.runStructured({
      model: MODEL_SYNTHESIS,
      kind: 'general',
      prompt: `Compare the following peer-reviewed studies side-by-side. Highlight agreements, contradictions, and methodological differences strictly from the supplied abstracts.\n${papers
        .slice(0, 5)
        .map((p) => `ID=${p.paperId} | Year=${p.publicationYear} | Type=${p.evidenceType}\nTitle: ${p.title}\nAbstract: ${p.abstract}`)
        .join('\n\n')}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          comparisonSummary: { type: Type.STRING },
          agreements: { type: Type.ARRAY, items: { type: Type.STRING } },
          disagreementsOrContradictions: { type: Type.ARRAY, items: { type: Type.STRING } },
          evidenceStrengthRanking: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                paperId: { type: Type.STRING },
                title: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
              required: ['paperId', 'title', 'rationale'],
            },
          },
        },
        required: ['comparisonSummary', 'agreements', 'disagreementsOrContradictions', 'evidenceStrengthRanking'],
      },
    });
  }

  // ------------------------------------------------------------------
  // 10. generateResearchUpdate
  // ------------------------------------------------------------------
  public async generateResearchUpdate(params: {
    topicName: string;
    currentTopicDescription: string;
    paper: ResearchPaperRecord;
  }): Promise<{
    data: {
      updateType: 'metadata_enrichment' | 'new_evidence' | 'educational_expansion' | 'safety_or_clinical' | 'freshness_refresh';
      changeSummary: string;
      impactAssessment: string;
      proposedAddition: string;
      requiresHumanReview: boolean;
      confidence: number;
    };
    meta: GeminiExecutionMeta;
  }> {
    return this.runStructured({
      model: MODEL_SYNTHESIS,
      kind: 'general',
      prompt: `Propose a structured knowledge update to topic "${params.topicName}" based on newly indexed paper "${params.paper.title}".
Set requiresHumanReview=true if the update touches clinical recommendations, dosage, adverse effects, regulatory warnings, or contradicts existing text.
Current topic summary: ${params.currentTopicDescription}
Paper abstract: ${params.paper.abstract}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          updateType: {
            type: Type.STRING,
            enum: ['metadata_enrichment', 'new_evidence', 'educational_expansion', 'safety_or_clinical', 'freshness_refresh'],
          },
          changeSummary: { type: Type.STRING },
          impactAssessment: { type: Type.STRING },
          proposedAddition: { type: Type.STRING },
          requiresHumanReview: { type: Type.BOOLEAN },
          confidence: { type: Type.NUMBER },
        },
        required: ['updateType', 'changeSummary', 'impactAssessment', 'proposedAddition', 'requiresHumanReview', 'confidence'],
      },
    });
  }

  // ------------------------------------------------------------------
  // 11. generateEquipmentLearningContent
  // ------------------------------------------------------------------
  public async generateEquipmentLearningContent(params: {
    equipmentName: string;
    category: string;
    pharmacopoeialContext?: string;
  }): Promise<{
    data: {
      principle: string;
      workingMechanism: string;
      calibrationAndQualification: string[];
      compendialAcceptanceCriteria: string[];
      troubleshootingGuide: Array<{ issue: string; cause: string; remedy: string }>;
      safetyPrecautions: string[];
    };
    meta: GeminiExecutionMeta;
  }> {
    return this.runStructured({
      model: MODEL_SYNTHESIS,
      kind: 'general',
      prompt: `Generate authoritative 3D Laboratory educational documentation for "${params.equipmentName}" (${params.category}). State "Not reported in the available source." if proprietary tolerances vary by manufacturer.
${params.pharmacopoeialContext ? `Context: ${params.pharmacopoeialContext}` : ''}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          principle: { type: Type.STRING },
          workingMechanism: { type: Type.STRING },
          calibrationAndQualification: { type: Type.ARRAY, items: { type: Type.STRING } },
          compendialAcceptanceCriteria: { type: Type.ARRAY, items: { type: Type.STRING } },
          troubleshootingGuide: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                issue: { type: Type.STRING },
                cause: { type: Type.STRING },
                remedy: { type: Type.STRING },
              },
              required: ['issue', 'cause', 'remedy'],
            },
          },
          safetyPrecautions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'principle',
          'workingMechanism',
          'calibrationAndQualification',
          'compendialAcceptanceCriteria',
          'troubleshootingGuide',
          'safetyPrecautions',
        ],
      },
    });
  }

  // ------------------------------------------------------------------
  // 12. generateCompoundInformation
  // ------------------------------------------------------------------
  public async generateCompoundInformation(params: {
    compoundName: string;
    smiles?: string;
    casNumber?: string;
  }): Promise<{
    data: {
      chemicalOverview: string;
      functionalGroups: string[];
      physicochemicalHighlights: string;
      formulationConsiderations: string[];
      analyticalIdentificationMethods: string[];
      safetyAndHandlingNotes: string;
    };
    meta: GeminiExecutionMeta;
  }> {
    return this.runStructured({
      model: MODEL_SYNTHESIS,
      kind: 'general',
      prompt: `Generate medicinal & pharmaceutical chemistry intelligence for compound "${params.compoundName}" (SMILES: ${params.smiles || 'Not provided'}, CAS: ${params.casNumber || 'Not provided'}). Never fabricate numeric pKa or logP if uncertain; state "Not reported in the available source."`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          chemicalOverview: { type: Type.STRING },
          functionalGroups: { type: Type.ARRAY, items: { type: Type.STRING } },
          physicochemicalHighlights: { type: Type.STRING },
          formulationConsiderations: { type: Type.ARRAY, items: { type: Type.STRING } },
          analyticalIdentificationMethods: { type: Type.ARRAY, items: { type: Type.STRING } },
          safetyAndHandlingNotes: { type: Type.STRING },
        },
        required: [
          'chemicalOverview',
          'functionalGroups',
          'physicochemicalHighlights',
          'formulationConsiderations',
          'analyticalIdentificationMethods',
          'safetyAndHandlingNotes',
        ],
      },
    });
  }

  // ------------------------------------------------------------------
  // 13. generateMedicineInformation
  // ------------------------------------------------------------------
  public async generateMedicineInformation(params: {
    genericName: string;
    drugClass?: string;
    context?: string;
  }): Promise<{
    data: {
      pharmacologicalOverview: string;
      mechanismOfAction: string;
      therapeuticIndications: string[];
      pharmacokineticHighlights: string;
      keyCounselingPoints: string[];
      safetyReviewNotice: string;
    };
    meta: GeminiExecutionMeta;
  }> {
    return this.runStructured({
      model: MODEL_SYNTHESIS,
      kind: 'general',
      prompt: `Generate draft clinical medicine educational monograph notes for "${params.genericName}" (${params.drugClass || 'Pharmaceutical Agent'}).
Note: Clinical dosing and regulatory warnings require human clinical review (Policy C). Do not fabricate FDA approval dates or pediatric dosing if missing.
${params.context ? `Context: ${params.context}` : ''}`,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          pharmacologicalOverview: { type: Type.STRING },
          mechanismOfAction: { type: Type.STRING },
          therapeuticIndications: { type: Type.ARRAY, items: { type: Type.STRING } },
          pharmacokineticHighlights: { type: Type.STRING },
          keyCounselingPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
          safetyReviewNotice: { type: Type.STRING },
        },
        required: [
          'pharmacologicalOverview',
          'mechanismOfAction',
          'therapeuticIndications',
          'pharmacokineticHighlights',
          'keyCounselingPoints',
          'safetyReviewNotice',
        ],
      },
    });
  }
}

export const GeminiKnowledgeEngine = new GeminiKnowledgeEngineClass();
