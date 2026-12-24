import React, { useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Scale,
  FlaskConical,
  Bell,
  GitCompare,
  Loader2,
  CheckCheck,
  Info,
} from 'lucide-react';
import type {
  PharmaClinicalTrialRecord,
  PharmaNewsArticle,
  PharmaNewsCategory,
  PharmaNewsComparisonResult,
  PharmaNewsNotification,
  PharmaNewsRegion,
  PharmaNewsSubscription,
  PharmaRegulatoryUpdateRecord,
  PharmaSafetyAlertRecord,
} from '../../types/pharmaNews';
import { PHARMA_NEWS_CATEGORIES } from '../../data/pharmaNewsSourcesData';
import { PharmaNewsService } from '../../services/pharmaNewsService';

// ---------------------------------------------------------------------------
// 1. DRUG SAFETY ALERTS & RECALLS CENTER
// ---------------------------------------------------------------------------
export const SafetyAlertsPanel: React.FC<{ alerts: PharmaSafetyAlertRecord[] }> = ({ alerts }) => {
  const [kindFilter, setKindFilter] = useState<'all' | 'recall' | 'safety'>('all');
  const filtered = alerts.filter((a) => {
    if (kindFilter === 'recall') {
      return a.alertKind === 'Product Recall' || a.alertKind === 'Batch Recall' || a.alertKind === 'Market Withdrawal';
    }
    if (kindFilter === 'safety') {
      return a.alertKind === 'Safety Communication' || a.alertKind === 'Label Change' || a.alertKind === 'Shortage';
    }
    return true;
  });

  const valOrMissing = (val: string | null | undefined) =>
    val && val.trim() ? val : 'Not specified by source';

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-rose-950 dark:text-rose-100">
              Drug Safety Alerts & Recalls Center
            </h2>
            <p className="text-xs text-rose-800 dark:text-rose-300">
              Distinguishes confirmed recalls from precautionary safety communications. Missing batch or manufacturer details are always marked as not specified by source.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs shrink-0">
          {[
            { id: 'all' as const, label: `All (${alerts.length})` },
            { id: 'recall' as const, label: 'Recalls Only' },
            { id: 'safety' as const, label: 'Safety Notices' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setKindFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                kindFilter === f.id
                  ? 'bg-rose-900 text-white dark:bg-rose-500 dark:text-slate-950'
                  : 'bg-white dark:bg-slate-900 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 text-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-500">
          No safety alerts or recall records loaded yet. Run Live Sync to fetch official openFDA enforcement and FDA MedWatch alerts.
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          {filtered.map((a) => (
            <div key={a.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs">
                    <span
                      className={`font-bold uppercase tracking-wider ${
                        a.severity === 'critical'
                          ? 'text-rose-700 dark:text-rose-400'
                          : a.severity === 'high'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {a.alertKind}
                    </span>
                    {a.recallClass && (
                      <>
                        <span className="text-slate-300 dark:text-slate-600">·</span>
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                          {a.recallClass}
                        </span>
                      </>
                    )}
                    <span className="text-slate-300 dark:text-slate-600">·</span>
                    <span className="text-slate-500 dark:text-slate-400">{a.regulatorySource}</span>
                    <span className="text-slate-300 dark:text-slate-600">·</span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {a.publishedAt ? new Date(a.publishedAt).toLocaleDateString() : 'Date not specified'}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold font-serif text-slate-900 dark:text-white leading-snug">
                    {a.drugOrProductName}
                  </h3>
                </div>

                <a
                  href={a.officialNotificationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline shrink-0"
                >
                  <span>Official Notice</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{a.reasonForAlert}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Brand / Generic</span>
                  <span className="text-slate-800 dark:text-slate-200">
                    {valOrMissing(a.brandName)} / {valOrMissing(a.genericName)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Manufacturer</span>
                  <span className="text-slate-800 dark:text-slate-200">{valOrMissing(a.manufacturer)}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Batch / Lot Numbers</span>
                  <span className="font-mono text-[11px] text-slate-800 dark:text-slate-200">
                    {a.batchOrLotNumbers.length > 0 ? a.batchOrLotNumbers.join(', ') : 'Not specified by source'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Affected Market</span>
                  <span className="text-slate-800 dark:text-slate-200">{valOrMissing(a.affectedMarket)}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Nature of Alert</span>
                  <span className="text-slate-800 dark:text-slate-200">{valOrMissing(a.natureOfAlert)}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Recommended Action</span>
                  <span className="text-slate-800 dark:text-slate-200">{valOrMissing(a.recommendedAction)}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Status</span>
                  <span className="text-slate-800 dark:text-slate-200">{valOrMissing(a.status)}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold tracking-wider text-slate-400">Verification</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">{a.verificationStatus}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. REGULATORY AFFAIRS INTELLIGENCE
// ---------------------------------------------------------------------------
export const RegulatoryUpdatesPanel: React.FC<{ updates: PharmaRegulatoryUpdateRecord[] }> = ({
  updates,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <Scale className="w-5 h-5 text-sky-700 dark:text-sky-400 shrink-0 mt-0.5" />
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Regulatory Affairs & Approvals Intelligence
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Official agency actions, approvals, and guidance. Draft guidance is explicitly flagged and never presented as final binding regulation.
          </p>
        </div>
      </div>

      {updates.length === 0 ? (
        <div className="p-8 text-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-500">
          No regulatory updates synced yet. Run Live Sync to pull openFDA approvals, EMA, MHRA, and WHO updates.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4 font-semibold">Authority & Document</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Jurisdiction</th>
                <th className="py-3 px-4 font-semibold">Dates</th>
                <th className="py-3 px-4 font-semibold text-right">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {updates.map((u) => (
                <tr key={u.id} className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 px-4 space-y-1 max-w-md">
                    <div className="text-[11px] font-semibold text-sky-700 dark:text-sky-400">
                      {u.regulatoryAuthority} · {u.documentType}
                    </div>
                    <p className="font-semibold text-slate-900 dark:text-white leading-snug">{u.documentTitle}</p>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{u.shortExplanation}</p>
                    {u.supersededReference && (
                      <p className="text-[11px] text-slate-500">Supersedes: {u.supersededReference}</p>
                    )}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap font-semibold">
                    {u.isDraft ? (
                      <span className="text-amber-700 dark:text-amber-400">Draft / Non-Final</span>
                    ) : (
                      <span className="text-emerald-700 dark:text-emerald-400">Final / Issued</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap text-slate-700 dark:text-slate-300">
                    {u.jurisdiction}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-500 space-y-0.5">
                    <div>Pub: {u.publishedAt ? new Date(u.publishedAt).toLocaleDateString() : 'Not specified'}</div>
                    <div>Eff: {u.effectiveDate ? new Date(u.effectiveDate).toLocaleDateString() : 'Not specified'}</div>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <a
                      href={u.originalDocumentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400 font-semibold hover:underline"
                    >
                      <span>View</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. CLINICAL TRIALS & RESEARCH INTELLIGENCE
// ---------------------------------------------------------------------------
export const ClinicalTrialsPanel: React.FC<{ trials: PharmaClinicalTrialRecord[] }> = ({ trials }) => {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <FlaskConical className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Clinical Trials Registry Intelligence (ClinicalTrials.gov v2)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Registry entries reflect trial design and recruitment status only. Recruitment or registration never implies clinical efficacy or success.
          </p>
        </div>
      </div>

      {trials.length === 0 ? (
        <div className="p-8 text-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-500">
          No clinical trial records synced yet. Run Live Sync to query ClinicalTrials.gov v2.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {trials.map((t) => (
            <div
              key={t.id}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-x-2 text-xs">
                  <span className="font-mono font-bold text-sky-700 dark:text-sky-400">{t.trialIdentifier}</span>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{t.phase}</span>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span className="text-slate-500 dark:text-slate-400">{t.recruitmentStatus}</span>
                </div>
                <h3 className="text-sm font-bold font-serif text-slate-900 dark:text-white leading-snug">
                  {t.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                  {t.summary}
                </p>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                  <div>
                    <strong className="text-slate-700 dark:text-slate-300">Condition:</strong> {t.condition}
                  </div>
                  <div>
                    <strong className="text-slate-700 dark:text-slate-300">Intervention:</strong> {t.intervention}
                  </div>
                  <div>
                    <strong className="text-slate-700 dark:text-slate-300">Sponsor:</strong>{' '}
                    {t.sponsor || 'Not specified by source'}
                  </div>
                  <div>
                    <strong className="text-slate-700 dark:text-slate-300">Evidence Stage:</strong>{' '}
                    {t.evidenceStage}
                    {!t.hasResults && ' (No results posted)'}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="font-mono text-[11px] text-slate-400">
                  Updated: {t.lastUpdatedAt ? new Date(t.lastUpdatedAt).toLocaleDateString() : 'Not specified'}
                </span>
                <a
                  href={t.officialRegistryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-400 hover:underline"
                >
                  <span>ClinicalTrials.gov</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. NOTIFICATIONS, SUBSCRIPTIONS & QUIET HOURS
// ---------------------------------------------------------------------------
export const NotificationsSubscriptionsPanel: React.FC<{
  notifications: PharmaNewsNotification[];
  subscription: PharmaNewsSubscription;
  isAuthenticated: boolean;
  currentUid: string;
  onSubscriptionUpdated: (sub: PharmaNewsSubscription) => void;
  onRefresh: () => void;
}> = ({
  notifications,
  subscription,
  isAuthenticated,
  currentUid,
  onSubscriptionUpdated,
  onRefresh,
}) => {
  const [saving, setSaving] = useState(false);
  const [browserPerm, setBrowserPerm] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [msg, setMsg] = useState<string | null>(null);

  const toggleCategory = async (cat: PharmaNewsCategory) => {
    if (!isAuthenticated) return;
    setSaving(true);
    setMsg(null);
    const exists = subscription.categories.includes(cat);
    const categories = exists
      ? subscription.categories.filter((c) => c !== cat)
      : [...subscription.categories, cat];
    try {
      const res = await PharmaNewsService.updateSubscription({ categories });
      onSubscriptionUpdated(res.subscription);
    } catch (e: any) {
      setMsg(e?.message || 'Could not update subscription.');
    } finally {
      setSaving(false);
    }
  };

  const toggleRegion = async (reg: PharmaNewsRegion) => {
    if (!isAuthenticated) return;
    setSaving(true);
    const exists = subscription.regions.includes(reg);
    const regions = exists
      ? subscription.regions.filter((r) => r !== reg)
      : [...subscription.regions, reg];
    try {
      const res = await PharmaNewsService.updateSubscription({ regions });
      onSubscriptionUpdated(res.subscription);
    } finally {
      setSaving(false);
    }
  };

  const updateField = async (patch: Partial<PharmaNewsSubscription>) => {
    if (!isAuthenticated) return;
    setSaving(true);
    try {
      const res = await PharmaNewsService.updateSubscription(patch);
      onSubscriptionUpdated(res.subscription);
      setMsg('Preferences saved.');
    } catch (e: any) {
      setMsg(e?.message || 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleBrowserOptIn = async () => {
    const result = await PharmaNewsService.requestBrowserNotificationPermission();
    setBrowserPerm(result);
    if (isAuthenticated && result === 'granted') {
      await updateField({ browserNotificationsEnabled: true });
    }
  };

  const handleMarkRead = async (id: string | 'ALL') => {
    if (!isAuthenticated) return;
    await PharmaNewsService.markNotificationRead(id);
    onRefresh();
  };

  const regions: PharmaNewsRegion[] = ['India', 'United States', 'Europe', 'United Kingdom', 'Global'];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      {/* Notifications Inbox */}
      <div className="lg:col-span-3 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-sky-700 dark:text-sky-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              In-App Alerts Inbox ({notifications.length})
            </h2>
          </div>
          {isAuthenticated && notifications.length > 0 && (
            <button
              onClick={() => handleMarkRead('ALL')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark all read</span>
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-500">
            No alerts yet. Critical drug safety recalls and major updates generate in-app notifications automatically during live sync.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {notifications.map((n) => {
              const isRead = isAuthenticated && n.readBy.includes(currentUid);
              return (
                <div
                  key={n.id}
                  className={`p-4 flex items-start justify-between gap-3 ${
                    isRead ? 'opacity-65' : ''
                  }`}
                >
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px]">
                      <span
                        className={`font-bold uppercase ${
                          n.severity === 'critical'
                            ? 'text-rose-700 dark:text-rose-400'
                            : n.severity === 'high'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-sky-700 dark:text-sky-400'
                        }`}
                      >
                        {n.severity}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500">{n.category}</span>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono text-slate-400">
                        {new Date(n.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="font-semibold text-slate-900 dark:text-white">{n.title}</p>
                    <p className="text-slate-600 dark:text-slate-300">{n.message}</p>
                  </div>
                  {isAuthenticated && !isRead && (
                    <button
                      onClick={() => handleMarkRead(n.id)}
                      className="text-[11px] font-semibold text-sky-700 dark:text-sky-400 shrink-0 hover:underline"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-[11px] text-slate-500 dark:text-slate-400">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Delivery status: <strong>In-app alerts are active.</strong> Browser notifications require your permission. External email and mobile push providers are not configured in this environment.
          </span>
        </div>
      </div>

      {/* Subscriptions & Quiet Hours */}
      <div className="lg:col-span-2 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5 h-fit">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Alert Preferences</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isAuthenticated
              ? 'Choose categories, regions, digest cadence, and quiet hours.'
              : 'Sign in to persist your alert subscriptions.'}
          </p>
        </div>

        {msg && <p className="text-xs text-emerald-700 dark:text-emerald-400">{msg}</p>}

        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Subscribed Categories</p>
          <div className="flex flex-wrap gap-1.5">
            {PHARMA_NEWS_CATEGORIES.slice(0, 11).map((cat) => {
              const active = subscription.categories.includes(cat);
              return (
                <button
                  key={cat}
                  disabled={!isAuthenticated || saving}
                  onClick={() => toggleCategory(cat)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition disabled:opacity-50 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-sky-500 dark:text-slate-950 dark:border-sky-500'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Regions</p>
          <div className="flex flex-wrap gap-1.5">
            {regions.map((r) => {
              const active = subscription.regions.includes(r);
              return (
                <button
                  key={r}
                  disabled={!isAuthenticated || saving}
                  onClick={() => toggleRegion(r)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition disabled:opacity-50 ${
                    active
                      ? 'bg-sky-700 text-white border-sky-700 dark:bg-sky-400 dark:text-slate-950'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {r}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <label className="flex items-center justify-between gap-2">
            <span className="text-slate-700 dark:text-slate-300">Instant Critical Safety Alerts (In-App)</span>
            <input
              type="checkbox"
              disabled={!isAuthenticated || saving}
              checked={subscription.instantCriticalAlerts}
              onChange={(e) => updateField({ instantCriticalAlerts: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between gap-2">
            <span className="text-slate-700 dark:text-slate-300">Daily Digest Summary</span>
            <input
              type="checkbox"
              disabled={!isAuthenticated || saving}
              checked={subscription.dailyDigest}
              onChange={(e) => updateField({ dailyDigest: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between gap-2">
            <span className="text-slate-700 dark:text-slate-300">Weekly Digest Summary</span>
            <input
              type="checkbox"
              disabled={!isAuthenticated || saving}
              checked={subscription.weeklyDigest}
              onChange={(e) => updateField({ weeklyDigest: e.target.checked })}
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-500">Quiet Hours Start</span>
            <input
              type="time"
              disabled={!isAuthenticated || saving}
              value={subscription.quietHoursStart}
              onChange={(e) => updateField({ quietHoursStart: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-500">Quiet Hours End</span>
            <input
              type="time"
              disabled={!isAuthenticated || saving}
              value={subscription.quietHoursEnd}
              onChange={(e) => updateField({ quietHoursEnd: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
            />
          </label>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-500">
            Browser Alerts: <strong className="font-mono text-slate-700 dark:text-slate-200">{browserPerm}</strong>
          </span>
          {browserPerm !== 'granted' && browserPerm !== 'unsupported' && (
            <button
              onClick={handleBrowserOptIn}
              className="px-3 py-1 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 font-semibold"
            >
              Enable Browser
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 5. AI MULTI-ARTICLE COMPARISON PANEL
// ---------------------------------------------------------------------------
export const ArticleComparePanel: React.FC<{
  selectedArticles: PharmaNewsArticle[];
  isAuthenticated: boolean;
  onRemove: (id: string) => void;
  onClear: () => void;
}> = ({ selectedArticles, isAuthenticated, onRemove, onClear }) => {
  const [result, setResult] = useState<PharmaNewsComparisonResult | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRun = async () => {
    setError(null);
    setRunning(true);
    try {
      const res = await PharmaNewsService.aiCompare(selectedArticles.map((a) => a.id));
      setResult(res.result);
    } catch (err: any) {
      setError(err?.message || 'Comparison failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <GitCompare className="w-4 h-4 text-sky-700 dark:text-sky-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Compare Selected Articles ({selectedArticles.length}/5)
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onClear}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          >
            Clear
          </button>
          <button
            onClick={handleRun}
            disabled={!isAuthenticated || selectedArticles.length < 2 || running}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 disabled:opacity-50"
          >
            {running && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Run AI Comparison</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {selectedArticles.map((a) => (
          <div
            key={a.id}
            className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
          >
            <span className="truncate max-w-[220px]">{a.headline}</span>
            <button
              onClick={() => onRemove(a.id)}
              className="text-slate-400 hover:text-rose-600 font-bold"
              aria-label="Remove article"
            >
              ×
            </button>
          </div>
        ))}
      </div>

      {!isAuthenticated && (
        <p className="text-xs text-slate-500">Sign in to run AI multi-article comparisons.</p>
      )}
      {error && <p className="text-xs text-rose-600">{error}</p>}

      {result && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="md:col-span-2 text-[11px] font-mono text-slate-500">
            Mode: {result.source === 'gemini' ? `Gemini (${result.model})` : 'Structured Reference Fallback'}
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-1">
              Common Findings
            </p>
            <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
              {result.commonFindings.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400 mb-1">
              Contradictory Claims
            </p>
            <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
              {result.contradictoryClaims.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400 mb-1">
              Differences in Scope / Results
            </p>
            <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
              {result.differencesInResults.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-1">
              Unconfirmed / Missing Information
            </p>
            <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
              {result.unconfirmedInfo.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
