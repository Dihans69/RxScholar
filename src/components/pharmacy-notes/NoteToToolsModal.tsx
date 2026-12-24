import React, { useState } from 'react';
import {
  X,
  Sparkles,
  HelpCircle,
  Layers,
  Presentation,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Copy,
  Download,
  Check,
  BookOpen,
} from 'lucide-react';

interface NoteToToolsModalProps {
  isOpen: boolean;
  onClose: () => void;
  toolType: 'mcqs' | 'flashcards' | 'presentation' | 'summary';
  noteTitle: string;
  data: any;
  onExportToStudio?: (docType: string, content: string) => void;
}

export const NoteToToolsModal: React.FC<NoteToToolsModalProps> = ({
  isOpen,
  onClose,
  toolType,
  noteTitle,
  data,
  onExportToStudio,
}) => {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [revealedAnswers, setRevealedAnswers] = useState<Record<number, boolean>>({});
  const [activeCardIndex, setActiveCardIndex] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);

  if (!isOpen) return null;

  const mcqs = data?.mcqs || [];
  const flashcards = data?.flashcards || [];
  const slides = data?.slides || [];

  const handleSelectOption = (qIdx: number, optionId: string) => {
    setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optionId }));
    setRevealedAnswers((prev) => ({ ...prev, [qIdx]: true }));
  };

  const handleCopyContent = () => {
    const textToCopy = JSON.stringify(data, null, 2);
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400">
              {toolType === 'mcqs' && <HelpCircle className="w-5 h-5" />}
              {toolType === 'flashcards' && <Layers className="w-5 h-5" />}
              {toolType === 'presentation' && <Presentation className="w-5 h-5" />}
              {toolType === 'summary' && <BookOpen className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                {toolType === 'mcqs' && 'GPAT / University Practice MCQs'}
                {toolType === 'flashcards' && 'Active Recall Flashcard Deck'}
                {toolType === 'presentation' && 'Academic Presentation Slide Deck'}
                {toolType === 'summary' && 'High-Yield Quick Revision Summary'}
              </h3>
              <p className="text-xs text-slate-400 truncate max-w-md">{noteTitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyContent}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition-all"
              title="Copy to Clipboard"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* ==================================================== */}
          {/* TOOL 1: MCQs */}
          {/* ==================================================== */}
          {toolType === 'mcqs' && (
            <div className="space-y-6">
              <div className="text-xs text-slate-400 bg-slate-950/60 p-3 rounded-xl border border-slate-800 flex items-center justify-between">
                <span>Select an answer to test your recall with instant rationales.</span>
                <span className="font-semibold text-teal-400">{mcqs.length} Questions</span>
              </div>

              {mcqs.map((q: any, qIdx: number) => {
                const selectedOpt = selectedAnswers[qIdx];
                const isRevealed = revealedAnswers[qIdx];
                const isCorrect = selectedOpt === q.correctOptionId;

                return (
                  <div
                    key={qIdx}
                    className="bg-slate-950/60 border border-slate-800 rounded-xl p-5 space-y-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-lg bg-teal-500/20 text-teal-300 font-bold text-xs flex items-center justify-center shrink-0">
                        {qIdx + 1}
                      </span>
                      <h4 className="text-sm font-semibold text-white leading-relaxed">
                        {q.question}
                      </h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                      {q.options?.map((opt: any) => {
                        const isThisSelected = selectedOpt === opt.id;
                        const isThisCorrect = opt.id === q.correctOptionId;

                        let optClasses =
                          'bg-slate-900 border-slate-800 text-slate-300 hover:border-teal-500/40';

                        if (isRevealed) {
                          if (isThisCorrect) {
                            optClasses =
                              'bg-emerald-950/40 border-emerald-500 text-emerald-200 ring-1 ring-emerald-500';
                          } else if (isThisSelected && !isThisCorrect) {
                            optClasses =
                              'bg-rose-950/40 border-rose-500 text-rose-300 ring-1 ring-rose-500';
                          }
                        }

                        return (
                          <button
                            key={opt.id}
                            onClick={() => handleSelectOption(qIdx, opt.id)}
                            className={`p-3 rounded-xl border text-left text-xs font-medium transition-all flex items-center justify-between ${optClasses}`}
                          >
                            <span>
                              <strong className="uppercase mr-2 text-slate-400">
                                {opt.id}.
                              </strong>
                              {opt.text}
                            </span>
                            {isRevealed && isThisCorrect && (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            )}
                            {isRevealed && isThisSelected && !isThisCorrect && (
                              <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {isRevealed && (
                      <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl text-xs space-y-1">
                        <div className="font-bold text-teal-300 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Scientific Rationale (Correct: Option {q.correctOptionId?.toUpperCase()}):
                        </div>
                        <p className="text-slate-300 leading-relaxed">{q.explanation}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ==================================================== */}
          {/* TOOL 2: FLASHCARDS */}
          {/* ==================================================== */}
          {toolType === 'flashcards' && flashcards.length > 0 && (
            <div className="space-y-6 max-w-xl mx-auto">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Card {activeCardIndex + 1} of {flashcards.length}</span>
                <span className="font-semibold text-teal-400">
                  {flashcards[activeCardIndex]?.category || 'Pharmacology'}
                </span>
              </div>

              {/* 3D Flip Card */}
              <div
                onClick={() => setIsFlipped(!isFlipped)}
                className="cursor-pointer min-h-[260px] bg-gradient-to-br from-slate-900 to-slate-950 border-2 border-teal-500/30 rounded-2xl p-8 flex flex-col justify-between shadow-2xl hover:border-teal-500/60 transition-all text-center relative overflow-hidden"
              >
                <div className="flex justify-between items-center text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                  <span>RxScholar Active Recall</span>
                  <span className="flex items-center gap-1 text-teal-400">
                    <RotateCw className="w-3 h-3" /> Click to Flip
                  </span>
                </div>

                <div className="my-auto py-4">
                  {!isFlipped ? (
                    <div className="text-lg font-bold text-white leading-relaxed">
                      {flashcards[activeCardIndex]?.front}
                    </div>
                  ) : (
                    <div className="text-sm font-medium text-emerald-200 leading-relaxed bg-emerald-950/20 p-4 rounded-xl border border-emerald-500/30">
                      {flashcards[activeCardIndex]?.back}
                    </div>
                  )}
                </div>

                <div className="text-xs text-slate-500">
                  {!isFlipped ? '❓ Tap to reveal answer' : '💡 Tap to view question'}
                </div>
              </div>

              {/* Card Controls */}
              <div className="flex items-center justify-between gap-4">
                <button
                  onClick={() => {
                    setActiveCardIndex((prev) => Math.max(0, prev - 1));
                    setIsFlipped(false);
                  }}
                  disabled={activeCardIndex === 0}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 text-xs font-semibold flex items-center gap-1.5 transition-all"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </button>

                <button
                  onClick={() => setIsFlipped(!isFlipped)}
                  className="px-4 py-2 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 text-teal-300 text-xs font-bold border border-teal-500/30 transition-all flex items-center gap-1"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Flip Card
                </button>

                <button
                  onClick={() => {
                    setActiveCardIndex((prev) => Math.min(flashcards.length - 1, prev + 1));
                    setIsFlipped(false);
                  }}
                  disabled={activeCardIndex === flashcards.length - 1}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 text-xs font-semibold flex items-center gap-1.5 transition-all"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TOOL 3: PRESENTATION SLIDES */}
          {/* ==================================================== */}
          {toolType === 'presentation' && slides.length > 0 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Slide {activeSlideIndex + 1} of {slides.length}</span>
                <div className="flex gap-2">
                  {slides.map((_: any, idx: number) => (
                    <button
                      key={idx}
                      onClick={() => setActiveSlideIndex(idx)}
                      className={`w-3 h-3 rounded-full transition-all ${
                        activeSlideIndex === idx ? 'bg-teal-500' : 'bg-slate-800 hover:bg-slate-700'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Active Slide Canvas */}
              <div className="bg-slate-950 border-2 border-slate-800 rounded-2xl p-8 min-h-[320px] flex flex-col justify-between shadow-2xl">
                <div>
                  <h3 className="text-xl font-bold text-teal-300 mb-6 pb-3 border-b border-slate-800">
                    {slides[activeSlideIndex]?.title}
                  </h3>
                  <ul className="space-y-3">
                    {slides[activeSlideIndex]?.bullets?.map((b: string, bIdx: number) => (
                      <li key={bIdx} className="text-sm text-slate-200 flex items-start gap-2.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-teal-400 mt-2 shrink-0" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {slides[activeSlideIndex]?.visualDescription && (
                  <div className="mt-6 p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400 flex items-center gap-2">
                    <span className="font-semibold text-teal-400">Visual layout:</span>
                    <span>{slides[activeSlideIndex].visualDescription}</span>
                  </div>
                )}
              </div>

              {/* Speaker Notes */}
              {slides[activeSlideIndex]?.speakerNotes && (
                <div className="bg-slate-950/80 border border-slate-800 p-4 rounded-xl space-y-1">
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    🎙️ Speaker Notes:
                  </div>
                  <p className="text-xs text-slate-300 italic">
                    "{slides[activeSlideIndex].speakerNotes}"
                  </p>
                </div>
              )}

              {/* Slide Navigation */}
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setActiveSlideIndex((prev) => Math.max(0, prev - 1))}
                  disabled={activeSlideIndex === 0}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 text-xs font-semibold flex items-center gap-1.5"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous Slide
                </button>
                <button
                  onClick={() =>
                    setActiveSlideIndex((prev) => Math.min(slides.length - 1, prev + 1))
                  }
                  disabled={activeSlideIndex === slides.length - 1}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 text-xs font-semibold flex items-center gap-1.5"
                >
                  Next Slide
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TOOL 4: SUMMARY */}
          {/* ==================================================== */}
          {toolType === 'summary' && (
            <div className="bg-slate-950/80 border border-slate-800 p-6 rounded-2xl space-y-4">
              <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap font-sans">
                {typeof data === 'string' ? data : data?.resultText || 'Summary generated.'}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950 flex items-center justify-between">
          <span className="text-xs text-slate-500">
            RxScholar AI Integrated Learning System
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs transition-all"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
