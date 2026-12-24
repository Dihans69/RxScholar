import React, { useState } from 'react';
import { ResearchSkillTutorial } from '../../types';
import { RESEARCH_SKILLS_TUTORIALS } from '../../data/researchAcademyData';
import {
  Award,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  ArrowRight,
  ChevronRight,
  ListChecks,
  FileText,
  Clock,
  Play,
  RotateCcw,
} from 'lucide-react';

export const ResearchSkillsCenterView: React.FC = () => {
  const [selectedSkillId, setSelectedSkillId] = useState<string>(RESEARCH_SKILLS_TUTORIALS[0].id);
  const [activeTab, setActiveTab] = useState<'learn' | 'example' | 'practice' | 'quiz' | 'checklist'>('learn');

  // Quiz interactive state
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [showQuizResults, setShowQuizResults] = useState(false);

  const activeSkill = RESEARCH_SKILLS_TUTORIALS.find((s) => s.id === selectedSkillId) || RESEARCH_SKILLS_TUTORIALS[0];

  const handleSelectOption = (qIdx: number, optIdx: number) => {
    if (showQuizResults) return;
    setSelectedAnswers({
      ...selectedAnswers,
      [qIdx]: optIdx,
    });
  };

  const calculateScore = () => {
    let score = 0;
    activeSkill.quiz.forEach((q, idx) => {
      const correct = q.correctIndex !== undefined ? q.correctIndex : q.correctAnswer;
      if (selectedAnswers[idx] === correct) {
        score++;
      }
    });
    return score;
  };

  const handleResetQuiz = () => {
    setSelectedAnswers({});
    setShowQuizResults(false);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-purple-950 text-white rounded-2xl p-6 shadow-xl border border-indigo-900/40">
        <div className="max-w-4xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold">
            <Award className="w-3.5 h-3.5" />
            <span>Master Essential Methodologies</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Pharmaceutical Research Skills & Masterclasses
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Step-by-step masterclasses covering advanced literature search strategies, biostatistical analysis, scientific manuscript writing, ethical protocols, and peer-review rebuttal.
          </p>
        </div>
      </div>

      {/* Grid: Left Skill Selector & Right Interactive Player */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Skills List (4 cols) */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 h-[700px] overflow-y-auto custom-scrollbar shadow-xs">
          <div className="font-bold text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wider px-2 py-1">
            Available Masterclasses ({RESEARCH_SKILLS_TUTORIALS.length})
          </div>

          {RESEARCH_SKILLS_TUTORIALS.map((skill) => {
            const isSelected = skill.id === selectedSkillId;
            return (
              <button
                key={skill.id}
                onClick={() => {
                  setSelectedSkillId(skill.id);
                  setActiveTab('learn');
                  handleResetQuiz();
                }}
                className={`w-full p-3 rounded-xl border text-left transition flex items-start justify-between gap-3 ${
                  isSelected
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 shadow-xs ring-1 ring-indigo-500/30'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-200">
                      {skill.category}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      ⏱ {skill.estimatedMinutes} min
                    </span>
                  </div>
                  <h3 className="font-bold text-xs text-slate-900 dark:text-slate-100">
                    {skill.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 line-clamp-1">
                    {skill.summary}
                  </p>
                </div>
                <ChevronRight className={`w-4 h-4 mt-1 ${isSelected ? 'text-indigo-600' : 'text-slate-300'}`} />
              </button>
            );
          })}
        </div>

        {/* Right Active Skill Interactive Player (8 cols) */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6 shadow-xs flex flex-col justify-between">
          <div className="space-y-6">
            {/* Active Skill Header */}
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4 space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                  {activeSkill.category}
                </span>
                <span className="text-xs text-slate-500 font-mono">
                  ⏱ {activeSkill.estimatedMinutes} Minutes
                </span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                {activeSkill.title}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {activeSkill.summary}
              </p>
            </div>

            {/* Step Navigation Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto custom-scrollbar">
              <button
                onClick={() => setActiveTab('learn')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'learn'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>1. Learn Guide</span>
              </button>
              <button
                onClick={() => setActiveTab('example')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'example'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>2. Pharmaceutical Example</span>
              </button>
              <button
                onClick={() => setActiveTab('practice')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'practice'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <Play className="w-3.5 h-3.5" />
                <span>3. Practice Task</span>
              </button>
              <button
                onClick={() => setActiveTab('quiz')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'quiz'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>4. Knowledge Quiz ({activeSkill.quiz.length})</span>
              </button>
              <button
                onClick={() => setActiveTab('checklist')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'checklist'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" />
                <span>5. Checklist</span>
              </button>
            </div>

            {/* Tab 1: Learn Guide */}
            {activeTab === 'learn' && (
              <div className="space-y-4">
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line font-normal">
                  {activeSkill.learnContent}
                </div>
              </div>
            )}

            {/* Tab 2: Example */}
            {activeTab === 'example' && (
              <div className="space-y-4">
                <div className="p-5 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 space-y-2">
                  <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200 block">
                    Real-World Implementation Case:
                  </span>
                  <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line font-serif">
                    {activeSkill.realWorldExample || activeSkill.example || 'Example case is documented in standard operating procedures.'}
                  </p>
                </div>
              </div>
            )}

            {/* Tab 3: Practice */}
            {activeTab === 'practice' && (
              <div className="space-y-4">
                <div className="p-5 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 space-y-3">
                  <span className="text-xs font-bold text-purple-900 dark:text-purple-200 block">
                    Interactive Hands-On Assignment:
                  </span>
                  <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                    {activeSkill.practiceExercise}
                  </p>
                </div>
              </div>
            )}

            {/* Tab 4: Knowledge Quiz */}
            {activeTab === 'quiz' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Test your mastery of {activeSkill.title}:
                  </span>
                  {showQuizResults && (
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-indigo-100 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-200">
                      Score: {calculateScore()} / {activeSkill.quiz.length} Correct
                    </span>
                  )}
                </div>

                <div className="space-y-4">
                  {activeSkill.quiz.map((q, qIdx) => {
                    const chosen = selectedAnswers[qIdx];
                    const correctVal = q.correctIndex !== undefined ? q.correctIndex : q.correctAnswer;
                    const isCorrect = chosen === correctVal;

                    return (
                      <div
                        key={qIdx}
                        className="p-4 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-3"
                      >
                        <h4 className="font-bold text-xs text-slate-900 dark:text-slate-100">
                          {qIdx + 1}. {q.question}
                        </h4>

                        <div className="space-y-1.5">
                          {q.options.map((opt, optIdx) => {
                            const isThisOptionChosen = chosen === optIdx;
                            const isThisCorrect = optIdx === correctVal;

                            let optStyle = 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300';
                            if (showQuizResults) {
                              if (isThisCorrect) {
                                optStyle = 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-300 font-bold';
                              } else if (isThisOptionChosen && !isCorrect) {
                                optStyle = 'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-900 dark:text-rose-300';
                              }
                            } else if (isThisOptionChosen) {
                              optStyle = 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 text-indigo-900 dark:text-indigo-200 font-semibold';
                            }

                            return (
                              <button
                                key={optIdx}
                                onClick={() => handleSelectOption(qIdx, optIdx)}
                                className={`w-full p-2.5 rounded-lg border text-left text-xs transition flex items-center justify-between gap-2 ${optStyle}`}
                              >
                                <span>{opt}</span>
                                {showQuizResults && isThisCorrect && (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {showQuizResults && (
                          <div className="p-3 rounded-lg bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 text-[11px] text-blue-900 dark:text-blue-200">
                            <strong>Rationale:</strong> {q.rationale || q.explanation || ''}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    onClick={handleResetQuiz}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Quiz</span>
                  </button>

                  {!showQuizResults ? (
                    <button
                      onClick={() => setShowQuizResults(true)}
                      disabled={Object.keys(selectedAnswers).length < activeSkill.quiz.length}
                      className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50 transition shadow-xs"
                    >
                      Submit Answers
                    </button>
                  ) : (
                    <button
                      onClick={() => setActiveTab('checklist')}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs"
                    >
                      Continue to Checklist
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Tab 5: Checklist */}
            {activeTab === 'checklist' && (
              <div className="space-y-4">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                  Mastery Verification Checklist:
                </span>
                <div className="space-y-2">
                  {(activeSkill.checklist || activeSkill.keyChecklist || []).map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
