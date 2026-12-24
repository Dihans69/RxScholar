import React, { useState } from 'react';
import {
  Presentation,
  Play,
  Plus,
  Trash2,
  Edit3,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  FileDown,
  Sparkles,
  Layers,
  Users,
  Clock,
  BookOpen,
  ArrowRight,
  Table,
  BarChart2,
  Atom,
  HelpCircle,
  X,
} from 'lucide-react';
import {
  SlideItem,
  RxDocument,
  PresentationAudience,
  PresentationType,
  EnglishLanguageLevel,
  LengthOption,
  VisualContentType,
  DocumentPricingBreakdown,
  StudioPricingConfig,
  UserStudioWallet,
  MembershipPlan,
} from '../../types/writingStudioTypes';
import { StudioService } from '../../services/studioService';
import { exportDeckToPptx, PPT_THEMES } from '../../utils/pptExport';
import type { CustomPptDeck } from '../../server/pptGeneratorService';

interface PresentationStudioViewProps {
  activeDocument?: RxDocument;
  onSaveDocument: (doc: RxDocument) => void;
  pricingConfig: StudioPricingConfig;
  userWallet: UserStudioWallet;
  membershipPlans: MembershipPlan[];
  onOpenCheckout: (params: any) => void;
}

export const PresentationStudioView: React.FC<PresentationStudioViewProps> = ({
  activeDocument,
  onSaveDocument,
  pricingConfig,
  userWallet,
  membershipPlans,
  onOpenCheckout,
}) => {
  // Wizard State
  const [topic, setTopic] = useState('');
  const [audience, setAudience] = useState<PresentationAudience>('undergraduate-students');
  const [presentationType, setPresentationType] = useState<PresentationType>('seminar');
  const [languageLevel, setLanguageLevel] = useState<EnglishLanguageLevel>('standard');
  const [slidesCount, setSlidesCount] = useState<number>(10);
  const [detailLevel, setDetailLevel] = useState<LengthOption>('detailed');
  const [visualOptions, setVisualOptions] = useState<VisualContentType[]>(['diagrams', 'tables']);

  // Editor / Presenter State
  const [currentSlideIndex, setCurrentSlideIndex] = useState<number>(0);
  const [isPresenting, setIsPresenting] = useState<boolean>(false);
  const [showPresenterNotes, setShowPresenterNotes] = useState<boolean>(true);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);

  const slides: SlideItem[] = activeDocument?.slides || [];
  const currentSlide = slides[currentSlideIndex] || slides[0];

  // Pricing calculation
  const presentationPricing: DocumentPricingBreakdown = StudioService.calculatePrice({
    docType: 'seminar-presentation',
    pagesCount: 0,
    wordsCount: slidesCount * 120,
    slidesCount,
    visualOptions,
    lengthOption: detailLevel,
    pricingConfig,
    userWallet,
    membershipPlans,
  });

  const handleStartGeneration = () => {
    if (!topic.trim()) {
      setInlineNotice('Please enter a presentation topic before generating slides.');
      return;
    }
    setInlineNotice(null);

    onOpenCheckout({
      docType: 'seminar-presentation',
      topic,
      subject: 'Pharmaceutical Presentation',
      keywords: [],
      researchArea: 'Presentation',
      learningObjective: `Target audience: ${audience}`,
      languageLevel,
      explanationStyle: 'professional',
      visualOptions,
      lengthOption: detailLevel,
      targetWords: slidesCount * 120,
      targetPages: 0,
      targetSlides: slidesCount,
      audience,
      pricingBreakdown: presentationPricing,
      isPresentation: true,
      onVerified: async () => {
        setIsGenerating(true);
        const result = await StudioService.generatePresentationViaAPI({
          topic,
          audience,
          presentationType,
          languageLevel,
          slidesCount,
          visualOptions,
          detailLevel,
        });

        const newDoc: RxDocument = {
          id: `ppt-${Date.now()}`,
          userId: 'demo-student-1',
          userEmail: 'alex.student@rxscholar.edu',
          title: result.title || topic,
          docCategory: 'presentation',
          docType: 'seminar-presentation',
          topic,
          keywords: [],
          audience,
          languageLevel,
          explanationStyle: 'professional',
          visualOptions,
          lengthOption: detailLevel,
          targetWords: result.slides?.length * 120 || 1200,
          targetPages: 0,
          targetSlides: result.slides?.length || slidesCount,
          sections: [],
          slides: result.slides,
          rawMarkdownContent: '',
          visuals: [],
          pricingBreakdown: presentationPricing,
          paymentStatus: 'paid-verified',
          status: 'completed',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        StudioService.upsertDocument(newDoc);
        onSaveDocument(newDoc);
        setIsGenerating(false);
      },
    });
  };

  const handleUpdateCurrentSlide = (updatedFields: Partial<SlideItem>) => {
    if (!activeDocument || !slides.length) return;
    const updatedSlides = slides.map((s, idx) =>
      idx === currentSlideIndex ? { ...s, ...updatedFields } : s
    );
    const updatedDoc: RxDocument = {
      ...activeDocument,
      slides: updatedSlides,
      updatedAt: new Date().toISOString(),
    };
    onSaveDocument(updatedDoc);
  };

  const handleAddSlide = () => {
    if (!activeDocument) return;
    const newSlide: SlideItem = {
      id: `slide-${Date.now()}`,
      slideNumber: slides.length + 1,
      title: 'New Presentation Slide',
      subtitle: 'Slide Subtitle or Objective',
      bullets: [
        'First high-impact key takeaway point',
        'Mechanistic explanation or clinical evidence',
        'Guideline reference or therapeutic pearl',
      ],
      layoutType: 'bullet-visual',
      presenterNotes: 'Explain the core physiological implications to the audience clearly.',
    };
    const updatedSlides = [...slides, newSlide];
    onSaveDocument({
      ...activeDocument,
      slides: updatedSlides,
      targetSlides: updatedSlides.length,
      updatedAt: new Date().toISOString(),
    });
    setCurrentSlideIndex(updatedSlides.length - 1);
  };

  const handleDeleteSlide = (index: number) => {
    if (!activeDocument || slides.length <= 1) {
      setInlineNotice('A presentation deck must contain at least one slide.');
      return;
    }
    setInlineNotice(null);
    const updatedSlides = slides.filter((_, idx) => idx !== index);
    onSaveDocument({
      ...activeDocument,
      slides: updatedSlides,
      targetSlides: updatedSlides.length,
      updatedAt: new Date().toISOString(),
    });
    setCurrentSlideIndex(Math.max(0, index - 1));
  };

  const handleExportSlides = async () => {
    if (!activeDocument || !activeDocument.slides?.length) return;
    const deck: CustomPptDeck = {
      id: activeDocument.id,
      deckTitle: activeDocument.title || 'RxScholar Presentation',
      subtitle: activeDocument.subject || 'Academic & Clinical Presentation',
      topic: activeDocument.title || 'Pharmaceutical Sciences',
      audience: 'B.Pharm / Undergraduate',
      style: 'Academic Lecture',
      themeId: PPT_THEMES[0].id,
      accentColor: `#${PPT_THEMES[0].defaultAccent}`,
      fontChoice: 'sans',
      generatedAt: activeDocument.createdAt || new Date().toISOString(),
      slides: activeDocument.slides.map((s, idx) => ({
        id: s.id || `slide-${idx + 1}`,
        slideNumber: s.slideNumber || idx + 1,
        layout: idx === 0 ? 'title' : s.layoutType === 'table-comparison' ? 'two-column' : 'bullets',
        title: s.title,
        subtitle: s.subtitle || '',
        bullets: s.bullets || [],
        callout: s.keyTakeaway || '',
        speakerNotes: s.presenterNotes || '',
        visualSuggestion: (s as any).visualSuggestion || '',
      })),
    };
    await exportDeckToPptx(deck);
  };

  // ----------------------------------------------------
  // FULLSCREEN PRESENTER MODE VIEW
  // ----------------------------------------------------
  if (isPresenting && currentSlide) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col justify-between p-6 select-none animate-fade-in">
        {/* Top Control Bar */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-xs text-white">
              {currentSlideIndex + 1}
            </span>
            <div>
              <h3 className="font-bold text-sm text-white line-clamp-1">{activeDocument?.title}</h3>
              <p className="text-[11px] text-slate-400">
                Slide {currentSlideIndex + 1} of {slides.length}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowPresenterNotes(!showPresenterNotes)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                showPresenterNotes
                  ? 'bg-blue-600/30 border-blue-500 text-blue-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              🎤 Presenter Notes
            </button>
            <button
              onClick={() => setIsPresenting(false)}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
              title="Exit Fullscreen (Esc)"
            >
              <Minimize2 className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Slide Canvas */}
        <div className="flex-1 flex items-center justify-center my-6 max-w-5xl mx-auto w-full">
          <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/80 border border-slate-800 rounded-3xl p-10 w-full shadow-2xl space-y-6">
            <div className="space-y-1">
              <span className="text-[11px] font-mono uppercase tracking-widest text-blue-400 font-semibold">
                RxScholar Clinical Slide
              </span>
              <h1 className="text-3xl font-bold text-white font-serif tracking-tight">
                {currentSlide.title}
              </h1>
              {currentSlide.subtitle && (
                <p className="text-base text-slate-300 font-light">{currentSlide.subtitle}</p>
              )}
            </div>

            <div className="space-y-3 pt-2">
              {currentSlide.bullets.map((b, i) => (
                <div key={i} className="flex items-start gap-3 text-sm text-slate-200 leading-relaxed">
                  <div className="w-2 h-2 rounded-full bg-blue-500 mt-2 shrink-0 shadow-xs shadow-blue-400" />
                  <span>{b}</span>
                </div>
              ))}
            </div>

            {currentSlide.keyTakeaway && (
              <div className="bg-blue-950/60 border border-blue-800/60 rounded-xl p-4 text-xs text-blue-200">
                <strong>Key Clinical Takeaway:</strong> {currentSlide.keyTakeaway}
              </div>
            )}
          </div>
        </div>

        {/* Presenter Notes Drawer (Optional) */}
        {showPresenterNotes && currentSlide.presenterNotes && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 max-w-4xl mx-auto w-full mb-4 text-xs text-slate-300 space-y-1">
            <div className="font-bold text-amber-400 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
              <span>🎤 Speaker Script & Clinical Prompts:</span>
            </div>
            <p className="leading-relaxed italic">{currentSlide.presenterNotes}</p>
          </div>
        )}

        {/* Bottom Navigation */}
        <div className="flex items-center justify-between border-t border-slate-800 pt-3">
          <button
            disabled={currentSlideIndex === 0}
            onClick={() => setCurrentSlideIndex((prev) => Math.max(0, prev - 1))}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>

          {/* Slide dots */}
          <div className="flex items-center gap-1.5 max-w-md overflow-x-auto py-1">
            {slides.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrentSlideIndex(i)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  i === currentSlideIndex ? 'w-6 bg-blue-500' : 'w-2 bg-slate-700 hover:bg-slate-500'
                }`}
              />
            ))}
          </div>

          <button
            disabled={currentSlideIndex === slides.length - 1}
            onClick={() => setCurrentSlideIndex((prev) => Math.min(slides.length - 1, prev + 1))}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-30 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition"
          >
            <span>Next Slide</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // GENERATOR WIZARD / SLIDE DECK WORKSPACE
  // ----------------------------------------------------
  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {inlineNotice && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between">
          <span>{inlineNotice}</span>
          <button
            type="button"
            onClick={() => setInlineNotice(null)}
            className="font-bold px-2 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white p-6 rounded-2xl border border-slate-800 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-400 uppercase tracking-wider mb-1">
            <Presentation className="w-4 h-4" />
            <span>AI PowerPoint & Presentation Studio</span>
          </div>
          <h2 className="text-xl font-bold text-white font-serif">
            {activeDocument?.title || 'Academic & Research Presentation Deck Generator'}
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            Generate lecture slides, seminar presentations, defense decks, and conference talks with presenter notes.
          </p>
        </div>

        {slides.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPresenting(true)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md transition flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>Launch Live Presenter</span>
            </button>
            <button
              onClick={handleExportSlides}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 transition cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
              title="Download PowerPoint (.pptx)"
            >
              <FileDown className="w-4 h-4" />
              <span>Export .PPTX</span>
            </button>
          </div>
        )}
      </div>

      {slides.length === 0 ? (
        /* WIZARD VIEW: Generate new PPT */
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs max-w-3xl mx-auto space-y-6">
          <div>
            <h3 className="text-lg font-bold text-slate-900 font-serif">
              Configure Presentation Deck
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Specify your lecture or seminar parameters to generate a complete slide deck.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Presentation Topic / Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Next-Generation Targeted Monoclonal Antibodies in Solid Oncology"
                className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Target Audience</label>
                <select
                  value={audience}
                  onChange={(e) => setAudience(e.target.value as PresentationAudience)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-hidden focus:border-blue-500 bg-white"
                >
                  <option value="undergraduate-students">Undergraduate Students (B.Pharm)</option>
                  <option value="postgraduate-researchers">Postgraduate Researchers (M.Pharm / PhD)</option>
                  <option value="faculty-evaluators">Faculty & Academic Evaluators</option>
                  <option value="conference-delegates">Conference Delegates & Scholars</option>
                  <option value="clinical-practitioners">Clinical Pharmacists & Physicians</option>
                  <option value="industry-professionals">Industrial R&D & Formulation Scientists</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Presentation Type</label>
                <select
                  value={presentationType}
                  onChange={(e) => setPresentationType(e.target.value as PresentationType)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-hidden focus:border-blue-500 bg-white"
                >
                  <option value="seminar">Departmental Seminar</option>
                  <option value="academic">Collegiate Lecture</option>
                  <option value="research">Lab Meeting & Thesis Defense</option>
                  <option value="conference">Conference Presentation</option>
                  <option value="educational">Workshop Masterclass</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Number of Slides:</span>
                  <span className="font-bold text-blue-600">{slidesCount} Slides</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={30}
                  value={slidesCount}
                  onChange={(e) => setSlidesCount(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
                <span className="text-[10px] text-slate-500 block mt-1">
                  Base Price: ₹{pricingConfig.basePricePerSlide}/slide
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Language Level</label>
                <select
                  value={languageLevel}
                  onChange={(e) => setLanguageLevel(e.target.value as EnglishLanguageLevel)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-hidden focus:border-blue-500 bg-white"
                >
                  <option value="simple">Simple English (Beginner)</option>
                  <option value="standard">Standard Academic (Collegiate)</option>
                  <option value="advanced">Advanced Academic (Scholarly)</option>
                  <option value="expert">Expert / Technical (Specialist)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Pricing Preview Box */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
            <div>
              <span className="font-bold text-slate-700">Estimated Total Cost:</span>
              <div className="text-xl font-bold text-blue-600 font-serif">
                {presentationPricing.isCoveredByMembership
                  ? 'FREE (Covered by Plan)'
                  : `₹${presentationPricing.finalPriceINR.toFixed(2)} INR`}
              </div>
            </div>

            <button
              type="button"
              disabled={isGenerating}
              onClick={handleStartGeneration}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-blue-600/20 transition flex items-center gap-2 cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Synthesizing Slides...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Presentation Deck</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        /* SLIDE DECK WORKSPACE & EDITOR */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Slide Thumbnails */}
          <div className="lg:col-span-4 space-y-3">
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Slides ({slides.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddSlide}
                  className="text-[11px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Slide</span>
                </button>
              </div>

              <div className="space-y-2 max-h-[550px] overflow-y-auto pr-1">
                {slides.map((s, idx) => {
                  const isSelected = idx === currentSlideIndex;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setCurrentSlideIndex(idx)}
                      className={`w-full p-3 rounded-xl border text-left transition flex items-start gap-2.5 cursor-pointer ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/50 text-blue-900 font-bold ring-1 ring-blue-500/30'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-md bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold truncate">{s.title}</div>
                        <div className="text-[10px] text-slate-500 truncate mt-0.5">
                          {s.bullets[0] || 'Empty slide'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Slide Editor */}
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">
                  Editing Slide #{currentSlideIndex + 1}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDeleteSlide(currentSlideIndex)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                    title="Delete Slide"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Slide Title & Subtitle */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Slide Title
                  </label>
                  <input
                    type="text"
                    value={currentSlide.title}
                    onChange={(e) => handleUpdateCurrentSlide({ title: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-bold border border-slate-300 rounded-xl focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Slide Subtitle
                  </label>
                  <input
                    type="text"
                    value={currentSlide.subtitle || ''}
                    onChange={(e) => handleUpdateCurrentSlide({ subtitle: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Bullet Points */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  Key Bullet Points (1 per line)
                </label>
                <textarea
                  rows={5}
                  value={currentSlide.bullets.join('\n')}
                  onChange={(e) =>
                    handleUpdateCurrentSlide({
                      bullets: e.target.value.split('\n').filter(Boolean),
                    })
                  }
                  className="w-full p-3 text-xs font-mono border border-slate-300 rounded-xl focus:outline-hidden focus:border-blue-500"
                />
              </div>

              {/* Presenter Notes */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 text-amber-700">
                  <span>🎤 Presenter Speaking Script / Notes</span>
                </label>
                <textarea
                  rows={3}
                  value={currentSlide.presenterNotes || ''}
                  onChange={(e) => handleUpdateCurrentSlide({ presenterNotes: e.target.value })}
                  placeholder="Notes for the speaker during live presentation..."
                  className="w-full p-3 text-xs bg-amber-50/40 border border-amber-200 rounded-xl focus:outline-hidden focus:border-amber-400 text-amber-900"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
