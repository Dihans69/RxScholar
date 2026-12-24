import React, { useState } from 'react';
import {
  ResearchDisciplineRoadmap,
} from '../../types';
import { DISCIPLINE_ROADMAPS } from '../../data/researchAcademyData';
import {
  Layers,
  BookOpen,
  Sparkles,
  Plus,
  Atom,
  TestTubes,
  Activity,
  Leaf,
  Binary,
  Stethoscope,
  Microscope,
  CheckCircle2,
} from 'lucide-react';

interface SpecializedRoadmapsViewProps {
  onStartProjectFromTopic: (topicTitle: string, discipline: string, level: 'Beginner' | 'Intermediate' | 'Advanced') => void;
  onNavigateToRxScholarTool?: (toolId: string) => void;
}

export const SpecializedRoadmapsView: React.FC<SpecializedRoadmapsViewProps> = ({
  onStartProjectFromTopic,
  onNavigateToRxScholarTool,
}) => {
  const [selectedDisciplineId, setSelectedDisciplineId] = useState<string>(DISCIPLINE_ROADMAPS[0].id);

  const activeRoadmap = DISCIPLINE_ROADMAPS.find((d) => d.id === selectedDisciplineId) || DISCIPLINE_ROADMAPS[0];

  const getDisciplineIcon = (iconName: string) => {
    switch (iconName) {
      case 'TestTubes':
        return <TestTubes className="w-5 h-5" />;
      case 'Activity':
        return <Activity className="w-5 h-5" />;
      case 'Atom':
        return <Atom className="w-5 h-5" />;
      case 'Microscope':
        return <Microscope className="w-5 h-5" />;
      case 'Leaf':
        return <Leaf className="w-5 h-5" />;
      case 'Layers':
        return <Layers className="w-5 h-5" />;
      case 'Stethoscope':
        return <Stethoscope className="w-5 h-5" />;
      case 'Binary':
        return <Binary className="w-5 h-5" />;
      default:
        return <TestTubes className="w-5 h-5" />;
    }
  };

  const subTracks = activeRoadmap.keySubTracks || activeRoadmap.subTracks || [];

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 text-white rounded-2xl p-6 shadow-xl border border-slate-800">
        <div className="max-w-4xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold">
            <Layers className="w-3.5 h-3.5" />
            <span>Discipline-Specific Protocols</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Specialized Pharmaceutical Research Roadmaps
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Standard operating workflows tailored to the 8 core disciplines of pharmaceutical science, from wet-lab formulation to in-silico computational drug design.
          </p>
        </div>
      </div>

      {/* Discipline Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        {DISCIPLINE_ROADMAPS.map((d) => {
          const isSelected = d.id === selectedDisciplineId;
          return (
            <button
              key={d.id}
              onClick={() => setSelectedDisciplineId(d.id)}
              className={`p-3 rounded-xl border text-left transition flex flex-col justify-between gap-3 ${
                isSelected
                  ? 'bg-blue-600 text-white border-blue-500 shadow-md ring-2 ring-blue-500/30'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="p-2 rounded-lg bg-white/10 w-fit">
                {getDisciplineIcon(d.icon)}
              </div>
              <div>
                <span className="font-bold text-xs block truncate leading-tight">
                  {d.discipline}
                </span>
                <span className={`text-[10px] ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                  {(d.keySubTracks || d.subTracks || []).length} Subtracks
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Discipline Deep Dive */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-8 shadow-xs">
        {/* Top Overview */}
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="space-y-3 max-w-2xl">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                {getDisciplineIcon(activeRoadmap.icon)}
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                {activeRoadmap.discipline}
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {activeRoadmap.description}
            </p>

            {/* Subtracks Pill List */}
            <div className="pt-2 flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-bold text-slate-500 mr-1">Focus Areas:</span>
              {subTracks.map((sub, idx) => (
                <span
                  key={idx}
                  className="text-xs px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                >
                  {sub}
                </span>
              ))}
            </div>
          </div>

          {/* Quick Stats / Summary Box */}
          <div className="p-4 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 space-y-2 shrink-0 md:w-72">
            <span className="text-xs font-bold text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Discipline Summary
            </span>
            <div className="space-y-1 text-xs text-blue-700 dark:text-blue-300">
              <p>• {subTracks.length} Specialized Sub-Disciplines</p>
              <p>• {activeRoadmap.standardWorkflow?.length || 0} Step Standard Workflow</p>
              <p>• {activeRoadmap.recommendedTopics?.length || 0} Vetted Student Research Topics</p>
            </div>
          </div>
        </div>

        {/* Step-by-Step Discipline Workflow */}
        <div className="space-y-4">
          <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-600" />
            Standard Experimental & Analytical Workflow
          </h3>

          <div className="space-y-3">
            {(activeRoadmap.standardWorkflow || []).map((stepText, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200/80 dark:border-slate-800 flex items-start gap-3"
              >
                <div className="w-7 h-7 rounded-lg bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </div>
                <div className="space-y-1">
                  <h4 className="font-bold text-xs text-slate-900 dark:text-slate-100">
                    Step {idx + 1}
                  </h4>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {stepText}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recommended Research Project Topics */}
        <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-600" />
            Vetted Research Topics for {activeRoadmap.discipline}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeRoadmap.recommendedTopics.map((topic, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400 transition flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        topic.level === 'Beginner'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : topic.level === 'Intermediate'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                          : 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                      }`}
                    >
                      {topic.level}
                    </span>
                  </div>

                  <h4 className="font-bold text-xs text-slate-900 dark:text-slate-100 leading-snug">
                    {topic.title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
                    {topic.rationale || topic.description || ''}
                  </p>

                  {topic.suggestedTools && topic.suggestedTools.length > 0 && (
                    <div className="pt-1 flex items-center gap-1 flex-wrap">
                      <span className="text-[10px] text-slate-400">Tools:</span>
                      {topic.suggestedTools.map((tool, tIdx) => (
                        <span
                          key={tIdx}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                        >
                          {tool}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  onClick={() =>
                    onStartProjectFromTopic(topic.title, activeRoadmap.discipline, topic.level)
                  }
                  className="w-full py-2 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Start Project in Builder</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
