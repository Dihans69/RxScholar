import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Database,
  CalendarClock,
  Activity,
  BookOpenCheck,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { pubmedPhase2Client } from '../../../services/pubmedPhase2Client';
import { PubMedSearchPanel } from './PubMedSearchPanel';
import { ImportedResearchLibrary } from './ImportedResearchLibrary';
import { ResearchTopicManager } from './ResearchTopicManager';
import { ResearchJobMonitor } from './ResearchJobMonitor';
import type { PubMedImportResult, ResearchTopicDoc } from '../../../types/firebasePhase1';

type SubTab = 'search' | 'library' | 'topics' | 'jobs';

export const PubMedResearchManager: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('search');
  const [topics, setTopics] = useState<ResearchTopicDoc[]>([]);
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [banner, setBanner] = useState<{ msg: string; isError: boolean } | null>(null);

  const showBanner = useCallback((msg: string, isError = false) => {
    setBanner({ msg, isError });
  }, []);

  const loadTopics = useCallback(async () => {
    try {
      const items = await pubmedPhase2Client.listTopics();
      setTopics(items);
    } catch {
      // Non-blocking on initial mount
    }
  }, []);

  useEffect(() => {
    loadTopics();
  }, [loadTopics]);

  const handleImportSummary = useCallback(
    (summary?: PubMedImportResult) => {
      setRefreshSignal((n) => n + 1);
      if (summary) {
        showBanner(
          `Job ${summary.jobId}: Discovered ${summary.discovered}, Imported ${summary.imported}, Skipped duplicates ${summary.skippedDuplicates}, Failed ${summary.failed}.`,
          summary.failed > 0 && summary.imported === 0
        );
      }
    },
    [showBanner]
  );

  const tabs: Array<{ id: SubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'search', label: 'Search Papers', icon: Search },
    { id: 'library', label: 'Imported Papers', icon: Database },
    { id: 'topics', label: 'Topic Manager', icon: CalendarClock },
    { id: 'jobs', label: 'Job Monitor', icon: Activity },
  ];

  return (
    <div className="space-y-4">
      {/* Module Header */}
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-sky-400">
            <BookOpenCheck className="w-4 h-4" />
            <span>Research Management · PubMed / NCBI E-Utilities</span>
          </div>
          <h2 className="text-lg font-bold text-white">PubMed Research Discovery &amp; Database Curation</h2>
          <p className="text-xs text-slate-400">
            Query official NCBI PubMed E-Utilities (ESearch, EFetch, ESummary, ELink), deduplicate records, and curate peer-reviewed papers for RxScholar learners.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition ${
                  active
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Status Banner */}
      {banner && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            banner.isError
              ? 'bg-rose-950/40 border-rose-500/40 text-rose-200'
              : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.isError ? (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{banner.msg}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-slate-400 hover:text-white text-xs shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Sub-Views */}
      {subTab === 'search' && (
        <PubMedSearchPanel
          topics={topics}
          onImportCompleted={handleImportSummary}
          onStatusBanner={showBanner}
        />
      )}

      {subTab === 'library' && (
        <ImportedResearchLibrary
          topics={topics}
          refreshSignal={refreshSignal}
          onStatusBanner={showBanner}
        />
      )}

      {subTab === 'topics' && (
        <ResearchTopicManager
          topics={topics}
          onRefreshTopics={loadTopics}
          onDiscoveryCompleted={handleImportSummary}
          onStatusBanner={showBanner}
        />
      )}

      {subTab === 'jobs' && (
        <ResearchJobMonitor
          refreshSignal={refreshSignal}
          onJobActionCompleted={handleImportSummary}
          onStatusBanner={showBanner}
        />
      )}
    </div>
  );
};
