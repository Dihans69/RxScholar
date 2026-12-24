import React, { useEffect, useMemo, useState } from 'react';
import type {
  AcademyAssessmentAttempt,
  AcademyCertificateRecord,
  AcademyCourse,
  AcademyQuizQuestion,
  AcademyUserProgress,
} from '../../types/researchAcademy';
import { researchAcademyService } from '../../services/researchAcademyService';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Printer,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

interface AcademyAssessmentAndCertificatesViewProps {
  mode: 'assessments' | 'certificates';
  courses: AcademyCourse[];
  initialCourseId?: string;
  progress: AcademyUserProgress;
  attempts: AcademyAssessmentAttempt[];
  certificates: AcademyCertificateRecord[];
  defaultRecipientName?: string;
  certificatesEnabled: boolean;
  onAssessmentSubmitted: (attempt: AcademyAssessmentAttempt, all: AcademyAssessmentAttempt[]) => void;
  onCertificateIssued: (cert: AcademyCertificateRecord) => void;
}

export const AcademyAssessmentAndCertificatesView: React.FC<
  AcademyAssessmentAndCertificatesViewProps
> = ({
  mode,
  courses,
  initialCourseId,
  progress,
  attempts,
  certificates,
  defaultRecipientName,
  certificatesEnabled,
  onAssessmentSubmitted,
  onCertificateIssued,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    initialCourseId || courses[0]?.id || ''
  );
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [latestResult, setLatestResult] = useState<AcademyAssessmentAttempt | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Certificates & Verification state
  const [recipientName, setRecipientName] = useState(defaultRecipientName || 'Pharmacy Scholar');
  const [issuingCourseId, setIssuingCourseId] = useState<string | null>(null);
  const [issueError, setIssueError] = useState<string | null>(null);
  const [verifyId, setVerifyId] = useState('');
  const [verifyResult, setVerifyResult] = useState<{
    verified: boolean;
    certificate?: AcademyCertificateRecord;
    error?: string;
  } | null>(null);
  const [verifying, setVerifying] = useState(false);

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || courses[0],
    [courses, selectedCourseId]
  );

  const courseQuestions: AcademyQuizQuestion[] = useMemo(() => {
    if (!selectedCourse) return [];
    return selectedCourse.modules.flatMap((m) =>
      m.lessons.filter((l) => l.isEnabled !== false).flatMap((l) => l.quizQuestions || [])
    );
  }, [selectedCourse]);

  useEffect(() => {
    if (mode !== 'assessments') return;
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [mode, selectedCourseId]);

  const handleSubmitAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await researchAcademyService.submitAssessment(
        selectedCourse.id,
        answers,
        Math.max(10, elapsedSeconds)
      );
      setLatestResult(res.attempt);
      onAssessmentSubmitted(res.attempt, res.attempts);
    } catch (err: any) {
      setSubmitError(err?.message || 'Failed to grade assessment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleIssueCertificate = async (courseId: string) => {
    setIssuingCourseId(courseId);
    setIssueError(null);
    try {
      const cert = await researchAcademyService.issueCertificate(courseId, recipientName);
      onCertificateIssued(cert);
    } catch (err: any) {
      setIssueError(err?.message || 'Requirements not yet met for this certificate.');
    } finally {
      setIssuingCourseId(null);
    }
  };

  const handleVerifyCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyId.trim()) return;
    setVerifying(true);
    setVerifyResult(null);
    try {
      const res = await researchAcademyService.verifyCertificate(verifyId);
      setVerifyResult({ verified: res.verified, certificate: res.certificate });
    } catch (err: any) {
      setVerifyResult({ verified: false, error: err?.message || 'Certificate ID not found.' });
    } finally {
      setVerifying(false);
    }
  };

  if (mode === 'assessments') {
    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-teal-600" />
              <span>Course Assessments &amp; Competency Exams</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Multi-format server-graded assessments (MCQ, Multi-Select, True/False, Matching, Case-Based &amp; Short Answer).
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold tabular-nums text-slate-500 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s
            </span>
            <select
              value={selectedCourse?.id || ''}
              onChange={(e) => {
                setSelectedCourseId(e.target.value);
                setAnswers({});
                setLatestResult(null);
                setElapsedSeconds(0);
              }}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs max-w-xs"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Latest Graded Result */}
        {latestResult && (
          <div
            className={`p-5 rounded-2xl border space-y-3 ${
              latestResult.passed
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {latestResult.passed ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                ) : (
                  <XCircle className="w-5 h-5 text-amber-600" />
                )}
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {latestResult.passed ? 'Assessment Passed' : 'Assessment Needs Review'} ·{' '}
                  <span className="tabular-nums">{latestResult.percentage}%</span> ({latestResult.scoreEarned}/
                  {latestResult.totalPoints} pts)
                </h3>
              </div>
              {latestResult.weakTopics.length > 0 && (
                <span className="text-xs text-rose-700 dark:text-rose-300 font-semibold">
                  Review Topics: {latestResult.weakTopics.join(', ')}
                </span>
              )}
            </div>

            <div className="space-y-2">
              {latestResult.questionBreakdown.map((qb, idx) => (
                <div
                  key={qb.questionId}
                  className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>
                      Question {idx + 1} ({qb.topicTag})
                    </span>
                    <span className={qb.correct ? 'text-emerald-600' : 'text-rose-600'}>
                      {qb.earnedPoints}/{qb.maxPoints} pts
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 mt-1">{qb.feedback}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Active Assessment Form */}
        <form
          onSubmit={handleSubmitAssessment}
          className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6"
        >
          {submitError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs text-rose-700">
              {submitError}
            </div>
          )}

          {courseQuestions.map((q, idx) => (
            <div
              key={q.id}
              className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase text-teal-700 dark:text-teal-300">
                  Q{idx + 1} · {q.format.replace('-', ' ')} · {q.topicTag}
                </span>
                <span className="text-[11px] font-semibold tabular-nums text-slate-500">
                  {q.points} pts
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{q.prompt}</p>

              {(q.format === 'mcq' || q.format === 'true-false' || q.format === 'case-based') &&
                q.options?.map((opt, oIdx) => (
                  <label
                    key={oIdx}
                    className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs cursor-pointer"
                  >
                    <input
                      type="radio"
                      name={q.id}
                      checked={answers[q.id] === oIdx}
                      onChange={() => setAnswers({ ...answers, [q.id]: oIdx })}
                    />
                    <span className="text-slate-800 dark:text-slate-200">{opt}</span>
                  </label>
                ))}

              {q.format === 'multi-select' &&
                q.options?.map((opt, oIdx) => {
                  const arr: number[] = Array.isArray(answers[q.id]) ? answers[q.id] : [];
                  const checked = arr.includes(oIdx);
                  return (
                    <label
                      key={oIdx}
                      className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          const next = checked ? arr.filter((x) => x !== oIdx) : [...arr, oIdx];
                          setAnswers({ ...answers, [q.id]: next });
                        }}
                      />
                      <span className="text-slate-800 dark:text-slate-200">{opt}</span>
                    </label>
                  );
                })}

              {q.format === 'match' &&
                q.matchPairs?.map((pair) => {
                  const rightOptions = (q.matchPairs || []).map((p) => p.right);
                  const curMap = answers[q.id] || {};
                  return (
                    <div
                      key={pair.left}
                      className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center text-xs"
                    >
                      <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold">
                        {pair.left}
                      </div>
                      <select
                        value={curMap[pair.left] || ''}
                        onChange={(e) =>
                          setAnswers({
                            ...answers,
                            [q.id]: { ...curMap, [pair.left]: e.target.value },
                          })
                        }
                        className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                      >
                        <option value="">Select matching principle...</option>
                        {rightOptions.map((ro) => (
                          <option key={ro} value={ro}>
                            {ro}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}

              {q.format === 'short-answer' && (
                <textarea
                  rows={3}
                  value={answers[q.id] || ''}
                  onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                  placeholder="Write a clear, scientifically rigorous explanation..."
                  className="w-full p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
              )}
            </div>
          ))}

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-500">
              Passing Score Required: {selectedCourse?.passingScorePercent || 70}%
            </span>
            <button
              type="submit"
              disabled={submitting || courseQuestions.length === 0}
              className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold"
            >
              {submitting ? 'Grading...' : 'Submit Assessment'}
            </button>
          </div>
        </form>

        {/* Attempt History */}
        {attempts.length > 0 && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Assessment Attempt History ({attempts.length})
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {attempts.slice(0, 10).map((att) => (
                <div key={att.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      {courses.find((c) => c.id === att.courseId)?.title || att.courseId}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(att.submittedAt).toLocaleString()} · {att.timeTakenSeconds}s
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <span
                      className={`font-bold ${att.passed ? 'text-emerald-600' : 'text-amber-600'}`}
                    >
                      {att.percentage}% ({att.passed ? 'PASS' : 'REVIEW'})
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // CERTIFICATES & PUBLIC VERIFICATION VIEW
  return (
    <div className="space-y-6">
      {/* Public Certificate Verification Lookup */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-teal-600" />
            <span>Certificate Verification Registry</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Verify any RxScholar Research Academy certificate ID (e.g. RXA-CERT-2026-...) against the server ledger.
          </p>
        </div>

        <form onSubmit={handleVerifyCertificate} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={verifyId}
              onChange={(e) => setVerifyId(e.target.value)}
              placeholder="Enter Certificate ID (e.g., RXA-CERT-2026-XXXXXXXX)"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={verifying}
            className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold"
          >
            {verifying ? 'Verifying...' : 'Verify Certificate ID'}
          </button>
        </form>

        {verifyResult && (
          <div
            className={`p-4 rounded-xl border text-xs ${
              verifyResult.verified && verifyResult.certificate
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200'
            }`}
          >
            {verifyResult.verified && verifyResult.certificate ? (
              <div className="space-y-1">
                <div className="font-bold">
                  Verified Valid Certificate: {verifyResult.certificate.certificateId}
                </div>
                <div>
                  Recipient: <strong>{verifyResult.certificate.recipientName}</strong> · Course:{' '}
                  <strong>{verifyResult.certificate.courseTitle}</strong> · Score:{' '}
                  <strong className="tabular-nums">{verifyResult.certificate.assessmentScorePercent}%</strong>
                </div>
                <div className="text-[11px] opacity-80">{verifyResult.certificate.disclaimer}</div>
              </div>
            ) : (
              <div>{verifyResult.error || 'Certificate could not be verified.'}</div>
            )}
          </div>
        )}
      </div>

      {/* Eligible Courses for Certificate Claim */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold font-serif text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-500" />
              <span>Course Completion Certificates</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Requires completing all required course lessons AND passing the course assessment. Educational completion certificates do not grant university degree credit.
            </p>
          </div>
          <input
            type="text"
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            placeholder="Name on certificate"
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          />
        </div>

        {!certificatesEnabled && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 text-xs text-amber-800 dark:text-amber-200">
            Certificate issuance is currently paused by platform administrators.
          </div>
        )}

        {issueError && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs text-rose-700 dark:text-rose-200">
            {issueError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {courses.map((course) => {
            const lessonIds = course.modules.flatMap((m) =>
              m.lessons.filter((l) => l.isEnabled !== false).map((l) => l.id)
            );
            const doneCount = lessonIds.filter((id) =>
              progress.completedLessonIds.includes(id)
            ).length;
            const completionPct =
              lessonIds.length > 0 ? Math.round((doneCount / lessonIds.length) * 100) : 0;
            const bestScore = attempts
              .filter((a) => a.courseId === course.id)
              .reduce((max, a) => Math.max(max, a.percentage), 0);
            const issued = certificates.find((c) => c.courseId === course.id);
            const eligible =
              certificatesEnabled &&
              course.certificateEnabled &&
              completionPct >= course.requiredCompletionPercent &&
              bestScore >= course.passingScorePercent;

            return (
              <div
                key={course.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {course.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-1">
                    Lessons: {completionPct}% (req {course.requiredCompletionPercent}%) · Best Score:{' '}
                    {bestScore}% (req {course.passingScorePercent}%)
                  </div>
                </div>
                {issued ? (
                  <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    Issued: {issued.certificateId}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!eligible || issuingCourseId === course.id}
                    onClick={() => handleIssueCertificate(course.id)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition ${
                      eligible
                        ? 'bg-teal-600 hover:bg-teal-700 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {issuingCourseId === course.id
                      ? 'Issuing...'
                      : eligible
                      ? 'Claim Completion Certificate'
                      : 'Complete Lessons & Pass Exam to Unlock'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Issued Certificates Gallery */}
      {certificates.length > 0 && (
        <div className="space-y-4">
          {certificates.map((cert) => (
            <div
              key={cert.certificateId}
              className="bg-white dark:bg-slate-900 rounded-2xl border-2 border-teal-700/40 p-6 sm:p-8 shadow-sm space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-widest text-teal-700 dark:text-teal-300">
                    RxScholar Research Academy · Verified Completion Record
                  </div>
                  <h3 className="text-xl font-bold font-serif text-slate-900 dark:text-white mt-1">
                    {cert.recipientName}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    Successfully completed <strong>{cert.courseTitle}</strong> ({cert.levelLabel}) with an assessment score of{' '}
                    <strong className="tabular-nums">{cert.assessmentScorePercent}%</strong>.
                  </p>
                </div>

                {/* Deterministic SVG Matrix Stamp */}
                <div className="flex items-center gap-3 shrink-0">
                  <svg viewBox="0 0 48 48" className="w-12 h-12 border border-slate-300 dark:border-slate-700 rounded-lg p-1 bg-white">
                    {Array.from({ length: 16 }, (_, idx) => {
                      const code = cert.certificateId.charCodeAt(idx % cert.certificateId.length);
                      const show = (code + idx) % 2 === 0;
                      const x = (idx % 4) * 10 + 4;
                      const y = Math.floor(idx / 4) * 10 + 4;
                      return show ? <rect key={idx} x={x} y={y} width="8" height="8" fill="#0F172A" /> : null;
                    })}
                  </svg>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print</span>
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                  ID: {cert.certificateId} · Issued {new Date(cert.issuedAt).toLocaleDateString()}
                </span>
                <span>{cert.disclaimer}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
