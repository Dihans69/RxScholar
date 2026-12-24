import React, { useState } from 'react';
import {
  TrendingUp,
  Target,
  AlertTriangle,
  Plus,
  Trash2,
  RotateCcw,
  BookOpen,
  Layers,
  Award,
  Sparkles,
} from 'lucide-react';
import type { PharmacyLearningProgressSummary } from '../../types/pharmacyNotesTypes';
import { PharmacyNotesService } from '../../services/pharmacyNotesService';

interface LearningProgressDashboardProps {
  summary: PharmacyLearningProgressSummary | null;
  onRefresh: () => void;
  onLaunchAction?: (actionType: string, topic?: string, subjectName?: string) => void;
}

export const LearningProgressDashboard: React.FC<LearningProgressDashboardProps> = ({
  summary,
  onRefresh,
  onLaunchAction,
}) => {
  const [goalTitle, setGoalTitle] = useState('');
  const [goalType, setGoalType] = useState<'notes' | 'topics' | 'quizzes' | 'flashcards'>('topics');
  const [goalCount, setGoalCount] = useState(5);
  const [confirmClear, setConfirmClear] = useState(false);

  if (!summary) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
        Loading real study analytics from backend...
      </div>
    );
  }

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    await PharmacyNotesService.addStudyGoal({
      title: goalTitle.trim(),
      targetType: goalType,
      targetCount: Math.max(1, Number(goalCount) || 5),
    });
    setGoalTitle('');
    onRefresh();
  };

  const handleClear = async () => {
    await PharmacyNotesService.clearProgressHistory('all_progress');
    setConfirmClear(false);
    onRefresh();
  };

  const maxWeekly = Math.max(
    1,
    ...(summary.weeklyActivity || []).map(
      (d) => d.notesCreated + d.quizzesCompleted + d.flashcardsReviewed
    )
  );

  return (
    <div className="space-y-6">
      {/* Real Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Notes Created', val: summary.notesCreatedCount, cls: 'text-white' },
          { label: 'Topics Studied', val: summary.topicsStudiedCount, cls: 'text-teal-300' },
          { label: 'Topics Mastered', val: summary.topicsCompletedCount, cls: 'text-emerald-400' },
          { label: 'Quizzes Done', val: summary.quizzesCompletedCount, cls: 'text-sky-300' },
          { label: 'Avg Quiz Score', val: `${summary.averageQuizScorePercent}%`, cls: 'text-amber-300' },
          { label: 'Flashcards Due', val: summary.flashcardsDueCount, cls: 'text-rose-300' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <div className="text-[11px] text-slate-400 font-medium">{kpi.label}</div>
            <div className={`text-2xl font-extrabold font-mono tabular-nums mt-1 ${kpi.cls}`}>
              {kpi.val}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Weekly Activity Chart */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-teal-400" />
              7-Day Real Study Activity
            </h4>
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-rose-950 border border-slate-700 text-[11px] text-slate-300 hover:text-rose-300 flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Progress History
            </button>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-40 pt-4">
            {(summary.weeklyActivity || []).map((day) => {
              const total = day.notesCreated + day.quizzesCompleted + day.flashcardsReviewed;
              const pct = Math.round((total / maxWeekly) * 100);
              return (
                <div key={day.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] font-mono text-slate-400 tabular-nums">{total}</span>
                  <div className="w-full max-w-[34px] bg-slate-950 rounded-t-lg h-28 flex items-end overflow-hidden border border-slate-800">
                    <div
                      className="w-full bg-teal-500/80 rounded-t-md transition-all"
                      style={{ height: `${Math.max(4, pct)}%` }}
                      title={`Notes: ${day.notesCreated}, Quizzes: ${day.quizzesCompleted}, Cards: ${day.flashcardsReviewed}`}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">{day.date.slice(5)}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Custom Study Goals */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <Target className="w-4 h-4 text-teal-400" />
            My Study Goals
          </h4>

          <form onSubmit={handleAddGoal} className="flex flex-wrap gap-2 text-xs">
            <input
              type="text"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="Goal title (e.g., Master Autonomic Pharmacology)..."
              className="flex-1 min-w-[160px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-white"
            />
            <select
              value={goalType}
              onChange={(e) => setGoalType(e.target.value as any)}
              className="bg-slate-950 border border-slate-700 rounded-xl px-2 py-1.5 text-white"
            >
              <option value="topics">Topics</option>
              <option value="notes">Notes</option>
              <option value="quizzes">Quizzes</option>
              <option value="flashcards">Flashcards</option>
            </select>
            <input
              type="number"
              min={1}
              value={goalCount}
              onChange={(e) => setGoalCount(Number(e.target.value) || 1)}
              className="w-16 bg-slate-950 border border-slate-700 rounded-xl px-2 py-1.5 text-white"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </form>

          <div className="space-y-2 max-h-44 overflow-y-auto">
            {(summary.goals || []).length === 0 ? (
              <p className="text-xs text-slate-500">No study goals configured yet.</p>
            ) : (
              summary.goals.map((g) => (
                <div
                  key={g.id}
                  className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">{g.title}</div>
                    <div className="text-[11px] text-slate-400">
                      Target: {g.targetCount} {g.targetType}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await PharmacyNotesService.deleteStudyGoal(g.id);
                      onRefresh();
                    }}
                    className="text-rose-400 hover:text-rose-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Measured Weak Topics & Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            Measured Weak Topics & Quiz Gaps
          </h4>
          {summary.weakTopics.length === 0 ? (
            <p className="text-xs text-slate-400">
              No weak topics flagged yet — complete a practice quiz or flag difficult flashcards to measure real topic gaps.
            </p>
          ) : (
            summary.weakTopics.map((wt, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-white">{wt.topic}</div>
                  <div className="text-[11px] text-slate-400">
                    {wt.subjectName} • Accuracy: {wt.accuracyPercent}% ({wt.attempts} attempts)
                  </div>
                </div>
                {onLaunchAction && (
                  <button
                    type="button"
                    onClick={() => onLaunchAction('generate-note', wt.topic, wt.subjectName)}
                    className="px-3 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-semibold"
                  >
                    Revise
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-teal-400" />
            Personalized Next Study Actions
          </h4>
          {summary.recommendations.length === 0 ? (
            <p className="text-xs text-slate-400">
              Generate notes or practice flashcards to populate adaptive study recommendations.
            </p>
          ) : (
            summary.recommendations.map((rec, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-white">{rec.title}</div>
                  <div className="text-[11px] text-slate-400">{rec.reason}</div>
                </div>
                {onLaunchAction && (
                  <button
                    type="button"
                    onClick={() => onLaunchAction(rec.actionType, rec.topic, rec.subjectName)}
                    className="px-3 py-1 rounded-lg bg-teal-500/20 hover:bg-teal-500/30 text-teal-200 font-semibold"
                  >
                    Start
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Confirm Reset Modal */}
      {confirmClear && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-sm w-full space-y-4 text-xs">
            <h4 className="text-sm font-bold text-white">Reset Learning Progress History?</h4>
            <p className="text-slate-300">
              This clears your quiz attempts, activity logs, and topic completion markers. Saved notes and syllabi remain untouched.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="px-4 py-1.5 rounded-xl bg-rose-600 text-white font-bold"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
