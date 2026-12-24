import React, { useState } from 'react';
import { DeconstructedResearchPaper } from '../../types';
import { SAMPLE_DECONSTRUCTED_PAPERS } from '../../data/researchAcademyData';
import {
  FileText,
  Sparkles,
  BookOpen,
  Layers,
  ExternalLink,
  CheckCircle2,
  Lightbulb,
  Clock,
} from 'lucide-react';

interface PaperDeconstructionViewProps {
  onNavigateToResearchPapers?: () => void;
}

export const PaperDeconstructionView: React.FC<PaperDeconstructionViewProps> = ({
  onNavigateToResearchPapers,
}) => {
  const [selectedPaperId, setSelectedPaperId] = useState<string>(SAMPLE_DECONSTRUCTED_PAPERS[0].id);
  const [activeTab, setActiveTab] = useState<'components' | 'chronology'>('components');

  const activePaper =
    SAMPLE_DECONSTRUCTED_PAPERS.find((p) => p.id === selectedPaperId) ||
    SAMPLE_DECONSTRUCTED_PAPERS[0];

  const timelineItems = activePaper.timelineSteps || activePaper.chronologicalTimeline || [];

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 text-white rounded-2xl p-6 shadow-xl border border-blue-900/40">
        <div className="max-w-4xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Anatomy of Published Science</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Research Paper Deconstruction
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Understand how top-tier pharmaceutical literature is engineered by breaking complex published manuscripts into their core scientific building blocks and chronological execution timelines.
          </p>
        </div>
      </div>

      {/* Main Container */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6 shadow-xs">
        {/* Paper Meta Card */}
        <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300">
                {activePaper.discipline}
              </span>
              <span className="text-xs text-slate-500 font-serif">
                {activePaper.journalAndYear || (activePaper.journal ? `${activePaper.journal} (${activePaper.year})` : '')}
              </span>
            </div>
            {activePaper.doi && (
              <span className="text-xs text-blue-600 dark:text-blue-400 font-mono">
                DOI: {activePaper.doi}
              </span>
            )}
          </div>

          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {activePaper.paperTitle || activePaper.title}
          </h2>
          {activePaper.abstract && (
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <strong className="text-slate-900 dark:text-slate-200">Abstract: </strong>
              {activePaper.abstract}
            </p>
          )}
        </div>

        {/* View Mode Switcher */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('components')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
                activeTab === 'components'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Deconstructed Components ({activePaper.components?.length || 0})</span>
            </button>
            <button
              onClick={() => setActiveTab('chronology')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
                activeTab === 'chronology'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>Chronological Execution Timeline</span>
            </button>
          </div>

          {onNavigateToResearchPapers && (
            <button
              onClick={onNavigateToResearchPapers}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 font-semibold"
            >
              <span>Explore Research Paper Manager</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Tab 1: Deconstructed Components */}
        {activeTab === 'components' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activePaper.components && activePaper.components.map((comp, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-slate-50/60 dark:bg-slate-850/60 border border-slate-200 dark:border-slate-800 border-l-4 border-l-blue-500 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-xs text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>{comp.componentName}</span>
                  </h3>
                  <span className="text-[10px] font-mono text-slate-400">Step {comp.order || idx + 1}</span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-normal">
                  {comp.extractedContent}
                </p>
                {comp.analysisInsight && (
                  <div className="mt-2 p-2.5 rounded-lg bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 text-[11px] text-blue-900 dark:text-blue-300 flex items-start gap-1.5">
                    <Lightbulb className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                    <span><strong>Methodological Insight:</strong> {comp.analysisInsight}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Tab 2: Chronological Timeline */}
        {activeTab === 'chronology' && (
          <div className="space-y-4">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
              Execution Timeline (Phase-by-Phase):
            </span>

            <div className="relative border-l-2 border-blue-200 dark:border-blue-900 ml-4 pl-6 space-y-6">
              {timelineItems.map((item: any, idx: number) => (
                <div key={idx} className="relative group">
                  <div className="absolute -left-[31px] top-1 w-4 h-4 rounded-full bg-blue-600 border-2 border-white dark:border-slate-900" />
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                        {item.title || item.step || `Phase ${idx + 1}`}
                      </span>
                      {item.timeframe && (
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>{item.timeframe}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-normal">
                      {item.action || item.description || ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
