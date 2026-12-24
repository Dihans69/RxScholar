import React, { useState } from 'react';
import {
  ResearchStageTutorial,
  AcademyProject,
  ResearchPhaseCategory,
} from '../../types';
import { RESEARCH_STAGES_TUTORIALS } from '../../data/researchAcademyData';
import { StageCard } from './StageCard';
import { StageTutorialDrawer } from './StageTutorialDrawer';
import {
  Search,
  Filter,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Layers,
  Award,
  BookOpen,
  ChevronRight,
  Info,
} from 'lucide-react';

interface CompleteRoadmapViewProps {
  activeProject: AcademyProject | null;
  onSelectStageForProject: (stageId: string) => void;
  onOpenAiMentor: (prompt: string) => void;
  onToggleCheckItem: (stageId: string, checkId: string) => void;
  onToggleStageCompletion: (stageId: string) => void;
}

export const CompleteRoadmapView: React.FC<CompleteRoadmapViewProps> = ({
  activeProject,
  onSelectStageForProject,
  onOpenAiMentor,
  onToggleCheckItem,
  onToggleStageCompletion,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPhase, setSelectedPhase] = useState<string>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [activeStageForDrawer, setActiveStageForDrawer] = useState<ResearchStageTutorial | null>(null);

  const phases: ResearchPhaseCategory[] = [
    'Conceptualization',
    'Design & Methodology',
    'Execution & Data',
    'Synthesis & Discussion',
    'Publication & Dissemination',
  ];

  const filteredStages = RESEARCH_STAGES_TUTORIALS.filter((stage) => {
    const matchesSearch =
      stage.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      stage.shortDesc.toLowerCase().includes(searchQuery.toLowerCase()) ||
      stage.whatIsThis.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesPhase = selectedPhase === 'all' || stage.phase === selectedPhase;
    const matchesDifficulty =
      selectedDifficulty === 'all' || stage.difficultyLevel === selectedDifficulty;
    return matchesSearch && matchesPhase && matchesDifficulty;
  });

  const completedStagesCount = activeProject?.completedStages?.length || 0;
  const totalStages = RESEARCH_STAGES_TUTORIALS.length;
  const overallPercent = Math.round((completedStagesCount / totalStages) * 100);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header & Overview Card */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-2xl p-6 shadow-xl border border-blue-800/40 relative overflow-hidden">
        <div className="relative z-10 max-w-4xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-semibold backdrop-blur-xs">
            <Sparkles className="w-3.5 h-3.5" />
            <span>End-to-End Pharmaceutical Research Pipeline</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            The 23-Stage Complete Research Roadmap
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
            From the initial clinical observation to peer-reviewed publication in high-impact journals. Click on any stage to access structured action plans, common pitfalls, educational deep-dives, and quality checklists.
          </p>

          {/* Project Progress Meter */}
          {activeProject && (
            <div className="mt-4 pt-4 border-t border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs text-slate-400 block">Active Project Tracking:</span>
                <span className="font-bold text-sm text-white">{activeProject.title}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-40 bg-slate-800 rounded-full h-2.5 overflow-hidden border border-slate-700">
                  <div
                    className="bg-emerald-500 h-full transition-all duration-500 rounded-full"
                    style={{ width: `${overallPercent}%` }}
                  />
                </div>
                <span className="text-xs font-bold text-emerald-400">
                  {completedStagesCount}/{totalStages} Stages ({overallPercent}%)
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Visual Phase Pipeline Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
          Research Phases Progression
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2">
          {phases.map((ph, idx) => {
            const phaseStages = RESEARCH_STAGES_TUTORIALS.filter((s) => s.phase === ph);
            const phaseCompleted = phaseStages.filter((s) =>
              activeProject?.completedStages?.includes(s.id)
            ).length;
            const isPhaseDone = phaseCompleted === phaseStages.length;

            return (
              <button
                key={ph}
                onClick={() => setSelectedPhase(selectedPhase === ph ? 'all' : ph)}
                className={`p-3 rounded-lg border text-left transition-all flex flex-col justify-between ${
                  selectedPhase === ph
                    ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-500 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="text-slate-500 dark:text-slate-400">Phase {idx + 1}</span>
                  {isPhaseDone && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  )}
                </div>
                <div className="font-bold text-xs text-slate-800 dark:text-slate-200 line-clamp-1">
                  {ph}
                </div>
                <div className="text-[11px] text-slate-500 mt-2">
                  {phaseCompleted}/{phaseStages.length} stages completed
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search research stage, topic, or keyword (e.g., Literature, ANOVA, Manuscript)..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          {/* Phase Filter */}
          <select
            value={selectedPhase}
            onChange={(e) => setSelectedPhase(e.target.value)}
            className="text-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 focus:outline-hidden"
          >
            <option value="all">All 5 Phases</option>
            {phases.map((ph) => (
              <option key={ph} value={ph}>
                {ph}
              </option>
            ))}
          </select>

          {/* Difficulty Filter */}
          <select
            value={selectedDifficulty}
            onChange={(e) => setSelectedDifficulty(e.target.value)}
            className="text-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 focus:outline-hidden"
          >
            <option value="all">All Difficulty Levels</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
        </div>
      </div>

      {/* Grid of Stage Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredStages.map((stage) => {
          const isCompleted = activeProject?.completedStages?.includes(stage.id) ?? false;
          const isSelected = activeProject?.currentStage === stage.id;

          return (
            <StageCard
              key={stage.id}
              stage={stage}
              isSelected={isSelected}
              isCompleted={isCompleted}
              activeProject={activeProject}
              onSelect={(st) => setActiveStageForDrawer(st)}
              onToggleCheckItem={(checkId) => onToggleCheckItem(stage.id, checkId)}
            />
          );
        })}
      </div>

      {filteredStages.length === 0 && (
        <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
          <Info className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="font-bold text-sm text-slate-700 dark:text-slate-300">
            No stages found matching your criteria
          </h3>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedPhase('all');
              setSelectedDifficulty('all');
            }}
            className="text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Detail & Tutorial Drawer */}
      <StageTutorialDrawer
        stage={activeStageForDrawer}
        activeProject={activeProject}
        onClose={() => setActiveStageForDrawer(null)}
        onToggleCheckItem={onToggleCheckItem}
        onJumpToProjectStage={(stId) => {
          onSelectStageForProject(stId);
          setActiveStageForDrawer(null);
        }}
        onOpenAiMentor={onOpenAiMentor}
        onToggleStageCompletion={onToggleStageCompletion}
      />
    </div>
  );
};
