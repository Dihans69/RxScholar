import React, { useEffect, useState } from 'react';
import { Send, ShieldCheck, Sparkles, X } from 'lucide-react';
import { PvCenterService } from '../../services/pvCenterService';
import type { PVAIJobRecord } from '../../types/pharmacovigilanceCenter';

interface PvAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  caseId?: string;
  initialPrompt?: string;
  initialTaskType?: PVAIJobRecord['taskType'];
  aiDisclaimer: string;
}

const QUICK_TASKS: Array<{ label: string; taskType: PVAIJobRecord['taskType']; prompt: string }> = [
  { label: 'Missing Fields', taskType: 'missing_fields', prompt: 'Identify missing clinically important ICH/PvPI fields and explain why each matters.' },
  { label: 'Draft Narrative', taskType: 'draft_narrative', prompt: 'Draft a neutral, factual clinical case narrative marking unstated fields as [Data not provided].' },
  { label: 'Coding Suggestions', taskType: 'suggest_coding', prompt: 'Suggest standardized reaction descriptions and drug class/ATC concepts without inventing MedDRA codes.' },
  { label: 'Training Case', taskType: 'training_case', prompt: 'Create one clearly labeled fictional educational ADR case vignette for pharmacy students.' },
  { label: 'Practice MCQs', taskType: 'educational_mcq', prompt: 'Generate 3 pharmacy pharmacovigilance MCQs on WHO-UMC causality and seriousness vs severity.' },
];

export const PvAssistantDrawer: React.FC<PvAssistantDrawerProps> = ({
  open,
  onClose,
  caseId,
  initialPrompt = '',
  initialTaskType = 'chat',
  aiDisclaimer,
}) => {
  const [taskType, setTaskType] = useState<PVAIJobRecord['taskType']>(initialTaskType);
  const [prompt, setPrompt] = useState(initialPrompt);
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ model: string; deidentified: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && initialPrompt) {
      setPrompt(initialPrompt);
      setTaskType(initialTaskType);
    }
  }, [open, initialPrompt, initialTaskType]);

  if (!open) return null;

  const runAssist = async (overridePrompt?: string, overrideTask?: PVAIJobRecord['taskType']) => {
    const q = (overridePrompt ?? prompt).trim();
    if (!q) return;
    setLoading(true);
    setError(null);
    setReply(null);
    try {
      const res = await PvCenterService.assistAI({
        taskType: overrideTask ?? taskType,
        prompt: q,
        caseId,
        includeIdentifiers: false,
      });
      setReply(res.reply);
      setMeta({ model: res.modelUsed, deidentified: res.deidentifiedPayloadUsed });
    } catch (err: any) {
      setError(err?.message || 'PV Assistant request failed. Verify Gemini configuration in Admin Settings.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col h-full shadow-2xl">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Sparkles className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              RxScholar PV Assistant
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              De-identified by default · Human verification required
              {caseId ? ` · Attached Case` : ''}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto flex-1 text-xs">
          <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/25 p-2.5 text-[11px] text-amber-900 dark:text-amber-200">
            {aiDisclaimer}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_TASKS.map((qt) => (
              <button
                key={qt.label}
                type="button"
                onClick={() => {
                  setTaskType(qt.taskType);
                  setPrompt(qt.prompt);
                  void runAssist(qt.prompt, qt.taskType);
                }}
                className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] hover:border-teal-600 text-slate-700 dark:text-slate-300"
              >
                {qt.label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <select
              value={taskType}
              onChange={(e) => setTaskType(e.target.value as any)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
            >
              <option value="chat">General PV Assistance</option>
              <option value="extract_case">Extract Structured Case Facts</option>
              <option value="summarize_case">Summarize Case</option>
              <option value="missing_fields">Identify Missing Fields</option>
              <option value="suggest_coding">Suggest Reaction / ATC Concepts</option>
              <option value="draft_narrative">Draft Clinical Narrative</option>
              <option value="summarize_literature">Summarize Literature</option>
              <option value="signal_draft">Draft Signal Evaluation Note</option>
              <option value="training_case">Generate Fictional Training Case</option>
              <option value="educational_mcq">Generate Educational MCQs</option>
            </select>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask about pharmacovigilance workflows, WHO-UMC criteria, E2B(R3), or paste de-identified case text…"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => void runAssist()}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white px-4 py-2 text-xs font-medium disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" /> {loading ? 'Generating with Gemini…' : 'Run De-Identified PV Assistant'}
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-3 text-red-800 dark:text-red-300">
              {error}
            </div>
          )}

          {reply && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-2">
              <div className="flex flex-wrap justify-between gap-2 text-[10px] font-medium text-teal-800 dark:text-teal-300 border-b border-slate-200 dark:border-slate-800 pb-1.5">
                <span>AI-ASSISTED · HUMAN VERIFICATION REQUIRED</span>
                <span>{meta?.model} · {meta?.deidentified ? 'De-identified' : 'Internal'}</span>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                {reply}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
