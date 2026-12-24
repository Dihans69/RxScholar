import { IntegrationConfigService } from './integrationConfigService';
import type { DissolutionAIResponse, DissolutionAITaskType } from '../types/dissolution';

export const DISSOLUTION_AI_DISCLAIMER =
  'AI-generated educational guidance only. Never fabricates dissolution measurements, never invents acceptance criteria (Q values), never approves results or batch release, and never claims bioequivalence from f2 similarity alone.';

const TASK_PROMPTS: Record<DissolutionAITaskType, string> = {
  explain_concepts: 'Explain dissolution testing principles, mass transfer, Noyes–Whitney relationship, and differences from disintegration.',
  apparatus_selection: 'Compare USP Apparatus 1–7 selection logic based on dosage form, floating risk, coning risk, and media volume needs.',
  sampling_correction: 'Walk through constant-volume full-replacement vs partial/no-replacement cumulative drug release mass-balance equations.',
  interpret_profile: 'Interpret supplied actual dissolution profiles objectively, noting burst release, lag phase, plateau, and vessel variability (%RSD).',
  explain_f2: 'Explain the similarity factor (f2) formula, common time-point matching, >85% cutoff rule, variability limits, and why f2 alone does not prove bioequivalence.',
  explain_sink: 'Explain sink ratio (V_actual / V_sat), pH/temperature dependence of solubility, and practical implications of non-sink conditions.',
  compare_profiles: 'Compare two dissolution curves objectively while warning of any differences in apparatus, medium, temperature, rpm, or protocol.',
  explain_kinetics: 'Compare Zero-order, First-order, Higuchi, Korsmeyer–Peppas (geometry-dependent n), and Hixson–Crowell without equating R² to mechanism proof.',
  troubleshooting: 'Provide a structured dissolution troubleshooting checklist (coning, floating, bubbles, filter adsorption, alignment, calibration).',
  summarize_report: 'Draft an objective summary strictly from supplied experiment data and flag missing values or pending approvals.',
  practice_problems: 'Generate 2 educational pharmacy dissolution calculation practice problems with fully worked solutions.',
};

function extractText(interaction: any): string {
  if (!interaction) return '';
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) return interaction.output_text.trim();
  const outputs = Array.isArray(interaction.outputs) ? interaction.outputs : [];
  return outputs
    .map((o: any) => (o?.type === 'text' && typeof o?.text === 'string' ? o.text : typeof o?.content === 'string' ? o.content : ''))
    .filter(Boolean)
    .join('\n')
    .trim();
}

export const DissolutionAIService = {
  async assist(params: {
    taskType: DissolutionAITaskType;
    prompt: string;
    context?: string;
    systemPromptOverride?: string;
  }): Promise<DissolutionAIResponse> {
    const cleanPrompt = String(params.prompt || '').trim();
    if (!cleanPrompt) throw new Error('Prompt cannot be empty.');

    const fallback = (reason: string): DissolutionAIResponse => ({
      answer: `${reason}\n\n**Structured Reference Guidance (${params.taskType.replace(/_/g, ' ')}):**\n${TASK_PROMPTS[params.taskType] || TASK_PROMPTS.explain_concepts}`,
      observations: [
        'Use M_n = C_n·V + V_s·ΣC_i only for constant vessel volume, constant sample volume, and complete replacement.',
        'Similarity factor f2 alone never establishes therapeutic equivalence or bioequivalence.',
        'Never apply universal Q values — criteria must come from approved method configurations.',
      ],
      limitations: [
        'Offline structured reference (no live Gemini inference was applied).',
        'Cannot approve dissolution evaluations or authorize batch release.',
      ],
      source: 'structured-reference',
      disclaimer: DISSOLUTION_AI_DISCLAIMER,
    });

    const client = await IntegrationConfigService.getGeminiClient();
    if (!client) {
      return fallback('Live AI assistance is unavailable because GEMINI_API_KEY is not configured in Admin → API & Integrations.');
    }

    const systemInstruction = [
      'You are the RxScholar Phase 5 AI Dissolution Testing & Drug Release Assistant.',
      `Task Mode: ${params.taskType} — ${TASK_PROMPTS[params.taskType] || ''}`,
      'MANDATORY GUARDRAILS:',
      '1. NEVER invent dissolution measurements, standard concentrations, solubilities, or Q acceptance limits.',
      '2. NEVER claim bioequivalence or therapeutic equivalence from f2 similarity alone.',
      '3. NEVER treat R² in kinetic models as definitive proof of a release mechanism.',
      '4. NEVER approve dissolution evaluations or authorize pharmaceutical batch release.',
      '5. Distinguish experimental observations from hypotheses clearly.',
      '6. Respond ONLY in valid JSON: { "answer": "markdown string", "observations": ["..."], "limitations": ["..."] }',
    ];
    if (params.systemPromptOverride?.trim()) {
      systemInstruction.push(`Admin Guidance: ${params.systemPromptOverride.trim().slice(0, 1000)}`);
    }

    const userInput = [
      params.context ? `Actual Saved Context:\n${params.context.slice(0, 6000)}` : '',
      `User Request:\n${cleanPrompt.slice(0, 3000)}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const model = 'gemini-4-hydrogen';
    try {
      const interaction = await (client as any).interactions.create({
        model,
        system_instruction: systemInstruction.join('\n'),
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
            observations: Array.isArray(parsed.observations) ? parsed.observations.map(String) : [],
            limitations: Array.isArray(parsed.limitations) ? parsed.limitations.map(String) : [],
            source: 'gemini',
            model,
            disclaimer: DISSOLUTION_AI_DISCLAIMER,
          };
        }
      } catch {
        // fallback to raw text
      }
      return { answer: raw || 'No response generated.', observations: [], limitations: [], source: 'gemini', model, disclaimer: DISSOLUTION_AI_DISCLAIMER };
    } catch (err: any) {
      return fallback(`Live AI service returned a temporary error (${err?.message || 'unavailable'}).`);
    }
  },
};
