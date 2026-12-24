import React, { useState } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  Copy,
  Check,
  ArrowRight,
  Lightbulb,
  Search,
  BookOpen,
  Bot,
  Layers,
  AlertCircle,
} from 'lucide-react';

interface PaperMatrixRow {
  id: string;
  citation: string;
  objective: string;
  methodology: string;
  sampleModel: string;
  keyResults: string;
  limitations: string;
  futureWork: string;
}

interface ResearchGapFinderViewProps {
  onExportGapToProject?: (gapText: string) => void;
}

export const ResearchGapFinderView: React.FC<ResearchGapFinderViewProps> = ({
  onExportGapToProject,
}) => {
  const [papers, setPapers] = useState<PaperMatrixRow[]>([
    {
      id: 'paper-1',
      citation: 'Sharma et al. (2021) J. Control. Release',
      objective: 'Formulate solid lipid nanoparticles (SLNs) of Curcumin to enhance oral bioavailability',
      methodology: 'High-pressure homogenization with stearic acid and Polysorbate 80',
      sampleModel: 'Wistar rat pharmacokinetic model (oral gavage, 50 mg/kg, n=6)',
      keyResults: '3.2-fold increase in AUC(0-24h) compared to unformulated curcumin suspension',
      limitations: 'Drug expulsion during 30-day storage due to lipid polymorphic transition to beta-form',
      futureWork: 'Recommend incorporating liquid lipids to form nanostructured lipid carriers (NLCs)',
    },
    {
      id: 'paper-2',
      citation: 'Patel et al. (2022) Int. J. Pharm.',
      objective: 'Develop Self-Nanoemulsifying Drug Delivery Systems (SNEDDS) for Curcumin',
      methodology: 'Capryol 90 + Cremophor EL + Transcutol P pseudo-ternary phase design',
      sampleModel: 'In-vitro lipolysis and Caco-2 cell permeability assay',
      keyResults: 'Droplet size 28 nm, 94% cumulative drug release in 30 min, 5-fold permeability increase',
      limitations: 'High surfactant concentration (>45%) demonstrated moderate cytotoxicity in Caco-2 cells at 4h',
      futureWork: 'Explore biocompatible biosurfactants or enteric polymeric precipitation inhibitors',
    },
    {
      id: 'paper-3',
      citation: 'Zhang et al. (2023) Eur. J. Pharm. Biopharm.',
      objective: 'Polymeric micelles using Pluronic F127 for targeted intestinal delivery',
      methodology: 'Thin-film hydration and freeze-drying',
      sampleModel: 'In-vitro simulated gastric (SGF) and intestinal (SIF) fluid model',
      keyResults: 'High entrapment efficiency (88%), stable in SGF pH 1.2 for 2h',
      limitations: 'Rapid micellar dissociation in bile salt concentrations exceeding critical micelle concentration',
      futureWork: 'Need cross-linked core micelles or hybrid lipid-polymer carriers',
    },
  ]);

  const [synthesizedGap, setSynthesizedGap] = useState<string>(
    'While previous studies achieved enhanced curcumin solubility using SLNs (Sharma et al., 2021) and SNEDDS (Patel et al., 2022), they exhibited severe formulation limitations: lipid polymorphic expulsion on storage and surfactant-induced mucosal cytotoxicity (>45% w/w). Polymeric micelles (Zhang et al., 2023) resisted acid but dissociated under physiologic bile salt exposure. Consequently, there is an unaddressed research gap in developing a low-surfactant hybrid lipid-polymer nano-carrier that resists bile-induced dissociation while preventing polymorphic drug expulsion during long-term storage.'
  );

  const [copied, setCopied] = useState(false);
  const [isAiGenerating, setIsAiGenerating] = useState(false);

  const handleAddRow = () => {
    const newId = `paper-${Date.now()}`;
    setPapers([
      ...papers,
      {
        id: newId,
        citation: 'New Study Citation (Year)',
        objective: '',
        methodology: '',
        sampleModel: '',
        keyResults: '',
        limitations: '',
        futureWork: '',
      },
    ]);
  };

  const handleUpdateRow = (id: string, field: keyof PaperMatrixRow, val: string) => {
    setPapers(
      papers.map((p) => (p.id === id ? { ...p, [field]: val } : p))
    );
  };

  const handleDeleteRow = (id: string) => {
    setPapers(papers.filter((p) => p.id !== id));
  };

  const handleAiSynthesizeGap = () => {
    setIsAiGenerating(true);
    setTimeout(() => {
      // Synthesize based on current papers
      const citations = papers.map((p) => p.citation.split('(')[0].trim()).join(' and ');
      const synthesized = `Synthesis across analyzed literature (${citations}):\nWhile individual methodologies addressed isolated parameters, critical contradictions and gaps persist:\n1. Formulation Stability vs. Permeation Trade-off: Earlier formulations failed to balance long-term physical stability with mucosal biocompatibility.\n2. Biological Medium Discrepancies: In-vitro release kinetics frequently deviate under physiologically relevant bile-salt and enzyme conditions.\n\nRESEARCH GAP STATEMENT:\nAn explicit deficit exists in developing a validated system that simultaneously provides stability, non-toxic surfactant concentrations (<20%), and robust resistance to physiological enzymatic degradation. This investigation bridges this exact scientific void.`;
      setSynthesizedGap(synthesized);
      setIsAiGenerating(false);
    }, 800);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(synthesizedGap);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="bg-gradient-to-r from-cyan-950 via-slate-900 to-blue-950 text-white rounded-2xl p-6 shadow-xl border border-cyan-900/40">
        <div className="max-w-4xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-semibold">
            <Search className="w-3.5 h-3.5" />
            <span>Literature Synthesis & Novelty Matrix</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Research Gap Finder & Matrix Comparator
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Compare published studies side-by-side to systematically isolate unresolved limitations, conflicting results, and unaddressed variables to formulate a rock-solid research gap.
          </p>
        </div>
      </div>

      {/* Main Multi-Paper Matrix Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xs">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-600" />
              <span>Literature Matrix Comparison ({papers.length} Papers)</span>
            </h2>
            <p className="text-xs text-slate-500">
              Extract and contrast key parameters to spot contradictions and unexplored horizons.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleAddRow}
              className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Study to Matrix</span>
            </button>
            <button
              onClick={handleAiSynthesizeGap}
              disabled={isAiGenerating}
              className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>{isAiGenerating ? 'Synthesizing...' : 'Synthesize Gap with AI'}</span>
            </button>
          </div>
        </div>

        {/* Scrollable Matrix Table */}
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 uppercase font-bold text-[10px] tracking-wider">
              <tr>
                <th className="p-3 w-48">Paper / Citation</th>
                <th className="p-3 w-48">Objective</th>
                <th className="p-3 w-48">Method / Carrier</th>
                <th className="p-3 w-40">Sample Model</th>
                <th className="p-3 w-48">Key Results</th>
                <th className="p-3 w-48 text-rose-600 dark:text-rose-400">Limitations (Gap Seed)</th>
                <th className="p-3 w-48 text-emerald-600 dark:text-emerald-400">Future Work Suggested</th>
                <th className="p-3 w-12 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {papers.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-850">
                  <td className="p-2.5 align-top">
                    <input
                      type="text"
                      value={p.citation}
                      onChange={(e) => handleUpdateRow(p.id, 'citation', e.target.value)}
                      className="w-full p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                    />
                  </td>
                  <td className="p-2.5 align-top">
                    <textarea
                      rows={3}
                      value={p.objective}
                      onChange={(e) => handleUpdateRow(p.id, 'objective', e.target.value)}
                      className="w-full p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                    />
                  </td>
                  <td className="p-2.5 align-top">
                    <textarea
                      rows={3}
                      value={p.methodology}
                      onChange={(e) => handleUpdateRow(p.id, 'methodology', e.target.value)}
                      className="w-full p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                    />
                  </td>
                  <td className="p-2.5 align-top">
                    <textarea
                      rows={3}
                      value={p.sampleModel}
                      onChange={(e) => handleUpdateRow(p.id, 'sampleModel', e.target.value)}
                      className="w-full p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                    />
                  </td>
                  <td className="p-2.5 align-top">
                    <textarea
                      rows={3}
                      value={p.keyResults}
                      onChange={(e) => handleUpdateRow(p.id, 'keyResults', e.target.value)}
                      className="w-full p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                    />
                  </td>
                  <td className="p-2.5 align-top">
                    <textarea
                      rows={3}
                      value={p.limitations}
                      onChange={(e) => handleUpdateRow(p.id, 'limitations', e.target.value)}
                      className="w-full p-1.5 rounded border border-rose-200 dark:border-rose-900/60 bg-rose-50/30 dark:bg-rose-950/20 text-[11px] text-rose-900 dark:text-rose-200"
                    />
                  </td>
                  <td className="p-2.5 align-top">
                    <textarea
                      rows={3}
                      value={p.futureWork}
                      onChange={(e) => handleUpdateRow(p.id, 'futureWork', e.target.value)}
                      className="w-full p-1.5 rounded border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/30 dark:bg-emerald-950/20 text-[11px] text-emerald-900 dark:text-emerald-200"
                    />
                  </td>
                  <td className="p-2.5 align-top text-center">
                    <button
                      onClick={() => handleDeleteRow(p.id)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Synthesized Research Gap Box */}
        <div className="mt-6 p-6 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-600" />
              <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                Synthesized Research Gap & Novelty Statement
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-100 dark:bg-cyan-950 text-cyan-800 dark:text-cyan-300">
                Requires Researcher Verification
              </span>
              <button
                onClick={handleCopy}
                className="px-2.5 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1 hover:bg-slate-50"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Statement'}</span>
              </button>
            </div>
          </div>

          <textarea
            rows={5}
            value={synthesizedGap}
            onChange={(e) => setSynthesizedGap(e.target.value)}
            className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-serif"
          />

          {onExportGapToProject && (
            <div className="flex justify-end pt-2">
              <button
                onClick={() => onExportGapToProject(synthesizedGap)}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold flex items-center gap-2 shadow-sm transition"
              >
                <span>Export Gap Statement to Active Project</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
