import { IntegrationConfigService } from './integrationConfigService';
import type { SSTAIResponse, SSTAITaskType } from '../types/hplcSst';

export const SST_AI_DISCLAIMER =
  'AI-generated educational explanation only. The AI Assistant NEVER invents laboratory measurements, fabricates regulatory acceptance limits, approves SST results, or authorizes batch/product release. Always verify against approved method SOPs and current USP/IP/Ph.Eur./BP monographs.';

const TASK_INSTRUCTIONS: Record<SSTAITaskType, string> = {
  rsd_calculation: 'Explain the %RSD precision calculation step-by-step using sample SD (ddof=1), strictly referencing provided values only.',
  explain_failure: 'Diagnose why the reported SST parameter failed, distinguishing observed evidence from potential hardware/chemistry causes to check.',
  compare_analyses: 'Compare the supplied SST metrics side-by-side and highlight statistically meaningful drift or differences without inventing missing data.',
  missing_parameters: 'Identify which measurements, widths (W vs W0.5 vs W0.05/f), t0, or standard purity inputs are missing and explain why they are required.',
  draft_report: 'Draft a clear, neutral summary paragraph for an SST investigation/report using ONLY the facts provided. Leave blank placeholders for unrecorded signatures.',
  simple_explanation: 'Explain this HPLC system suitability concept clearly for pharmacy students with formulas and practical analogies.',
  troubleshooting: 'Provide a structured troubleshooting investigation sequence ordered from fastest non-destructive checks to hardware/column replacement.',
  viva_questions: 'Generate 5 focused viva/exam questions with concise model answers covering the topic.',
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

export const HplcSSTAIService = {
  async assist(params: {
    taskType: SSTAITaskType;
    prompt: string;
    context?: string;
    systemPromptOverride?: string;
  }): Promise<SSTAIResponse> {
    const cleanPrompt = String(params.prompt || '').trim();
    if (!cleanPrompt) throw new Error('Prompt cannot be empty.');

    const client = await IntegrationConfigService.getGeminiClient();
    if (!client) {
      return {
        answer:
          `Live AI reasoning is unavailable because GEMINI_API_KEY is not configured in Admin → Integrations.\n\n**Structured Reference Guidance (${params.taskType.replace('_', ' ')}):**\n` +
          TASK_INSTRUCTIONS[params.taskType],
        formulasUsed: [
          '%RSD = (SD / x̄) × 100  (sample SD, ddof = 1)',
          'Rs = 2(tR2 − tR1)/(W1 + W2)  OR  1.18(tR2 − tR1)/(W0.5,1 + W0.5,2)',
          'N = 16(tR/W)²  OR  5.54(tR/W0.5)²',
          'T = W0.05 / (2f)',
          "k' = (tR − t0) / t0;  α = k'2 / k'1",
        ],
        citations: ['USP <621> Chromatography', 'Ph. Eur. 2.2.46 Chromatographic Separation Techniques', 'ICH Q2(R2)'],
        source: 'structured-reference',
        disclaimer: SST_AI_DISCLAIMER,
      };
    }

    const baseRules = [
      'You are the RxScholar AI HPLC SST Assistant.',
      `Task Mode: ${params.taskType} — ${TASK_INSTRUCTIONS[params.taskType] || TASK_INSTRUCTIONS.simple_explanation}`,
      'MANDATORY GUARDRAILS:',
      '1. NEVER invent laboratory measurements, peak areas, retention times, or standard purity values.',
      '2. NEVER present generic example limits as official pharmacopoeial requirements for an unspecified actual method.',
      '3. NEVER mix baseline width (W) and half-height width (W0.5) formulas.',
      '4. NEVER approve an SST analysis or authorize batch/product release.',
      '5. Respond ONLY in valid JSON with keys: { "answer": "markdown string", "formulasUsed": ["..."], "citations": ["..."] }',
    ];
    if (params.systemPromptOverride?.trim()) {
      baseRules.push(`Admin Guidance: ${params.systemPromptOverride.trim().slice(0, 1200)}`);
    }

    const model = 'gemini-4-hydrogen';
    const userInput = [
      params.context ? `Actual Analysis Context (do NOT fabricate missing fields):\n${params.context.slice(0, 5000)}` : '',
      `User Request:\n${cleanPrompt.slice(0, 3000)}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const interaction = await (client as any).interactions.create({
      model,
      system_instruction: baseRules.join('\n'),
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
          formulasUsed: Array.isArray(parsed.formulasUsed) ? parsed.formulasUsed.map(String) : [],
          citations: Array.isArray(parsed.citations) ? parsed.citations.map(String) : [],
          source: 'gemini',
          disclaimer: SST_AI_DISCLAIMER,
          model,
        };
      }
    } catch {
      // Fallback to raw text
    }

    return {
      answer: raw || 'No response generated.',
      formulasUsed: [],
      citations: [],
      source: 'gemini',
      disclaimer: SST_AI_DISCLAIMER,
      model,
    };
  },
};
