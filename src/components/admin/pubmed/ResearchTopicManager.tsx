import React, { useState } from 'react';
import {
  Plus,
  Play,
  Pencil,
  Trash2,
  Loader2,
  CalendarClock,
  Check,
  X,
} from 'lucide-react';
import { pubmedPhase2Client } from '../../../services/pubmedPhase2Client';
import type { PubMedImportResult, ResearchTopicDoc } from '../../../types/firebasePhase1';

const CATEGORIES = [
  'Pharmacology',
  'Pharmaceutics',
  'Medicinal Chemistry',
  'Clinical Pharmacy',
  'Pharmacognosy',
  'Pharmaceutical Analysis',
  'Regulatory Affairs',
  'Toxicology',
];

interface ResearchTopicManagerProps {
  topics: ResearchTopicDoc[];
  onRefreshTopics: () => Promise<void>;
  onDiscoveryCompleted: (summary: PubMedImportResult) => void;
  onStatusBanner: (msg: string, isError?: boolean) => void;
}

export const ResearchTopicManager: React.FC<ResearchTopicManagerProps> = ({
  topics,
  onRefreshTopics,
  onDiscoveryCompleted,
  onStatusBanner,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [topicName, setTopicName] = useState('');
  const [category, setCategory] = useState('Pharmacology');
  const [description, setDescription] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [updateFrequency, setUpdateFrequency] = useState<'daily' | 'weekly' | 'monthly' | 'manual'>('weekly');
  const [isActive, setIsActive] = useState(true);
  const [dateWindowDays, setDateWindowDays] = useState(14);
  const [overlapHours, setOverlapHours] = useState(24);
  const [maxResultsPerRun, setMaxResultsPerRun] = useState(20);

  const [saving, setSaving] = useState(false);
  const [runningTopicId, setRunningTopicId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openCreateForm = () => {
    setEditingId(null);
    setTopicName('');
    setCategory('Pharmacology');
    setDescription('');
    setKeywordsText('');
    setSearchQuery('');
    setUpdateFrequency('weekly');
    setIsActive(true);
    setDateWindowDays(14);
    setOverlapHours(24);
    setMaxResultsPerRun(20);
    setShowForm(true);
  };

  const openEditForm = (t: ResearchTopicDoc) => {
    setEditingId(t.id || null);
    setTopicName(t.topicName || t.name || '');
    setCategory(t.category || t.researchCategory || 'Pharmacology');
    setDescription(t.description || '');
    setKeywordsText((t.keywords || []).join(', '));
    setSearchQuery(t.pubmedQuery || t.searchQuery || '');
    setUpdateFrequency((t.updateFrequency as any) || 'weekly');
    setIsActive(t.isActive !== false);
    setDateWindowDays(t.dateWindowDays || 14);
    setOverlapHours(t.overlapHours || 24);
    setMaxResultsPerRun(t.maxResultsPerRun || 20);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicName.trim() || !searchQuery.trim()) {
      onStatusBanner('Topic name and PubMed search query are required.', true);
      return;
    }
    setSaving(true);
    try {
      await pubmedPhase2Client.upsertTopic({
        id: editingId || undefined,
        topicName: topicName.trim(),
        description: description.trim(),
        category,
        keywords: keywordsText
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
        searchQuery: searchQuery.trim(),
        updateFrequency,
        isActive,
        autoDiscoveryEnabled: isActive,
        dateWindowDays,
        overlapHours,
        maxResultsPerRun,
      });
      await onRefreshTopics();
      setShowForm(false);
      onStatusBanner(`Topic '${topicName.trim()}' saved.`);
    } catch (err: any) {
      onStatusBanner(err?.message || 'Failed to save research topic.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleRunDiscovery = async (topic: ResearchTopicDoc) => {
    const id = topic.id;
    if (!id) return;
    setRunningTopicId(id);
    try {
      const summary = await pubmedPhase2Client.runTopicDiscovery(id);
      await onRefreshTopics();
      onDiscoveryCompleted(summary);
    } catch (err: any) {
      onStatusBanner(err?.message || 'Topic discovery run failed.', true);
    } finally {
      setRunningTopicId(null);
    }
  };

  const handleDelete = async (topicId: string) => {
    try {
      await pubmedPhase2Client.deleteTopic(topicId);
      setConfirmDeleteId(null);
      await onRefreshTopics();
      onStatusBanner('Research topic deleted.');
    } catch (err: any) {
      onStatusBanner(err?.message || 'Failed to delete topic.', true);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-900 border border-slate-800">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-sky-400" />
            <span>Automated PubMed Research Topics</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Configure scheduled daily, weekly, or monthly PubMed queries with configurable overlap windows.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Research Topic</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          className="p-4 rounded-xl bg-slate-900 border border-sky-500/40 space-y-3"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="text-xs font-bold text-white">
              {editingId ? 'Edit Research Topic' : 'Create Research Topic'}
            </span>
            <button type="button" onClick={() => setShowForm(false)} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-300 font-medium">Topic Name</span>
              <input
                type="text"
                required
                value={topicName}
                onChange={(e) => setTopicName(e.target.value)}
                placeholder="e.g. GLP-1 Receptor Agonists Pharmacotherapy"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-medium">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 md:col-span-2">
              <span className="text-slate-300 font-medium">PubMed Search Query</span>
              <input
                type="text"
                required
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder='e.g. ("Glucagon-Like Peptide-1"[MeSH Terms] OR semaglutide) AND pharmacokinetics'
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 font-mono text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-medium">Keywords (comma-separated)</span>
              <input
                type="text"
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                placeholder="semaglutide, tirzepatide, PK/PD"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-slate-300 font-medium">Schedule Frequency</span>
              <select
                value={updateFrequency}
                onChange={(e) => setUpdateFrequency(e.target.value as any)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              >
                <option value="daily">Daily (02:00 UTC)</option>
                <option value="weekly">Weekly (Mon 03:00 UTC)</option>
                <option value="monthly">Monthly (1st 04:00 UTC)</option>
                <option value="manual">Manual Only</option>
              </select>
            </label>

            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-slate-300">Window (days)</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={dateWindowDays}
                  onChange={(e) => setDateWindowDays(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-300">Overlap (hrs)</span>
                <input
                  type="number"
                  min={1}
                  max={168}
                  value={overlapHours}
                  onChange={(e) => setOverlapHours(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-300">Max / Run</span>
                <input
                  type="number"
                  min={5}
                  max={100}
                  value={maxResultsPerRun}
                  onChange={(e) => setMaxResultsPerRun(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 pt-4 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <span>Active (enable automated scheduled discovery)</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
            >
              {saving ? 'Saving...' : 'Save Topic'}
            </button>
          </div>
        </form>
      )}

      {/* Topics List */}
      {topics.length === 0 ? (
        <div className="p-8 rounded-xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
          No automated research topics configured yet. Click &quot;New Research Topic&quot; to add one.
        </div>
      ) : (
        <div className="space-y-2.5">
          {topics.map((topic) => {
            const tid = topic.id || topic.topicName;
            const isRunning = runningTopicId === tid;
            return (
              <div
                key={tid}
                className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-slate-400">
                    <span className={topic.isActive ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
                      {topic.isActive ? 'ACTIVE' : 'PAUSED'}
                    </span>
                    <span>· {topic.updateFrequency.toUpperCase()}</span>
                    <span>· {topic.category || topic.researchCategory}</span>
                    <span>· Imported: {topic.importedCount ?? 0}</span>
                    {topic.lastSearchAt && (
                      <span>· Last search: {String(topic.lastSearchAt).slice(0, 16).replace('T', ' ')}</span>
                    )}
                  </div>
                  <h4 className="text-sm font-semibold text-white">{topic.topicName || topic.name}</h4>
                  <p className="text-xs font-mono text-slate-400 truncate">
                    {topic.pubmedQuery || topic.searchQuery}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => handleRunDiscovery(topic)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {isRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isRunning ? 'Running...' : 'Run Now'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditForm(topic)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 hover:border-slate-500 text-xs text-slate-200 flex items-center gap-1"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>

                  {confirmDeleteId === tid ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDelete(tid)}
                        className="px-2 py-1.5 rounded-lg bg-rose-600 text-white text-xs flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Confirm</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(tid)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
