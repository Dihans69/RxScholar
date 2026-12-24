import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  ExternalLink,
  FileSearch,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { KnowledgeIntelligenceClient } from '../../../services/knowledgeIntelligenceClient';
import { adminAuthService } from '../../../services/adminAuthService';
import type {
  ResearchPaperRecord,
  ResearchUpdateRecord,
} from '../../../types/researchIntelligence';

interface ReviewQueuePoliciesPanelProps {
  onNotify?: (msg: string) => void;
}

export const ReviewQueuePoliciesPanel: React.FC<ReviewQueuePoliciesPanelProps> = ({
  onNotify,
}) => {
  const [papers, setPapers] = useState<ResearchPaperRecord[]>([]);
  const [updates, setUpdates] = useState<ResearchUpdateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | 'pending_review' | 'draft' | 'published' | 'archived'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPaperId, setSelectedPaperId] = useState<string | null>(null);
  const [editedSummary, setEditedSummary] = useState('');
  const [reviewerComments, setReviewerComments] = useState('');
  const [actingId, setActingId] = useState<string | null>(null);

  // Citation Validator tool state
  const [checkDoi, setCheckDoi] = useState('10.1038/s41586-020-2649-2');
  const [checkTitle, setCheckTitle] = useState('');
  const [validatingCitation, setValidatingCitation] = useState(false);
  const [citationReport, setCitationReport] = useState<any | null>(null);

  const loadQueue = async () => {
    setLoading(true);
    setError(null);
    try {
      const [paperRes, updateRes] = await Promise.all([
        KnowledgeIntelligenceClient.getV2Papers({
          publicationStatus: statusFilter === 'all' ? undefined : statusFilter,
          search: searchTerm.trim() || undefined,
        }),
        KnowledgeIntelligenceClient.getV2Updates(),
      ]);
      setPapers(paperRes.items);
      setUpdates(updateRes);
      if (paperRes.items.length > 0 && !selectedPaperId) {
        const first = paperRes.items[0];
        setSelectedPaperId(first.paperId);
        setEditedSummary(first.summary || '');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load review queue');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, [statusFilter]);

  const selectedPaper = papers.find((p) => p.paperId === selectedPaperId) || null;

  const handleSelectPaper = (paper: ResearchPaperRecord) => {
    setSelectedPaperId(paper.paperId);
    setEditedSummary(paper.summary || '');
    setReviewerComments(paper.reviewerNotes || '');
  };

  const handlePaperAction = async (
    paperId: string,
    decision: 'approved' | 'rejected' | 'revision_requested',
    publishAction: 'publish' | 'archive' | 'keep_draft'
  ) => {
    setActingId(paperId);
    setError(null);
    try {
      const updated = await KnowledgeIntelligenceClient.reviewPaper(paperId, {
        decision,
        publishAction,
        comments: reviewerComments.trim() || undefined,
        editedSummary: editedSummary.trim() || undefined,
      });
      setPapers((prev) => prev.map((p) => (p.paperId === paperId ? updated : p)));
      onNotify?.(`Paper updated: review=${updated.reviewStatus}, status=${updated.publicationStatus}.`);
    } catch (err: any) {
      setError(err?.message || 'Review action failed');
    } finally {
      setActingId(null);
    }
  };

  const handleRevalidatePaper = async (paperId: string) => {
    setActingId(paperId);
    setError(null);
    try {
      const { paper, validation } = await KnowledgeIntelligenceClient.revalidatePaper(paperId);
      setPapers((prev) => prev.map((p) => (p.paperId === paperId ? paper : p)));
      onNotify?.(`Citation cross-check: ${validation.status} (${(validation.checkedSources || []).join(', ')})`);
    } catch (err: any) {
      setError(err?.message || 'Re-validation failed');
    } finally {
      setActingId(null);
    }
  };

  const handleUpdateDecision = async (
    updateId: string,
    decision: 'approved' | 'rejected' | 'revision_requested'
  ) => {
    setActingId(updateId);
    try {
      const updated = await KnowledgeIntelligenceClient.reviewUpdate(updateId, decision);
      setUpdates((prev) => prev.map((u) => (u.updateId === updateId ? updated : u)));
      onNotify?.(`Proposed update ${updateId} marked ${decision}.`);
    } catch (err: any) {
      setError(err?.message || 'Update review failed');
    } finally {
      setActingId(null);
    }
  };

  const handleRunCitationValidator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkDoi.trim() && !checkTitle.trim()) return;
    setValidatingCitation(true);
    setCitationReport(null);
    try {
      const token = adminAuthService.getToken();
      const res = await fetch('/api/knowledge/v2/validate-citation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          doi: checkDoi.trim() || undefined,
          title: checkTitle.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Validation failed');
      setCitationReport(json.data);
    } catch (err: any) {
      setError(err?.message || 'Citation verification failed');
    } finally {
      setValidatingCitation(false);
    }
  };

  const statusTone = (status: string) => {
    switch (status) {
      case 'Verified':
      case 'published':
      case 'approved':
        return 'text-emerald-700 bg-emerald-50 border-emerald-200';
      case 'Partially Verified':
      case 'pending_review':
      case 'revision_requested':
        return 'text-amber-700 bg-amber-50 border-amber-200';
      case 'Invalid':
      case 'rejected':
        return 'text-rose-700 bg-rose-50 border-rose-200';
      default:
        return 'text-slate-700 bg-slate-100 border-slate-200';
    }
  };

  return (
    <div className="space-y-5">
      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-800 font-medium">
          {error}
        </div>
      )}

      {/* Interactive Live Crossref + OpenAlex Citation Validator */}
      <form
        onSubmit={handleRunCitationValidator}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Live Crossref REST & OpenAlex Citation Validator
          </h3>
          <span className="text-[11px] font-mono text-slate-500">
            Status values: Verified · Partially Verified · Unverified · Invalid
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={checkDoi}
            onChange={(e) => setCheckDoi(e.target.value)}
            placeholder="DOI (e.g. 10.1038/s41586-020-2649-2)"
            className="md:col-span-5 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={checkTitle}
            onChange={(e) => setCheckTitle(e.target.value)}
            placeholder="Optional paper title to match"
            className="md:col-span-5 px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            disabled={validatingCitation}
            className="md:col-span-2 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {validatingCitation ? 'Checking...' : 'Verify Citation'}
          </button>
        </div>

        {citationReport && (
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`px-2 py-0.5 border font-semibold ${statusTone(citationReport.status)}`}>
                {citationReport.status}
              </span>
              <span className="text-[11px] font-mono text-slate-500">
                Sources: {(citationReport.checkedSources || []).join(' + ') || 'none'}
              </span>
            </div>
            {citationReport.matchedFields?.length > 0 && (
              <div className="text-[11px] text-emerald-800">
                Matched fields: {citationReport.matchedFields.join(', ')}
              </div>
            )}
            {citationReport.mismatchedFields?.length > 0 && (
              <div className="text-[11px] text-rose-700">
                Mismatched fields: {citationReport.mismatchedFields.join(', ')}
              </div>
            )}
            {citationReport.notes && <div className="text-[11px] text-slate-600">{citationReport.notes}</div>}
          </div>
        )}
      </form>

      {/* Filter Bar for Papers Queue */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'pending_review', 'draft', 'published', 'archived'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                statusFilter === tab
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter by title, DOI, PMID..."
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg w-56"
          />
          <button
            type="button"
            onClick={loadQueue}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Search</span>
          </button>
        </div>
      </div>

      {/* Master-Detail Paper Review Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs font-bold text-slate-900">
            <span>Research Papers Queue ({papers.length})</span>
          </div>

          {papers.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 space-y-2">
              <FileSearch className="w-6 h-6 text-slate-400 mx-auto" />
              <p>No papers match this queue filter.</p>
            </div>
          ) : (
            <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100">
              {papers.map((p) => {
                const isSelected = p.paperId === selectedPaperId;
                return (
                  <button
                    key={p.paperId}
                    type="button"
                    onClick={() => handleSelectPaper(p)}
                    className={`w-full text-left p-3.5 space-y-1.5 transition cursor-pointer ${
                      isSelected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className={`px-1.5 py-0.5 border font-semibold ${statusTone(p.publicationStatus)}`}>
                        {p.publicationStatus}
                      </span>
                      <span className={`px-1.5 py-0.5 border font-semibold ${statusTone(p.sourceVerificationStatus)}`}>
                        {p.sourceVerificationStatus}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-900 line-clamp-2">{p.title}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {p.journal} ({p.publicationYear}) {p.pmid ? `· PMID:${p.pmid}` : ''}
                    </div>
                    {p.clinicalSafetyFlag && (
                      <div className="text-[11px] font-semibold text-rose-700 flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Policy C Clinical/Safety Gate</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Paper Review Workbench */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          {!selectedPaper ? (
            <div className="py-20 text-center text-xs text-slate-500">
              Select a paper from the queue to inspect citations, edit AI summary, and publish or reject.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                    <span className={`px-2 py-0.5 border font-semibold ${statusTone(selectedPaper.sourceVerificationStatus)}`}>
                      {selectedPaper.sourceVerificationStatus}
                    </span>
                    <span className="text-slate-600">{selectedPaper.evidenceType}</span>
                    {selectedPaper.policyTier && (
                      <span className="text-indigo-700 font-semibold">{selectedPaper.policyTier}</span>
                    )}
                  </div>
                  <h4 className="text-base font-bold text-slate-900">{selectedPaper.title}</h4>
                  <div className="text-xs text-slate-500">
                    {selectedPaper.authors.slice(0, 5).join(', ')} · {selectedPaper.journal} ({selectedPaper.publicationYear})
                  </div>
                </div>

                <button
                  type="button"
                  disabled={actingId === selectedPaper.paperId}
                  onClick={() => handleRevalidatePaper(selectedPaper.paperId)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 shrink-0 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${actingId === selectedPaper.paperId ? 'animate-spin' : ''}`} />
                  <span>Re-Verify Citation</span>
                </button>
              </div>

              {selectedPaper.clinicalSafetyFlag && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    <strong>Policy C Gate:</strong> Clinical, safety, regulatory, or dosage impact detected. Human pharmacist/admin verification is mandatory before public release.
                  </span>
                </div>
              )}

              <div className="text-xs text-slate-700 space-y-1">
                <div className="font-semibold text-slate-900">Source Abstract</div>
                <p className="bg-slate-50 border border-slate-200 rounded-lg p-3 leading-relaxed max-h-36 overflow-y-auto">
                  {selectedPaper.abstract || 'No abstract supplied by source index.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono text-slate-600">
                {selectedPaper.pmid && <span>PMID: {selectedPaper.pmid}</span>}
                {selectedPaper.doi && <span>DOI: {selectedPaper.doi}</span>}
                {selectedPaper.summaryModel && <span>Model: {selectedPaper.summaryModel}</span>}
                {selectedPaper.sourceUrl && (
                  <a
                    href={selectedPaper.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-700 hover:underline flex items-center gap-1"
                  >
                    Source Link <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              <div className="space-y-1.5 text-xs">
                <label className="font-semibold text-slate-900 block">
                  Editorial / Curated Summary (Editable Prior to Publication)
                </label>
                <textarea
                  rows={4}
                  value={editedSummary}
                  onChange={(e) => setEditedSummary(e.target.value)}
                  className="w-full p-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1.5 text-xs">
                <label className="font-semibold text-slate-900 block">Reviewer Audit Comments</label>
                <input
                  type="text"
                  value={reviewerComments}
                  onChange={(e) => setReviewerComments(e.target.value)}
                  placeholder="Optional justification or citation verification notes"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={actingId === selectedPaper.paperId}
                  onClick={() => handlePaperAction(selectedPaper.paperId, 'rejected', 'archive')}
                  className="px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Reject & Archive</span>
                </button>
                <button
                  type="button"
                  disabled={actingId === selectedPaper.paperId}
                  onClick={() => handlePaperAction(selectedPaper.paperId, 'revision_requested', 'keep_draft')}
                  className="px-3 py-2 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold cursor-pointer"
                >
                  Request Revision
                </button>
                <button
                  type="button"
                  disabled={actingId === selectedPaper.paperId}
                  onClick={() => handlePaperAction(selectedPaper.paperId, 'approved', 'archive')}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>Approve (Archive)</span>
                </button>
                <button
                  type="button"
                  disabled={actingId === selectedPaper.paperId}
                  onClick={() => handlePaperAction(selectedPaper.paperId, 'approved', 'publish')}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Approve & Publish to Users</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Proposed Knowledge Updates Queue */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Proposed Knowledge & Topic Updates ({updates.length})</h4>
            <p className="text-xs text-slate-500">Educational expansions and evidence-linked revisions awaiting sign-off.</p>
          </div>
        </div>
        {updates.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No proposed knowledge updates in queue.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {updates.map((upd) => (
              <div key={upd.updateId} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className={`px-1.5 py-0.5 border font-semibold ${statusTone(upd.reviewStatus)}`}>
                      {upd.reviewStatus}
                    </span>
                    <span className="text-slate-600">{upd.updateType}</span>
                    <span className="text-indigo-700">{upd.policyTier}</span>
                  </div>
                  <div className="font-semibold text-slate-900">
                    {upd.topicName || upd.topicId} — {upd.changeSummary}
                  </div>
                  <div className="text-slate-500">{upd.impactAssessment}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={actingId === upd.updateId}
                    onClick={() => handleUpdateDecision(upd.updateId, 'rejected')}
                    className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 font-semibold cursor-pointer"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={actingId === upd.updateId}
                    onClick={() => handleUpdateDecision(upd.updateId, 'approved')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve Update</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
