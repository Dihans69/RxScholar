import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Archive,
  Clock,
  Pencil,
  Eye,
  X,
  Loader2,
  Link2,
} from 'lucide-react';
import { pubmedPhase2Client } from '../../../services/pubmedPhase2Client';
import type {
  PubMedArticleRecord,
  ResearchPaperDoc,
  ResearchTopicDoc,
} from '../../../types/firebasePhase1';

const CATEGORIES = [
  'All',
  'Pharmacology',
  'Pharmaceutics',
  'Medicinal Chemistry',
  'Clinical Pharmacy',
  'Pharmacognosy',
  'Pharmaceutical Analysis',
  'Regulatory Affairs',
  'Toxicology',
];

interface ImportedResearchLibraryProps {
  topics: ResearchTopicDoc[];
  refreshSignal: number;
  onStatusBanner: (msg: string, isError?: boolean) => void;
}

export const ImportedResearchLibrary: React.FC<ImportedResearchLibraryProps> = ({
  topics,
  refreshSignal,
  onStatusBanner,
}) => {
  const [papers, setPapers] = useState<ResearchPaperDoc[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [pubStatus, setPubStatus] = useState('all');
  const [fullTextFilter, setFullTextFilter] = useState('all');

  const [inspectingPaper, setInspectingPaper] = useState<ResearchPaperDoc | null>(null);
  const [relatedRecords, setRelatedRecords] = useState<PubMedArticleRecord[]>([]);
  const [loadingRelated, setLoadingRelated] = useState(false);

  const [editingPaper, setEditingPaper] = useState<ResearchPaperDoc | null>(null);
  const [editArea, setEditArea] = useState('');
  const [editKeywords, setEditKeywords] = useState('');
  const [editTopicIds, setEditTopicIds] = useState<string[]>([]);
  const [editNotes, setEditNotes] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadPapers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await pubmedPhase2Client.listPapers({
        search: search.trim() || undefined,
        category: category === 'All' ? undefined : category,
        publicationStatus: pubStatus,
        fullTextAvailability: fullTextFilter,
        limitCount: 80,
      });
      setPapers(res.items);
      setTotal(res.total);
    } catch (err: any) {
      onStatusBanner(err?.message || 'Failed to load imported papers.', true);
    } finally {
      setLoading(false);
    }
  }, [search, category, pubStatus, fullTextFilter, onStatusBanner]);

  useEffect(() => {
    loadPapers();
  }, [loadPapers, refreshSignal]);

  const handleWorkflowAction = async (
    paper: ResearchPaperDoc,
    action: 'approve_publish' | 'mark_pending_review' | 'archive' | 'reject'
  ) => {
    const id = paper.paperId || paper.id;
    if (!id) return;
    try {
      const updated = await pubmedPhase2Client.reviewPaper({ paperId: id, action });
      setPapers((prev) => prev.map((p) => ((p.paperId || p.id) === id ? updated : p)));
      onStatusBanner(`Paper '${paper.title.slice(0, 48)}...' updated to ${updated.publicationStatus}.`);
    } catch (err: any) {
      onStatusBanner(err?.message || 'Workflow status update failed.', true);
    }
  };

  const openEditModal = (paper: ResearchPaperDoc) => {
    setEditingPaper(paper);
    setEditArea(paper.researchArea || 'Pharmacology');
    setEditKeywords((paper.keywords || []).join(', '));
    setEditTopicIds(paper.topicIds || []);
    setEditNotes(paper.editorialNotes || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPaper) return;
    const id = editingPaper.paperId || editingPaper.id;
    if (!id) return;
    setSavingEdit(true);
    try {
      const updated = await pubmedPhase2Client.updatePaperMetadata({
        paperId: id,
        researchArea: editArea,
        keywords: editKeywords
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        topicIds: editTopicIds,
        editorialNotes: editNotes,
      });
      setPapers((prev) => prev.map((p) => ((p.paperId || p.id) === id ? updated : p)));
      setEditingPaper(null);
      onStatusBanner('Editorial metadata updated (original PubMed provenance preserved).');
    } catch (err: any) {
      onStatusBanner(err?.message || 'Failed to update metadata.', true);
    } finally {
      setSavingEdit(false);
    }
  };

  const openInspectModal = async (paper: ResearchPaperDoc) => {
    setInspectingPaper(paper);
    setRelatedRecords([]);
    if (paper.pmid && /^\d+$/.test(paper.pmid)) {
      setLoadingRelated(true);
      try {
        const rel = await pubmedPhase2Client.getRelatedPapers(paper.pmid);
        setRelatedRecords(rel);
      } catch {
        setRelatedRecords([]);
      } finally {
        setLoadingRelated(false);
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col lg:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter imported library by title, PMID, DOI, journal, author, or keyword..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter category"
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                Category: {c}
              </option>
            ))}
          </select>

          <select
            value={pubStatus}
            onChange={(e) => setPubStatus(e.target.value)}
            aria-label="Filter status"
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200"
          >
            <option value="all">Status: All</option>
            <option value="pending_review">Pending Review</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
            <option value="rejected">Rejected</option>
          </select>

          <select
            value={fullTextFilter}
            onChange={(e) => setFullTextFilter(e.target.value)}
            aria-label="Filter full text"
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200"
          >
            <option value="all">Full Text: All</option>
            <option value="available">Available (PMC)</option>
            <option value="restricted">Restricted (DOI)</option>
            <option value="unknown">Unknown</option>
          </select>

          <button
            type="button"
            onClick={loadPapers}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
          >
            Refresh ({total})
          </button>
        </div>
      </div>

      {/* Papers List */}
      {loading ? (
        <div className="p-8 rounded-xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
          <span>Loading imported research papers...</span>
        </div>
      ) : papers.length === 0 ? (
        <div className="p-8 rounded-xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
          No imported research papers match the selected filters. Use Search Papers to discover and import from PubMed.
        </div>
      ) : (
        <div className="space-y-2.5">
          {papers.map((paper) => {
            const id = paper.paperId || paper.id || paper.pmid;
            const pubStat = paper.publicationStatus || 'pending_review';
            return (
              <div
                key={id}
                className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-slate-400">
                    {paper.pmid && <span className="text-sky-400 font-semibold">PMID {paper.pmid}</span>}
                    {paper.doi && <span>· DOI {paper.doi}</span>}
                    <span>· {paper.researchArea || 'Pharmacology'}</span>
                    {paper.publicationDate && <span>· {paper.publicationDate}</span>}
                    <span
                      className={`px-2 py-0.5 rounded font-sans font-semibold ${
                        pubStat === 'published'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : pubStat === 'rejected'
                          ? 'bg-rose-500/15 text-rose-300'
                          : pubStat === 'archived'
                          ? 'bg-slate-800 text-slate-400'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {pubStat}
                    </span>
                    <span className="text-slate-500 font-sans">
                      Full text: {paper.fullTextAvailability || 'unknown'}
                    </span>
                  </div>

                  <h4 className="text-sm font-semibold text-white leading-snug">{paper.title}</h4>
                  <p className="text-xs text-slate-400 truncate">
                    {paper.journal} {paper.authors?.length ? `· ${paper.authors.slice(0, 4).join(', ')}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openInspectModal(paper)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 hover:border-slate-500 text-xs text-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5 text-sky-400" />
                    <span>Inspect</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditModal(paper)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 hover:border-slate-500 text-xs text-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Pencil className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Edit Meta</span>
                  </button>

                  {pubStat !== 'published' && (
                    <button
                      type="button"
                      onClick={() => handleWorkflowAction(paper, 'approve_publish')}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Publish</span>
                    </button>
                  )}

                  {pubStat !== 'pending_review' && (
                    <button
                      type="button"
                      onClick={() => handleWorkflowAction(paper, 'mark_pending_review')}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-200 text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>Review</span>
                    </button>
                  )}

                  {pubStat !== 'archived' && (
                    <button
                      type="button"
                      onClick={() => handleWorkflowAction(paper, 'archive')}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>Archive</span>
                    </button>
                  )}

                  {pubStat !== 'rejected' && (
                    <button
                      type="button"
                      onClick={() => handleWorkflowAction(paper, 'reject')}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Inspect Abstract & Related Records Modal */}
      {inspectingPaper && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="max-w-3xl w-full max-h-[85vh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-700 p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
              <div className="space-y-1">
                <div className="text-[11px] font-mono text-sky-400">
                  PMID {inspectingPaper.pmid} {inspectingPaper.doi ? `· DOI ${inspectingPaper.doi}` : ''}
                </div>
                <h3 className="text-base font-bold text-white">{inspectingPaper.title}</h3>
                <p className="text-xs text-slate-400">
                  {inspectingPaper.journal} · {inspectingPaper.publicationDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingPaper(null)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
              <div className="font-semibold text-slate-200">Abstract</div>
              <p className="whitespace-pre-line">
                {inspectingPaper.abstract || 'No abstract provided by PubMed record.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs pt-2">
              {inspectingPaper.sourceURL && (
                <a
                  href={inspectingPaper.sourceURL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sky-400 hover:underline font-medium"
                >
                  <span>Open on PubMed</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {inspectingPaper.fullTextUrl && (
                <a
                  href={inspectingPaper.fullTextUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-emerald-400 hover:underline font-medium"
                >
                  <span>Full Text / DOI Link</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            <div className="pt-3 border-t border-slate-800 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Link2 className="w-3.5 h-3.5 text-sky-400" />
                <span>Related PubMed Records (NCBI ELink)</span>
              </div>
              {loadingRelated ? (
                <div className="text-xs text-slate-400 flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Querying NCBI ELink...</span>
                </div>
              ) : relatedRecords.length === 0 ? (
                <div className="text-xs text-slate-500">No related PubMed citations retrieved.</div>
              ) : (
                <div className="space-y-1.5">
                  {relatedRecords.map((rel) => (
                    <a
                      key={rel.pmid}
                      href={rel.sourceURL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block p-2.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-sky-500/50 text-xs"
                    >
                      <div className="text-white font-medium">{rel.title}</div>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                        PMID {rel.pmid} · {rel.journal} ({rel.publicationYear || 'n/a'})
                      </div>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Editorial Metadata Modal (Preserves Provenance) */}
      {editingPaper && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="max-w-lg w-full rounded-2xl bg-slate-900 border border-slate-700 p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white">Edit Editorial Metadata</h3>
              <button
                type="button"
                onClick={() => setEditingPaper(null)}
                className="p-1 rounded-lg bg-slate-800 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-400">
              Provenance locked: {editingPaper.source || 'pubmed'} · PMID {editingPaper.pmid || 'n/a'}
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Research Area</span>
              <select
                value={editArea}
                onChange={(e) => setEditArea(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              >
                {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Keywords (comma-separated)</span>
              <input
                type="text"
                value={editKeywords}
                onChange={(e) => setEditKeywords(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </label>

            <div className="space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Assigned Research Topics</span>
              <div className="max-h-32 overflow-y-auto p-2 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                {topics.length === 0 ? (
                  <span className="text-slate-500">No topics configured yet.</span>
                ) : (
                  topics.map((t) => {
                    const tid = t.id || t.topicName;
                    const checked = editTopicIds.includes(tid);
                    return (
                      <label key={tid} className="flex items-center gap-2 text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) setEditTopicIds((prev) => [...prev, tid]);
                            else setEditTopicIds((prev) => prev.filter((x) => x !== tid));
                          }}
                        />
                        <span>{t.topicName}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-medium">Editorial Notes</span>
              <textarea
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPaper(null)}
                className="px-3 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
