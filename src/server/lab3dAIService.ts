import { IntegrationConfigService } from './integrationConfigService';
import { Lab3DRepository, Lab3DValidationError, type Lab3DActor } from './lab3dRepository';
import type { EquipmentComponent3D, EquipmentItem3D, LearningMode } from '../types/equipment3d';

export type AcademicLevel = 'Beginner' | 'Diploma' | 'B.Pharm' | 'M.Pharm' | 'Research';

export interface LabAssistantRequest {
  equipmentId: string;
  componentId?: string | null;
  question: string;
  academicLevel?: AcademicLevel;
  learningMode?: LearningMode | string;
  history?: { role: 'user' | 'assistant'; text: string }[];
  equipmentSnapshot?: EquipmentItem3D; // Allows assistant to inspect unsaved/local custom equipment safely
}

export interface LabAssistantResponse {
  answer: string;
  scientificBasis: 'Verified Compendial & Engineering Context' | 'General Pharmaceutical Engineering Knowledge + AI Explanation';
  modelUsed: string;
  referencedComponents: string[];
  followUpSuggestions: string[];
  disclaimer: string;
}

const MODEL_NAME = 'gemini-4-hydrogen';

export class Lab3DAIService {
  static async answerEquipmentQuestion(
    payload: LabAssistantRequest,
    actor: Lab3DActor
  ): Promise<LabAssistantResponse> {
    const question = String(payload.question || '').trim();
    if (question.length < 3 || question.length > 2000) {
      throw new Lab3DValidationError('Please ask a clear scientific question between 3 and 2000 characters.');
    }

    let equipment: EquipmentItem3D | undefined;
    try {
      equipment = Lab3DRepository.getEquipment(payload.equipmentId);
    } catch {
      equipment = payload.equipmentSnapshot;
    }
    if (!equipment) {
      throw new Lab3DValidationError('Selected equipment context was not found.');
    }

    Lab3DRepository.checkAndLogAiQueryQuota(actor, equipment.id, question);

    const component: EquipmentComponent3D | undefined = payload.componentId
      ? equipment.components.find((c) => c.id === payload.componentId)
      : undefined;

    const level: AcademicLevel = payload.academicLevel || 'B.Pharm';
    const modeLabel = payload.learningMode || '3D Interactive Inspection';

    const groundingContext = {
      equipmentName: equipment.name,
      category: equipment.category,
      subCategory: equipment.subCategory,
      regulatoryStandard: equipment.regulatoryStandard || 'Not specified',
      dimensions: equipment.dimensions,
      workingPrincipleSummary: equipment.workingPrincipleSummary,
      aiContextSummary: equipment.aiContextSummary || equipment.fullOverview,
      selectedComponent: component
        ? {
            id: component.id,
            name: component.name,
            function: component.function,
            material: component.material,
            materialVerified: component.materialVerified,
            whyMaterial: component.whyMaterial,
            workingPrinciple: component.workingPrinciple || component.principle,
            whyPresent: component.whyPresent,
            whatHappensWithoutIt: component.whatHappensWithoutIt,
            commonProblems: component.commonProblems,
            cleaning: component.cleaning,
            maintenance: component.maintenance,
            safety: component.safety,
            processStep: component.processStep,
          }
        : null,
      componentNamesList: equipment.components.map((c) => `${c.name} (${c.material})`),
      verifiedSources: (equipment.sources || []).map((s) => `${s.title} — ${s.organizationOrAuthor} (${s.publicationInfo})`),
    };

    const historyText = (payload.history || [])
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'Student' : 'Lab Assistant'}: ${m.text}`)
      .join('\n');

    const prompt = [
      `You are the RxScholar 3D Pharmaceutical Equipment Lab Assistant teaching a ${level} learner inside "${modeLabel}".`,
      `STRICT SCIENTIFIC INTEGRITY RULES:`,
      `1. Ground every machine-specific claim in the Verified Equipment Context below. Do NOT invent PMIDs, DOIs, proprietary manufacturer tolerances, pressure vessel ASME ratings, or unverified regulatory citations.`,
      `2. Explicitly distinguish between:`,
      `   - Verified Equipment / Compendial Record (from provided standards/context)`,
      `   - General Pharmaceutical Engineering Knowledge (established science)`,
      `   - Educational Visualization Note (procedural/illustrative simulation, NOT CFD/FEA or SOP validation)`,
      `3. Adapt depth and terminology precisely to "${level}" (${
        level === 'Beginner'
          ? 'plain physical intuition, crystal-clear definitions'
          : level === 'Diploma'
          ? 'practical operation, handling, cleaning, safety checks'
          : level === 'B.Pharm'
          ? 'mechanisms, pharmacopoeial standards, materials of construction, troubleshooting'
          : level === 'M.Pharm'
          ? 'process kinetics, CQAs/CPPs, material compatibility, scale-up parameters'
          : 'deep physicochemical mechanics, failure-mode root causes, GMP validation boundaries'
      }).`,
      `4. Do NOT fabricate numbers if exact specifications depend on vendor model size; explicitly state when parameters vary by manufacturer scale.`,
      ``,
      `VERIFIED EQUIPMENT CONTEXT:`,
      JSON.stringify(groundingContext, null, 2),
      historyText ? `\nRECENT CONVERSATION:\n${historyText}` : '',
      `\nSTUDENT QUESTION:\n${question}`,
      `\nFormat your answer clearly with concise headings or bullet points and end with 2 brief high-yield follow-up questions labeled "Suggested Follow-ups:".`,
    ].join('\n');

    const ai = IntegrationConfigService.getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        temperature: 0.25,
        maxOutputTokens: 1200,
      },
    });

    const rawText = (response.text || '').trim();
    if (!rawText) {
      throw new Error('Gemini returned an empty response for the 3D Lab Assistant.');
    }

    const referencedComponents = equipment.components
      .filter((c) => rawText.toLowerCase().includes(c.name.toLowerCase()))
      .map((c) => c.name);

    const followUpSuggestions = [
      component
        ? `What happens to batch quality if ${component.name} wears or fouls?`
        : `Which critical process parameters govern ${equipment.name}?`,
      component
        ? `Why is ${component.material} chosen over alternative polymers or metals for ${component.name}?`
        : `Walk me through the GMP cleaning & safety checkpoints for ${equipment.name}.`,
    ];

    return {
      answer: rawText,
      scientificBasis: component?.materialVerified
        ? 'Verified Compendial & Engineering Context'
        : 'General Pharmaceutical Engineering Knowledge + AI Explanation',
      modelUsed: MODEL_NAME,
      referencedComponents,
      followUpSuggestions,
      disclaimer:
        'Educational AI synthesis grounded in RxScholar equipment records. Does not replace institutional SOPs, OEM manuals, or validated cGMP engineering specifications.',
    };
  }
}
