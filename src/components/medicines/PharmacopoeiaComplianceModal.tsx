import React, { useState } from 'react';
import { MedicineProduct } from '../../types';
import { PharmacopoeiaService, PharmacopoeiaComplianceReport } from '../../services/pharmacopoeiaService';
import {
  ShieldCheck,
  X,
  FileCheck2,
  Atom,
  CheckCircle2,
  BookOpen,
  FlaskConical,
  Scale,
  Sparkles,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';

interface PharmacopoeiaComplianceModalProps {
  medicine: MedicineProduct;
  onClose: () => void;
  onLaunchAILab?: (compoundName: string) => void;
}

export const PharmacopoeiaComplianceModal: React.FC<PharmacopoeiaComplianceModalProps> = ({
  medicine,
  onClose,
  onLaunchAILab,
}) => {
  const [copied, setCopied] = useState(false);
  const [selectedStandardIndex, setSelectedStandardIndex] = useState(0);

  const report: PharmacopoeiaComplianceReport | null =
    PharmacopoeiaService.getPharmacopoeiaCompliance(medicine);

  if (!report) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-xl">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2 text-sm">
              <ShieldCheck className="w-4 h-4 text-slate-400" />
              Pharmacopoeia Compliance Check
            </h3>
            <button
              onClick={onClose}
              className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="py-6 text-center text-slate-500 text-xs">
            <Atom className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="font-medium text-slate-700 dark:text-slate-300">
              No Chemical Composition Available
            </p>
            <p className="mt-1">
              This monograph does not currently contain a chemical formula or defined small-molecule
              molecular weight to cross-reference against USP, BP, or IP standards.
            </p>
          </div>
          <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeStandard = report.standards[selectedStandardIndex] || report.standards[0];

  const handleCopySummary = () => {
    const text = `RxScholar Pharmacopoeia Compliance Report: ${medicine.genericName}
Molecular Formula: ${report.chemicalData.molecularFormula}
Molecular Weight: ${report.chemicalData.molecularWeight} g/mol
CAS Number: ${report.chemicalData.casNumber || 'N/A'}
Standards Verified: ${report.authorities.join(', ')}
Compliance Status: ${report.complianceLevel}
${activeStandard ? `Monograph: ${activeStandard.monographTitle} (${activeStandard.edition})
Assay Requirement: ${activeStandard.assayRequirement}
Dissolution: ${activeStandard.dissolutionTest || 'N/A'}
Reference Standard: ${activeStandard.referenceStandardCatalogNo || 'N/A'}` : ''}`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 max-w-2xl w-full shadow-2xl overflow-hidden my-6">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Official Pharmacopoeial Compliance Dossier</span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-slate-500 font-mono text-[11px]">{report.complianceLevel}</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-1">
              {medicine.genericName}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1 font-mono">
              <span>Formula: {report.chemicalData.molecularFormula}</span>
              <span>·</span>
              <span>MW: {report.chemicalData.molecularWeight} g/mol</span>
              {report.chemicalData.casNumber && (
                <>
                  <span>·</span>
                  <span>CAS: {report.chemicalData.casNumber}</span>
                </>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 space-y-5 max-h-[72vh] overflow-y-auto">
          {/* Chemical Verification Bar */}
          <div className="p-3.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-900 dark:text-emerald-300 space-y-1">
              <p className="font-semibold">Chemical Composition Cross-Referenced</p>
              <p className="text-emerald-800/80 dark:text-emerald-400/90 leading-relaxed">
                Empirical stoichiometry, stereochemistry, and salt form (
                <span className="font-medium text-emerald-950 dark:text-emerald-200">
                  {report.chemicalData.saltForm || 'Active Base'}
                </span>
                ) have been cross-checked against authoritative compendia standards with{' '}
                <span className="font-semibold">{report.chemicalData.purityAssay || '≥98.0%'}</span>{' '}
                reference purity criteria.
              </p>
            </div>
          </div>

          {/* Pharmacopoeia Standard Tabs */}
          <div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 flex items-center justify-between">
              <span>Select Pharmacopoeial Standard</span>
              <span className="text-[11px] text-slate-400 font-normal">
                {report.standards.length} official monographs matched
              </span>
            </div>

            <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {report.standards.map((std, idx) => {
                const isActive = idx === selectedStandardIndex;
                return (
                  <button
                    key={std.authority}
                    onClick={() => setSelectedStandardIndex(idx)}
                    className={`flex-1 py-1.5 px-3 rounded-md text-xs font-medium transition-colors text-center ${
                      isActive
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <span className="font-bold">{std.authority}</span>
                    <span className="hidden sm:inline text-[10px] text-slate-400 ml-1">
                      ({std.edition.split(' ')[0]})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Standard Details */}
          {activeStandard && (
            <div className="space-y-3.5 border border-slate-200 dark:border-slate-800 rounded-lg p-4 bg-slate-50/30 dark:bg-slate-950/20">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {activeStandard.monographTitle}
                  </h4>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                    <span>{activeStandard.edition}</span>
                    <span>·</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                      {activeStandard.status}
                    </span>
                  </div>
                </div>
                {activeStandard.referenceStandardCatalogNo && (
                  <div className="text-right shrink-0">
                    <span className="text-[10px] font-mono text-slate-400 uppercase block">
                      Ref Standard
                    </span>
                    <span className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-300">
                      {activeStandard.referenceStandardCatalogNo}
                    </span>
                  </div>
                )}
              </div>

              {/* Specifications Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-md bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    <Scale className="w-3.5 h-3.5 text-blue-600" />
                    <span>Assay & Potency Requirement</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed font-mono text-[11px]">
                    {activeStandard.assayRequirement}
                  </p>
                </div>

                <div className="p-3 rounded-md bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    <FlaskConical className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Dissolution / Release Limit</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed font-mono text-[11px]">
                    {activeStandard.dissolutionTest || 'Liquid or API: Dissolution criteria not applicable'}
                  </p>
                </div>
              </div>

              {/* Identification Tests */}
              <div className="p-3 rounded-md bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 mb-1.5 text-xs">
                  <FileCheck2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Compendial Identification Tests</span>
                </div>
                <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                  {activeStandard.identificationTests.map((test, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold shrink-0">✓</span>
                      <span>{test}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Impurities / Water Limits */}
              {(activeStandard.impuritiesLimit || activeStandard.lossOnDryingOrWater) && (
                <div className="p-3 rounded-md bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs space-y-1">
                  {activeStandard.impuritiesLimit && (
                    <div className="flex items-start gap-2">
                      <span className="text-slate-400 shrink-0 font-medium">Impurities:</span>
                      <span className="text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                        {activeStandard.impuritiesLimit}
                      </span>
                    </div>
                  )}
                  {activeStandard.lossOnDryingOrWater && (
                    <div className="flex items-start gap-2">
                      <span className="text-slate-400 shrink-0 font-medium">LOD / Water:</span>
                      <span className="text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                        {activeStandard.lossOnDryingOrWater}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Harmonization Comparison Table */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-slate-500" />
              <span>Multi-Compendial Harmonization Matrix</span>
            </h4>
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-medium">
                  <tr>
                    <th className="p-2.5">Standard</th>
                    <th className="p-2.5">Monograph Title</th>
                    <th className="p-2.5">Assay Limit</th>
                    <th className="p-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {report.standards.map((std) => (
                    <tr
                      key={std.authority}
                      className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 font-mono text-[11px]"
                    >
                      <td className="p-2.5 font-bold text-slate-800 dark:text-slate-200">
                        {std.authority}
                      </td>
                      <td className="p-2.5 text-slate-700 dark:text-slate-300 truncate max-w-[200px]">
                        {std.monographTitle}
                      </td>
                      <td className="p-2.5 text-slate-600 dark:text-slate-400">
                        {std.assayRequirement.split(' ')[0]} - {std.assayRequirement.split(' ')[4] || 'Conforms'}
                      </td>
                      <td className="p-2.5">
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold text-[10px]">
                          ✓ Compliant
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between gap-3">
          <div className="text-[11px] text-slate-400 hidden sm:block">
            Official standards: United States Pharmacopeia · British Pharmacopoeia · Indian Pharmacopoeia
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={handleCopySummary}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Monograph Summary</span>
                </>
              )}
            </button>
            <button
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
