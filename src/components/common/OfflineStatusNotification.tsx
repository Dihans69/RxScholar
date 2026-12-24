import React, { useState, useEffect } from 'react';
import {
  WifiOff,
  Wifi,
  DownloadCloud,
  HardDrive,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Trash2,
  X,
  Database,
  CloudOff,
  Sparkles,
} from 'lucide-react';
import { OfflineCacheService, OFFLINE_CACHE_UPDATED_EVENT } from '../../services/offlineCacheService';
import { NoteItem, MCQItem, DrugMonograph, ChemicalCompound, PharmaNewsItem, OfflineCacheStats } from '../../types';

interface OfflineStatusNotificationProps {
  notes?: NoteItem[];
  mcqs?: MCQItem[];
  drugs?: DrugMonograph[];
  compounds?: ChemicalCompound[];
  news?: PharmaNewsItem[];
}

export const OfflineStatusNotification: React.FC<OfflineStatusNotificationProps> = ({
  notes = [],
  mcqs = [],
  drugs = [],
  compounds = [],
  news = [],
}) => {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [simulatedOffline, setSimulatedOffline] = useState<boolean>(false);
  const [showBanner, setShowBanner] = useState<boolean>(false);
  const [showSyncSuccess, setShowSyncSuccess] = useState<boolean>(false);
  const [showCacheModal, setShowCacheModal] = useState<boolean>(false);
  const [cacheStats, setCacheStats] = useState<OfflineCacheStats>(OfflineCacheService.getCacheStats());
  const [isCaching, setIsCaching] = useState<boolean>(false);
  const [cacheSuccessMsg, setCacheSuccessMsg] = useState<string | null>(null);

  const effectiveOffline = !isOnline || simulatedOffline;

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (!simulatedOffline) {
        setShowBanner(false);
        setShowSyncSuccess(true);
        const timer = setTimeout(() => setShowSyncSuccess(false), 5000);
        return () => clearTimeout(timer);
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowBanner(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial check
    if (!navigator.onLine) {
      setShowBanner(true);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [simulatedOffline]);

  useEffect(() => {
    if (simulatedOffline) {
      setShowBanner(true);
      setShowSyncSuccess(false);
    } else if (isOnline) {
      setShowBanner(false);
    }
  }, [simulatedOffline, isOnline]);

  useEffect(() => {
    const syncStats = () => setCacheStats(OfflineCacheService.getCacheStats());
    window.addEventListener(OFFLINE_CACHE_UPDATED_EVENT, syncStats);
    return () => window.removeEventListener(OFFLINE_CACHE_UPDATED_EVENT, syncStats);
  }, []);

  const handleCacheAll = () => {
    setIsCaching(true);
    setCacheSuccessMsg(null);
    setTimeout(() => {
      const stats = OfflineCacheService.cacheAllContent(notes, mcqs, drugs, compounds, news);
      setCacheStats(stats);
      setIsCaching(false);
      setCacheSuccessMsg('All syllabus notes, MCQs, monographs & compounds successfully cached for offline use!');
      setTimeout(() => setCacheSuccessMsg(null), 4000);
    }, 600);
  };

  const handleClearCache = () => {
    OfflineCacheService.clearCache();
    setCacheStats(OfflineCacheService.getCacheStats());
    setCacheSuccessMsg('Offline cache cleared.');
    setTimeout(() => setCacheSuccessMsg(null), 3000);
  };

  return (
    <>
      {/* 1. Offline Alert Banner (Shown when disconnected or simulated) */}
      {effectiveOffline && showBanner && (
        <div
          id="offline-status-banner"
          className="bg-amber-600 text-white px-4 py-2.5 shadow-md flex flex-wrap items-center justify-between gap-3 sticky top-0 z-50 animate-fadeIn"
        >
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium">
            <div className="p-1 rounded-md bg-white/20">
              <WifiOff className="w-4 h-4 text-white" />
            </div>
            <span>
              <strong>Offline Mode Active:</strong> You have limited access to remote cloud databases. Local cache is operational.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowCacheModal(true)}
              className="px-3 py-1 bg-white text-amber-900 rounded-lg text-xs font-bold shadow-xs hover:bg-amber-50 transition cursor-pointer flex items-center gap-1.5"
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span>Offline Cache ({cacheStats.notesCount + cacheStats.mcqsCount + cacheStats.drugsCount} items)</span>
            </button>

            <button
              onClick={() => setShowBanner(false)}
              className="p-1 rounded-md hover:bg-white/20 text-white transition cursor-pointer"
              title="Dismiss banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 2. Online Restoration Toast */}
      {showSyncSuccess && (
        <div className="bg-emerald-600 text-white px-4 py-2 shadow-md flex items-center justify-between gap-3 sticky top-0 z-50 animate-fadeIn">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Wifi className="w-4 h-4 text-emerald-200" />
            <span>Connection Restored — Synced with RxScholar Cloud & Firestore Database</span>
          </div>
          <button
            onClick={() => setShowSyncSuccess(false)}
            className="p-1 hover:bg-white/20 rounded text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3. Floating Network & Cache Quick Widget (Bottom Right) */}
      <div className="fixed bottom-4 right-4 z-40">
        <button
          id="offline-cache-trigger-btn"
          onClick={() => setShowCacheModal(true)}
          className={`flex items-center gap-2 px-3 py-2 rounded-full shadow-lg border text-xs font-bold transition-all duration-300 transform-gpu hover:scale-105 ${
            effectiveOffline
              ? 'bg-amber-500 text-white border-amber-600 shadow-amber-500/20'
              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
          }`}
          title="Network Status & Offline Cache Storage"
        >
          {effectiveOffline ? (
            <>
              <WifiOff className="w-4 h-4 text-white" />
              <span className="hidden sm:inline">Offline Mode</span>
            </>
          ) : (
            <>
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <HardDrive className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">Offline Cache</span>
            </>
          )}
        </button>
      </div>

      {/* 4. Cache & Network Modal */}
      {showCacheModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-xl ${effectiveOffline ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                  {effectiveOffline ? <WifiOff className="w-5 h-5" /> : <HardDrive className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    Offline Storage & Network Sync
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Network: {effectiveOffline ? 'Offline (Local Cache Active)' : 'Online (Cloud Connected)'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCacheModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Offline Simulator Switch */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Simulate Offline Environment
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Test application offline readiness and cache loading.
                </div>
              </div>
              <button
                onClick={() => setSimulatedOffline(!simulatedOffline)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  simulatedOffline
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {simulatedOffline ? 'Simulated Offline: ON' : 'Live Online'}
              </button>
            </div>

            {/* Cached Content Statistics */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                <span>Stored Offline Content:</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-mono text-[11px]">
                  ~{cacheStats.totalSizeEstimatedKb} KB in Browser Storage
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center">
                  <div className="text-xs text-slate-500">Syllabus Notes</div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {cacheStats.notesCount}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center">
                  <div className="text-xs text-slate-500">Board MCQs</div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {cacheStats.mcqsCount}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center">
                  <div className="text-xs text-slate-500">Monographs</div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {cacheStats.drugsCount}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center">
                  <div className="text-xs text-slate-500">Compounds</div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {cacheStats.compoundsCount}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center">
                  <div className="text-xs text-slate-500">Pharma News</div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {cacheStats.newsCount}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 text-center flex flex-col justify-center">
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold">Status</div>
                  <div className="text-xs font-bold text-emerald-800 dark:text-emerald-200 mt-0.5">
                    {cacheStats.notesCount > 0 ? 'Ready Offline' : 'Not Cached'}
                  </div>
                </div>
              </div>
            </div>

            {cacheSuccessMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{cacheSuccessMsg}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-2 pt-2">
              <button
                id="cache-all-btn"
                onClick={handleCacheAll}
                disabled={isCaching}
                className="w-full sm:flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
              >
                {isCaching ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Caching Content...</span>
                  </>
                ) : (
                  <>
                    <DownloadCloud className="w-4 h-4" />
                    <span>Cache All Content for Offline</span>
                  </>
                )}
              </button>

              <button
                onClick={handleClearCache}
                className="w-full sm:w-auto py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                title="Wipe cached data"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Cache</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
