import React, { useState } from 'react';
import {
  BookOpen,
  FileSpreadsheet,
  FileText,
  Globe,
  Layers,
  Loader2,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  PPT_VISUAL_THEMES,
  PRESENTATION_PURPOSES,
} from '../../data/presentationPresets';
import { PresentationClientService, type PresentationBootstrapPayload } from '../../services/presentationService';
import type {
  ChartSpec,
  PresentationDocument,
  PresentationInputMode,
  PresentationPurpose,
  PresentationReference,
  PresentationTemplateConfig,
  PresentationVisualMode,
} from '../../types/presentationTypes';

interface PresentationCreationWizardProps {
  bootstrap: PresentationBootstrapPayload | null;
  initialMode?: PresentationInputMode;
  initialTemplate?: PresentationTemplateConfig | null;
  onCancel: () => void;
  onCreated: (presentation: PresentationDocument) => void;
}

export const PresentationCreationWizard: React.FC<PresentationCreationWizardProps> = ({
  bootstrap,
  initialMode = 'topic',
  initialTemplate = null,
  onCancel,
  onCreated,
}) => {
  const [inputMode, setInputMode] = useState<PresentationInputMode>(initialMode);
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [purpose, setPurpose] = useState<PresentationPurpose>(
    initialTemplate?.purpose || 'academic-lecture'
  );
  const [visualMode, setVisualMode] = useState<PresentationVisualMode>(
    initialTemplate?.visualMode || 'animated'
  );
  const [academicLevel, setAcademicLevel] = useState('B.Pharm / Undergraduate');
  const [targetAudience, setTargetAudience] = useState('Pharmacy Students & Faculty');
  const [tone, setTone] = useState('Clear & Concise');
  const [language, setLanguage] = useState('English');
  const [slideCount, setSlideCount] = useState(initialTemplate?.recommendedSlideCount || 10);
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [themeId, setThemeId] = useState(initialTemplate?.themeId || PPT_VISUAL_THEMES[0].id);
  const [accentColor, setAccentColor] = useState(initialTemplate?.accentColor || '#0D9488');
  const [fontChoice, setFontChoice] = useState<'sans' | 'serif' | 'mono'>('sans');
  const [presenterName, setPresenterName] = useState('');
  const [institutionName, setInstitutionName] = useState('Department of Pharmaceutical Sciences');

  // Source ingestion state
  const [pastedText, setPastedText] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [selectedWritingDocId, setSelectedWritingDocId] = useState('');
  const [selectedNoteId, setSelectedNoteId] = useState('');
  const [selectedPaperId, setSelectedPaperId] = useState('');
  const [extractedSourceText, setExtractedSourceText] = useState('');
  const [sourceSummary, setSourceSummary] = useState<string | null>(null);
  const [extractedRefs, setExtractedRefs] = useState<PresentationReference[]>([]);
  const [csvChartSpec, setCsvChartSpec] = useState<ChartSpec | undefined>(undefined);
  const [extracting, setExtracting] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const maxSlidesAllowed = Math.min(
    bootstrap?.settings?.maxSlidesHardLimit || 30,
    bootstrap?.usage?.maxSlidesPerDeck || 15
  );

  const handleExtractFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setExtracting(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      const res = await PresentationClientService.extractSource({
        mode: file.name.toLowerCase().endsWith('.pdf') ? 'pdf' : 'docx',
        fileName: file.name,
        mimeType: file.type,
        base64Content: dataUrl,
      });
      setExtractedSourceText(res.extractedText);
      setSourceSummary(res.sourceSummary);
      setExtractedRefs(res.references || []);
      setCsvChartSpec(res.csvChartSpec);
      if (!topic.trim()) {
        setTopic(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Document extraction failed.');
    } finally {
      setExtracting(false);
    }
  };

  const handleExtractUrl = async () => {
    if (!sourceUrl.trim()) return;
    setErrorMsg(null);
    setExtracting(true);
    try {
      const res = await PresentationClientService.extractSource({ mode: 'url', url: sourceUrl.trim() });
      setExtractedSourceText(res.extractedText);
      setSourceSummary(res.sourceSummary);
      setExtractedRefs(res.references || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'URL extraction failed.');
    } finally {
      setExtracting(false);
    }
  };

  const handleExtractInternalDoc = async (
    mode: 'writing-studio' | 'notes' | 'research-paper',
    id: string
  ) => {
    if (!id) return;
    setErrorMsg(null);
    setExtracting(true);
    try {
      const res = await PresentationClientService.extractSource({
        mode,
        writingDocId: mode === 'writing-studio' ? id : undefined,
        noteId: mode === 'notes' ? id : undefined,
        paperId: mode === 'research-paper' ? id : undefined,
      });
      setExtractedSourceText(res.extractedText);
      setSourceSummary(res.sourceSummary);
      setExtractedRefs(res.references || []);
      if (!topic.trim()) {
        setTopic(res.sourceSummary.replace(/^[^:]+:\s*"?([^"]+)"?.*/, '$1'));
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load source from RxScholar.');
    } finally {
      setExtracting(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const effectiveSource =
      extractedSourceText || (inputMode === 'text' ? pastedText.trim() : '');
    const effectiveTopic =
      topic.trim() || (effectiveSource ? effectiveSource.slice(0, 80) : '');

    if (!effectiveTopic) {
      setErrorMsg('Please enter a presentation topic or import source content first.');
      return;
    }

    setGenerating(true);
    try {
      const res = await PresentationClientService.generatePresentation({
        title: title.trim() || undefined,
        topic: effectiveTopic,
        sourceText: effectiveSource || undefined,
        purpose,
        inputMode,
        visualMode,
        academicLevel,
        targetAudience,
        tone,
        language,
        slideCount: Math.min(maxSlidesAllowed, Math.max(4, slideCount)),
        durationMinutes,
        themeId,
        accentColor,
        fontChoice,
        presenterName: presenterName.trim() || undefined,
        institutionName: institutionName.trim() || undefined,
        references: extractedRefs,
        csvChartSpec,
      });
      onCreated(res.presentation);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Presentation generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg p-5 sm:p-6 space-y-6">
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Wand2 className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            AI Presentation Creation Wizard
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Build evidence-grounded static, animated, or interactive 3D academic presentations.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="Close wizard"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleGenerate} className="space-y-6">
        {/* Step 1: Source Input Mode */}
        <div className="space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            1. Source Material
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'topic', label: 'Topic Prompt', icon: Sparkles },
              { id: 'pdf', label: 'Upload PDF / DOCX / TXT / CSV', icon: Upload },
              { id: 'text', label: 'Paste Text / Notes', icon: FileText },
              { id: 'writing-studio', label: 'Writing Studio Doc', icon: Layers },
              { id: 'notes', label: 'Pharmacy Notes', icon: BookOpen },
              { id: 'research-paper', label: 'Research Paper', icon: FileSpreadsheet },
              { id: 'url', label: 'Web URL', icon: Globe },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = inputMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInputMode(tab.id as PresentationInputMode)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {tab.label}
                </button>
              );
            })}
          </div>

          {inputMode === 'pdf' && (
            <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Upload <strong>PDF, DOCX, TXT, Markdown, or CSV</strong> (CSV auto-converts numeric series into editable slide charts).
              </div>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold cursor-pointer shrink-0">
                {extracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                Choose File
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md,.csv"
                  onChange={handleExtractFile}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {inputMode === 'text' && (
            <textarea
              rows={4}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Paste abstract, thesis excerpt, clinical SOAP case, or study notes here..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
            />
          )}

          {inputMode === 'url' && (
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://pubmed.ncbi.nlm.nih.gov/..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <button
                type="button"
                onClick={handleExtractUrl}
                disabled={extracting}
                className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                {extracting ? 'Fetching...' : 'Extract Text'}
              </button>
            </div>
          )}

          {inputMode === 'writing-studio' && (
            <select
              value={selectedWritingDocId}
              onChange={(e) => {
                setSelectedWritingDocId(e.target.value);
                handleExtractInternalDoc('writing-studio', e.target.value);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="">Select a manuscript from Writing Studio...</option>
              {(bootstrap?.sourcesCatalog?.writingDocs || []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title} ({d.docCategory} · {d.wordCount} words)
                </option>
              ))}
            </select>
          )}

          {inputMode === 'notes' && (
            <select
              value={selectedNoteId}
              onChange={(e) => {
                setSelectedNoteId(e.target.value);
                handleExtractInternalDoc('notes', e.target.value);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="">Select study notes from AI Pharmacy Notes...</option>
              {(bootstrap?.sourcesCatalog?.pharmacyNotes || []).map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title} ({n.subjectName})
                </option>
              ))}
            </select>
          )}

          {inputMode === 'research-paper' && (
            <select
              value={selectedPaperId}
              onChange={(e) => {
                setSelectedPaperId(e.target.value);
                handleExtractInternalDoc('research-paper', e.target.value);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="">Select a paper from RxScholar Research Library...</option>
              {(bootstrap?.sourcesCatalog?.researchPapers || []).map((p) => (
                <option key={p.paperId} value={p.paperId}>
                  {p.title} ({p.journal} {p.year || ''})
                </option>
              ))}
            </select>
          )}

          {sourceSummary && (
            <div className="px-3 py-2 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs text-teal-800 dark:text-teal-300 flex items-center justify-between gap-2">
              <span>{sourceSummary}</span>
              <button
                type="button"
                onClick={() => {
                  setExtractedSourceText('');
                  setSourceSummary(null);
                  setExtractedRefs([]);
                  setCsvChartSpec(undefined);
                }}
                className="text-[11px] underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* Step 2: Topic, Purpose & Academic Config */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5 md:col-span-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Presentation Topic / Research Focus *
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Liposomal & mRNA Lipid Nanoparticle Formulation Critical Quality Attributes"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Custom Deck Title (Optional)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Leave blank to let AI title cleanly"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Presentation Purpose (16 Formats)
            </label>
            <select
              value={purpose}
              onChange={(e) => setPurpose(e.target.value as PresentationPurpose)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              {PRESENTATION_PURPOSES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Visual & Animation Mode
            </label>
            <select
              value={visualMode}
              onChange={(e) => setVisualMode(e.target.value as PresentationVisualMode)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="static">Static Academic Clean</option>
              <option value="animated">Animated (Smart Entrance & Bullet Stagger)</option>
              <option value="3d">Interactive 3D Models Included</option>
              <option value="animated-3d">Animated + Interactive 3D Showcase</option>
              <option value="scientific-visual">Scientific Diagrams & Visual Focus</option>
              <option value="minimal">Minimalist Research Seminar</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Academic Level
            </label>
            <select
              value={academicLevel}
              onChange={(e) => setAcademicLevel(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              <option value="D.Pharm / Diploma">D.Pharm / Diploma</option>
              <option value="B.Pharm / Undergraduate">B.Pharm / Undergraduate</option>
              <option value="M.Pharm / Postgraduate">M.Pharm / Postgraduate</option>
              <option value="Pharm.D / Clinical Rounds">Pharm.D / Clinical Rounds</option>
              <option value="PhD / Doctoral Defense">PhD / Doctoral Defense</option>
              <option value="Industry / Regulatory CMC">Industry / Regulatory CMC</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex justify-between">
              <span>Slide Count</span>
              <span className="font-mono tabular-nums text-teal-600 dark:text-teal-400">
                {slideCount} slides (max {maxSlidesAllowed})
              </span>
            </label>
            <input
              type="range"
              min={4}
              max={maxSlidesAllowed}
              value={slideCount}
              onChange={(e) => setSlideCount(Number(e.target.value))}
              className="w-full accent-teal-600"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Target Audience & Tone
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                placeholder="Audience"
                className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="Clear & Concise">Clear & Concise</option>
                <option value="Scholarly & Defense Ready">Scholarly & Defense Ready</option>
                <option value="High-Yield Exam Focused">High-Yield Exam Focused</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Visual Theme (12 Scientific Palettes)
            </label>
            <select
              value={themeId}
              onChange={(e) => {
                const t = PPT_VISUAL_THEMES.find((th) => th.id === e.target.value);
                setThemeId(e.target.value);
                if (t) setAccentColor(t.defaultAccent);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              {PPT_VISUAL_THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Presenter & Institution (Optional)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={presenterName}
                onChange={(e) => setPresenterName(e.target.value)}
                placeholder="Presenter name"
                className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <input
                type="text"
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                placeholder="Institution"
                className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Monthly Quota: <span className="font-mono">{bootstrap?.usage?.decksThisMonth ?? 0}</span> /{' '}
            <span className="font-mono">{bootstrap?.usage?.maxDecksPerMonth ?? 25}</span> decks used
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow cursor-pointer disabled:opacity-50"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {generating ? 'Synthesizing Slides...' : 'Generate Presentation'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
