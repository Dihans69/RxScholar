import React from 'react';
import {
  Globe,
  Sparkles,
  ExternalLink,
  Search,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  FileText,
  Clock,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { SearchGroundingResult } from '../../services/searchGroundingClient';

interface GoogleSearchGroundingPanelProps {
  query: string;
  result: SearchGroundingResult | null;
  isLoading: boolean;
  error: string | null;
  onTriggerGrounding: () => void;
}

export const GoogleSearchGroundingPanel: React.FC<GoogleSearchGroundingPanelProps> = ({
  query,
  result,
  isLoading,
  error,
  onTriggerGrounding,
}) => {
  if (!query.trim()) return null;

  return (
    <div className="bg-gradient-to-br from-indigo-950/40 via-purple-950/30 to-slate-900/60 rounded-2xl border border-indigo-500/30 dark:border-indigo-500/20 shadow-md p-5 sm:p-6 space-y-4 relative overflow-hidden backdrop-blur-xs">
      {/* Background ambient lighting */}
      <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-10 w-60 h-60 bg-purple-500/10 rounded-full blur-2xl pointer-events-none" />

      {/* Header bar */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-indigo-500/20">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-600/30 border border-indigo-400/40 flex items-center justify-center text-indigo-300 shadow-2xs">
            <Globe className="w-4 h-4 text-indigo-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <span>Google Search Grounding Engine</span>
                <span className="text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  Live Web Grounded
                </span>
              </h3>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Retrieves real-time 2025/2026 medical news, FDA/EMA regulatory approvals, and clinical trial readouts from Google Search
            </p>
          </div>
        </div>

        {/* Action Button */}
        <button
          onClick={onTriggerGrounding}
          disabled={isLoading}
          className="flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs font-bold transition shadow-xs disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>{isLoading ? 'Querying Google Search...' : result ? 'Refresh Live Web' : 'Retrieve Grounded Web Updates'}</span>
        </button>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="py-6 flex flex-col items-center justify-center space-y-2 text-center animate-pulse">
          <div className="w-8 h-8 rounded-full border-2 border-indigo-500/30 border-t-indigo-500 animate-spin" />
          <p className="text-xs text-indigo-300 font-medium">
            Grounding "{query}" with real-time Google Search medical sources...
          </p>
          <span className="text-[11px] text-slate-500">Querying peer-reviewed literature, clinical trials, and regulatory registries</span>
        </div>
      )}

      {/* Error state */}
      {error && !isLoading && (
        <div className="flex items-center gap-2 p-3 bg-red-950/40 border border-red-500/30 rounded-xl text-xs text-red-300">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Initial prompt to retrieve if not yet triggered */}
      {!result && !isLoading && !error && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl bg-white/5 dark:bg-slate-900/40 border border-white/10 dark:border-slate-800">
          <div className="space-y-1 text-center sm:text-left">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Want real-time Google Search medical intelligence for "{query}"?
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Cross-reference our internal database with Google Search Grounding to uncover real-time breaking news, recent FDA black box warnings, and 2025/2026 journal publications.
            </p>
          </div>
          <button
            onClick={onTriggerGrounding}
            className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition shadow-xs shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Search Live Medical Web</span>
          </button>
        </div>
      )}

      {/* Rendered Grounding Result */}
      {result && !isLoading && (
        <div className="space-y-4 animate-fade-in relative z-10">
          {/* Metadata & Search Queries */}
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
            <span className="flex items-center gap-1 text-emerald-400 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Grounded via Google Search</span>
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              <span>{new Date(result.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </span>
            {result.webSearchQueries && result.webSearchQueries.length > 0 && (
              <>
                <span>•</span>
                <span className="text-indigo-300">
                  Search terms: <em>"{result.webSearchQueries.slice(0, 2).join('", "')}"</em>
                </span>
              </>
            )}
          </div>

          {/* Key Breakthrough Findings */}
          {result.keyFindings && result.keyFindings.length > 0 && (
            <div className="p-3.5 rounded-xl bg-indigo-900/30 border border-indigo-700/40 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-300 uppercase tracking-wide">
                <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
                <span>Pivotal Medical & Clinical Discoveries</span>
              </div>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-slate-200">
                {result.keyFindings.map((finding, idx) => (
                  <li key={idx} className="flex items-start gap-2 bg-black/20 p-2 rounded-lg border border-white/5">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0 mt-1.5" />
                    <span className="leading-relaxed">{finding}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Clinical Synthesis Summary */}
          <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 text-xs text-slate-300 leading-relaxed whitespace-pre-line space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-1">
              <FileText className="w-3.5 h-3.5 text-purple-400" />
              <span>Executive Clinical Synthesis</span>
            </div>
            <div>{result.summary}</div>
          </div>

          {/* Live Verified Web Sources */}
          {result.sources && result.sources.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-bold text-slate-300 uppercase tracking-wider text-[10px]">
                  Verified Google Search Sources & Clinical References ({result.sources.length})
                </span>
                <span className="text-[10px] text-slate-400">Links open verified publisher / government portals</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {result.sources.map((src, idx) => (
                  <a
                    key={idx}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-col justify-between p-3 rounded-xl bg-white/5 hover:bg-white/10 dark:bg-slate-900/80 dark:hover:bg-slate-800 border border-white/10 hover:border-indigo-500/50 transition group shadow-2xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-mono font-semibold text-indigo-400 truncate max-w-[160px]">
                          {src.domain || 'Medical Portal'}
                        </span>
                        <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-indigo-300 shrink-0 transition" />
                      </div>
                      <p className="text-xs font-semibold text-slate-200 line-clamp-2 group-hover:text-white transition">
                        {src.title}
                      </p>
                    </div>
                    <span className="text-[10px] text-slate-400 pt-2 flex items-center gap-1 group-hover:text-slate-300">
                      <span>View Live Reference</span>
                      <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
