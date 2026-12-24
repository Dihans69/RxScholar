import React, { useState } from 'react';
import { ResearchEthicsSection } from '../../types';
import { RESEARCH_ETHICS_MODULES } from '../../data/researchAcademyData';
import {
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Heart,
  Scale,
  Award,
  Layers,
  Sparkles,
} from 'lucide-react';

export const EthicsIntegrityCenterView: React.FC = () => {
  const [selectedEthicsId, setSelectedEthicsId] = useState<string>(RESEARCH_ETHICS_MODULES[0].id);

  const activeModule = RESEARCH_ETHICS_MODULES.find((m) => m.id === selectedEthicsId) || RESEARCH_ETHICS_MODULES[0];

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-rose-950 to-slate-900 text-white rounded-2xl p-6 shadow-xl border border-rose-900/40">
        <div className="max-w-4xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/20 text-rose-300 text-xs font-semibold">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Ethical Governance & Scientific Compliance</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Research Ethics & Scientific Integrity Center
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Institutional approvals, human and animal welfare protocols, biosafety standards, and COPE/ICMJE authorship criteria governing valid pharmaceutical research.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {RESEARCH_ETHICS_MODULES.map((m) => {
          const isSelected = m.id === selectedEthicsId;
          return (
            <button
              key={m.id}
              onClick={() => setSelectedEthicsId(m.id)}
              className={`p-4 rounded-xl border text-left transition flex items-start gap-3 ${
                isSelected
                  ? 'bg-rose-50/80 dark:bg-rose-950/40 border-rose-500 shadow-sm ring-2 ring-rose-500/20'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              <div className={`p-2 rounded-lg shrink-0 ${isSelected ? 'bg-rose-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'}`}>
                {m.id.includes('human') ? <Heart className="w-5 h-5" /> : m.id.includes('animal') ? <Scale className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                  {m.title}
                </h3>
                <span className="text-[11px] text-slate-500 block mt-0.5 line-clamp-1">
                  {m.subtitle}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Deep-Dive Active Module */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6 shadow-xs">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-4 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
              Regulatory Frameworks
            </span>
            <span className="text-xs text-slate-500 font-mono">
              {activeModule.regulatoryFrameworks.join(' • ')}
            </span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {activeModule.title}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
            {activeModule.subtitle}
          </p>
        </div>

        {/* Core Principles Grid */}
        <div className="space-y-3">
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider block">
            Core Ethical Principles & Mandates:
          </span>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeModule.keyPrinciples.map((principleStr, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-1"
              >
                <div className="font-bold text-xs text-slate-900 dark:text-slate-100 flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{principleStr}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Practical Checklist */}
        <div className="p-5 rounded-2xl bg-rose-50/40 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/40 space-y-3">
          <div className="flex items-center gap-2 text-rose-900 dark:text-rose-300 font-bold text-xs">
            <FileText className="w-4 h-4 text-rose-600" />
            <span>Mandatory Documentation & Protocol Checklist:</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {activeModule.practicalChecklist.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-rose-100 dark:border-rose-900/30 text-xs text-slate-800 dark:text-slate-200"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="leading-tight">{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Case Scenario & Resolution */}
        {activeModule.caseScenario && (
          <div className="p-5 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 space-y-3">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300 font-bold text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Real-World Dilemma & Compliant Resolution</span>
            </div>
            <div className="space-y-2 text-xs text-slate-800 dark:text-slate-200">
              <p><strong className="text-amber-900 dark:text-amber-300">Situation:</strong> {activeModule.caseScenario.situation}</p>
              <p><strong className="text-rose-700 dark:text-rose-400">Ethical Risk:</strong> {activeModule.caseScenario.ethicalDilemma}</p>
              <p><strong className="text-emerald-700 dark:text-emerald-400">Proper Action:</strong> {activeModule.caseScenario.properAction}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
