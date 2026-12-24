import React, { useState } from 'react';
import {
  ShieldCheck,
  Search,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Sliders,
  HelpCircle,
  Sparkles,
  BarChart3,
  Percent,
  RefreshCw,
  BookOpen,
} from 'lucide-react';
import { OriginAnalysisResult, IntegrityCheckResult } from '../../types/writingStudioTypes';
import { StudioService } from '../../services/studioService';

interface OriginAndIntegrityViewProps {
  initialText?: string;
}

export const OriginAndIntegrityView: React.FC<OriginAndIntegrityViewProps> = ({ initialText = '' }) => {
  const [text, setText] = useState<string>(
    initialText ||
      `Liposomal doxorubicin is a pegylated stealth formulation engineered to overcome anthracycline-induced cardiotoxicity while enhancing tumor biodistribution via the enhanced permeability and retention (EPR) effect. In clinical trials, the encapsulation efficacy exceeds 90% using an active ammonium sulfate gradient method.`
  );
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [originResult, setOriginResult] = useState<OriginAnalysisResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAnalyze = async () => {
    if (!text.trim()) {
      setErrorMsg('Please enter text to analyze before running an audit.');
      return;
    }
    setErrorMsg(null);
    setIsAnalyzing(true);
    const res = await StudioService.analyzeOriginViaAPI(text);
    setOriginResult(res);
    setIsAnalyzing(false);
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12 max-w-5xl mx-auto">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 rounded-2xl border border-slate-800 shadow-md">
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 uppercase tracking-wider mb-1">
          <ShieldCheck className="w-4 h-4" />
          <span>Writing Origin & Academic Integrity Audit</span>
        </div>
        <h2 className="text-xl font-bold text-white font-serif">
          Stylometry, Structural Burstiness & Citation Consistency
        </h2>
        <p className="text-xs text-slate-300 mt-1">
          Analyze document stylometric patterns, clause variation, and evaluate scientific citation integrity.
        </p>
      </div>

      {/* Input Text Area */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-200">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            Document or Section Text for Stylometric Audit
          </span>
          <span className="text-xs text-slate-400 font-mono">
            {text.split(/\s+/).filter(Boolean).length} words
          </span>
        </div>

        <textarea
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste manuscript text, literature review, or student assignment to audit..."
          className="w-full p-3.5 text-xs font-mono text-slate-800 leading-relaxed border border-slate-300 rounded-xl focus:outline-hidden focus:border-blue-500 bg-slate-50/50"
        />

        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {errorMsg}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={handleAnalyze}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-blue-600/20 transition flex items-center gap-2 cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Auditing Stylometry...</span>
              </>
            ) : (
              <>
                <Search className="w-3.5 h-3.5" />
                <span>Run Origin & Integrity Analysis</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Results Dashboard */}
      {originResult && (
        <div className="space-y-6 animate-fade-in">
          {/* Main Probabilistic Indicators */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Human Likeness Score */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs text-center space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Stylistic Human Burstiness
              </span>
              <div className="text-3xl font-bold text-emerald-600 font-serif">
                {originResult.estimatedHumanProbability}%
              </div>
              <p className="text-[11px] text-slate-500">
                Measures variance in clause lengths and human-like natural cadences.
              </p>
            </div>

            {/* Pattern Predictability */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs text-center space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Formulaic Phrase Uniformity
              </span>
              <div className="text-3xl font-bold text-blue-600 font-serif">
                {originResult.uniformityScore}%
              </div>
              <p className="text-[11px] text-slate-500">
                Low uniformity indicates diverse paragraph sentence structures.
              </p>
            </div>

            {/* Confidence */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs text-center space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Confidence Rating
              </span>
              <div className="text-2xl font-bold text-slate-800 font-serif mt-1">
                {originResult.confidenceLevel}
              </div>
              <span className="inline-block px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                Peer-Review Calibrated
              </span>
            </div>
          </div>

          {/* Metric Breakdown Progress Bars */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Stylometric Variance & Complexity Signals
            </h3>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Sentence Length Variation (Burstiness)</span>
                  <span className="font-bold text-emerald-600">
                    {originResult.sentenceVariationScore}/100 (High Burstiness)
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${originResult.sentenceVariationScore}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Repetitive Connective Words (Cliché Index)</span>
                  <span className="font-bold text-blue-600">
                    {originResult.repetitiveLanguageScore}/100 (Clean & Varied)
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-blue-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${originResult.repetitiveLanguageScore}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Educational Notice Banner */}
          <div className="bg-amber-50 rounded-2xl p-5 border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold">Important Academic & Ethical Guidelines:</span>
              <p className="leading-relaxed text-[11px] text-amber-800">
                {originResult.disclaimerNotice}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
