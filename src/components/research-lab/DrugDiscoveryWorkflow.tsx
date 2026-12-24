import React, { useState } from 'react';
import {
  GitBranch,
  CheckCircle,
  ArrowRight,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  Search,
  Activity,
  Layers,
  FlaskConical,
  TestTube2,
  FileCheck,
  Users,
} from 'lucide-react';
import { DRUG_DISCOVERY_STAGES_GUIDE } from '../../data/researchLabData';
import { ResearchProject, DrugDiscoveryStage } from '../../types';

interface DrugDiscoveryWorkflowProps {
  projects: ResearchProject[];
  onSelectProject?: (projectId: string) => void;
  onLaunchAIWithStage?: (stageTitle: string) => void;
}

export const DrugDiscoveryWorkflow: React.FC<DrugDiscoveryWorkflowProps> = ({
  projects,
  onSelectProject,
  onLaunchAIWithStage,
}) => {
  const [selectedStageId, setSelectedStageId] = useState<string>('lead-optimization');

  const selectedStage =
    DRUG_DISCOVERY_STAGES_GUIDE.find((s) => s.id === selectedStageId) ||
    DRUG_DISCOVERY_STAGES_GUIDE[0];

  const getStageIcon = (index: number) => {
    switch (index) {
      case 0:
        return Activity;
      case 1:
        return Search;
      case 2:
        return ShieldCheck;
      case 3:
        return Layers;
      case 4:
        return TestTube2;
      case 5:
        return FlaskConical;
      case 6:
        return ShieldCheck;
      case 7:
        return GitBranch;
      case 8:
      default:
        return Users;
    }
  };

  const getProjectsAtStage = (stageId: string) => {
    return projects.filter((p) => {
      if (stageId === 'disease' || stageId === 'target' || stageId === 'target-validation') {
        return p.stage === 'discovery';
      }
      if (stageId === 'compound-search' || stageId === 'lead-identification') {
        return p.stage === 'hit-identification';
      }
      if (stageId === 'lead-optimization' || stageId === 'adme-tox') {
        return p.stage === 'lead-optimization';
      }
      if (stageId === 'preclinical') {
        return p.stage === 'preclinical';
      }
      if (stageId === 'clinical') {
        return p.stage === 'clinical' || p.stage === 'regulatory';
      }
      return false;
    });
  };

  return (
    <div className="space-y-6">
      {/* Overview Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-xl p-6 shadow-md border border-blue-800/60">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-blue-500/20 text-blue-300 rounded-full text-xs font-semibold uppercase tracking-wider mb-2 border border-blue-400/30">
              <GitBranch className="w-3.5 h-3.5" />
              Standard Translational Pipeline
            </div>
            <h2 className="text-2xl font-bold tracking-tight">Drug Discovery & Development Workflow</h2>
            <p className="text-sm text-slate-300 max-w-3xl mt-1 leading-relaxed">
              Navigate the complete 9-phase preclinical and clinical lifecycle: from disease mechanism and target validation to computational hit identification, lead optimization, GLP toxicity, and regulatory authorization.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onLaunchAIWithStage && onLaunchAIWithStage(selectedStage.title)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-lg shadow-sm transition"
            >
              <Sparkles className="w-4 h-4 text-blue-200" />
              AI Assistant for Stage {selectedStage.number}
            </button>
          </div>
        </div>
      </div>

      {/* 9-Stage Stepper Track */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs overflow-x-auto">
        <div className="flex items-center min-w-[860px] justify-between relative py-2">
          {/* Background Connecting Line */}
          <div className="absolute top-1/2 left-6 right-6 h-0.5 bg-slate-200 dark:bg-slate-800 -translate-y-1/2 z-0" />

          {DRUG_DISCOVERY_STAGES_GUIDE.map((stage, idx) => {
            const isSelected = stage.id === selectedStageId;
            const isPast = stage.number < selectedStage.number;
            const Icon = getStageIcon(idx);
            const activeProjectsCount = getProjectsAtStage(stage.id).length;

            return (
              <button
                key={stage.id}
                onClick={() => setSelectedStageId(stage.id)}
                className={`relative z-10 flex flex-col items-center group focus:outline-hidden transition-all ${
                  isSelected ? 'scale-105' : 'hover:scale-102 opacity-80 hover:opacity-100'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-sm border-2 transition-all ${
                    isSelected
                      ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-600/30'
                      : isPast
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-600 dark:text-emerald-400'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {isPast ? <CheckCircle className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                </div>

                <div className="mt-2 text-center">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                    Stage {stage.number}
                  </span>
                  <span
                    className={`text-xs font-semibold block max-w-[90px] leading-tight ${
                      isSelected
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {stage.title.split(' ')[0]}
                  </span>
                  {activeProjectsCount > 0 && (
                    <span className="inline-block mt-1 px-1.5 py-0.2 bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-[10px] font-medium rounded-full">
                      {activeProjectsCount} {activeProjectsCount === 1 ? 'proj' : 'projs'}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Stage Detailed Breakdown & Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Detailed Phase Activities & Requirements */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Stage {selectedStage.number} of 9
                </span>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                  {selectedStage.title}
                </h3>
              </div>
              <div className="px-3 py-1.5 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-medium rounded-lg">
                Phase Milestone: {selectedStage.milestone}
              </div>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
              {selectedStage.description}
            </p>

            <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-3 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Core Scientific Activities & Deliverables
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {selectedStage.keyActivities.map((act, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800"
                >
                  <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                    {i + 1}
                  </div>
                  <span className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                    {act}
                  </span>
                </div>
              ))}
            </div>

            {/* Stage Decision Criteria */}
            <div className="mt-6 p-4 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/80">
              <h5 className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5" />
                Go / No-Go Decision Gate
              </h5>
              <p className="text-xs text-emerald-700 dark:text-emerald-400 leading-relaxed">
                Advancement to the next development phase requires meeting defined quality targets: target validation with confirmed IC50 &lt; 10 nM, lack of hERG cardiotoxicity (IC50 &gt; 10 µM), and reproducible pharmacokinetic bioavailability (F &gt; 30%).
              </p>
            </div>
          </div>
        </div>

        {/* Right Col: Active Workspace Projects in this Phase */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-between mb-3">
              <span>Associated Projects</span>
              <span className="text-xs font-normal text-slate-500">
                {getProjectsAtStage(selectedStage.id).length} Active
              </span>
            </h4>

            {getProjectsAtStage(selectedStage.id).length === 0 ? (
              <div className="text-center py-6 px-4 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                <FlaskConical className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-xs text-slate-500">No active projects currently at this stage.</p>
                <p className="text-[11px] text-slate-400 mt-1">Create a new project or advance an existing one.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {getProjectsAtStage(selectedStage.id).map((proj) => (
                  <div
                    key={proj.id}
                    onClick={() => onSelectProject && onSelectProject(proj.id)}
                    className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 bg-slate-50/50 dark:bg-slate-800/40 cursor-pointer transition group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                        {proj.therapeuticArea}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {proj.candidateCompounds?.length || 0} candidates
                      </span>
                    </div>
                    <h5 className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition mt-1 line-clamp-1">
                      {proj.name}
                    </h5>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                      Target: {proj.targetName}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span>{proj.tasks?.filter((t) => t.status === 'done').length || 0}/{proj.tasks?.length || 0} tasks</span>
                      <span className="inline-flex items-center gap-0.5 text-blue-600 font-medium">
                        Open Project <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
