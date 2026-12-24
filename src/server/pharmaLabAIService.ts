import { IntegrationConfigService } from './integrationConfigService';
import type { PharmaLabAIResponse, PharmaLabAITaskType } from '../types/pharmaLab';

export const PHARMA_LAB_AI_DISCLAIMER =
  'AI-generated educational assistance. Always verify formulas, pharmacopoeial specs, calibration tolerances, and safety controls against current USP/IP/Ph.Eur./BP monographs and qualified analysts.';

const TASK_PROMPTS: Record<PharmaLabAITaskType, string> = {
  concept_explanation: 'Explain this pharmaceutical analysis concept clearly with principle, key equations, and practical laboratory tips.',
  calculation_walkthrough: 'Walk through the pharmaceutical calculation step-by-step with explicit unit checks and rounding conventions.',
  troubleshooting: 'Provide a structured analytical troubleshooting matrix linking likely causes, checks, and corrective actions.',
  experiment_design: 'Outline a clear educational lab experiment with aim, reagents, controls, measurements, and safety precautions.',
  data_interpretation: 'Interpret the provided laboratory data cautiously, distinguishing observations from hypotheses that require verification.',
  instrument_guide: 'Explain the instrument working principle, calibration checks, routine maintenance, and common faults.',
};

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

export const PharmaLabAIService = {
  async assist(params: {
    taskType: PharmaLabAITaskType;
    prompt: string;
    context?: string;
    level?: string;
  }): Promise<PharmaLabAIResponse> {
    const cleanPrompt = String(params.prompt || '').trim();
    if (!cleanPrompt) throw new Error('Prompt cannot be empty.');

    const client = await IntegrationConfigService.getGeminiClient();
    if (!client) {
      return {
        answer:
          `Gemini API is not currently configured on the server. Add GEMINI_API_KEY in Admin → Integrations to enable live AI reasoning.\n\n**Structured Reference Guidance (${params.taskType.replace('_', ' ')}):**\n` +
          TASK_PROMPTS[params.taskType],
        keyPoints: [
          'Verify reagent purity, glassware class (Class A), and balance calibration before measurements.',
          'Keep full intermediate precision and round only the final reported result.',
          'Confirm acceptance criteria against USP, IP, Ph.Eur., or BP monographs.',
        ],
        citations: ['USP <621> Chromatography', 'USP <711> Dissolution', 'ICH Q2(R2) Analytical Validation'],
        source: 'structured-reference',
        disclaimer: PHARMA_LAB_AI_DISCLAIMER,
      };
    }

    const systemInstruction = [
      'You are the RxScholar AI Pharma Lab Assistant, an expert analytical chemist and pharmaceutics educator.',
      `Mode: ${params.taskType} — ${TASK_PROMPTS[params.taskType] || TASK_PROMPTS.concept_explanation}`,
      `Learner Level: ${params.level || 'Intermediate'}`,
      'Rules:',
      '- Never fabricate pharmacopoeial monograph limits, experimental results, or regulatory approvals.',
      '- Clearly separate confirmed principles from hypotheses requiring lab verification.',
      '- For dissolution cumulative release, always include exact sampling/replacement volume correction.',
      'Return valid JSON with exact keys: { "answer": "markdown string", "keyPoints": ["..."], "citations": ["..."] }',
    ].join('\n');

    const model = 'gemini-4-hydrogen';
    const userInput = [
      params.context ? `Context:\n${params.context.slice(0, 3500)}` : '',
      `Question:\n${cleanPrompt.slice(0, 3500)}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const interaction = await (client as any).interactions.create({
      model,
      system_instruction: systemInstruction,
      input: userInput,
      store: false,
    });

    const raw = extractText(interaction);
    try {
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        return {
          answer: String(parsed.answer || raw),
          keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.map(String) : [],
          citations: Array.isArray(parsed.citations) ? parsed.citations.map(String) : [],
          source: 'gemini',
          disclaimer: PHARMA_LAB_AI_DISCLAIMER,
          model,
        };
      }
    } catch {
      // Fall through to raw text
    }

    return {
      answer: raw || 'No response generated.',
      keyPoints: [],
      citations: [],
      source: 'gemini',
      disclaimer: PHARMA_LAB_AI_DISCLAIMER,
      model,
    };
  },
};
