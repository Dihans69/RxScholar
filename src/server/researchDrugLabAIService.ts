import { IntegrationConfigService } from './integrationConfigService';
import { ResearchDrugLabRepository } from './researchDrugLabRepository';
import type {
  LiveLiteratureRecord,
  ProteinTargetRecord,
  ResearchGapReportItem,
  SharedLabAIMode,
  StatisticalTestResult,
} from '../types/researchDrugLab';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const DEEP_MODEL = 'gemini-4-neon';
const FAST_MODEL = 'gemini-3.1-flash-lite';

async function runGeminiInteraction(params: {
  model: string;
  systemInstruction: string;
  prompt: string;
}): Promise<{ text: string; modelUsed: string }> {
  const client = IntegrationConfigService.getGeminiClient();
  const candidates = [params.model, PRIMARY_MODEL, FAST_MODEL].filter((v, i, a) => a.indexOf(v) === i);
  let lastError: Error | null = null;

  for (const model of candidates) {
    try {
      // Prefer Gemini Interactions API per SDK pattern
      const interaction = await (client as any).interactions.create({
        model,
        system_instruction: params.systemInstruction,
        input: params.prompt,
        generation_config: { temperature: 0.2 },
      });
      const textOutput = (interaction?.outputs || [])
        .filter((o: any) => o?.type === 'text')
        .map((o: any) => o.text || '')
        .join('\n')
        .trim();
      if (textOutput) {
        return { text: textOutput, modelUsed: model };
      }
    } catch {
      // Fallback to generateContent if model route does not support interactions payload shape
      try {
        const res = await client.models.generateContent({
          model,
          contents: params.prompt,
          config: {
            systemInstruction: params.systemInstruction,
            temperature: 0.2,
          },
        });
        const text = (res.text || '').trim();
        if (text) return { text, modelUsed: model };
      } catch (innerErr: any) {
        lastError = innerErr instanceof Error ? innerErr : new Error(String(innerErr));
      }
    }
  }
  throw lastError || new Error('Gemini service is currently unavailable.');
}

function parseJsonSafe<T>(raw: string, fallback: T): T {
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

export class ResearchDrugLabAIServiceClass {
  public async chatWithLabAssistant(params: {
    userId: string;
    mode: SharedLabAIMode;
    message: string;
    contextPayload?: Record<string, unknown>;
  }) {
    const started = Date.now();
    const settings = ResearchDrugLabRepository.getSettings();
    if (!settings.aiAssistantEnabled) {
      throw new Error('The AI Research & Drug Lab Assistant is currently disabled by an administrator.');
    }

    const promptRec = ResearchDrugLabRepository.listPrompts().find((p) => p.mode === params.mode && p.isActive);
    const systemInstruction = `${
      promptRec?.systemInstruction ||
      'You are a scientific pharmacy & drug discovery assistant inside RxScholar.'
    }
STRICT ANTI-FABRICATION RULES:
1. NEVER invent PMIDs, DOIs, clinical trial NCT IDs, docking affinities, ADMET toxicity predictions, or lab results.
2. Explicitly distinguish [Verified Source Finding], [Computed Property / Statistical Output], [Hypothesis / Research Proposal], and [Needs Laboratory Verification].
3. Return clear structured Markdown.`;

    const contextText = params.contextPayload
      ? `\n\nAttached Workspace Context (use ONLY facts present here when referring to user experiments or fetched records):\n${JSON.stringify(params.contextPayload).slice(0, 6000)}`
      : '';

    try {
      const { text, modelUsed } = await runGeminiInteraction({
        model: params.mode === 'Literature Analyst' || params.mode === 'Medicinal Chemist' ? DEEP_MODEL : PRIMARY_MODEL,
        systemInstruction,
        prompt: `Mode: ${params.mode}\nUser Request: ${params.message}${contextText}`,
      });
      ResearchDrugLabRepository.logAIUsage({
        userId: params.userId,
        mode: params.mode,
        modelUsed,
        success: true,
        durationMs: Date.now() - started,
      });
      return {
        mode: params.mode,
        reply: text,
        modelUsed,
        timestamp: new Date().toISOString(),
      };
    } catch (err: any) {
      ResearchDrugLabRepository.logAIUsage({
        userId: params.userId,
        mode: params.mode,
        modelUsed: PRIMARY_MODEL,
        success: false,
        errorMessage: err?.message,
        durationMs: Date.now() - started,
      });
      throw err;
    }
  }

  public async analyzeResearchGaps(params: {
    userId: string;
    topic: string;
    papers: LiveLiteratureRecord[];
  }): Promise<{ gaps: ResearchGapReportItem[]; modelUsed: string }> {
    const started = Date.now();
    if (!params.papers.length) {
      throw new Error('Select or fetch at least 2 real literature records before running Research Gap Analysis.');
    }

    const paperSummaries = params.papers.slice(0, 12).map((p) => ({
      id: p.id,
      citation: `${p.authors[0] || 'Author'} (${p.publicationYear || 'N/A'}) ${p.pmid ? `PMID:${p.pmid}` : p.doi ? `DOI:${p.doi}` : p.nctId || ''}`,
      title: p.title,
      abstract: p.abstract.slice(0, 600),
    }));

    const systemInstruction = `You are a pharmaceutical systematic review analyst.
Analyze ONLY the supplied retrieved literature records to identify concrete research gaps.
CRITICAL RULES:
- Cite ONLY paper IDs present in the supplied JSON ("id" field). Never invent new PMIDs, DOIs, or papers.
- Output strictly valid JSON array: [{"id":"gap_1","gapStatement":"...","category":"Methodological Gap | Mechanistic Gap | Formulation & Delivery Gap | Translational / Clinical Gap | Population & Safety Gap | Analytical Validation Gap","supportingPaperIds":["..."],"supportingCitations":["..."],"confidenceNote":"...","proposedStudyDirection":"...","evidenceClassification":"AI Gap Inference"}]`;

    const prompt = `Research Topic: ${params.topic}\n\nRetrieved Literature Records:\n${JSON.stringify(paperSummaries, null, 2)}`;

    try {
      const { text, modelUsed } = await runGeminiInteraction({
        model: DEEP_MODEL,
        systemInstruction,
        prompt,
      });
      const validIds = new Set(params.papers.map((p) => p.id));
      const parsed = parseJsonSafe<ResearchGapReportItem[]>(text, []);
      const cleaned = Array.isArray(parsed)
        ? parsed.map((g, i) => ({
            ...g,
            id: g.id || `gap_${i + 1}`,
            supportingPaperIds: (g.supportingPaperIds || []).filter((id) => validIds.has(id)),
            evidenceClassification: 'AI Gap Inference' as const,
          }))
        : [];
      ResearchDrugLabRepository.logAIUsage({
        userId: params.userId,
        mode: 'Literature Analyst',
        modelUsed,
        success: true,
        durationMs: Date.now() - started,
      });
      return { gaps: cleaned, modelUsed };
    } catch (err: any) {
      ResearchDrugLabRepository.logAIUsage({
        userId: params.userId,
        mode: 'Literature Analyst',
        modelUsed: DEEP_MODEL,
        success: false,
        errorMessage: err?.message,
        durationMs: Date.now() - started,
      });
      throw err;
    }
  }

  public async buildQuestionAndHypothesis(params: {
    userId: string;
    topic: string;
    framework: 'PICO' | 'FINER' | 'SPIDER' | 'Hypothesis-Driven';
    contextNotes?: string;
  }) {
    const started = Date.now();
    const systemInstruction = `You are a pharmaceutical research methodologist.
Help the investigator formulate a rigorous research question, null/alternative hypotheses, variable map, and realistic lab feasibility check.
Return ONLY valid JSON:
{
  "researchQuestion": "...",
  "nullHypothesis": "H0: ...",
  "alternativeHypothesis": "H1: ...",
  "variables": {
    "independent": ["..."],
    "dependent": ["..."],
    "confounding": ["..."]
  },
  "feasibilityCheck": {
    "scoreOutOf10": 7,
    "timeEstimateWeeks": 12,
    "requiredEquipment": ["..."],
    "keyRisks": ["..."],
    "ethicalConsiderations": ["..."]
  }
}`;
    try {
      const { text, modelUsed } = await runGeminiInteraction({
        model: PRIMARY_MODEL,
        systemInstruction,
        prompt: `Framework: ${params.framework}\nTopic: ${params.topic}\nAdditional Context: ${params.contextNotes || 'Academic pharmacy/drug discovery laboratory'}`,
      });
      const parsed = parseJsonSafe(text, {
        researchQuestion: `How does modulation of ${params.topic} affect primary efficacy and stability endpoints?`,
        nullHypothesis: `H0: Interventions targeting ${params.topic} produce no statistically significant difference versus control.`,
        alternativeHypothesis: `H1: Optimized intervention on ${params.topic} significantly improves primary outcome metrics.`,
        variables: { independent: ['Treatment / Formulation Variable'], dependent: ['Primary Measured Response'], confounding: ['Batch variation', 'Temperature / pH'] },
        feasibilityCheck: { scoreOutOf10: 7, timeEstimateWeeks: 12, requiredEquipment: ['HPLC', 'Spectrophotometer'], keyRisks: ['Assay sensitivity'], ethicalConsiderations: ['Institutional approval if biological/animal models used'] },
      });
      ResearchDrugLabRepository.logAIUsage({
        userId: params.userId,
        mode: 'Research Planner',
        modelUsed,
        success: true,
        durationMs: Date.now() - started,
      });
      return { ...parsed, modelUsed };
    } catch (err: any) {
      ResearchDrugLabRepository.logAIUsage({
        userId: params.userId,
        mode: 'Research Planner',
        modelUsed: PRIMARY_MODEL,
        success: false,
        errorMessage: err?.message,
        durationMs: Date.now() - started,
      });
      throw err;
    }
  }

  public async explainProteinAndTarget(params: { userId: string; protein: ProteinTargetRecord; question?: string }) {
    const started = Date.now();
    const systemInstruction =
      'You are a structural bioinformatics scientist. Explain the supplied UniProt/PDB target metadata, binding pockets, active-site residues, and druggability honestly. Do NOT fabricate PDB IDs or docking scores.';
    const prompt = `Protein: ${params.protein.proteinName} (${params.protein.uniprotAccession})
Gene: ${params.protein.geneName || 'N/A'} | Organism: ${params.protein.organism} | Length: ${params.protein.sequenceLength} aa
PDB IDs: ${params.protein.pdbIds.join(', ') || 'None'}
Active/Binding Sites: ${JSON.stringify(params.protein.activeSiteResidues)}
Function: ${params.protein.functionSummary}
User Question: ${params.question || 'Provide a comprehensive druggability, structural cavity, and target-validation briefing.'}`;

    const { text, modelUsed } = await runGeminiInteraction({ model: PRIMARY_MODEL, systemInstruction, prompt });
    ResearchDrugLabRepository.logAIUsage({
      userId: params.userId,
      mode: 'Bioinformatics Assistant',
      modelUsed,
      success: true,
      durationMs: Date.now() - started,
    });
    return { explanation: text, modelUsed };
  }

  public async interpretStatisticalResult(params: { userId: string; result: StatisticalTestResult; context?: string }) {
    const started = Date.now();
    const systemInstruction =
      'You are a biostatistician. Interpret ONLY the provided calculated statistical test result accurately. Never invent new p-values or sample sizes. Highlight statistical vs practical significance and limitations.';
    const { text, modelUsed } = await runGeminiInteraction({
      model: PRIMARY_MODEL,
      systemInstruction,
      prompt: `Statistical Output:\n${JSON.stringify(params.result, null, 2)}\nStudy Context: ${params.context || 'Laboratory experimental dataset'}`,
    });
    ResearchDrugLabRepository.logAIUsage({
      userId: params.userId,
      mode: 'Data & Statistics Assistant',
      modelUsed,
      success: true,
      durationMs: Date.now() - started,
    });
    return { interpretation: text, modelUsed };
  }
}

export const ResearchDrugLabAIService = new ResearchDrugLabAIServiceClass();
