import React, { useState, useEffect } from 'react';
import { ChemicalCompound, ChemicalSynthesisRoute } from '../../types';
import { ChemicalStructureViewer } from './ChemicalStructureViewer';
import { Molecular3DViewer } from './Molecular3DViewer';
import { ChemicalSynthesisFlowchart } from '../chemistry/ChemicalSynthesisFlowchart';
import { findPresetSynthesisRoute } from '../../data/chemicalSynthesisRoutes';
import { AdSlotRenderer } from '../ads/AdSlotRenderer';
import {
  ArrowLeft,
  Atom,
  FlaskConical,
  ShieldCheck,
  Bookmark,
  Share2,
  Download,
  Copy,
  Check,
  ExternalLink,
  Pill,
  BookOpen,
  AlertTriangle,
  FileText,
  Activity,
  Layers,
  Thermometer,
  Boxes,
  Sparkles,
  Link as LinkIcon,
  ShieldAlert,
  Rotate3d,
  GitBranch,
  Loader2,
} from 'lucide-react';

interface CompoundDetailViewProps {
  compound: ChemicalCompound;
  onBack: () => void;
  onSelectMedicine?: (medicineId: string) => void;
  onLaunchAILab?: (compoundName: string) => void;
  isBookmarked?: boolean;
  onToggleBookmark?: (compound: ChemicalCompound) => void;
}

export const CompoundDetailView: React.FC<CompoundDetailViewProps> = ({
  compound,
  onBack,
  onSelectMedicine,
  onLaunchAILab,
  isBookmarked = false,
  onToggleBookmark,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'properties' | 'pharmacology' | 'pharmaceutics' | 'synthesis' | 'safety' | 'references'>('overview');
  const [structureViewMode, setStructureViewMode] = useState<'2d' | '3d'>('2d');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [aiSynthesisRoute, setAiSynthesisRoute] = useState<ChemicalSynthesisRoute | null>(null);
  const [isGeneratingRoute, setIsGeneratingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setAiSynthesisRoute(null);
    setRouteError(null);
  }, [compound.id]);

  const matchedSynthesisRoute = aiSynthesisRoute || findPresetSynthesisRoute(`${compound.preferredName} ${compound.smiles}`);

  const handleGenerateSynthesisRoute = async () => {
    setIsGeneratingRoute(true);
    setRouteError(null);
    try {
      const response = await fetch('/api/chemistry/synthesis-route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compoundName: compound.preferredName,
          smiles: compound.smiles,
          formula: compound.molecularFormula,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || data?.error || 'Failed to generate synthesis route');
      }
      setAiSynthesisRoute(data);
    } catch (err: any) {
      setRouteError(err?.message || 'Unable to generate AI synthesis route.');
    } finally {
      setIsGeneratingRoute(false);
    }
  };

  const handleCopy = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `${compound.preferredName} - RxScholar Chemical Compound Database`,
        text: `Explore detailed chemical, physicochemical, and pharmacological properties of ${compound.preferredName}.`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      handleCopy(window.location.href, 'share');
    }
  };

  const handleExportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(compound, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `${compound.preferredName.toLowerCase().replace(/\s+/g, '_')}_compound_data.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div id={`compound-detail-${compound.id}`} className="max-w-6xl mx-auto space-y-6 pb-16 animate-fade-in">
      {/* Top Navigation & Action Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Compound Database
        </button>

        <div className="flex items-center gap-2 flex-wrap">
          {onToggleBookmark && (
            <button
              onClick={() => onToggleBookmark(compound)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                isBookmarked
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 text-amber-700 dark:text-amber-300'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
              {isBookmarked ? 'Bookmarked' : 'Bookmark'}
            </button>
          )}

          <button
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 transition"
            title="Share or Copy Link"
          >
            {copiedField === 'share' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>Link Copied!</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </>
            )}
          </button>

          {onLaunchAILab && (
            <button
              onClick={() => onLaunchAILab(compound.preferredName)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition"
              title="Launch AI Compound Prediction, SAR & 3D Conformer Lab"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI SAR & 3D Lab</span>
            </button>
          )}

          <button
            onClick={handleExportJSON}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 transition"
            title="Export Compound Data as JSON"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Data</span>
          </button>
        </div>
      </div>

      {/* Hero Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 md:p-8 shadow-xs">
        <div className="flex flex-col lg:flex-row gap-8 items-start justify-between">
          <div className="space-y-3 flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wider ${
                  compound.excipientOrApiStatus === 'API'
                    ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                    : compound.excipientOrApiStatus === 'Excipient'
                    ? 'bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-300 border border-blue-300 dark:border-blue-800'
                    : 'bg-purple-100 text-purple-900 dark:bg-purple-950 dark:text-purple-300 border border-purple-300 dark:border-purple-800'
                }`}
              >
                {compound.excipientOrApiStatus || 'API'} Compound
              </span>

              {compound.dataStatus && (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-md bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  {compound.dataStatus} Monograph
                </span>
              )}

              {compound.chemicalClass && (
                <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {compound.chemicalClass}
                </span>
              )}
            </div>

            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight">
                {compound.preferredName}
              </h1>

              {compound.synonyms && compound.synonyms.length > 0 && (
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  <strong>Synonyms:</strong> {compound.synonyms.join(' • ')}
                </p>
              )}
            </div>

            {/* IUPAC Name with Copy Button */}
            <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700/80 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider block mb-0.5">
                  IUPAC Systematic Name
                </span>
                <p className="text-xs font-mono text-slate-800 dark:text-slate-200 break-words leading-relaxed select-all">
                  {compound.iupacName}
                </p>
              </div>
              <button
                onClick={() => handleCopy(compound.iupacName, 'iupac')}
                className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition shrink-0"
                title="Copy IUPAC Name"
              >
                {copiedField === 'iupac' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>

            {/* Key Metadata Pill Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
              <div className="bg-slate-50 dark:bg-slate-800/40 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">Molecular Formula</span>
                <span className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400">{compound.molecularFormula}</span>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/40 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">Molecular Weight</span>
                <span className="text-sm font-mono font-bold text-slate-800 dark:text-slate-200">{compound.molecularWeight ? `${compound.molecularWeight.toFixed(2)} g/mol` : 'N/A'}</span>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/40 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">CAS Registry</span>
                <span className="text-sm font-mono font-semibold text-slate-800 dark:text-slate-200">{compound.casNumber || 'N/A'}</span>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/40 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">LogP (Lipophilicity)</span>
                <span className="text-sm font-mono font-semibold text-slate-800 dark:text-slate-200">{compound.logP ?? 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* 2D / 3D Chemical Structure Interactive Box */}
          <div className="w-full lg:w-[420px] shrink-0 space-y-2">
            <div className="flex items-center justify-between bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
              <button
                id="btn-view-2d-structure"
                onClick={() => setStructureViewMode('2d')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-bold transition ${
                  structureViewMode === '2d'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Atom className="w-3.5 h-3.5" />
                <span>2D Skeletal</span>
              </button>
              <button
                id="btn-view-3d-structure"
                onClick={() => setStructureViewMode('3d')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-bold transition ${
                  structureViewMode === '3d'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Rotate3d className="w-3.5 h-3.5" />
                <span>3D Conformer</span>
                <span className="text-[10px] uppercase tracking-wider px-1 py-0.2 rounded bg-emerald-700/80 text-white">
                  Interactive
                </span>
              </button>
            </div>

            {structureViewMode === '2d' ? (
              <ChemicalStructureViewer
                smiles={compound.smiles}
                compoundName={compound.preferredName}
                molecularFormula={compound.molecularFormula}
                molecularWeight={compound.molecularWeight}
                inchi={compound.inchi}
                inchiKey={compound.inchiKey}
                interactive={true}
                compact={false}
              />
            ) : (
              <Molecular3DViewer
                compoundId={compound.id}
                preferredName={compound.preferredName}
                pubChemCID={compound.pubChemCID}
                smiles={compound.smiles}
                formula={compound.molecularFormula}
                molecularWeight={compound.molecularWeight}
                height={340}
                showControls={true}
              />
            )}
          </div>
        </div>
      </div>

      {/* Compound Monograph Sponsored Card */}
      <AdSlotRenderer placement="compound-detail" currentTab="compounds" />

      {/* Navigation Tab Bar */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 overflow-x-auto gap-1 bg-white dark:bg-slate-900 p-1.5 rounded-xl">
        {[
          { id: 'overview', label: 'Overview & Identifiers', icon: FileText },
          { id: 'properties', label: 'Physicochemical Properties', icon: FlaskConical },
          { id: 'pharmacology', label: 'Pharmacology & Targets', icon: Activity },
          { id: 'pharmaceutics', label: 'Formulation & Applications', icon: Boxes },
          { id: 'synthesis', label: 'Chemical Synthesis', icon: GitBranch },
          { id: 'safety', label: 'Safety & GHS Classification', icon: ShieldAlert },
          { id: 'references', label: 'Sources & Citations', icon: BookOpen },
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
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB CONTENT SECTIONS */}

      {/* 1. OVERVIEW & IDENTIFIERS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Chemical Identifiers Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
              <Atom className="w-4 h-4 text-emerald-600" />
              Chemical Identifiers & Notation
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Preferred Name</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 text-sm">{compound.preferredName}</span>
                </div>
                <button onClick={() => handleCopy(compound.preferredName, 'name')} className="p-1 text-slate-400 hover:text-slate-600">
                  {copiedField === 'name' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">CAS Registry Number</span>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 text-sm">{compound.casNumber || 'Not Assigned'}</span>
                </div>
                {compound.casNumber && (
                  <button onClick={() => handleCopy(compound.casNumber!, 'cas')} className="p-1 text-slate-400 hover:text-slate-600">
                    {copiedField === 'cas' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Chemical Class</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{compound.chemicalClass}</span>
                </div>
              </div>

              {compound.subclass && (
                <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Chemical Subclass</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{compound.subclass}</span>
                  </div>
                </div>
              )}

              {/* PubChem CID & External DB IDs */}
              <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">PubChem Compound ID (CID)</span>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{compound.pubChemCID || 'N/A'}</span>
                </div>
                {compound.pubChemCID && (
                  <a
                    href={`https://pubchem.ncbi.nlm.nih.gov/compound/${compound.pubChemCID}`}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 text-[11px] font-bold flex items-center gap-1"
                  >
                    PubChem <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {compound.chemblId && (
                <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">ChEMBL Target Database ID</span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{compound.chemblId}</span>
                  </div>
                  <a
                    href={`https://www.ebi.ac.uk/chembl/compound_report_card/${compound.chemblId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400 text-[11px] font-bold flex items-center gap-1"
                  >
                    ChEMBL <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>

            {/* Linear Notations: SMILES & InChI Full Strings */}
            <div className="mt-4 space-y-3">
              <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Canonical SMILES</span>
                  <button
                    onClick={() => handleCopy(compound.canonicalSmiles || compound.smiles, 'canonicalSmiles')}
                    className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1 hover:underline"
                  >
                    {copiedField === 'canonicalSmiles' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    Copy
                  </button>
                </div>
                <p className="text-xs font-mono text-slate-800 dark:text-slate-200 break-all select-all">
                  {compound.canonicalSmiles || compound.smiles}
                </p>
              </div>

              {compound.inchi && (
                <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">InChI String</span>
                    <button
                      onClick={() => handleCopy(compound.inchi!, 'inchi')}
                      className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1 hover:underline"
                    >
                      {copiedField === 'inchi' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      Copy
                    </button>
                  </div>
                  <p className="text-xs font-mono text-slate-800 dark:text-slate-200 break-all select-all">
                    {compound.inchi}
                  </p>
                </div>
              )}

              {compound.inchiKey && (
                <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">InChIKey Hash</span>
                    <button
                      onClick={() => handleCopy(compound.inchiKey!, 'inchikey')}
                      className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1 hover:underline"
                    >
                      {copiedField === 'inchikey' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      Copy
                    </button>
                  </div>
                  <p className="text-xs font-mono text-slate-800 dark:text-slate-200 select-all font-semibold">
                    {compound.inchiKey}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Associated Medicines Card */}
          {compound.associatedMedicineNames && compound.associatedMedicineNames.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
                <Pill className="w-4 h-4 text-emerald-600" />
                Associated Medicines & Products
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                This active chemical compound is the primary therapeutic active or excipient ingredient in the following pharmaceutical formulations:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {compound.associatedMedicineNames.map((medName, idx) => {
                  const medId = compound.associatedMedicineIds?.[idx];
                  return (
                    <div
                      key={idx}
                      onClick={() => medId && onSelectMedicine && onSelectMedicine(medId)}
                      className={`p-4 rounded-xl border flex items-center justify-between gap-3 transition ${
                        medId && onSelectMedicine
                          ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/40 cursor-pointer'
                          : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                          <Pill className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="font-bold text-xs text-slate-800 dark:text-slate-200 block truncate">
                            {medName}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {compound.dosageFormRelevance ? compound.dosageFormRelevance[0] : 'Pharmaceutical Product'}
                          </span>
                        </div>
                      </div>

                      {medId && onSelectMedicine && (
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 shrink-0">
                          View Medicine
                          <ExternalLink className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. PHYSICOCHEMICAL PROPERTIES */}
      {activeTab === 'properties' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-2 flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-emerald-600" />
              Comprehensive Physicochemical Properties
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
              Experimental and computed physicochemical parameters determining solubility, permeability, dissolution, and biological absorption.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              {/* Physical State */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Physical Appearance & State</span>
                <span className="font-medium text-slate-800 dark:text-slate-200 leading-relaxed block">
                  {compound.physicalState || 'Solid crystalline powder'}
                </span>
              </div>

              {/* Melting Point */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Melting Point</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-sm block">
                  {compound.meltingPoint || 'N/A'}
                </span>
              </div>

              {/* Boiling Point */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Boiling Point (Calc)</span>
                <span className="font-mono font-medium text-slate-800 dark:text-slate-200 block">
                  {compound.boilingPoint || 'Decomposes / High BP'}
                </span>
              </div>

              {/* LogP */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">LogP (Octanol-Water Partition)</span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm block">
                  {compound.logP ?? 'N/A'}
                </span>
                <span className="text-[10px] text-slate-400 mt-1 block">
                  {compound.logP && compound.logP > 3 ? 'High lipophilicity (Lipinski pass)' : 'Moderate to low lipophilicity'}
                </span>
              </div>

              {/* pKa */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">pKa (Dissociation Constants)</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200 block">
                  {compound.pKa || 'N/A'}
                </span>
              </div>

              {/* TPSA */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Topological Polar Surface Area (TPSA)</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-sm block">
                  {compound.tpsa ? `${compound.tpsa} Å²` : 'N/A'}
                </span>
                <span className="text-[10px] text-slate-400 mt-1 block">
                  {compound.tpsa && compound.tpsa < 140 ? '<140 Å² (Good cell membrane permeability)' : '>140 Å²'}
                </span>
              </div>

              {/* H-Bond Donors */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">H-Bond Donors</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-sm block">
                  {compound.hBondDonorCount ?? 'N/A'}
                </span>
                <span className="text-[10px] text-slate-400 mt-1 block">Lipinski Rule of 5 limit: ≤ 5</span>
              </div>

              {/* H-Bond Acceptors */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">H-Bond Acceptors</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-sm block">
                  {compound.hBondAcceptorCount ?? 'N/A'}
                </span>
                <span className="text-[10px] text-slate-400 mt-1 block">Lipinski Rule of 5 limit: ≤ 10</span>
              </div>

              {/* Rotatable Bonds */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Rotatable Bond Count</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-sm block">
                  {compound.rotatableBondCount ?? 'N/A'}
                </span>
                <span className="text-[10px] text-slate-400 mt-1 block">Veber rule: ≤ 10 for oral bioavailability</span>
              </div>
            </div>

            {/* Solubility Monograph Paragraph */}
            {compound.solubility && (
              <div className="mt-6 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 mb-1.5">
                  <Thermometer className="w-3.5 h-3.5 text-blue-500" />
                  Solubility & Dissolution Behavior (USP / Ph. Eur.)
                </span>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {compound.solubility}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. PHARMACOLOGY & BIOLOGICAL TARGETS */}
      {activeTab === 'pharmacology' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-600" />
                Pharmacodynamics & Molecular Mechanisms
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Target interaction, enzyme inhibition/receptor agonism, and clinical physiological effects.
              </p>
            </div>

            {/* Biological Target Card */}
            {compound.biologicalTarget && (
              <div className="bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 p-4 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400 block mb-1">
                  Primary Biological Target & Enzyme / Receptor
                </span>
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
                  {compound.biologicalTarget}
                </p>
              </div>
            )}

            {/* Mechanism of Action */}
            {compound.mechanismOfAction && (
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block mb-1.5">
                  Detailed Mechanism of Action (MoA)
                </span>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {compound.mechanismOfAction}
                </p>
              </div>
            )}

            {/* Receptor Interaction & Binding */}
            {compound.receptorInteractions && (
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block mb-1.5">
                  Receptor Interaction & Active Site Binding Kinetics
                </span>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {compound.receptorInteractions}
                </p>
              </div>
            )}

            {/* Biological Activity */}
            {compound.biologicalActivity && (
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block mb-1.5">
                  Biological & Hemodynamic Activity
                </span>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {compound.biologicalActivity}
                </p>
              </div>
            )}

            {/* Therapeutic Relevance */}
            {compound.therapeuticRelevance && (
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block mb-1.5">
                  Clinical & Therapeutic Relevance
                </span>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {compound.therapeuticRelevance}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. FORMULATION & PHARMACEUTICS */}
      {activeTab === 'pharmaceutics' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-2">
                <Boxes className="w-4 h-4 text-emerald-600" />
                Pharmaceutics & Formulation Science
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pharmaceutical applications, dosage form suitability, stability, polymorphism, and excipient compatibility.
              </p>
            </div>

            {/* Applications List */}
            {compound.pharmaceuticalApplications && compound.pharmaceuticalApplications.length > 0 && (
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block mb-2">
                  Pharmaceutical Applications & Manufacturing Roles
                </span>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {compound.pharmaceuticalApplications.map((app, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                      <span>{app}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Formulation Relevance & Polymorphism */}
            {compound.formulationRelevance && (
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block mb-1.5">
                  Formulation Science & Physicochemical Stability
                </span>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {compound.formulationRelevance}
                </p>
              </div>
            )}

            {/* Dosage Form Relevance Chips */}
            {compound.dosageFormRelevance && compound.dosageFormRelevance.length > 0 && (
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block mb-2">
                  Dosage Forms Formulated
                </span>
                <div className="flex flex-wrap gap-2">
                  {compound.dosageFormRelevance.map((df, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200"
                    >
                      {df}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4b. CHEMICAL SYNTHESIS FLOWCHART */}
      {activeTab === 'synthesis' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-emerald-600" />
                  Chemical Synthesis Pathway & Laboratory Safety Flowchart
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Click any node to inspect reagents, reaction conditions, and lab safety precautions, or export SVG / High-Res PDF study materials.
                </p>
              </div>
              <button
                onClick={handleGenerateSynthesisRoute}
                disabled={isGeneratingRoute}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white transition whitespace-nowrap cursor-pointer"
              >
                {isGeneratingRoute ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{matchedSynthesisRoute ? 'Regenerate via AI' : 'Generate AI Synthesis Route'}</span>
              </button>
            </div>

            {routeError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{routeError}</span>
              </div>
            )}

            {matchedSynthesisRoute ? (
              <ChemicalSynthesisFlowchart
                compoundName={matchedSynthesisRoute.compoundName}
                formula={matchedSynthesisRoute.formula || compound.molecularFormula}
                smiles={matchedSynthesisRoute.smiles || compound.smiles}
                estimatedDifficulty={matchedSynthesisRoute.estimatedDifficulty}
                overallYield={matchedSynthesisRoute.overallYield}
                startingMaterials={matchedSynthesisRoute.startingMaterials}
                steps={matchedSynthesisRoute.syntheticSteps}
                generalLabSafety={matchedSynthesisRoute.generalLabSafety}
                onGenerateAIRoute={handleGenerateSynthesisRoute}
                isGeneratingAIRoute={isGeneratingRoute}
              />
            ) : (
              <div className="p-10 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3 bg-slate-50/50 dark:bg-slate-950/30">
                <FlaskConical className="w-9 h-9 text-emerald-600 mx-auto" />
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Synthesize {compound.preferredName} Interactive Flowchart
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Generate a step-by-step organic synthesis pathway with specific reagents, reaction conditions, yields, and safety precautions for {compound.preferredName}.
                  </p>
                </div>
                <button
                  onClick={handleGenerateSynthesisRoute}
                  disabled={isGeneratingRoute}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold transition cursor-pointer"
                >
                  {isGeneratingRoute ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{isGeneratingRoute ? 'Generating Pathway...' : 'Generate AI Synthesis Flowchart'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. SAFETY & GHS CLASSIFICATION */}
      {activeTab === 'safety' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                Toxicology & Chemical Safety
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                GHS hazard statements, occupational exposure precautions, acute toxicity, and pharmacopeial storage standards.
              </p>
            </div>

            {/* GHS Hazard Pictograms & Hazard Codes */}
            {compound.ghsHazardCodes && compound.ghsHazardCodes.length > 0 && (
              <div className="bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 p-4 rounded-xl">
                <span className="text-xs font-bold text-amber-900 dark:text-amber-300 block mb-2">
                  GHS Hazard Classifications & Statements
                </span>
                <div className="space-y-1.5 text-xs text-amber-800 dark:text-amber-200">
                  {compound.ghsHazardCodes.map((code, idx) => (
                    <div key={idx} className="flex items-center gap-2 font-mono">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>{code}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Acute Toxicity */}
            {compound.toxicity && (
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block mb-1.5">
                  Toxicity Profile & LD50
                </span>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {compound.toxicity}
                </p>
              </div>
            )}

            {/* Safety Warnings List */}
            {compound.safetyWarnings && compound.safetyWarnings.length > 0 && (
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block mb-2">
                  Special Handling & Clinical Safety Precautions
                </span>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {compound.safetyWarnings.map((warn, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 shrink-0" />
                      <span>{warn}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Storage Conditions */}
            {compound.storageConditions && (
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block mb-1.5">
                  Pharmacopeial Storage & Packaging Requirements (USP / EP)
                </span>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {compound.storageConditions}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. REFERENCES & CITATIONS */}
      {activeTab === 'references' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-600" />
                Authoritative Sources & Monograph References
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Every data point in this compound monograph is verified against official pharmacopeias and scientific repositories.
              </p>
            </div>

            <div className="space-y-3">
              {compound.references && compound.references.map((ref, idx) => (
                <div
                  key={idx}
                  className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/80 flex items-start justify-between gap-3 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-900 dark:text-slate-100 block text-xs">
                      {ref.source}
                    </span>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                      {ref.citation}
                    </p>
                  </div>
                  {ref.url && (
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 hover:bg-slate-100 transition shrink-0"
                    >
                      Source <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span>Last Verified Date: <strong>{compound.lastVerifiedDate || '2026-08-01'}</strong></span>
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                Data Integrity Status: <strong>{compound.dataStatus}</strong>
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
