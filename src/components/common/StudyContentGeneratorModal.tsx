import React, { useEffect, useState } from 'react';
import { X, Sparkles, RefreshCw, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { aiPhase3Client, PublicAIOptions } from '../../services/aiPhase3Client';
import { DiagramSpecRenderer } from '../research/DiagramSpecRenderer';
import type { AIGeneratedContentDoc } from '../../types/firebasePhase1';

interface StudyContentGeneratorModalProps {
  initialMode?:
    | 'pharmacy_note'
    | 'mcq_set'
    | 'tutorial'
    | 'research_article'
    | 'topic_explanation'
    | 'drug_explanation';
  initialTopic?: string;
  onClose: () => void;
}

export const StudyContentGeneratorModal: React.FC<StudyContentGeneratorModalProps> = ({
  initialMode = 'pharmacy_note',
  initialTopic = '',
  onClose,
}) => {
  const [options, setOptions] = useState<PublicAIOptions | null>(null);
  const [mode, setMode] = useState(initialMode);
  const [topic, setTopic] = useState(initialTopic);
  const [category, setCategory] = useState('Pharmacology');
  const [educationLevel, setEducationLevel] = useState('B.Pharm');
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [writingStyle, setWritingStyle] = useState('academic');
  const [language, setLanguage] = useState('English');
  const [questionCount, setQuestionCount] = useState(4);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AIGeneratedContentDoc | null>(null);

  useEffect(() => {
    aiPhase3Client
      .getPublicOptions()
      .then((opts) => {
        setOptions(opts);
        if (opts.researchCategories?.[0]) setCategory(opts.researchCategories[0]);
        if (opts.educationLevels?.[1]) setEducationLevel(opts.educationLevels[1]);
        if (opts.difficultyLevels?.[1]) setDifficulty(opts.difficultyLevels[1]);
        if (opts.supportedLanguages?.[0]) setLanguage(opts.supportedLanguages[0]);
        if (opts.writingStyles?.[0]) setWritingStyle(opts.writingStyles[0]);
      })
      .catch(() => {});
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const doc = await aiPhase3Client.generateStudyContent({
        mode,
        topic: topic.trim(),
        category,
        educationLevel,
        difficulty,
        writingStyle,
        language,
        questionCount,
      });
      setResult(doc);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate study content.');
    } finally {
      setLoading(false);
    }
  };

  const mcqs =
    result?.contentType === 'mcq_set' && Array.isArray((result.structuredBody as Record<string, unknown>)?.mcqs)
      ? ((result.structuredBody as Record<string, unknown>).mcqs as Array<{
          question: string;
          options: Array<{ id: string; text: string }>;
          correctOptionId: string;
          explanation: string;
        }>)
      : null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs text-teal-400 font-semibold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Pharmacy Study Studio</span>
              {options?.activeModelDisplay && (
                <span className="text-slate-400 font-normal">· {options.activeModelDisplay}</span>
              )}
            </div>
            <h2 className="text-base font-bold">Generate Study Notes, Practice MCQs, Tutorials & Explanations</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Study Format</span>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as typeof mode)}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs dark:text-white"
                >
                  <option value="pharmacy_note">Structured Pharmacy Note</option>
                  <option value="mcq_set">Practice MCQ Set (4-Option Validated)</option>
                  <option value="tutorial">Step-by-Step Study Tutorial</option>
                  <option value="topic_explanation">Topic Concept Explainer</option>
                  <option value="drug_explanation">Drug Pharmacology Explainer</option>
                  <option value="research_article">Educational Research Digest</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Topic or Drug Name</span>
                <input
                  required
                  placeholder="e.g., Beta-Lactamase Inhibitors or Tablet Dissolution Kinetics"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs dark:text-white"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs dark:text-white"
              >
                {(options?.researchCategories || ['Pharmacology', 'Pharmaceutics']).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs dark:text-white"
              >
                {(options?.educationLevels || ['D.Pharm', 'B.Pharm', 'M.Pharm', 'Pharm.D']).map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
              <select
                value={writingStyle}
                onChange={(e) => setWritingStyle(e.target.value)}
                className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs dark:text-white"
              >
                {(options?.writingStyles || ['academic', 'concise', 'exam-oriented']).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-xs dark:text-white"
              >
                {(options?.supportedLanguages || ['English']).map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {mode === 'mcq_set' ? (
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <span>Questions:</span>
                  <input
                    type="number"
                    min="2"
                    max="10"
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
              ) : (
                <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" />
                  <span>AI outputs are saved as reviewable drafts until approved by faculty.</span>
                </span>
              )}

              <button
                type="submit"
                disabled={loading || !topic.trim()}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{loading ? 'Generating...' : 'Generate Study Material'}</span>
              </button>
            </div>
          </form>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {result.publicationStatus === 'published'
                      ? 'Published Study Module'
                      : 'AI Draft Preview (Pending Faculty Verification)'}
                  </span>
                </span>
                <span className="font-mono">
                  {result.modelUsed} · {result.tokenUsage?.totalTokens || 0} tokens
                </span>
              </div>

              <h3 className="text-lg font-bold text-slate-900 dark:text-white">{result.title}</h3>

              {mcqs ? (
                <div className="space-y-3">
                  {mcqs.map((q, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs"
                    >
                      <div className="font-bold text-slate-900 dark:text-white">
                        Q{idx + 1}. {q.question}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {q.options.map((o) => (
                          <div
                            key={o.id}
                            className={`px-3 py-1.5 rounded-lg border ${
                              o.id === q.correctOptionId
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 text-emerald-900 dark:text-emerald-200 font-semibold'
                                : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {o.id}. {o.text}
                          </div>
                        ))}
                      </div>
                      <div className="text-slate-600 dark:text-slate-300 pt-1">
                        <strong>Explanation:</strong> {q.explanation}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {result.markdownBody}
                </div>
              )}

              {result.diagramSpecs?.map((diag) => (
                <DiagramSpecRenderer key={diag.id} spec={diag} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
