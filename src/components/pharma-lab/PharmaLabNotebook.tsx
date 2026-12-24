import React, { useMemo, useState } from 'react';
import {
  Bot,
  Clock,
  Download,
  FilePlus2,
  History,
  Paperclip,
  Save,
  Search,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';
import { PharmaLabService, triggerFileDownload } from '../../services/pharmaLabService';
import type { PharmaNotebookEntry } from '../../types/pharmaLab';

interface Props {
  entries: PharmaNotebookEntry[];
  isAuthenticated: boolean;
  onEntriesChanged: (entries: PharmaNotebookEntry[]) => void;
}

interface DraftForm {
  title: string;
  aim: string;
  materialsText: string;
  procedure: string;
  observations: string;
  aiExplanation: string;
  calculationsSummary: string;
  conclusion: string;
  status: 'Draft' | 'Completed' | 'Reviewed';
  tagsText: string;
  changeSummary: string;
  attachmentName: string;
}

const EMPTY_FORM: DraftForm = {
  title: '',
  aim: '',
  materialsText: '',
  procedure: '',
  observations: '',
  aiExplanation: '',
  calculationsSummary: '',
  conclusion: '',
  status: 'Draft',
  tagsText: '',
  changeSummary: '',
  attachmentName: '',
};

export const PharmaLabNotebook: React.FC<Props> = ({
  entries,
  isAuthenticated,
  onEntriesChanged,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<DraftForm>(EMPTY_FORM);
  const [attachments, setAttachments] = useState<PharmaNotebookEntry['attachments']>([]);
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.experimentCode.toLowerCase().includes(q) ||
        e.aim.toLowerCase().includes(q) ||
        e.observations.toLowerCase().includes(q) ||
        e.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [entries, searchQuery]);

  const activeEntry = useMemo(
    () => (editingId ? entries.find((e) => e.id === editingId) || null : null),
    [entries, editingId]
  );

  const startNew = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setAttachments([]);
    setShowHistory(false);
    setError(null);
    setNotice(null);
  };

  const selectEntry = (entry: PharmaNotebookEntry) => {
    setEditingId(entry.id);
    setForm({
      title: entry.title,
      aim: entry.aim,
      materialsText: entry.materials.join('\n'),
      procedure: entry.procedure,
      observations: entry.observations,
      aiExplanation: entry.aiExplanation || '',
      calculationsSummary: entry.calculationsSummary,
      conclusion: entry.conclusion,
      status: entry.status,
      tagsText: entry.tags.join(', '),
      changeSummary: '',
      attachmentName: '',
    });
    setAttachments(entry.attachments || []);
    setShowHistory(false);
    setError(null);
    setNotice(null);
  };

  const addAttachment = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachments((prev) => [
      ...prev,
      {
        id: `att_${Date.now()}`,
        name: file.name,
        type: file.type || 'application/octet-stream',
        sizeBytes: file.size,
      },
    ]);
    e.target.value = '';
  };

  const handleSave = async () => {
    setError(null);
    setNotice(null);
    if (!isAuthenticated) {
      setError('Please sign in to create or edit Laboratory Notebook entries.');
      return;
    }
    if (!form.title.trim()) {
      setError('Experiment title is required.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      aim: form.aim,
      materials: form.materialsText.split('\n').map((s) => s.trim()).filter(Boolean),
      procedure: form.procedure,
      observations: form.observations,
      aiExplanation: form.aiExplanation.trim() || undefined,
      calculationsSummary: form.calculationsSummary,
      conclusion: form.conclusion,
      status: form.status,
      tags: form.tagsText.split(',').map((s) => s.trim()).filter(Boolean),
      attachments,
    };

    setSaving(true);
    try {
      if (editingId) {
        const res = await PharmaLabService.updateNotebookEntry(editingId, {
          ...payload,
          changeSummary: form.changeSummary.trim() || 'Routine notebook edit',
        });
        onEntriesChanged(entries.map((it) => (it.id === editingId ? res.entry : it)));
        setForm((prev) => ({ ...prev, changeSummary: '' }));
        setNotice(`Saved revision v${res.entry.editHistory.length}. Original record snapshot remains preserved.`);
      } else {
        const res = await PharmaLabService.createNotebookEntry(payload);
        onEntriesChanged([res.entry, ...entries]);
        selectEntry(res.entry);
        setNotice(`Created ${res.entry.experimentCode} with immutable initial record snapshot.`);
      }
    } catch (err: any) {
      setError(err?.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateAiExplanation = async () => {
    if (!form.observations.trim()) {
      setError('Enter your raw laboratory observations first before requesting a separate AI explanation.');
      return;
    }
    if (!isAuthenticated) {
      setError('Please sign in to generate an AI explanation.');
      return;
    }
    setAiLoading(true);
    setError(null);
    try {
      const res = await PharmaLabService.askAI({
        taskType: 'data_interpretation',
        prompt: `Provide an educational interpretation for these user-recorded observations. Do NOT alter or invent any observation data.\n\nTitle: ${form.title}\nAim: ${form.aim}\nObservations: ${form.observations}\nCalculations: ${form.calculationsSummary}`,
      });
      setForm((prev) => ({
        ...prev,
        aiExplanation: `[Source: ${res.response.source}${res.response.model ? ` / ${res.response.model}` : ''}]\n${res.response.answer}\n\nDisclaimer: ${res.response.disclaimer}`,
      }));
      setNotice('AI explanation generated inside the separate AI panel. Your raw observations were not modified.');
    } catch (err: any) {
      setError(err?.message || 'AI request failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await PharmaLabService.deleteNotebookEntry(id);
      onEntriesChanged(entries.filter((e) => e.id !== id));
      if (editingId === id) startNew();
    } catch (err: any) {
      setError(err?.message || 'Delete failed.');
    }
  };

  const exportMarkdown = () => {
    const md = [
      `# ${form.title || 'Untitled Experiment'}`,
      activeEntry ? `**Code:** ${activeEntry.experimentCode}  \n**Status:** ${form.status}` : `**Status:** ${form.status}`,
      `\n## Aim\n${form.aim}`,
      `\n## Materials & Reagents\n${form.materialsText}`,
      `\n## Procedure\n${form.procedure}`,
      `\n## Raw User Observations (Unmodified Laboratory Record)\n${form.observations}`,
      form.aiExplanation ? `\n## AI-Generated Explanation (Separate from Lab Observations)\n${form.aiExplanation}` : '',
      `\n## Calculations Summary\n${form.calculationsSummary}`,
      `\n## Conclusion\n${form.conclusion}`,
    ]
      .filter(Boolean)
      .join('\n');
    triggerFileDownload(`${(activeEntry?.experimentCode || 'eln-draft').toLowerCase()}.md`, md, 'text/markdown');
  };

  const exportJson = () => {
    const payload = activeEntry || { ...form, attachments, exportedAt: new Date().toISOString() };
    triggerFileDownload(
      `${(activeEntry?.experimentCode || 'eln-draft').toLowerCase()}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Entries Sidebar */}
      <div className="lg:col-span-4 space-y-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2.5">
          <button
            type="button"
            onClick={startNew}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
          >
            <FilePlus2 className="w-4 h-4" />
            New Experiment Entry
          </button>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search previous experiments..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-[640px] overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              {isAuthenticated ? 'No notebook entries yet. Start a new experiment.' : 'Sign in to access your private Digital Laboratory Notebook.'}
            </div>
          ) : (
            filtered.map((entry) => (
              <div
                key={entry.id}
                onClick={() => selectEntry(entry)}
                className={`p-3 cursor-pointer transition-colors ${
                  editingId === entry.id
                    ? 'bg-teal-50 dark:bg-teal-950/40'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] text-teal-700 dark:text-teal-400">
                      {entry.experimentCode} · v{entry.editHistory.length}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {entry.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                      <span>{entry.status}</span>
                      <span>·</span>
                      <span>{new Date(entry.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      handleDelete(entry.id);
                    }}
                    className="text-slate-400 hover:text-rose-600 p-1"
                    title="Delete entry"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Right Editor */}
      <div className="lg:col-span-8 space-y-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                {activeEntry ? `${activeEntry.experimentCode} · Immutable Original Preserved` : 'New Digital ELN Record'}
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                Digital Laboratory Notebook
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {activeEntry && (
                <button
                  type="button"
                  onClick={() => setShowHistory((s) => !s)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  <History className="w-3.5 h-3.5" />
                  History ({activeEntry.editHistory.length})
                </button>
              )}
              <button
                type="button"
                onClick={exportMarkdown}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <Download className="w-3.5 h-3.5" /> MD
              </button>
              <button
                type="button"
                onClick={exportJson}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <Download className="w-3.5 h-3.5" /> JSON
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg p-3 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}
          {notice && (
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {notice}
            </div>
          )}

          {/* Revision History Drawer */}
          {showHistory && activeEntry && (
            <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-teal-600" />
                Audit Trail & Original Record Snapshot
              </div>
              <div className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900 rounded-lg p-3 text-xs">
                <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Original Immutable Record (v1 Snapshot)
                </div>
                <div className="mt-1 text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                  Observations: {activeEntry.originalRecordSnapshot.observations || '(empty)'}
                </div>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {[...activeEntry.editHistory].reverse().map((rev) => (
                  <div key={rev.version} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 text-xs">
                    <div className="flex justify-between font-semibold text-slate-800 dark:text-slate-100">
                      <span>v{rev.version} — {rev.changeSummary}</span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {new Date(rev.editedAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Edited by {rev.editedBy}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Core Fields */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Experiment Title *</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. UV-Vis Assay of Paracetamol Tablets (Batch A-102)"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as DraftForm['status'] }))}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              >
                <option value="Draft">Draft</option>
                <option value="Completed">Completed</option>
                <option value="Reviewed">Reviewed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Aim / Objective</label>
              <textarea
                rows={2}
                value={form.aim}
                onChange={(e) => setForm((p) => ({ ...p, aim: e.target.value }))}
                placeholder="State objective concisely..."
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Materials & Reagents (one per line)</label>
              <textarea
                rows={2}
                value={form.materialsText}
                onChange={(e) => setForm((p) => ({ ...p, materialsText: e.target.value }))}
                placeholder="Paracetamol RS&#10;0.1 N NaOH&#10;Class A 100 mL flask"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Procedure Executed</label>
            <textarea
              rows={2}
              value={form.procedure}
              onChange={(e) => setForm((p) => ({ ...p, procedure: e.target.value }))}
              placeholder="Document exact dilutions, instrument parameters, and conditions..."
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Strictly Separated Raw User Observations vs. AI Explanation */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="border border-emerald-200 dark:border-emerald-900 rounded-xl p-3 bg-emerald-50/40 dark:bg-emerald-950/20">
              <label className="block text-xs font-bold text-emerald-800 dark:text-emerald-300 mb-1">
                Raw Laboratory Observations (User Record Only)
              </label>
              <textarea
                rows={4}
                value={form.observations}
                onChange={(e) => setForm((p) => ({ ...p, observations: e.target.value }))}
                placeholder="Record exact bench readings, weights, absorbance, peak areas, visual changes..."
                className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-950 border border-emerald-200 dark:border-emerald-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="border border-indigo-200 dark:border-indigo-900 rounded-xl p-3 bg-indigo-50/40 dark:bg-indigo-950/20">
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-bold text-indigo-800 dark:text-indigo-300 flex items-center gap-1">
                  <Bot className="w-3.5 h-3.5" /> AI-Generated Explanation (Separate)
                </label>
                <button
                  type="button"
                  onClick={handleGenerateAiExplanation}
                  disabled={aiLoading}
                  className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:underline disabled:opacity-50"
                >
                  {aiLoading ? 'Generating...' : 'Explain Observations'}
                </button>
              </div>
              <textarea
                rows={4}
                readOnly
                value={form.aiExplanation}
                placeholder="AI commentary stays strictly isolated from raw observations."
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-indigo-200 dark:border-indigo-800 rounded-lg text-slate-700 dark:text-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Calculations Summary</label>
              <textarea
                rows={2}
                value={form.calculationsSummary}
                onChange={(e) => setForm((p) => ({ ...p, calculationsSummary: e.target.value }))}
                placeholder="e.g. Mean assay = 99.4%, RSD = 0.62%"
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Conclusion</label>
              <textarea
                rows={2}
                value={form.conclusion}
                onChange={(e) => setForm((p) => ({ ...p, conclusion: e.target.value }))}
                placeholder="State objective conclusion relative to acceptance criteria..."
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer hover:text-teal-600">
              <Paperclip className="w-4 h-4" />
              Attach Metadata ({attachments.length})
              <input type="file" onChange={addAttachment} className="hidden" />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {editingId && (
                <input
                  type="text"
                  value={form.changeSummary}
                  onChange={(e) => setForm((p) => ({ ...p, changeSummary: e.target.value }))}
                  placeholder="Reason for edit (audit log)"
                  className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                />
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : editingId ? 'Save New Revision' : 'Save Experiment Entry'}
              </button>
            </div>
          </div>
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((a) => (
                <span key={a.id} className="text-[11px] font-mono px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {a.name} ({Math.max(1, Math.round(a.sizeBytes / 1024))} KB)
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
