import React, { useState } from 'react';
import { ResearchCaseStudy } from '../../types';
import { RESEARCH_CASE_STUDIES } from '../../data/researchAcademyData';
import {
  BookOpen,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Layers,
  FileText,
  FlaskConical,
  Activity,
  Award,
  ExternalLink,
  ChevronRight,
  Lightbulb,
} from 'lucide-react';

interface ResearchCaseStudiesViewProps {
  onLoadAsProjectTemplate: (caseStudy: ResearchCaseStudy) => void;
}

export const ResearchCaseStudiesView: React.FC<ResearchCaseStudiesViewProps> = ({
  onLoadAsProjectTemplate,
}) => {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(RESEARCH_CASE_STUDIES[0].id);
  const [activeStageStep, setActiveStageStep] = useState<number>(0);

  const activeCase = RESEARCH_CASE_STUDIES.find((c) => c.id === selectedCaseId) || RESEARCH_CASE_STUDIES[0];

  const journeySteps = [
    { label: 'Problem', key: 'problem', desc: activeCase.problem || (activeCase.journey && activeCase.journey.problem) || '' },
    { label: 'Literature Background', key: 'literature', desc: activeCase.literatureBackground || (activeCase.journey && activeCase.journey.literature) || '' },
    { label: 'Research Gap', key: 'gap', desc: activeCase.researchGap || (activeCase.journey && activeCase.journey.gap) || '' },
    { label: 'Aim & Objectives', key: 'objective', desc: activeCase.objectiveAndAim || (activeCase.journey && activeCase.journey.objective) || '' },
    { label: 'Methodology & Design', key: 'methodology', desc: activeCase.methodologyAndDesign || (activeCase.journey && activeCase.journey.methodology) || '' },
    { label: 'Experiment Execution', key: 'experiment', desc: activeCase.experimentExecution || (activeCase.journey && activeCase.journey.experiment) || '' },
    { label: 'Data Collected', key: 'data', desc: activeCase.dataCollected || (activeCase.journey && activeCase.journey.data) || '' },
    { label: 'Statistical Analysis', key: 'analysis', desc: activeCase.analysisAndStats || (activeCase.journey && activeCase.journey.analysis) || '' },
    { label: 'Results Summary', key: 'results', desc: activeCase.resultsSummary || (activeCase.journey && activeCase.journey.results) || '' },
    { label: 'Discussion & Mechanisms', key: 'discussion', desc: activeCase.discussionAndMechanisms || (activeCase.journey && activeCase.journey.discussion) || '' },
    { label: 'Conclusion', key: 'conclusion', desc: activeCase.conclusion || (activeCase.journey && activeCase.journey.conclusion) || '' },
    { label: 'Limitations', key: 'limitations', desc: activeCase.limitationsIdentified || (activeCase.journey && activeCase.journey.limitations) || '' },
    { label: 'Future Directions', key: 'futureWork', desc: activeCase.futureResearchDirections || (activeCase.journey && activeCase.journey.futureWork) || '' },
    { label: 'Publication & Dissemination', key: 'publication', desc: activeCase.publicationCommunication || (activeCase.journey && activeCase.journey.publication) || '' },
  ];

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-950 via-teal-950 to-slate-900 text-white rounded-2xl p-6 shadow-xl border border-emerald-900/40">
        <div className="max-w-4xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Real-World Scientific Archetypes</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Follow a Complete Research Project
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Examine how authentic pharmaceutical investigations progressed from bench problems and literature gaps all the way to peer-reviewed publication.
          </p>
        </div>
      </div>

      {/* Case Studies Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {RESEARCH_CASE_STUDIES.map((cs) => {
          const isSelected = cs.id === selectedCaseId;
          return (
            <button
              key={cs.id}
              onClick={() => {
                setSelectedCaseId(cs.id);
                setActiveStageStep(0);
              }}
              className={`p-4 rounded-xl border text-left transition flex flex-col justify-between space-y-3 ${
                isSelected
                  ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-500 shadow-md ring-2 ring-emerald-500/20'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200">
                    {cs.discipline}
                  </span>
                  <span className="text-[10px] font-medium text-slate-400">
                    {cs.academicLevel || 'Study'}
                  </span>
                </div>
                <h3 className="font-bold text-xs text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                  {cs.title}
                </h3>
              </div>

              <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                <span>View 14-Stage Breakdown</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Case Study Active Deep-Dive */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6 shadow-xs">
        {/* Case Header */}
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                {activeCase.discipline}
              </span>
              <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                Level: {activeCase.academicLevel || 'Peer-Reviewed Study'}
              </span>
              {(activeCase.citationOrContext || activeCase.publishedCitation) && (
                <span className="text-xs font-serif text-slate-500 dark:text-slate-400">
                  📖 {activeCase.citationOrContext || activeCase.publishedCitation}
                </span>
              )}
            </div>

            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
              {activeCase.title}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {activeCase.literatureBackground || activeCase.abstractSummary || activeCase.problem}
            </p>
          </div>

          <button
            onClick={() => onLoadAsProjectTemplate(activeCase)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-2 transition shadow-sm shrink-0 self-start"
          >
            <Layers className="w-4 h-4" />
            <span>Load as Project Template</span>
          </button>
        </div>

        {/* 14-Step Interactive Timeline Bar */}
        <div className="space-y-3">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
            Select Stage to Inspect Research Progression:
          </span>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 custom-scrollbar">
            {journeySteps.map((step, idx) => {
              const isCurrent = activeStageStep === idx;
              return (
                <button
                  key={step.key}
                  onClick={() => setActiveStageStep(idx)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition shrink-0 flex items-center gap-1.5 ${
                    isCurrent
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <span className="opacity-75">{idx + 1}.</span>
                  <span>{step.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Stage Content Box */}
        <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-emerald-600 text-white font-bold text-xs flex items-center justify-center">
                {activeStageStep + 1}
              </span>
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                Stage {activeStageStep + 1}: {journeySteps[activeStageStep].label}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveStageStep(Math.max(0, activeStageStep - 1))}
                disabled={activeStageStep === 0}
                className="px-2.5 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                onClick={() => setActiveStageStep(Math.min(journeySteps.length - 1, activeStageStep + 1))}
                disabled={activeStageStep === journeySteps.length - 1}
                className="px-2.5 py-1 text-xs font-medium rounded bg-emerald-600 text-white disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-normal">
            {(() => {
              const d = journeySteps[activeStageStep].desc;
              if (typeof d === 'string') return d;
              return d?.details || d?.summary || d?.outcome || d?.rationale || '';
            })()}
          </div>
        </div>

        {/* Key Takeaways & Learning Lessons for Student Researchers */}
        <div className="p-5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 space-y-3">
          <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300 font-bold text-xs">
            <Lightbulb className="w-4 h-4 text-amber-500" />
            <span>Key Research Lessons & Takeaways:</span>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {(activeCase.keyLessons || [
              'Systematic problem formulation with literature grounding prevents exploratory pitfalls.',
              'Design of Experiments (DoE) ensures robust statistical modeling of formulation and assay parameters.',
              'Transparent reporting of limitations and negative results upholds scientific integrity.',
              'Method validation conforming to ICH/USP standards is mandatory for translational reproducibility.'
            ]).map((lesson, idx) => (
              <li
                key={idx}
                className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2 bg-white/60 dark:bg-slate-900/60 p-2.5 rounded-lg border border-amber-100 dark:border-amber-900/30"
              >
                <span className="text-amber-500 font-bold">✓</span>
                <span>{lesson}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
