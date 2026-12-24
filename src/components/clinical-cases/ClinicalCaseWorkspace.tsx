import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ClipboardCheck,
  Stethoscope,
} from 'lucide-react';
import { scoreClinicalCase } from '../../lib/clinicalCaseScoring';
import type {
  CaseScoreBreakdown,
  CaseStage,
  CaseSubmissionDraft,
  ClinicalCaseAttemptRecord,
  ClinicalCaseScenario,
} from '../../types/clinicalCases';
import { CaseCalculatorPanel } from './CaseCalculatorDrawer';
import { CaseDebriefPanel } from './CaseDebriefPanel';

const STAGES: Array<{ id: CaseStage; label: string }> = [
  { id: 'chart', label: '1. Chart & Workup' },
  { id: 'diagnosis', label: '2. Diagnosis & DRPs' },
  { id: 'intervention', label: '3. Therapeutic Plan' },
  { id: 'debrief', label: '4. Debrief' },
];

const EMPTY_DRAFT: CaseSubmissionDraft = {
  orderedWorkupIds: [],
  selectedDiagnosisId: null,
  selectedDrpIds: [],
  selectedInterventionIds: [],
  selectedMonitoringIds: [],
  selectedCounselingIds: [],
  clinicalNote: '',
};

export const ClinicalCaseWorkspace: React.FC<{
  scenario: ClinicalCaseScenario;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onBack: () => void;
  onComplete: (attempt: Omit<ClinicalCaseAttemptRecord, 'id' | 'userId'>) => Promise<void>;
  onNavigateTab?: (tabId: string) => void;
}> = ({ scenario, isBookmarked, onToggleBookmark, onBack, onComplete, onNavigateTab }) => {
  const [stage, setStage] = useState<CaseStage>('chart');
  const [draft, setDraft] = useState<CaseSubmissionDraft>(EMPTY_DRAFT);
  const [submittedScore, setSubmittedScore] = useState<CaseScoreBreakdown | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const startedAtRef = useRef<number>(Date.now());

  const toggleId = (field: 'orderedWorkupIds' | 'selectedDrpIds' | 'selectedInterventionIds' | 'selectedMonitoringIds' | 'selectedCounselingIds', id: string) => {
    setDraft((prev) => {
      const list = prev[field];
      const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      return { ...prev, [field]: next };
    });
  };

  const canGoDebrief = Boolean(submittedScore);

  const handleSubmitPlan = async () => {
    if (!draft.selectedDiagnosisId) {
      setValidationError('Select a primary diagnosis in Step 2 before submitting your care plan.');
      setStage('diagnosis');
      return;
    }
    if (draft.selectedInterventionIds.length === 0) {
      setValidationError('Select at least one therapeutic intervention order to proceed.');
      return;
    }
    setValidationError(null);
    setSubmitting(true);
    try {
      const score = scoreClinicalCase(scenario, draft);
      const durationSeconds = Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000));
      setSubmittedScore(score);
      await onComplete({
        caseId: scenario.id,
        caseTitle: scenario.title,
        specialty: scenario.specialty,
        difficulty: scenario.difficulty,
        selectedDiagnosisId: draft.selectedDiagnosisId,
        selectedDrpIds: draft.selectedDrpIds,
        selectedInterventionIds: draft.selectedInterventionIds,
        selectedMonitoringIds: draft.selectedMonitoringIds,
        selectedCounselingIds: draft.selectedCounselingIds,
        orderedWorkupIds: draft.orderedWorkupIds,
        clinicalNote: draft.clinicalNote,
        score,
        completedAt: new Date().toISOString(),
        durationSeconds,
      });
      setStage('debrief');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetry = () => {
    setDraft(EMPTY_DRAFT);
    setSubmittedScore(null);
    setValidationError(null);
    startedAtRef.current = Date.now();
    setStage('chart');
  };

  const allergySummary = useMemo(
    () =>
      scenario.patient.allergies
        .map((a) => (a.severity === 'NKDA' ? 'NKDA' : `${a.substance} (${a.reaction})`))
        .join('; '),
    [scenario.patient.allergies]
  );

  const hasSevereAllergy = scenario.patient.allergies.some((a) => a.severity === 'Severe');

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="space-y-1 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Clinical Cases
          </button>
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">
            {scenario.title}
          </h2>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono">{scenario.code}</span>
            <span aria-hidden="true">·</span>
            <span>{scenario.specialty}</span>
            <span aria-hidden="true">·</span>
            <span>{scenario.difficulty}</span>
            <span aria-hidden="true">·</span>
            <span>{scenario.setting}</span>
            <span aria-hidden="true">·</span>
            <span>Simulated training case</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleBookmark}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
            isBookmarked
              ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" />
          {isBookmarked ? 'Saved' : 'Save Case'}
        </button>
      </div>

      {/* Stage Stepper (Interactive Segmented Tabs) */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg w-fit">
        {STAGES.map((st) => {
          const disabled = st.id === 'debrief' && !canGoDebrief;
          const active = stage === st.id;
          return (
            <button
              key={st.id}
              type="button"
              disabled={disabled}
              onClick={() => setStage(st.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : disabled
                  ? 'text-slate-400 dark:text-slate-600 cursor-not-allowed'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {st.label}
            </button>
          );
        })}
      </div>

      {validationError && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-lg px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Main Split EHR Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Persistent Patient Summary Rail */}
        <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5 lg:sticky lg:top-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Stethoscope className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>Patient Summary</span>
            </div>
            <div className="text-lg font-semibold text-slate-900 dark:text-white">
              {scenario.patient.initials} · {scenario.patient.ageDisplay} · {scenario.patient.sex}
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-500">
              Weight {scenario.patient.weightKg} kg · Height {scenario.patient.heightCm} cm
            </div>
          </div>

          <div
            className={`text-xs py-2.5 px-3 rounded-lg border ${
              hasSevereAllergy
                ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200'
                : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="font-semibold mb-0.5">Allergies</div>
            <div>{allergySummary}</div>
          </div>

          {/* Vitals */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Vital Signs</div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {scenario.vitals.map((v) => (
                <div key={v.label} className="py-1.5 flex items-baseline justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">{v.label}</span>
                  <span
                    className={`font-mono tabular-nums font-medium ${
                      v.flag === 'critical'
                        ? 'text-rose-700 dark:text-rose-400'
                        : v.flag === 'high' || v.flag === 'low'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {v.value} {v.unit || ''}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Current Medications */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Active Medications ({scenario.medications.length})
            </div>
            <div className="space-y-2">
              {scenario.medications.map((m, idx) => (
                <div key={idx} className="text-xs">
                  <div className="font-medium text-slate-900 dark:text-slate-100">
                    {m.name} <span className="font-mono font-normal text-slate-500">{m.dose}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {m.route} · {m.frequency} · {m.indication}
                    {m.note ? ` · ${m.note}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* PMH & Baseline Organ Function */}
          <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="font-semibold text-slate-700 dark:text-slate-300">History &amp; Baseline</div>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              {scenario.patient.pastMedicalHistory.join(' · ')}
            </p>
            <p className="text-[11px] text-slate-500">Renal: {scenario.patient.renalBaseline}</p>
            <p className="text-[11px] text-slate-500">Hepatic: {scenario.patient.hepaticBaseline}</p>
          </div>
        </aside>

        {/* Active Reasoning Pane */}
        <div className="lg:col-span-8 space-y-6">
          {/* STAGE 1: CHART & WORKUP */}
          {stage === 'chart' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Chief Complaint
                </div>
                <p className="text-base font-medium text-slate-900 dark:text-white leading-snug">
                  “{scenario.chiefComplaint}”
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                  {scenario.hpi}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                  Social history: {scenario.patient.socialHistory}
                </p>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Physical Examination</h3>
                <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {scenario.physicalExam.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              {/* Labs Table */}
              <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Baseline Laboratory Results</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                        <th className="py-2 pr-3 font-medium">Test</th>
                        <th className="py-2 pr-3 font-medium">Panel</th>
                        <th className="py-2 pr-3 font-medium text-right">Result</th>
                        <th className="py-2 pr-3 font-medium">Unit</th>
                        <th className="py-2 font-medium">Reference</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {scenario.baselineLabs.map((lab) => (
                        <tr key={lab.name}>
                          <td className="py-2 pr-3 font-medium text-slate-900 dark:text-slate-100">{lab.name}</td>
                          <td className="py-2 pr-3 text-slate-500">{lab.panel}</td>
                          <td
                            className={`py-2 pr-3 text-right font-mono tabular-nums font-semibold ${
                              lab.flag === 'critical'
                                ? 'text-rose-700 dark:text-rose-400'
                                : lab.flag === 'high' || lab.flag === 'low'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {lab.value}
                            {lab.flag === 'high' ? ' H' : lab.flag === 'low' ? ' L' : lab.flag === 'critical' ? ' !' : ''}
                          </td>
                          <td className="py-2 pr-3 text-slate-500">{lab.unit}</td>
                          <td className="py-2 font-mono tabular-nums text-slate-500">{lab.referenceRange}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Interactive Diagnostic Workup */}
              <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Order Focused Diagnostic Workup
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Select high-yield tests or history checks to uncover additional clues before diagnosing.
                  </p>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {scenario.workupOptions.map((w) => {
                    const ordered = draft.orderedWorkupIds.includes(w.id);
                    return (
                      <div key={w.id} className="py-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{w.label}</div>
                            <div className="text-xs text-slate-500">{w.category}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleId('orderedWorkupIds', w.id)}
                            className={`px-3.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                              ordered
                                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-transparent'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-teal-500'
                            }`}
                          >
                            {ordered ? 'Ordered — Hide' : 'Order Check'}
                          </button>
                        </div>
                        {ordered && (
                          <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-xs space-y-1">
                            <div className="text-slate-800 dark:text-slate-200 leading-relaxed">{w.resultText}</div>
                            <div className="text-slate-500 dark:text-slate-400">
                              Yield: {w.yieldType} · {w.clinicalTakeaway}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {scenario.calculator && <CaseCalculatorPanel preset={scenario.calculator} />}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setStage('diagnosis')}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
                >
                  Continue to Diagnosis &amp; DRPs
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STAGE 2: DIAGNOSIS & DRPs */}
          {stage === 'diagnosis' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
              <div className="space-y-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Primary Differential Diagnosis
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">Choose the single most likely primary clinical impression.</p>
                </div>
                <div className="space-y-2">
                  {scenario.diagnosisOptions.map((dx) => {
                    const selected = draft.selectedDiagnosisId === dx.id;
                    return (
                      <button
                        key={dx.id}
                        type="button"
                        onClick={() => {
                          setDraft((prev) => ({ ...prev, selectedDiagnosisId: dx.id }));
                          setValidationError(null);
                        }}
                        className={`w-full text-left px-4 py-3.5 rounded-lg border text-sm transition-colors flex items-start gap-3 ${
                          selected
                            ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/30 text-slate-900 dark:text-white'
                            : 'border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-full border shrink-0 mt-0.5 flex items-center justify-center ${
                            selected ? 'border-teal-600 bg-teal-600' : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </span>
                        <span className="leading-snug">{dx.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Identify Drug-Related Problems (DRPs)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">Select all medication problems that apply to this patient.</p>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {scenario.drpOptions.map((drp) => {
                    const checked = draft.selectedDrpIds.includes(drp.id);
                    return (
                      <label
                        key={drp.id}
                        className="py-3 flex items-start gap-3 cursor-pointer hover:bg-slate-50/60 dark:hover:bg-slate-800/30 px-2 rounded-md transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleId('selectedDrpIds', drp.id)}
                          className="accent-teal-600 w-4 h-4 mt-0.5 shrink-0"
                        />
                        <div className="space-y-0.5">
                          <div className="text-xs text-slate-500 dark:text-slate-400">{drp.category}</div>
                          <div className="text-sm text-slate-900 dark:text-slate-100 leading-snug">{drp.statement}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStage('chart')}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Back to Chart
                </button>
                <button
                  type="button"
                  onClick={() => setStage('intervention')}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
                >
                  Continue to Therapeutic Plan
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STAGE 3: THERAPEUTIC INTERVENTION PLAN */}
          {stage === 'intervention' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
              <div className="space-y-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Pharmacotherapy Orders
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Select the safest, guideline-directed interventions. Avoid harmful or contraindicated orders.
                  </p>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {scenario.interventionOptions.map((opt) => {
                    const checked = draft.selectedInterventionIds.includes(opt.id);
                    return (
                      <label
                        key={opt.id}
                        className="py-3 flex items-start gap-3 cursor-pointer hover:bg-slate-50/60 dark:hover:bg-slate-800/30 px-2 rounded-md transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            toggleId('selectedInterventionIds', opt.id);
                            setValidationError(null);
                          }}
                          className="accent-teal-600 w-4 h-4 mt-0.5 shrink-0"
                        />
                        <div className="space-y-0.5">
                          <div className="text-xs text-slate-500 dark:text-slate-400">{opt.actionType}</div>
                          <div className="text-sm text-slate-900 dark:text-slate-100 leading-snug">{opt.order}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Monitoring Plan</h3>
                <div className="space-y-2">
                  {scenario.monitoringOptions.map((m) => (
                    <label
                      key={m.id}
                      className="flex items-start gap-3 py-1.5 cursor-pointer text-sm text-slate-800 dark:text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={draft.selectedMonitoringIds.includes(m.id)}
                        onChange={() => toggleId('selectedMonitoringIds', m.id)}
                        className="accent-teal-600 w-4 h-4 mt-0.5 shrink-0"
                      />
                      <span>
                        <span className="font-medium">{m.parameter}</span>{' '}
                        <span className="text-xs text-slate-500">· {m.timeframe}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Patient Counseling</h3>
                <div className="space-y-2">
                  {scenario.counselingOptions.map((c) => (
                    <label
                      key={c.id}
                      className="flex items-start gap-3 py-1.5 cursor-pointer text-sm text-slate-800 dark:text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={draft.selectedCounselingIds.includes(c.id)}
                        onChange={() => toggleId('selectedCounselingIds', c.id)}
                        className="accent-teal-600 w-4 h-4 mt-0.5 shrink-0"
                      />
                      <span className="leading-snug">{c.point}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-2">
                <label className="block text-sm font-semibold text-slate-900 dark:text-white">
                  Brief Assessment / SOAP Note (optional)
                </label>
                <textarea
                  rows={3}
                  value={draft.clinicalNote}
                  onChange={(e) => setDraft((prev) => ({ ...prev, clinicalNote: e.target.value }))}
                  maxLength={4000}
                  placeholder="Summarize your clinical reasoning, dosing rationale, and follow-up timeline..."
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStage('diagnosis')}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Back to Diagnosis
                </button>
                <button
                  type="button"
                  onClick={handleSubmitPlan}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  {submitting ? 'Evaluating Plan…' : 'Submit Care Plan & View Debrief'}
                </button>
              </div>
            </div>
          )}

          {/* STAGE 4: DEBRIEF */}
          {stage === 'debrief' && submittedScore && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <CaseDebriefPanel
                scenario={scenario}
                draft={draft}
                score={submittedScore}
                onRetry={handleRetry}
                onBackToCatalog={onBack}
                onNavigateTab={onNavigateTab}
              />
            </div>
          )}

          {/* Subtle completion indicator in footer if previously submitted */}
          {submittedScore && stage !== 'debrief' && (
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Last evaluated score: <span className="font-mono tabular-nums">{submittedScore.totalScore}/100</span>
              </span>
              <button
                type="button"
                onClick={() => setStage('debrief')}
                className="font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                Return to Debrief
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
