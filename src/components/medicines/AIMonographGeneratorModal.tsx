import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Search,
  CheckCircle2,
  AlertTriangle,
  Pill,
  BookOpen,
  ShieldAlert,
  Activity,
  Layers,
  ArrowRight,
  Download,
  Check,
} from 'lucide-react';
import { MedicineProduct } from '../../types';

interface AIMonographGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMedicineSaved: (medicine: MedicineProduct) => void;
  onSelectMedicine?: (medicine: MedicineProduct) => void;
}

const PRESET_QUERIES = [
  { name: 'Tirzepatide (Mounjaro / Zepbound)', class: 'Endocrine & Metabolic', indication: 'Type 2 Diabetes & Obesity' },
  { name: 'Baricitinib (Olumiant)', class: 'Immunology & Rheumatology', indication: 'Severe Alopecia Areata & Rheumatoid Arthritis' },
  { name: 'Trastuzumab Deruxtecan (Enhertu)', class: 'Oncology', indication: 'HER2-Positive & HER2-Low Metastatic Breast Cancer' },
  { name: 'Ruxolitinib (Jakafi)', class: 'Hematology & Oncology', indication: 'Myelofibrosis & Polycythemia Vera' },
  { name: 'Paxlovid (Nirmatrelvir / Ritonavir)', class: 'Infectious Disease', indication: 'Mild-to-Moderate COVID-19 in High-Risk Patients' },
  { name: 'Sotagliflozin (Inpefa)', class: 'Cardiovascular & Renal', indication: 'Heart Failure across LVEF Spectrum' },
];

export const AIMonographGeneratorModal: React.FC<AIMonographGeneratorModalProps> = ({
  isOpen,
  onClose,
  onMedicineSaved,
  onSelectMedicine,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [therapeuticClassHint, setTherapeuticClassHint] = useState('');
  const [indicationHint, setIndicationHint] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState(0);
  const [generatedResult, setGeneratedResult] = useState<{
    medicine: MedicineProduct;
    clinicalSummary: string;
    sourceAttribution: string;
    modelUsed: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'pk' | 'safety' | 'ddi'>('overview');
  const [isSaved, setIsSaved] = useState(false);

  if (!isOpen) return null;

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsGenerating(true);
    setGenerationStep(1);
    setErrorMsg(null);
    setGeneratedResult(null);
    setIsSaved(false);

    const stepInterval = setInterval(() => {
      setGenerationStep((prev) => (prev < 4 ? prev + 1 : prev));
    }, 700);

    try {
      const response = await fetch('/api/ai/generate-monograph', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          medicineQuery: searchQuery.trim(),
          therapeuticClassHint: therapeuticClassHint.trim() || undefined,
          indicationHint: indicationHint.trim() || undefined,
        }),
      });

      clearInterval(stepInterval);
      setGenerationStep(4);

      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}`);
      }

      const data = await response.json();
      if (!data.medicine) {
        throw new Error('Invalid response structure from clinical monograph generator.');
      }

      setGeneratedResult(data);
    } catch (err: any) {
      clearInterval(stepInterval);
      console.error('Monograph generation failed:', err);
      setErrorMsg(err.message || 'Failed to generate clinical monograph. Please retry.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApplyPreset = (preset: typeof PRESET_QUERIES[0]) => {
    setSearchQuery(preset.name);
    setTherapeuticClassHint(preset.class);
    setIndicationHint(preset.indication);
  };

  const handleSaveToDatabase = () => {
    if (!generatedResult?.medicine) return;
    onMedicineSaved(generatedResult.medicine);
    setIsSaved(true);
  };

  const handleViewFullMonograph = () => {
    if (!generatedResult?.medicine) return;
    if (!isSaved) {
      onMedicineSaved(generatedResult.medicine);
    }
    if (onSelectMedicine) {
      onSelectMedicine(generatedResult.medicine);
    }
    onClose();
  };

  const handleExportJSON = () => {
    if (!generatedResult?.medicine) return;
    const blob = new Blob([JSON.stringify(generatedResult.medicine, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${generatedResult.medicine.genericName.toLowerCase().replace(/[^a-z0-9]/g, '_')}_monograph.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/70 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/20 text-blue-300 border border-blue-400/30 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-tight">AI Clinical Monograph Studio</h2>
                <span className="text-[10px] font-mono text-cyan-400 border border-cyan-500/30 px-1.5 py-0.2 rounded">
                  Gemini 3.8 Flash
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Generate FDA/EMA-standard pharmacological dossiers on-demand for any global medicine or drug candidate
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Query Input Section */}
          <form onSubmit={handleGenerate} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Medicine Name or Active Pharmaceutical Ingredient (API) *
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  placeholder="e.g. Tirzepatide, Paxlovid, Baricitinib, Enhertu, Remdesivir, Sotagliflozin..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                />
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Therapeutic Class Hint (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Endocrine, Oncology, Cardiovascular, Antibacterial..."
                  value={therapeuticClassHint}
                  onChange={(e) => setTherapeuticClassHint(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Primary Clinical Indication Hint (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Type 2 Diabetes, Heart Failure, Alopecia Areata..."
                  value={indicationHint}
                  onChange={(e) => setIndicationHint(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400"
                />
              </div>
            </div>

            {/* Quick Preset Buttons */}
            <div>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1.5">
                Quick High-Yield Presets:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_QUERIES.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => handleApplyPreset(p)}
                    className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-900/30 text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-300 border border-slate-200 dark:border-slate-700 transition"
                  >
                    {p.name.split(' (')[0]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] text-slate-400">
                Includes pharmacokinetics, CYP metabolism, black-box warnings, and DDIs
              </span>
              <button
                type="submit"
                disabled={isGenerating || !searchQuery.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-md transition cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Generating Monograph...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-blue-200" />
                    <span>Generate Clinical Monograph</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Generation Progress Stepper */}
          {isGenerating && (
            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>Clinical Pharmacopoeia Synthesis in Progress</span>
                <span className="font-mono text-blue-600 dark:text-blue-400">
                  Step {generationStep} of 4
                </span>
              </div>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-blue-600 h-full transition-all duration-300"
                  style={{ width: `${(generationStep / 4) * 100}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                {generationStep === 1 && 'Querying chemical structure, ATC classification, and target receptor...'}
                {generationStep === 2 && 'Computing pharmacokinetics (absorption, bioavailability, Vd, CYP450 metabolism)...'}
                {generationStep === 3 && 'Evaluating drug-drug interactions, contraindications, and black-box alerts...'}
                {generationStep === 4 && 'Assembling comprehensive clinical dossier and formulation guidelines...'}
              </div>
            </div>
          )}

          {/* Error Message */}
          {errorMsg && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Generated Result Preview */}
          {generatedResult && (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900 shadow-sm space-y-4 p-5">
              {/* Header Details */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono mb-1">
                    <span>{generatedResult.medicine.drugClass}</span>
                    <span>·</span>
                    <span>ATC: {generatedResult.medicine.atcCode}</span>
                    <span>·</span>
                    <span>{generatedResult.medicine.prescriptionStatus}</span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    {generatedResult.medicine.genericName}
                  </h3>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Brand Names: {generatedResult.medicine.brandNames.join(', ')}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExportJSON}
                    className="p-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition flex items-center gap-1.5"
                    title="Export JSON Monograph"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JSON</span>
                  </button>
                  <button
                    onClick={handleSaveToDatabase}
                    disabled={isSaved}
                    className={`px-3.5 py-2 text-xs font-bold rounded-lg transition flex items-center gap-1.5 ${
                      isSaved
                        ? 'bg-emerald-600 text-white'
                        : 'bg-blue-600 hover:bg-blue-500 text-white shadow-xs'
                    }`}
                  >
                    {isSaved ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Saved to Database</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Save to Database</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={handleViewFullMonograph}
                    className="px-3.5 py-2 text-xs font-bold rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white transition flex items-center gap-1.5"
                  >
                    <span>Open Monograph</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex items-center gap-1 border-b border-slate-100 dark:border-slate-800 pb-2 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    activeTab === 'overview'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Overview & Indications
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('pk')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    activeTab === 'pk'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Pharmacokinetics & Metabolism
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('safety')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    activeTab === 'safety'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Warnings & Safety
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('ddi')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    activeTab === 'ddi'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Drug Interactions ({generatedResult.medicine.drugInteractions?.length || 0})
                </button>
              </div>

              {/* Tab Content Viewport */}
              <div className="text-xs space-y-4">
                {activeTab === 'overview' && (
                  <div className="space-y-3">
                    <div>
                      <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] mb-1">
                        Mechanism of Action
                      </h4>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                        {generatedResult.medicine.mechanismOfAction}
                      </p>
                    </div>

                    <div>
                      <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] mb-1">
                        Pharmacodynamics & Clinical Benefits
                      </h4>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {generatedResult.medicine.pharmacodynamics}
                      </p>
                    </div>

                    <div>
                      <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] mb-1">
                        Approved Clinical Indications
                      </h4>
                      <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                        {generatedResult.medicine.approvedIndications.map((ind, i) => (
                          <li key={i}>{ind}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {activeTab === 'pk' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 uppercase block">Bioavailability</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {generatedResult.medicine.pharmacokinetics.bioavailability}
                        </span>
                      </div>
                      <div className="p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 uppercase block">Half-Life</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {generatedResult.medicine.pharmacokinetics.halfLife}
                        </span>
                      </div>
                      <div className="p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 uppercase block">Protein Binding</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {generatedResult.medicine.pharmacokinetics.proteinBinding}
                        </span>
                      </div>
                      <div className="p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-400 uppercase block">CYP Enzymes</span>
                        <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                          {generatedResult.medicine.pharmacokinetics.cypEnzymes?.join(', ') || 'Non-CYP mediated'}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white text-[11px] block">Absorption:</span>
                        <p className="text-slate-600 dark:text-slate-300">{generatedResult.medicine.pharmacokinetics.absorption}</p>
                      </div>
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white text-[11px] block">Metabolism:</span>
                        <p className="text-slate-600 dark:text-slate-300">{generatedResult.medicine.pharmacokinetics.metabolism}</p>
                      </div>
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white text-[11px] block">Elimination:</span>
                        <p className="text-slate-600 dark:text-slate-300">{generatedResult.medicine.pharmacokinetics.elimination}</p>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'safety' && (
                  <div className="space-y-3">
                    {generatedResult.medicine.warningsAndPrecautions && generatedResult.medicine.warningsAndPrecautions.length > 0 && (
                      <div>
                        <h4 className="font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider text-[11px] mb-1.5 flex items-center gap-1.5">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Warnings & Boxed Alerts</span>
                        </h4>
                        <div className="space-y-1.5">
                          {generatedResult.medicine.warningsAndPrecautions.map((warn, i) => (
                            <div key={i} className="p-2.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg text-amber-950 dark:text-amber-200 text-xs">
                              {warn}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <h4 className="font-bold text-red-700 dark:text-red-400 uppercase tracking-wider text-[11px] mb-1">
                        Contraindications
                      </h4>
                      <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                        {generatedResult.medicine.contraindications.map((contra, i) => (
                          <li key={i}>{contra}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {activeTab === 'ddi' && (
                  <div className="space-y-2">
                    {generatedResult.medicine.drugInteractions && generatedResult.medicine.drugInteractions.length > 0 ? (
                      generatedResult.medicine.drugInteractions.map((ddi, i) => (
                        <div key={i} className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900 dark:text-white">{ddi.drugName}</span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                ddi.severity === 'Contraindicated'
                                  ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                                  : ddi.severity === 'Major'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                  : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                              }`}
                            >
                              {ddi.severity}
                            </span>
                          </div>
                          <p className="text-slate-700 dark:text-slate-300 text-[11px]">{ddi.effect}</p>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium pt-1 border-t border-slate-200 dark:border-slate-700">
                            Management: {ddi.clinicalManagement}
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-slate-500 italic">No significant drug interactions recorded.</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
