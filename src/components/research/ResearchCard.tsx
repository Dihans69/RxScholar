import React from 'react';
import {
  Bookmark,
  Share2,
  Quote,
  ExternalLink,
  Sparkles,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowRight,
  Eye,
  Award,
} from 'lucide-react';
import { ResearchItem } from '../../types';
import { useAuth } from '../../context/AuthContext';

interface ResearchCardProps {
  item: ResearchItem;
  onSelect: (item: ResearchItem) => void;
  onCiteClick: (item: ResearchItem) => void;
  onShareClick: (item: ResearchItem) => void;
}

export const ResearchCard: React.FC<ResearchCardProps> = ({
  item,
  onSelect,
  onCiteClick,
  onShareClick,
}) => {
  const { toggleBookmark, isBookmarked } = useAuth();
  const bookmarked = isBookmarked(item.id);

  const year = item.publicationYear || (item.publicationDate ? new Date(item.publicationDate).getFullYear() : 2026);
  const doiUrl = item.doi
    ? `https://doi.org/${item.doi}`
    : item.pmid
    ? `https://pubmed.ncbi.nlm.nih.gov/${item.pmid}/`
    : item.sourceUrl;

  return (
    <div
      id={`research-card-${item.id}`}
      onClick={() => onSelect(item)}
      className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-purple-300 dark:hover:border-purple-700/80 transition cursor-pointer flex flex-col justify-between group space-y-4"
    >
      {/* Top Meta Line: Badges & Bookmark */}
      <div className="flex items-start justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Journal Badge */}
          <span className="px-2.5 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 font-bold uppercase text-[10px] tracking-wider border border-purple-100 dark:border-purple-900/50">
            {item.journal}
          </span>

          {/* Category Badge */}
          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-[10px]">
            {item.category || item.subjectId}
          </span>

          {/* Study Type */}
          {item.researchType && (
            <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-medium hidden sm:inline-block">
              {item.researchType}
            </span>
          )}

          {/* Verified Badge */}
          {item.isVerified && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              <span>Verified</span>
            </span>
          )}
        </div>

        {/* Action icons right */}
        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
          <button
            title="Cite Research"
            onClick={() => onCiteClick(item)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <Quote className="w-4 h-4" />
          </button>

          <button
            title="Share Research"
            onClick={() => onShareClick(item)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <Share2 className="w-4 h-4" />
          </button>

          <button
            title={bookmarked ? 'Remove Bookmark' : 'Bookmark'}
            onClick={() =>
              toggleBookmark({
                itemType: 'research',
                itemId: item.id,
                itemTitle: item.title,
                itemSubject: item.journal,
              })
            }
            className={`p-1.5 rounded-lg border transition ${
              bookmarked
                ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                : 'text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Bookmark className="w-4 h-4" fill={bookmarked ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      {/* Main Title & Authors */}
      <div className="space-y-1.5">
        <h3 className="text-base sm:text-lg font-bold font-serif text-slate-900 dark:text-white group-hover:text-purple-700 dark:group-hover:text-purple-400 transition leading-snug">
          {item.title}
        </h3>

        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium">
            {item.authors && item.authors.length > 0 ? item.authors.join(', ') : 'Faculty & Researchers'}
          </span>
          <span className="text-slate-300 dark:text-slate-600">•</span>
          <span>{year}</span>
          {item.impactFactor && (
            <>
              <span className="text-slate-300 dark:text-slate-600">•</span>
              <span className="text-purple-600 dark:text-purple-400 font-semibold">
                IF: {item.impactFactor}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Abstract Snippet */}
      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed font-sans">
        {item.abstract}
      </p>

      {/* Key Finding Snippet or AI Summary Highlight */}
      {item.keyFindings && item.keyFindings.length > 0 ? (
        <div className="p-3 rounded-xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/50 text-xs text-purple-950 dark:text-purple-200 flex items-start gap-2">
          <Sparkles className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
          <span className="line-clamp-2">
            <strong>Key Outcome:</strong> {item.keyFindings[0]}
          </span>
        </div>
      ) : item.whyItMatters ? (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 text-xs text-slate-700 dark:text-slate-300">
          <strong>Why It Matters:</strong> {item.whyItMatters}
        </div>
      ) : null}

      {/* Footer Line: Tags, DOI & Action link */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {item.tags?.slice(0, 3).map((t) => (
            <span
              key={t}
              className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px]"
            >
              #{t}
            </span>
          ))}
          {item.pmid && (
            <span className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400">
              PMID:{item.pmid}
            </span>
          )}
          {item.doi && (
            <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 hidden md:inline">
              doi:{item.doi}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 ml-auto">
          {item.fullTextAvailability === 'available' && item.fullTextUrl && (
            <a
              href={item.fullTextUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300 text-xs font-semibold flex items-center gap-1"
            >
              <span>PMC Full Text</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}

          {doiUrl && (
            <a
              href={doiUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-slate-500 hover:text-purple-600 dark:text-slate-400 dark:hover:text-purple-400 text-xs flex items-center gap-1"
            >
              <span>{item.doi ? 'Original Paper' : 'PubMed'}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}

          <span className="text-purple-700 dark:text-purple-400 font-bold text-xs flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
            <span>Read Digest</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </div>
  );
};
