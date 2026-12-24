import React, { useState, useEffect } from 'react';
import { EquipmentComponent3D, EquipmentItem3D, LearningMode } from '../../types/equipment3d';
import { lab3DBackendService } from '../../services/lab3dBackendService';
import type { AcademicLevel } from '../../server/lab3dAIService';
import {
  Bot,
  Send,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  GraduationCap,
  RefreshCw,
  Layers,
} from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  scientificBasis?: string;
  referencedComponents?: string[];
  followUps?: string[];
}

interface LabAssistantPanelProps {
  equipment: EquipmentItem3D;
  selectedComponent: EquipmentComponent3D | null;
  learningMode?: LearningMode | string;
  defaultAcademicLevel?: AcademicLevel;
  themeMode?: 'dark' | 'light';
}

const LEVELS: AcademicLevel[] = ['Beginner', 'Diploma', 'B.Pharm', 'M.Pharm', 'Research'];

export const LabAssistantPanel: React.FC<LabAssistantPanelProps> = ({
  equipment,
  selectedComponent,
  learningMode = 'learn',
  defaultAcademicLevel = 'B.Pharm',
  themeMode = 'dark',
}) => {
  const [academicLevel, setAcademicLevel] = useState<AcademicLevel>(defaultAcademicLevel);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [equipment.id, selectedComponent?.id]);

  const quickPrompts = selectedComponent
    ? [
        `Explain why ${selectedComponent.name} is essential inside ${equipment.name}.`,
        `Why is ${selectedComponent.material} specified for ${selectedComponent.name}?`,
        `What batch defects or failures happen if ${selectedComponent.name} wears or fouls?`,
        `Walk me through GMP cleaning and inspection of ${selectedComponent.name}.`,
      ]
    : [
        `Explain the working principle of ${equipment.name} for ${academicLevel} level.`,
        `Which critical process parameters (CPPs) govern ${equipment.name}?`,
        `Compare materials of construction used across product-contact parts in ${equipment.name}.`,
        `What are the key viva questions examiners ask on ${equipment.name}?`,
      ];

  const handleSend = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: clean,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const response = await lab3DBackendService.askLabAssistant({
        equipmentId: equipment.id,
        componentId: selectedComponent?.id || null,
        question: clean,
        academicLevel,
        learningMode,
        history: nextHistory.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        equipmentSnapshot: equipment,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: response.answer,
          scientificBasis: response.scientificBasis,
          referencedComponents: response.referencedComponents,
          followUps: response.followUpSuggestions,
        },
      ]);
    } catch (err: any) {
      setError(err?.message || 'Unable to reach 3D Lab AI Assistant.');
    } finally {
      setLoading(false);
    }
  };

  const isLight = themeMode === 'light';

  return (
    <div
      className={`rounded-2xl border flex flex-col overflow-hidden ${
        isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900/95 border-slate-800 text-slate-100'
      }`}
    >
      {/* Header */}
      <div
        className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/70 border-slate-800'
        }`}
      >
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold flex items-center gap-1.5">
              <span>RxScholar 3D Lab Assistant</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                Gemini AI
              </span>
            </h3>
            <p className="text-[11px] text-slate-400 flex items-center gap-1">
              <Layers className="w-3 h-3 text-sky-400" />
              <span>
                Context: {equipment.name}
                {selectedComponent ? ` → ${selectedComponent.name}` : ' (Whole Equipment)'}
              </span>
            </p>
          </div>
        </div>

        {/* Academic Level Selector */}
        <div className="flex items-center gap-1 flex-wrap">
          <GraduationCap className="w-3.5 h-3.5 text-sky-400 mr-1" />
          {LEVELS.map((lvl) => (
            <button
              key={lvl}
              onClick={() => setAcademicLevel(lvl)}
              className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                academicLevel === lvl
                  ? 'bg-sky-600 text-white'
                  : isLight
                  ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Scientific Honesty Banner */}
      <div
        className={`px-4 py-2 text-[10px] border-b flex items-center gap-2 ${
          isLight ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-amber-950/30 border-slate-800 text-amber-200'
        }`}
      >
        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span>
          AI answers are grounded in verified equipment records. Always verify tolerances &amp; SOPs against OEM documentation.
        </span>
      </div>

      {/* Quick Prompts */}
      <div className="px-4 py-2.5 border-b border-slate-800/60 flex flex-wrap gap-1.5">
        {quickPrompts.map((p, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(p)}
            disabled={loading}
            className={`px-2.5 py-1 rounded-lg text-[11px] border text-left transition-colors ${
              isLight
                ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-sky-50'
                : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-sky-500/40 hover:text-sky-300'
            } disabled:opacity-50`}
          >
            <Sparkles className="w-3 h-3 inline mr-1 text-sky-400" />
            {p}
          </button>
        ))}
      </div>

      {/* Thread */}
      <div className="p-4 space-y-3 max-h-[340px] min-h-[180px] overflow-y-auto">
        {messages.length === 0 ? (
          <div className="text-center py-6 space-y-1.5">
            <p className="text-xs font-semibold text-sky-400">Ask anything about the selected 3D machine or component</p>
            <p className="text-[11px] text-slate-400">
              Select any part on the 3D viewport to automatically focus the Lab Assistant on that component.
            </p>
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-sky-600 text-white'
                    : isLight
                    ? 'bg-slate-100 border border-slate-200 text-slate-800'
                    : 'bg-slate-950 border border-slate-800 text-slate-200'
                }`}
              >
                {m.scientificBasis && (
                  <div className="text-[10px] font-semibold text-emerald-400 flex items-center gap-1 mb-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>{m.scientificBasis}</span>
                  </div>
                )}
                {m.text}
                {m.followUps && m.followUps.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-700/40 flex flex-wrap gap-1.5">
                    {m.followUps.map((f, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSend(f)}
                        className="px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 text-[10px] text-left"
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-sky-400 py-2">
            <RefreshCw className="w-4 h-4 animate-spin" />
            <span>Synthesizing {academicLevel}-level pharmaceutical explanation...</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/50 text-xs text-rose-200">
            {error}
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend(input);
        }}
        className={`p-3 border-t flex items-center gap-2 ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
        }`}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Ask ${academicLevel} question about ${selectedComponent?.name || equipment.name}...`}
          className={`flex-1 px-3 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-sky-500 ${
            isLight
              ? 'bg-white border-slate-300 text-slate-900'
              : 'bg-slate-900 border-slate-700 text-slate-100 placeholder-slate-500'
          }`}
        />
        <button
          type="submit"
          disabled={loading || input.trim().length < 3}
          className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Ask</span>
        </button>
      </form>
    </div>
  );
};
