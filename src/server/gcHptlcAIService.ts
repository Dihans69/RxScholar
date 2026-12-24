import { IntegrationConfigService } from './integrationConfigService';
import type { Phase4AIResponse, Phase4AITaskType } from '../types/gcHptlc';

export const PHASE4_AI_DISCLAIMER =
  'AI-generated educational guidance only. Never fabricates GC/HPTLC measurements, never confirms compound identity from RT or Rf alone, never substitutes plate photographs for calibrated densitometry, and never approves SST or batch release.';

const TASK_GUIDANCE: Record<Phase4AITaskType, string> = {
  gc_method_interpretation:
    'Explain how the supplied GC column phase, carrier gas flow, injection mode, oven temperature program, and detector work together conceptually.',
  gc_carrier_column:
    'Compare carrier gas options (He, H₂, N₂) using Van Deemter principles and discuss capillary column length, ID, and film thickness tradeoffs (noting H₂ safety controls).',
  gc_peak_shape:
    'Discuss probable analytical reasons for observed GC peak fronting, tailing, splitting, or broadening strictly referencing supplied metrics.',
  gc_troubleshooting:
    'Provide an ordered GC troubleshooting checklist from fastest non-destructive checks (vial/syringe, septum, liner, detector ignition) to column maintenance.',
  gc_sst_explanation:
    'Explain GC SST parameters (RSD, N, Rs, T, S/N, RRT) using exact width conventions without substituting missing measurements or inventing regulatory limits.',
  gc_calibration:
    'Explain external vs internal standard GC calibration, weighted regression (1/x, 1/x²), residuals, dilution factors, and why R² alone does not prove validity.',
  hptlc_plate_education:
    'Explain visual HPTLC features (band compactness, origin/solvent front alignment, UV 254/366 vs derivatized appearance) as qualitative aids only.',
  hptlc_rf_explanation:
    'Explain Rf = (distance travelled by compound) / (distance travelled by solvent front), edge effects, saturation impact, and why Rf matching alone never proves identity.',
  hptlc_mobile_phase:
    'Explain normal-phase vs reversed-phase HPTLC solvent-strength principles and chamber saturation conceptually without issuing unverified official recipes.',
  hptlc_densitogram:
    'Interpret supplied HPTLC densitogram peak tables (baseline stability, peak separation, absorbance/reflectance mode, Kubelka–Munk nonlinearity at high loading).',
  hptlc_troubleshooting:
    'Provide an HPTLC troubleshooting checklist addressing smiling solvent fronts, band streaking, spot spreading, and irreproducible Rf values.',
  hptlc_quantitation:
    'Explain HPTLC quantitative densitometry calibration, out-of-range warnings, recovery calculation, and why photographs cannot replace optical slit scanning.',
};

function extractText(interaction: any): string {
  if (!interaction) return '';
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const outputs = Array.isArray(interaction.outputs) ? interaction.outputs : [];
  return outputs
    .map((o: any) =>
      o?.type === 'text' && typeof o?.text === 'string'
        ? o.text
        : typeof o?.content === 'string'
        ? o.content
        : ''
    )
    .filter(Boolean)
    .join('\n')
    .trim();
}

export const GcHptlcAIService = {
  async assist(params: {
    taskType: Phase4AITaskType;
    prompt: string;
    context?: string;
    systemPromptOverride?: string;
  }): Promise<Phase4AIResponse> {
    const cleanPrompt = String(params.prompt || '').trim();
    if (!cleanPrompt) throw new Error('Prompt cannot be empty.');

    const isHptlc = params.taskType.startsWith('hptlc_');
    const fallback = (reason: string): Phase4AIResponse => ({
      answer: `${reason}\n\n**Structured Reference Guidance (${params.taskType.replace(/_/g, ' ')}):**\n${TASK_GUIDANCE[params.taskType] || TASK_GUIDANCE.gc_method_interpretation}`,
      evidenceSummary: isHptlc
        ? [
            'Rf = distance travelled by compound / distance travelled by solvent front (valid only when 0 ≤ d_spot ≤ d_front and d_front > 0).',
            'Matching Rf alone is never definitive compound identification.',
            'Photographic plate images are qualitative aids; quantitation requires calibrated densitometry.',
          ]
        : [
            'Keep W (baseline), W0.5 (half-height), and W0.05/f (tailing) strictly separate.',
            'Retention time matching alone is never definitive chemical identification.',
            'GC SST requires method-specific approved criteria — never universal limits.',
          ],
      limitations: [
        'Offline structured reference (no live Gemini inference applied).',
        'Does not evaluate regulatory compliance, confirm identity, or authorize batch release.',
      ],
      source: 'structured-reference',
      disclaimer: PHASE4_AI_DISCLAIMER,
    });

    const client = await IntegrationConfigService.getGeminiClient();
    if (!client) {
      return fallback(
        'Live AI assistance is unavailable because GEMINI_API_KEY is not configured in Admin → API & Integrations.'
      );
    }

    const systemInstruction = [
      'You are the RxScholar Phase 4 AI GC & HPTLC Analytical Assistant.',
      `Task Mode: ${params.taskType} — ${TASK_GUIDANCE[params.taskType] || ''}`,
      'MANDATORY GUARDRAILS:',
      '1. NEVER invent or fabricate retention times, peak areas, Rf values, standard concentrations, or acceptance limits.',
      '2. NEVER claim compound identity from retention time (tR) or Rf alone.',
      '3. NEVER claim an HPTLC plate photograph equals calibrated quantitative densitometry.',
      '4. NEVER auto-approve SST compliance or authorize pharmaceutical batch release.',
      '5. Explicitly distinguish GC and HPTLC — never treat them as interchangeable.',
      '6. Respond ONLY in valid JSON: { "answer": "markdown string", "evidenceSummary": ["..."], "limitations": ["..."] }',
    ];
    if (params.systemPromptOverride?.trim()) {
      systemInstruction.push(`Admin Guidance: ${params.systemPromptOverride.trim().slice(0, 1000)}`);
    }

    const userInput = [
      params.context ? `Provided Analysis Context:\n${params.context.slice(0, 6000)}` : '',
      `User Question:\n${cleanPrompt.slice(0, 3000)}`,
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
            evidenceSummary: Array.isArray(parsed.evidenceSummary) ? parsed.evidenceSummary.map(String) : [],
            limitations: Array.isArray(parsed.limitations) ? parsed.limitations.map(String) : [],
            source: 'gemini',
            model,
            disclaimer: PHASE4_AI_DISCLAIMER,
          };
        }
      } catch {
        // Fallback to raw text
      }

      return {
        answer: raw || 'No response generated.',
        evidenceSummary: [],
        limitations: [],
        source: 'gemini',
        model,
        disclaimer: PHASE4_AI_DISCLAIMER,
      };
    } catch (err: any) {
      return fallback(`Live AI service returned a temporary error (${err?.message || 'unavailable'}).`);
    }
  },
};
