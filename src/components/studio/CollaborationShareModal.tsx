import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Link2,
  Loader2,
  MessageSquare,
  Send,
  Shield,
  Users,
} from 'lucide-react';
import type { RxDocument, WritingComment } from '../../types/writingStudioTypes';
import { WritingStudioClientService } from '../../services/writingStudioFirestoreService';

interface CollaborationShareModalProps {
  document: RxDocument;
  onUpdateDocument: (updated: RxDocument) => void;
}

export const CollaborationShareModal: React.FC<CollaborationShareModalProps> = ({
  document: doc,
  onUpdateDocument,
}) => {
  const [comments, setComments] = useState<WritingComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentBody, setCommentBody] = useState('');
  const [commentSecId, setCommentSecId] = useState(doc.sections[0]?.id || '');
  const [filterStatus, setFilterStatus] = useState<'all' | 'open' | 'resolved'>('open');

  const [shareLoading, setShareLoading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadComments = async () => {
    setLoadingComments(true);
    try {
      const list = await WritingStudioClientService.listComments(doc.id);
      setComments(list);
    } catch {
      setComments([]);
    } finally {
      setLoadingComments(false);
    }
  };

  useEffect(() => {
    loadComments();
  }, [doc.id]);

  const handleAddComment = async () => {
    if (!commentBody.trim()) return;
    setErrorMsg(null);
    const sec = doc.sections.find((s) => s.id === commentSecId);
    try {
      const created = await WritingStudioClientService.addComment(doc.id, {
        sectionId: sec?.id,
        sectionTitle: sec?.title,
        body: commentBody.trim(),
      });
      setComments((prev) => [created, ...prev]);
      setCommentBody('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to add comment.');
    }
  };

  const handleToggleResolve = async (c: WritingComment) => {
    const next = c.status === 'resolved' ? 'open' : 'resolved';
    try {
      const updated = await WritingStudioClientService.resolveComment(doc.id, c.id, next);
      setComments((prev) => prev.map((x) => (x.id === c.id ? updated : x)));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not update comment status.');
    }
  };

  const handlePermissionChange = async (permission: 'private' | 'view' | 'comment' | 'edit') => {
    setShareLoading(true);
    setErrorMsg(null);
    try {
      const shareSettings = await WritingStudioClientService.updateSharePermission(doc.id, permission);
      onUpdateDocument({
        ...doc,
        shareSettings: shareSettings as any,
        updatedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not update sharing permissions.');
    } finally {
      setShareLoading(false);
    }
  };

  const shareUrl =
    doc.shareSettings?.isEnabled && doc.shareSettings.shareToken
      ? `${window.location.origin}/?shareToken=${doc.shareSettings.shareToken}`
      : '';

  const filteredComments = comments.filter((c) => filterStatus === 'all' || c.status === filterStatus);

  return (
    <div className="space-y-5 pb-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Share Link & Permission Governance */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Shield className="w-4 h-4 text-blue-600" />
              Share & Access Control
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Documents remain strictly private by default. Generate non-guessable capability tokens for supervisors or co-authors.
            </p>
          </div>

          <div className="space-y-2 text-xs">
            {[
              { id: 'private', label: 'Private (Owner Only)', desc: 'Revokes any existing share link immediately.' },
              { id: 'view', label: 'View Only Link', desc: 'Recipients can read compiled sections & citations.' },
              { id: 'comment', label: 'View & Comment Link', desc: 'Supervisors/reviewers can leave review notes.' },
              { id: 'edit', label: 'Co-Author Edit Link', desc: 'Collaborators with link can contribute edits.' },
            ].map((opt) => {
              const current = doc.shareSettings?.permission || 'private';
              const active = current === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={shareLoading}
                  onClick={() => handlePermissionChange(opt.id as any)}
                  className={`w-full p-3 rounded-xl border text-left transition cursor-pointer ${
                    active ? 'border-blue-600 bg-blue-50/70' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-bold text-slate-900 flex items-center justify-between">
                    <span>{opt.label}</span>
                    {active && <CheckCircle2 className="w-4 h-4 text-blue-600" />}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</p>
                </button>
              );
            })}
          </div>

          {shareUrl && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="font-semibold text-slate-700 flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-blue-600" />
                Active Share Link ({doc.shareSettings?.permission})
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(shareUrl);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2000);
                  }}
                  className="px-3 py-1.5 bg-slate-900 text-white rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedLink ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Review Comments & Supervisor Notes */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-blue-600" />
              Section Review & Supervisor Notes ({comments.length})
            </h3>
            <div className="flex gap-1 text-xs">
              {(['open', 'resolved', 'all'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilterStatus(f)}
                  className={`px-2.5 py-1 rounded-lg border font-medium capitalize cursor-pointer ${
                    filterStatus === f ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && <div className="p-2.5 rounded-lg bg-rose-50 text-xs text-rose-800">{errorMsg}</div>}

          <div className="space-y-2 text-xs">
            <select
              aria-label="Section for comment"
              value={commentSecId}
              onChange={(e) => setCommentSecId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
            >
              {doc.sections.map((s) => (
                <option key={s.id} value={s.id}>
                  Section: {s.title}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                type="text"
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddComment();
                }}
                placeholder="Add peer-review feedback, citation check request, or supervisor note..."
                className="flex-1 px-3 py-2 border border-slate-200 rounded-xl"
              />
              <button
                type="button"
                onClick={handleAddComment}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Post
              </button>
            </div>
          </div>

          {loadingComments ? (
            <div className="py-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading comments…
            </div>
          ) : filteredComments.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No {filterStatus === 'all' ? '' : filterStatus} comments on this manuscript yet.
            </div>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {filteredComments.map((c) => (
                <div key={c.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">{c.authorName}</span>
                    <button
                      type="button"
                      onClick={() => handleToggleResolve(c)}
                      className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                        c.status === 'resolved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800 hover:bg-emerald-100'
                      }`}
                    >
                      {c.status === 'resolved' ? 'Resolved (Reopen)' : 'Mark Resolved'}
                    </button>
                  </div>
                  {c.sectionTitle && <div className="text-[11px] text-blue-700 font-medium">{c.sectionTitle}</div>}
                  <p className="text-slate-700">{c.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
