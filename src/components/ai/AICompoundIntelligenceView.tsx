import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Search,
  Atom,
  Rotate3d,
  Layers,
  Activity,
  ShieldAlert,
  ShieldCheck,
  Zap,
  FlaskConical,
  Copy,
  Check,
  Download,
  Share2,
  Bookmark,
  ExternalLink,
  Info,
  ChevronRight,
  AlertTriangle,
  FileText,
  Sliders,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  RefreshCw,
  Camera,
  HeartPulse,
} from 'lucide-react';
import {
  AICompoundIntelligenceResult,
  AICompoundAnalysisMode,
  AIPharmacophoreFeature,
  AISARInsight,
  AIBioisostereSuggestion,
  ChemicalCompound,
  MedicineProduct,
} from '../../types';
import { Molecular3DViewer, Molecular3DStyle } from '../compounds/Molecular3DViewer';
import { ChemicalStructureViewer } from '../compounds/ChemicalStructureViewer';

interface AICompoundIntelligenceViewProps {
  initialQuery?: string;
  onNavigateToCompound?: (compoundName: string) => void;
  onNavigateToMedicine?: (medicineName: string) => void;
  onSaveResult?: (result: AICompoundIntelligenceResult) => void;
}

export const AICompoundIntelligenceView: React.FC<AICompoundIntelligenceViewProps> = ({
  initialQuery = '',
  onNavigateToCompound,
  onNavigateToMedicine,
  onSaveResult,
}) => {
  const [query, setQuery] = useState(initialQuery || 'Atorvastatin');
  const [analysisMode, setAnalysisMode] = useState<AICompoundAnalysisMode>('comprehensive');
  const [activeTab, setActiveTab] = useState<'sar' | 'targets' | 'admet' | '3d' | 'analogues'>('sar');
  const [structureViewMode, setStructureViewMode] = useState<'3d' | '2d'>('3d');
  const [molecularStyle, setMolecularStyle] = useState<Molecular3DStyle>('ballAndStick');

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AICompoundIntelligenceResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [presets, setPresets] = useState<Array<{ name: string; category: string; smiles: string; prompt: string }>>([]);

  const analysisContainerRef = useRef<HTMLDivElement>(null);

  // Load presets on mount
  useEffect(() => {
    fetch('/api/ai/compound-presets')
      .then((res) => res.json())
      .then((data) => {
        if (data.presets) setPresets(data.presets);
      })
      .catch(() => {
        // Fallback default presets
        setPresets([
          { name: 'Atorvastatin', category: 'Statin / HMG-CoA', smiles: '', prompt: 'Atorvastatin' },
          { name: 'Aspirin', category: 'COX-1/2 Inhibitor', smiles: '', prompt: 'Aspirin' },
          { name: 'Paracetamol', category: 'Analgesic', smiles: '', prompt: 'Paracetamol' },
          { name: 'Metformin', category: 'Biguanide / AMPK', smiles: '', prompt: 'Metformin' },
          { name: 'Sildenafil', category: 'PDE5 Inhibitor', smiles: '', prompt: 'Sildenafil' },
          { name: 'Curcumin', category: 'Natural Polyphenol', smiles: '', prompt: 'Curcumin' },
          { name: 'Remdesivir', category: 'Viral RdRp Inhibitor', smiles: '', prompt: 'Remdesivir' },
        ]);
      });

    // Execute initial query
    if (initialQuery || query) {
      executeAnalysis(initialQuery || query, 'comprehensive');
    }
  }, []);

  const executeAnalysis = async (searchQuery: string, mode: AICompoundAnalysisMode = analysisMode) => {
    if (!searchQuery.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ai/compound-intelligence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: searchQuery.trim(),
          mode,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to complete AI chemical analysis');
      }

      const data: AICompoundIntelligenceResult = await res.json();
      setResult(data);
    } catch (err: any) {
      console.error('AI Compound Analysis Error:', err);
      setError(err.message || 'An unexpected computational error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleExportJSON = () => {
    if (!result) return;
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(result, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `${result.detectedName.toLowerCase().replace(/\s+/g, '_')}_ai_sar_dossier.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div id="ai-compound-lab" className="max-w-7xl mx-auto space-y-6 pb-20 animate-fade-in select-none">
      {/* 1. Header Banner */}
      <div className="bg-radial from-slate-900 via-slate-900 to-slate-950 text-white rounded-2xl p-6 sm:p-8 border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="absolute -right-16 -top-16 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-16 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Molecular Intelligence & SAR Engine</span>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Gemini 3.7 Flash & Cheminformatics Model</span>
            </div>
          </div>

          <div className="max-w-3xl space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-serif">
              Compound Prediction, SAR & 3D Conformer Lab
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Detect active chemical moieties, predict biological target interactions, dissect Structure-Activity Relationships (SAR), 
              evaluate Lipinski ADMET & toxicology liabilities, and inspect interactive 3D spatial conformers.
            </p>
          </div>

          {/* Search Input Bar */}
          <div className="pt-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                executeAnalysis(query, analysisMode);
              }}
              className="flex flex-col sm:flex-row items-stretch gap-2 bg-slate-800/90 p-2 rounded-xl border border-slate-700/80 shadow-inner"
            >
              <div className="relative flex-1 flex items-center">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 shrink-0" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Enter chemical name, SMILES notation, formula, or biological prompt (e.g., 'Atorvastatin', 'CC(=O)OC1=CC=CC=C1C(=O)O')..."
                  className="w-full pl-10 pr-4 py-2.5 bg-transparent text-white placeholder-slate-400 text-xs sm:text-sm focus:outline-hidden"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={loading || !query.trim()}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-md shadow-emerald-600/30"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Analyzing Structure...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Predict & Dissect SAR</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Quick Presets Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pt-1 pb-1 scrollbar-thin">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
              Quick Benchmarks:
            </span>
            {presets.map((p, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setQuery(p.prompt);
                  executeAnalysis(p.prompt, analysisMode);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 text-xs whitespace-nowrap transition flex items-center gap-1.5"
              >
                <Atom className="w-3 h-3 text-emerald-400" />
                <span>{p.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Error Display */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          <div>
            <span className="font-bold">Analysis Warning: </span>
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* 3. Main Analysis Output Dashboard */}
      {result && (
        <div ref={analysisContainerRef} className="space-y-6">
          {/* Header Summary & Identity Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1.5">
                  <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                    {result.chemicalClass}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-800">
                    {result.pharmacologicalClass}
                  </span>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    MW: {result.molecularWeight.toFixed(2)} g/mol
                  </span>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    Formula: {result.molecularFormula}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-serif">
                  {result.detectedName}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5 select-all">
                  IUPAC: {result.iupacName}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => handleCopy(result.canonicalSmiles, 'smiles')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 transition flex items-center gap-1.5"
                  title="Copy SMILES String"
                >
                  {copiedField === 'smiles' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedField === 'smiles' ? 'SMILES Copied' : 'Copy SMILES'}</span>
                </button>

                <button
                  onClick={handleExportJSON}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 transition flex items-center gap-1.5"
                  title="Download full SAR and ADMET report as JSON"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Dossier</span>
                </button>

                {onSaveResult && (
                  <button
                    onClick={() => onSaveResult(result)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 transition flex items-center gap-1.5"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>Save to Library</span>
                  </button>
                )}
              </div>
            </div>

            {/* Summary Monograph Paragraph */}
            <div className="space-y-3">
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {result.summaryDescription}
              </p>

              {/* Canonical SMILES Box */}
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Canonical SMILES Representation
                  </span>
                  <span className="font-mono text-xs text-slate-800 dark:text-slate-200 truncate block select-all">
                    {result.canonicalSmiles}
                  </span>
                </div>
                <button
                  onClick={() => handleCopy(result.canonicalSmiles, 'smiles-btn')}
                  className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
                >
                  {copiedField === 'smiles-btn' ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* 4. Dual Structure & 3D Conformer Illustration Stage */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Rotate3d className="w-4 h-4 text-emerald-600" />
                  <span>3D Conformer & Molecular Architecture Illustration</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Interact with real-time 3D spatial conformation, rotate, zoom, and toggle structural display styles.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* 2D vs 3D Toggle */}
                <div className="inline-flex rounded-lg p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                  <button
                    onClick={() => setStructureViewMode('3d')}
                    className={`px-3 py-1 rounded-md font-semibold transition ${
                      structureViewMode === '3d'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    3D Conformer
                  </button>
                  <button
                    onClick={() => setStructureViewMode('2d')}
                    className={`px-3 py-1 rounded-md font-semibold transition ${
                      structureViewMode === '2d'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    2D Skeletal
                  </button>
                </div>
              </div>
            </div>

            {/* Viewer Component */}
            {structureViewMode === '3d' ? (
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950">
                <Molecular3DViewer
                  compoundId={result.detectedName.toLowerCase().replace(/\s+/g, '-')}
                  preferredName={result.detectedName}
                  smiles={result.canonicalSmiles}
                  formula={result.molecularFormula}
                  molecularWeight={result.molecularWeight}
                  height={380}
                  showControls={true}
                  initialStyle={molecularStyle}
                />
              </div>
            ) : (
              <div className="rounded-xl p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <ChemicalStructureViewer
                  smiles={result.canonicalSmiles}
                  compoundName={result.detectedName}
                  molecularFormula={result.molecularFormula}
                  molecularWeight={result.molecularWeight}
                  interactive={true}
                  compact={false}
                />
              </div>
            )}
          </div>

          {/* 5. Analysis Tabs Navigation */}
          <div className="flex border-b border-slate-200 dark:border-slate-800 overflow-x-auto gap-1 bg-white dark:bg-slate-900 p-1.5 rounded-xl">
            {[
              { id: 'sar', label: 'SAR & Pharmacophore Matrix', icon: Atom },
              { id: 'targets', label: 'Targets & Mechanism Cascade', icon: Activity },
              { id: 'admet', label: 'ADMET & Toxicology Dashboard', icon: HeartPulse },
              { id: 'analogues', label: 'Bioisosteres & Analogues', icon: FlaskConical },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: SAR & PHARMACOPHORE MATRIX */}
          {activeTab === 'sar' && (
            <div className="space-y-6 animate-fade-in">
              {/* Pharmacophore Features */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Atom className="w-4 h-4 text-emerald-600" />
                    <span>Identified Pharmacophore Features ({result.pharmacophoreFeatures.length})</span>
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {result.pharmacophoreFeatures.map((feat) => (
                    <div
                      key={feat.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="px-2 py-0.5 rounded text-[10px] font-bold uppercase text-white shadow-2xs"
                          style={{ backgroundColor: feat.color || '#10B981' }}
                        >
                          {feat.type}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            feat.importance === 'Essential'
                              ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                              : feat.importance === 'Selectivity-Determining'
                              ? 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                              : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {feat.importance}
                        </span>
                      </div>
                      <div className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
                        {feat.chemicalGroup}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {feat.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Detailed Structure-Activity Relationship (SAR) Table */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-emerald-600" />
                    <span>Structure-Activity Relationship (SAR) Dissection</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Systematic evaluation of substituent modifications, steric boundaries, and potency/selectivity implications.
                  </p>
                </div>

                <div className="space-y-3">
                  {result.sarInsights.map((sar) => (
                    <div
                      key={sar.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                          {sar.structuralRegion}
                        </span>
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                            sar.effectOnPotency === 'Crucial for Potency'
                              ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                              : sar.effectOnPotency === 'Increases Potency'
                              ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {sar.effectOnPotency}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                          <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                            Functional Role & Target Binding
                          </span>
                          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                            {sar.functionalRole}
                          </p>
                        </div>

                        <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                          <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                            Modification Effect & Potency Delta
                          </span>
                          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                            {sar.modificationEffect}
                          </p>
                        </div>
                      </div>

                      {sar.leadOptimizationTip && (
                        <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
                          <Zap className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold">Medicinal Chemistry Tip: </span>
                            <span>{sar.leadOptimizationTip}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: TARGETS & MECHANISM CASCADE */}
          {activeTab === 'targets' && (
            <div className="space-y-6 animate-fade-in">
              {/* Mechanism of Action */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-600" />
                  <span>Molecular Mechanism of Action</span>
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {result.mechanismOfAction}
                </p>

                {result.cascadeDiagramDescription && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                      Biological Signaling Cascade
                    </span>
                    <p className="text-xs font-mono text-emerald-700 dark:text-emerald-300 leading-relaxed">
                      {result.cascadeDiagramDescription}
                    </p>
                  </div>
                )}
              </div>

              {/* Targets List */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Zap className="w-4 h-4 text-blue-600" />
                  <span>Biological Targets & Affinities ({result.biologicalTargets.length})</span>
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {result.biologicalTargets.map((tgt, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">{tgt.name}</h4>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300">
                          {tgt.effect}
                        </span>
                      </div>
                      <div className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        {tgt.affinity}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {tgt.therapeuticImpact}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Indications */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Therapeutic & Clinical Indications
                </h3>
                <div className="flex flex-wrap gap-2">
                  {result.therapeuticIndications.map((ind, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300"
                    >
                      {ind}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ADMET & TOXICOLOGY DASHBOARD */}
          {activeTab === 'admet' && (
            <div className="space-y-6 animate-fade-in">
              {/* Lipinski Rule of 5 Matrix */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Lipinski Rule of 5 & Oral Drug-Likeness</span>
                  </h3>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      result.admetPrediction.lipinskiRuleOf5.isCompliant
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300'
                    }`}
                  >
                    {result.admetPrediction.lipinskiRuleOf5.isCompliant ? 'Lipinski Compliant' : 'Marginal Lipinski (Violations)'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Molecular Wt.</span>
                    <span className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                      {result.admetPrediction.lipinskiRuleOf5.molecularWeight} g/mol
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">Limit ≤ 500</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">LogP</span>
                    <span className="text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400">
                      {result.admetPrediction.lipinskiRuleOf5.logP}
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">Limit ≤ 5.0</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">H-Bond Donors</span>
                    <span className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                      {result.admetPrediction.lipinskiRuleOf5.hBondDonors}
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">Limit ≤ 5</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">H-Bond Acceptors</span>
                    <span className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                      {result.admetPrediction.lipinskiRuleOf5.hBondAcceptors}
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">Limit ≤ 10</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Rotatable Bonds</span>
                    <span className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                      {result.admetPrediction.lipinskiRuleOf5.rotatableBonds}
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">Veber ≤ 10</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">TPSA</span>
                    <span className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                      {result.admetPrediction.lipinskiRuleOf5.tpsa} Å²
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">Target &lt; 140 Å²</span>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {result.admetPrediction.lipinskiRuleOf5.assessment}
                </p>
              </div>

              {/* Toxicology & Safety Liabilities */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                  <span>Toxicology & Safety Hazard Predictions</span>
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* hERG Cardiotoxicity */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">hERG Cardiotoxicity</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          result.admetPrediction.toxicologyGauges.hergCardiotoxicity.riskLevel === 'Low'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        }`}
                      >
                        {result.admetPrediction.toxicologyGauges.hergCardiotoxicity.riskLevel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {result.admetPrediction.toxicologyGauges.hergCardiotoxicity.notes}
                    </p>
                  </div>

                  {/* Ames Mutagenicity */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Ames Genotoxicity</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          result.admetPrediction.toxicologyGauges.amesMutagenicity.riskLevel.includes('Negative')
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        }`}
                      >
                        {result.admetPrediction.toxicologyGauges.amesMutagenicity.riskLevel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {result.admetPrediction.toxicologyGauges.amesMutagenicity.notes}
                    </p>
                  </div>

                  {/* Hepatotoxicity */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Hepatotoxicity Risk</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          result.admetPrediction.toxicologyGauges.hepatotoxicityRisk.riskLevel === 'Low'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : result.admetPrediction.toxicologyGauges.hepatotoxicityRisk.riskLevel === 'Moderate'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        }`}
                      >
                        {result.admetPrediction.toxicologyGauges.hepatotoxicityRisk.riskLevel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {result.admetPrediction.toxicologyGauges.hepatotoxicityRisk.notes}
                    </p>
                  </div>
                </div>
              </div>

              {/* Pharmacokinetics & Metabolism */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Pharmacokinetics & Clearance Pathways
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">CYP Enzymes</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {result.admetPrediction.metabolismAndClearance.primaryCypEnzymes.join(', ')}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Clearance Route</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {result.admetPrediction.metabolismAndClearance.clearanceRoute}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Predicted Half-Life</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {result.admetPrediction.metabolismAndClearance.predictedHalfLife}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Blood-Brain Barrier</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {result.admetPrediction.absorptionAndBioavailability.bloodBrainBarrier.permeability}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: BIOISOSTERES & ANALOGUES */}
          {activeTab === 'analogues' && (
            <div className="space-y-6 animate-fade-in">
              {/* Bioisostere Suggestions */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <FlaskConical className="w-4 h-4 text-emerald-600" />
                    <span>Bioisosteric Optimization Suggestions</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Computational recommendations for isosteric replacements to enhance potency, metabolic stability, or permeability.
                  </p>
                </div>

                <div className="space-y-3">
                  {result.bioisostereSuggestions.map((bio, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-bold text-xs sm:text-sm">
                          <span className="text-rose-600 dark:text-rose-400">{bio.originalGroup}</span>
                          <span className="text-slate-400">→</span>
                          <span className="text-emerald-600 dark:text-emerald-400">{bio.bioisostericReplacement}</span>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                          Synthetic: {bio.syntheticFeasibility}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {bio.predictedAdvantage}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recommended Structural Analogues */}
              {result.recommendedAnalogues && result.recommendedAnalogues.length > 0 && (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-3">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Related Clinical & Structural Analogues
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {result.recommendedAnalogues.map((analogue, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-1"
                      >
                        <h4 className="font-bold text-xs text-slate-900 dark:text-slate-100">{analogue.name}</h4>
                        <p className="text-xs text-slate-600 dark:text-slate-400">{analogue.rationale}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
