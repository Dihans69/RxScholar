import React, { useCallback, useEffect, useState } from 'react';
import {
  Sparkles,
  FileCheck2,
  Send,
  Layers,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Edit3,
  RotateCcw,
  AlertTriangle,
  Play,
  Eye,
} from 'lucide-react';
import { aiPhase3Client } from '../../../services/aiPhase3Client';
import { pubmedPhase2Client } from '../../../services/pubmedPhase2Client';
import { DiagramSpecRenderer } from '../../research/DiagramSpecRenderer';
import type {
  AIConfigurationDoc,
  AIGeneratedContentDoc,
  AIGenerationJobDoc,
  ResearchPaperDoc,
} from '../../../types/firebasePhase1';

interface ContentGenerationManagerProps {
  onStatusMessage?: (msg: string) => void;
}

export const ContentGenerationManager: React.FC<ContentGenerationManagerProps> = ({
  onStatusMessage,
}) => {
  const [subTab, setSubTab] = useState<'studio' | 'queue'>('studio');
  const [config, setConfig] = useState<AIConfigurationDoc | null>(null);
  const [papers, setPapers] = useState<ResearchPaperDoc[]>([]);
  const [items, setItems] = useState<AIGeneratedContentDoc[]>([]);
  const [jobs, setJobs] = useState<AIGenerationJobDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Single content generation form
  const [mode, setMode] = useState<
    'pharmacy_note' | 'mcq_set' | 'tutorial' | 'research_article' | 'topic_explanation' | 'drug_explanation'
  >('pharmacy_note');
  const [topic, setTopic] = useState('');
  const [category, setCategory] = useState('Pharmacology');
  const [educationLevel, setEducationLevel] = useState('B.Pharm');
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [writingStyle, setWritingStyle] = useState('academic');
  const [language, setLanguage] = useState('English');
  const [questionCount, setQuestionCount] = useState(5);
  const [selectedPaperIds, setSelectedPaperIds] = useState<string[]>([]);

  // Batch runner
  const [batchOps, setBatchOps] = useState<Array<'summarize' | 'notes' | 'mcqs' | 'article'>>(['summarize', 'notes']);

  // Queue filters & preview/edit state
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [activeItem, setActiveItem] = useState<AIGeneratedContentDoc | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editMarkdown, setEditMarkdown] = useState('');
  const [reviewComment, setReviewComment] = useState('');

  const notify = (msg: string) => {
    setBanner(msg);
    onStatusMessage?.(msg);
    setTimeout(() => setBanner(null), 4000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cfg, contentList, jobList, paperRes] = await Promise.all([
        aiPhase3Client.getConfiguration(),
        aiPhase3Client.listGeneratedContent({
          contentType: typeFilter,
          publicationStatus: statusFilter,
        }),
        aiPhase3Client.listJobs(),
        pubmedPhase2Client.listPapers({ limitCount: 40 }).catch(() => ({ items: [] as ResearchPaperDoc[], total: 0 })),
      ]);
      setConfig(cfg);
      setItems(contentList);
      setJobs(jobList);
      setPapers(paperRes.items || []);
      if (cfg.contentDefaults.researchCategories[0]) setCategory(cfg.contentDefaults.researchCategories[0]);
      if (cfg.contentDefaults.educationLevels[1]) setEducationLevel(cfg.contentDefaults.educationLevels[1]);
      setLanguage(cfg.contentDefaults.defaultLanguage || 'English');
      setWritingStyle(cfg.contentDefaults.defaultWritingStyle || 'academic');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load AI content studio.');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setGenerating(true);
    setError(null);
    try {
      const created = await aiPhase3Client.adminGenerateContent({
        mode,
        topic: topic.trim(),
        category,
        educationLevel,
        difficulty,
        writingStyle,
        language,
        questionCount,
        paperIds: selectedPaperIds,
      });
      setItems((prev) => [created, ...prev]);
      setActiveItem(created);
      setSubTab('queue');
      notify(`Generated '${created.title}' (${created.modelUsed}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleRunBatch = async () => {
    if (selectedPaperIds.length === 0 || batchOps.length === 0) {
      setError('Select at least one PubMed paper and one pipeline operation.');
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const res = await aiPhase3Client.runBatchPapers({
        paperIds: selectedPaperIds,
        operations: batchOps,
        educationLevel,
        language,
        writingStyle,
      });
      await loadData();
      setSubTab('queue');
      notify(`Batch processed ${res.processedItems} papers (${res.failedItems} failed).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Batch pipeline failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleReviewAction = async (
    action: 'submit_review' | 'approve' | 'reject' | 'request_revision' | 'publish' | 'edit'
  ) => {
    if (!activeItem) return;
    setError(null);
    try {
      const updated = await aiPhase3Client.reviewGeneratedContent({
        contentId: activeItem.contentId,
        action,
        reviewComments: reviewComment || undefined,
        title: action === 'edit' ? editTitle : undefined,
        markdownBody: action === 'edit' ? editMarkdown : undefined,
      });
      setItems((prev) => prev.map((x) => (x.contentId === updated.contentId ? updated : x)));
      setActiveItem(updated);
      setIsEditing(false);
      setReviewComment('');
      notify(`Status updated to '${updated.publicationStatus}'.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Review action failed.');
    }
  };

  const handleRestoreVersion = async (targetVersion: number) => {
    if (!activeItem) return;
    setError(null);
    try {
      const updated = await aiPhase3Client.restoreContentVersion(activeItem.contentId, targetVersion);
      setItems((prev) => prev.map((x) => (x.contentId === updated.contentId ? updated : x)));
      setActiveItem(updated);
      notify(`Restored content snapshot v${targetVersion}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Restore failed.');
    }
  };

  if (loading && !config) {
    return (
      <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-slate-300 text-sm flex items-center gap-3">
        <RefreshCw className="w-4 h-4 animate-spin text-teal-400" />
        <span>Loading AI Content Generator & Review Queue...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">AI Content Generator & Editorial Queue</h2>
          <p className="text-xs text-slate-400">
            Generate curriculum-aligned notes, validated 4-option MCQs, tutorials, and research articles with manual approval gates.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setSubTab('studio')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              subTab === 'studio' ? 'bg-teal-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate & Batch</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('queue')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              subTab === 'queue' ? 'bg-teal-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>Review Queue ({items.length})</span>
          </button>
        </div>
      </div>

      {banner && (
        <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-700/70 text-emerald-200 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-700/70 text-rose-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {subTab === 'studio' && config && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Generation Form */}
          <form
            onSubmit={handleGenerate}
            className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <h3 className="text-sm font-bold text-white">Generate Academic Draft</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Content Type</span>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as typeof mode)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  <option value="pharmacy_note">Structured Pharmacy Notes</option>
                  <option value="mcq_set">Validated 4-Option MCQ Set</option>
                  <option value="tutorial">Step-by-Step Lab / Clinical Tutorial</option>
                  <option value="research_article">Research Synthesis Article</option>
                  <option value="topic_explanation">Topic Deep Explanation</option>
                  <option value="drug_explanation">Drug Pharmacology Explainer</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Topic / Drug / Compound</span>
                <input
                  required
                  placeholder="e.g., SGLT2 Inhibitors in Diabetic Nephropathy"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  {config.contentDefaults.researchCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Education Level</span>
                <select
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  {config.contentDefaults.educationLevels.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Difficulty</span>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  {config.contentDefaults.difficultyLevels.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Writing Style</span>
                <select
                  value={writingStyle}
                  onChange={(e) => setWritingStyle(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  <option value="academic">Academic</option>
                  <option value="concise">Concise</option>
                  <option value="detailed">Detailed</option>
                  <option value="clinical">Clinical</option>
                  <option value="exam-oriented">Exam-Oriented</option>
                  <option value="beginner-friendly">Beginner-Friendly</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Language</span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  {config.contentDefaults.supportedLanguages.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>

              {mode === 'mcq_set' && (
                <label className="block space-y-1">
                  <span className="text-xs text-slate-300">MCQ Count</span>
                  <input
                    type="number"
                    min="2"
                    max="15"
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white"
                  />
                </label>
              )}
            </div>

            <div className="pt-2 flex items-center justify-between text-xs text-slate-400">
              <span>Attached PubMed papers: {selectedPaperIds.length}</span>
              <button
                type="submit"
                disabled={generating || !topic.trim()}
                className="px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{generating ? 'Generating with Gemini...' : 'Generate Draft'}</span>
              </button>
            </div>
          </form>

          {/* Attach PubMed Papers + Batch Automation */}
          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">PubMed Grounding & Batch Pipeline</h3>
              <span className="text-[11px] font-mono text-teal-400 tabular-nums">
                {selectedPaperIds.length} selected
              </span>
            </div>

            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {papers.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No imported PubMed papers yet. Import papers in PubMed Research Manager to ground generation directly.
                </p>
              ) : (
                papers.map((p) => {
                  const pid = p.paperId || p.id || p.pmid;
                  const checked = selectedPaperIds.includes(pid);
                  return (
                    <label
                      key={pid}
                      className={`p-2.5 rounded-lg border flex items-start gap-2.5 text-xs cursor-pointer ${
                        checked
                          ? 'bg-teal-950/40 border-teal-700 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedPaperIds((prev) =>
                            prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid]
                          )
                        }
                        className="mt-0.5"
                      />
                      <div className="min-w-0">
                        <div className="font-medium line-clamp-2">{p.title}</div>
                        <div className="text-[11px] font-mono text-slate-400">
                          PMID: {p.pmid} · {p.publicationYear || 'N/A'}
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>

            <div className="border-t border-slate-800 pt-3 space-y-2.5">
              <div className="text-xs font-semibold text-slate-300">Batch Pipeline Operations</div>
              <div className="flex flex-wrap gap-3 text-xs text-slate-300">
                {(['summarize', 'notes', 'mcqs', 'article'] as const).map((op) => (
                  <label key={op} className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={batchOps.includes(op)}
                      onChange={() =>
                        setBatchOps((prev) =>
                          prev.includes(op) ? prev.filter((x) => x !== op) : [...prev, op]
                        )
                      }
                    />
                    <span className="capitalize">{op}</span>
                  </label>
                ))}
              </div>
              <button
                type="button"
                disabled={generating || selectedPaperIds.length === 0}
                onClick={handleRunBatch}
                className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Run Batch Generation ({selectedPaperIds.length} papers)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {subTab === 'queue' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
              >
                <option value="all">All Statuses</option>
                <option value="draft">Draft</option>
                <option value="pending_review">Pending Review</option>
                <option value="approved">Approved</option>
                <option value="revision_requested">Revision Requested</option>
                <option value="published">Published</option>
                <option value="rejected">Rejected</option>
              </select>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200"
              >
                <option value="all">All Types</option>
                <option value="pharmacy_note">Pharmacy Notes</option>
                <option value="mcq_set">MCQs</option>
                <option value="tutorial">Tutorials</option>
                <option value="research_article">Articles</option>
                <option value="literature_review">Literature Reviews</option>
                <option value="topic_explanation">Explanations</option>
              </select>
            </div>

            <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
              {items.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No AI-generated items match these filters yet.
                </div>
              ) : (
                items.map((item) => (
                  <button
                    key={item.contentId}
                    type="button"
                    onClick={() => {
                      setActiveItem(item);
                      setIsEditing(false);
                      setEditTitle(item.title);
                      setEditMarkdown(item.markdownBody);
                    }}
                    className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                      activeItem?.contentId === item.contentId
                        ? 'bg-teal-950/40 border-teal-600 text-white'
                        : 'bg-slate-950/70 border-slate-800 hover:border-slate-700 text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-bold line-clamp-2">{item.title}</div>
                    <div className="text-[11px] text-slate-400 mt-1 flex flex-wrap gap-1.5">
                      <span>{item.contentType.replace(/_/g, ' ')}</span>
                      <span>·</span>
                      <span className="font-semibold text-teal-300">{item.publicationStatus}</span>
                      <span>·</span>
                      <span className="font-mono">{item.modelUsed}</span>
                    </div>
                  </button>
                ))
              )}
            </div>

            {jobs.length > 0 && (
              <div className="border-t border-slate-800 pt-3 space-y-2">
                <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-teal-400" />
                  <span>Recent Batch Jobs</span>
                </div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {jobs.slice(0, 6).map((j) => (
                    <div key={j.jobId} className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-300 flex justify-between">
                      <span className="truncate pr-2">{j.inputSummary}</span>
                      <span className="font-mono shrink-0 text-teal-400">
                        {j.status} ({j.processedItems}/{j.totalItems})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Detail & Governance Pane */}
          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            {!activeItem ? (
              <div className="py-16 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
                <Eye className="w-6 h-6 text-slate-600" />
                <span>Select a generated draft to review, edit, approve, or publish.</span>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <div className="text-[11px] text-slate-400">
                      {activeItem.contentType.replace(/_/g, ' ')} · {activeItem.category} · {activeItem.educationLevel} ·{' '}
                      <span className="text-teal-300 font-semibold">{activeItem.publicationStatus}</span>
                    </div>
                    <h3 className="text-base font-bold text-white mt-0.5">{activeItem.title}</h3>
                    <div className="text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                      Model: {activeItem.modelUsed} {activeItem.fallbackUsed ? '(Fallback)' : ''} · v{activeItem.version} ·{' '}
                      {activeItem.tokenUsage?.totalTokens || 0} tok (${activeItem.tokenUsage?.estimatedCostUsd?.toFixed(4) || '0.0000'}) ·{' '}
                      Source Basis: {activeItem.sourceBasis}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditing((v) => !v);
                      setEditTitle(activeItem.title);
                      setEditMarkdown(activeItem.markdownBody);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{isEditing ? 'Cancel Edit' : 'Edit Draft'}</span>
                  </button>
                </div>

                {isEditing ? (
                  <div className="space-y-3">
                    <input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white font-semibold"
                    />
                    <textarea
                      rows={12}
                      value={editMarkdown}
                      onChange={(e) => setEditMarkdown(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleReviewAction('edit')}
                        className="px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Save New Draft Version
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto">
                      {activeItem.markdownBody}
                    </div>

                    {activeItem.diagramSpecs?.map((diag) => (
                      <DiagramSpecRenderer key={diag.id} spec={diag} variant="dark" />
                    ))}

                    {activeItem.citations?.length > 0 && (
                      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
                        <div className="font-semibold text-slate-300">
                          Verified Grounding Citations ({activeItem.citations.length})
                        </div>
                        {activeItem.citations.map((c, idx) => (
                          <div key={idx} className="text-[11px] text-slate-400">
                            [{idx + 1}] {c.title} {c.pmid ? `(PMID: ${c.pmid})` : ''} {c.doi ? `DOI: ${c.doi}` : ''}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Governance Action Controls */}
                <div className="border-t border-slate-800 pt-4 space-y-3">
                  <input
                    placeholder="Editorial review comments or revision instructions..."
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleReviewAction('approve')}
                      className="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewAction('publish')}
                      className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Publish</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewAction('request_revision')}
                      className="px-3.5 py-2 rounded-lg bg-amber-700 hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Request Revision
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewAction('reject')}
                      className="px-3.5 py-2 rounded-lg bg-rose-800 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>

                  {activeItem.previousVersions && activeItem.previousVersions.length > 0 && (
                    <div className="pt-2 space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-400">Previous Draft Snapshots</div>
                      <div className="flex flex-wrap gap-2">
                        {activeItem.previousVersions.map((v) => (
                          <button
                            key={v.version}
                            type="button"
                            onClick={() => handleRestoreVersion(v.version)}
                            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Restore v{v.version}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
