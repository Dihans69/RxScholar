import React, { useState } from 'react';
import {
  Microscope,
  BookOpen,
  Sparkles,
  Award,
  Plus,
  ShieldCheck,
  ExternalLink,
  ChevronRight,
  Info,
} from 'lucide-react';

interface ResearchHeaderProps {
  totalPapers: number;
  filteredCount: number;
  onSubmitClick: () => void;
  onBrowseCategoriesClick: () => void;
}

export const ResearchHeader: React.FC<ResearchHeaderProps> = ({
  totalPapers,
  filteredCount,
  onSubmitClick,
  onBrowseCategoriesClick,
}) => {
  const [showPolicyNotice, setShowPolicyNotice] = useState(false);

  return (
    <div className="space-y-4">
      {/* Main Hub Hero Card */}
      <div className="relative overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs p-6 sm:p-8">
        {/* Subtle decorative background gradient */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-100/40 dark:bg-purple-950/20 rounded-full blur-3xl -z-10 pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-64 h-64 bg-indigo-100/30 dark:bg-indigo-950/20 rounded-full blur-2xl -z-10 pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 text-xs font-bold uppercase tracking-wider">
                <Microscope className="w-3.5 h-3.5" />
                <span>RxScholar Research Hub</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold">
                <Award className="w-3.5 h-3.5 text-amber-500" />
                <span>16 Pharmacy Disciplines</span>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold font-serif text-slate-900 dark:text-white tracking-tight leading-tight">
              Pharmaceutical & Biomedical Research Discovery
            </h1>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Explore peer-reviewed breakthroughs from <em>Nature Nanotechnology</em>, <em>The Lancet</em>, <em>ACS Analytical Chemistry</em>, and international journals. Each entry features structured methodology, key findings, and AI synthesis.
            </p>

            {/* Quick Stat Badges */}
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-purple-500" />
                <span><strong>{totalPapers}</strong> Indexed Papers & Summaries</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                <span><strong>100%</strong> Peer-Reviewed & Verified</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-cyan-500" />
                <span><strong>AI</strong> Structured Synthesis Ready</span>
              </div>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
            <button
              id="submit-research-header-btn"
              onClick={onSubmitClick}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-sm transition hover:shadow-md"
            >
              <Plus className="w-4 h-4" />
              <span>Submit Research for Review</span>
            </button>

            <button
              id="browse-categories-btn"
              onClick={onBrowseCategoriesClick}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition"
            >
              <span>Explore 16 Categories</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <button
              onClick={() => setShowPolicyNotice(!showPolicyNotice)}
              className="text-[11px] text-slate-500 dark:text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 flex items-center justify-center lg:justify-start gap-1 transition"
            >
              <Info className="w-3.5 h-3.5" />
              <span>Academic Publishing Notice</span>
            </button>
          </div>
        </div>

        {/* Collapsible Policy Notice */}
        {showPolicyNotice && (
          <div className="mt-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-2 animate-fade-in">
            <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Academic Integrity & Citation Standards</span>
            </div>
            <p className="leading-relaxed text-[11px]">
              RxScholar indexes and summarizes peer-reviewed research for educational and clinical learning. RxScholar does not claim ownership of external research and links directly to authoritative publishers and repositories via official Digital Object Identifiers (DOIs). Full copyright rests with original authors and publishers.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
