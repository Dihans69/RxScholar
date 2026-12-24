import React, { useState } from 'react';
import {
  ResearchStageTutorial,
  AcademyProject,
} from '../../types';
import {
  X,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Lightbulb,
  ListChecks,
  ExternalLink,
  ChevronRight,
  Sparkles,
  Bot,
  Layers,
  ArrowRight,
  Copy,
  Check,
} from 'lucide-react';

interface StageTutorialDrawerProps {
  stage: ResearchStageTutorial | null;
  activeProject: AcademyProject | null;
  onClose: () => void;
  onToggleCheckItem: (stageId: string, checkId: string) => void;
  onJumpToProjectStage?: (stageId: string) => void;
  onOpenAiMentor?: (initialPrompt: string) => void;
  onToggleStageCompletion?: (stageId: string) => void;
}

export const StageTutorialDrawer: React.FC<StageTutorialDrawerProps> = ({
  stage,
  activeProject,
  onClose,
  onToggleCheckItem,
  onJumpToProjectStage,
  onOpenAiMentor,
  onToggleStageCompletion,
}) => {
  const [copiedRef, setCopiedRef] = useState<string | null>(null);

  if (!stage) return null;

  const isStageCompleted = activeProject?.completedStages?.includes(stage.id) ?? false;

  const completedChecksCount = stage.qualityChecklist.filter((c) => {
    const key = `${stage.id}-${c.id}`;
    return activeProject?.stageChecklistProgress?.[key];
  }).length;
  const totalChecks = stage.qualityChecklist.length;
  const isAllChecked = totalChecks > 0 && completedChecksCount === totalChecks;

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedRef(id);
    setTimeout(() => setCopiedRef(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/60 backdrop-blur-xs flex justify-end animate-fadeIn">
      <div
        className="w-full max-w-3xl bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 sticky top-0 z-10 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center text-sm shadow-md shadow-blue-500/20 shrink-0">
              #{stage.stageNumber}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300">
                  {stage.phase}
                </span>
                <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {stage.difficultyLevel} Level
                </span>
                {stage.estimatedHours && (
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    ⏱ {stage.estimatedHours}
                  </span>
                )}
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                {stage.name}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onToggleStageCompletion && (
              <button
                id="btn-toggle-stage-complete"
                onClick={() => onToggleStageCompletion(stage.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  isStageCompleted
                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-700'
                }`}
              >
                <CheckCircle2 className={`w-4 h-4 ${isStageCompleted ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span>{isStageCompleted ? 'Completed' : 'Mark Complete'}</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="Close drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
          {/* Section 1: What is this step? */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-bold text-sm">
              <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h3>1. What is this step?</h3>
            </div>
            <div className="p-4 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
              {stage.whatIsThis}
            </div>
          </section>

          {/* Section 2: Why is it important? */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-bold text-sm">
              <Lightbulb className="w-4 h-4 text-amber-500" />
              <h3>2. Why is it important in pharmaceutical research?</h3>
            </div>
            <div className="p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/40 text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
              {stage.whyImportant}
            </div>
          </section>

          {/* Section 3: What should you do? (Action Plan) */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-bold text-sm">
              <Layers className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              <h3>3. What should you do? (Action Plan)</h3>
            </div>
            <div className="space-y-2">
              {stage.actionPlan.map((action, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200"
                >
                  <span className="w-5 h-5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{action}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Section 4: What should you prepare? */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-bold text-sm">
              <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h3>4. What should you prepare? (Prerequisites & Artifacts)</h3>
            </div>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {stage.whatToPrepare.map((item, idx) => (
                <li
                  key={idx}
                  className="p-3 rounded-lg bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 text-xs text-slate-800 dark:text-slate-200 flex items-start gap-2"
                >
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Section 5: How is it performed? */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-bold text-sm">
              <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h3>5. How is it performed? (Educational Deep Dive)</h3>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line font-normal">
              {stage.howPerformed}
            </div>
          </section>

          {/* Section 6: Real-World Research Example */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-bold text-sm">
              <Sparkles className="w-4 h-4 text-cyan-500" />
              <h3>6. Real-World Pharmaceutical Research Example</h3>
            </div>
            <div className="p-4 rounded-xl bg-cyan-50/40 dark:bg-cyan-950/20 border border-cyan-200/80 dark:border-cyan-900/50 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="font-bold text-xs text-cyan-900 dark:text-cyan-200">
                  {stage.exampleProjectStory.projectTitle}
                </h4>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-cyan-100 dark:bg-cyan-900/60 text-cyan-800 dark:text-cyan-300">
                  {stage.exampleProjectStory.discipline}
                </span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {stage.exampleProjectStory.stageApplication}
              </p>
            </div>
          </section>

          {/* Section 7: Common Mistakes & Preventions */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-bold text-sm">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              <h3>7. Common Mistakes & How to Prevent Them</h3>
            </div>
            <div className="space-y-2">
              {stage.commonMistakes.map((m, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-rose-50/40 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/40 space-y-1.5 text-xs"
                >
                  <div className="flex items-start gap-2 text-rose-800 dark:text-rose-300 font-semibold">
                    <span className="text-rose-500 font-bold shrink-0">✕ Mistake:</span>
                    <span>{m.mistake}</span>
                  </div>
                  <div className="flex items-start gap-2 text-emerald-800 dark:text-emerald-300 pl-4 border-l-2 border-emerald-400 dark:border-emerald-600">
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold shrink-0">✓ Prevention:</span>
                    <span>{m.prevention}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Section 8: Quality Check (Interactive Checklist) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-bold text-sm">
                <ListChecks className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3>8. Quality Check: Stage Verification Checklist</h3>
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {completedChecksCount}/{totalChecks} Completed
              </span>
            </div>

            <div className="space-y-2 p-4 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
              {stage.qualityChecklist.map((check) => {
                const key = `${stage.id}-${check.id}`;
                const isChecked = activeProject?.stageChecklistProgress?.[key] ?? false;
                return (
                  <label
                    key={check.id}
                    className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-white dark:hover:bg-slate-800 cursor-pointer transition select-none"
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => onToggleCheckItem(stage.id, check.id)}
                      className="mt-0.5 w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500"
                    />
                    <div className="flex-1 text-xs">
                      <span className={`${isChecked ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-800 dark:text-slate-200 font-medium'}`}>
                        {check.item}
                      </span>
                      {check.mandatory && (
                        <span className="ml-2 text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 px-1.5 py-0.5 rounded">
                          Mandatory
                        </span>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          </section>

          {/* Section 9: References & Compendial Standards */}
          <section className="space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-bold text-sm">
              <ExternalLink className="w-4 h-4 text-slate-500" />
              <h3>9. Reliable Scientific & Compendial References</h3>
            </div>
            <div className="space-y-2">
              {stage.references.map((ref, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs flex items-start justify-between gap-3"
                >
                  <div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 mb-1 inline-block">
                      {ref.type}
                    </span>
                    <p className="text-slate-700 dark:text-slate-300 font-serif leading-relaxed">
                      {ref.citation}
                    </p>
                  </div>
                  <button
                    onClick={() => handleCopy(ref.citation, `ref-${idx}`)}
                    className="p-1.5 rounded bg-white dark:bg-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white border border-slate-200 dark:border-slate-600 transition shrink-0"
                    title="Copy citation"
                  >
                    {copiedRef === `ref-${idx}` ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between gap-3 flex-wrap">
          {onOpenAiMentor && (
            <button
              id="btn-ask-ai-mentor"
              onClick={() => {
                onOpenAiMentor(
                  `I am currently working on Stage #${stage.stageNumber} (${stage.name}). Can you guide me with practical advice on how to execute this for my project?`
                );
                onClose();
              }}
              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold flex items-center gap-2 transition shadow-sm"
            >
              <Bot className="w-4 h-4" />
              <span>Ask AI Research Mentor</span>
            </button>
          )}

          {onJumpToProjectStage && (
            <button
              id="btn-apply-to-project"
              onClick={() => {
                onJumpToProjectStage(stage.id);
                onClose();
              }}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-2 transition shadow-sm ml-auto"
            >
              <span>Work on this in Project Builder</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
