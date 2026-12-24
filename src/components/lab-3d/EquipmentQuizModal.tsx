import React, { useState } from 'react';
import { EquipmentItem3D, EquipmentQuizQuestion } from '../../types/equipment3d';
import {
  X,
  Award,
  CheckCircle2,
  XCircle,
  HelpCircle,
  RotateCcw,
  ChevronRight,
  BookOpen,
} from 'lucide-react';

interface EquipmentQuizModalProps {
  equipment: EquipmentItem3D;
  isOpen: boolean;
  onClose: () => void;
  onQuizCompleted?: (equipmentId: string, score: number, total: number) => void;
}

export const EquipmentQuizModal: React.FC<EquipmentQuizModalProps> = ({
  equipment,
  isOpen,
  onClose,
  onQuizCompleted,
}) => {
  const [quizTab, setQuizTab] = useState<'mcq' | 'short' | 'viva'>('mcq');
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  if (!isOpen) return null;

  const questions: EquipmentQuizQuestion[] = equipment.quiz || [];
  const currentQuestion = questions[currentQIndex];

  const handleSelectOption = (idx: number) => {
    if (hasSubmitted) return;
    setSelectedAnswer(idx);
  };

  const handleSubmitAnswer = () => {
    if (selectedAnswer === null || !currentQuestion) return;
    setHasSubmitted(true);
    if (selectedAnswer === currentQuestion.correctIndex) {
      setScore((s) => s + 1);
    }
  };

  const handleNext = () => {
    if (currentQIndex < questions.length - 1) {
      setCurrentQIndex((q) => q + 1);
      setSelectedAnswer(null);
      setHasSubmitted(false);
    } else {
      setIsCompleted(true);
      onQuizCompleted?.(equipment.id, score, questions.length);
    }
  };

  const handleRestart = () => {
    setCurrentQIndex(0);
    setSelectedAnswer(null);
    setHasSubmitted(false);
    setScore(0);
    setIsCompleted(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* MODAL HEADER */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-2 text-sky-400">
            <Award className="w-5 h-5" />
            <h3 className="font-bold text-slate-100 text-sm">
              Competency Assessment: {equipment.name}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ASSESSMENT MODE TABS */}
        <div className="flex border-b border-slate-800 bg-slate-950/60 text-xs font-semibold">
          {[
            { id: 'mcq', label: `MCQ Quiz (${questions.length})` },
            { id: 'short', label: 'Short Answer' },
            { id: 'viva', label: 'Viva Voce' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setQuizTab(t.id as any)}
              className={`flex-1 py-2.5 border-b-2 transition-colors ${
                quizTab === t.id ? 'border-sky-500 text-sky-400 bg-sky-500/10' : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* CONTENT BODY */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {quizTab === 'short' ? (
            <div className="space-y-3 text-xs">
              {(equipment.shortAnswerQuestions && equipment.shortAnswerQuestions.length > 0
                ? equipment.shortAnswerQuestions
                : [
                    {
                      id: `${equipment.id}-sa-1`,
                      question: `Describe the working mechanism of ${equipment.name} and identify its main product-contact Material of Construction.`,
                      sampleAnswer: `${equipment.workingPrincipleSummary} Typical primary contact MOC: ${equipment.components[0]?.material || 'Stainless Steel 316L / Borosilicate Glass 3.3'}.`,
                    },
                  ]
              ).map((sa) => (
                <div key={sa.id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <p className="font-semibold text-slate-100">{sa.question}</p>
                  <button
                    onClick={() => setRevealedIds((p) => ({ ...p, [sa.id]: !p[sa.id] }))}
                    className="text-sky-400 font-semibold hover:underline"
                  >
                    {revealedIds[sa.id] ? 'Hide Model Answer' : 'Show Model Answer'}
                  </button>
                  {revealedIds[sa.id] && (
                    <p className="text-emerald-300 bg-emerald-950/25 p-2.5 rounded-lg border border-emerald-800/40">
                      {sa.sampleAnswer}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : quizTab === 'viva' ? (
            <div className="space-y-3 text-xs">
              {(equipment.vivaQuestions && equipment.vivaQuestions.length > 0
                ? equipment.vivaQuestions
                : [
                    {
                      id: `${equipment.id}-viva-default`,
                      question: `What are the critical process parameters (CPPs) and operator safety interlocks on ${equipment.name}?`,
                      expectedKeyPoints: [
                        equipment.comparisonSpecs.criticalParameters,
                        equipment.components[0]?.safety || 'Verify electrical, pressure, and guard interlocks prior to run.',
                      ],
                      difficulty: 'B.Pharm',
                    },
                  ]
              ).map((vq) => (
                <div key={vq.id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-slate-100">{vq.question}</p>
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono text-[10px] shrink-0">
                      {vq.difficulty}
                    </span>
                  </div>
                  <button
                    onClick={() => setRevealedIds((p) => ({ ...p, [vq.id]: !p[vq.id] }))}
                    className="text-sky-400 font-semibold hover:underline"
                  >
                    {revealedIds[vq.id] ? 'Hide Expected Viva Points' : 'Reveal Expected Viva Points'}
                  </button>
                  {revealedIds[vq.id] && (
                    <ul className="list-disc list-inside text-emerald-300 space-y-1">
                      {vq.expectedKeyPoints.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          ) : questions.length === 0 ? (
            <div className="text-center py-8 text-slate-400 space-y-2">
              <HelpCircle className="w-10 h-10 mx-auto text-slate-600" />
              <p>No quiz questions available for this apparatus yet.</p>
            </div>
          ) : isCompleted ? (
            /* COMPLETION VIEW */
            <div className="text-center py-6 space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-sky-500/20 text-sky-400 flex items-center justify-center mx-auto border border-sky-500/30">
                <Award className="w-8 h-8" />
              </div>

              <div>
                <h4 className="text-lg font-bold text-slate-100">Assessment Complete!</h4>
                <p className="text-sm text-slate-400 mt-1">
                  You scored <span className="text-sky-400 font-bold">{score}</span> out of{' '}
                  <span className="font-bold">{questions.length}</span> ({Math.round((score / questions.length) * 100)}%)
                </p>
              </div>

              <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 text-left text-xs text-slate-300 space-y-1">
                <p className="font-semibold text-sky-400 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  Continuous Quality Improvement
                </p>
                <p>
                  Review the 3D working principle animation and component technical specs to reinforce your mastery of GMP pharmaceutical engineering.
                </p>
              </div>

              <div className="flex justify-center gap-3 pt-2">
                <button
                  onClick={handleRestart}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  Retake Quiz
                </button>
                <button
                  onClick={onClose}
                  className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            /* ACTIVE QUESTION VIEW */
            <div className="space-y-5">
              {/* Question Progress Tracker */}
              <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800 pb-2">
                <span>
                  Question <strong className="text-slate-200">{currentQIndex + 1}</strong> of{' '}
                  {questions.length}
                </span>
                <span className="font-mono text-sky-400 font-semibold">
                  Score: {score}/{questions.length}
                </span>
              </div>

              <h4 className="text-sm font-semibold text-slate-100 leading-snug">
                {currentQuestion.question}
              </h4>

              {/* Options */}
              <div className="space-y-2.5">
                {currentQuestion.options.map((option, idx) => {
                  const isSelected = selectedAnswer === idx;
                  const isCorrect = idx === currentQuestion.correctIndex;

                  let btnStyle = 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-700';
                  if (isSelected && !hasSubmitted) {
                    btnStyle = 'bg-sky-950/40 border-sky-500 text-sky-200';
                  } else if (hasSubmitted) {
                    if (isCorrect) {
                      btnStyle = 'bg-emerald-950/40 border-emerald-500 text-emerald-200 font-semibold';
                    } else if (isSelected && !isCorrect) {
                      btnStyle = 'bg-rose-950/40 border-rose-500 text-rose-200';
                    } else {
                      btnStyle = 'opacity-40 border-slate-800 text-slate-500';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      onClick={() => handleSelectOption(idx)}
                      disabled={hasSubmitted}
                      className={`w-full text-left p-3.5 rounded-xl border text-xs transition-all flex items-center justify-between gap-3 ${btnStyle}`}
                    >
                      <span>{option}</span>
                      {hasSubmitted && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      )}
                      {hasSubmitted && isSelected && !isCorrect && (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Feedback & Explanation */}
              {hasSubmitted && (
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-1.5 animate-in fade-in duration-200">
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    {selectedAnswer === currentQuestion.correctIndex ? (
                      <span className="text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Correct Answer!
                      </span>
                    ) : (
                      <span className="text-rose-400 flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" /> Incorrect
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {currentQuestion.explanation}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* MODAL FOOTER */}
        {!isCompleted && questions.length > 0 && (
          <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/50 flex justify-end gap-3">
            {!hasSubmitted ? (
              <button
                onClick={handleSubmitAnswer}
                disabled={selectedAnswer === null}
                className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-semibold transition-colors"
              >
                Submit Answer
              </button>
            ) : (
              <button
                onClick={handleNext}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors"
              >
                <span>{currentQIndex < questions.length - 1 ? 'Next Question' : 'Finish Assessment'}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
