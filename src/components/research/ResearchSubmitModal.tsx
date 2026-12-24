import React, { useState } from 'react';
import {
  X,
  Send,
  Plus,
  Trash2,
  BookOpen,
  Info,
  CheckCircle2,
  Sparkles,
  AlertCircle,
  Link,
  Tag,
  Building,
} from 'lucide-react';
import { ResearchCategory, ResearchStudyType, ContentSubmission } from '../../types';
import { ALL_RESEARCH_CATEGORIES, RESEARCH_STUDY_TYPES } from '../../data/researchCategories';
import { useAuth } from '../../context/AuthContext';
import { DbService } from '../../services/dbService';

interface ResearchSubmitModalProps {
  onClose: () => void;
  onSubmitted?: () => void;
}

export const ResearchSubmitModal: React.FC<ResearchSubmitModalProps> = ({ onClose, onSubmitted }) => {
  const { user } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form states
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ResearchCategory>('Pharmaceutics');
  const [researchType, setResearchType] = useState<ResearchStudyType>('Original Research');
  const [journal, setJournal] = useState('');
  const [doi, setDoi] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [publicationYear, setPublicationYear] = useState<number>(new Date().getFullYear());
  const [authorInput, setAuthorInput] = useState('');
  const [authors, setAuthors] = useState<string[]>([]);
  const [abstract, setAbstract] = useState('');
  const [researchSummary, setResearchSummary] = useState('');
  const [objective, setObjective] = useState('');
  const [methodology, setMethodology] = useState('');
  const [findingInput, setFindingInput] = useState('');
  const [keyFindings, setKeyFindings] = useState<string[]>([]);
  const [results, setResults] = useState('');
  const [conclusion, setConclusion] = useState('');
  const [whyItMatters, setWhyItMatters] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>(['Research']);

  const handleAddAuthor = () => {
    if (authorInput.trim()) {
      setAuthors([...authors, authorInput.trim()]);
      setAuthorInput('');
    }
  };

  const handleRemoveAuthor = (idx: number) => {
    setAuthors(authors.filter((_, i) => i !== idx));
  };

  const handleAddFinding = () => {
    if (findingInput.trim()) {
      setKeyFindings([...keyFindings, findingInput.trim()]);
      setFindingInput('');
    }
  };

  const handleRemoveFinding = (idx: number) => {
    setKeyFindings(keyFindings.filter((_, i) => i !== idx));
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!title.trim()) {
      setErrorMessage('Please provide a research title.');
      return;
    }
    if (!abstract.trim()) {
      setErrorMessage('Please provide the study abstract.');
      return;
    }
    if (!journal.trim()) {
      setErrorMessage('Please specify the peer-reviewed journal.');
      return;
    }

    const finalAuthors = authors.length > 0 ? authors : [user?.displayName || 'Independent Researcher'];

    setIsSubmitting(true);
    try {
      const submission: Partial<ContentSubmission> = {
        userId: user?.uid || 'guest-researcher',
        userName: user?.displayName || 'Research Contributor',
        userRole: user?.role || 'student',
        title: title.trim(),
        subjectId: category.toLowerCase().replace(/\s+/g, '-') as ContentSubmission['subjectId'],
        contentType: 'research',
        summary: researchSummary.trim() || abstract.slice(0, 180) + '...',
        content: abstract.trim(),
        referenceOrSource: journal.trim(),
        status: 'pending',
        tags: tags,
        researchCategory: category,
        researchType: researchType,
        authors: finalAuthors,
        journal: journal.trim(),
        doi: doi.trim() || undefined,
        sourceUrl: sourceUrl.trim() || (doi ? `https://doi.org/${doi.trim()}` : undefined),
        objective: objective.trim() || undefined,
        methodology: methodology.trim() || undefined,
        keyFindings: keyFindings.length > 0 ? keyFindings : undefined,
        results: results.trim() || undefined,
        conclusion: conclusion.trim() || undefined,
        whyItMatters: whyItMatters.trim() || undefined,
        submittedAt: new Date().toISOString(),
      };

      await DbService.addSubmission(submission as ContentSubmission);
      setSuccessMessage('Research paper summary successfully submitted to the RxScholar Moderation Queue! Our faculty editorial board will review and verify it.');
      if (onSubmitted) onSubmitted();
      setTimeout(() => {
        onClose();
      }, 2500);
    } catch (err: any) {
      console.error('Error submitting research:', err);
      setErrorMessage(err?.message || 'Failed to submit research paper. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      id="research-submit-modal-backdrop"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        id="research-submit-modal-content"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Submit Research for Peer Review
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Index published papers or structured RxScholar academic summaries
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto flex-1">
          {successMessage && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-bold">Submission Received</strong>
                <span>{successMessage}</span>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Academic Notice */}
          <div className="p-3.5 rounded-xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/50 text-[11px] text-purple-950 dark:text-purple-300 flex items-start gap-2">
            <Info className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
            <p>
              <strong>Academic Integrity Policy:</strong> Provide public abstracts, metadata, DOIs, and structured summaries. Do not upload or paste full copyrighted commercial PDF papers without authorization.
            </p>
          </div>

          {/* Core Info */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
              1. Publication Metadata
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Research Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Ionizable Lipid Nanoparticles for Targeted Pulmonary mRNA Delivery"
                className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500 focus:outline-none dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Research Discipline *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ResearchCategory)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white"
                >
                  {ALL_RESEARCH_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Study Type *
                </label>
                <select
                  value={researchType}
                  onChange={(e) => setResearchType(e.target.value as ResearchStudyType)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white"
                >
                  {RESEARCH_STUDY_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Journal Name *
                </label>
                <input
                  type="text"
                  required
                  value={journal}
                  onChange={(e) => setJournal(e.target.value)}
                  placeholder="e.g., Nature Nanotechnology, J. Med. Chem."
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Publication Year
                </label>
                <input
                  type="number"
                  value={publicationYear}
                  onChange={(e) => setPublicationYear(parseInt(e.target.value) || 2026)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  DOI (Digital Object Identifier)
                </label>
                <input
                  type="text"
                  value={doi}
                  onChange={(e) => setDoi(e.target.value)}
                  placeholder="e.g., 10.1038/s41565-026-01892-x"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white font-mono text-[11px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Publisher / Source URL
                </label>
                <input
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white"
                />
              </div>
            </div>

            {/* Authors */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Authors & Investigators
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={authorInput}
                  onChange={(e) => setAuthorInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddAuthor();
                    }
                  }}
                  placeholder="e.g., Jane Doe, Ph.D. (Press enter to add)"
                  className="flex-1 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleAddAuthor}
                  className="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              {authors.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {authors.map((author, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-700 dark:text-slate-300 flex items-center gap-1.5 border border-slate-200 dark:border-slate-700"
                    >
                      <span>{author}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveAuthor(idx)}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Abstract & Summary */}
          <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
              2. Abstract & Academic Summary
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Study Abstract *
              </label>
              <textarea
                rows={4}
                required
                value={abstract}
                onChange={(e) => setAbstract(e.target.value)}
                placeholder="Paste the official published study abstract..."
                className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500 focus:outline-none dark:text-white leading-relaxed font-sans"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                RxScholar Core Summary (1-2 sentences)
              </label>
              <input
                type="text"
                value={researchSummary}
                onChange={(e) => setResearchSummary(e.target.value)}
                placeholder="Brief takeaway in accessible scientific terminology..."
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Research Objective & Hypothesis
              </label>
              <input
                type="text"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="What primary scientific question did this study aim to answer?"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Methodology & Protocol
              </label>
              <textarea
                rows={2}
                value={methodology}
                onChange={(e) => setMethodology(e.target.value)}
                placeholder="Experimental design, assays, animal models, computational pipelines..."
                className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white leading-relaxed"
              />
            </div>
          </div>

          {/* Key Findings, Results & Conclusion */}
          <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
              3. Findings, Results & Implications
            </h3>

            {/* Key Findings */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Key Bullet Findings
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={findingInput}
                  onChange={(e) => setFindingInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddFinding();
                    }
                  }}
                  placeholder="e.g., Achieved 94% mRNA encapsulation efficiency (Press enter)"
                  className="flex-1 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleAddFinding}
                  className="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              {keyFindings.length > 0 && (
                <ul className="space-y-1.5 mt-2">
                  {keyFindings.map((finding, idx) => (
                    <li
                      key={idx}
                      className="p-2 rounded-lg bg-purple-50/60 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-900/50 text-[11px] text-purple-950 dark:text-purple-300 flex items-start justify-between gap-2"
                    >
                      <div className="flex items-start gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
                        <span>{finding}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveFinding(idx)}
                        className="text-slate-400 hover:text-rose-500 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Results & Quantitative Outcomes
              </label>
              <textarea
                rows={2}
                value={results}
                onChange={(e) => setResults(e.target.value)}
                placeholder="Specific numerical outcomes, statistical significance (p-values), IC50, bioavailability..."
                className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Conclusion & Clinical Significance
              </label>
              <textarea
                rows={2}
                value={conclusion}
                onChange={(e) => setConclusion(e.target.value)}
                placeholder="What are the clinical, formulation, or therapeutic implications?"
                className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Why It Matters to Pharmacists & Researchers
              </label>
              <input
                type="text"
                value={whyItMatters}
                onChange={(e) => setWhyItMatters(e.target.value)}
                placeholder="Translational impact on patient care or drug formulation..."
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white"
              />
            </div>

            {/* Tags */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Keywords & Tags
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  placeholder="e.g., Nanoparticles, Pharmacokinetics (Press enter)"
                  className="flex-1 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1"
                  >
                    <span>#{t}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(t)}
                      className="text-slate-400 hover:text-rose-500"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Footer Submit Action */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Cancel
            </button>
            <button
              id="submit-research-btn"
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 transition shadow-sm"
            >
              <Send className="w-4 h-4" />
              <span>{isSubmitting ? 'Submitting to Peer Review...' : 'Submit to Moderation Queue'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
