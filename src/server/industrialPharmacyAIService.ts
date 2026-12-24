import crypto from 'node:crypto';
import { IntegrationConfigService } from './integrationConfigService';
import type { IndustrialAIResponse, IndustrialAITaskType } from '../types/industrialPharmacyHub';

export const INDUSTRIAL_AI_VERIFICATION_DISCLAIMER =
  'AI-generated educational draft. Verify all formulas, GMP citations, compatibility claims, and process limits against official pharmacopoeias, regulatory texts, and qualified Subject Matter Experts (SMEs) before any real-world use.';

const TASK_INSTRUCTIONS: Record<IndustrialAITaskType, string> = {
  concept_explanation: 'Explain the requested industrial pharmacy concept clearly across principle, CPPs/CQAs, and exam takeaways.',
  manufacturing_workflow: 'Outline a clear educational unit-operation workflow with inputs, CPPs, IPQCs, and defect risks. Do not present as an approved commercial BMR.',
  formula_walkthrough: 'Walk through the mathematical formula, unit checks, assumptions, and step-by-step substitution transparently.',
  equipment_guide: 'Explain the pharmaceutical machine’s working principle, key parts, cleaning/line-clearance considerations, and common faults.',
  formulation_critique: 'Critique an educational formulation list focusing on excipient functional roles, known incompatibility watchouts, and scale-up questions.',
  troubleshooting: 'Provide a structured Ishikawa/root-cause troubleshooting tree separating likely hypotheses from facts needing verification.',
  sop_draft: 'Draft an educational SOP outline containing Scope, Responsibilities, Procedure placeholders, and Records. Leave site-specific values as [INSERT VERIFIED VALUE].',
  qa_record_draft: 'Draft an educational Deviation/CAPA/Change Control/Audit outline using neutral factual phrasing without fabricating signatures or test outcomes.',
  gmp_interpretation: 'Summarize relevant GMP principles referencing WHO, Revised Schedule M, US FDA cGMP, EU GMP, or ICH accurately; flag where regional requirements differ.',
  validation_outline: 'Generate an educational Validation Protocol/IQ/OQ/PQ/Cleaning/AMV outline with placeholders for unexecuted acceptance criteria and results.',
  qc_method_guide: 'Summarize analytical QC method principles, sample prep highlights, and system suitability checks without inventing monograph limits.',
  packaging_guidance: 'Explain packaging material barrier properties, defects, serialization concepts, and CCIT considerations.',
  case_study_coach: 'Guide the learner through investigating a pharmaceutical quality defect using 5-Why / Phase 1 vs Phase 2 reasoning without jumping straight to conclusions.',
  exam_viva_tutor: 'Prepare structured D.Pharm/B.Pharm/M.Pharm/GPAT/NIPER viva Q&A or concise exam notes with conceptual clarity.',
};

function extractInteractionText(interaction: any): string {
  if (!interaction) return '';
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const outputs = Array.isArray(interaction.outputs) ? interaction.outputs : [];
  const textParts = outputs
    .map((o: any) => (o?.type === 'text' && typeof o?.text === 'string' ? o.text : typeof o?.content === 'string' ? o.content : ''))
    .filter(Boolean);
  return textParts.join('\n').trim();
}

export const IndustrialPharmacyAIService = {
  async assist(params: {
    taskType: IndustrialAITaskType;
    prompt: string;
    context?: string;
    level?: string;
  }): Promise<IndustrialAIResponse> {
    const cleanPrompt = String(params.prompt || '').trim();
    if (!cleanPrompt) throw new Error('Prompt cannot be empty.');
    const taskGuidance = TASK_INSTRUCTIONS[params.taskType] || TASK_INSTRUCTIONS.concept_explanation;

    const client = await IntegrationConfigService.getGeminiClient();
    if (!client) {
      throw new Error('Gemini API is not configured on the server. Configure GEMINI_API_KEY in Admin → Integrations.');
    }

    const systemInstruction = [
      'You are the RxScholar Industrial Pharmacy Assistant — a scientifically rigorous academic and GMP educator.',
      `Task Mode: ${params.taskType} — ${taskGuidance}`,
      `Learner Level: ${params.level || 'Intermediate'}`,
      'STRICT ANTI-FABRICATION RULES:',
      '- Never invent regulatory limits, pharmacopoeial monograph specs, validated process parameters, compatibility guarantees, experimental results, or approval signatures.',
      '- Whenever a value depends on the specific product, site SOP, or regulatory jurisdiction, state explicitly that it is product/jurisdiction-dependent.',
      '- Clearly separate confirmed principles (facts), assumptions/dependencies, and hypotheses requiring verification.',
      'Return valid JSON with these exact keys:',
      '{',
      '  "answerMarkdown": "structured markdown answer",',
      '  "factsAndPrinciples": ["..."],',
      '  "assumptionsAndDependencies": ["..."],',
      '  "hypothesesToVerify": ["..."],',
      '  "suggestedReferences": ["..."]',
      '}',
    ].join('\n');

    const userInput = [
      params.context ? `Workspace Context:\n${params.context.slice(0, 4000)}` : '',
      `User Request:\n${cleanPrompt.slice(0, 4000)}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const model = 'gemini-4-hydrogen';
    const interaction = await (client as any).interactions.create({
      model,
      system_instruction: systemInstruction,
      input: userInput,
      store: false,
    });

    const rawText = extractInteractionText(interaction);
    let parsed: Partial<IndustrialAIResponse> = {};
    try {
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      }
    } catch {
      // Fallback to raw markdown text if model returned prose instead of strict JSON
    }

    return {
      jobId: `indai_${crypto.randomBytes(5).toString('hex')}`,
      taskType: params.taskType,
      model,
      answerMarkdown:
        typeof parsed.answerMarkdown === 'string' && parsed.answerMarkdown.trim()
          ? parsed.answerMarkdown.trim()
          : rawText || 'No response text was returned. Please refine your prompt.',
      factsAndPrinciples: Array.isArray(parsed.factsAndPrinciples) ? parsed.factsAndPrinciples.map(String) : [],
      assumptionsAndDependencies: Array.isArray(parsed.assumptionsAndDependencies)
        ? parsed.assumptionsAndDependencies.map(String)
        : ['Verify regulatory limits and process parameters against target jurisdiction and product dossier.'],
      hypothesesToVerify: Array.isArray(parsed.hypothesesToVerify) ? parsed.hypothesesToVerify.map(String) : [],
      suggestedReferences: Array.isArray(parsed.suggestedReferences) ? parsed.suggestedReferences.map(String) : [],
      verificationDisclaimer: INDUSTRIAL_AI_VERIFICATION_DISCLAIMER,
      createdAt: new Date().toISOString(),
    };
  },
};
