import React, { useState } from 'react';
import { X, Check, Copy, Share2, Globe, ExternalLink, Mail, MessageSquare } from 'lucide-react';
import { ResearchItem } from '../../types';

interface ShareResearchModalProps {
  research: ResearchItem;
  onClose: () => void;
}

export const ShareResearchModal: React.FC<ShareResearchModalProps> = ({ research, onClose }) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/?tab=research&id=${research.id}` : `https://rxscholar.app/?tab=research&id=${research.id}`;
  const doiUrl = research.doi ? `https://doi.org/${research.doi}` : research.sourceUrl || shareUrl;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopySummary = () => {
    const summaryText = `📚 ${research.title}\n👨‍🔬 Authors: ${research.authors.join(', ')}\n🏛️ Journal: ${research.journal} (${research.publicationYear || 2026})\n\n💡 Key Finding: ${research.keyFindings?.[0] || research.researchSummary}\n\n🔗 Read Summary & Digest on RxScholar: ${shareUrl}\n📖 Publisher Source: ${doiUrl}`;
    navigator.clipboard.writeText(summaryText);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: research.title,
          text: `Check out this research summary on RxScholar: ${research.title}`,
          url: shareUrl,
        });
      } catch {
        // Ignored if user dismissed
      }
    } else {
      handleCopyLink();
    }
  };

  const emailSubject = encodeURIComponent(`Pharmaceutical Research: ${research.title}`);
  const emailBody = encodeURIComponent(`Hi,\n\nI wanted to share this peer-reviewed research digest with you on RxScholar:\n\n${research.title}\nJournal: ${research.journal}\nAuthors: ${research.authors.join(', ')}\n\nExplore on RxScholar: ${shareUrl}\nOriginal Paper DOI: ${doiUrl}`);
  const mailtoLink = `mailto:?subject=${emailSubject}&body=${emailBody}`;

  return (
    <div
      id="share-research-modal-backdrop"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="share-research-modal-content"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Share Research</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Collaborate with peers, students, or faculty</p>
            </div>
          </div>
          <button
            id="share-modal-close"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Research Preview */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-400">
              {research.journal} • {research.publicationYear || 2026}
            </span>
            <h3 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
              {research.title}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
              By {research.authors.join(', ')}
            </p>
          </div>

          {/* Copy Link Input */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Direct Link to RxScholar Digest
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300 select-all focus:outline-none"
              />
              <button
                id="share-copy-link-btn"
                onClick={handleCopyLink}
                className="px-3.5 py-2 text-xs font-bold rounded-xl bg-purple-600 hover:bg-purple-700 text-white transition flex items-center gap-1.5 shrink-0"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* Action Channels */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <button
              onClick={handleCopySummary}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-purple-50/50 dark:hover:bg-purple-950/30 text-slate-700 dark:text-slate-200 flex flex-col items-center justify-center gap-1.5 text-center transition group"
            >
              <MessageSquare className="w-4 h-4 text-purple-600 dark:text-purple-400 group-hover:scale-110 transition" />
              <span className="text-[11px] font-semibold">{copiedSummary ? 'Copied Summary!' : 'Copy Summary'}</span>
            </button>

            <a
              href={mailtoLink}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-purple-50/50 dark:hover:bg-purple-950/30 text-slate-700 dark:text-slate-200 flex flex-col items-center justify-center gap-1.5 text-center transition group"
            >
              <Mail className="w-4 h-4 text-purple-600 dark:text-purple-400 group-hover:scale-110 transition" />
              <span className="text-[11px] font-semibold">Email Peers</span>
            </a>

            <button
              onClick={handleNativeShare}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-purple-50/50 dark:hover:bg-purple-950/30 text-slate-700 dark:text-slate-200 flex flex-col items-center justify-center gap-1.5 text-center transition group col-span-2 sm:col-span-1"
            >
              <Share2 className="w-4 h-4 text-purple-600 dark:text-purple-400 group-hover:scale-110 transition" />
              <span className="text-[11px] font-semibold">Share Dialog</span>
            </button>
          </div>

          {/* Original Publisher Citation Link */}
          {research.doi && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Publisher DOI link:</span>
              <a
                href={`https://doi.org/${research.doi}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1 font-mono text-[11px]"
              >
                <span>doi:{research.doi}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
