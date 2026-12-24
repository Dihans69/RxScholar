import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Download,
  Eye,
  Info,
  Sparkles,
  Wind,
} from 'lucide-react';
import { IndustrialPharmacyService } from '../../services/industrialPharmacyService';
import type {
  IndustrialAssessmentAttempt,
  IndustrialAssessmentQuestion,
  IndustrialCaseStudy,
  IndustrialCertificateRecord,
  IndustrialUserProgress,
  PlantZoneNode,
} from '../../types/industrialPharmacyHub';

// ============================================================
// 1. PHARMACEUTICAL PLANT & WORKFLOW SIMULATOR
// ============================================================
export const IndustrialPlantSimulatorSection: React.FC<{
  zones: PlantZoneNode[];
}> = ({ zones }) => {
  const [selectedId, setSelectedId] = useState<string>(zones[1]?.id || zones[0]?.id || '');
  const active = zones.find((z) => z.id === selectedId) || zones[0];
  const groupColors: Record<PlantZoneNode['group'], string> = {
    Warehouse: 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60',
    Production: 'border-teal-500/40 bg-teal-50/50 dark:bg-teal-950/25',
    Support: 'border-sky-500/40 bg-sky-50/50 dark:bg-sky-950/25',
    Quality: 'border-indigo-500/40 bg-indigo-50/50 dark:bg-indigo-950/25',
    Utilities: 'border-amber-500/40 bg-amber-50/50 dark:bg-amber-950/25',
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400 mb-1">
            <Info className="w-3.5 h-3.5" />
            <span>Educational Conceptual Layout — Not an Architectural or Engineering Construction Blueprint</span>
          </div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Pharmaceutical Plant & Workflow Simulator</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Select any manufacturing zone to inspect cleanroom zoning, HVAC pressure cascade, material/personnel separation, and contamination risks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>Warehouse</span>·<span className="text-teal-700 dark:text-teal-400">Production</span>·<span className="text-indigo-700 dark:text-indigo-400">QC/QA</span>·<span className="text-sky-700 dark:text-sky-400">Support</span>·<span className="text-amber-700 dark:text-amber-400">Utilities</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {zones.map((z) => {
              const isSelected = active?.id === z.id;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setSelectedId(z.id)}
                  className={`text-left p-3.5 rounded-lg border transition-all min-h-[104px] flex flex-col justify-between ${groupColors[z.group]} ${
                    isSelected ? 'ring-2 ring-teal-600 dark:ring-teal-400' : 'hover:border-teal-500'
                  }`}
                >
                  <div>
                    <div className="text-[11px] font-mono uppercase tracking-wide text-slate-500 dark:text-slate-400">{z.group}</div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-1 leading-snug">{z.name}</div>
                  </div>
                  {z.materialFlowNext.length > 0 && (
                    <div className="text-[11px] text-teal-700 dark:text-teal-400 inline-flex items-center gap-1 mt-2">
                      <ArrowRight className="w-3 h-3" />
                      Next stage
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {active && (
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4 text-xs">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="text-teal-700 dark:text-teal-400 font-medium">{active.group} Zone</div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{active.name}</h3>
            </div>
            <div>
              <div className="font-semibold text-slate-500 uppercase mb-1 flex items-center gap-1">
                <Wind className="w-3.5 h-3.5 text-teal-600" />
                Cleanroom & HVAC Guidance
              </div>
              <p className="text-slate-700 dark:text-slate-300">{active.cleanroomGradeNote}</p>
              <p className="text-slate-600 dark:text-slate-400 mt-1">{active.hvacNotes}</p>
            </div>
            <div>
              <div className="font-semibold text-slate-500 uppercase mb-1">Pressure Cascade Concept</div>
              <p className="text-slate-700 dark:text-slate-300">{active.pressureRelationNote}</p>
            </div>
            <div>
              <div className="font-semibold text-slate-500 uppercase mb-1">Personnel Flow Separation</div>
              <p className="text-slate-700 dark:text-slate-300">{active.personnelFlowNote}</p>
            </div>
            <div>
              <div className="font-semibold text-slate-500 uppercase mb-1">Contamination / Mix-Up Risks</div>
              <ul className="space-y-1 text-amber-700 dark:text-amber-400">
                {active.contaminationRisks.map((r, i) => <li key={i}>! {r}</li>)}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================
// 2. INVESTIGATION-FIRST SIMULATED CASE STUDIES
// ============================================================
export const IndustrialCaseStudiesSection: React.FC<{
  cases: IndustrialCaseStudy[];
  progress?: IndustrialUserProgress;
  isAuthenticated: boolean;
  onReveal: (id: string) => void;
  onAskAI: (prompt: string, taskType: 'case_study_coach') => void;
}> = ({ cases, progress, isAuthenticated, onReveal, onAskAI }) => {
  const [localRevealed, setLocalRevealed] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="text-xs font-medium text-amber-700 dark:text-amber-400 mb-1">
          Simulated Educational Cases — Investigate Before Revealing Root Cause & CAPA
        </div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Industrial Case Studies & Investigations</h2>
      </div>

      <div className="space-y-5">
        {cases.map((c) => {
          const isRevealed = Boolean(localRevealed[c.id] || progress?.caseStudiesRevealed.includes(c.id));
          return (
            <div key={c.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <div className="text-xs font-medium text-teal-700 dark:text-teal-400">
                    {c.domain} · {c.difficulty} · Simulated Training Case
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{c.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onAskAI(
                      `Coach me step-by-step on this simulated industrial case without giving away the answer immediately: "${c.title}" — ${c.scenarioBrief}`,
                      'case_study_coach'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-teal-600/50 text-teal-700 dark:text-teal-400 whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Case Coach
                </button>
              </div>

              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{c.scenarioBrief}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="font-semibold uppercase text-slate-500 mb-1.5">Observed Facts & Logs</div>
                  <ul className="space-y-1 text-slate-700 dark:text-slate-300">{c.observedData.map((o, i) => <li key={i}>• {o}</li>)}</ul>
                </div>
                <div className="p-3.5 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="font-semibold uppercase text-slate-500 mb-1.5">Investigation Questions</div>
                  <ol className="space-y-1 text-slate-700 dark:text-slate-300">{c.investigationPrompts.map((p, i) => <li key={i}>{i + 1}. {p}</li>)}</ol>
                </div>
              </div>

              <div className="space-y-2">
                <textarea
                  rows={2}
                  value={notes[c.id] || ''}
                  onChange={(e) => setNotes({ ...notes, [c.id]: e.target.value })}
                  placeholder="Write your hypothesis & Phase 1/2 reasoning before revealing the analysis..."
                  className="w-full px-3 py-2 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                {!isRevealed ? (
                  <button
                    type="button"
                    onClick={() => {
                      setLocalRevealed({ ...localRevealed, [c.id]: true });
                      if (isAuthenticated) onReveal(c.id);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Reveal Root Cause & CAPA Analysis
                  </button>
                ) : (
                  <div className="p-4 rounded-md bg-teal-50/50 dark:bg-teal-950/20 border border-teal-500/40 space-y-3 text-xs">
                    <div>
                      <div className="font-semibold text-teal-800 dark:text-teal-300 mb-1">Expert Educational Analysis</div>
                      <p className="text-slate-700 dark:text-slate-300">{c.expertAnalysis}</p>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200 mb-1">Root Cause Summary</div>
                      <p className="text-slate-700 dark:text-slate-300">{c.rootCauseSummary}</p>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200 mb-1">Suggested CAPA Plan</div>
                      <ul className="space-y-1 text-slate-700 dark:text-slate-300">{c.capaPlan.map((step, i) => <li key={i}>→ {step}</li>)}</ul>
                    </div>
                    <div className="text-slate-500">References: {c.gmpReferences.join(' · ')}</div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================
// 3. ASSESSMENTS, WEAK-TOPIC TRACKING & CERTIFICATE
// ============================================================
export const IndustrialAssessmentsSection: React.FC<{
  questions: IndustrialAssessmentQuestion[];
  progress?: IndustrialUserProgress;
  isAuthenticated: boolean;
  certificateMinTopics: number;
  certificateMinScorePercent: number;
  onProgressUpdated: (p: IndustrialUserProgress) => void;
}> = ({ questions, progress, isAuthenticated, certificateMinTopics, certificateMinScorePercent, onProgressUpdated }) => {
  const [topicFilter, setTopicFilter] = useState('All');
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [lastAttempt, setLastAttempt] = useState<IndustrialAssessmentAttempt | null>(null);
  const [recipientName, setRecipientName] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const topics = useMemo(() => ['All', ...Array.from(new Set(questions.map((q) => q.topic)))], [questions]);
  const visible = useMemo(
    () => (topicFilter === 'All' ? questions : questions.filter((q) => q.topic === topicFilter)),
    [questions, topicFilter]
  );

  const toggleMulti = (qId: string, opt: string) => {
    const prev = Array.isArray(answers[qId]) ? (answers[qId] as string[]) : [];
    const next = prev.includes(opt) ? prev.filter((o) => o !== opt) : [...prev, opt];
    setAnswers({ ...answers, [qId]: next });
  };

  const submitQuiz = async () => {
    setFeedback(null);
    if (!isAuthenticated) {
      setFeedback({ type: 'err', text: 'Sign in to grade and save quiz attempts.' });
      return;
    }
    try {
      const subset: Record<string, string | string[]> = {};
      for (const q of visible) {
        if (answers[q.id] !== undefined) subset[q.id] = answers[q.id];
      }
      if (Object.keys(subset).length === 0) {
        setFeedback({ type: 'err', text: 'Answer at least one question before submitting.' });
        return;
      }
      const res = await IndustrialPharmacyService.updateProgress({
        type: 'submitQuiz',
        topicFilter,
        answers: subset,
      });
      onProgressUpdated(res.progress);
      if (res.attempt) {
        setLastAttempt(res.attempt);
        setFeedback({ type: 'ok', text: `Scored ${res.attempt.scorePercent}% (${res.attempt.correctCount}/${res.attempt.totalQuestions}).` });
      }
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Submission failed.' });
    }
  };

  const issueCertificate = async () => {
    setFeedback(null);
    try {
      const res = await IndustrialPharmacyService.updateProgress({
        type: 'issueCertificate',
        recipientName: recipientName || 'RxScholar Learner',
      });
      onProgressUpdated(res.progress);
      if (res.certificate) {
        IndustrialPharmacyService.exportCertificatePdf(res.certificate);
        setFeedback({ type: 'ok', text: 'Certificate issued and downloaded (RxScholar educational completion only).' });
      }
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Certificate criteria not met yet.' });
    }
  };

  const avgScore =
    progress && progress.quizAttempts.length > 0
      ? Math.round(progress.quizAttempts.reduce((a, q) => a + q.scorePercent, 0) / progress.quizAttempts.length)
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Assessments, GPAT/Viva Practice & Progress</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            MCQ, multi-select, true/false, fill-in-the-blank, equipment ID, sequencing, and viva prompts.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
          Topics done: <strong className="text-teal-700 dark:text-teal-400">{progress?.completedTopicIds.length || 0}</strong> · Avg quiz: <strong className="text-teal-700 dark:text-teal-400">{avgScore}%</strong>
        </div>
      </div>

      {feedback && (
        <div className={`text-xs px-3 py-2 rounded-md border ${feedback.type === 'ok' ? 'bg-teal-50 dark:bg-teal-950/30 border-teal-300 text-teal-800 dark:text-teal-300' : 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 text-rose-800 dark:text-rose-300'}`}>
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center gap-3 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800 text-xs">
            {topics.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTopicFilter(t)}
                className={`pb-2 border-b-2 whitespace-nowrap shrink-0 font-medium ${topicFilter === t ? 'border-teal-600 text-teal-700 dark:text-teal-400' : 'border-transparent text-slate-500'}`}
              >
                {t}
              </button>
            ))}
          </div>

          {visible.map((q, idx) => (
            <div key={q.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
              <div className="text-xs font-medium text-teal-700 dark:text-teal-400">
                Q{idx + 1} · {q.type.toUpperCase()} · {q.topic} · {q.difficulty}
              </div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{q.question}</p>

              {q.options && q.type !== 'multi-select' && (
                <div className="space-y-1.5">
                  {q.options.map((opt) => (
                    <label key={opt} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input type="radio" name={q.id} checked={answers[q.id] === opt} onChange={() => setAnswers({ ...answers, [q.id]: opt })} />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              )}

              {q.options && q.type === 'multi-select' && (
                <div className="space-y-1.5">
                  {q.options.map((opt) => {
                    const checked = Array.isArray(answers[q.id]) && (answers[q.id] as string[]).includes(opt);
                    return (
                      <label key={opt} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input type="checkbox" checked={checked} onChange={() => toggleMulti(q.id, opt)} />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {(q.type === 'fill-blank' || q.type === 'viva') && (
                <input
                  value={typeof answers[q.id] === 'string' ? (answers[q.id] as string) : ''}
                  onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                  placeholder={q.type === 'fill-blank' ? 'Enter exact value...' : 'Type your viva response (≥25 chars)...'}
                  className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              )}

              {lastAttempt && (
                <div className="text-xs pt-2 border-t border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200">Answer:</strong>{' '}
                  {Array.isArray(q.correctAnswer) ? q.correctAnswer.join(', ') : q.correctAnswer} — {q.explanation}
                </div>
              )}
            </div>
          ))}

          <button type="button" onClick={() => void submitQuiz()} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800">
            <CheckCircle2 className="w-4 h-4" />
            Submit Assessment for Grading
          </button>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Award className="w-4 h-4 text-teal-600" />
              RxScholar Learning Certificate
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Requires <strong className="font-mono">{certificateMinTopics}</strong> completed topics and <strong className="font-mono">≥{certificateMinScorePercent}%</strong> avg quiz score.
            </p>
            <p className="text-[11px] text-amber-700 dark:text-amber-400">
              Educational completion record only — NOT a government-recognized qualification or GMP certification.
            </p>
            <input
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="Your full name for certificate"
              className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <button
              type="button"
              disabled={!isAuthenticated}
              onClick={() => void issueCertificate()}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Generate PDF Certificate
            </button>

            {progress?.certificates && progress.certificates.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                {progress.certificates.map((c: IndustrialCertificateRecord) => (
                  <button key={c.id} type="button" onClick={() => IndustrialPharmacyService.exportCertificatePdf(c)} className="w-full text-left text-xs text-teal-700 dark:text-teal-400 hover:underline">
                    ↓ {c.recipientName} ({new Date(c.issuedAt).toLocaleDateString()})
                  </button>
                ))}
              </div>
            )}
          </div>

          {progress && progress.quizAttempts.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-2.5 text-xs">
              <div className="font-semibold text-slate-900 dark:text-slate-100">Recent Attempts & Weak Topics</div>
              {progress.quizAttempts.slice(0, 5).map((att) => (
                <div key={att.id} className="pb-2 border-b border-slate-100 dark:border-slate-800/70">
                  <div className="flex justify-between font-mono tabular-nums">
                    <span className="font-sans text-slate-700 dark:text-slate-300">{att.topicFilter}</span>
                    <span className="font-semibold text-teal-700 dark:text-teal-400">{att.scorePercent}%</span>
                  </div>
                  {att.weakTopics.length > 0 && (
                    <div className="text-amber-700 dark:text-amber-400 mt-0.5">Review: {att.weakTopics.join(', ')}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
