import React, { useState } from 'react';
import {
  Award,
  Trophy,
  Star,
  CheckCircle2,
  Lock,
  Sparkles,
  Flame,
  Pill,
  TestTubes,
  CheckSquare,
  Atom,
  BookOpen,
  FileText,
  Layers,
  ShieldCheck,
  ChevronRight,
  Filter,
  Info,
  X,
} from 'lucide-react';
import { ScholarBadge, AchievementRarity, AchievementCategory, UserProfile } from '../../types';
import { AchievementService } from '../../services/achievementService';

interface ScholarAchievementsSectionProps {
  currentUser?: UserProfile | null;
  onNavigateToTab?: (tab: string, targetId?: string) => void;
}

export const ScholarAchievementsSection: React.FC<ScholarAchievementsSectionProps> = ({
  currentUser,
  onNavigateToTab,
}) => {
  const [badges, setBadges] = useState<ScholarBadge[]>(() =>
    AchievementService.getAllBadges(currentUser)
  );
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedRarity, setSelectedRarity] = useState<string>('all');
  const [selectedBadge, setSelectedBadge] = useState<ScholarBadge | null>(null);

  // Refresh badges
  const refreshBadges = () => {
    setBadges(AchievementService.getAllBadges(currentUser));
  };

  const unlockedCount = badges.filter((b) => b.isUnlocked).length;
  const totalCount = badges.length;
  const totalXPEarned = badges
    .filter((b) => b.isUnlocked)
    .reduce((sum, b) => sum + b.xpReward, 0);
  const completionPercentage = Math.round((unlockedCount / totalCount) * 100);

  const getBadgeIcon = (iconName: string) => {
    switch (iconName) {
      case 'Pill':
        return <Pill className="w-5 h-5" />;
      case 'TestTubes':
        return <TestTubes className="w-5 h-5" />;
      case 'CheckSquare':
        return <CheckSquare className="w-5 h-5" />;
      case 'Atom':
        return <Atom className="w-5 h-5" />;
      case 'BookOpen':
        return <BookOpen className="w-5 h-5" />;
      case 'FileText':
        return <FileText className="w-5 h-5" />;
      case 'Layers':
        return <Layers className="w-5 h-5" />;
      case 'ShieldCheck':
        return <ShieldCheck className="w-5 h-5" />;
      case 'Flame':
        return <Flame className="w-5 h-5" />;
      case 'Award':
      default:
        return <Award className="w-5 h-5" />;
    }
  };

  const getRarityBadgeStyle = (rarity: AchievementRarity, isUnlocked: boolean) => {
    if (!isUnlocked) {
      return {
        bg: 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700',
        ring: 'border-slate-200 dark:border-slate-800',
        iconBg: 'bg-slate-100 dark:bg-slate-800 text-slate-400',
      };
    }
    switch (rarity) {
      case 'Diamond':
        return {
          bg: 'bg-cyan-100 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 border-cyan-300 dark:border-cyan-700',
          ring: 'border-cyan-400/50 shadow-cyan-500/10 shadow-lg',
          iconBg: 'bg-gradient-to-tr from-cyan-500 to-blue-500 text-white',
        };
      case 'Platinum':
        return {
          bg: 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-700',
          ring: 'border-purple-400/50 shadow-purple-500/10 shadow-lg',
          iconBg: 'bg-gradient-to-tr from-purple-500 to-indigo-600 text-white',
        };
      case 'Gold':
        return {
          bg: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700',
          ring: 'border-amber-400/50 shadow-amber-500/10 shadow-lg',
          iconBg: 'bg-gradient-to-tr from-amber-400 to-yellow-500 text-slate-950',
        };
      case 'Silver':
        return {
          bg: 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-600',
          ring: 'border-slate-300 dark:border-slate-600 shadow-xs',
          iconBg: 'bg-gradient-to-tr from-slate-400 to-slate-600 text-white',
        };
      case 'Bronze':
      default:
        return {
          bg: 'bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 border-orange-300 dark:border-orange-700',
          ring: 'border-orange-300 dark:border-orange-800 shadow-xs',
          iconBg: 'bg-gradient-to-tr from-orange-500 to-amber-600 text-white',
        };
    }
  };

  const filteredBadges = badges.filter((b) => {
    const matchesCat = selectedCategory === 'all' || b.category === selectedCategory;
    const matchesRarity = selectedRarity === 'all' || b.rarity === selectedRarity;
    return matchesCat && matchesRarity;
  });

  return (
    <div id="scholar-achievements-container" className="space-y-6">
      {/* Overview Banner Card */}
      <div className="bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white border border-teal-800/40 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-teal-500/20 border border-teal-400/30 text-teal-300">
                <Trophy className="w-6 h-6" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-serif text-white tracking-tight">
                Scholar Achievements & Competency Badges
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-teal-100/80 max-w-2xl leading-relaxed">
              Earn certified academic badges by solving licensing MCQs, researching molecular compounds, reviewing syllabus monographs, and completing laboratory simulations.
            </p>
          </div>

          <div className="flex items-center gap-4 bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 shrink-0">
            <div className="text-center px-2">
              <div className="text-xs text-teal-200 font-medium">Badges Unlocked</div>
              <div className="text-2xl font-bold text-white font-serif mt-0.5">
                {unlockedCount} <span className="text-sm font-normal text-teal-300">/ {totalCount}</span>
              </div>
            </div>

            <div className="h-10 w-px bg-white/20" />

            <div className="text-center px-2">
              <div className="text-xs text-teal-200 font-medium">Achievement XP</div>
              <div className="text-2xl font-bold text-amber-300 font-serif mt-0.5">
                +{totalXPEarned}
              </div>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-6 pt-4 border-t border-white/10 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-teal-200">
            <span>Overall Scholar Mastery Progress</span>
            <span className="font-bold">{completionPercentage}% Completed</span>
          </div>
          <div className="w-full h-2.5 bg-black/40 rounded-full overflow-hidden p-0.5">
            <div
              className="h-full bg-gradient-to-r from-teal-400 via-emerald-400 to-amber-400 rounded-full transition-all duration-500"
              style={{ width: `${completionPercentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-thin py-1">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
              selectedCategory === 'all'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            All Disciplines
          </button>
          <button
            onClick={() => setSelectedCategory('drugs')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
              selectedCategory === 'drugs'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Drugs & Compounds
          </button>
          <button
            onClick={() => setSelectedCategory('mcq')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
              selectedCategory === 'mcq'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            MCQs & Exams
          </button>
          <button
            onClick={() => setSelectedCategory('lab')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
              selectedCategory === 'lab'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Lab & Formulations
          </button>
          <button
            onClick={() => setSelectedCategory('research')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
              selectedCategory === 'research'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Research & Papers
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">Rarity:</span>
          <select
            value={selectedRarity}
            onChange={(e) => setSelectedRarity(e.target.value)}
            className="px-2.5 py-1 text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 font-medium"
          >
            <option value="all">All Tiers</option>
            <option value="Diamond">Diamond</option>
            <option value="Platinum">Platinum</option>
            <option value="Gold">Gold</option>
            <option value="Silver">Silver</option>
            <option value="Bronze">Bronze</option>
          </select>
        </div>
      </div>

      {/* Badges Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredBadges.map((badge) => {
          const style = getRarityBadgeStyle(badge.rarity, badge.isUnlocked);
          const current = Math.min(badge.currentCount || 0, badge.targetCount);
          const pct = Math.round((current / badge.targetCount) * 100);

          return (
            <div
              key={badge.id}
              id={`achievement-card-${badge.id}`}
              onClick={() => setSelectedBadge(badge)}
              className={`p-5 rounded-2xl border transition-all duration-300 transform-gpu hover:-translate-y-1 hover:shadow-xl cursor-pointer flex flex-col justify-between group ${
                badge.isUnlocked
                  ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-teal-400'
                  : 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800/60 opacity-80 hover:opacity-100'
              }`}
            >
              <div className="space-y-3">
                {/* Header Meta */}
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-md transition-transform duration-300 group-hover:scale-110 ${style.iconBg}`}
                  >
                    {getBadgeIcon(badge.iconName)}
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${style.bg}`}
                    >
                      {badge.rarity} Tier
                    </span>
                    <span className="text-[10px] text-amber-500 font-bold">
                      +{badge.xpReward} XP
                    </span>
                  </div>
                </div>

                {/* Badge Title & Description */}
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-400 transition">
                      {badge.title}
                    </h3>
                    {badge.isUnlocked ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                    {badge.description}
                  </p>
                </div>
              </div>

              {/* Progress Bar & Status */}
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Requirement:</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {current} / {badge.targetCount} ({pct}%)
                  </span>
                </div>

                <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      badge.isUnlocked ? 'bg-teal-500' : 'bg-slate-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {badge.unlockedAt && (
                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium pt-0.5">
                    Unlocked on {new Date(badge.unlockedAt).toLocaleDateString()}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Badge Detail Modal */}
      {selectedBadge && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-teal-600 dark:text-teal-400 uppercase tracking-wider">
                Scholar Badge Details
              </span>
              <button
                onClick={() => setSelectedBadge(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-center space-y-3 pt-2">
              <div
                className={`w-20 h-20 mx-auto rounded-2xl flex items-center justify-center shadow-xl ${
                  getRarityBadgeStyle(selectedBadge.rarity, selectedBadge.isUnlocked).iconBg
                }`}
              >
                <div className="scale-150">{getBadgeIcon(selectedBadge.iconName)}</div>
              </div>

              <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white font-serif">
                  {selectedBadge.title}
                </h3>
                <div className="flex items-center justify-center gap-2 mt-1">
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {selectedBadge.rarity} Rarity
                  </span>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                    +{selectedBadge.xpReward} XP Points
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-sm mx-auto">
                {selectedBadge.description}
              </p>
            </div>

            {/* Requirement Box */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
              <div className="font-bold text-slate-800 dark:text-slate-200">Unlock Condition:</div>
              <p className="text-slate-600 dark:text-slate-400">{selectedBadge.requirementDescription}</p>
              {selectedBadge.syllabusArea && (
                <div className="text-[11px] text-teal-600 dark:text-teal-400 font-medium">
                  Curriculum Domain: {selectedBadge.syllabusArea}
                </div>
              )}
            </div>

            {/* Navigation Shortcut to progress */}
            <div className="flex items-center gap-2">
              {selectedBadge.category === 'mcq' && onNavigateToTab && (
                <button
                  onClick={() => {
                    setSelectedBadge(null);
                    onNavigateToTab('mcq');
                  }}
                  className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                >
                  <span>Practice MCQs Now</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}

              {selectedBadge.category === 'drugs' && onNavigateToTab && (
                <button
                  onClick={() => {
                    setSelectedBadge(null);
                    onNavigateToTab('compounds');
                  }}
                  className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                >
                  <span>Research Compounds Database</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}

              {selectedBadge.category === 'notes' && onNavigateToTab && (
                <button
                  onClick={() => {
                    setSelectedBadge(null);
                    onNavigateToTab('notes');
                  }}
                  className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                >
                  <span>Browse Syllabus Notes</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}

              {selectedBadge.category === 'lab' && onNavigateToTab && (
                <button
                  onClick={() => {
                    setSelectedBadge(null);
                    onNavigateToTab('pharma-lab');
                  }}
                  className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                >
                  <span>Open Pharma Lab & SST</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
