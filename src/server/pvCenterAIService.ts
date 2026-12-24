import crypto from 'node:crypto';
import { IntegrationConfigService } from './integrationConfigService';
import { PvCenterRepository } from './pvCenterRepository';
import { deidentifyReportForAI, redactPotentialIdentifiers } from './pvCenterEngine';
import type { PVAIJobRecord, PVReportRecord } from '../types/pharmacovigilanceCenter';

export type PVAITaskType = PVAIJobRecord['taskType'];

export interface PVAIAssistRequest {
  taskType: PVAITaskType;
  prompt: string;
  caseId?: string;
  reportContext?: Partial<PVReportRecord> | Record<string, unknown>;
  includeIdentifiers?: boolean;
  language?: 'en' | 'hi' | 'bn';
}

export interface PVAIAssistResult {
  jobId: string;
  taskType: PVAITaskType;
  reply: string;
  modelUsed: string;
  aiAssisted: true;
  requiresHumanVerification: true;
  deidentifiedPayloadUsed: boolean;
  disclaimer: string;
  timestamp: string;
}

const PRIMARY_MODEL = 'gemini-4-hydrogen';

const TASK_INSTRUCTIONS: Record<PVAITaskType, string> = {
  extract_case:
    'Extract structured suspected drug, reaction, onset, dose, route, outcome, and seriousness clues ONLY from the supplied de-identified text. Leave unstated fields explicitly as "Not stated".',
  summarize_case:
    'Produce a concise structured pharmacovigilance case summary using ONLY provided facts: Patient Profile, Suspected Product(s), Concomitant(s), Event/Reaction(s), Timeline, Seriousness Criteria, Outcome, and Missing Data.',
  missing_fields:
    'Identify missing ICH/PvPI minimum or clinically useful fields (e.g., onset date, dechallenge/rechallenge, batch/lot, dose, indication, outcome, concomitant therapy) and explain why each matters.',
  suggest_coding:
    'Suggest standardized clinical reaction descriptions and drug class/ATC concepts for human coder review. NEVER fabricate official MedDRA numeric codes or claim a licensed MedDRA lookup occurred.',
  draft_narrative:
    'Draft a neutral, factual clinical case narrative in standard pharmacovigilance style (chronological sequence, product exposure, event, action taken, outcome). Mark missing details clearly as [Data not provided].',
  summarize_literature:
    'Summarize the provided scientific literature metadata/abstracts factually. Do NOT invent PMIDs, DOIs, sample sizes, or findings absent from the supplied text.',
  signal_draft:
    'Draft a balanced signal evaluation note discussing supplied disproportionality statistics (PRR/ROR/IC/Fisher/Chi-square), biological plausibility questions, confounding factors, and limitations. Never present disproportionality as proven causation or population incidence.',
  training_case:
    'Create a clearly labeled FICTIONAL EDUCATIONAL pharmacovigilance case vignette for pharmacy students, prefixed with "[FICTIONAL EDUCATIONAL SIMULATION — NOT A REAL PATIENT REPORT]".',
  educational_mcq:
    'Generate 3–5 pharmacy pharmacovigilance multiple-choice practice questions with answer keys and brief rationales grounded in WHO-UMC, ICH E2A/E2B(R3), or PvPI principles.',
  chat:
    'Answer pharmacovigilance, ADR documentation, WHO-UMC, Naranjo, ICH E2B(R3), safety document outlining, patient-friendly guidance, and signal detection questions accurately while obeying strict safety and anti-fabrication guardrails.',
};

const CORE_GUARDRAILS = `You are the RxScholar PV Assistant, an AI-assisted pharmacovigilance documentation, education, and research helper inside RxScholar.
CRITICAL SAFETY & HONESTY RULES (NON-NEGOTIABLE):
1. RxScholar is NOT an officially authorized PvPI, CDSCO, WHO, or FDA regulatory reporting system. Never claim a report has been submitted to any regulator.
2. NEVER invent ADR cases, case IDs, regulatory acknowledgements, patient details, official MedDRA numeric codes, PMIDs, DOIs, incidence rates, or clinical outcomes.
3. Clearly separate confirmed supplied facts from missing information, AI suggestions, and hypotheses.
4. NEVER act as an emergency medical triage system or advise stopping prescription medicines without consulting a qualified physician/pharmacist.
5. Every causality, seriousness, coding, signal, or regulatory output MUST state that qualified human medical/pharmacovigilance reviewer verification is required.
6. Keep output structured in clean Markdown.`;

export const PV_AI_DISCLAIMER =
  'AI-assisted output generated using de-identified context where applicable. It does NOT represent a diagnosis, verified regulatory submission, official MedDRA code, or approved causality decision. Qualified human verification is mandatory.';

class PvCenterAIServiceClass {
  public async assist(
    req: PVAIAssistRequest,
    actor: { uid: string; email?: string; isReviewer: boolean; role: string }
  ): Promise<PVAIAssistResult> {
    const started = Date.now();
    const settings = PvCenterRepository.getSettings();

    if (!settings.aiAssistantEnabled) {
      throw new Error('RxScholar PV Assistant is currently disabled by an administrator.');
    }

    const userPrompt = String(req.prompt || '').trim();
    if (!userPrompt) {
      throw new Error('Please provide a question or instruction for the PV Assistant.');
    }

    const taskType: PVAITaskType = req.taskType in TASK_INSTRUCTIONS ? req.taskType : 'chat';
    const shouldDeidentify = settings.aiDeidentifyByDefault || !req.includeIdentifiers;

    let contextBlock = '';
    if (req.caseId) {
      const report = PvCenterRepository.getReportById(req.caseId, actor.uid, actor.isReviewer);
      if (!report) {
        throw new Error('Referenced case was not found or you do not have permission to access it.');
      }
      const safeContext = shouldDeidentify ? deidentifyReportForAI(report) : report;
      contextBlock = `\n\nAttached Case Context (${shouldDeidentify ? 'DE-IDENTIFIED' : 'INTERNAL REVIEW'}):\n${JSON.stringify(safeContext, null, 2).slice(0, 7000)}`;
    } else if (req.reportContext) {
      const rawJson = JSON.stringify(req.reportContext, null, 2).slice(0, 7000);
      const safeJson = shouldDeidentify ? redactPotentialIdentifiers(rawJson) : rawJson;
      contextBlock = `\n\nProvided Context (${shouldDeidentify ? 'DE-IDENTIFIED' : 'INTERNAL'}):\n${safeJson}`;
    }

    const safeUserPrompt = shouldDeidentify ? redactPotentialIdentifiers(userPrompt) : userPrompt;
    const languageNote =
      req.language === 'hi'
        ? '\nRespond in clear Hindi (Devanagari) while keeping clinical abbreviations and English drug names accurate.'
        : req.language === 'bn'
          ? '\nRespond in clear Bengali while keeping clinical abbreviations and English drug names accurate.'
          : '';

    const systemInstruction = `${CORE_GUARDRAILS}\n\nTASK INSTRUCTION (${taskType}):\n${TASK_INSTRUCTIONS[taskType]}${languageNote}`;
    const fullInput = `${safeUserPrompt}${contextBlock}`;

    const jobId = `pvai_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const client = IntegrationConfigService.getGeminiClient();

    try {
      const interaction = await (client as any).interactions.create({
        model: PRIMARY_MODEL,
        system_instruction: systemInstruction,
        input: fullInput,
        store: false,
      });

      let textOutput = '';
      if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
        textOutput = interaction.output_text.trim();
      } else if (Array.isArray(interaction?.outputs)) {
        textOutput = interaction.outputs
          .filter((o: any) => o?.type === 'text' && typeof o?.text === 'string')
          .map((o: any) => o.text)
          .join('\n')
          .trim();
      }

      if (!textOutput) {
        throw new Error('Empty response returned by Gemini Interactions API.');
      }

      PvCenterRepository.logAIJob({
        id: jobId,
        userId: actor.uid,
        taskType,
        caseId: req.caseId,
        deidentifiedPayloadUsed: shouldDeidentify,
        modelUsed: PRIMARY_MODEL,
        success: true,
        aiAssisted: true,
        requiresHumanVerification: true,
        durationMs: Date.now() - started,
        createdAt: new Date().toISOString(),
      });

      if (req.caseId) {
        const rep = PvCenterRepository.getReportById(req.caseId, actor.uid, actor.isReviewer);
        if (rep) {
          PvCenterRepository.logCaseAudit(
            req.caseId,
            rep.internalCaseId,
            actor,
            `AI_ASSIST_${taskType.toUpperCase()}`,
            `AI job ${jobId} executed (de-identified: ${shouldDeidentify ? 'Yes' : 'No'}). Mandatory human verification required.`,
            false
          );
        }
      }

      return {
        jobId,
        taskType,
        reply: textOutput,
        modelUsed: PRIMARY_MODEL,
        aiAssisted: true,
        requiresHumanVerification: true,
        deidentifiedPayloadUsed: shouldDeidentify,
        disclaimer: PV_AI_DISCLAIMER,
        timestamp: new Date().toISOString(),
      };
    } catch (err: any) {
      const msg = err?.message || 'AI request failed.';
      PvCenterRepository.logAIJob({
        id: jobId,
        userId: actor.uid,
        taskType,
        caseId: req.caseId,
        deidentifiedPayloadUsed: shouldDeidentify,
        modelUsed: PRIMARY_MODEL,
        success: false,
        aiAssisted: true,
        requiresHumanVerification: true,
        errorMessage: msg.slice(0, 200),
        durationMs: Date.now() - started,
        createdAt: new Date().toISOString(),
      });
      throw new Error(msg);
    }
  }
}

export const PvCenterAIService = new PvCenterAIServiceClass();
