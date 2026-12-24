import React, { useState, useEffect } from 'react';
import {
  EquipmentComponent3D,
  EquipmentItem3D,
  LearningMode,
  VisualizationMode,
} from '../../types/equipment3d';
import {
  BookOpen,
  Crosshair,
  FlaskConical,
  Wrench,
  Play,
  Award,
  Zap,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';

interface LearningModesWorkspaceProps {
  equipment: EquipmentItem3D;
  learningMode: LearningMode;
  onChangeLearningMode: (mode: LearningMode) => void;
  onChangeViewerMode: (mode: VisualizationMode) => void;
  lastClickedComponent: EquipmentComponent3D | null;
  onOpenQuizModal: () => void;
  onOpenPracticalLab: () => void;
  themeMode?: 'dark' | 'light';
}

const MODE_TABS: { id: LearningMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'learn', label: 'Learn Mode', icon: BookOpen },
  { id: 'identification', label: 'Identify Part', icon: Crosshair },
  { id: 'practical', label: 'Practical Mode', icon: FlaskConical },
  { id: 'assembly', label: 'Assembly Mode', icon: Wrench },
  { id: 'principle', label: 'Principle Mode', icon: Play },
  { id: 'exam', label: 'Exam & Viva', icon: Award },
  { id: 'revision', label: 'Rapid Revision', icon: Zap },
];

export const LearningModesWorkspace: React.FC<LearningModesWorkspaceProps> = ({
  equipment,
  learningMode,
  onChangeLearningMode,
  onChangeViewerMode,
  lastClickedComponent,
  onOpenQuizModal,
  onOpenPracticalLab,
  themeMode = 'dark',
}) => {
  const [targetIdx, setTargetIdx] = useState(0);
  const [identFeedback, setIdentFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [identScore, setIdentScore] = useState({ hits: 0, attempts: 0 });
  const [checkedPrepSteps, setCheckedPrepSteps] = useState<number[]>([]);
  const [activeVivaReveal, setActiveVivaReveal] = useState<Record<string, boolean>>({});

  const targetComp = equipment.components[targetIdx % Math.max(1, equipment.components.length)];

  // Reset challenge on equipment switch
  useEffect(() => {
    setTargetIdx(0);
    setIdentFeedback('idle');
    setIdentScore({ hits: 0, attempts: 0 });
    setCheckedPrepSteps([]);
  }, [equipment.id]);

  // Evaluate 3D click inside Identification Mode
  useEffect(() => {
    if (learningMode !== 'identification' || !lastClickedComponent || !targetComp) return;
    if (identFeedback !== 'idle') return;

    const isMatch = lastClickedComponent.id === targetComp.id;
    setIdentFeedback(isMatch ? 'correct' : 'wrong');
    setIdentScore((prev) => ({
      hits: prev.hits + (isMatch ? 1 : 0),
      attempts: prev.attempts + 1,
    }));
  }, [lastClickedComponent, learningMode]);

  const handleModeClick = (m: LearningMode) => {
    onChangeLearningMode(m);
    if (m === 'assembly') onChangeViewerMode('assembly');
    else if (m === 'principle') onChangeViewerMode('working_principle');
    else if (m === 'identification') {
      setIdentFeedback('idle');
      onChangeViewerMode('normal');
    } else if (m === 'learn') {
      onChangeViewerMode('normal');
    }
  };

  const handleNextIdentificationTarget = () => {
    setIdentFeedback('idle');
    setTargetIdx((i) => (i + 1) % Math.max(1, equipment.components.length));
  };

  const isLight = themeMode === 'light';
  const cardBg = isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-slate-800 text-slate-100';
  const subCardBg = isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-950/70 border-slate-800 text-slate-200';

  const vivaList =
    equipment.vivaQuestions && equipment.vivaQuestions.length > 0
      ? equipment.vivaQuestions
      : [
          {
            id: `${equipment.id}-v1`,
            question: `Explain the primary mechanical or physicochemical working principle of ${equipment.name} and name two critical product-contact materials.`,
            expectedKeyPoints: [
              equipment.workingPrincipleSummary.slice(0, 140),
              equipment.components[0]?.material || 'Stainless Steel 316L / Borosilicate Glass 3.3',
            ],
            difficulty: 'B.Pharm' as const,
          },
          {
            id: `${equipment.id}-v2`,
            question: `What are the major cleaning/sanitization and operator safety checks required before operating ${equipment.name}?`,
            expectedKeyPoints: [
              equipment.components[0]?.cleaning || 'Verify cleaning validation and residue removal before startup.',
              equipment.components[0]?.safety || 'Verify interlocks, guards, and calibrated operating limits.',
            ],
            difficulty: 'M.Pharm' as const,
          },
        ];

  return (
    <div className={`rounded-2xl border p-4 space-y-4 ${cardBg}`}>
      {/* Mode Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {MODE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = learningMode === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleModeClick(tab.id)}
              className={`min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors ${
                active
                  ? 'bg-sky-600 border-sky-400 text-white shadow'
                  : isLight
                  ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                  : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Mode Content */}
      {learningMode === 'learn' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className={`p-3.5 rounded-xl border space-y-1.5 ${subCardBg}`}>
            <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
              Equipment Scientific Overview
            </span>
            <p className="leading-relaxed">{equipment.fullOverview}</p>
            {equipment.regulatoryStandard && (
              <p className="text-[11px] font-mono text-emerald-400 pt-1">
                Compendial / GMP Standard: {equipment.regulatoryStandard}
              </p>
            )}
          </div>
          <div className={`p-3.5 rounded-xl border space-y-1.5 ${subCardBg}`}>
            <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
              Key Pharmaceutical Applications
            </span>
            <ul className="list-disc list-inside space-y-1">
              {equipment.keyApplications.map((app, i) => (
                <li key={i}>{app}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {learningMode === 'identification' && targetComp && (
        <div className={`p-4 rounded-xl border space-y-3 ${subCardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase text-sky-400 tracking-wider">
                3D Component Identification Challenge (Tooltips Masked)
              </span>
              <h4 className="text-sm font-bold mt-0.5">
                Locate &amp; Click on the 3D Model: <span className="text-cyan-400">{targetComp.name}</span>
              </h4>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/30">
                Accuracy: {identScore.hits}/{identScore.attempts}
              </span>
              <button
                onClick={() => {
                  setIdentScore({ hits: 0, attempts: 0 });
                  setIdentFeedback('idle');
                }}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-400">
            Hint (Functional clue): {targetComp.function}
          </p>

          {identFeedback !== 'idle' && (
            <div
              className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                identFeedback === 'correct'
                  ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-200'
                  : 'bg-rose-950/40 border-rose-500/50 text-rose-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {identFeedback === 'correct' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span>
                  {identFeedback === 'correct'
                    ? `Correct! You identified ${targetComp.name}.`
                    : `Selected "${lastClickedComponent?.name}" — target was "${targetComp.name}".`}
                </span>
              </div>
              <button
                onClick={handleNextIdentificationTarget}
                className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center gap-1"
              >
                <span>Next Target</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {learningMode === 'practical' && (
        <div className={`p-4 rounded-xl border space-y-3 text-xs ${subCardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase text-emerald-400">
                Pre-Run Operator Practical Readiness Checklist
              </span>
              <p className="text-slate-400 mt-0.5">
                Educational training sequence — does not substitute for site-specific GMP SOPs.
              </p>
            </div>
            <button
              onClick={onOpenPracticalLab}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Launch In-Silico Practical</span>
            </button>
          </div>
          <div className="space-y-1.5">
            {equipment.components.slice(0, 5).map((comp, idx) => {
              const checked = checkedPrepSteps.includes(idx);
              return (
                <label
                  key={comp.id}
                  className="flex items-start gap-2.5 p-2 rounded-lg border border-slate-800/70 cursor-pointer hover:border-sky-500/40"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setCheckedPrepSteps((prev) =>
                        prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
                      )
                    }
                    className="mt-0.5 accent-emerald-500"
                  />
                  <div>
                    <span className="font-semibold">Verify {comp.name}:</span>{' '}
                    <span className="text-slate-400">{comp.safety}</span>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {learningMode === 'assembly' && (
        <div className={`p-4 rounded-xl border text-xs space-y-2 ${subCardBg}`}>
          <span className="text-[10px] font-bold uppercase text-sky-400">
            Sequential Assembly Mode Active in 3D Viewport
          </span>
          <p className="leading-relaxed">
            Use the guided assembly overlay inside the 3D viewport above to place each component step-by-step in proper mechanical and GMP order.
          </p>
        </div>
      )}

      {learningMode === 'principle' && (
        <div className={`p-4 rounded-xl border text-xs space-y-2 ${subCardBg}`}>
          <span className="text-[10px] font-bold uppercase text-emerald-400">
            Working Principle Simulator Summary
          </span>
          <p className="leading-relaxed">{equipment.workingPrincipleSummary}</p>
        </div>
      )}

      {learningMode === 'exam' && (
        <div className={`p-4 rounded-xl border space-y-3 text-xs ${subCardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase text-amber-400">
                Viva Voce &amp; Competency Exam Bank
              </span>
              <p className="text-slate-400">Practice oral viva prompts or take the graded MCQ + Short Answer exam.</p>
            </div>
            <button
              onClick={onOpenQuizModal}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center gap-1.5"
            >
              <Award className="w-3.5 h-3.5" />
              <span>Start Full Assessment</span>
            </button>
          </div>
          <div className="space-y-2">
            {vivaList.map((v) => {
              const revealed = Boolean(activeVivaReveal[v.id]);
              return (
                <div key={v.id} className="p-3 rounded-xl border border-slate-800/80 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold leading-snug">{v.question}</p>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 shrink-0">
                      {v.difficulty}
                    </span>
                  </div>
                  <button
                    onClick={() => setActiveVivaReveal((p) => ({ ...p, [v.id]: !revealed }))}
                    className="text-[11px] font-semibold text-sky-400 hover:underline"
                  >
                    {revealed ? 'Hide Model Viva Points' : 'Reveal Model Viva Points'}
                  </button>
                  {revealed && (
                    <ul className="list-disc list-inside text-[11px] text-emerald-300 space-y-1">
                      {v.expectedKeyPoints.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {learningMode === 'revision' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className={`p-3 rounded-xl border space-y-1 ${subCardBg}`}>
            <span className="text-[10px] font-bold uppercase text-sky-400">Critical Parameters (CPPs)</span>
            <p className="text-[11px] font-mono">{equipment.comparisonSpecs.criticalParameters}</p>
          </div>
          <div className={`p-3 rounded-xl border space-y-1 ${subCardBg}`}>
            <span className="text-[10px] font-bold uppercase text-emerald-400">High-Yield Strengths</span>
            <ul className="list-disc list-inside text-[11px] space-y-0.5">
              {equipment.comparisonSpecs.advantages.slice(0, 3).map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </div>
          <div className={`p-3 rounded-xl border space-y-1 ${subCardBg}`}>
            <span className="text-[10px] font-bold uppercase text-rose-400 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              Common Faults &amp; Risks
            </span>
            <ul className="list-disc list-inside text-[11px] space-y-0.5">
              {equipment.components.slice(0, 3).map((c) => (
                <li key={c.id}>
                  <strong>{c.name}:</strong> {c.commonProblems}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
