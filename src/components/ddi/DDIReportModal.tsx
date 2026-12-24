import React, { useState } from 'react';
import { DDIAnalysisResult } from '../../types';
import {
  Printer,
  Download,
  Copy,
  Check,
  X,
  FileText,
  ShieldAlert,
  Stethoscope,
  Calendar,
} from 'lucide-react';

interface DDIReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  analysis: DDIAnalysisResult;
}

export const DDIReportModal: React.FC<DDIReportModalProps> = ({ isOpen, onClose, analysis }) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleCopyText = () => {
    let report = `RxScholar Clinical Drug-Drug Interaction Report\n`;
    report += `Date: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}\n`;
    report += `Polypharmacy Risk Score: ${analysis.polypharmacyRiskScore}/100 (${analysis.polypharmacyRiskLevel} Risk)\n\n`;
    report += `ANALYZED MEDICATIONS (${analysis.totalMedicines}):\n`;
    analysis.analyzedMedicines.forEach((m, idx) => {
      report += `${idx + 1}. ${m.name} (${m.drugClass})\n`;
    });
    report += `\nFLAGGED INTERACTIONS (${analysis.totalInteractions}):\n`;
    analysis.interactions.forEach((pair, idx) => {
      report += `[${pair.severity.toUpperCase()}] ${pair.medicineA.name} + ${pair.medicineB.name}\n`;
      report += `Effect: ${pair.clinicalConsequence}\n`;
      report += `Recommendation: ${pair.managementRecommendation}\n\n`;
    });

    navigator.clipboard.writeText(report);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
      <div
        id="ddi-report-modal"
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95"
      >
        {/* Header Bar */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Clinical Pharmacotherapy Consultation Report
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Structured summary formatted for medical records, patient charts, and pharmacy rounds.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyText}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied!' : 'Copy Summary'}</span>
            </button>

            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Report</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Report Content */}
        <div className="p-6 md:p-8 overflow-y-auto space-y-6 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs font-sans">
          {/* Institutional Banner */}
          <div className="border-b-2 border-slate-900 dark:border-slate-100 pb-4 flex items-start justify-between">
            <div>
              <h2 className="text-lg font-black tracking-tight text-emerald-700 dark:text-emerald-400 uppercase">
                RxScholar Clinical Pharmacy Intelligence
              </h2>
              <p className="text-xs text-slate-500">Comprehensive Polypharmacy & Drug Interaction Assessment</p>
            </div>

            <div className="text-right text-[11px] text-slate-500 space-y-0.5">
              <div>
                <strong>Generated:</strong> {new Date().toLocaleDateString()}
              </div>
              <div>
                <strong>Engine:</strong> RxScholar Server Cache v2.4
              </div>
            </div>
          </div>

          {/* Risk Level Callout */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">
                Overall Polypharmacy Safety Score
              </span>
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-50">
                {analysis.polypharmacyRiskScore} / 100 ({analysis.polypharmacyRiskLevel} Risk)
              </span>
            </div>

            <div className="text-right text-xs">
              <span className="font-bold text-rose-600 dark:text-rose-400 mr-3">
                {analysis.contraindicatedCount} Contraindicated
              </span>
              <span className="font-bold text-amber-600 dark:text-amber-400">
                {analysis.majorCount} Major
              </span>
            </div>
          </div>

          {/* Current Regimen Table */}
          <div className="space-y-2">
            <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200 uppercase tracking-wider">
              1. Analyzed Medication Regimen ({analysis.totalMedicines} Agents)
            </h4>
            <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="p-2">#</th>
                    <th className="p-2">Generic Name</th>
                    <th className="p-2">Drug Class</th>
                    <th className="p-2">Therapeutic System</th>
                    <th className="p-2">CYP Pathway</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {analysis.analyzedMedicines.map((med, idx) => (
                    <tr key={med.id}>
                      <td className="p-2 font-mono text-slate-400">{idx + 1}</td>
                      <td className="p-2 font-bold">{med.name}</td>
                      <td className="p-2 text-slate-600 dark:text-slate-300">{med.drugClass}</td>
                      <td className="p-2 text-slate-600 dark:text-slate-300">{med.therapeuticClass}</td>
                      <td className="p-2 font-mono text-[10px] text-slate-500">
                        {med.cypEnzymes?.join(', ') || 'N/A'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Clinical Interventions List */}
          <div className="space-y-3">
            <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200 uppercase tracking-wider">
              2. Clinical Interactions & Pharmacist Recommendations ({analysis.totalInteractions})
            </h4>

            {analysis.interactions.length === 0 ? (
              <p className="text-slate-500 italic">No significant drug-drug interactions identified.</p>
            ) : (
              <div className="space-y-3">
                {analysis.interactions.map((pair, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm">
                        {pair.medicineA.name} + {pair.medicineB.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold text-white ${
                          pair.severity === 'Contraindicated'
                            ? 'bg-rose-600'
                            : pair.severity === 'Major'
                            ? 'bg-orange-600'
                            : pair.severity === 'Moderate'
                            ? 'bg-blue-600'
                            : 'bg-slate-500'
                        }`}
                      >
                        {pair.severity}
                      </span>
                    </div>

                    <p className="text-slate-700 dark:text-slate-300">
                      <strong>Consequence: </strong>
                      {pair.clinicalConsequence}
                    </p>

                    <p className="text-emerald-800 dark:text-emerald-300 font-medium">
                      <strong>Pharmacist Management: </strong>
                      {pair.managementRecommendation}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pharmacist Sign-Off Section */}
          <div className="pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-8 text-[11px]">
            <div>
              <span className="text-slate-400 block mb-6">Reviewing Clinical Pharmacist:</span>
              <div className="border-b border-slate-400 w-48 mb-1" />
              <span className="text-slate-500">PharmD, BCPS Signature</span>
            </div>
            <div>
              <span className="text-slate-400 block mb-6">Date of Consultation:</span>
              <div className="border-b border-slate-400 w-48 mb-1" />
              <span className="text-slate-500">Official Clinical Record</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
