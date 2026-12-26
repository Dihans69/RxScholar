import React, { useEffect, useMemo, useState } from 'react';
import {
  Database,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Cloud,
  HardDrive,
  Trash2,
  Loader2,
  CheckSquare,
  Square,
} from 'lucide-react';
import { auth } from '../../firebase/config';
import {
  DB_SECTION_REGISTRY,
  DbSectionKey,
  DbSectionMeta,
  DbSectionResult,
  DbSeedProgress,
  DbService,
} from '../../services/dbService';

interface AdminDatabaseResetCenterProps {
  onRefreshData?: () => void;
  onSetStatusMessage?: (msg: string) => void;
  compact?: boolean;
}

const STATUS_BADGE: Record<DbSectionResult['status'], { label: string; cls: string }> = {
  pending: { label: 'Pending', cls: 'bg-slate-800 text-slate-400 border-slate-700' },
  running: { label: 'Running...', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  synced: { label: 'Cloud + Local Synced', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  local_only: { label: 'Local Reset Only', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  partial: { label: 'Partial Sync', cls: 'bg-amber-500/15 text-amber-200 border-amber-500/30' },
  error: { label: 'Cloud Error', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
};

const CATEGORIES: Array<DbSectionMeta['category']> = [
  'Academic',
  'Clinical & Chemistry',
  'Research & Safety',
  'Community & Platform',
];

export const AdminDatabaseResetCenter: React.FC<AdminDatabaseResetCenterProps> = ({
  onRefreshData,
  onSetStatusMessage,
  compact = false,
}) => {
  const [selected, setSelected] = useState<Set<DbSectionKey>>(
    () => new Set(DB_SECTION_REGISTRY.map((s) => s.key))
  );
  const [syncFirestore, setSyncFirestore] = useState<boolean>(true);
  const [clearExistingFirestore, setClearExistingFirestore] = useState<boolean>(false);
  const [progress, setProgress] = useState<DbSeedProgress | null>(null);
  const [running, setRunning] = useState(false);
  const [confirmSection, setConfirmSection] = useState<DbSectionKey | null>(null);
  const [stats, setStats] = useState(() => DbService.getSectionStats());

  const hasFirebaseUser = Boolean(auth.currentUser);

  const statsMap = useMemo(
    () => new Map(stats.map((s) => [s.key, s])),
    [stats]
  );

  useEffect(() => {
    setStats(DbService.getSectionStats());
  }, []);

  const toggleSection = (key: DbSectionKey) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAll = () => setSelected(new Set(DB_SECTION_REGISTRY.map((s) => s.key)));
  const selectNone = () => setSelected(new Set());

  const executeReset = async (keys: DbSectionKey[], label: string) => {
    if (keys.length === 0 || running) return;
    setConfirmSection(null);
    setRunning(true);
    try {
      const finalRes = await DbService.resetAndReseedSections(keys, {
        syncFirestore,
        clearExistingFirestore,
        onProgress: (p) => {
          setProgress({ ...p });
        },
      });
      setStats(DbService.getSectionStats());
      if (onRefreshData) onRefreshData();

      const syncedCount = Object.values(finalRes.results).filter((r) => r.status === 'synced').length;
      const localOnlyCount = Object.values(finalRes.results).filter((r) => r.status === 'local_only').length;
      const errorCount = Object.values(finalRes.results).filter((r) => r.status === 'error' || r.status === 'partial').length;

      if (onSetStatusMessage) {
        if (syncedCount === keys.length) {
          onSetStatusMessage(`${label}: 100% complete — ${syncedCount}/${keys.length} section(s) synced to Firestore & local cache.`);
        } else if (errorCount > 0) {
          onSetStatusMessage(`${label}: 100% complete — local reset succeeded, ${errorCount} section(s) had cloud issues.`);
        } else {
          onSetStatusMessage(`${label}: 100% complete — ${localOnlyCount}/${keys.length} section(s) reset locally.`);
        }
      }
    } finally {
      setRunning(false);
    }
  };

  const formatElapsed = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

  const resultValues = progress ? Object.values(progress.results) : [];
  const totalCloudWritten = resultValues.reduce((acc, r) => acc + r.firestoreWritten, 0);
  const totalLocalReset = resultValues.reduce((acc, r) => acc + r.localResetCount, 0);
  const totalCloudFailed = resultValues.reduce((acc, r) => acc + r.firestoreFailed, 0);

  return (
    <div className="space-y-4">
      {/* Firebase Auth Mode Notice */}
      <div
        className={`p-3 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
          hasFirebaseUser
            ? 'bg-emerald-950/35 border-emerald-500/30 text-emerald-200'
            : 'bg-amber-950/35 border-amber-500/30 text-amber-200'
        }`}
      >
        <div className="flex items-center gap-2">
          {hasFirebaseUser ? (
            <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <HardDrive className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <span>
            {hasFirebaseUser ? (
              <>
                <strong>Cloud Sync Active:</strong> Signed in via Firebase Auth — resets will update both local cache and Firestore (requires Admin claim in rules).
              </>
            ) : (
              <>
                <strong>Local Repository Mode:</strong> Express Admin session detected (no Firebase Auth session). Resets immediately restore the app&apos;s local dataset; sign in via a Firebase Admin account to push resets directly to Firestore.
              </>
            )}
          </span>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={syncFirestore}
                disabled={running}
                onChange={(e) => setSyncFirestore(e.target.checked)}
              />
              <span>Sync to Firestore Cloud</span>
            </label>
            <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={clearExistingFirestore}
                disabled={running || !syncFirestore}
                onChange={(e) => setClearExistingFirestore(e.target.checked)}
              />
              <span className="inline-flex items-center gap-1">
                <Trash2 className="w-3 h-3 text-rose-400" />
                Purge stale cloud docs first
              </span>
            </label>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <button
              type="button"
              disabled={running}
              onClick={selectAll}
              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer disabled:opacity-50"
            >
              Select All
            </button>
            <button
              type="button"
              disabled={running}
              onClick={selectNone}
              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer disabled:opacity-50"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
          <button
            type="button"
            disabled={running || selected.size === 0}
            onClick={() => executeReset(Array.from(selected), `Reset ${selected.size} Selected Section(s)`)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition cursor-pointer disabled:opacity-50"
          >
            {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            <span>
              {running
                ? `Reseeding... ${progress?.overallPercent ?? 0}%`
                : `Reset Selected (${selected.size})`}
            </span>
          </button>

          <button
            type="button"
            disabled={running}
            onClick={() => executeReset(DB_SECTION_REGISTRY.map((s) => s.key), 'Full Database Reseed')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold transition cursor-pointer disabled:opacity-50"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Reseed All 14 Sections</span>
          </button>
        </div>
      </div>

      {/* Live Overall Progress Bar & Summary */}
      {progress && (
        <div className="bg-slate-950 border border-emerald-500/35 rounded-xl p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-white">
              {progress.running ? (
                <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              )}
              <span>{progress.running ? `Active: ${progress.currentSectionLabel}` : 'Task Completed'}</span>
            </div>
            <div className="flex items-center gap-3 font-mono tabular-nums">
              <span className="text-slate-400">{formatElapsed(progress.elapsedMs)}</span>
              <span className="text-base font-extrabold text-emerald-400">
                {progress.overallPercent}%
              </span>
            </div>
          </div>

          <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-150"
              style={{ width: `${progress.overallPercent}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
            <span className="truncate">{progress.currentTask}</span>
            <span className="font-mono text-slate-400 tabular-nums">
              Steps: {progress.completedUnits}/{progress.totalUnits} · Local: {totalLocalReset} · Cloud: {totalCloudWritten}
              {totalCloudFailed > 0 ? ` (${totalCloudFailed} skipped/failed)` : ''}
            </span>
          </div>

          {progress.running && progress.currentSectionKey && (
            <div className="pt-1 space-y-1">
              <div className="flex justify-between text-[10px] text-sky-300 font-mono">
                <span>Section Progress: {progress.currentSectionLabel}</span>
                <span>{progress.currentSectionPercent}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-150"
                  style={{ width: `${progress.currentSectionPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Per-Section Independent Reset Cards */}
      <div className={`space-y-4 ${compact ? 'max-h-[42vh] overflow-y-auto pr-1' : ''}`}>
        {CATEGORIES.map((category) => {
          const items = DB_SECTION_REGISTRY.filter((s) => s.category === category);
          return (
            <div key={category} className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                {category}
              </div>
              <div className={`grid grid-cols-1 ${compact ? '' : 'md:grid-cols-2'} gap-2.5`}>
                {items.map((meta) => {
                  const st = statsMap.get(meta.key);
                  const secRes = progress?.results[meta.key];
                  const isChecked = selected.has(meta.key);
                  const isThisRunning = running && progress?.currentSectionKey === meta.key;
                  const badge = secRes ? STATUS_BADGE[secRes.status] : null;
                  const isConfirming = confirmSection === meta.key;

                  return (
                    <div
                      key={meta.key}
                      className={`p-3 rounded-xl border transition space-y-2 text-xs ${
                        isThisRunning
                          ? 'bg-sky-950/25 border-sky-500/50'
                          : isChecked
                          ? 'bg-slate-950 border-slate-700'
                          : 'bg-slate-950/60 border-slate-800/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          disabled={running}
                          onClick={() => toggleSection(meta.key)}
                          className="flex items-start gap-2 text-left flex-1 min-w-0 cursor-pointer disabled:cursor-not-allowed"
                        >
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="font-bold text-slate-100 flex flex-wrap items-center gap-1.5">
                              <span>{meta.label}</span>
                              {badge && (
                                <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${badge.cls}`}>
                                  {badge.label}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                              {meta.description}
                            </p>
                            <div className="text-[10px] font-mono text-slate-500 mt-1">
                              Local: {st?.localCount ?? 0} · Default: {meta.defaultItemCount} · Cols: {meta.collections.join(', ')}
                            </div>
                          </div>
                        </button>

                        <div className="shrink-0 flex items-center gap-1">
                          {isConfirming ? (
                            <>
                              <button
                                type="button"
                                disabled={running}
                                onClick={() => executeReset([meta.key], `Reset ${meta.label}`)}
                                className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmSection(null)}
                                className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 text-[10px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={running}
                              onClick={() => setConfirmSection(meta.key)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-emerald-600/30 border border-slate-700 hover:border-emerald-500/40 text-slate-200 hover:text-emerald-200 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
                            >
                              {isThisRunning ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <RefreshCw className="w-3 h-3" />
                              )}
                              <span>Reset</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {secRes && (
                        <div className="space-y-1 pt-1 border-t border-slate-800/80">
                          <div className="flex items-center justify-between gap-2 text-[10px]">
                            <span className="flex items-center gap-1 text-slate-300 truncate">
                              {secRes.status === 'synced' && <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />}
                              {(secRes.status === 'local_only' || secRes.status === 'partial') && (
                                <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                              )}
                              {secRes.status === 'error' && <XCircle className="w-3 h-3 text-rose-400 shrink-0" />}
                              <span className="truncate">{secRes.message}</span>
                            </span>
                            <span className="font-mono font-bold text-slate-200 tabular-nums shrink-0">
                              {secRes.percent}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full transition-all duration-150 ${
                                secRes.status === 'error'
                                  ? 'bg-rose-500'
                                  : secRes.status === 'local_only' || secRes.status === 'partial'
                                  ? 'bg-amber-400'
                                  : secRes.status === 'running'
                                  ? 'bg-sky-400'
                                  : 'bg-emerald-500'
                              }`}
                              style={{ width: `${secRes.percent}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
