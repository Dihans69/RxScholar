import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  FlaskConical,
  RefreshCw,
  Save,
  Settings2,
} from 'lucide-react';
import { PHARMA_CALC_DEFINITIONS } from '../../lib/pharmaCalcEngine';
import { PharmaLabService } from '../../services/pharmaLabService';
import type {
  PharmaLabBootstrapPayload,
  PharmaLabLevel,
  PharmaLabStatus,
} from '../../types/pharmaLab';

const STATUS_OPTIONS: PharmaLabStatus[] = ['Draft', 'Review', 'Published', 'Archived'];

export const AdminPharmaLabManager: React.FC = () => {
  const [tab, setTab] = useState<'topics' | 'instruments' | 'categories' | 'calculators' | 'settings'>('topics');
  const [data, setData] = useState<PharmaLabBootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await PharmaLabService.adminOverview();
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load Pharma Lab Admin console.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateTopic = async (id: string, status: PharmaLabStatus, membershipTier?: 'free' | 'pro') => {
    setNotice(null);
    setError(null);
    try {
      const res = await PharmaLabService.adminUpdateTopicStatus(id, status, membershipTier);
      setData((prev) =>
        prev ? { ...prev, topics: prev.topics.map((t) => (t.id === id ? res.topic : t)) } : prev
      );
      setNotice(`Updated topic "${res.topic.title}" → ${res.topic.status} (${res.topic.membershipTier}).`);
    } catch (err: any) {
      setError(err?.message || 'Failed to update topic.');
    }
  };

  const updateInstrument = async (id: string, status: PharmaLabStatus, membershipTier?: 'free' | 'pro') => {
    setNotice(null);
    setError(null);
    try {
      const res = await PharmaLabService.adminUpdateInstrumentStatus(id, status, membershipTier);
      setData((prev) =>
        prev
          ? { ...prev, instruments: prev.instruments.map((i) => (i.id === id ? res.instrument : i)) }
          : prev
      );
      setNotice(`Updated instrument "${res.instrument.abbreviation}" → ${res.instrument.status}.`);
    } catch (err: any) {
      setError(err?.message || 'Failed to update instrument.');
    }
  };

  const updateCategory = async (id: string, patch: { status?: PharmaLabStatus; membershipTier?: 'free' | 'pro' }) => {
    setNotice(null);
    setError(null);
    try {
      const res = await PharmaLabService.adminUpdateCategory(id, patch);
      setData((prev) =>
        prev
          ? { ...prev, categories: prev.categories.map((c) => (c.id === id ? res.category : c)) }
          : prev
      );
      setNotice(`Updated category "${res.category.title}".`);
    } catch (err: any) {
      setError(err?.message || 'Failed to update category.');
    }
  };

  const toggleCalculator = async (calcId: string) => {
    if (!data) return;
    const disabled = new Set(data.settings.disabledCalculatorIds || []);
    if (disabled.has(calcId)) disabled.delete(calcId);
    else disabled.add(calcId);
    const nextDisabled = Array.from(disabled);
    try {
      const res = await PharmaLabService.adminUpdateSettings({ disabledCalculatorIds: nextDisabled });
      setData((prev) => (prev ? { ...prev, settings: res.settings } : prev));
      setNotice(`Updated calculator visibility for "${calcId}".`);
    } catch (err: any) {
      setError(err?.message || 'Failed to toggle calculator.');
    }
  };

  const saveSettings = async () => {
    if (!data) return;
    setSavingSettings(true);
    setNotice(null);
    setError(null);
    try {
      const res = await PharmaLabService.adminUpdateSettings(data.settings);
      setData((prev) => (prev ? { ...prev, settings: res.settings } : prev));
      setNotice('Pharma Lab settings saved.');
    } catch (err: any) {
      setError(err?.message || 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Loading Pharma Lab management console...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
            <FlaskConical className="w-4 h-4" /> Admin Panel
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
            Pharma Lab Management
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Manage categories, 24 analysis topics, 14 instruments, calculator visibility, publication status, AI limits, and membership access.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg p-3 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}
      {notice && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {notice}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {([
          ['topics', `Topics (${data?.topics.length || 0})`],
          ['instruments', `Instruments (${data?.instruments.length || 0})`],
          ['categories', `Categories (${data?.categories.length || 0})`],
          ['calculators', `Calculators (${PHARMA_CALC_DEFINITIONS.length})`],
          ['settings', 'AI & Access Settings'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              tab === key
                ? 'bg-teal-600 text-white border-teal-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {data && tab === 'topics' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Topic</th>
                <th className="text-left px-4 py-2.5 font-semibold">Group</th>
                <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                <th className="text-left px-4 py-2.5 font-semibold">Membership Tier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.topics.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">{t.title}</td>
                  <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400">{t.group}</td>
                  <td className="px-4 py-2.5">
                    <select
                      value={t.status}
                      onChange={(e) => updateTopic(t.id, e.target.value as PharmaLabStatus, t.membershipTier)}
                      className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-2.5">
                    <select
                      value={t.membershipTier}
                      onChange={(e) => updateTopic(t.id, t.status, e.target.value as 'free' | 'pro')}
                      className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      <option value="free">Free</option>
                      <option value="pro">Pro</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && tab === 'instruments' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Instrument</th>
                <th className="text-left px-4 py-2.5 font-semibold">Category</th>
                <th className="text-left px-4 py-2.5 font-semibold">3D Link</th>
                <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                <th className="text-left px-4 py-2.5 font-semibold">Tier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.instruments.map((i) => (
                <tr key={i.id}>
                  <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">{i.name}</td>
                  <td className="px-4 py-2.5 text-slate-500">{i.category}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-teal-700 dark:text-teal-400">
                    {i.linked3dEquipmentId || '—'}
                  </td>
                  <td className="px-4 py-2.5">
                    <select
                      value={i.status}
                      onChange={(e) => updateInstrument(i.id, e.target.value as PharmaLabStatus, i.membershipTier)}
                      className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-2.5">
                    <select
                      value={i.membershipTier}
                      onChange={(e) => updateInstrument(i.id, i.status, e.target.value as 'free' | 'pro')}
                      className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      <option value="free">Free</option>
                      <option value="pro">Pro</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && tab === 'categories' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Dashboard Card</th>
                <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                <th className="text-left px-4 py-2.5 font-semibold">Access Tier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.categories.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">{c.title}</td>
                  <td className="px-4 py-2.5">
                    <select
                      value={c.status}
                      onChange={(e) => updateCategory(c.id, { status: e.target.value as PharmaLabStatus })}
                      className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-2.5">
                    <select
                      value={c.membershipTier}
                      onChange={(e) => updateCategory(c.id, { membershipTier: e.target.value as 'free' | 'pro' })}
                      className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      <option value="free">Free</option>
                      <option value="pro">Pro</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && tab === 'calculators' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {PHARMA_CALC_DEFINITIONS.map((calc) => {
            const disabled = (data.settings.disabledCalculatorIds || []).includes(calc.id);
            return (
              <div key={calc.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-teal-600" /> {calc.title}
                  </div>
                  <div className="text-xs text-slate-500 font-mono">{calc.category} · {calc.id}</div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleCalculator(calc.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    disabled
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700'
                      : 'bg-emerald-600 text-white border-emerald-600'
                  }`}
                >
                  {disabled ? 'Hidden' : 'Visible'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {data && tab === 'settings' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Settings2 className="w-4 h-4 text-teal-600" /> AI & Learning Defaults
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <label className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="font-semibold text-slate-800 dark:text-slate-100">Enable AI Pharma Lab Assistant</span>
              <input
                type="checkbox"
                checked={data.settings.aiEnabled}
                onChange={(e) =>
                  setData((p) => (p ? { ...p, settings: { ...p.settings, aiEnabled: e.target.checked } } : p))
                }
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="font-semibold text-slate-800 dark:text-slate-100">Preserve Phase 2 HPLC SST Slot</span>
              <input
                type="checkbox"
                checked={data.settings.phase2SstReserved}
                onChange={(e) =>
                  setData((p) => (p ? { ...p, settings: { ...p.settings, phase2SstReserved: e.target.checked } } : p))
                }
              />
            </label>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Default Learning Level</label>
              <select
                value={data.settings.defaultLearningLevel}
                onChange={(e) =>
                  setData((p) =>
                    p ? { ...p, settings: { ...p.settings, defaultLearningLevel: e.target.value as PharmaLabLevel } } : p
                  )
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="Basic">Basic</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">AI Limit / Day (Free)</label>
                <input
                  type="number"
                  min={0}
                  value={data.settings.aiDailyLimitFree}
                  onChange={(e) =>
                    setData((p) =>
                      p ? { ...p, settings: { ...p.settings, aiDailyLimitFree: Number(e.target.value) } } : p
                    )
                  }
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">AI Limit / Day (Pro)</label>
                <input
                  type="number"
                  min={0}
                  value={data.settings.aiDailyLimitPro}
                  onChange={(e) =>
                    setData((p) =>
                      p ? { ...p, settings: { ...p.settings, aiDailyLimitPro: Number(e.target.value) } } : p
                    )
                  }
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">AI Verification Notice</label>
            <textarea
              rows={2}
              value={data.settings.aiSystemNotice}
              onChange={(e) =>
                setData((p) => (p ? { ...p, settings: { ...p.settings, aiSystemNotice: e.target.value } } : p))
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="button"
            onClick={saveSettings}
            disabled={savingSettings}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {savingSettings ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      )}
    </div>
  );
};
