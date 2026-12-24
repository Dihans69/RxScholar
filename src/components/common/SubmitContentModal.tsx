import React, { useState } from 'react';
import {
  X,
  Send,
  BookOpen,
  CheckSquare,
  HelpCircle,
  Newspaper,
  Microscope,
  Pill,
  CheckCircle2,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SubjectId, ContentSubmission, MCQOption } from '../../types';
import { SUBJECT_CATEGORIES } from '../../data/initialData';
import { DbService } from '../../services/dbService';

interface SubmitContentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitted?: () => void;
}

export const SubmitContentModal: React.FC<SubmitContentModalProps> = ({
  isOpen,
  onClose,
  onSubmitted,
}) => {
  const { user } = useAuth();
  const [contentType, setContentType] = useState<
    'note' | 'mcq' | 'question' | 'news' | 'research' | 'drug'
  >('note');
  const [subjectId, setSubjectId] = useState<SubjectId>('pharmacology');
  const [topic, setTopic] = useState('');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [referenceOrSource, setReferenceOrSource] = useState('');
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [tagsStr, setTagsStr] = useState('');

  // MCQ Specific fields
  const [mcqOptions, setMcqOptions] = useState<MCQOption[]>([
    { id: 'a', text: '' },
    { id: 'b', text: '' },
    { id: 'c', text: '' },
    { id: 'd', text: '' },
  ]);
  const [correctOptionId, setCorrectOptionId] = useState<string>('a');
  const [explanation, setExplanation] = useState('');

  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleOptionTextChange = (id: string, text: string) => {
    setMcqOptions((prev) =>
      prev.map((opt) => (opt.id === id ? { ...opt, text } : opt))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Please provide a title or question prompt.');
      return;
    }
    if (contentType === 'mcq') {
      const hasEmptyOpt = mcqOptions.some((o) => !o.text.trim());
      if (hasEmptyOpt) {
        setError('Please provide text for all 4 MCQ options (A, B, C, D).');
        return;
      }
    } else if (!content.trim()) {
      setError('Please provide the main content body.');
      return;
    }

    setLoading(true);
    try {
      const tags = tagsStr
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      if (tags.length === 0) tags.push(subjectId);

      const newSubmission: ContentSubmission = {
        id: `sub_${Date.now()}`,
        userId: user?.uid || 'contributor_user',
        userEmail: user?.email || 'contributor@rxscholar.org',
        userName: user?.displayName || 'Anonymous Scholar',
        userRole: user?.role || 'contributor',
        contentType,
        subjectId,
        topic: topic.trim() || undefined,
        title: title.trim(),
        summary: summary.trim() || undefined,
        content: contentType === 'mcq' ? title.trim() : content.trim(),
        referenceOrSource: referenceOrSource.trim() || undefined,
        difficulty: contentType === 'mcq' ? difficulty : undefined,
        tags,
        options: contentType === 'mcq' ? mcqOptions : undefined,
        correctOptionId: contentType === 'mcq' ? correctOptionId : undefined,
        explanation: contentType === 'mcq' ? explanation.trim() : undefined,
        status: 'pending',
        submittedAt: new Date().toISOString(),
      };

      await DbService.addSubmission(newSubmission);
      setSubmitted(true);
      if (onSubmitted) onSubmitted();

      setTimeout(() => {
        setSubmitted(false);
        onClose();
        setTitle('');
        setTopic('');
        setSummary('');
        setContent('');
        setReferenceOrSource('');
        setExplanation('');
        setTagsStr('');
      }, 2000);
    } catch (err: any) {
      setError(err.message || 'Failed to submit content. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 my-6 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-teal-800 p-5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-emerald-200" />
            </div>
            <div>
              <h3 className="text-base font-bold font-serif">Contribute to RxScholar</h3>
              <p className="text-xs text-emerald-100">
                Submit peer-reviewed notes, MCQs, pharma news, or clinical inquiries.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="p-12 text-center space-y-3 my-auto">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 font-serif">Submission Received!</h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Thank you! Your submission has been saved to the moderation queue. Our faculty board will review and publish it live to the repository.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1 custom-scrollbar">
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Type selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Contribution Type
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {[
                  { id: 'note', label: 'Note', icon: BookOpen },
                  { id: 'mcq', label: 'MCQ', icon: CheckSquare },
                  { id: 'question', label: 'Q&A', icon: HelpCircle },
                  { id: 'news', label: 'News', icon: Newspaper },
                  { id: 'research', label: 'Research', icon: Microscope },
                  { id: 'drug', label: 'Drug', icon: Pill },
                ].map((t) => {
                  const Icon = t.icon;
                  const isSel = contentType === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setContentType(t.id as any)}
                      className={`p-2 rounded-xl border text-xs font-semibold flex flex-col items-center justify-center gap-1 transition ${
                        isSel
                          ? 'bg-emerald-50 border-emerald-600 text-emerald-900 shadow-2xs font-bold'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${isSel ? 'text-emerald-700' : 'text-slate-400'}`} />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Discipline & Topic Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Discipline / Subject
                </label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value as SubjectId)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                >
                  {SUBJECT_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Topic / Sub-specialty
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Autonomic Nervous System / NDDS"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Title / Prompt */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {contentType === 'mcq'
                  ? 'MCQ Question Prompt'
                  : contentType === 'question'
                  ? 'Inquiry Headline'
                  : 'Title / Headline'}
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  contentType === 'mcq'
                    ? 'e.g. Which receptor subtype is selectively blocked by Tamsulosin in BPH?'
                    : 'e.g. Mechanism of Action and Clinical SAR of Direct Factor Xa Inhibitors'
                }
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            {/* Conditional MCQ Form */}
            {contentType === 'mcq' ? (
              <div className="space-y-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Multiple Choice Options</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500">Difficulty:</span>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value as any)}
                      className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                    >
                      <option value="Easy">Easy</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {mcqOptions.map((opt) => (
                    <div key={opt.id} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCorrectOptionId(opt.id)}
                        className={`w-6 h-6 rounded-md font-bold text-xs flex items-center justify-center shrink-0 uppercase transition ${
                          correctOptionId === opt.id
                            ? 'bg-emerald-600 text-white ring-2 ring-emerald-300'
                            : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                        }`}
                        title="Click to mark as correct answer"
                      >
                        {opt.id}
                      </button>
                      <input
                        type="text"
                        required
                        value={opt.text}
                        onChange={(e) => handleOptionTextChange(opt.id, e.target.value)}
                        placeholder={`Option ${opt.id.toUpperCase()}`}
                        className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500">
                  Select the letter button above to set the correct answer (Active: <strong className="text-emerald-700 uppercase">{correctOptionId}</strong>).
                </p>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Detailed Explanation / Clinical Rationale
                  </label>
                  <textarea
                    rows={3}
                    value={explanation}
                    onChange={(e) => setExplanation(e.target.value)}
                    placeholder="Explain why the correct option is right, quoting receptor selectivity or guideline evidence..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>
            ) : (
              <>
                {/* Short Summary (for note, news, research) */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Short Abstract / Executive Summary (Optional)
                  </label>
                  <input
                    type="text"
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="Brief 1-2 sentence overview of the core findings or key takeaway."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* Content Body */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Content Body (Markdown supported)
                  </label>
                  <textarea
                    required
                    rows={6}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Write structured content with headings, bullet points, clinical pearls, or formulas..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono"
                  />
                </div>
              </>
            )}

            {/* Reference & Tags */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Authoritative Reference / Source
                </label>
                <input
                  type="text"
                  value={referenceOrSource}
                  onChange={(e) => setReferenceOrSource(e.target.value)}
                  placeholder="e.g. Goodman & Gilman 14th Ed. / FDA News / USP-NF"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={tagsStr}
                  onChange={(e) => setTagsStr(e.target.value)}
                  placeholder="e.g. pharmacology, cardiology, GPAT-2026"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Footer buttons */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-2 shadow-xs transition disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{loading ? 'Submitting...' : 'Submit to Moderation Queue'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
