import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart2,
  Box,
  Check,
  Copy,
  Download,
  FileDown,
  FlaskConical,
  Grid,
  History,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageSquare,
  Palette,
  Play,
  Plus,
  Redo2,
  Save,
  Share2,
  ShieldCheck,
  Sparkles,
  Table,
  Trash2,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  PPT_VISUAL_THEMES,
  SCIENTIFIC_DIAGRAM_TEMPLATES,
} from '../../data/presentationPresets';
import { PresentationClientService } from '../../services/presentationService';
import type {
  ChartSpec,
  DiagramSpec,
  Presentation3DModelItem,
  PresentationDocument,
  PresentationQualityReport,
  PresentationSlide,
  PresentationVersionSnapshot,
  SlideElement,
} from '../../types/presentationTypes';
import { AnimationStudioPanel } from './AnimationStudioPanel';
import { ScientificChartRenderer, ScientificDiagramRenderer } from './DiagramAndChartRenderer';
import { Model3DStudioPanel } from './Model3DStudioPanel';
import { Model3DViewportCanvas } from './Model3DViewportCanvas';
import { PresenterModeOverlay } from './PresenterModeOverlay';
import { ExportCenterModal, QualityCheckModal, VersionsAndShareModal } from './QualityAndExportModals';

interface SlideEditorWorkspaceProps {
  initialDeck: PresentationDocument;
  modelsCatalog: Presentation3DModelItem[];
  allowCustom3DUpload: boolean;
  allowVideoRecording: boolean;
  onModelUploaded: (model: Presentation3DModelItem) => void;
  onDeckSaved: (deck: PresentationDocument) => void;
  onExitEditor: () => void;
}

type InspectorTab = 'design' | 'animate' | '3d' | 'ai';

export const SlideEditorWorkspace: React.FC<SlideEditorWorkspaceProps> = ({
  initialDeck,
  modelsCatalog,
  allowCustom3DUpload,
  allowVideoRecording,
  onModelUploaded,
  onDeckSaved,
  onExitEditor,
}) => {
  const [deck, setDeck] = useState<PresentationDocument>(initialDeck);
  const [undoStack, setUndoStack] = useState<PresentationDocument[]>([]);
  const [redoStack, setRedoStack] = useState<PresentationDocument[]>([]);

  const [slideIdx, setSlideIdx] = useState(0);
  const [selectedElId, setSelectedElId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('design');
  const [snapGrid, setSnapGrid] = useState(true);
  const [zoomPct, setZoomPct] = useState(100);
  const [previewAnimTick, setPreviewAnimTick] = useState(0);

  // 3D viewport triggers
  const [capture3DSignal, setCapture3DSignal] = useState(0);
  const [reset3DCamSignal, setReset3DCamSignal] = useState(0);
  const [playing3DKeyframes, setPlaying3DKeyframes] = useState(false);

  // Modals & presenter state
  const [isPresenting, setIsPresenting] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [qualityReport, setQualityReport] = useState<PresentationQualityReport | null>(null);
  const [versionsModal, setVersionsModal] = useState<'versions' | 'share' | null>(null);
  const [versionsList, setVersionsList] = useState<PresentationVersionSnapshot[]>([]);

  // Saving & AI Designer state
  const [saving, setSaving] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiCustomPrompt, setAiCustomPrompt] = useState('');
  const [proposedSlide, setProposedSlide] = useState<{
    slide: PresentationSlide;
    summary: string;
  } | null>(null);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    elId: string;
    mode: 'move' | 'resize';
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const slides = deck.slides || [];
  const activeSlide = slides[slideIdx] || slides[0];
  const theme = PPT_VISUAL_THEMES.find((t) => t.id === deck.themeId) || PPT_VISUAL_THEMES[0];
  const selectedEl = activeSlide?.elements?.find((e) => e.id === selectedElId) || null;

  const commitDeckChange = (nextDeck: PresentationDocument) => {
    setUndoStack((prev) => [...prev.slice(-24), deck]);
    setRedoStack([]);
    setDeck({ ...nextDeck, updatedAt: new Date().toISOString() });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setRedoStack((r) => [deck, ...r]);
    setUndoStack((u) => u.slice(0, -1));
    setDeck(previous);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[0];
    setUndoStack((u) => [...u, deck]);
    setRedoStack((r) => r.slice(1));
    setDeck(next);
  };

  const updateActiveSlide = (nextSlide: PresentationSlide) => {
    const nextSlides = slides.map((s, i) => (i === slideIdx ? nextSlide : s));
    commitDeckChange({ ...deck, slides: nextSlides });
  };

  const updateSelectedElement = (patch: Partial<SlideElement>) => {
    if (!activeSlide || !selectedElId) return;
    const nextEls = activeSlide.elements.map((e) =>
      e.id === selectedElId ? { ...e, ...patch } : e
    );
    updateActiveSlide({ ...activeSlide, elements: nextEls });
  };

  // Drag-move & Corner-resize on slide canvas
  const beginElementDrag = (
    e: React.MouseEvent,
    el: SlideElement,
    mode: 'move' | 'resize'
  ) => {
    if (el.locked) return;
    e.stopPropagation();
    setSelectedElId(el.id);
    dragStateRef.current = {
      elId: el.id,
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.w,
      origH: el.h,
    };

    const onMove = (ev: MouseEvent) => {
      const ds = dragStateRef.current;
      const box = canvasRef.current?.getBoundingClientRect();
      if (!ds || !box || !activeSlide) return;

      const dxPct = ((ev.clientX - ds.startClientX) / box.width) * 100;
      const dyPct = ((ev.clientY - ds.startClientY) / box.height) * 100;
      const snap = (v: number) => (snapGrid ? Math.round(v / 2.5) * 2.5 : Math.round(v * 10) / 10);

      const nextEls = activeSlide.elements.map((item) => {
        if (item.id !== ds.elId) return item;
        if (ds.mode === 'move') {
          return {
            ...item,
            x: Math.max(0, Math.min(95 - item.w, snap(ds.origX + dxPct))),
            y: Math.max(0, Math.min(96 - item.h, snap(ds.origY + dyPct))),
          };
        }
        return {
          ...item,
          w: Math.max(10, Math.min(98 - item.x, snap(ds.origW + dxPct))),
          h: Math.max(8, Math.min(96 - item.y, snap(ds.origH + dyPct))),
        };
      });

      setDeck((prev) => ({
        ...prev,
        slides: prev.slides.map((s, i) => (i === slideIdx ? { ...s, elements: nextEls } : s)),
      }));
    };

    const onUp = () => {
      dragStateRef.current = null;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Slide collection operations
  const handleAddSlide = () => {
    const newSlide: PresentationSlide = {
      id: `sld_${Date.now()}`,
      slideNumber: slides.length + 1,
      layout: 'bullets',
      title: 'New Academic Slide',
      backgroundHex: theme.slideBg,
      accentHex: deck.accentColor,
      transition: { type: 'fade', durationMs: 450, pptxCompatible: true, pptxTag: 'fade' },
      elements: [
        {
          id: `hd_${Date.now()}`,
          type: 'heading',
          label: 'Heading',
          x: 5,
          y: 6,
          w: 90,
          h: 12,
          rotation: 0,
          zIndex: 2,
          opacity: 1,
          text: 'New Academic Slide',
          textColor: theme.textPrimary,
          fontSize: 24,
          fontWeight: 'bold',
        },
        {
          id: `bul_${Date.now()}`,
          type: 'bullets',
          label: 'Key Points',
          x: 5,
          y: 22,
          w: 90,
          h: 62,
          rotation: 0,
          zIndex: 2,
          opacity: 1,
          bullets: ['Add key mechanistic insight here', 'Include verified supporting evidence'],
          textColor: theme.textPrimary,
          fontSize: 15,
        },
      ],
      animations: [],
      speakerNotes: '',
      citationKeys: [],
      scientificClaimFlag: 'user-edited',
    };
    const nextSlides = [...slides, newSlide].map((s, i) => ({ ...s, slideNumber: i + 1 }));
    commitDeckChange({ ...deck, slides: nextSlides });
    setSlideIdx(nextSlides.length - 1);
  };

  const handleDuplicateSlide = (idx: number) => {
    const src = slides[idx];
    if (!src) return;
    const clone: PresentationSlide = {
      ...JSON.parse(JSON.stringify(src)),
      id: `sld_${Date.now()}`,
      title: `${src.title} (Copy)`,
    };
    const nextSlides = [...slides.slice(0, idx + 1), clone, ...slides.slice(idx + 1)].map((s, i) => ({
      ...s,
      slideNumber: i + 1,
    }));
    commitDeckChange({ ...deck, slides: nextSlides });
    setSlideIdx(idx + 1);
  };

  const handleDeleteSlide = (idx: number) => {
    if (slides.length <= 1) return;
    const nextSlides = slides
      .filter((_, i) => i !== idx)
      .map((s, i) => ({ ...s, slideNumber: i + 1 }));
    commitDeckChange({ ...deck, slides: nextSlides });
    setSlideIdx(Math.max(0, Math.min(idx, nextSlides.length - 1)));
  };

  const handleMoveSlide = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= slides.length) return;
    const copy = [...slides];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed);
    const reindexed = copy.map((s, i) => ({ ...s, slideNumber: i + 1 }));
    commitDeckChange({ ...deck, slides: reindexed });
    setSlideIdx(target);
  };

  // Add Canvas Elements
  const handleAddElement = (kind: SlideElement['type']) => {
    if (!activeSlide) return;
    const id = `el_${Date.now()}`;
    let el: SlideElement = {
      id,
      type: kind,
      label: kind.toUpperCase(),
      x: 12,
      y: 26,
      w: 50,
      h: 30,
      rotation: 0,
      zIndex: (activeSlide.elements?.length || 1) + 2,
      opacity: 1,
    };

    if (kind === 'text') {
      el = { ...el, text: 'Editable text annotation', textColor: theme.textPrimary, fontSize: 16 };
    } else if (kind === 'bullets') {
      el = {
        ...el,
        w: 60,
        h: 40,
        bullets: ['Concise scientific point 1', 'Supporting parameter 2'],
        textColor: theme.textPrimary,
        fontSize: 15,
      };
    } else if (kind === 'callout') {
      el = {
        ...el,
        w: 70,
        h: 14,
        y: 74,
        text: 'Clinical Pearl / Key Methodological Takeaway',
        fill: theme.surfaceBg,
        stroke: deck.accentColor,
        textColor: theme.textPrimary,
      };
    } else if (kind === 'table') {
      el = {
        ...el,
        w: 75,
        h: 45,
        tableHeaders: ['Parameter', 'Control / Reference', 'Experimental'],
        tableRows: [
          ['Cmax (µg/mL)', 'Baseline', 'Edit value'],
          ['t1/2 (hours)', 'Baseline', 'Edit value'],
        ],
      };
    } else if (kind === 'chart') {
      const chartSpec: ChartSpec = {
        chartType: 'bar',
        title: 'Illustrative Comparative Chart (Edit / Upload CSV)',
        xAxisLabel: 'Group',
        yAxisLabel: 'Response (%)',
        labels: ['Formulation A', 'Formulation B', 'Control'],
        series: [{ name: 'Dissolution @ 60m (%)', color: deck.accentColor, values: [65, 88, 42] }],
        sourceLabel: 'Illustrative Template — replace with verified CSV measurements',
        isIllustrativePlaceholder: true,
      };
      el = { ...el, w: 54, h: 58, chartSpec };
    } else if (kind === 'diagram') {
      const tpl = SCIENTIFIC_DIAGRAM_TEMPLATES[0];
      const diagramSpec: DiagramSpec = {
        templateId: tpl.id,
        title: tpl.name,
        authenticity: 'conceptual-schematic',
        caption: tpl.description,
        nodes: tpl.defaultNodes.map((n, i) => ({ ...n, stepOrder: i + 1 })),
        animatedFlow: true,
      };
      el = { ...el, w: 54, h: 60, diagramSpec };
    } else if (kind === 'model3d') {
      const firstModel = modelsCatalog[0];
      if (!firstModel) return;
      el = {
        ...el,
        w: 52,
        h: 62,
        label: firstModel.name,
        model3dSpec: {
          modelId: firstModel.id,
          modelName: firstModel.name,
          format: firstModel.format,
          sourceType: firstModel.sourceType,
          authenticityLabel: firstModel.authenticityLabel,
          proceduralType: firstModel.proceduralType,
          fileUrl: firstModel.fileUrl,
          autoRotate: true,
          cameraMode: 'perspective',
          lightingPreset: 'studio-neutral',
          backgroundHex: '#0F172A',
          wireframe: false,
          explodeFactor: 0,
        },
      };
      setInspectorTab('3d');
    }

    updateActiveSlide({
      ...activeSlide,
      elements: [...activeSlide.elements, el],
    });
    setSelectedElId(el.id);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeSlide) return;
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(file);
    });
    const el: SlideElement = {
      id: `img_${Date.now()}`,
      type: 'image',
      label: file.name,
      x: 45,
      y: 22,
      w: 48,
      h: 58,
      rotation: 0,
      zIndex: (activeSlide.elements?.length || 1) + 2,
      opacity: 1,
      imageUrl: dataUrl,
    };
    updateActiveSlide({ ...activeSlide, elements: [...activeSlide.elements, el] });
    setSelectedElId(el.id);
  };

  const handleChartCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedEl || selectedEl.type !== 'chart') return;
    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return;
    const headers = lines[0].split(',').map((s) => s.trim());
    const labels: string[] = [];
    const seriesValues: number[][] = headers.slice(1).map(() => []);
    for (let i = 1; i < Math.min(lines.length, 25); i++) {
      const cols = lines[i].split(',').map((s) => s.trim());
      if (!cols[0]) continue;
      labels.push(cols[0]);
      headers.slice(1).forEach((_, sIdx) => {
        const val = Number(cols[sIdx + 1]);
        seriesValues[sIdx].push(Number.isFinite(val) ? val : 0);
      });
    }
    updateSelectedElement({
      chartSpec: {
        ...(selectedEl.chartSpec || {
          chartType: 'bar',
          title: file.name,
          xAxisLabel: headers[0] || 'Category',
          yAxisLabel: headers[1] || 'Value',
        }),
        title: file.name.replace(/\.csv$/i, ''),
        labels,
        series: headers.slice(1).map((name, idx) => ({
          name,
          color: ['#0D9488', '#2563EB', '#D97706'][idx % 3],
          values: seriesValues[idx],
        })),
        sourceLabel: `Verified CSV: ${file.name}`,
        isIllustrativePlaceholder: false,
      },
    });
  };

  const handleSaveDeck = async () => {
    setSaving(true);
    setStatusNotice(null);
    try {
      const saved = await PresentationClientService.savePresentation(deck, `Saved Slide ${slideIdx + 1}`);
      setDeck(saved);
      onDeckSaved(saved);
      setStatusNotice(`Saved v${saved.versionNumber}`);
      setTimeout(() => setStatusNotice(null), 2500);
    } catch (err: any) {
      setStatusNotice(err?.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleRunQualityCheck = async () => {
    try {
      const report = await PresentationClientService.evaluateQuality(deck);
      setQualityReport(report);
    } catch (err: any) {
      setStatusNotice(err?.message || 'Quality check failed.');
    }
  };

  const handleOpenVersions = async (mode: 'versions' | 'share') => {
    setVersionsModal(mode);
    if (mode === 'versions') {
      try {
        const list = await PresentationClientService.listVersions(deck.id);
        setVersionsList(list);
      } catch {
        setVersionsList([]);
      }
    }
  };

  const handleRunAISlideAction = async (
    action:
      | 'rewrite-clearer'
      | 'simplify-audience'
      | 'expand-academic'
      | 'convert-comparison-table'
      | 'generate-speaker-notes'
      | 'generate-viva-questions'
      | 'custom-instruction'
  ) => {
    if (!activeSlide) return;
    setAiLoading(true);
    setProposedSlide(null);
    try {
      const res = await PresentationClientService.runAISlideAction({
        deckTopic: deck.topic,
        slide: activeSlide,
        action,
        instruction: action === 'custom-instruction' ? aiCustomPrompt : undefined,
      });
      setProposedSlide({ slide: res.proposedSlide, summary: res.summary });
    } catch (err: any) {
      setStatusNotice(err?.message || 'AI Slide Designer failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleExportSlidePng = () => {
    if (!activeSlide) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 900;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const isTitle = activeSlide.layout === 'title' || slideIdx === 0;
    ctx.fillStyle = activeSlide.backgroundHex || (isTitle ? theme.titleSlideBg : theme.slideBg);
    ctx.fillRect(0, 0, 1600, 900);
    ctx.fillStyle = deck.accentColor;
    ctx.fillRect(0, 0, 1600, 12);
    ctx.fillStyle = isTitle ? '#FFFFFF' : theme.textPrimary;
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText(activeSlide.title, 80, 120, 1440);

    let y = 210;
    ctx.font = '28px sans-serif';
    for (const el of activeSlide.elements || []) {
      if (el.type === 'bullets' && el.bullets) {
        for (const b of el.bullets) {
          ctx.fillText(`• ${b}`, 95, y, 1380);
          y += 52;
        }
      }
    }
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${deck.title.replace(/[^a-z0-9-_]+/gi, '_')}_slide_${slideIdx + 1}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const isTitleSlide = activeSlide?.layout === 'title' || slideIdx === 0;
  const slideBgHex = activeSlide?.backgroundHex || (isTitleSlide ? theme.titleSlideBg : theme.slideBg);

  return (
    <div className="flex flex-col h-[calc(100vh-120px)] min-h-[680px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 overflow-hidden shadow-lg">
      {/* Top Studio Toolbar */}
      <div className="px-3 py-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onExitEditor}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Library
          </button>
          <input
            type="text"
            value={deck.title}
            onChange={(e) => commitDeckChange({ ...deck, title: e.target.value })}
            className="px-2 py-1 rounded-lg bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-sm text-slate-900 dark:text-slate-100 w-48 sm:w-64 truncate border border-transparent focus:border-teal-500 outline-none"
          />
          {statusNotice && (
            <span className="text-[11px] font-medium text-teal-600 dark:text-teal-400 whitespace-nowrap">
              {statusNotice}
            </span>
          )}
        </div>

        {/* Element Insertion + Canvas Tools */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
            title="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
            title="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setSnapGrid((g) => !g)}
            className={`p-1.5 rounded-lg cursor-pointer ${
              snapGrid ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-600' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="Toggle Grid Snap"
          >
            <Grid className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />

          <button
            type="button"
            onClick={() => handleAddElement('text')}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium cursor-pointer whitespace-nowrap"
          >
            <Type className="w-3 h-3" /> Text
          </button>
          <button
            type="button"
            onClick={() => handleAddElement('bullets')}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium cursor-pointer whitespace-nowrap"
          >
            <Layers className="w-3 h-3" /> Bullets
          </button>
          <button
            type="button"
            onClick={() => handleAddElement('table')}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium cursor-pointer whitespace-nowrap"
          >
            <Table className="w-3 h-3" /> Table
          </button>
          <button
            type="button"
            onClick={() => handleAddElement('chart')}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium cursor-pointer whitespace-nowrap"
          >
            <BarChart2 className="w-3 h-3" /> Chart
          </button>
          <button
            type="button"
            onClick={() => handleAddElement('diagram')}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium cursor-pointer whitespace-nowrap"
          >
            <FlaskConical className="w-3 h-3" /> Diagram
          </button>
          <button
            type="button"
            onClick={() => handleAddElement('model3d')}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium cursor-pointer whitespace-nowrap"
          >
            <Box className="w-3 h-3" /> 3D
          </button>
          <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-medium cursor-pointer whitespace-nowrap">
            <ImageIcon className="w-3 h-3" /> Image
            <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
          </label>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleRunQualityCheck}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-teal-600" /> Quality
          </button>
          <button
            type="button"
            onClick={() => handleOpenVersions('versions')}
            className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Version History"
          >
            <History className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleOpenVersions('share')}
            className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Share Link"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleSaveDeck}
            disabled={saving}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save
          </button>
          <button
            type="button"
            onClick={() => setShowExportModal(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" /> Export
          </button>
          <button
            type="button"
            onClick={() => setIsPresenting(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" /> Present
          </button>
        </div>
      </div>

      {/* Main 3-Pane Studio Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Slide Thumbnail Rail */}
        <aside className="w-48 sm:w-56 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
          <div className="p-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Slides ({slides.length})
            </span>
            <button
              type="button"
              onClick={handleAddSlide}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-teal-600 text-white text-[11px] font-semibold cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {slides.map((s, idx) => {
              const active = idx === slideIdx;
              return (
                <div
                  key={s.id}
                  onClick={() => {
                    setSlideIdx(idx);
                    setSelectedElId(null);
                  }}
                  className={`group rounded-xl border p-2 cursor-pointer transition ${
                    active
                      ? 'border-teal-500 bg-teal-50/40 dark:bg-teal-950/30 ring-1 ring-teal-500/40'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
                    <span className="font-mono font-bold">#{idx + 1}</span>
                    <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveSlide(idx, -1);
                        }}
                        className="p-0.5 hover:text-slate-900 cursor-pointer"
                      >
                        <ArrowUp className="w-2.5 h-2.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMoveSlide(idx, 1);
                        }}
                        className="p-0.5 hover:text-slate-900 cursor-pointer"
                      >
                        <ArrowDown className="w-2.5 h-2.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDuplicateSlide(idx);
                        }}
                        className="p-0.5 hover:text-teal-600 cursor-pointer"
                      >
                        <Copy className="w-2.5 h-2.5" />
                      </button>
                      {slides.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSlide(idx);
                          }}
                          className="p-0.5 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug">
                    {s.title}
                  </div>
                  <div className="mt-1 text-[10px] text-slate-500 truncate">
                    {s.layout}
                    {s.elements.some((e) => e.type === 'model3d') ? ' · 3D' : ''}
                    {(s.animations?.length || 0) > 0 ? ` · ${s.animations.length} anim` : ''}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Center Slide Stage + Bottom Notes */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div className="flex-1 overflow-auto p-4 sm:p-6 flex items-center justify-center relative">
            <div
              ref={canvasRef}
              onClick={() => setSelectedElId(null)}
              style={{
                backgroundColor: slideBgHex,
                transform: `scale(${zoomPct / 100})`,
                transformOrigin: 'center center',
              }}
              className={`relative w-full max-w-4xl shadow-2xl rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 transition-transform ${
                deck.aspectRatio === '4:3' ? 'aspect-4/3' : 'aspect-video'
              }`}
            >
              {/* Grid overlay when snap enabled */}
              {snapGrid && (
                <div
                  className="pointer-events-none absolute inset-0 opacity-10"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
                    backgroundSize: '5% 5%',
                  }}
                />
              )}

              {/* Top accent line */}
              {!isTitleSlide && (
                <div
                  className="absolute top-0 left-0 right-0 h-1.5 pointer-events-none"
                  style={{ backgroundColor: deck.accentColor }}
                />
              )}

              {(activeSlide?.elements || []).map((el, eIdx) => {
                const isSelected = el.id === selectedElId;
                return (
                  <div
                    key={`${el.id}_${previewAnimTick}`}
                    onMouseDown={(e) => beginElementDrag(e, el, 'move')}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedElId(el.id);
                      if (el.type === 'model3d') setInspectorTab('3d');
                    }}
                    style={{
                      position: 'absolute',
                      left: `${el.x}%`,
                      top: `${el.y}%`,
                      width: `${el.w}%`,
                      height: `${el.h}%`,
                      zIndex: el.zIndex,
                      opacity: el.opacity,
                      transform: `rotate(${el.rotation || 0}deg)`,
                      animation:
                        previewAnimTick > 0
                          ? `fadeIn 420ms ease ${eIdx * 120}ms both`
                          : undefined,
                    }}
                    className={`group select-none cursor-move rounded-md transition-shadow ${
                      isSelected
                        ? 'ring-2 ring-teal-500 ring-offset-1 shadow-lg'
                        : 'hover:ring-1 hover:ring-teal-400/60'
                    }`}
                  >
                    {(el.type === 'heading' || el.type === 'text') && (
                      <div
                        style={{
                          color: el.textColor || (isTitleSlide ? '#FFFFFF' : theme.textPrimary),
                          fontSize: `${el.fontSize || (el.type === 'heading' ? 24 : 15)}px`,
                          fontWeight: el.fontWeight === 'bold' || el.type === 'heading' ? 700 : 400,
                          textAlign: el.align || 'left',
                        }}
                        className="w-full h-full p-1 overflow-hidden leading-snug"
                      >
                        {el.text}
                      </div>
                    )}

                    {el.type === 'bullets' && (
                      <div
                        style={{
                          backgroundColor: el.fill || 'transparent',
                          borderColor: el.stroke || 'transparent',
                          color: el.textColor || (isTitleSlide ? '#E2E8F0' : theme.textPrimary),
                          fontSize: `${el.fontSize || 14}px`,
                        }}
                        className={`w-full h-full overflow-auto ${el.fill ? 'p-3 rounded-lg border' : 'p-1'}`}
                      >
                        {el.text && (
                          <div className="font-bold text-xs mb-1.5" style={{ color: deck.accentColor }}>
                            {el.text}
                          </div>
                        )}
                        <ul className="list-disc pl-4 space-y-1.5 leading-snug">
                          {(el.bullets || []).map((b, bi) => (
                            <li key={bi}>{b}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {el.type === 'callout' && (
                      <div
                        style={{
                          backgroundColor: el.fill || theme.surfaceBg,
                          borderColor: el.stroke || deck.accentColor,
                          color: el.textColor || theme.textPrimary,
                        }}
                        className="w-full h-full px-3 py-1.5 rounded-lg border flex items-center text-xs font-semibold overflow-hidden"
                      >
                        {el.text}
                      </div>
                    )}

                    {el.type === 'table' && el.tableHeaders && (
                      <div className="w-full h-full overflow-auto rounded-lg border border-slate-300 bg-white text-slate-900 text-xs">
                        <table className="w-full text-left">
                          <thead style={{ backgroundColor: deck.accentColor, color: '#FFF' }}>
                            <tr>
                              {el.tableHeaders.map((h, i) => (
                                <th key={i} className="px-2 py-1.5 font-semibold">
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {(el.tableRows || []).map((r, rIdx) => (
                              <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-slate-50' : 'bg-white'}>
                                {r.map((c, cIdx) => (
                                  <td key={cIdx} className="px-2 py-1 border-t border-slate-200">
                                    {c}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {el.type === 'chart' && el.chartSpec && (
                      <ScientificChartRenderer spec={el.chartSpec} />
                    )}

                    {el.type === 'diagram' && el.diagramSpec && (
                      <ScientificDiagramRenderer spec={el.diagramSpec} playing={previewAnimTick > 0} />
                    )}

                    {el.type === 'model3d' && el.model3dSpec && (
                      <Model3DViewportCanvas
                        spec={el.model3dSpec}
                        interactive
                        playingKeyframes={playing3DKeyframes}
                        captureSignal={capture3DSignal}
                        resetCameraSignal={reset3DCamSignal}
                        onSelectComponent={(cid) => {
                          updateActiveSlide({
                            ...activeSlide,
                            elements: activeSlide.elements.map((item) =>
                              item.id === el.id && item.model3dSpec
                                ? { ...item, model3dSpec: { ...item.model3dSpec, selectedComponentId: cid } }
                                : item
                            ),
                          });
                        }}
                        onSnapshotCaptured={(dataUrl) => {
                          updateActiveSlide({
                            ...activeSlide,
                            elements: activeSlide.elements.map((item) =>
                              item.id === el.id && item.model3dSpec
                                ? { ...item, model3dSpec: { ...item.model3dSpec, snapshotDataUrl: dataUrl } }
                                : item
                            ),
                          });
                          setStatusNotice('Captured 3D PNG snapshot for PPTX/PDF export.');
                        }}
                      />
                    )}

                    {el.type === 'image' && el.imageUrl && (
                      <img src={el.imageUrl} alt={el.label || 'Image'} className="w-full h-full object-contain rounded" />
                    )}

                    {/* Corner Resize Handle */}
                    {isSelected && (
                      <div
                        onMouseDown={(e) => beginElementDrag(e, el, 'resize')}
                        className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-teal-600 border-2 border-white cursor-nwse-resize shadow"
                      />
                    )}
                  </div>
                );
              })}

              {/* Slide Number Footer */}
              <div
                className="pointer-events-none absolute bottom-2 right-4 text-[10px] font-mono"
                style={{ color: isTitleSlide ? '#94A3B8' : theme.textMuted }}
              >
                {deck.title} · {slideIdx + 1} / {slides.length}
              </div>
            </div>
          </div>

          {/* Bottom Speaker Notes & Zoom Strip */}
          <div className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-4 py-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex-1 flex items-start gap-2">
              <MessageSquare className="w-4 h-4 text-teal-600 shrink-0 mt-1" />
              <textarea
                rows={2}
                value={activeSlide?.speakerNotes || ''}
                onChange={(e) =>
                  updateActiveSlide({ ...activeSlide, speakerNotes: e.target.value })
                }
                placeholder="Speaker notes & presentation narration script for this slide..."
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs resize-none"
              />
            </div>
            <div className="flex items-center gap-2 shrink-0 text-xs">
              <span className="text-slate-500 font-mono">Zoom</span>
              <input
                type="range"
                min={60}
                max={120}
                step={5}
                value={zoomPct}
                onChange={(e) => setZoomPct(Number(e.target.value))}
                className="w-20 accent-teal-600"
              />
              <span className="font-mono tabular-nums w-9">{zoomPct}%</span>
            </div>
          </div>
        </main>

        {/* Right Inspector Sidebar */}
        <aside className="w-72 sm:w-80 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
          <div className="grid grid-cols-4 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold">
            {[
              { id: 'design', label: 'Design', icon: Palette },
              { id: 'animate', label: 'Animate', icon: Sparkles },
              { id: '3d', label: '3D', icon: Box },
              { id: 'ai', label: 'AI Assist', icon: Sparkles },
            ].map((t) => {
              const Icon = t.icon;
              const active = inspectorTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setInspectorTab(t.id as InspectorTab)}
                  className={`py-2.5 flex items-center justify-center gap-1 border-b-2 transition cursor-pointer ${
                    active
                      ? 'border-teal-600 text-teal-600 dark:text-teal-400 bg-teal-50/30 dark:bg-teal-950/20'
                      : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
            {inspectorTab === 'design' && (
              <>
                {/* Theme & Typography */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2.5">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Deck Theme & Palette
                  </div>
                  <select
                    value={deck.themeId}
                    onChange={(e) => {
                      const nextTheme = PPT_VISUAL_THEMES.find((t) => t.id === e.target.value);
                      commitDeckChange({
                        ...deck,
                        themeId: e.target.value,
                        accentColor: nextTheme?.defaultAccent || deck.accentColor,
                      });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {PPT_VISUAL_THEMES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center justify-between gap-2 px-2 py-1 rounded border border-slate-200 dark:border-slate-700">
                      <span>Accent</span>
                      <input
                        type="color"
                        value={deck.accentColor}
                        onChange={(e) => commitDeckChange({ ...deck, accentColor: e.target.value })}
                        className="w-6 h-5 rounded cursor-pointer"
                      />
                    </label>
                    <select
                      value={deck.aspectRatio}
                      onChange={(e) => commitDeckChange({ ...deck, aspectRatio: e.target.value as any })}
                      className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="16:9">16:9 Widescreen</option>
                      <option value="4:3">4:3 Classic</option>
                    </select>
                  </div>
                </div>

                {/* Selected Element Inspector */}
                {selectedEl ? (
                  <div className="rounded-xl border border-teal-500/40 bg-teal-50/20 dark:bg-teal-950/10 p-3 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {selectedEl.label || selectedEl.type.toUpperCase()}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          updateActiveSlide({
                            ...activeSlide,
                            elements: activeSlide.elements.filter((e) => e.id !== selectedEl.id),
                          });
                          setSelectedElId(null);
                        }}
                        className="inline-flex items-center gap-1 text-rose-600 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </div>

                    {(selectedEl.type === 'heading' || selectedEl.type === 'text' || selectedEl.type === 'callout') && (
                      <textarea
                        rows={3}
                        value={selectedEl.text || ''}
                        onChange={(e) => {
                          updateSelectedElement({ text: e.target.value });
                          if (selectedEl.type === 'heading') {
                            updateActiveSlide({
                              ...activeSlide,
                              title: e.target.value,
                              elements: activeSlide.elements.map((item) =>
                                item.id === selectedEl.id ? { ...item, text: e.target.value } : item
                              ),
                            });
                          }
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    )}

                    {selectedEl.type === 'bullets' && (
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-medium text-slate-500">
                          Bullets (one line per bullet)
                        </label>
                        <textarea
                          rows={5}
                          value={(selectedEl.bullets || []).join('\n')}
                          onChange={(e) =>
                            updateSelectedElement({
                              bullets: e.target.value.split('\n').filter((l) => l.trim().length > 0),
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                      </div>
                    )}

                    {selectedEl.type === 'chart' && selectedEl.chartSpec && (
                      <div className="space-y-2">
                        <select
                          value={selectedEl.chartSpec.chartType}
                          onChange={(e) =>
                            updateSelectedElement({
                              chartSpec: { ...selectedEl.chartSpec!, chartType: e.target.value as any },
                            })
                          }
                          className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        >
                          <option value="bar">Bar Chart</option>
                          <option value="line">Line Curve</option>
                          <option value="area">Area Plot</option>
                          <option value="pie">Pie Breakdown</option>
                        </select>
                        <label className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 text-white font-semibold cursor-pointer">
                          <Upload className="w-3 h-3" /> Import CSV Dataset
                          <input type="file" accept=".csv" onChange={handleChartCsvUpload} className="hidden" />
                        </label>
                      </div>
                    )}

                    {selectedEl.type === 'diagram' && selectedEl.diagramSpec && (
                      <div className="space-y-2">
                        <select
                          value={selectedEl.diagramSpec.templateId}
                          onChange={(e) => {
                            const tpl = SCIENTIFIC_DIAGRAM_TEMPLATES.find((d) => d.id === e.target.value);
                            if (!tpl) return;
                            updateSelectedElement({
                              diagramSpec: {
                                ...selectedEl.diagramSpec!,
                                templateId: tpl.id,
                                title: tpl.name,
                                caption: tpl.description,
                                nodes: tpl.defaultNodes.map((n, i) => ({ ...n, stepOrder: i + 1 })),
                              },
                            });
                          }}
                          className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        >
                          {SCIENTIFIC_DIAGRAM_TEMPLATES.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={selectedEl.diagramSpec.authenticity}
                          onChange={(e) =>
                            updateSelectedElement({
                              diagramSpec: {
                                ...selectedEl.diagramSpec!,
                                authenticity: e.target.value as any,
                              },
                            })
                          }
                          className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        >
                          <option value="conceptual-schematic">Conceptual Schematic</option>
                          <option value="source-derived">Source-Derived Flow</option>
                        </select>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <label className="flex items-center justify-between text-[11px]">
                        <span>Font px</span>
                        <input
                          type="number"
                          min={10}
                          max={64}
                          value={selectedEl.fontSize || 15}
                          onChange={(e) => updateSelectedElement({ fontSize: Number(e.target.value) })}
                          className="w-14 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-right"
                        />
                      </label>
                      <label className="flex items-center justify-between text-[11px]">
                        <span>Rotate °</span>
                        <input
                          type="number"
                          min={-180}
                          max={180}
                          value={selectedEl.rotation || 0}
                          onChange={(e) => updateSelectedElement({ rotation: Number(e.target.value) })}
                          className="w-14 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-right"
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-slate-500">
                    Click any element on the slide canvas to move, resize, or edit its properties.
                  </div>
                )}
              </>
            )}

            {inspectorTab === 'animate' && activeSlide && (
              <AnimationStudioPanel
                slide={activeSlide}
                selectedElementId={selectedElId}
                onSelectElement={setSelectedElId}
                onUpdateSlide={updateActiveSlide}
                onPreviewSlideAnimations={() => setPreviewAnimTick((k) => k + 1)}
              />
            )}

            {inspectorTab === '3d' && activeSlide && (
              <Model3DStudioPanel
                deckTopic={deck.topic}
                slide={activeSlide}
                modelsCatalog={modelsCatalog}
                allowCustomUpload={allowCustom3DUpload}
                onModelUploaded={onModelUploaded}
                onUpdateSlide={updateActiveSlide}
                onTriggerSnapshot={() => setCapture3DSignal((s) => s + 1)}
                onTriggerResetCamera={() => setReset3DCamSignal((s) => s + 1)}
                playingKeyframes={playing3DKeyframes}
                onTogglePlayKeyframes={() => setPlaying3DKeyframes((p) => !p)}
              />
            )}

            {inspectorTab === 'ai' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    AI Slide Designer (Preview Before Apply)
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {[
                      { id: 'rewrite-clearer', label: 'Tighten & Clarify Bullets' },
                      { id: 'simplify-audience', label: 'Simplify for Undergraduate Audience' },
                      { id: 'expand-academic', label: 'Deepen Mechanistic / Research Rigor' },
                      { id: 'convert-comparison-table', label: 'Convert Slide to Comparison Table' },
                      { id: 'generate-speaker-notes', label: 'Write Presenter Script & Notes' },
                      { id: 'generate-viva-questions', label: 'Generate Viva Defense Questions' },
                    ].map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        disabled={aiLoading}
                        onClick={() => handleRunAISlideAction(act.id as any)}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-teal-500 hover:bg-teal-50/40 dark:hover:bg-teal-950/30 font-medium cursor-pointer disabled:opacity-50"
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>

                  <div className="pt-2 space-y-1.5">
                    <textarea
                      rows={2}
                      value={aiCustomPrompt}
                      onChange={(e) => setAiCustomPrompt(e.target.value)}
                      placeholder="Custom instruction for this slide..."
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                    <button
                      type="button"
                      disabled={aiLoading || !aiCustomPrompt.trim()}
                      onClick={() => handleRunAISlideAction('custom-instruction')}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                      Run Custom AI Refinement
                    </button>
                  </div>
                </div>

                {proposedSlide && (
                  <div className="rounded-xl border border-indigo-400 bg-indigo-50/60 dark:bg-indigo-950/30 p-3 space-y-2">
                    <div className="font-bold text-indigo-900 dark:text-indigo-200">
                      Proposed AI Update Preview
                    </div>
                    <p className="text-[11px] text-indigo-800 dark:text-indigo-300">
                      {proposedSlide.summary}
                    </p>
                    <div className="p-2 rounded bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 space-y-1">
                      <div className="font-semibold">{proposedSlide.slide.title}</div>
                      {(proposedSlide.slide.elements.find((e) => e.type === 'bullets')?.bullets || []).map(
                        (b, i) => (
                          <div key={i} className="text-[11px] text-slate-600 dark:text-slate-300">
                            • {b}
                          </div>
                        )
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          updateActiveSlide(proposedSlide.slide);
                          setProposedSlide(null);
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 text-white font-semibold cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" /> Apply Changes
                      </button>
                      <button
                        type="button"
                        onClick={() => setProposedSlide(null)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold cursor-pointer"
                      >
                        Discard
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Overlays & Modals */}
      {isPresenting && (
        <PresenterModeOverlay
          deck={deck}
          initialSlideIndex={slideIdx}
          allowVideoRecording={allowVideoRecording}
          onClose={() => setIsPresenting(false)}
        />
      )}

      {showExportModal && (
        <ExportCenterModal
          deck={deck}
          onExportPngSlide={handleExportSlidePng}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {qualityReport && (
        <QualityCheckModal
          report={qualityReport}
          onJumpToSlide={(idx) => setSlideIdx(idx)}
          onClose={() => setQualityReport(null)}
        />
      )}

      {versionsModal && (
        <VersionsAndShareModal
          mode={versionsModal}
          deck={deck}
          versions={versionsList}
          onRestoreVersion={async (versionId) => {
            const restored = await PresentationClientService.restoreVersion(deck.id, versionId);
            setDeck(restored);
            onDeckSaved(restored);
            setVersionsModal(null);
            setStatusNotice(`Restored v${restored.versionNumber}`);
          }}
          onToggleShare={async (vis) => {
            const updated = await PresentationClientService.updateShareVisibility(deck.id, vis);
            setDeck(updated);
            onDeckSaved(updated);
          }}
          onClose={() => setVersionsModal(null)}
        />
      )}
    </div>
  );
};
