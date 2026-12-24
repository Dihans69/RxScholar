import React from 'react';
import {
  BookOpen,
  CheckSquare,
  ArrowRight,
  Layers,
  Sparkles,
  HelpCircle,
  Pill,
} from 'lucide-react';
import { SubjectCategory } from '../../types';

interface ExploreViewProps {
  categories: SubjectCategory[];
  onSelectCategory: (catId: string) => void;
  onNavigateTab: (tabId: string) => void;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  categories,
  onSelectCategory,
  onNavigateTab,
}) => {
  return (
    <div className="space-y-6 pb-16">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-2">
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 uppercase tracking-wider">
          <Layers className="w-4 h-4 text-emerald-600" />
          <span>Curriculum & Knowledge Tree</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold font-serif text-slate-900">
          Explore All 14 Pharmacy Disciplines
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 max-w-3xl leading-relaxed">
          Comprehensive curriculum structure aligned with PCI, ACPE, and international pharmacy education standards. Access structured notes, chapter quizzes, and research across every field.
        </p>
      </div>

      {/* Categories Detailed Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {categories.map((cat) => (
          <div
            key={cat.id}
            className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs hover:shadow-md hover:border-emerald-300 transition space-y-4 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="w-10 h-10 rounded-xl bg-emerald-100/80 text-emerald-800 flex items-center justify-center font-bold text-sm font-serif">
                  {cat.name.slice(0, 2).toUpperCase()}
                </span>
                <div className="flex items-center gap-2 text-xs">
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold text-[11px]">
                    {cat.notesCount} Study Notes
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-bold text-[11px]">
                    {cat.mcqCount} MCQs
                  </span>
                </div>
              </div>

              <h2 className="text-lg font-bold font-serif text-slate-900 mt-3">
                {cat.name}
              </h2>

              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                {cat.description}
              </p>

              {/* Syllabus Topics */}
              <div className="mt-3 pt-3 border-t border-slate-100">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Key Syllabus Modules:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {cat.topics.map((t) => (
                    <span
                      key={t}
                      className="px-2.5 py-1 rounded-md bg-slate-50 border border-slate-100 text-slate-700 text-[11px] font-medium"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Actions Bar */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                onClick={() => {
                  onSelectCategory(cat.id);
                  onNavigateTab('notes');
                }}
                className="flex-1 py-2 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition shadow-xs"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Browse Notes</span>
              </button>

              <button
                onClick={() => {
                  onSelectCategory(cat.id);
                  onNavigateTab('mcqs');
                }}
                className="flex-1 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 transition"
              >
                <CheckSquare className="w-3.5 h-3.5 text-emerald-700" />
                <span>Practice MCQs</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
