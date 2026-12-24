import { IntegrationConfigService } from './integrationConfigService';
import type { PharmaSuiteAIResponse } from '../types/pharmaSuite';

export const PHARMA_SUITE_AI_DISCLAIMER =
  'AI-generated educational guidance only. Never fabricates experimental findings, citations, analytical results, or regulatory approvals. Human expert review is mandatory.';

const MODULE_GUIDANCE: Record<string, string> = {
  'phase6-formulation': 'Focus on QTPP/CQA/CMA/CPP linkages, excipient compatibility, FMEA risk mitigation, and DoE factor-response interpretation.',
  'phase7-preformulation': 'Explain solubility, Henderson-Hasselbalch ionization, LogP, Hausner/Carr powder flow, polymorphism, and solid-state DSC/TGA/PXRD/FTIR.',
  'phase8-stability': 'Explain ICH Q1A/Q1B/Q1F storage conditions, zero/first-order degradation kinetics, and why expiry dates require formal ICH Q1E statistical review.',
  'phase9-validation': 'Explain ICH Q2(R2) linearity, LOD/LOQ, accuracy, precision, specificity, and keep SST distinct from method validation and verification.',
  'phase10-qc': 'Explain compendial QC testing, USP <905> CU AV, friability, OOS Phase I/II investigation rules, and never overwriting original analytical results.',
  'phase11-qa-gmp': 'Differentiate WHO GMP, Indian Schedule M, US FDA cGMP, EU GMP, and ICH Q7–Q13 jurisdictions accurately without giving legal advice.',
  'phase12-manufacturing': 'Explain granulation, drying, compression, coating, sterile unit ops, tip-speed scale-up, and clearly distinguish educational simulations from plant control.',
  'phase13-nanotech': 'Explain EE%, DL%, yield, PDI, zeta potential, release kinetics, and conceptual lipid/polymeric nanocarrier structures.',
  'phase14-pk': 'Explain NCA (Cmax, Tmax, AUC, t½, CL, Vd, MRT), educational BE 90% CI limits, Level A–C IVIVC, and simplified PBPK assumptions.',
  'phase15-research': 'Assist with research structuring, hypothesis refinement, experimental protocol outlines, and manuscript clarity with strict provenance & zero fabricated citations.',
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

export const PharmaSuiteAIService = {
  async assist(params: {
    moduleId: string;
    prompt: string;
    context?: string;
    systemPromptOverride?: string;
  }): Promise<PharmaSuiteAIResponse> {
    const cleanPrompt = String(params.prompt || '').trim();
    if (!cleanPrompt) throw new Error('Prompt cannot be empty.');
    const guide = MODULE_GUIDANCE[params.moduleId] || MODULE_GUIDANCE['phase15-research'];

    const fallback = (reason: string): PharmaSuiteAIResponse => ({
      answer: `${reason}\n\n**Structured Reference Guidance (${params.moduleId}):**\n${guide}`,
      keyPoints: [
        'Always verify calculations and regulatory criteria against official pharmacopoeia / approved SOPs.',
        'Keep simulated educational data strictly separated from real laboratory records.',
      ],
      limitations: [
        'Offline structured reference (live Gemini inference unavailable).',
        'AI cannot approve formulations, analytical validations, SOPs, expiry dates, or batch releases.',
      ],
      source: 'structured-reference',
      disclaimer: PHARMA_SUITE_AI_DISCLAIMER,
    });

    const client = await IntegrationConfigService.getGeminiClient();
    if (!client) {
      return fallback('Live AI assistance is unavailable because GEMINI_API_KEY is not configured in Admin → API & Integrations.');
    }

    const systemInstruction = [
      'You are the Unified RxScholar Pharma Lab AI Assistant (Phases 6–15).',
      `Active Module: ${params.moduleId} — ${guide}`,
      'CRITICAL SCIENTIFIC INTEGRITY RULES:',
      '1. NEVER invent experimental data, DOIs, PMIDs, solubilities, or regulatory acceptance limits.',
      '2. NEVER claim regulatory bioequivalence, batch release approval, or legally compliant e-signatures.',
      '3. NEVER auto-assign shelf-life/expiry dates from point extrapolations.',
      '4. Clearly distinguish literature knowledge, user data, simulations, and AI hypotheses.',
      '5. Respond ONLY in valid JSON: { "answer": "markdown string", "keyPoints": ["..."], "limitations": ["..."] }',
    ];
    if (params.systemPromptOverride?.trim()) {
      systemInstruction.push(`Admin Guidance: ${params.systemPromptOverride.trim().slice(0, 1000)}`);
    }

    const model = 'gemini-4-hydrogen';
    try {
      const interaction = await (client as any).interactions.create({
        model,
        system_instruction: systemInstruction.join('\n'),
        input: [
          params.context ? `Actual Saved Context:\n${params.context.slice(0, 6000)}` : '',
          `User Request:\n${cleanPrompt.slice(0, 3000)}`,
        ].filter(Boolean).join('\n\n'),
        store: false,
      });

      const raw = extractText(interaction);
      const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      try {
        const parsed = JSON.parse(cleaned);
        return {
          answer: String(parsed.answer || raw),
          keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.map(String) : [],
          limitations: Array.isArray(parsed.limitations) ? parsed.limitations.map(String) : [],
          source: 'gemini',
          model,
          disclaimer: PHARMA_SUITE_AI_DISCLAIMER,
        };
      } catch {
        return {
          answer: raw || 'No response text returned.',
          keyPoints: [],
          limitations: ['Verify all scientific figures independently.'],
          source: 'gemini',
          model,
          disclaimer: PHARMA_SUITE_AI_DISCLAIMER,
        };
      }
    } catch (err: any) {
      return fallback(`Gemini call failed (${err?.message || 'unknown error'}). Showing offline reference.`);
    }
  },
};
