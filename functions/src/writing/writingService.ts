import { randomBytes } from 'node:crypto';
import { generateWithConfiguredGemini, type GeminiGenerateInput } from '../ai/geminiClient';
import { getAIConfiguration } from '../ai/aiConfiguration';
import type { AIConfigurationDoc } from '../types';

export interface WritingTierLimits {
  dailyAiRequests: number;
  maxDocuments: number;
  maxExportFormats: string[];
  allowDocxExport: boolean;
  allowPdfExport: boolean;
}

export const DEFAULT_TIER_LIMITS: Record<'free' | 'premium' | 'professional', WritingTierLimits> = {
  free: {
    dailyAiRequests: 15,
    maxDocuments: 10,
    maxExportFormats: ['txt', 'md', 'html', 'ris', 'bibtex'],
    allowDocxExport: true,
    allowPdfExport: true,
  },
  premium: {
    dailyAiRequests: 150,
    maxDocuments: 100,
    maxExportFormats: ['docx', 'pdf', 'txt', 'md', 'html', 'ris', 'bibtex'],
    allowDocxExport: true,
    allowPdfExport: true,
  },
  professional: {
    dailyAiRequests: 1000,
    maxDocuments: 1000,
    maxExportFormats: ['docx', 'pdf', 'txt', 'md', 'html', 'ris', 'bibtex'],
    allowDocxExport: true,
    allowPdfExport: true,
  },
};

export type WritingAIAction =
  | 'auto-write'
  | 'expand'
  | 'shorten'
  | 'paraphrase'
  | 'grammar-proofread'
  | 'natural-writing'
  | 'research-qa'
  | 'quality-review'
  | 'generate-outline'
  | 'generate-first-draft';

export interface WritingAIRequestInput {
  action: WritingAIAction;
  documentType: string;
  title: string;
  sectionTitle?: string;
  text?: string;
  instructions?: string;
  mode?: string;
  languageLevel?: string;
  question?: string;
  attachedSources?: Array<{
    id?: string;
    title: string;
    pmid?: string;
    doi?: string;
    abstract?: string;
    authors?: string[];
    year?: number | string;
    journal?: string;
  }>;
  sections?: Array<{ id: string; title: string; content: string; wordCount: number }>;
  referencesCount?: number;
  clientFactory?: GeminiGenerateInput['clientFactory'];
  configOverride?: AIConfigurationDoc;
}

export interface WritingAIResponse {
  action: WritingAIAction;
  outputText?: string;
  improvedText?: string;
  outline?: Array<{ title: string; description: string; targetWords?: number }>;
  sections?: Array<{ title: string; content: string }>;
  diagnostics?: Array<{
    checkType: string;
    severity: 'high' | 'medium' | 'low' | 'info';
    sectionTitle: string;
    title: string;
    explanation: string;
    suggestedFix?: string;
  }>;
  changesSummary?: string[];
  answer?: string;
  evidenceClassification?: {
    directFindings: string[];
    authorInterpretation: string[];
    aiSuggestions: string[];
    unverifiedOrMissing: string[];
  };
  integrityNotice: string;
  modelUsed: string;
  requestedModel: string;
  fallbackUsed: boolean;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export function generateSecureShareToken(): string {
  return randomBytes(24).toString('hex');
}

export function checkRevisionConflict(currentRevision: number, expectedRevision?: number): void {
  if (typeof expectedRevision === 'number' && expectedRevision !== currentRevision) {
    throw new Error(
      `Revision conflict detected: server has revision ${currentRevision}, client sent ${expectedRevision}. Reload or merge before saving.`
    );
  }
}

export function checkMembershipEntitlement(params: {
  planId: 'free' | 'premium' | 'professional';
  dailyAiCount: number;
  activeDocumentsCount?: number;
  actionType: 'ai' | 'create-doc' | 'export';
  exportFormat?: string;
  tierLimitsMap?: Record<string, WritingTierLimits>;
}): { allowed: boolean; reason?: string } {
  const limitsMap = params.tierLimitsMap || DEFAULT_TIER_LIMITS;
  const tier = limitsMap[params.planId] || DEFAULT_TIER_LIMITS.free;

  if (params.actionType === 'ai' && params.dailyAiCount >= tier.dailyAiRequests) {
    return {
      allowed: false,
      reason: `Daily AI request quota reached (${params.dailyAiCount}/${tier.dailyAiRequests}) for ${params.planId} tier.`,
    };
  }

  if (
    params.actionType === 'create-doc' &&
    typeof params.activeDocumentsCount === 'number' &&
    params.activeDocumentsCount >= tier.maxDocuments
  ) {
    return {
      allowed: false,
      reason: `Document limit reached (${params.activeDocumentsCount}/${tier.maxDocuments}) for ${params.planId} tier.`,
    };
  }

  if (params.actionType === 'export' && params.exportFormat) {
    const fmt = params.exportFormat.toLowerCase();
    if (!tier.maxExportFormats.includes(fmt)) {
      return {
        allowed: false,
        reason: `Export format '${fmt}' is restricted on ${params.planId} tier.`,
      };
    }
  }

  return { allowed: true };
}

function buildWritingPrompt(input: WritingAIRequestInput): {
  featureKey: string;
  systemInstruction: string;
  prompt: string;
} {
  const sourcesBlock =
    (input.attachedSources || [])
      .map(
        (s, idx) =>
          `[Source ${idx + 1}] Title: ${s.title}${s.pmid ? ` | PMID: ${s.pmid}` : ''}${s.doi ? ` | DOI: ${s.doi}` : ''}\nAbstract/Excerpt: ${(s.abstract || 'Metadata only — full text not attached').slice(0, 1200)}`
      )
      .join('\n\n') || 'No external sources attached.';

  const baseSafetyRule =
    'STRICT SCIENTIFIC INTEGRITY RULES: Never fabricate PMIDs, DOIs, authors, patient details, experimental values, statistical sample sizes, systematic review counts, or plagiarism/AI-detection scores. Never imply full-text reading when only an abstract or metadata is provided.';

  switch (input.action) {
    case 'natural-writing':
      return {
        featureKey: 'topic_explanation',
        systemInstruction: `You are an expert academic English & scientific readability editor. Improve flow, sentence variety, and clarity in mode '${input.mode || 'natural-human-flow'}' at '${input.languageLevel || 'standard'}' level. Keep citations and numbers intact. Never claim to evade AI detectors. ${baseSafetyRule}`,
        prompt: `Return JSON strictly: {"improvedText":"...","changesSummary":["..."]}\n\nOriginal Text:\n${input.text || ''}\nAdditional Instructions: ${input.instructions || 'None'}`,
      };

    case 'paraphrase':
      return {
        featureKey: 'topic_explanation',
        systemInstruction: `You are an academic scientific paraphrasing assistant. Rewrite without altering clinical/pharmacological facts or citations. ${baseSafetyRule}`,
        prompt: `Return JSON strictly: {"improvedText":"...","changesSummary":["..."]}\n\nTarget Level: ${input.languageLevel || 'standard'}\nText:\n${input.text || ''}`,
      };

    case 'grammar-proofread':
      return {
        featureKey: 'topic_explanation',
        systemInstruction: `You are a peer-review scientific copyeditor. Correct grammar, punctuation, passive/active balance, and flag ambiguous or repeated phrasing. ${baseSafetyRule}`,
        prompt: `Return JSON strictly: {"improvedText":"...","changesSummary":["..."],"diagnostics":[{"checkType":"grammar-punctuation","severity":"low","sectionTitle":"${input.sectionTitle || 'Selection'}","title":"...","explanation":"...","suggestedFix":"..."}]}\n\nText:\n${input.text || ''}`,
      };

    case 'expand':
    case 'shorten':
      return {
        featureKey: 'article_generation',
        systemInstruction: `You are a pharmaceutical academic writer. ${input.action === 'expand' ? 'Expand depth with clear mechanistic explanations without inventing empirical data.' : 'Condense concisely while retaining core meaning and citations.'} ${baseSafetyRule}`,
        prompt: `Return JSON strictly: {"improvedText":"...","changesSummary":["..."]}\n\nText:\n${input.text || ''}\nGuidance: ${input.instructions || ''}`,
      };

    case 'research-qa':
      return {
        featureKey: 'paper_qa',
        systemInstruction: `Answer strictly from the document text and attached sources. Explicitly separate direct source findings, author interpretation, AI suggestions, and missing/unverified evidence. ${baseSafetyRule}`,
        prompt: `Return JSON strictly: {"answer":"...","evidenceClassification":{"directFindings":["..."],"authorInterpretation":["..."],"aiSuggestions":["..."],"unverifiedOrMissing":["..."]}}\n\nQuestion: ${input.question || input.instructions || ''}\nDocument Context:\n${input.text || ''}\n\nAttached Sources:\n${sourcesBlock}`,
      };

    case 'quality-review':
      return {
        featureKey: 'gap_analysis',
        systemInstruction: `Perform a thorough academic & structural manuscript review. Identify missing sections, weak transitions, repetition, tone inconsistency, unsupported claims, missing citations, table/figure callout mismatches, abstract/conclusion alignment, and methodology clarity issues. NEVER fabricate plagiarism or AI-detection scores. ${baseSafetyRule}`,
        prompt: `Return JSON strictly: {"diagnostics":[{"checkType":"structural-completeness","severity":"medium","sectionTitle":"...","title":"...","explanation":"...","suggestedFix":"..."}]}\n\nDocument Type: ${input.documentType}\nTitle: ${input.title}\nReferences Count: ${input.referencesCount ?? 0}\nSections:\n${JSON.stringify((input.sections || []).map((s) => ({ title: s.title, wordCount: s.wordCount, excerpt: s.content.slice(0, 600) })))}`,
      };

    case 'generate-outline':
      return {
        featureKey: 'article_generation',
        systemInstruction: `Create a structured academic outline tailored to document type '${input.documentType}'. ${baseSafetyRule}`,
        prompt: `Return JSON strictly: {"outline":[{"title":"...","description":"...","targetWords":300}]}\n\nTitle: ${input.title}\nInstructions: ${input.instructions || ''}\nSources:\n${sourcesBlock}`,
      };

    case 'generate-first-draft':
      return {
        featureKey: 'article_generation',
        systemInstruction: `Draft clear academic sections for document type '${input.documentType}'. Mark any placeholder experimental numbers clearly as [RESEARCHER DATA REQUIRED]. ${baseSafetyRule}`,
        prompt: `Return JSON strictly: {"sections":[{"title":"...","content":"..."}]}\n\nTitle: ${input.title}\nLanguage Level: ${input.languageLevel || 'standard'}\nInstructions: ${input.instructions || ''}\nSources:\n${sourcesBlock}`,
      };

    case 'auto-write':
    default:
      return {
        featureKey: 'article_generation',
        systemInstruction: `Write or continue the requested section cleanly in academic style (${input.languageLevel || 'standard'}). Use attached sources accurately when present and mark unverified assertions clearly. ${baseSafetyRule}`,
        prompt: `Return JSON strictly: {"outputText":"...","changesSummary":["..."]}\n\nDocument Type: ${input.documentType}\nTitle: ${input.title}\nSection: ${input.sectionTitle || 'Draft'}\nExisting Context:\n${input.text || ''}\nTask / Instructions: ${input.instructions || 'Write clear structured academic content for this section.'}\n\nAttached Sources:\n${sourcesBlock}`,
      };
  }
}

export async function runServerWritingAIAction(input: WritingAIRequestInput): Promise<WritingAIResponse> {
  const cfg = input.configOverride || (await getAIConfiguration());
  const { featureKey, systemInstruction, prompt } = buildWritingPrompt(input);

  const aiResult = await generateWithConfiguredGemini(
    {
      featureKey,
      systemInstruction,
      prompt,
      responseMimeType: 'application/json',
      clientFactory: input.clientFactory,
    },
    cfg
  );

  let parsed: Record<string, any> = {};
  try {
    parsed = JSON.parse(aiResult.text || '{}');
  } catch {
    parsed = { outputText: aiResult.text, improvedText: aiResult.text };
  }

  return {
    action: input.action,
    outputText: parsed.outputText || parsed.improvedText || parsed.answer || undefined,
    improvedText: parsed.improvedText || parsed.outputText || undefined,
    outline: Array.isArray(parsed.outline) ? parsed.outline : undefined,
    sections: Array.isArray(parsed.sections) ? parsed.sections : undefined,
    diagnostics: Array.isArray(parsed.diagnostics) ? parsed.diagnostics : undefined,
    changesSummary: Array.isArray(parsed.changesSummary) ? parsed.changesSummary : undefined,
    answer: parsed.answer || undefined,
    evidenceClassification: parsed.evidenceClassification || undefined,
    integrityNotice:
      'AI assistance supports clarity, organization, and drafting. Authors remain responsible for verifying empirical data, clinical accuracy, patient de-identification, and citations.',
    modelUsed: aiResult.executedModel,
    requestedModel: aiResult.requestedModel,
    fallbackUsed: aiResult.fallbackUsed,
    inputTokens: aiResult.inputTokens,
    outputTokens: aiResult.outputTokens,
    totalTokens: aiResult.totalTokens,
    estimatedCostUsd: aiResult.estimatedCostUsd,
  };
}
