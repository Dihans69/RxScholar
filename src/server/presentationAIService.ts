import { GoogleGenAI } from '@google/genai';
import {
  ANIMATION_PRESETS,
  CURATED_3D_MODELS_CATALOG,
  PPT_VISUAL_THEMES,
  SCIENTIFIC_DIAGRAM_TEMPLATES,
  TRANSITION_CATALOG,
} from '../data/presentationPresets';
import type {
  ChartSpec,
  DiagramSpec,
  PresentationDocument,
  PresentationInputMode,
  PresentationPurpose,
  PresentationQualityIssue,
  PresentationQualityReport,
  PresentationReference,
  PresentationSlide,
  PresentationVisualMode,
  SlideElement,
  SlideTransitionKind,
} from '../types/presentationTypes';
import { AIDetectorEngine } from './aiDetectorEngine';
import { AIDetectorRepository } from './aiDetectorRepository';
import { IntegrationConfigService } from './integrationConfigService';
import { KnowledgeRepository } from './knowledgeRepository';
import { PharmacyNotesRepository } from './pharmacyNotesRepository';
import {
  PresentationRepository,
  PresentationValidationError,
  type PresentationActor,
} from './presentationRepository';
import { WritingStudioService } from './writingStudioService';

function validatePublicHttpUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new PresentationValidationError('Invalid URL format.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new PresentationValidationError('Only HTTP/HTTPS URLs are supported.');
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new PresentationValidationError('Private, loopback, or metadata IP URLs are blocked.');
  }
  return parsed;
}

export function parseCsvToChartSpec(csvText: string, chartTitle = 'Uploaded Dataset Visualization'): ChartSpec {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new PresentationValidationError('CSV dataset must contain a header row and at least 1 data row.');
  }
  const headers = lines[0].split(',').map((h) => h.trim());
  if (headers.length < 2) {
    throw new PresentationValidationError('CSV dataset must contain at least 2 columns (label + numeric values).');
  }
  const labels: string[] = [];
  const seriesMap: number[][] = headers.slice(1).map(() => []);

  for (let i = 1; i < Math.min(lines.length, 30); i++) {
    const cols = lines[i].split(',').map((c) => c.trim());
    if (!cols[0]) continue;
    labels.push(cols[0]);
    for (let sIdx = 1; sIdx < headers.length; sIdx++) {
      const val = Number(cols[sIdx]);
      seriesMap[sIdx - 1].push(Number.isFinite(val) ? val : 0);
    }
  }

  return {
    chartType: 'bar',
    title: chartTitle,
    xAxisLabel: headers[0],
    yAxisLabel: headers[1] || 'Value',
    labels,
    series: headers.slice(1).map((name, idx) => ({
      name,
      values: seriesMap[idx],
    })),
    sourceLabel: 'User-Uploaded CSV Dataset',
    isIllustrativePlaceholder: false,
  };
}

function stripJsonFences(raw: string): string {
  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

function getTransitionConfig(kind: SlideTransitionKind) {
  const preset = TRANSITION_CATALOG.find((t) => t.id === kind) || TRANSITION_CATALOG[1];
  return {
    type: preset.id,
    durationMs: 450,
    pptxCompatible: preset.pptxSupported,
    pptxTag: preset.pptxTag,
  };
}

function getEntranceAnim(elementId: string, orderIndex: number, effect: 'fade-in' | 'fly-in-bottom' | 'zoom-in' = 'fade-in') {
  const preset = ANIMATION_PRESETS.find((a) => a.effect === effect) || ANIMATION_PRESETS[0];
  return {
    id: `anim_${elementId}_${orderIndex}`,
    elementId,
    phase: 'entrance' as const,
    effect: preset.effect,
    trigger: 'on-click' as const,
    delayMs: orderIndex * 140,
    durationMs: 480,
    orderIndex,
    pptxCompatible: preset.pptxCompatible,
    pptxPresetId: preset.pptxPresetId,
  };
}

interface RawAISlidePlan {
  slideNumber: number;
  layout: PresentationSlide['layout'];
  title: string;
  subtitle?: string;
  bullets?: string[];
  leftColumnTitle?: string;
  leftColumnBullets?: string[];
  rightColumnTitle?: string;
  rightColumnBullets?: string[];
  tableHeaders?: string[];
  tableRows?: string[][];
  metrics?: Array<{ label: string; value: string; note?: string }>;
  chartSpec?: Partial<ChartSpec>;
  diagramTemplateId?: DiagramSpec['templateId'];
  diagramTitle?: string;
  diagramNodes?: Array<{ label: string; sublabel?: string }>;
  model3DId?: string;
  speakerNotes?: string;
  narrationScript?: string;
  vivaQuestions?: string[];
  citationKeys?: string[];
  transition?: SlideTransitionKind;
}

function buildStructuredElementsForSlide(
  plan: RawAISlidePlan,
  visualMode: PresentationVisualMode,
  themeId: string,
  accentColor: string,
  csvChartSpec?: ChartSpec
): {
  elements: SlideElement[];
  animations: PresentationSlide['animations'];
} {
  const theme = PPT_VISUAL_THEMES.find((t) => t.id === themeId) || PPT_VISUAL_THEMES[0];
  const isTitle = plan.layout === 'title' || plan.slideNumber === 1;
  const elements: SlideElement[] = [];
  const animations: PresentationSlide['animations'] = [];
  const animate = visualMode === 'animated' || visualMode === 'animated-3d';

  const headingEl: SlideElement = {
    id: `el_${plan.slideNumber}_title`,
    type: 'heading',
    label: 'Slide Title',
    x: 6,
    y: isTitle ? 26 : 6,
    w: 88,
    h: isTitle ? 18 : 11,
    rotation: 0,
    zIndex: 2,
    opacity: 1,
    text: plan.title,
    textColor: isTitle ? '#FFFFFF' : theme.textPrimary,
    fontSize: isTitle ? 34 : 24,
    fontWeight: 'bold',
    align: 'left',
  };
  elements.push(headingEl);
  if (animate) animations.push(getEntranceAnim(headingEl.id, 1, 'fade-in'));

  if (isTitle) {
    const subEl: SlideElement = {
      id: `el_${plan.slideNumber}_sub`,
      type: 'text',
      label: 'Subtitle',
      x: 6,
      y: 47,
      w: 84,
      h: 14,
      rotation: 0,
      zIndex: 2,
      opacity: 0.92,
      text: plan.subtitle || 'Academic & Pharmaceutical Presentation',
      textColor: '#CBD5E1',
      fontSize: 16,
      fontWeight: 'normal',
      align: 'left',
    };
    elements.push(subEl);
    if (animate) animations.push(getEntranceAnim(subEl.id, 2, 'fly-in-bottom'));
    return { elements, animations };
  }

  if (plan.layout === 'comparison-table' && plan.tableHeaders && plan.tableRows) {
    const tblEl: SlideElement = {
      id: `el_${plan.slideNumber}_tbl`,
      type: 'table',
      label: 'Comparison Table',
      x: 6,
      y: 22,
      w: 88,
      h: 62,
      rotation: 0,
      zIndex: 2,
      opacity: 1,
      tableHeaders: plan.tableHeaders.slice(0, 5),
      tableRows: plan.tableRows.slice(0, 6),
    };
    elements.push(tblEl);
    if (animate) animations.push(getEntranceAnim(tblEl.id, 2, 'fly-in-bottom'));
    return { elements, animations };
  }

  if (plan.layout === 'two-column') {
    const leftEl: SlideElement = {
      id: `el_${plan.slideNumber}_colL`,
      type: 'bullets',
      label: plan.leftColumnTitle || 'Column A',
      x: 6,
      y: 22,
      w: 42,
      h: 64,
      rotation: 0,
      zIndex: 2,
      opacity: 1,
      fill: theme.surfaceBg,
      stroke: theme.borderHex,
      textColor: theme.textPrimary,
      fontSize: 14,
      bullets: [
        ...(plan.leftColumnTitle ? [plan.leftColumnTitle] : []),
        ...(plan.leftColumnBullets || plan.bullets?.slice(0, 3) || []),
      ].slice(0, 5),
    };
    const rightEl: SlideElement = {
      id: `el_${plan.slideNumber}_colR`,
      type: 'bullets',
      label: plan.rightColumnTitle || 'Column B',
      x: 52,
      y: 22,
      w: 42,
      h: 64,
      rotation: 0,
      zIndex: 2,
      opacity: 1,
      fill: theme.surfaceBg,
      stroke: theme.borderHex,
      textColor: theme.textPrimary,
      fontSize: 14,
      bullets: [
        ...(plan.rightColumnTitle ? [plan.rightColumnTitle] : []),
        ...(plan.rightColumnBullets || plan.bullets?.slice(3, 6) || []),
      ].slice(0, 5),
    };
    elements.push(leftEl, rightEl);
    if (animate) {
      animations.push(getEntranceAnim(leftEl.id, 2, 'fly-in-bottom'));
      animations.push(getEntranceAnim(rightEl.id, 3, 'fly-in-bottom'));
    }
    return { elements, animations };
  }

  if (plan.layout === 'key-metrics' && plan.metrics && plan.metrics.length > 0) {
    const slice = plan.metrics.slice(0, 3);
    slice.forEach((m, mIdx) => {
      const card: SlideElement = {
        id: `el_${plan.slideNumber}_m_${mIdx}`,
        type: 'metric-card',
        label: m.label,
        x: 6 + mIdx * 30,
        y: 24,
        w: 27,
        h: 34,
        rotation: 0,
        zIndex: 2,
        opacity: 1,
        fill: theme.surfaceBg,
        stroke: accentColor,
        textColor: theme.textPrimary,
        metricLabel: m.label,
        metricValue: m.value,
        metricNote: m.note || '',
      };
      elements.push(card);
      if (animate) animations.push(getEntranceAnim(card.id, mIdx + 2, 'zoom-in'));
    });
    if (plan.bullets?.length) {
      elements.push({
        id: `el_${plan.slideNumber}_notes_bul`,
        type: 'bullets',
        label: 'Key Insights',
        x: 6,
        y: 63,
        w: 88,
        h: 25,
        rotation: 0,
        zIndex: 2,
        opacity: 1,
        textColor: theme.textPrimary,
        fontSize: 14,
        bullets: plan.bullets.slice(0, 3),
      });
    }
    return { elements, animations };
  }

  if (plan.layout === 'chart' || csvChartSpec) {
    const spec: ChartSpec = csvChartSpec || {
      chartType: (plan.chartSpec?.chartType as ChartSpec['chartType']) || 'bar',
      title: plan.chartSpec?.title || `${plan.title} — Quantitative Overview`,
      xAxisLabel: plan.chartSpec?.xAxisLabel || 'Parameter / Cohort',
      yAxisLabel: plan.chartSpec?.yAxisLabel || 'Response / %',
      labels:
        plan.chartSpec?.labels && plan.chartSpec.labels.length > 0
          ? plan.chartSpec.labels
          : ['Baseline', 'Low Dose', 'Mid Dose', 'High Dose'],
      series:
        plan.chartSpec?.series && plan.chartSpec.series.length > 0
          ? plan.chartSpec.series
          : [{ name: 'Illustrative Trend', values: [22, 46, 68, 84] }],
      sourceLabel:
        plan.chartSpec?.sourceLabel || 'Illustrative Conceptual Placeholder — Replace with Experimental Data',
      isIllustrativePlaceholder:
        plan.chartSpec?.isIllustrativePlaceholder !== undefined
          ? Boolean(plan.chartSpec.isIllustrativePlaceholder)
          : true,
    };
    const chartEl: SlideElement = {
      id: `el_${plan.slideNumber}_chart`,
      type: 'chart',
      label: spec.title,
      x: 6,
      y: 22,
      w: 58,
      h: 64,
      rotation: 0,
      zIndex: 2,
      opacity: 1,
      chartSpec: spec,
    };
    const bulletEl: SlideElement = {
      id: `el_${plan.slideNumber}_chart_bul`,
      type: 'bullets',
      label: 'Interpretation',
      x: 66,
      y: 22,
      w: 28,
      h: 64,
      rotation: 0,
      zIndex: 2,
      opacity: 1,
      fill: theme.surfaceBg,
      stroke: theme.borderHex,
      textColor: theme.textPrimary,
      fontSize: 13,
      bullets: (plan.bullets || ['Verify numeric values against source dataset']).slice(0, 4),
    };
    elements.push(chartEl, bulletEl);
    if (animate) animations.push(getEntranceAnim(chartEl.id, 2, 'zoom-in'));
    return { elements, animations };
  }

  if (plan.layout === 'diagram') {
    const preset =
      SCIENTIFIC_DIAGRAM_TEMPLATES.find((d) => d.id === plan.diagramTemplateId) ||
      SCIENTIFIC_DIAGRAM_TEMPLATES[0];
    const diagSpec: DiagramSpec = {
      templateId: preset.id,
      title: plan.diagramTitle || preset.name,
      authenticity: 'conceptual-schematic',
      caption: 'Conceptual Mechanism Schematic (Editable in Slide Editor)',
      nodes: (plan.diagramNodes?.length
        ? plan.diagramNodes
        : preset.defaultNodes.map((lbl) => ({ label: lbl }))
      )
        .slice(0, 5)
        .map((n, i) => ({
          id: `node_${i}`,
          label: n.label,
          sublabel: n.sublabel,
          stepOrder: i + 1,
          color: accentColor,
        })),
      animatedFlow: animate,
    };
    const diagEl: SlideElement = {
      id: `el_${plan.slideNumber}_diag`,
      type: 'diagram',
      label: diagSpec.title,
      x: 6,
      y: 22,
      w: 88,
      h: 65,
      rotation: 0,
      zIndex: 2,
      opacity: 1,
      diagramSpec: diagSpec,
    };
    elements.push(diagEl);
    if (animate) animations.push(getEntranceAnim(diagEl.id, 2, 'fly-in-bottom'));
    return { elements, animations };
  }

  if (plan.layout === 'model-3d' || (plan.layout === 'split-visual' && (visualMode === '3d' || visualMode === 'animated-3d'))) {
    const mdl =
      CURATED_3D_MODELS_CATALOG.find((m) => m.id === plan.model3DId) || CURATED_3D_MODELS_CATALOG[0];
    const m3dEl: SlideElement = {
      id: `el_${plan.slideNumber}_3d`,
      type: 'model3d',
      label: mdl.name,
      x: 50,
      y: 22,
      w: 44,
      h: 65,
      rotation: 0,
      zIndex: 3,
      opacity: 1,
      model3dSpec: {
        modelId: mdl.id,
        modelName: mdl.name,
        format: mdl.format,
        sourceType: mdl.sourceType,
        authenticityLabel: mdl.authenticityLabel,
        proceduralType: mdl.proceduralType,
        fileUrl: mdl.fileUrl,
        autoRotate: visualMode === 'animated-3d' || visualMode === '3d',
        cameraMode: 'perspective',
        lightingPreset: 'studio-neutral',
        backgroundHex: '#0F172A',
        wireframe: false,
        explodeFactor: 0,
      },
    };
    const bulEl: SlideElement = {
      id: `el_${plan.slideNumber}_3dbul`,
      type: 'bullets',
      label: '3D Structural Notes',
      x: 6,
      y: 22,
      w: 41,
      h: 65,
      rotation: 0,
      zIndex: 2,
      opacity: 1,
      fill: theme.surfaceBg,
      stroke: theme.borderHex,
      textColor: theme.textPrimary,
      fontSize: 14,
      bullets: (plan.bullets || mdl.components.slice(0, 4).map((c) => `${c.name}: ${c.description}`)).slice(0, 5),
    };
    elements.push(bulEl, m3dEl);
    if (animate) animations.push(getEntranceAnim(m3dEl.id, 2, 'zoom-in'));
    return { elements, animations };
  }

  // Standard Bullets / Agenda / Summary / References layout
  const bulletsEl: SlideElement = {
    id: `el_${plan.slideNumber}_bul`,
    type: 'bullets',
    label: 'Slide Content',
    x: 6,
    y: 22,
    w: 88,
    h: 65,
    rotation: 0,
    zIndex: 2,
    opacity: 1,
    textColor: theme.textPrimary,
    fontSize: 15,
    bullets: (plan.bullets || ['Add key evidence-backed points here']).slice(0, 6),
  };
  elements.push(bulletsEl);
  if (animate) animations.push(getEntranceAnim(bulletsEl.id, 2, 'fly-in-bottom'));
  return { elements, animations };
}

export class PresentationAIService {
  private static getGeminiClientOrThrow(): GoogleGenAI {
    try {
      return IntegrationConfigService.getGeminiClient();
    } catch (err: any) {
      throw new PresentationValidationError(
        err?.message ||
          'Gemini AI key is not configured. Configure GEMINI_API_KEY or enable Google Gemini in Admin -> API & Integrations.'
      );
    }
  }

  static async extractSourceMaterial(
    payload: {
      mode: PresentationInputMode;
      text?: string;
      url?: string;
      fileName?: string;
      mimeType?: string;
      base64Content?: string;
      writingDocId?: string;
      noteId?: string;
      paperId?: string;
    },
    actor: PresentationActor
  ): Promise<{
    extractedText: string;
    wordCount: number;
    sourceSummary: string;
    references: PresentationReference[];
    csvChartSpec?: ChartSpec;
    warnings: string[];
  }> {
    const warnings: string[] = [];

    if (payload.text?.trim()) {
      const clean = payload.text.trim().slice(0, 40_000);
      return {
        extractedText: clean,
        wordCount: clean.split(/\s+/).length,
        sourceSummary: `Pasted text (${clean.split(/\s+/).length} words)`,
        references: [],
        warnings,
      };
    }

    if (payload.url?.trim()) {
      const settings = PresentationRepository.getSettings();
      if (!settings.allowUrlIngestion && !actor.isAdmin) {
        throw new PresentationValidationError('URL ingestion is currently disabled by administrator.');
      }
      const parsedUrl = validatePublicHttpUrl(payload.url);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);
      try {
        const res = await fetch(parsedUrl.toString(), {
          signal: controller.signal,
          headers: { 'User-Agent': 'RxScholar-PresentationStudio/1.0' },
        });
        if (!res.ok) {
          throw new PresentationValidationError(`Failed to fetch URL (HTTP ${res.status}).`);
        }
        const rawHtml = await res.text();
        const plain = rawHtml
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 35_000);
        if (plain.length < 40) {
          throw new PresentationValidationError('Fetched webpage did not contain extractable body text.');
        }
        return {
          extractedText: plain,
          wordCount: plain.split(/\s+/).length,
          sourceSummary: `Extracted webpage text from ${parsedUrl.hostname}`,
          references: [
            {
              id: `ref_url_${Date.now()}`,
              citationKey: parsedUrl.hostname,
              formattedText: `Web Source: ${parsedUrl.toString()}`,
              title: parsedUrl.hostname,
              verified: true,
            },
          ],
          warnings,
        };
      } finally {
        clearTimeout(timeout);
      }
    }

    if (payload.base64Content && payload.fileName) {
      const lower = payload.fileName.toLowerCase();
      if (lower.endsWith('.csv')) {
        const csvRaw = Buffer.from(
          payload.base64Content.replace(/^data:[^;]+;base64,/, ''),
          'base64'
        ).toString('utf-8');
        const chartSpec = parseCsvToChartSpec(csvRaw, payload.fileName.replace(/\.csv$/i, ''));
        return {
          extractedText: csvRaw.slice(0, 20_000),
          wordCount: csvRaw.split(/\s+/).length,
          sourceSummary: `CSV Dataset "${payload.fileName}" (${chartSpec.labels.length} rows × ${chartSpec.series.length} series)`,
          references: [],
          csvChartSpec: chartSpec,
          warnings,
        };
      }

      const detectorCfg = AIDetectorRepository.getConfiguration();
      const extracted = await AIDetectorEngine.extractDocumentFromUpload(
        {
          fileName: payload.fileName,
          mimeType: payload.mimeType,
          contentBase64: payload.base64Content,
        },
        detectorCfg
      );
      return {
        extractedText: extracted.fullText,
        wordCount: extracted.wordCount,
        sourceSummary: `Extracted ${extracted.wordCount} words from ${payload.fileName}`,
        references: [],
        warnings: extracted.warnings || [],
      };
    }

    if (payload.writingDocId) {
      const docs = WritingStudioService.listDocuments(actor.uid, actor.isAdmin, {
        includeDeleted: false,
      });
      const found = docs.find((d) => d.id === payload.writingDocId);
      if (!found) {
        throw new PresentationValidationError('Selected Writing Studio document not found or access denied.');
      }
      const combinedText = (found.sections || [])
        .map((s) => `${s.title}\n${(s.content || '').replace(/<[^>]+>/g, ' ')}`)
        .join('\n\n')
        .trim();
      return {
        extractedText: combinedText.slice(0, 40_000),
        wordCount: combinedText.split(/\s+/).length,
        sourceSummary: `Writing Studio document: "${found.title}" (${found.sections?.length || 0} sections)`,
        references: (found.references || []).map((r) => {
          const authorText = Array.isArray(r.authors) ? r.authors.join(', ') : String(r.authors || '');
          const yearStr = r.year !== undefined ? String(r.year) : '';
          return {
            id: r.id,
            citationKey: r.citationKey || r.id,
            formattedText: `${authorText}${yearStr ? ` (${yearStr})` : ''}. ${r.title}.${r.journal ? ` ${r.journal}.` : ''}`,
            title: r.title,
            authors: authorText,
            year: yearStr,
            journal: r.journal,
            doi: r.doi,
            pmid: r.pmid,
            verified: true,
          };
        }),
        warnings,
      };
    }

    if (payload.noteId) {
      const notes = PharmacyNotesRepository.listNotesForUser({
        uid: actor.uid,
        email: actor.email,
        isAdmin: Boolean(actor.isAdmin),
      });
      const found = notes.find((n) => n.id === payload.noteId);
      if (!found) {
        throw new PresentationValidationError('Selected Pharmacy Note not found.');
      }
      const combined = [found.title, ...(found.sections || []).map((s) => `${s.title}\n${s.content}`)]
        .filter(Boolean)
        .join('\n\n');
      return {
        extractedText: combined.slice(0, 40_000),
        wordCount: combined.split(/\s+/).length,
        sourceSummary: `Pharmacy Study Note: "${found.title}"`,
        references: [],
        warnings,
      };
    }

    if (payload.paperId) {
      const paperResult = KnowledgeRepository.getPapers({ pageSize: 500 });
      const paper = (paperResult.items || []).find((p) => p.paperId === payload.paperId);
      if (!paper) {
        throw new PresentationValidationError('Research paper not found in repository.');
      }
      const text = `Title: ${paper.title}\nAuthors: ${paper.authors?.join(', ')}\nJournal: ${paper.journal} (${paper.publicationYear})\nPMID: ${paper.pmid || 'N/A'}\nDOI: ${paper.doi || 'N/A'}\nAbstract:\n${paper.abstract || ''}`;
      return {
        extractedText: text,
        wordCount: text.split(/\s+/).length,
        sourceSummary: `Research Paper: "${paper.title}"`,
        references: [
          {
            id: paper.paperId,
            citationKey: paper.pmid ? `PMID:${paper.pmid}` : paper.paperId,
            formattedText: `${paper.authors?.slice(0, 3).join(', ')} (${paper.publicationYear}). ${paper.title}. ${paper.journal}.`,
            title: paper.title,
            authors: paper.authors?.join(', '),
            year: String(paper.publicationYear || ''),
            journal: paper.journal,
            doi: paper.doi,
            pmid: paper.pmid,
            verified: true,
          },
        ],
        warnings,
      };
    }

    throw new PresentationValidationError('No source content, URL, file, or document ID was provided.');
  }

  static async generatePresentationDeck(
    payload: {
      title?: string;
      topic: string;
      sourceText?: string;
      purpose: PresentationPurpose;
      inputMode: PresentationInputMode;
      visualMode: PresentationVisualMode;
      academicLevel: string;
      targetAudience: string;
      tone: string;
      language: string;
      slideCount: number;
      durationMinutes: number;
      themeId: string;
      accentColor: string;
      fontChoice: 'sans' | 'serif' | 'mono';
      presenterName?: string;
      institutionName?: string;
      references?: PresentationReference[];
      csvChartSpec?: ChartSpec;
    },
    actor: PresentationActor
  ): Promise<{ presentation: PresentationDocument; jobId: string }> {
    const topic = String(payload.topic || payload.title || '').trim();
    if (!topic) {
      throw new PresentationValidationError('A presentation topic or title is required.');
    }

    const slideCount = Math.max(3, Math.min(30, Number(payload.slideCount || 8)));
    PresentationRepository.checkRateLimitAndQuota(actor, slideCount);

    const settings = PresentationRepository.getSettings();
    const modelName = settings.defaultModel || 'gemini-4-hydrogen';

    const job = PresentationRepository.createJob({
      userId: actor.uid,
      inputMode: payload.inputMode || 'topic',
      purpose: payload.purpose || 'academic-lecture',
      status: 'running',
      progressPct: 15,
      requestedModel: modelName,
      slideCount,
    });

    const startMs = Date.now();
    try {
      const ai = this.getGeminiClientOrThrow();

      const available3DIds = CURATED_3D_MODELS_CATALOG.slice(0, 12)
        .map((m) => `${m.id} (${m.name})`)
        .join(', ');
      const availableDiagrams = SCIENTIFIC_DIAGRAM_TEMPLATES.map((d) => d.id).join(', ');

      const prompt = `Create a structured ${slideCount}-slide academic/pharmaceutical presentation plan in valid JSON.
Topic: ${topic}
Purpose: ${payload.purpose}
Visual Mode: ${payload.visualMode}
Academic Level: ${payload.academicLevel}
Target Audience: ${payload.targetAudience}
Tone: ${payload.tone}
Language: ${payload.language}
Presentation Duration: ${payload.durationMinutes} minutes
${payload.sourceText ? `\nGround strictly in this source material (do NOT invent PMIDs/DOIs/statistics):\n${payload.sourceText.slice(0, 24_000)}\n` : ''}
${payload.csvChartSpec ? `\nA real user CSV chart is attached ("${payload.csvChartSpec.title}"). Include a "chart" layout slide analyzing this dataset.\n` : ''}
Available 3D models if Visual Mode includes 3D: ${available3DIds}
Available Diagram templates: ${availableDiagrams}

Return ONLY valid JSON matching:
{
  "title": "Deck Title",
  "subtitle": "Concise Academic Subtitle",
  "slides": [
    {
      "slideNumber": 1,
      "layout": "title|agenda|bullets|two-column|comparison-table|key-metrics|chart|diagram|model-3d|references|summary",
      "title": "Short Slide Title",
      "subtitle": "Optional subtitle",
      "bullets": ["Concise scannable point <=14 words"],
      "leftColumnTitle": "...",
      "leftColumnBullets": ["..."],
      "rightColumnTitle": "...",
      "rightColumnBullets": ["..."],
      "tableHeaders": ["Col 1", "Col 2", "Col 3"],
      "tableRows": [["...","...","..."]],
      "metrics": [{"label":"...","value":"...","note":"..."}],
      "chartSpec": {"chartType":"bar","title":"...","xAxisLabel":"...","yAxisLabel":"...","labels":["A","B"],"series":[{"name":"Series","values":[10,20]}],"sourceLabel":"...","isIllustrativePlaceholder":true},
      "diagramTemplateId": "liposome-bilayer",
      "diagramTitle": "...",
      "diagramNodes": [{"label":"Step 1","sublabel":"detail"}],
      "model3DId": "model-3d-lnp",
      "speakerNotes": "Detailed oral talking points for presenter.",
      "vivaQuestions": ["Likely viva/defense question + concise answer clue"],
      "citationKeys": [],
      "transition": "fade"
    }
  ]
}`;

      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          systemInstruction: settings.systemPromptTemplate,
          responseMimeType: 'application/json',
        },
      });

      const rawText = response.text || '{}';
      const parsed = JSON.parse(stripJsonFences(rawText)) as {
        title?: string;
        subtitle?: string;
        slides?: RawAISlidePlan[];
      };

      const rawSlides = Array.isArray(parsed.slides) ? parsed.slides : [];
      if (rawSlides.length === 0) {
        throw new Error('Gemini returned an empty slide list.');
      }

      const slides: PresentationSlide[] = rawSlides.slice(0, slideCount).map((plan, idx) => {
        const useCsv = Boolean(payload.csvChartSpec && (plan.layout === 'chart' || idx === Math.min(3, rawSlides.length - 1)));
        const slideNum = idx + 1;
        const normalizedPlan: RawAISlidePlan = {
          ...plan,
          slideNumber: slideNum,
          layout: idx === 0 ? 'title' : plan.layout || 'bullets',
        };
        const { elements, animations } = buildStructuredElementsForSlide(
          normalizedPlan,
          payload.visualMode,
          payload.themeId,
          payload.accentColor,
          useCsv ? payload.csvChartSpec : undefined
        );
        return {
          id: `slide_${slideNum}_${Date.now()}`,
          slideNumber: slideNum,
          layout: normalizedPlan.layout,
          title: normalizedPlan.title || `Slide ${slideNum}`,
          subtitle: normalizedPlan.subtitle,
          transition: getTransitionConfig(normalizedPlan.transition || 'fade'),
          elements,
          animations,
          speakerNotes: normalizedPlan.speakerNotes || '',
          narrationScript: normalizedPlan.narrationScript || normalizedPlan.speakerNotes || '',
          vivaQuestions: Array.isArray(normalizedPlan.vivaQuestions) ? normalizedPlan.vivaQuestions : [],
          citationKeys: Array.isArray(normalizedPlan.citationKeys) ? normalizedPlan.citationKeys : [],
          scientificClaimFlag:
            normalizedPlan.layout === 'diagram'
              ? 'conceptual-diagram'
              : payload.sourceText
              ? 'verified-source'
              : 'user-edited',
        };
      });

      const savedDeck = PresentationRepository.createOrSavePresentation(
        {
          title: payload.title?.trim() || parsed.title || topic,
          subtitle: parsed.subtitle || `${payload.academicLevel} · ${payload.targetAudience}`,
          topic,
          purpose: payload.purpose,
          inputMode: payload.inputMode,
          visualMode: payload.visualMode,
          academicLevel: payload.academicLevel,
          targetAudience: payload.targetAudience,
          tone: payload.tone,
          language: payload.language,
          durationMinutes: payload.durationMinutes,
          aspectRatio: '16:9',
          themeId: payload.themeId,
          accentColor: payload.accentColor,
          fontChoice: payload.fontChoice,
          presenterName: payload.presenterName,
          institutionName: payload.institutionName,
          references: payload.references || [],
          sourceSummary: payload.sourceText
            ? `Grounded in user source (${payload.sourceText.split(/\s+/).length} words)`
            : `Topic synthesis: ${topic}`,
          slides,
          status: 'ready',
          modelUsed: modelName,
        },
        actor,
        'AI Generated Initial Deck'
      );

      const inputTokens = response.usageMetadata?.promptTokenCount || 0;
      const outputTokens = response.usageMetadata?.candidatesTokenCount || 0;
      PresentationRepository.recordUsage({
        userId: actor.uid,
        userEmail: actor.email,
        action: 'generate',
        presentationId: savedDeck.id,
        requestedModel: modelName,
        executedModel: modelName,
        inputTokens,
        outputTokens,
        totalTokens: inputTokens + outputTokens,
        latencyMs: Date.now() - startMs,
        success: true,
      });

      PresentationRepository.updateJob(job.id, {
        status: 'completed',
        progressPct: 100,
        presentationId: savedDeck.id,
        executedModel: modelName,
        completedAt: new Date().toISOString(),
      });

      return { presentation: savedDeck, jobId: job.id };
    } catch (err: any) {
      PresentationRepository.updateJob(job.id, {
        status: 'failed',
        errorMessage: err?.message || 'Generation failed',
        completedAt: new Date().toISOString(),
      });
      PresentationRepository.recordUsage({
        userId: actor.uid,
        userEmail: actor.email,
        action: 'generate',
        requestedModel: modelName,
        executedModel: modelName,
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        latencyMs: Date.now() - startMs,
        success: false,
        errorMessage: err?.message,
      });
      throw err;
    }
  }

  static async runAISlideAction(
    payload: {
      deckTopic: string;
      slide: PresentationSlide;
      action:
        | 'rewrite-clearer'
        | 'simplify-audience'
        | 'expand-academic'
        | 'convert-comparison-table'
        | 'generate-speaker-notes'
        | 'generate-viva-questions'
        | 'custom-instruction';
      instruction?: string;
    },
    actor: PresentationActor
  ): Promise<{ proposedSlide: PresentationSlide; summary: string }> {
    PresentationRepository.checkRateLimitAndQuota(actor, 1);
    const settings = PresentationRepository.getSettings();
    const modelName = settings.defaultModel || 'gemini-4-hydrogen';
    const ai = this.getGeminiClientOrThrow();
    const startMs = Date.now();

    const prompt = `Refine this presentation slide according to action "${payload.action}".
Deck Topic: ${payload.deckTopic}
Custom Instruction: ${payload.instruction || 'None'}
Current Slide JSON:
${JSON.stringify({
  title: payload.slide.title,
  layout: payload.slide.layout,
  elements: payload.slide.elements,
  speakerNotes: payload.slide.speakerNotes,
  vivaQuestions: payload.slide.vivaQuestions,
})}

Return ONLY JSON:
{
  "title": "Updated slide title",
  "bullets": ["Updated concise bullets if applicable"],
  "tableHeaders": ["Col1", "Col2"],
  "tableRows": [["...", "..."]],
  "speakerNotes": "Updated presenter speaker notes",
  "vivaQuestions": ["Q1 + Answer clue", "Q2 + Answer clue"],
  "summary": "Brief 1-sentence description of what changed"
}`;

    const res = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
      config: {
        systemInstruction: settings.slideRefinePromptTemplate,
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(stripJsonFences(res.text || '{}')) as {
      title?: string;
      bullets?: string[];
      tableHeaders?: string[];
      tableRows?: string[][];
      speakerNotes?: string;
      vivaQuestions?: string[];
      summary?: string;
    };

    const nextSlide: PresentationSlide = JSON.parse(JSON.stringify(payload.slide));
    if (parsed.title) {
      nextSlide.title = parsed.title;
      const hd = nextSlide.elements.find((e) => e.type === 'heading');
      if (hd) hd.text = parsed.title;
    }

    if (payload.action === 'convert-comparison-table' && parsed.tableHeaders?.length && parsed.tableRows?.length) {
      nextSlide.layout = 'comparison-table';
      nextSlide.elements = [
        ...nextSlide.elements.filter((e) => e.type === 'heading'),
        {
          id: `el_${nextSlide.slideNumber}_tbl_${Date.now()}`,
          type: 'table',
          label: 'Comparison Table',
          x: 6,
          y: 22,
          w: 88,
          h: 64,
          rotation: 0,
          zIndex: 2,
          opacity: 1,
          tableHeaders: parsed.tableHeaders,
          tableRows: parsed.tableRows,
        },
      ];
    } else if (parsed.bullets?.length) {
      const bul = nextSlide.elements.find((e) => e.type === 'bullets');
      if (bul) {
        bul.bullets = parsed.bullets.slice(0, 6);
      }
    }

    if (parsed.speakerNotes) nextSlide.speakerNotes = parsed.speakerNotes;
    if (parsed.vivaQuestions?.length) nextSlide.vivaQuestions = parsed.vivaQuestions;

    const inTok = res.usageMetadata?.promptTokenCount || 0;
    const outTok = res.usageMetadata?.candidatesTokenCount || 0;
    PresentationRepository.recordUsage({
      userId: actor.uid,
      userEmail: actor.email,
      action: 'ai-slide',
      requestedModel: modelName,
      executedModel: modelName,
      inputTokens: inTok,
      outputTokens: outTok,
      totalTokens: inTok + outTok,
      latencyMs: Date.now() - startMs,
      success: true,
    });

    return {
      proposedSlide: nextSlide,
      summary: parsed.summary || `Applied "${payload.action}" refinement.`,
    };
  }

  static async explain3DComponent(
    payload: {
      modelName: string;
      componentName: string;
      componentDescription?: string;
      deckTopic?: string;
    },
    actor: PresentationActor
  ): Promise<{ explanation: string }> {
    PresentationRepository.checkRateLimitAndQuota(actor, 1);
    const settings = PresentationRepository.getSettings();
    const modelName = settings.defaultModel || 'gemini-4-hydrogen';
    const ai = this.getGeminiClientOrThrow();
    const res = await ai.models.generateContent({
      model: modelName,
      contents: `In the 3D scientific model "${payload.modelName}" (context: ${payload.deckTopic || 'Pharmaceutical Sciences'}), explain the component "${payload.componentName}" concisely for a presenter (${payload.componentDescription || ''}). Keep under 120 words, structured as Function + Key Oral Talking Point.`,
    });
    return {
      explanation: res.text?.trim() || `${payload.componentName}: ${payload.componentDescription || 'Key structural component.'}`,
    };
  }

  static evaluatePresentationQuality(deck: PresentationDocument): PresentationQualityReport {
    const issues: PresentationQualityIssue[] = [];
    const slides = deck.slides || [];
    let totalWords = 0;

    slides.forEach((s, idx) => {
      const slideNum = idx + 1;
      const slideWords = (s.elements || [])
        .flatMap((e) => [e.text || '', ...(e.bullets || [])])
        .join(' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
      totalWords += slideWords;

      if (slideWords > 95) {
        issues.push({
          id: `q_dense_${slideNum}`,
          slideId: s.id,
          slideNumber: slideNum,
          severity: 'warning',
          category: 'density',
          message: `Slide ${slideNum} ("${s.title}") has ${slideWords} words — dense for live audience projection.`,
          suggestion: 'Use AI Slide Designer -> "Shorten & Clarify" or split into 2 slides.',
        });
      }

      const bulletLists = (s.elements || []).filter((e) => e.type === 'bullets');
      bulletLists.forEach((bl) => {
        if ((bl.bullets?.length || 0) > 6) {
          issues.push({
            id: `q_bul_${slideNum}_${bl.id}`,
            slideId: s.id,
            slideNumber: slideNum,
            severity: 'warning',
            category: 'readability',
            message: `Slide ${slideNum} has ${bl.bullets?.length} bullets in one block (recommended <= 5).`,
            suggestion: 'Condense into concise key takeaways and move detail into Speaker Notes.',
          });
        }
      });

      const has3D = (s.elements || []).some((e) => e.type === 'model3d');
      if (has3D) {
        issues.push({
          id: `q_3d_${slideNum}`,
          slideId: s.id,
          slideNumber: slideNum,
          severity: 'info',
          category: 'export-compatibility',
          message: `Slide ${slideNum} embeds a live Three.js 3D scene.`,
          suggestion:
            'PPTX exports include high-resolution 3D snapshots + metadata notes; present inside RxScholar Presenter Mode for interactive orbit/explode.',
        });
      }

      if (s.transition && !s.transition.pptxCompatible) {
        issues.push({
          id: `q_tr_${slideNum}`,
          slideId: s.id,
          slideNumber: slideNum,
          severity: 'info',
          category: 'export-compatibility',
          message: `Slide ${slideNum} uses RxScholar-only transition "${s.transition.type}".`,
          suggestion: 'Will automatically map to a compatible OOXML transition upon .pptx export.',
        });
      }
    });

    const avgWords = slides.length > 0 ? Math.round(totalWords / slides.length) : 0;
    if ((deck.references?.length || 0) === 0 && slides.length > 3) {
      issues.push({
        id: 'q_refs',
        severity: 'info',
        category: 'citations',
        message: 'No verified source references attached to deck.',
        suggestion: 'Attach source papers from Research Library or Writing Studio if presenting empirical claims.',
      });
    }

    const warningPenalty = issues.filter((i) => i.severity === 'warning').length * 8;
    const criticalPenalty = issues.filter((i) => i.severity === 'critical').length * 16;
    const overallScore = Math.max(45, Math.min(100, 100 - warningPenalty - criticalPenalty));

    return {
      checkedAt: new Date().toISOString(),
      overallScore,
      slideCount: slides.length,
      averageWordsPerSlide: avgWords,
      issues,
      summary:
        issues.filter((i) => i.severity !== 'info').length === 0
          ? 'Presentation passes density, readability, and export readiness checks.'
          : `Detected ${issues.filter((i) => i.severity === 'warning').length} readability suggestions across ${slides.length} slides.`,
    };
  }
}
