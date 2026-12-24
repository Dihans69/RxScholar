import { IntegrationConfigService } from './integrationConfigService';
import type { ChromatogramAIResponse, ChromatogramAITaskType } from '../types/chromatogram';

export const CHROMATOGRAM_AI_DISCLAIMER =
  'AI-generated educational guidance only. The AI Assistant NEVER fabricates peak measurements, claims definitive compound identity from retention time alone, replaces manual chromatographic review, or approves SST / batch release.';

const TASK_PROMPTS: Record<ChromatogramAITaskType, string> = {
  explain_pattern: 'Explain the observed chromatographic peak pattern (peak count, spacing, asymmetry, baseline behavior) strictly referencing provided metrics.',
  explain_parameters: 'Walk through the reported chromatographic formulas (N, Rs, T, k\', α, S/N) using exact width conventions (W vs W0.5 vs W0.05/f) without substituting missing values.',
  integration_issues: 'Identify potential integration artifacts (shoulder peaks, co-elution, incorrect start/end drops, low S/N noise peaks) worth reviewing manually.',
  baseline_issues: 'Explain baseline drift, curvature, or negative-dip causes and recommend appropriate correction strategies (straight-line, rolling-minimum, polynomial, AsLS, manual anchors).',
  troubleshooting: 'Provide a structured chromatography troubleshooting checklist ordered from fastest non-destructive checks (mobile phase, sample, guard column) to hardware maintenance.',
  compare_std_sample: 'Compare supplied standard vs sample peak tables objectively, noting RT drift, area differences, and extra peaks without confirming identity from RT alone.',
  peak_overlap: 'Explain valley-drop vs perpendicular-drop vs deconvolution limitations for overlapping peaks and impact on W, W0.5, Rs, and area uncertainty.',
  summary: 'Draft a concise, objective technical summary paragraph strictly using provided metadata and measurements, flagging unreviewed or missing fields.',
  sst_explanation: 'Explain which transferred peak parameters feed Phase 2 HPLC SST (USP <621> / Ph. Eur. 2.2.46) and why missing t0 or widths prevent calculation.',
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

export const ChromatogramAIService = {
  async assist(params: {
    taskType: ChromatogramAITaskType;
    prompt: string;
    context?: string;
    systemPromptOverride?: string;
  }): Promise<ChromatogramAIResponse> {
    const cleanPrompt = String(params.prompt || '').trim();
    if (!cleanPrompt) throw new Error('Prompt cannot be empty.');

    const fallbackGuidance = (reason: string): ChromatogramAIResponse => ({
      answer: `${reason}\n\n**Structured Reference Guidance (${params.taskType.replace(/_/g, ' ')}):**\n${TASK_PROMPTS[params.taskType] || TASK_PROMPTS.explain_pattern}`,
      keyObservations: [
        'Keep W (baseline), W0.5 (half-height), and W0.05/f (tailing) strictly separate.',
        'Retention time matching alone is never definitive chemical identification.',
        'Manually inspect overlapping or asymmetric peak boundaries before transferring to SST.',
      ],
      limitations: [
        'Structured offline reference — no live LLM inference was applied for this request.',
        'Does not evaluate regulatory pass/fail limits or authorize batch release.',
      ],
      source: 'structured-reference',
      disclaimer: CHROMATOGRAM_AI_DISCLAIMER,
    });

    const client = await IntegrationConfigService.getGeminiClient();
    if (!client) {
      return fallbackGuidance(
        'Live AI reasoning is currently unavailable because GEMINI_API_KEY is not configured in Admin → API & Integrations.'
      );
    }

    const systemInstruction = [
      'You are the RxScholar AI Chromatogram Analyzer Assistant.',
      `Task Mode: ${params.taskType} — ${TASK_PROMPTS[params.taskType] || TASK_PROMPTS.explain_pattern}`,
      'MANDATORY GUARDRAILS:',
      '1. NEVER invent peak areas, retention times, heights, widths, or noise values.',
      '2. NEVER claim definitive compound identity from retention time alone.',
      '3. NEVER substitute W, W0.5, and W0.05 for one another.',
      '4. NEVER approve SST compliance or authorize batch/product release.',
      '5. Respond ONLY in valid JSON: { "answer": "markdown string", "keyObservations": ["..."], "limitations": ["..."] }',
    ];
    if (params.systemPromptOverride?.trim()) {
      systemInstruction.push(`Admin Guidance: ${params.systemPromptOverride.trim().slice(0, 1000)}`);
    }

    const userInput = [
      params.context ? `Actual Analysis Context:\n${params.context.slice(0, 6000)}` : '',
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
            keyObservations: Array.isArray(parsed.keyObservations) ? parsed.keyObservations.map(String) : [],
            limitations: Array.isArray(parsed.limitations) ? parsed.limitations.map(String) : [],
            source: 'gemini',
            disclaimer: CHROMATOGRAM_AI_DISCLAIMER,
            model,
          };
        }
      } catch {
        // Fallback to raw text
      }

      return {
        answer: raw || 'No response generated.',
        keyObservations: [],
        limitations: [],
        source: 'gemini',
        disclaimer: CHROMATOGRAM_AI_DISCLAIMER,
        model,
      };
    } catch (err: any) {
      return fallbackGuidance(
        `Live AI model returned a temporary error (${err?.message || 'service unavailable'}).`
      );
    }
  },
};
