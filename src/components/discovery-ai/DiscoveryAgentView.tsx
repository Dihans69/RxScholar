import React, { useState } from 'react';
import {
  Bot,
  ExternalLink,
  FileText,
  GitBranch,
  Loader2,
  Plus,
  Send,
  Sparkles,
} from 'lucide-react';
import { DiscoveryAiClient } from '../../services/discoveryAiService';
import type {
  DiscoveryAgentMessage,
  DiscoveryAgentSession,
  DiscoveryProject,
  DiscoveryWorkflow,
} from '../../types/discoveryAi';
import { EvidenceBadge } from './EvidenceBadge';

interface DiscoveryAgentViewProps {
  sessions: DiscoveryAgentSession[];
  activeProject?: DiscoveryProject;
  geminiConfigured: boolean;
  isAuthenticated: boolean;
  onSessionUpdated: (session: DiscoveryAgentSession) => void;
  onSendPlanToWorkflow: (workflow: DiscoveryWorkflow) => void;
  onCreateReportFromSession: (session: DiscoveryAgentSession) => void;
}

const EXAMPLE_PROMPTS = [
  'Identify potential small-molecule inhibitors of human EGFR kinase in non-small cell lung cancer.',
  'Compare known inhibitors of BRAF V600E and highlight resistance mutations.',
  'Find natural compounds with reported anticancer activity against breast cancer targets.',
  'Analyze human CDK4 protein structure, binding pockets, and drug-discovery gaps.',
];

export const DiscoveryAgentView: React.FC<DiscoveryAgentViewProps> = ({
  sessions,
  activeProject,
  geminiConfigured,
  isAuthenticated,
  onSessionUpdated,
  onSendPlanToWorkflow,
  onCreateReportFromSession,
}) => {
  const [selectedSessionId, setSelectedSessionId] = useState<string | undefined>(sessions[0]?.id);
  const [input, setInput] = useState('');
  const [targetHint, setTargetHint] = useState(activeProject?.targetName || '');
  const [compoundHint, setCompoundHint] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeSession = sessions.find((s) => s.id === selectedSessionId) || null;

  const handleSend = async (promptOverride?: string) => {
    const text = (promptOverride ?? input).trim();
    if (!text) return;
    if (!isAuthenticated) {
      setError('Please sign in to run the RxScholar Discovery Agent and persist research sessions.');
      return;
    }
    setSending(true);
    setError(null);
    try {
      const res = await DiscoveryAiClient.agentChat({
        message: text,
        sessionId: activeSession?.id,
        projectId: activeProject?.id,
        targetHint: targetHint.trim() || undefined,
        compoundHint: compoundHint.trim() || undefined,
      });
      onSessionUpdated(res.session);
      setSelectedSessionId(res.session.id);
      if (!promptOverride) setInput('');
    } catch (e: any) {
      setError(e?.message || 'Discovery Agent request failed.');
    } finally {
      setSending(false);
    }
  };

  const handlePushToWorkflow = async (rec: NonNullable<DiscoveryAgentMessage['workflowRecommendation']>) => {
    try {
      const nodes = rec.steps.map((s, idx) => ({
        id: `n${idx + 1}`,
        type: s.type,
        label: s.label,
        x: 60 + (idx % 4) * 240,
        y: 60 + Math.floor(idx / 4) * 150,
        params: s.params || (targetHint && (s.type === 'protein_retrieval' || s.type === 'target_search') ? { query: targetHint } : {}),
      }));
      const edges = nodes.slice(0, -1).map((n, idx) => ({
        id: `e${idx + 1}`,
        from: n.id,
        to: nodes[idx + 1].id,
      }));
      const res = await DiscoveryAiClient.saveWorkflow({
        name: rec.name,
        description: rec.description,
        projectId: activeProject?.id,
        nodes,
        edges,
      });
      onSendPlanToWorkflow(res.workflow);
    } catch (e: any) {
      setError(e?.message || 'Could not create workflow from plan.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Sessions History */}
      <div className="lg:col-span-3 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Research Sessions
          </h3>
          <button
            onClick={() => setSelectedSessionId(undefined)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-teal-600 text-white hover:bg-teal-700"
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </button>
        </div>

        <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1">
          {sessions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-xs text-slate-500">
              No Discovery Agent sessions yet. Start with a research objective.
            </div>
          ) : (
            sessions.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedSessionId(s.id)}
                className={`w-full text-left p-3 rounded-xl border transition ${
                  s.id === activeSession?.id
                    ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/40'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <p className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2">{s.title}</p>
                <div className="flex items-center justify-between mt-1.5 text-[10px] text-slate-500">
                  <span>{s.targetName || 'General objective'}</span>
                  <span>{s.messages.length} msgs</span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Right: Main Agent Workspace */}
      <div className="lg:col-span-9 flex flex-col gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-teal-600 to-indigo-600 text-white flex items-center justify-center">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  RxScholar Discovery Agent
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Grounded in live UniProt, RCSB PDB, PubChem, ChEMBL, and Europe PMC calls.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {activeSession && (
                <button
                  onClick={() => onCreateReportFromSession(activeSession)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Export Report
                </button>
              )}
              <span
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                  geminiConfigured
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                }`}
              >
                {geminiConfigured ? 'AI Reasoning Active' : 'AI Key Not Configured'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <EvidenceBadge category="ai_suggestion" />
            <EvidenceBadge category="retrieved_evidence" />
            <EvidenceBadge category="computational_prediction" />
            <EvidenceBadge category="experimental_finding" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={targetHint}
              onChange={(e) => setTargetHint(e.target.value)}
              placeholder="Optional target hint (e.g., EGFR, P00533, BRAF)"
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <input
              type="text"
              value={compoundHint}
              onChange={(e) => setCompoundHint(e.target.value)}
              placeholder="Optional compound hint (e.g., erlotinib, imatinib)"
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Conversation */}
          <div className="space-y-4 max-h-[480px] overflow-y-auto pr-1 py-1">
            {!activeSession ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                {EXAMPLE_PROMPTS.map((p) => (
                  <button
                    key={p}
                    onClick={() => setInput(p)}
                    className="text-left p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 hover:border-teal-400 text-xs text-slate-700 dark:text-slate-300 transition"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-teal-600 mb-1" />
                    {p}
                  </button>
                ))}
              </div>
            ) : (
              activeSession.messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-2xl p-4 border ${
                    m.role === 'user'
                      ? 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 ml-8'
                      : 'bg-white dark:bg-slate-900 border-teal-200/70 dark:border-teal-900 mr-2 space-y-3'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {m.role === 'user' ? 'Research Objective' : `Discovery Agent${m.modelUsed ? ` · ${m.modelUsed}` : ''}`}
                    </span>
                    <span>{new Date(m.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap">{m.text}</p>

                  {m.evidenceItems && m.evidenceItems.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Structured Evidence & Hypotheses
                      </p>
                      <div className="grid grid-cols-1 gap-2">
                        {m.evidenceItems.map((ev, i) => (
                          <div key={i} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900 dark:text-white">{ev.title}</span>
                              <EvidenceBadge category={ev.category} />
                            </div>
                            <p className="text-xs text-slate-700 dark:text-slate-300">{ev.detail}</p>
                            {(ev.sourceName || ev.identifier) && (
                              <p className="text-[11px] text-slate-500">
                                {ev.sourceName}{ev.identifier ? ` · ${ev.identifier}` : ''}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {m.clarificationQuestions && m.clarificationQuestions.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                        Clarification Questions
                      </p>
                      <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                        {m.clarificationQuestions.map((q, i) => (
                          <li key={i}>{q}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {m.workflowRecommendation && (
                    <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 p-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                            Recommended Workflow: {m.workflowRecommendation.name}
                          </p>
                          <p className="text-[11px] text-indigo-700 dark:text-indigo-300">
                            {m.workflowRecommendation.description}
                          </p>
                        </div>
                        <button
                          onClick={() => handlePushToWorkflow(m.workflowRecommendation!)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
                        >
                          <GitBranch className="h-3.5 w-3.5" />
                          Open in Workflow Builder
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {m.workflowRecommendation.steps.map((st, idx) => (
                          <span key={idx} className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700 text-indigo-900 dark:text-indigo-200">
                            {idx + 1}. {st.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {m.citations && m.citations.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Live Database Citations ({m.citations.length})
                      </p>
                      <div className="space-y-1">
                        {m.citations.map((c, idx) => (
                          <div key={idx} className="text-[11px] flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                            <span className="font-semibold text-teal-700 dark:text-teal-400">[{c.source}]</span>
                            <span className="truncate">{c.title}</span>
                            {c.url && (
                              <a href={c.url} target="_blank" rel="noreferrer" className="text-sky-600 hover:underline inline-flex items-center gap-0.5 shrink-0">
                                {c.identifier}
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              rows={2}
              placeholder="Describe your research objective (e.g., Find potential inhibitors of EGFR and recommend a docking + ADMET workflow)..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <button
              onClick={() => handleSend()}
              disabled={sending || !input.trim()}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-semibold text-xs inline-flex items-center gap-1.5 shrink-0"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Run Agent
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            Disclaimer: AI-generated suggestions are research hypotheses and are never presented as experimentally validated discoveries.
          </p>
        </div>
      </div>
    </div>
  );
};
