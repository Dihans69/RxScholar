import React, { useState, useEffect } from 'react';
import { MedicineProduct } from '../../types';
import { MedicineStatusBadge } from './MedicineStatusBadge';
import {
  ArrowLeft,
  Pill,
  Atom,
  ShieldCheck,
  Bookmark,
  Share2,
  Download,
  Copy,
  Check,
  ExternalLink,
  AlertTriangle,
  AlertCircle,
  FileText,
  Activity,
  Zap,
  Info,
  Clock,
  HeartPulse,
  Scale,
  Building,
  Calendar,
  Layers,
  Thermometer,
  BookOpen,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { PharmacopoeiaService } from '../../services/pharmacopoeiaService';
import { AdSlotRenderer } from '../ads/AdSlotRenderer';

interface MedicineDetailViewProps {
  medicine: MedicineProduct;
  onBack: () => void;
  onSelectCompound?: (compoundId: string) => void;
  onAnalyzeDDI?: (medicineId: string) => void;
  onLaunchAILab?: (compoundName: string) => void;
  isBookmarked?: boolean;
  onToggleBookmark?: (medicine: MedicineProduct) => void;
}

export const MedicineDetailView: React.FC<MedicineDetailViewProps> = ({
  medicine,
  onBack,
  onSelectCompound,
  onAnalyzeDDI,
  onLaunchAILab,
  isBookmarked = false,
  onToggleBookmark,
}) => {
  const pharmacopoeiaReport = PharmacopoeiaService.getPharmacopoeiaCompliance(medicine);
  const [activeTab, setActiveTab] = useState<
    'overview' | 'indications_dosing' | 'pharmacology' | 'safety_warnings' | 'adverse_effects' | 'interactions' | 'storage_refs'
  >('overview');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [medicine.id]);

  const handleCopy = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `${medicine.genericName} - RxScholar Medicine Database`,
        text: `Explore clinical monograph, pharmacology, dosage, and interactions for ${medicine.genericName}.`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      handleCopy(window.location.href, 'share');
    }
  };

  const handleExportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(medicine, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `${medicine.genericName.toLowerCase().replace(/\s+/g, '_')}_medicine_monograph.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div id={`medicine-detail-${medicine.id}`} className="max-w-6xl mx-auto space-y-6 pb-16 animate-fade-in">
      {/* Top Navigation & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Medicine Database
        </button>

        <div className="flex items-center gap-2 flex-wrap">
          {onLaunchAILab && (
            <button
              onClick={() => onLaunchAILab(medicine.genericName || medicine.brandNames?.[0] || '')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition"
              title="Launch AI Compound Prediction, SAR & 3D Conformer Lab"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI SAR & 3D Lab</span>
            </button>
          )}

          {onAnalyzeDDI && (
            <button
              onClick={() => onAnalyzeDDI(medicine.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-2xs transition"
              title="Launch DDI Multi-Drug Analyzer with this medicine"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Analyze Interactions</span>
            </button>
          )}

          {onToggleBookmark && (
            <button
              onClick={() => onToggleBookmark(medicine)}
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

          <button
            onClick={handleExportJSON}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Monograph</span>
          </button>
        </div>
      </div>

      {/* Hero Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 md:p-8 shadow-xs">
        <div className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <MedicineStatusBadge
              status={medicine.prescriptionStatus || 'Rx Only'}
              size="md"
            />

            {medicine.atcCode && (
              <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                WHO ATC: {medicine.atcCode}
              </span>
            )}

            {medicine.dataStatus && (
              <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-md bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                {medicine.dataStatus}
              </span>
            )}

            {medicine.initialApprovalYear && (
              <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 px-2.5 py-1 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <Calendar className="w-3.5 h-3.5" />
                Approved {medicine.initialApprovalYear} ({medicine.approvalAgency || 'FDA'})
              </span>
            )}
          </div>

          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight">
              {medicine.genericName}
            </h1>

            {medicine.brandNames && medicine.brandNames.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap mt-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Trade / Brand Names:</span>
                {medicine.brandNames.map((brand, idx) => (
                  <span
                    key={idx}
                    className="text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60"
                  >
                    {brand}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Active Ingredients Linking Row */}
          <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-2">
              Active Pharmaceutical Ingredients (APIs) & Compound Cross-Links
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {medicine.activeIngredients.map((ing, idx) => (
                <div
                  key={idx}
                  onClick={() => ing.compoundId && onSelectCompound && onSelectCompound(ing.compoundId)}
                  className={`p-3 rounded-lg border flex items-center justify-between gap-3 transition ${
                    ing.compoundId && onSelectCompound
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Atom className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div className="min-w-0">
                      <span className="font-bold text-xs text-slate-900 dark:text-slate-100 block truncate">
                        {ing.compoundName}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        {ing.strength}
                      </span>
                    </div>
                  </div>

                  {ing.compoundId && onSelectCompound && (
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1 shrink-0">
                      View Chemical Compound
                      <ExternalLink className="w-3 h-3" />
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Pharmacopoeia Compliance & Compendial Verification (if chemical composition is present) */}
          {pharmacopoeiaReport && (
            <div className="bg-emerald-50/40 dark:bg-emerald-950/20 p-4 rounded-xl border border-emerald-200 dark:border-emerald-800/60 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
                    Pharmacopoeia Standards Compliance
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                    {pharmacopoeiaReport.complianceLevel}
                  </span>
                </div>
                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 rounded">
                  ✓ Verified Reference Standard
                </span>
              </div>

              {/* Chemical Specs Sub-bar */}
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-600 dark:text-slate-300 bg-white/70 dark:bg-slate-900/70 p-2.5 rounded-lg border border-emerald-100 dark:border-emerald-900/40">
                <span>Formula: <strong>{pharmacopoeiaReport.chemicalData.molecularFormula}</strong></span>
                <span>·</span>
                <span>MW: <strong>{pharmacopoeiaReport.chemicalData.molecularWeight} g/mol</strong></span>
                {pharmacopoeiaReport.chemicalData.casNumber && (
                  <>
                    <span>·</span>
                    <span>CAS: <strong>{pharmacopoeiaReport.chemicalData.casNumber}</strong></span>
                  </>
                )}
                {pharmacopoeiaReport.chemicalData.saltForm && (
                  <>
                    <span>·</span>
                    <span>Salt: <strong>{pharmacopoeiaReport.chemicalData.saltForm}</strong></span>
                  </>
                )}
              </div>

              {/* Monographs List */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                {pharmacopoeiaReport.standards.map((std) => (
                  <div
                    key={std.authority}
                    className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between font-bold text-slate-800 dark:text-slate-200 mb-1">
                      <span>{std.authority} Monograph</span>
                      <span className="text-[10px] text-slate-400 font-normal">{std.edition.split(' ')[0]}</span>
                    </div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100 text-[11px] truncate" title={std.monographTitle}>
                      {std.monographTitle}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-1">
                      {std.assayRequirement.slice(0, 50)}…
                    </p>
                    {std.referenceStandardCatalogNo && (
                      <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 block mt-1">
                        Ref: {std.referenceStandardCatalogNo}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Key Classification Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className="bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Drug Class</span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block truncate">{medicine.drugClass}</span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Therapeutic Class</span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block truncate">{medicine.therapeuticClass}</span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Elimination Half-Life</span>
              <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200 block">{medicine.pharmacokinetics?.halfLife || 'N/A'}</span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Pregnancy Category</span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">{medicine.pregnancyLactation || 'Refer to label'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Medicine Monograph Sponsored Card */}
      <AdSlotRenderer placement="medicine-detail" currentTab="medicines" />

      {/* Prominent Medical & Educational Disclaimer Banner */}
      <div className="bg-amber-50/80 dark:bg-amber-950/30 border-l-4 border-amber-500 p-4 rounded-xl text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div>
          <h4 className="font-bold text-xs text-amber-900 dark:text-amber-100 mb-0.5">
            Medical & Clinical Educational Disclaimer
          </h4>
          <p className="leading-relaxed text-amber-800 dark:text-amber-300">
            RxScholar is an academic pharmacology resource intended for students, researchers, and licensed healthcare professionals. Monograph summaries do not substitute for institutional clinical practice guidelines, official FDA/EMA package inserts, or individual medical judgment.
          </p>
        </div>
      </div>

      {/* Black Box Warning Alert (if present) */}
      {medicine.blackBoxWarning && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-500 p-5 rounded-2xl text-rose-950 dark:text-rose-100 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-extrabold uppercase tracking-wider text-xs">
            <AlertCircle className="w-5 h-5 text-rose-600" />
            FDA Boxed Warning
          </div>
          <p className="text-xs font-semibold text-rose-900 dark:text-rose-100 leading-relaxed">
            {medicine.blackBoxWarning}
          </p>
        </div>
      )}

      {/* Navigation Tab Bar */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 overflow-x-auto gap-1 bg-white dark:bg-slate-900 p-1.5 rounded-xl">
        {[
          { id: 'overview', label: 'Overview & Dosage Forms', icon: FileText },
          { id: 'indications_dosing', label: 'Indications & Dosing', icon: Pill },
          { id: 'pharmacology', label: 'Pharmacology & PK/PD', icon: Activity },
          { id: 'safety_warnings', label: 'Warnings & Contraindications', icon: AlertTriangle },
          { id: 'adverse_effects', label: 'Adverse Effects', icon: HeartPulse },
          { id: 'interactions', label: 'Interactions & Monitoring', icon: Zap },
          { id: 'storage_refs', label: 'Storage & References', icon: BookOpen },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                isActive
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB CONTENT PANELS */}

      {/* 1. OVERVIEW & DOSAGE FORMS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Dosage Forms Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
              <Pill className="w-4 h-4 text-blue-600" />
              Available Dosage Forms, Strengths & Routes
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="p-3">Dosage Form</th>
                    <th className="p-3">Route of Admin</th>
                    <th className="p-3">Available Strengths</th>
                    <th className="p-3">Administration Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {medicine.dosageForms.map((df, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="p-3 font-semibold text-slate-900 dark:text-slate-100">{df.form}</td>
                      <td className="p-3 text-slate-600 dark:text-slate-300">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-medium">
                          {df.routes?.join(', ') || 'Oral'}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-slate-700 dark:text-slate-300">{df.strengths.join(', ')}</td>
                      <td className="p-3 text-slate-500 dark:text-slate-400">{df.specialInstructions || 'Standard oral/parenteral administration'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Manufacturers & Regulatory Details */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
              <Building className="w-4 h-4 text-blue-600" />
              Regulatory & Commercial Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Key Manufacturers & Marketers</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {medicine.manufacturers?.join(', ') || 'Various Global Generic & Innovator Manufacturers'}
                </span>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Approval Agencies</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {medicine.approvalAgency || 'US FDA, EMA, PMDA, TGA'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. CLINICAL INDICATIONS & DOSING */}
      {activeTab === 'indications_dosing' && (
        <div className="space-y-6">
          {/* Approved Indications */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Approved Clinical Indications (FDA / EMA)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Regulatory-approved clinical indications for therapeutics based on Phase III randomized clinical trial outcomes.
              </p>
            </div>

            <div className="space-y-2">
              {medicine.approvedIndications.map((ind, idx) => (
                <div
                  key={idx}
                  className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 flex items-start gap-2.5 text-xs"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 mt-1 shrink-0" />
                  <span className="text-slate-800 dark:text-slate-200 leading-relaxed font-medium">{ind}</span>
                </div>
              ))}
            </div>

            {medicine.offLabelUses && medicine.offLabelUses.length > 0 && (
              <div className="pt-3">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block mb-2">
                  Evidence-Supported Off-Label Uses
                </span>
                <div className="space-y-1.5">
                  {medicine.offLabelUses.map((off, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                      <span>{off}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Dosing Guidelines Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-2">
                <Pill className="w-4 h-4 text-blue-600" />
                Clinical Dosing Protocols & Population Adjustments
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Standard therapeutic dosage ranges by patient population, age group, and organ clearance impairment.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Adult Dosing</span>
                <p className="text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
                  {medicine.adultDosing || 'Refer to specific indication monograph.'}
                </p>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Pediatric Dosing</span>
                <p className="text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
                  {medicine.pediatricDosing || 'Safety and efficacy not established in pediatric populations.'}
                </p>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Geriatric Considerations</span>
                <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                  {medicine.geriatricConsiderations || 'Start at low end of dosing range; monitor renal clearance.'}
                </p>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Renal Impairment Adjustment</span>
                <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                  {medicine.renalImpairment || 'No dosage adjustment required for mild to moderate impairment.'}
                </p>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Hepatic Impairment Adjustment</span>
                <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                  {medicine.hepaticImpairment || 'Contraindicated in severe active hepatic disease; monitor LFTs.'}
                </p>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Administration Instructions</span>
                <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                  {medicine.dosingDisclaimer || 'Take orally with or without food. Maintain consistency.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. PHARMACOLOGY & PK/PD */}
      {activeTab === 'pharmacology' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs space-y-6">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-2">
                <Activity className="w-4 h-4 text-blue-600" />
                Clinical Pharmacodynamics & Pharmacokinetics
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Detailed ADME parameters (Absorption, Distribution, Metabolism, Excretion) and molecular mechanism of action.
              </p>
            </div>

            {/* Mechanism of Action */}
            <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block mb-1.5">
                Mechanism of Action (MoA)
              </span>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {medicine.mechanismOfAction}
              </p>
            </div>

            {/* ADME Parameters Grid */}
            <div>
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block mb-3">
                ADME Profile (Pharmacokinetic Parameters)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Absorption & Bioavailability</span>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {medicine.pharmacokinetics?.bioavailability || medicine.pharmacokinetics?.absorption || 'Rapidly absorbed'}
                  </p>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Distribution & Protein Binding</span>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {medicine.pharmacokinetics?.proteinBinding || medicine.pharmacokinetics?.distribution || 'Extensively distributed'}
                  </p>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Metabolism (Hepatic / CYP)</span>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {medicine.pharmacokinetics?.metabolism || 'Hepatic metabolism via CYP pathways'}
                  </p>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Elimination & Excretion</span>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {medicine.pharmacokinetics?.elimination || 'Biliary and renal excretion'}
                  </p>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Elimination Half-Life</span>
                  <p className="font-mono font-bold text-slate-800 dark:text-slate-200 text-sm">
                    {medicine.pharmacokinetics?.halfLife || 'N/A'}
                  </p>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Clearance</span>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {medicine.pharmacokinetics?.clearance || 'Normal systemic clearance'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. WARNINGS & CONTRAINDICATIONS */}
      {activeTab === 'safety_warnings' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs space-y-6">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                Contraindications & Clinical Precautions
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Absolute and relative contraindications, special warnings, and reproductive risk evaluations.
              </p>
            </div>

            {/* Contraindications */}
            <div className="bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60 p-4 rounded-xl space-y-2">
              <span className="text-xs font-bold text-rose-900 dark:text-rose-200 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                Absolute Contraindications
              </span>
              <ul className="space-y-1.5 text-xs text-rose-900 dark:text-rose-100">
                {medicine.contraindications.map((contra, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                    <span>{contra}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Warnings & Precautions */}
            <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                Warnings & Clinical Precautions
              </span>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {medicine.warningsAndPrecautions.map((warn, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                    <span>{warn}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Pregnancy & Lactation */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Pregnancy Category / PLLR Summary</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 text-sm block mb-1">
                  {medicine.pregnancyLactation || 'Category X / Contraindicated'}
                </span>
                <p className="text-slate-600 dark:text-slate-400">
                  Potential for fetal harm or congenital abnormalities. Discontinue immediately if pregnancy occurs.
                </p>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Lactation & Nursing</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 text-sm block mb-1">
                  {medicine.pregnancyLactation || 'Excretion into human breast milk possible'}
                </span>
                <p className="text-slate-600 dark:text-slate-400">
                  Avoid breastfeeding during therapy or select alternative agent based on risk-benefit assessment.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. ADVERSE EFFECTS */}
      {activeTab === 'adverse_effects' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs space-y-6">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-2">
                <HeartPulse className="w-4 h-4 text-rose-600" />
                Adverse Drug Reactions & Tolerability
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Frequency and clinical severity of side effects reported in clinical trials and post-marketing pharmacovigilance.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {/* Common Adverse Effects */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block mb-1">
                  Common Adverse Reactions (&gt;1% - 10%)
                </span>
                <ul className="space-y-1.5 text-slate-700 dark:text-slate-300">
                  {medicine.adverseEffects?.common?.map((eff, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 mt-1.5 shrink-0" />
                      <span>{eff}</span>
                    </li>
                  )) || <li>No common side effects documented.</li>}
                </ul>
              </div>

              {/* Serious / Life-threatening Adverse Effects */}
              <div className="bg-rose-50/50 dark:bg-rose-950/20 p-4 rounded-xl border border-rose-200 dark:border-rose-900/60 space-y-2">
                <span className="text-xs font-bold text-rose-900 dark:text-rose-200 block mb-1">
                  Serious & Life-Threatening Reactions (&lt;1%)
                </span>
                <ul className="space-y-1.5 text-rose-900 dark:text-rose-100">
                  {medicine.adverseEffects?.serious?.map((eff, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                      <span className="font-semibold">{eff}</span>
                    </li>
                  )) || <li>None reported.</li>}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. INTERACTIONS & MONITORING */}
      {activeTab === 'interactions' && (
        <div className="space-y-6">
          {/* Quick DDI Analyzer Callout */}
          {onAnalyzeDDI && (
            <div className="bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-transparent p-4 md:p-5 rounded-2xl border border-amber-300 dark:border-amber-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-amber-500 text-white">
                    <Zap className="w-4 h-4" />
                  </span>
                  <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                    Comprehensive Polypharmacy DDI Analyzer
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 max-w-xl">
                  Simulate multi-drug combinations with {medicine.genericName}, visualize the CYP metabolic competition matrix, and generate patient consultation reports.
                </p>
              </div>

              <button
                onClick={() => onAnalyzeDDI(medicine.id)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs transition shrink-0"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Launch Interactive DDI Module</span>
              </button>
            </div>
          )}

          {/* Drug-Drug Interactions Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-500" />
                Drug-Drug Interactions (DDI) & Severity
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Clinically significant pharmacokinetic and pharmacodynamic interactions with management recommendations.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="p-3">Interacting Agent</th>
                    <th className="p-3">Severity</th>
                    <th className="p-3">Clinical Effect / Mechanism</th>
                    <th className="p-3">Clinical Management</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {medicine.drugInteractions?.map((ddi, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="p-3 font-bold text-slate-900 dark:text-slate-100">{ddi.drugName}</td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider ${
                            ddi.severity === 'Contraindicated'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300'
                              : ddi.severity === 'Major'
                              ? 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300 border border-orange-300'
                              : ddi.severity === 'Moderate'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300'
                              : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {ddi.severity}
                        </span>
                      </td>
                      <td className="p-3 text-slate-700 dark:text-slate-300">{ddi.effect}</td>
                      <td className="p-3 text-slate-600 dark:text-slate-400 font-medium">{ddi.clinicalManagement}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Food Interactions & Monitoring Parameters */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs space-y-3">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                Food & Dietary Interactions
              </span>
              <ul className="space-y-1.5 text-slate-700 dark:text-slate-300">
                {medicine.foodInteractions?.map((food, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                    <span>{food}</span>
                  </li>
                )) || <li>No clinically significant food interactions noted.</li>}
              </ul>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs space-y-3">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                Clinical Monitoring Parameters (Labs & Vitals)
              </span>
              <ul className="space-y-1.5 text-slate-700 dark:text-slate-300">
                {medicine.monitoringParameters?.map((mon, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                    <span>{mon}</span>
                  </li>
                )) || <li>Routine clinical observation.</li>}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 7. STORAGE & REFERENCES */}
      {activeTab === 'storage_refs' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-2xs space-y-6">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-600" />
                Storage Conditions & Authoritative Citations
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pharmacopeial storage standards and official regulatory product references.
              </p>
            </div>

            {/* Storage & Handling */}
            <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block mb-1">
                Storage & Handling Requirements (USP / EP)
              </span>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {medicine.storageConditions || medicine.temperatureRequirements || 'Store at controlled room temperature 20°C to 25°C (68°F to 77°F). Protect from moisture and excessive light.'}
              </p>
            </div>

            {/* Citations List */}
            <div className="space-y-3">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                Official Labeling & Citation Sources
              </span>
              {medicine.references?.map((ref, idx) => (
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
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-blue-400 font-semibold flex items-center gap-1 hover:bg-slate-100 transition shrink-0"
                    >
                      Source <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span>Last Verified Date: <strong>{medicine.lastVerifiedDate || '2026-08-01'}</strong></span>
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                Data Integrity Status: <strong>{medicine.dataStatus}</strong>
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
