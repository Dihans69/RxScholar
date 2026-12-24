import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  History,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  CLINICAL_CASE_SCENARIOS,
  CLINICAL_SPECIALTIES,
} from '../../data/clinicalCaseData';
import { ClinicalCaseService } from '../../services/clinicalCaseService';
import type {
  CaseDifficulty,
  ClinicalCaseAttemptRecord,
  ClinicalCaseScenario,
  ClinicalSpecialty,
} from '../../types/clinicalCases';
import { ClinicalCaseWorkspace } from './ClinicalCaseWorkspace';

export const ClinicalCasesView: React.FC<{
  onNavigateTab?: (tabId: string) => void;
}> = ({ onNavigateTab }) => {
  const { user } = useAuth();
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<ClinicalCaseAttemptRecord[]>([]);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<'cases' | 'history'>('cases');

  const [query, setQuery] = useState('');
  const [specialty, setSpecialty] = useState<ClinicalSpecialty | 'All'>('All');
  const [difficulty, setDifficulty] = useState<CaseDifficulty | 'All'>('All');
  const [onlySaved, setOnlySaved] = useState(false);

  const loadData = useCallback(async () => {
    const [att, bms] = await Promise.all([
      ClinicalCaseService.listAttempts(),
      ClinicalCaseService.listBookmarks(),
    ]);
    setAttempts(att);
    setBookmarks(bms);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, user?.uid]);

  const activeScenario: ClinicalCaseScenario | null = useMemo(
    () => CLINICAL_CASE_SCENARIOS.find((c) => c.id === selectedCaseId) || null,
    [selectedCaseId]
  );

  const bestScoreByCase = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of attempts) {
      const prev = map.get(a.caseId) ?? -1;
      if (a.score.totalScore > prev) {
        map.set(a.caseId, a.score.totalScore);
      }
    }
    return map;
  }, [attempts]);

  const avgBestScore = useMemo(() => {
    if (bestScoreByCase.size === 0) return null;
    const sum = Array.from(bestScoreByCase.values()).reduce((s, n) => s + n, 0);
    return Math.round(sum / bestScoreByCase.size);
  }, [bestScoreByCase]);

  const filteredCases = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CLINICAL_CASE_SCENARIOS.filter((c) => {
      if (specialty !== 'All' && c.specialty !== specialty) return false;
      if (difficulty !== 'All' && c.difficulty !== difficulty) return false;
      if (onlySaved && !bookmarks.includes(c.id)) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.specialty.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.chiefComplaint.toLowerCase().includes(q) ||
        c.medications.some((m) => m.name.toLowerCase().includes(q))
      );
    });
  }, [query, specialty, difficulty, onlySaved, bookmarks]);

  const handleToggleBookmark = async (caseId: string) => {
    const currentlySaved = bookmarks.includes(caseId);
    const next = await ClinicalCaseService.toggleBookmark(caseId, currentlySaved);
    setBookmarks(next);
  };

  const handleCompleteAttempt = async (
    payload: Omit<ClinicalCaseAttemptRecord, 'id' | 'userId'>
  ) => {
    const saved = await ClinicalCaseService.saveAttempt(payload);
    setAttempts((prev) => [saved, ...prev]);
  };

  const handleDeleteAttempt = async (id: string) => {
    await ClinicalCaseService.deleteAttempt(id);
    setAttempts((prev) => prev.filter((a) => a.id !== id));
  };

  if (activeScenario) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <ClinicalCaseWorkspace
          scenario={activeScenario}
          isBookmarked={bookmarks.includes(activeScenario.id)}
          onToggleBookmark={() => handleToggleBookmark(activeScenario.id)}
          onBack={() => setSelectedCaseId(null)}
          onComplete={handleCompleteAttempt}
          onNavigateTab={onNavigateTab}
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-8">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Pharmacists&apos; Patient Care Process · Interactive Training
          </div>
          <h1 className="text-3xl font-semibold text-slate-900 dark:text-white tracking-tight">
            Clinical Case Studies
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Work through simulated patient charts, order targeted workups, identify drug-related problems, and recommend safe therapeutic interventions with instant guideline-grounded debriefs.
          </p>
        </div>

        {/* Clean Progress Summary */}
        <div className="flex items-center gap-6 text-left">
          <div>
            <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
              {bestScoreByCase.size}/{CLINICAL_CASE_SCENARIOS.length}
            </div>
            <div className="text-xs text-slate-500">Cases completed</div>
          </div>
          <div className="w-px h-8 bg-slate-200 dark:bg-slate-800" />
          <div>
            <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
              {avgBestScore !== null ? `${avgBestScore}%` : '—'}
            </div>
            <div className="text-xs text-slate-500">Average best score</div>
          </div>
          <div className="w-px h-8 bg-slate-200 dark:bg-slate-800" />
          <div>
            <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
              {bookmarks.length}
            </div>
            <div className="text-xs text-slate-500">Saved</div>
          </div>
        </div>
      </header>

      {/* Primary View Switcher & Notice */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('cases')}
            className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors ${
              activeTab === 'cases'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Case Library ({CLINICAL_CASE_SCENARIOS.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-md transition-colors ${
              activeTab === 'history'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Attempt History ({attempts.length})
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          {user?.uid
            ? 'Progress syncs to your account.'
            : 'Progress saves locally in this browser. Sign in to sync across devices.'}
        </p>
      </div>

      {/* CASE LIBRARY */}
      {activeTab === 'cases' && (
        <div className="space-y-6">
          {/* Filter Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search condition, drug, or case code..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
              />
            </div>

            <select
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value as ClinicalSpecialty | 'All')}
              aria-label="Filter by specialty"
              className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200"
            >
              <option value="All">All Specialties</option>
              {CLINICAL_SPECIALTIES.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
              {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setDifficulty(lvl)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    difficulty === lvl
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOnlySaved((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                onlySaved
                  ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              Saved only
            </button>
          </div>

          {/* Case Grid */}
          {filteredCases.length === 0 ? (
            <div className="py-16 text-center border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No patient scenarios match your current filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSpecialty('All');
                  setDifficulty('All');
                  setOnlySaved(false);
                }}
                className="mt-3 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredCases.map((c) => {
                const best = bestScoreByCase.get(c.id);
                const saved = bookmarks.includes(c.id);
                return (
                  <article
                    key={c.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 dark:hover:border-teal-600 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono">{c.code}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{c.specialty}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{c.difficulty}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">{c.estimatedMinutes} min</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleBookmark(c.id)}
                          aria-label={saved ? `Remove bookmark for ${c.title}` : `Save ${c.title}`}
                          className={`p-1 rounded-md transition-colors ${
                            saved
                              ? 'text-teal-600 dark:text-teal-400'
                              : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                          }`}
                        >
                          <Bookmark className="w-4 h-4" />
                        </button>
                      </div>

                      <h2 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">
                        {c.title}
                      </h2>

                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                        {c.patient.initials}, {c.patient.ageDisplay} {c.patient.sex.toLowerCase()} — {c.chiefComplaint}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {best !== undefined ? (
                          <span>
                            Best score:{' '}
                            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                              {best}/100
                            </span>
                          </span>
                        ) : (
                          'Not attempted'
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedCaseId(c.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
                      >
                        {best !== undefined ? 'Open Case' : 'Start Case'}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ATTEMPT HISTORY */}
      {activeTab === 'history' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          {attempts.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No completed case attempts yet.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('cases')}
                className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline"
              >
                Start your first patient case
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                    <th className="py-2.5 pr-4 font-medium">Completed</th>
                    <th className="py-2.5 pr-4 font-medium">Case</th>
                    <th className="py-2.5 pr-4 font-medium">Specialty</th>
                    <th className="py-2.5 pr-4 font-medium text-right">Score</th>
                    <th className="py-2.5 pr-4 font-medium">Outcome</th>
                    <th className="py-2.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {attempts.map((a) => (
                    <tr key={a.id} className="text-slate-700 dark:text-slate-300">
                      <td className="py-3 pr-4 font-mono tabular-nums whitespace-nowrap text-slate-500">
                        {new Date(a.completedAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">
                        {a.caseTitle}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap text-slate-500">{a.specialty}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {a.score.totalScore}/100
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">{a.score.gradeLabel}</td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setSelectedCaseId(a.caseId)}
                            className="text-teal-700 dark:text-teal-400 font-medium hover:underline"
                          >
                            Retry
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAttempt(a.id)}
                            aria-label={`Delete attempt for ${a.caseTitle}`}
                            className="text-slate-400 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
