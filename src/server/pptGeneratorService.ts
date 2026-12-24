import { GoogleGenAI, Type, GenerateContentResponse } from '@google/genai';
import { IntegrationConfigService } from './integrationConfigService';
import { ChemicalSynthesisRoute } from '../types';

export type PptAudience =
  | 'D.Pharm / Introductory'
  | 'B.Pharm / Undergraduate'
  | 'M.Pharm / Postgraduate Research'
  | 'Clinical Pharmacy Rounds'
  | 'Industry & Regulatory Affairs'
  | 'General Academic';

export type PptStyle =
  | 'Academic Lecture'
  | 'Research Defense & Seminar'
  | 'Clinical Case Study'
  | 'Exam Revision High-Yield'
  | 'Executive Briefing';

export type PptTone = 'Clear & Concise' | 'Scholarly & Detailed' | 'Bullet-Focused High Yield';

export type SlideLayoutType =
  | 'title'
  | 'bullets'
  | 'two-column'
  | 'comparison-table'
  | 'key-metrics'
  | 'summary';

export interface CustomSlideMetric {
  label: string;
  value: string;
  note?: string;
}

export interface CustomPptSlide {
  id: string;
  slideNumber: number;
  layout: SlideLayoutType;
  title: string;
  subtitle?: string;
  bullets: string[];
  leftColumnTitle?: string;
  leftColumnBullets?: string[];
  rightColumnTitle?: string;
  rightColumnBullets?: string[];
  tableHeaders?: string[];
  tableRows?: string[][];
  metrics?: CustomSlideMetric[];
  callout?: string;
  speakerNotes?: string;
  visualSuggestion?: string;
}

export interface CustomPptDeck {
  id: string;
  deckTitle: string;
  subtitle: string;
  topic: string;
  audience: string;
  style: string;
  presenterName?: string;
  institutionName?: string;
  themeId: string;
  accentColor: string;
  fontChoice: 'sans' | 'serif' | 'mono';
  slides: CustomPptSlide[];
  generatedAt: string;
  modelUsed?: string;
}

export interface PptGenerateRequest {
  topic: string;
  details?: string;
  slideCount?: number;
  audience?: PptAudience | string;
  style?: PptStyle | string;
  tone?: PptTone | string;
  includeSpeakerNotes?: boolean;
  includeTablesOrMetrics?: boolean;
  includeReferences?: boolean;
  presenterName?: string;
  institutionName?: string;
}

export interface PptRefineSlideRequest {
  deckTopic: string;
  audience?: string;
  slide: CustomPptSlide;
  instruction: string;
}

export interface SynthesisRouteRequest {
  compoundName: string;
  smiles?: string;
  formula?: string;
  customContext?: string;
}

const SLIDE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    layout: {
      type: Type.STRING,
      description: 'One of: title, bullets, two-column, comparison-table, key-metrics, summary',
    },
    title: { type: Type.STRING },
    subtitle: { type: Type.STRING },
    bullets: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    leftColumnTitle: { type: Type.STRING },
    leftColumnBullets: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    rightColumnTitle: { type: Type.STRING },
    rightColumnBullets: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    tableHeaders: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    tableRows: {
      type: Type.ARRAY,
      items: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
    },
    metrics: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING },
          value: { type: Type.STRING },
          note: { type: Type.STRING },
        },
        required: ['label', 'value'],
      },
    },
    callout: { type: Type.STRING },
    speakerNotes: { type: Type.STRING },
    visualSuggestion: { type: Type.STRING },
  },
  required: ['layout', 'title', 'bullets'],
};

function createGeminiClient(): GoogleGenAI {
  try {
    return IntegrationConfigService.getGeminiClient();
  } catch (error: any) {
    const err: any = new Error(
      error?.message || 'Server GEMINI_API_KEY is not configured. Configure it in Settings → API & Integrations.'
    );
    err.statusCode = 503;
    throw err;
  }
}

async function callWithTransientRetry(fn: () => Promise<GenerateContentResponse>): Promise<GenerateContentResponse> {
  try {
    return await fn();
  } catch (err: any) {
    const msg = String(err?.message || '');
    const status = Number(err?.status || err?.statusCode || 0);
    const isTransient = status === 503 || status === 429 || msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand');
    if (isTransient) {
      await new Promise((r) => setTimeout(r, 1200));
      try {
        return await fn();
      } catch (retryErr: any) {
        const cleanErr: any = new Error(
          'AI service is experiencing temporary high demand (503). Please try again in a few seconds.'
        );
        cleanErr.statusCode = 503;
        throw cleanErr;
      }
    }
    throw err;
  }
}

function normalizeLayout(raw?: string, idx?: number): SlideLayoutType {
  if (idx === 0 && (!raw || raw === 'title')) return 'title';
  const valid: SlideLayoutType[] = ['title', 'bullets', 'two-column', 'comparison-table', 'key-metrics', 'summary'];
  if (raw && valid.includes(raw as SlideLayoutType)) return raw as SlideLayoutType;
  return 'bullets';
}

export async function generateCustomPresentation(req: PptGenerateRequest): Promise<{
  deckTitle: string;
  subtitle: string;
  slides: CustomPptSlide[];
  modelUsed: string;
}> {
  const topic = (req.topic || '').trim();
  if (!topic) {
    const err: any = new Error('Presentation topic is required.');
    err.statusCode = 400;
    throw err;
  }

  const slideCount = Math.min(20, Math.max(4, Number(req.slideCount) || 8));
  const ai = createGeminiClient();
  const model = 'gemini-4-hydrogen';

  const systemInstruction = `You are an expert academic and scientific presentation architect.
Build clean, visually varied, high-impact PowerPoint slide decks based strictly on the user's topic and provided details.
Rules:
1. Produce EXACTLY ${slideCount} slides.
2. Slide 1 MUST use layout "title".
3. Vary the remaining slide layouts intentionally across "bullets", "two-column", "comparison-table", "key-metrics", and finish with "summary".
4. Keep bullets crisp, scannable, and slide-ready (8-18 words per bullet, 3-5 bullets per slide) rather than walls of text.
5. Whenever layout is "two-column", populate leftColumnTitle, leftColumnBullets, rightColumnTitle, rightColumnBullets.
6. Whenever layout is "comparison-table", populate tableHeaders (3-4 columns) and tableRows (3-5 concise rows).
7. Whenever layout is "key-metrics", populate metrics (3-4 crisp KPI/quantitative cards with label, value, and short note).
8. Include concise, practical speakerNotes if requested, and keep any citations grounded in real established knowledge without inventing fake DOIs.
9. Return strictly valid JSON matching the schema.`;

  const prompt = `Create a customized ${slideCount}-slide presentation deck:
- Topic: ${topic}
- Additional Details / Source Notes / Custom Outline:
${(req.details || '').trim() || 'No extra notes provided — cover core principles, mechanisms, practical/clinical applications, comparative data, and key takeaways.'}
- Target Audience: ${req.audience || 'B.Pharm / Undergraduate'}
- Presentation Style: ${req.style || 'Academic Lecture'}
- Tone: ${req.tone || 'Clear & Concise'}
- Include Speaker Notes: ${req.includeSpeakerNotes !== false ? 'Yes' : 'Brief only'}
- Include Comparison Tables & Quantitative Metrics Slides: ${req.includeTablesOrMetrics !== false ? 'Yes' : 'Minimal'}
- Include References / Q&A Closing Slide: ${req.includeReferences !== false ? 'Yes' : 'Summary only'}
- Presenter: ${req.presenterName || 'Not specified'}
- Institution: ${req.institutionName || 'Not specified'}`;

  const response: GenerateContentResponse = await callWithTransientRetry(() =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            deckTitle: { type: Type.STRING },
            subtitle: { type: Type.STRING },
            slides: {
              type: Type.ARRAY,
              items: SLIDE_SCHEMA,
            },
          },
          required: ['deckTitle', 'subtitle', 'slides'],
        },
      },
    })
  );

  const text = response.text?.trim();
  if (!text) {
    const err: any = new Error('Model returned an empty response while generating presentation slides.');
    err.statusCode = 502;
    throw err;
  }

  const parsed = JSON.parse(text);
  const rawSlides = Array.isArray(parsed.slides) ? parsed.slides : [];
  if (rawSlides.length === 0) {
    const err: any = new Error('Model did not return any slides.');
    err.statusCode = 502;
    throw err;
  }

  const slides: CustomPptSlide[] = rawSlides.map((s: any, idx: number) => ({
    id: `slide-${Date.now()}-${idx + 1}`,
    slideNumber: idx + 1,
    layout: normalizeLayout(s.layout, idx),
    title: String(s.title || `Slide ${idx + 1}`),
    subtitle: s.subtitle ? String(s.subtitle) : '',
    bullets: Array.isArray(s.bullets) ? s.bullets.map(String) : [],
    leftColumnTitle: s.leftColumnTitle ? String(s.leftColumnTitle) : undefined,
    leftColumnBullets: Array.isArray(s.leftColumnBullets) ? s.leftColumnBullets.map(String) : undefined,
    rightColumnTitle: s.rightColumnTitle ? String(s.rightColumnTitle) : undefined,
    rightColumnBullets: Array.isArray(s.rightColumnBullets) ? s.rightColumnBullets.map(String) : undefined,
    tableHeaders: Array.isArray(s.tableHeaders) ? s.tableHeaders.map(String) : undefined,
    tableRows: Array.isArray(s.tableRows)
      ? s.tableRows.map((row: any) => (Array.isArray(row) ? row.map(String) : [String(row)]))
      : undefined,
    metrics: Array.isArray(s.metrics)
      ? s.metrics.map((m: any) => ({
          label: String(m.label || ''),
          value: String(m.value || ''),
          note: m.note ? String(m.note) : undefined,
        }))
      : undefined,
    callout: s.callout ? String(s.callout) : undefined,
    speakerNotes: s.speakerNotes ? String(s.speakerNotes) : '',
    visualSuggestion: s.visualSuggestion ? String(s.visualSuggestion) : undefined,
  }));

  return {
    deckTitle: String(parsed.deckTitle || topic),
    subtitle: String(parsed.subtitle || `${req.style || 'Academic'} Presentation`),
    slides,
    modelUsed: model,
  };
}

export async function refineSinglePresentationSlide(req: PptRefineSlideRequest): Promise<{
  slide: CustomPptSlide;
  modelUsed: string;
}> {
  if (!req.slide || !req.instruction?.trim()) {
    const err: any = new Error('Slide content and refinement instruction are required.');
    err.statusCode = 400;
    throw err;
  }

  const ai = createGeminiClient();
  const model = 'gemini-4-hydrogen';

  const response: GenerateContentResponse = await callWithTransientRetry(() =>
    ai.models.generateContent({
      model,
      contents: `Deck Topic: ${req.deckTopic}
Audience: ${req.audience || 'Academic'}
Current Slide JSON:
${JSON.stringify(req.slide, null, 2)}

User Customization Instruction:
${req.instruction.trim()}

Rewrite and improve ONLY this slide according to the instruction. Choose the best matching layout ("title", "bullets", "two-column", "comparison-table", "key-metrics", or "summary") and populate all layout-appropriate fields.`,
      config: {
        systemInstruction:
          'You refine individual presentation slides cleanly and accurately according to user instructions. Return strictly valid JSON matching the slide schema.',
        responseMimeType: 'application/json',
        responseSchema: SLIDE_SCHEMA,
      },
    })
  );

  const text = response.text?.trim();
  if (!text) {
    const err: any = new Error('Empty response when refining slide.');
    err.statusCode = 502;
    throw err;
  }

  const s = JSON.parse(text);
  const refined: CustomPptSlide = {
    ...req.slide,
    layout: normalizeLayout(s.layout, req.slide.slideNumber - 1),
    title: String(s.title || req.slide.title),
    subtitle: s.subtitle ? String(s.subtitle) : req.slide.subtitle,
    bullets: Array.isArray(s.bullets) ? s.bullets.map(String) : req.slide.bullets,
    leftColumnTitle: s.leftColumnTitle ? String(s.leftColumnTitle) : undefined,
    leftColumnBullets: Array.isArray(s.leftColumnBullets) ? s.leftColumnBullets.map(String) : undefined,
    rightColumnTitle: s.rightColumnTitle ? String(s.rightColumnTitle) : undefined,
    rightColumnBullets: Array.isArray(s.rightColumnBullets) ? s.rightColumnBullets.map(String) : undefined,
    tableHeaders: Array.isArray(s.tableHeaders) ? s.tableHeaders.map(String) : undefined,
    tableRows: Array.isArray(s.tableRows)
      ? s.tableRows.map((row: any) => (Array.isArray(row) ? row.map(String) : [String(row)]))
      : undefined,
    metrics: Array.isArray(s.metrics)
      ? s.metrics.map((m: any) => ({
          label: String(m.label || ''),
          value: String(m.value || ''),
          note: m.note ? String(m.note) : undefined,
        }))
      : undefined,
    callout: s.callout ? String(s.callout) : undefined,
    speakerNotes: s.speakerNotes ? String(s.speakerNotes) : req.slide.speakerNotes,
    visualSuggestion: s.visualSuggestion ? String(s.visualSuggestion) : undefined,
  };

  return { slide: refined, modelUsed: model };
}

export async function generateChemicalSynthesisRoute(req: SynthesisRouteRequest): Promise<ChemicalSynthesisRoute> {
  const compoundName = (req.compoundName || '').trim();
  if (!compoundName) {
    const err: any = new Error('Compound name is required to generate a synthesis route.');
    err.statusCode = 400;
    throw err;
  }

  const ai = createGeminiClient();
  const model = 'gemini-4-hydrogen';

  const response: GenerateContentResponse = await callWithTransientRetry(() =>
    ai.models.generateContent({
      model,
      contents: `Design an authentic, laboratory-accurate multi-step forward organic chemical synthesis route for:
- Compound Name: ${compoundName}
- Molecular Formula: ${req.formula || 'Determine chemically'}
- SMILES: ${req.smiles || 'Determine if known'}
- Extra Context: ${req.customContext || 'Standard pharmaceutical medicinal chemistry / process synthesis'}

Provide 3 to 5 realistic sequential chemical synthesis steps starting from commercially available starting materials.
For EVERY step include specific reagents & stoichiometry, solvent, catalyst, exact temperature, reaction duration, atmosphere, full reactionConditions summary, realistic yieldEstimate, intermediateName, mechanismSummary, workupAndPurification, and 2-4 concrete laboratory safetyPrecautions (PPE, exothermic/pyrophoric/corrosive/gas hazards, quench procedure) plus hazardLevel ("Low", "Moderate", "High", or "Pyrophoric/Cryogenic").`,
      config: {
        systemInstruction:
          'You are a senior process & medicinal organic chemist. Output chemically sound, realistic laboratory synthesis steps with accurate reagents, reaction conditions, and concrete lab safety precautions. Return valid JSON matching the schema.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            compoundName: { type: Type.STRING },
            iupacName: { type: Type.STRING },
            formula: { type: Type.STRING },
            estimatedDifficulty: { type: Type.STRING },
            overallYield: { type: Type.STRING },
            startingMaterials: { type: Type.ARRAY, items: { type: Type.STRING } },
            generalLabSafety: { type: Type.ARRAY, items: { type: Type.STRING } },
            syntheticSteps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  stepNumber: { type: Type.INTEGER },
                  reactionType: { type: Type.STRING },
                  intermediateName: { type: Type.STRING },
                  reagents: { type: Type.STRING },
                  solvent: { type: Type.STRING },
                  catalyst: { type: Type.STRING },
                  temperature: { type: Type.STRING },
                  duration: { type: Type.STRING },
                  atmosphere: { type: Type.STRING },
                  reactionConditions: { type: Type.STRING },
                  yieldEstimate: { type: Type.STRING },
                  description: { type: Type.STRING },
                  mechanismSummary: { type: Type.STRING },
                  workupAndPurification: { type: Type.STRING },
                  hazardLevel: { type: Type.STRING },
                  safetyPrecautions: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: [
                  'stepNumber',
                  'reactionType',
                  'reagents',
                  'reactionConditions',
                  'description',
                  'safetyPrecautions',
                ],
              },
            },
          },
          required: ['compoundName', 'estimatedDifficulty', 'startingMaterials', 'syntheticSteps'],
        },
      },
    })
  );

  const text = response.text?.trim();
  if (!text) {
    const err: any = new Error('Empty synthesis route response from AI model.');
    err.statusCode = 502;
    throw err;
  }

  const parsed = JSON.parse(text);
  return {
    compoundName: String(parsed.compoundName || compoundName),
    iupacName: parsed.iupacName ? String(parsed.iupacName) : undefined,
    formula: parsed.formula ? String(parsed.formula) : req.formula,
    smiles: req.smiles,
    estimatedDifficulty: String(parsed.estimatedDifficulty || 'Moderate (3-5 steps)'),
    overallYield: parsed.overallYield ? String(parsed.overallYield) : undefined,
    startingMaterials: Array.isArray(parsed.startingMaterials) ? parsed.startingMaterials.map(String) : [],
    generalLabSafety: Array.isArray(parsed.generalLabSafety) ? parsed.generalLabSafety.map(String) : [],
    sourceType: 'ai-generated',
    syntheticSteps: Array.isArray(parsed.syntheticSteps)
      ? parsed.syntheticSteps.map((s: any, idx: number) => ({
          stepNumber: Number(s.stepNumber) || idx + 1,
          reactionType: String(s.reactionType || `Step ${idx + 1}`),
          intermediateName: s.intermediateName ? String(s.intermediateName) : undefined,
          reagents: String(s.reagents || ''),
          solvent: s.solvent ? String(s.solvent) : undefined,
          catalyst: s.catalyst ? String(s.catalyst) : undefined,
          temperature: s.temperature ? String(s.temperature) : undefined,
          duration: s.duration ? String(s.duration) : undefined,
          atmosphere: s.atmosphere ? String(s.atmosphere) : undefined,
          reactionConditions: s.reactionConditions ? String(s.reactionConditions) : undefined,
          yieldEstimate: s.yieldEstimate ? String(s.yieldEstimate) : undefined,
          description: String(s.description || ''),
          mechanismSummary: s.mechanismSummary ? String(s.mechanismSummary) : undefined,
          workupAndPurification: s.workupAndPurification ? String(s.workupAndPurification) : undefined,
          hazardLevel: (['Low', 'Moderate', 'High', 'Pyrophoric/Cryogenic'].includes(s.hazardLevel)
            ? s.hazardLevel
            : 'Moderate') as any,
          safetyPrecautions: Array.isArray(s.safetyPrecautions) ? s.safetyPrecautions.map(String) : [],
        }))
      : [],
  };
}
