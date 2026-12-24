import React, { useState } from 'react';
import {
  AcademyProject,
  ResearchStageTutorial,
  AcademicDiscipline,
} from '../../types';
import {
  RESEARCH_STAGES_TUTORIALS,
  DISCIPLINE_ROADMAPS,
  RESEARCH_CASE_STUDIES,
  RESEARCH_SKILLS_TUTORIALS,
  SAMPLE_ACADEMY_PROJECTS,
} from '../../data/researchAcademyData';
import {
  BookOpen,
  Sparkles,
  ArrowRight,
  Plus,
  Layers,
  Award,
  TestTubes,
  FileText,
  Search,
  Bot,
  ChevronRight,
  CheckCircle2,
  ListChecks,
  ExternalLink,
  Atom,
  Clock,
  Compass,
  Sliders,
  PieChart,
} from 'lucide-react';
import { ResearchSunburstChart } from './ResearchSunburstChart';

interface ResearchAcademyHomeProps {
  projects: AcademyProject[];
  activeProjectId: string;
  onNavigateTab: (tabId: string) => void;
  onSelectStageForTutorial: (stage: ResearchStageTutorial) => void;
  onStartNewProject: () => void;
  onOpenAiMentor: (prompt?: string) => void;
  onNavigateToRxScholarTool?: (toolId: string) => void;
  onSelectTopicForModal?: (topicTitle: string, subject: string) => void;
}

export const ResearchAcademyHome: React.FC<ResearchAcademyHomeProps> = ({
  projects,
  activeProjectId,
  onNavigateTab,
  onSelectStageForTutorial,
  onStartNewProject,
  onOpenAiMentor,
  onNavigateToRxScholarTool,
  onSelectTopicForModal,
}) => {
  const [levelFilter, setLevelFilter] = useState<'All' | 'Beginner' | 'Intermediate' | 'Advanced'>('All');

  const activeProject = projects.find((p) => p.id === activeProjectId) || projects[0] || SAMPLE_ACADEMY_PROJECTS[0];
  const completedStagesCount = activeProject?.completedStages?.length || 0;
  const projectPercent = Math.round((completedStagesCount / 23) * 100);

  const filteredStages = RESEARCH_STAGES_TUTORIALS.filter((st) => {
    if (levelFilter === 'All') return true;
    return st.difficultyLevel === levelFilter;
  });

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-blue-800/40 relative overflow-hidden">
        <div className="relative z-10 max-w-4xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-semibold backdrop-blur-xs">
            <Sparkles className="w-3.5 h-3.5" />
            <span>RxScholar Research Academy • From Ideation to High-Impact Publication</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight">
            Learn How Real Pharmaceutical Research is Planned, Executed & Published
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-3xl">
            A comprehensive, interactive curriculum designed for B.Pharm, M.Pharm, Pharm.D, and doctoral researchers. Master the 23-stage scientific pipeline, design rigorous factorial experiments, formulate research gaps, and draft publication-ready manuscripts.
          </p>

          {/* Quick Action Buttons */}
          <div className="pt-2 flex items-center gap-3 flex-wrap">
            <button
              onClick={() => onNavigateTab('project-builder')}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-blue-600/30 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Start Your Research Project</span>
            </button>

            <button
              onClick={() => onNavigateTab('roadmap')}
              className="px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-2 border border-slate-700 transition"
            >
              <Compass className="w-4 h-4 text-blue-400" />
              <span>23-Stage Roadmap</span>
            </button>

            <button
              onClick={() => onNavigateTab('case-studies')}
              className="px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-2 border border-slate-700 transition"
            >
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <span>Case Studies</span>
            </button>

            <button
              onClick={() => onNavigateTab('sunburst')}
              className="px-4 py-2.5 rounded-xl bg-indigo-600/80 hover:bg-indigo-600 text-white font-bold text-xs flex items-center gap-2 border border-indigo-500/40 transition shadow-xs"
            >
              <PieChart className="w-4 h-4 text-indigo-300" />
              <span>Curriculum Sunburst</span>
            </button>

            <button
              onClick={() => onOpenAiMentor()}
              className="px-4 py-2.5 rounded-xl bg-purple-600/80 hover:bg-purple-600 text-white font-bold text-xs flex items-center gap-2 border border-purple-500/40 transition"
            >
              <Bot className="w-4 h-4" />
              <span>AI Research Mentor</span>
            </button>
          </div>
        </div>
      </div>

      {/* Active Project Card & Quick Stats Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Active Project Card (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xs flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Active Research Workspace
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 font-bold">
                {activeProject.discipline}
              </span>
            </div>

            <h3 className="font-bold text-base text-slate-900 dark:text-slate-100 leading-snug">
              {activeProject.title}
            </h3>

            <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
              {activeProject.fields.background || 'Initial research workspace configured. Progress through the 23-stage pipeline.'}
            </p>

            <div className="space-y-1.5 pt-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-slate-600 dark:text-slate-400">
                  Pipeline Progression: Stage {completedStagesCount + 1} of 23
                </span>
                <span className="text-blue-600 dark:text-blue-400">{projectPercent}% Completed</span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-blue-600 h-full transition-all duration-500 rounded-full"
                  style={{ width: `${projectPercent}%` }}
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-500">
              Last modified: {new Date(activeProject.updatedAt).toLocaleDateString()}
            </span>
            <button
              onClick={() => onNavigateTab('project-builder')}
              className="px-4 py-2 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 text-xs font-bold flex items-center gap-1.5 transition"
            >
              <span>Resume Project Builder</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 4 Feature Quick Cards (5 cols) */}
        <div className="lg:col-span-5 grid grid-cols-2 gap-3">
          <div
            onClick={() => onNavigateTab('methodology-builder')}
            className="p-4 rounded-xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 hover:border-purple-400 transition cursor-pointer flex flex-col justify-between space-y-2"
          >
            <Sliders className="w-5 h-5 text-purple-600" />
            <div>
              <h4 className="font-bold text-xs text-slate-900 dark:text-slate-100">Methodology Builder</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">Design DoE factorial matrices & controls.</p>
            </div>
          </div>

          <div
            onClick={() => onNavigateTab('gap-finder')}
            className="p-4 rounded-xl bg-cyan-50/60 dark:bg-cyan-950/20 border border-cyan-100 dark:border-cyan-900/40 hover:border-cyan-400 transition cursor-pointer flex flex-col justify-between space-y-2"
          >
            <Search className="w-5 h-5 text-cyan-600" />
            <div>
              <h4 className="font-bold text-xs text-slate-900 dark:text-slate-100">Research Gap Finder</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">Multi-paper literature comparison matrix.</p>
            </div>
          </div>

          <div
            onClick={() => onNavigateTab('paper-deconstruction')}
            className="p-4 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40 hover:border-blue-400 transition cursor-pointer flex flex-col justify-between space-y-2"
          >
            <BookOpen className="w-5 h-5 text-blue-600" />
            <div>
              <h4 className="font-bold text-xs text-slate-900 dark:text-slate-100">Paper Deconstruction</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">Breakdown papers into 13 building blocks.</p>
            </div>
          </div>

          <div
            onClick={() => onNavigateTab('ethics')}
            className="p-4 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/40 hover:border-rose-400 transition cursor-pointer flex flex-col justify-between space-y-2"
          >
            <Award className="w-5 h-5 text-rose-600" />
            <div>
              <h4 className="font-bold text-xs text-slate-900 dark:text-slate-100">Ethics & Integrity</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">Helsinki, IAEC 3Rs & ICMJE authorship.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Pharmaceutical Curriculum & Gap Sunburst Explorer */}
      <ResearchSunburstChart
        onSelectTopicNode={(topic, subj) => {
          if (onSelectTopicForModal) {
            onSelectTopicForModal(topic, subj);
          }
        }}
      />

      {/* 23-Stage Pipeline Preview Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-lg text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Compass className="w-5 h-5 text-blue-600" />
              <span>The 23-Stage Research Curriculum</span>
            </h2>
            <p className="text-xs text-slate-500">
              Interactive guides covering every milestone from clinical ideation to peer review.
            </p>
          </div>

          {/* Level Filter Tabs */}
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                onClick={() => setLevelFilter(lvl)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                  levelFilter === lvl
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* 6 Featured Stages Carousel / Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStages.slice(0, 6).map((stage) => (
            <div
              key={stage.id}
              onClick={() => onSelectStageForTutorial(stage)}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 hover:shadow-md transition cursor-pointer flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="w-6 h-6 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold text-xs flex items-center justify-center">
                    {stage.stageNumber}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                    {stage.phase}
                  </span>
                </div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                  {stage.name}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                  {stage.shortDesc}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-blue-600 dark:text-blue-400 font-semibold">
                <span>View Tutorial & Action Plan</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>
          ))}
        </div>

        <div className="text-center pt-2">
          <button
            onClick={() => onNavigateTab('roadmap')}
            className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 text-xs font-bold transition inline-flex items-center gap-2"
          >
            <span>View All 23 Stages in Full Roadmap</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 8 Pharmaceutical Disciplines Section */}
      <div className="space-y-4">
        <div>
          <h2 className="font-bold text-lg text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-600" />
            <span>Specialized Roadmaps by Discipline</span>
          </h2>
          <p className="text-xs text-slate-500">
            Tailored workflows and vetted topics across 8 pharmaceutical domains.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {DISCIPLINE_ROADMAPS.map((d) => (
            <button
              key={d.id}
              onClick={() => onNavigateTab('specialized-roadmaps')}
              className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 hover:shadow-xs transition text-left space-y-1.5"
            >
              <span className="font-bold text-xs text-slate-900 dark:text-slate-100 block">
                {d.discipline}
              </span>
              <span className="text-[11px] text-slate-500 block">
                {d.recommendedTopics.length} Curated Topics
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Research Skills Masterclasses Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-bold text-lg text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Award className="w-5 h-5 text-purple-600" />
              <span>Research Skills & Masterclasses</span>
            </h2>
            <p className="text-xs text-slate-500">
              Interactive lessons with hands-on practice tasks and knowledge checks.
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('skills')}
            className="text-xs text-purple-600 dark:text-purple-400 hover:underline font-semibold"
          >
            Explore all masterclasses →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {RESEARCH_SKILLS_TUTORIALS.map((sk) => (
            <div
              key={sk.id}
              onClick={() => onNavigateTab('skills')}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-400 transition cursor-pointer flex flex-col justify-between space-y-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300">
                    {sk.category}
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    ⏱ {sk.estimatedMinutes} min
                  </span>
                </div>
                <h4 className="font-bold text-xs text-slate-900 dark:text-slate-100">
                  {sk.title}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                  {sk.summary}
                </p>
              </div>

              <div className="text-xs text-purple-600 dark:text-purple-400 font-semibold flex items-center gap-1">
                <span>Start Masterclass</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
