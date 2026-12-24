import React from 'react';
import {
  ResearchStageTutorial,
  AcademyProject,
} from '../../types';
import {
  CheckCircle2,
  Circle,
  AlertCircle,
  HelpCircle,
  BookOpen,
  ArrowRight,
  Sparkles,
  Award,
  ListChecks,
} from 'lucide-react';

interface StageCardProps {
  stage: ResearchStageTutorial;
  isSelected: boolean;
  isCompleted: boolean;
  activeProject?: AcademyProject | null;
  onSelect: (stage: ResearchStageTutorial) => void;
  onToggleCheckItem?: (checkId: string) => void;
}

export const StageCard: React.FC<StageCardProps> = ({
  stage,
  isSelected,
  isCompleted,
  activeProject,
  onSelect,
}) => {
  // Compute checklist completion for this stage
  const completedCount = stage.qualityChecklist.filter((c) => {
    const key = `${stage.id}-${c.id}`;
    return activeProject?.stageChecklistProgress?.[key];
  }).length;
  const totalCheck = stage.qualityChecklist.length;
  const checkPercent = totalCheck > 0 ? Math.round((completedCount / totalCheck) * 100) : 0;

  const phaseColors: Record<string, { badge: string; border: string }> = {
    Conceptualization: { badge: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300', border: 'border-blue-200 dark:border-blue-900/60' },
    'Design & Methodology': { badge: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300', border: 'border-purple-200 dark:border-purple-900/60' },
    'Execution & Data': { badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300', border: 'border-emerald-200 dark:border-emerald-900/60' },
    'Synthesis & Discussion': { badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300', border: 'border-amber-200 dark:border-amber-900/60' },
    'Publication & Dissemination': { badge: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300', border: 'border-rose-200 dark:border-rose-900/60' },
  };

  const currentPhaseStyle = phaseColors[stage.phase] || {
    badge: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300',
    border: 'border-slate-200 dark:border-slate-800',
  };

  return (
    <div
      id={`stage-card-${stage.id}`}
      onClick={() => onSelect(stage)}
      className={`group relative p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
        isSelected
          ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-500 shadow-md ring-2 ring-blue-500/20'
          : `bg-white dark:bg-slate-900 ${currentPhaseStyle.border} hover:border-blue-400 dark:hover:border-blue-600 hover:shadow-sm`
      }`}
    >
      <div>
        {/* Header with Stage Number & Phase Badge */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <span
              className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs ${
                isCompleted
                  ? 'bg-emerald-600 text-white'
                  : isSelected
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {isCompleted ? <CheckCircle2 className="w-4 h-4" /> : stage.stageNumber}
            </span>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${currentPhaseStyle.badge}`}>
              {stage.phase}
            </span>
          </div>

          <span
            className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
              stage.difficultyLevel === 'Beginner'
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                : stage.difficultyLevel === 'Intermediate'
                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400'
                : 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-400'
            }`}
          >
            {stage.difficultyLevel}
          </span>
        </div>

        {/* Title & Short Description */}
        <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-1">
          {stage.name}
        </h4>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
          {stage.shortDesc}
        </p>
      </div>

      {/* Footer with Checklist & Action */}
      <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
          <ListChecks className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-[11px]">
            {completedCount}/{totalCheck} checks
          </span>
        </div>

        <div className="flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold text-[11px] group-hover:translate-x-0.5 transition-transform">
          <span>Tutorial</span>
          <ArrowRight className="w-3 h-3" />
        </div>
      </div>

      {/* Mini Progress Bar if there's active checklist data */}
      {totalCheck > 0 && (
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-100 dark:bg-slate-800 rounded-b-xl overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              checkPercent === 100 ? 'bg-emerald-500' : 'bg-blue-500'
            }`}
            style={{ width: `${checkPercent}%` }}
          />
        </div>
      )}
    </div>
  );
};
