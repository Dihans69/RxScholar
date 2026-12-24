import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type {
  CaseScoreBreakdown,
  CaseSubmissionDraft,
  ClinicalCaseScenario,
} from '../../types/clinicalCases';

export const CaseDebriefPanel: React.FC<{
  scenario: ClinicalCaseScenario;
  draft: CaseSubmissionDraft;
  score: CaseScoreBreakdown;
  onRetry: () => void;
  onBackToCatalog: () => void;
  onNavigateTab?: (tabId: string) => void;
}> = ({ scenario, draft, score, onRetry, onBackToCatalog, onNavigateTab }) => {
  const chosenDx = scenario.diagnosisOptions.find((d) => d.id === draft.selectedDiagnosisId);
  const correctDx = scenario.diagnosisOptions.find((d) => d.isCorrect);

  return (
    <div className="space-y-8">
      {/* Rubric Summary Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Case Debrief · {scenario.code} · {scenario.specialty}
            </div>
            <h3 className="text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
              {score.gradeLabel} — <span className="font-mono tabular-nums">{score.totalScore} / 100</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">{score.workupEfficiencyNote}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry Case
            </button>
            <button
              type="button"
              onClick={onBackToCatalog}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
            >
              Browse More Cases
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-4 border-t border-slate-100 dark:border-slate-800">
          {[
            { label: 'Diagnosis', val: score.diagnosisScore, max: 30 },
            { label: 'Problem Identification (DRPs)', val: score.drpScore, max: 20 },
            { label: 'Therapeutic Safety & Orders', val: score.interventionScore, max: 30 },
            { label: 'Monitoring & Counseling', val: score.monitoringCounselingScore, max: 20 },
          ].map((m) => {
            const pct = Math.round((m.val / m.max) * 100);
            return (
              <div key={m.label} className="space-y-1.5">
                <div className="text-xs text-slate-500 dark:text-slate-400">{m.label}</div>
                <div className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-white">
                  {m.val} <span className="text-xs font-normal text-slate-400">/ {m.max}</span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      pct >= 80 ? 'bg-emerald-600' : pct >= 55 ? 'bg-amber-500' : 'bg-rose-600'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Patient Safety Alerts if Harmful Order Chosen */}
      {score.harmfulAlerts.length > 0 && (
        <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 rounded-xl p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-rose-800 dark:text-rose-200">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Patient Safety Alert — Contraindicated or Harmful Order Selected
          </div>
          <div className="space-y-2">
            {score.harmfulAlerts.map((a, idx) => (
              <div key={idx} className="text-xs text-rose-900 dark:text-rose-200 leading-relaxed">
                <span className="font-semibold">{a.order}:</span> {a.alert}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Diagnosis Review */}
      <section className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-6">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">1. Diagnostic Assessment</h4>
        <div className="space-y-2 text-xs leading-relaxed">
          <div className="flex items-start gap-2">
            {chosenDx?.isCorrect ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            )}
            <div>
              <span className="font-semibold text-slate-900 dark:text-white">Your selection: </span>
              <span className="text-slate-700 dark:text-slate-300">
                {chosenDx?.label || 'No diagnosis selected'}
              </span>
              {chosenDx && (
                <p className="text-slate-600 dark:text-slate-400 mt-1">{chosenDx.rationale}</p>
              )}
            </div>
          </div>
          {!chosenDx?.isCorrect && correctDx && (
            <div className="pl-6 pt-1 text-slate-700 dark:text-slate-300">
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">Optimal diagnosis: </span>
              {correctDx.label}
              <p className="text-slate-600 dark:text-slate-400 mt-1">{correctDx.rationale}</p>
            </div>
          )}
        </div>
      </section>

      {/* DRP Review */}
      <section className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-6">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">2. Drug-Related Problems Review</h4>
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {scenario.drpOptions.map((drp) => {
            const picked = draft.selectedDrpIds.includes(drp.id);
            const good = (picked && drp.isCorrect) || (!picked && !drp.isCorrect);
            return (
              <div key={drp.id} className="py-3 flex items-start justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <div className="text-slate-500 dark:text-slate-400">
                    {drp.category} · {drp.isCorrect ? 'True DRP' : 'Not applicable'}
                  </div>
                  <div className="font-medium text-slate-900 dark:text-slate-100">{drp.statement}</div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{drp.rationale}</p>
                </div>
                <span
                  className={`text-[11px] font-medium shrink-0 ${
                    good ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {picked ? (drp.isCorrect ? 'Identified' : 'Over-called') : drp.isCorrect ? 'Missed' : 'Correctly excluded'}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Intervention Review */}
      <section className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-6">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">3. Therapeutic Orders Evaluation</h4>
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {scenario.interventionOptions.map((opt) => {
            const picked = draft.selectedInterventionIds.includes(opt.id);
            const labelMap = {
              optimal: 'Optimal',
              acceptable: 'Acceptable alternative',
              suboptimal: 'Suboptimal',
              harmful: 'Contraindicated / Harmful',
            };
            const colorMap = {
              optimal: 'text-emerald-700 dark:text-emerald-400',
              acceptable: 'text-teal-700 dark:text-teal-400',
              suboptimal: 'text-amber-700 dark:text-amber-400',
              harmful: 'text-rose-700 dark:text-rose-400',
            };
            return (
              <div key={opt.id} className="py-3 flex items-start justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <div className="text-slate-500 dark:text-slate-400">
                    {opt.actionType} · <span className={colorMap[opt.classification]}>{labelMap[opt.classification]}</span>
                  </div>
                  <div className="font-medium text-slate-900 dark:text-slate-100">{opt.order}</div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{opt.rationale}</p>
                </div>
                <span className="text-[11px] font-medium text-slate-500 shrink-0">
                  {picked ? 'Ordered' : 'Not ordered'}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Monitoring & Counseling Missed Summary */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Monitoring Priorities</h4>
          <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
            {scenario.monitoringOptions.map((m) => {
              const picked = draft.selectedMonitoringIds.includes(m.id);
              return (
                <li key={m.id} className="leading-relaxed">
                  <span className="font-medium text-slate-900 dark:text-white">{m.parameter}</span>{' '}
                  <span className="text-slate-500">({m.timeframe})</span> ·{' '}
                  <span className={m.isRequired ? (picked ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400') : 'text-slate-500'}>
                    {m.isRequired ? (picked ? 'Selected' : 'Missed required') : 'Optional / low-yield'}
                  </span>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">{m.rationale}</div>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Patient Counseling Key Points</h4>
          <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
            {scenario.counselingOptions.map((c) => {
              const picked = draft.selectedCounselingIds.includes(c.id);
              return (
                <li key={c.id} className="leading-relaxed">
                  <span className="text-slate-900 dark:text-white font-medium">{c.point}</span> ·{' '}
                  <span className={c.isEssential ? (picked ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400') : 'text-slate-500'}>
                    {c.isEssential ? (picked ? 'Covered' : 'Missed essential') : 'Incorrect / avoid'}
                  </span>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">{c.rationale}</div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Pearls & Guidelines */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2.5">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            High-Yield Pharmacology Pearls
          </h4>
          <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 list-disc pl-5 leading-relaxed">
            {scenario.pharmacologyPearls.map((p, idx) => (
              <li key={idx}>{p}</li>
            ))}
          </ul>
        </div>
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
            Guideline References &amp; Further Study
          </h4>
          <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc pl-5">
            {scenario.guidelineReferences.map((ref, idx) => (
              <li key={idx}>{ref}</li>
            ))}
          </ul>
          {onNavigateTab && scenario.crossLinks.length > 0 && (
            <div className="pt-2 space-y-1.5">
              {scenario.crossLinks.map((lnk) => (
                <button
                  key={lnk.tab}
                  type="button"
                  onClick={() => onNavigateTab(lnk.tab)}
                  className="w-full text-left flex items-center justify-between gap-2 py-2 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 text-xs transition-colors"
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{lnk.label}</div>
                    <div className="text-[11px] text-slate-500">{lnk.note}</div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {draft.clinicalNote.trim() && (
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">Your Submitted SOAP / Assessment Note</h4>
          <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
            {draft.clinicalNote}
          </p>
        </div>
      )}
    </div>
  );
};
