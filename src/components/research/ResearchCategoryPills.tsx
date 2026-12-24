import React from 'react';
import {
  FlaskConical,
  Activity,
  Atom,
  Dna,
  Leaf,
  FileSearch,
  Stethoscope,
  Sparkles,
  Layers,
  Cpu,
  GitBranch,
  ShieldAlert,
  FileCheck,
  Bot,
  Workflow,
  Scale,
  Check,
} from 'lucide-react';
import { ResearchCategory, ResearchItem } from '../../types';
import { ALL_RESEARCH_CATEGORIES, ResearchCategoryMeta } from '../../data/researchCategories';

interface ResearchCategoryPillsProps {
  selectedCategory: string; // 'all' or specific category
  onSelectCategory: (cat: string) => void;
  researchItems: ResearchItem[];
}

const getCategoryIcon = (name: string) => {
  switch (name) {
    case 'FlaskConical':
      return FlaskConical;
    case 'Activity':
      return Activity;
    case 'Atom':
      return Atom;
    case 'Dna':
      return Dna;
    case 'Leaf':
      return Leaf;
    case 'SearchCheck':
      return FileSearch;
    case 'Stethoscope':
      return Stethoscope;
    case 'Sparkles':
      return Sparkles;
    case 'Layers':
      return Layers;
    case 'Cpu':
      return Cpu;
    case 'GitBranch':
      return GitBranch;
    case 'ShieldAlert':
      return ShieldAlert;
    case 'FileCheck':
      return FileCheck;
    case 'Bot':
      return Bot;
    case 'Workflow':
      return Workflow;
    case 'Scale':
      return Scale;
    default:
      return FlaskConical;
  }
};

export const ResearchCategoryPills: React.FC<ResearchCategoryPillsProps> = ({
  selectedCategory,
  onSelectCategory,
  researchItems,
}) => {
  // Compute count for each category
  const categoryCounts = React.useMemo(() => {
    const counts: Record<string, number> = { all: researchItems.length };
    ALL_RESEARCH_CATEGORIES.forEach((c) => {
      counts[c.id] = researchItems.filter(
        (r) =>
          r.category?.toLowerCase() === c.id.toLowerCase() ||
          r.tags?.some((t) => t.toLowerCase() === c.id.toLowerCase())
      ).length;
    });
    return counts;
  }, [researchItems]);

  return (
    <div className="space-y-3" id="research-categories-section">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Research Disciplines & Categories ({ALL_RESEARCH_CATEGORIES.length})
        </h2>
        {selectedCategory !== 'all' && (
          <button
            onClick={() => onSelectCategory('all')}
            className="text-xs font-semibold text-purple-600 dark:text-purple-400 hover:underline"
          >
            Show All ({researchItems.length})
          </button>
        )}
      </div>

      {/* Categories Scroll / Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-8 gap-2">
        {/* All Pill */}
        <button
          onClick={() => onSelectCategory('all')}
          className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition ${
            selectedCategory === 'all'
              ? 'bg-purple-600 border-purple-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-purple-300 dark:hover:border-purple-800'
          }`}
        >
          <div
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
              selectedCategory === 'all'
                ? 'bg-white/20 text-white'
                : 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400'
            }`}
          >
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-bold truncate">All Subjects</span>
            <span
              className={`block text-[10px] ${
                selectedCategory === 'all' ? 'text-purple-100' : 'text-slate-400'
              }`}
            >
              {categoryCounts['all'] || 0} papers
            </span>
          </div>
        </button>

        {/* 16 Category Pills */}
        {ALL_RESEARCH_CATEGORIES.map((cat) => {
          const Icon = getCategoryIcon(cat.iconName);
          const isSelected = selectedCategory.toLowerCase() === cat.id.toLowerCase();
          const count = categoryCounts[cat.id] || 0;

          return (
            <button
              key={cat.id}
              onClick={() => onSelectCategory(cat.id)}
              className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition group ${
                isSelected
                  ? 'bg-purple-600 border-purple-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-purple-300 dark:hover:border-purple-800 hover:bg-slate-50 dark:hover:bg-slate-850'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 group-hover:text-purple-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-[11px] font-bold truncate">{cat.name}</span>
                <span
                  className={`block text-[10px] ${
                    isSelected ? 'text-purple-100' : 'text-slate-400'
                  }`}
                >
                  {count} papers
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
