import { IntegrationConfigService } from './integrationConfigService';
import type {
  PharmaNewsAIExplainer,
  PharmaNewsAISummary,
  PharmaNewsArticle,
  PharmaNewsComparisonResult,
  PharmaNewsResearchImpactResult,
} from '../types/pharmaNews';

function extractText(interaction: any): string {
  if (!interaction) return '';
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const outputs = Array.isArray(interaction.outputs) ? interaction.outputs : [];
  return outputs
    .map((o: any) => (o?.type === 'text' && typeof o?.text === 'string' ? o.text : typeof o?.content === 'string' ? o.content : ''))
    .filter(Boolean)
    .join('\n')
    .trim();
}

function parseJsonSafe<T>(raw: string): T | null {
  try {
    const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

export function validatePharmaNewsSummary(
  article: PharmaNewsArticle,
  summary: Pick<PharmaNewsAISummary, 'shortSummary' | 'detailedSummary'>
): { status: 'matched' | 'needs-review'; notes: string } {
  const sourceWords = new Set(
    `${article.headline} ${article.summary} ${article.sourceName}`
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4)
  );
  const sumWords = `${summary.shortSummary} ${summary.detailedSummary}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4);

  if (sumWords.length === 0) return { status: 'needs-review', notes: 'Empty summary text.' };
  const overlap = sumWords.filter((w) => sourceWords.has(w)).length;
  const ratio = overlap / Math.max(1, sumWords.length);
  if (ratio < 0.12) {
    return {
      status: 'needs-review',
      notes: 'Low lexical overlap with source metadata — verify manually before publishing.',
    };
  }
  return { status: 'matched', notes: 'Source metadata overlap verified; human review still recommended for clinical/regulatory actions.' };
}

export const PharmaNewsAIService = {
  async summarize(article: PharmaNewsArticle, maxWords = 120, overridePrompt = ''): Promise<PharmaNewsAISummary> {
    const now = new Date().toISOString();
    const fallback = (reason: string): PharmaNewsAISummary => {
      const base: PharmaNewsAISummary = {
        shortSummary: article.summary.slice(0, 280),
        detailedSummary: `${reason}\n\nSource summary (${article.sourceName}): ${article.summary}`,
        keyFindings: [
          `Source classification: ${article.sourceClassification}`,
          `Published: ${article.publishedAt ? new Date(article.publishedAt).toDateString() : 'Date not provided by source'}`,
        ],
        keyTakeaways: ['Always review the linked original document for full regulatory or scientific context.'],
        pharmaceuticalRelevance: `Categorized under ${article.category} (${article.region}).`,
        studentResearcherImpact: 'Use as a starting reference; do not cite AI text without inspecting the primary source.',
        generatedAt: now,
        model: 'structured-reference',
        source: 'structured-reference',
        version: (article.aiSummary?.version || 0) + 1,
        validationStatus: 'matched',
        validationNotes: 'Derived directly from attributed source metadata (no live Gemini key configured).',
      };
      return base;
    };

    const client = await IntegrationConfigService.getGeminiClient();
    if (!client) {
      return fallback('Live Gemini summarization unavailable (GEMINI_API_KEY not configured in Admin → API & Integrations).');
    }

    const model = 'gemini-helium';
    try {
      const sys = [
        'You are the RxScholar Pharmaceutical News Intelligence Summarizer.',
        'RULES: NEVER fabricate drug approvals, batch numbers, trial results, DOIs, dates, or regulatory actions.',
        'NEVER turn speculation or recruiting status into proven clinical fact.',
        `Keep shortSummary under ${Math.min(180, Math.max(40, maxWords))} words.`,
        'Respond ONLY with valid JSON: { "shortSummary": string, "detailedSummary": string, "keyFindings": string[], "keyTakeaways": string[], "pharmaceuticalRelevance": string, "studentResearcherImpact": string }',
        overridePrompt ? `Admin instruction: ${overridePrompt.slice(0, 500)}` : '',
      ].filter(Boolean).join('\n');

      const interaction = await (client as any).interactions.create({
        model,
        system_instruction: sys,
        input: `Source: ${article.sourceName} (${article.sourceClassification})\nURL: ${article.originalUrl}\nPublished: ${article.publishedAt || 'Not specified'}\nHeadline: ${article.headline}\nAttributed Summary: ${article.summary}`,
        store: false,
      });

      const parsed = parseJsonSafe<Partial<PharmaNewsAISummary>>(extractText(interaction));
      if (!parsed?.shortSummary) return fallback('Gemini returned unstructured output.');
      const result: PharmaNewsAISummary = {
        shortSummary: String(parsed.shortSummary),
        detailedSummary: String(parsed.detailedSummary || parsed.shortSummary),
        keyFindings: Array.isArray(parsed.keyFindings) ? parsed.keyFindings.map(String) : [],
        keyTakeaways: Array.isArray(parsed.keyTakeaways) ? parsed.keyTakeaways.map(String) : [],
        pharmaceuticalRelevance: String(parsed.pharmaceuticalRelevance || ''),
        studentResearcherImpact: String(parsed.studentResearcherImpact || ''),
        generatedAt: now,
        model,
        source: 'gemini',
        version: (article.aiSummary?.version || 0) + 1,
        validationStatus: 'unvalidated',
      };
      const check = validatePharmaNewsSummary(article, result);
      result.validationStatus = check.status;
      result.validationNotes = check.notes;
      return result;
    } catch {
      return fallback('Live Gemini request failed; displaying attributed source summary.');
    }
  },

  async explain(
    article: PharmaNewsArticle,
    level: 'Beginner' | 'Pharmacy Student' | 'Researcher / Professional'
  ): Promise<PharmaNewsAIExplainer> {
    const client = await IntegrationConfigService.getGeminiClient();
    if (!client) {
      return {
        level,
        explanation: `Structured reference explanation (${level}): "${article.headline}" was reported by ${article.sourceName} (${article.sourceClassification}) under ${article.category}. Source summary: ${article.summary}. Live AI explanations require GEMINI_API_KEY configuration in Admin → API & Integrations.`,
        keyTerms: article.entities.technologies.concat(article.entities.drugs).slice(0, 6),
        limitations: ['Offline structured explanation — verify details at the original source URL.'],
        source: 'structured-reference',
        sourceUrl: article.originalUrl,
      };
    }

    const model = 'gemini-helium';
    try {
      const interaction = await (client as any).interactions.create({
        model,
        system_instruction: `Explain this pharmaceutical news item clearly for audience level: "${level}". Do NOT invent facts, efficacy claims, or regulatory mandates absent from the source. Respond ONLY as JSON: { "explanation": string, "keyTerms": string[], "limitations": string[] }`,
        input: `Source: ${article.sourceName}\nHeadline: ${article.headline}\nSummary: ${article.summary}\nCategory: ${article.category}`,
        store: false,
      });
      const parsed = parseJsonSafe<{ explanation?: string; keyTerms?: string[]; limitations?: string[] }>(extractText(interaction));
      return {
        level,
        explanation: String(parsed?.explanation || article.summary),
        keyTerms: Array.isArray(parsed?.keyTerms) ? parsed!.keyTerms.map(String) : [],
        limitations: Array.isArray(parsed?.limitations) ? parsed!.limitations.map(String) : ['Verify against original source.'],
        source: 'gemini',
        model,
        sourceUrl: article.originalUrl,
      };
    } catch {
      return {
        level,
        explanation: article.summary,
        keyTerms: [],
        limitations: ['Live Gemini call failed; showing attributed source text.'],
        source: 'structured-reference',
        sourceUrl: article.originalUrl,
      };
    }
  },

  async compare(articles: PharmaNewsArticle[]): Promise<PharmaNewsComparisonResult> {
    const refs = articles.map((a) => ({ title: a.headline, sourceName: a.sourceName, url: a.originalUrl }));
    const client = await IntegrationConfigService.getGeminiClient();
    if (!client) {
      return {
        commonFindings: [`Comparing ${articles.length} attributed source records across categories: ${Array.from(new Set(articles.map((a) => a.category))).join(', ')}.`],
        contradictoryClaims: ['Live AI comparison requires GEMINI_API_KEY configuration in Admin → API & Integrations.'],
        differencesInResults: articles.map((a) => `${a.sourceName}: ${a.headline}`),
        unconfirmedInfo: ['Inspect each original link independently before drawing scientific conclusions.'],
        sourceReferences: refs,
        source: 'structured-reference',
      };
    }

    const model = 'gemini-4-neon';
    try {
      const input = articles
        .map((a, i) => `Article ${i + 1}:\nSource: ${a.sourceName} (${a.sourceClassification})\nDate: ${a.publishedAt || 'Unspecified'}\nHeadline: ${a.headline}\nSummary: ${a.summary}`)
        .join('\n\n');
      const interaction = await (client as any).interactions.create({
        model,
        system_instruction: 'Compare these pharmaceutical source items objectively. NEVER invent claims. Respond ONLY as JSON: { "commonFindings": string[], "contradictoryClaims": string[], "differencesInResults": string[], "unconfirmedInfo": string[] }',
        input,
        store: false,
      });
      const parsed = parseJsonSafe<Partial<PharmaNewsComparisonResult>>(extractText(interaction));
      return {
        commonFindings: Array.isArray(parsed?.commonFindings) ? parsed!.commonFindings.map(String) : [],
        contradictoryClaims: Array.isArray(parsed?.contradictoryClaims) ? parsed!.contradictoryClaims.map(String) : [],
        differencesInResults: Array.isArray(parsed?.differencesInResults) ? parsed!.differencesInResults.map(String) : [],
        unconfirmedInfo: Array.isArray(parsed?.unconfirmedInfo) ? parsed!.unconfirmedInfo.map(String) : [],
        sourceReferences: refs,
        source: 'gemini',
        model,
      };
    } catch {
      return {
        commonFindings: [],
        contradictoryClaims: ['AI comparison failed; review original sources side-by-side.'],
        differencesInResults: articles.map((a) => `${a.sourceName}: ${a.headline}`),
        unconfirmedInfo: [],
        sourceReferences: refs,
        source: 'structured-reference',
      };
    }
  },

  async analyzeResearchImpact(article: PharmaNewsArticle): Promise<PharmaNewsResearchImpactResult> {
    const disciplines = [
      'Pharmaceutics',
      'Pharmacology',
      'Pharmaceutical Analysis',
      'Pharmacognosy',
      'Biotechnology',
      'Drug Delivery',
      'Clinical Research',
      'Regulatory Affairs',
      'Pharmaceutical Manufacturing',
    ];
    const client = await IntegrationConfigService.getGeminiClient();
    if (!client) {
      return {
        summary: `Offline structured impact matrix for "${article.headline}". Live Gemini reasoning requires GEMINI_API_KEY configuration.`,
        disciplines: disciplines.map((d) => ({
          discipline: d,
          implication: article.category.toLowerCase().includes(d.toLowerCase().split(' ')[0])
            ? `Directly linked to ${article.category}; inspect original source for technical details.`
            : 'No direct implication asserted without live review of primary article.',
          certainty: 'Potential Implication',
        })),
        limitations: ['AI does not establish scientific fact or replace peer review.'],
        source: 'structured-reference',
        sourceUrl: article.originalUrl,
      };
    }

    const model = 'gemini-4-neon';
    try {
      const interaction = await (client as any).interactions.create({
        model,
        system_instruction: `Analyze possible implications of this pharmaceutical item across these 9 disciplines: ${disciplines.join(', ')}. Distinguish "Established in Source" vs "Potential Implication". Never exaggerate speculative research. Respond ONLY as JSON: { "summary": string, "disciplines": [{ "discipline": string, "implication": string, "certainty": "Established in Source" | "Potential Implication" }], "limitations": string[] }`,
        input: `Source: ${article.sourceName}\nCategory: ${article.category}\nHeadline: ${article.headline}\nSummary: ${article.summary}`,
        store: false,
      });
      const parsed = parseJsonSafe<Partial<PharmaNewsResearchImpactResult>>(extractText(interaction));
      return {
        summary: String(parsed?.summary || article.summary),
        disciplines: Array.isArray(parsed?.disciplines) ? parsed!.disciplines : [],
        limitations: Array.isArray(parsed?.limitations) ? parsed!.limitations.map(String) : ['Verify independently.'],
        source: 'gemini',
        model,
        sourceUrl: article.originalUrl,
      };
    } catch {
      return {
        summary: 'Live Gemini impact analysis unavailable.',
        disciplines: [],
        limitations: ['Check original source link.'],
        source: 'structured-reference',
        sourceUrl: article.originalUrl,
      };
    }
  },
};
