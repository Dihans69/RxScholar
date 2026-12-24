import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  Cpu,
  Send,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { researchDrugLabService } from '../../services/researchDrugLabService';
import type {
  ComputationalJobRecord,
  SharedLabAIMode,
} from '../../types/researchDrugLab';

export const AI_MODES: Array<{ mode: SharedLabAIMode; hint: string }> = [
  { mode: 'Research Planner', hint: 'Study design, project milestones, controls, and scope' },
  { mode: 'Literature Analyst', hint: 'Evidence synthesis & citations from loaded papers' },
  { mode: 'Medicinal Chemist', hint: 'SAR reasoning, functional groups, Lipinski & Veber checks' },
  { mode: 'Formulation Scientist', hint: 'Excipients, BCS solubility, nanoparticles & DoE factors' },
  { mode: 'Bioinformatics Assistant', hint: 'UniProt/PDB structures, binding pockets & FASTA' },
  { mode: 'Data & Statistics Assistant', hint: 'Test selection, p-values, dissolution f1/f2 & stability' },
  { mode: 'Scientific Writing Assistant', hint: 'IMRAD manuscripts, abstracts & SOP clarity' },
];

interface AssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeMode: SharedLabAIMode;
  onChangeMode: (mode: SharedLabAIMode) => void;
  contextLabel: string;
  contextPayload?: Record<string, unknown>;
}

export const SharedAIAssistantDrawer: React.FC<AssistantDrawerProps> = ({
  isOpen,
  onClose,
  activeMode,
  onChangeMode,
  contextLabel,
  contextPayload,
}) => {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<
    Array<{ id: string; role: 'user' | 'assistant'; mode: SharedLabAIMode; text: string; modelUsed?: string }>
  >([]);

  if (!isOpen) return null;

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || loading) return;

    const userMsg = {
      id: `m-${Date.now()}`,
      role: 'user' as const,
      mode: activeMode,
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setPrompt('');
    setLoading(true);
    setError(null);

    try {
      const res = await researchDrugLabService.chatWithAssistant({
        mode: activeMode,
        message: trimmed,
        contextPayload,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `m-ai-${Date.now()}`,
          role: 'assistant',
          mode: activeMode,
          text: res.reply,
          modelUsed: res.modelUsed,
        },
      ]);
    } catch (err: any) {
      setError(err?.message || 'AI Assistant could not complete this request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-lg bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Shared Research & Drug AI Assistant
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Context: {contextLabel}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
          aria-label="Close AI assistant"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-2">
        <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
          Specialist Mode
        </div>
        <div className="flex flex-wrap gap-1.5">
          {AI_MODES.map((item) => (
            <button
              key={item.mode}
              type="button"
              onClick={() => onChangeMode(item.mode)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                activeMode === item.mode
                  ? 'bg-blue-600 text-white'
                  : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-400'
              }`}
              title={item.hint}
            >
              {item.mode}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {AI_MODES.find((m) => m.mode === activeMode)?.hint}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-2">
            <div className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Bot className="w-4 h-4 text-blue-600" />
              Scientifically Grounded Copilot
            </div>
            <p className="leading-relaxed">
              Ask about experimental controls, formulation excipient ratios, ICH Q2 method criteria, statistical test choice, SAR hypotheses, or UniProt/PDB target mechanisms. All synthesis outputs are strictly labeled non-experimental and never invent PMIDs, DOIs, or lab values.
            </p>
          </div>
        )}

        {messages.map((m) => (
          <div
            key={m.id}
            className={`p-3.5 rounded-xl text-xs leading-relaxed ${
              m.role === 'user'
                ? 'bg-blue-600 text-white ml-8'
                : 'bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 mr-4'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] opacity-80 mb-1 font-semibold">
              <span>{m.role === 'user' ? `You · ${m.mode}` : `Assistant · ${m.mode}`}</span>
              {m.modelUsed && <span className="font-mono">{m.modelUsed}</span>}
            </div>
            <div className="whitespace-pre-wrap">{m.text}</div>
          </div>
        ))}

        {loading && (
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-500">
            Synthesizing scientific guidance...
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSend} className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={`Ask ${activeMode}...`}
          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || !prompt.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            {loading ? 'Thinking...' : 'Send Query'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface JobsQueueTrayProps {
  isOpen: boolean;
  onClose: () => void;
  jobs: ComputationalJobRecord[];
  onCancelJob: (jobId: string) => Promise<void>;
}

export const JobsQueueTray: React.FC<JobsQueueTrayProps> = ({
  isOpen,
  onClose,
  jobs,
  onCancelJob,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-blue-600" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Computational & Pipeline Jobs
            </h3>
            <p className="text-[11px] text-slate-500 tabular-nums">
              {jobs.length} tracked background task{jobs.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
          aria-label="Close jobs drawer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {jobs.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-500">
            No docking or ADMET worker jobs submitted yet.
          </div>
        ) : (
          jobs.map((job) => (
            <div
              key={job.id}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase text-slate-500">
                    {job.jobType}
                  </span>
                  <h4 className="font-bold text-slate-900 dark:text-white">{job.title}</h4>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                    job.status === 'completed'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : job.status === 'configuration_required'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      : job.status === 'failed' || job.status === 'cancelled'
                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                      : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                  }`}
                >
                  {job.status === 'completed' && <CheckCircle2 className="w-3 h-3" />}
                  {job.status === 'configuration_required' && <AlertTriangle className="w-3 h-3" />}
                  {(job.status === 'failed' || job.status === 'cancelled') && <XCircle className="w-3 h-3" />}
                  {(job.status === 'queued' || job.status === 'running') && <Activity className="w-3 h-3" />}
                  {job.status.replace('_', ' ')}
                </span>
              </div>

              {job.setupInstructions && (
                <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200">
                  {job.setupInstructions}
                </div>
              )}

              {job.errorMessage && !job.setupInstructions && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-[11px] text-rose-700 dark:text-rose-300">
                  {job.errorMessage}
                </div>
              )}

              {job.resultPayload && (
                <pre className="p-2 rounded bg-slate-900 text-slate-100 font-mono text-[10px] overflow-x-auto max-h-36">
                  {JSON.stringify(job.resultPayload, null, 2)}
                </pre>
              )}

              <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500">
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Clock className="w-3 h-3" />
                  {new Date(job.createdAt).toLocaleString()}
                </span>
                {(job.status === 'queued' || job.status === 'running') && (
                  <button
                    type="button"
                    onClick={() => onCancelJob(job.id)}
                    className="text-rose-600 hover:underline font-semibold cursor-pointer"
                  >
                    Cancel Job
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
