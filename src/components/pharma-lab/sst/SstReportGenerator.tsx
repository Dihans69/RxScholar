import React, { useState } from 'react';
import { Download, FileSpreadsheet, FileText, Printer, ShieldAlert } from 'lucide-react';
import {
  exportAnalysisToPdf,
  exportAnalysisToXlsxBlob,
  exportInjectionsToCsv,
} from '../../../lib/hplcSstImport';
import { triggerFileDownload } from '../../../services/pharmaLabService';
import type { SSTAnalysisRecord } from '../../../types/hplcSst';

interface Props {
  analysis: SSTAnalysisRecord;
  footerDisclaimer: string;
}

export const SstReportGenerator: React.FC<Props> = ({ analysis, footerDisclaimer }) => {
  const [reportTitle, setReportTitle] = useState(
    `HPLC System Suitability Test Report — ${analysis.analysisCode}`
  );
  const [deviations, setDeviations] = useState(analysis.deviationsAndObservations || '');

  const handlePdf = () => {
    const doc = exportAnalysisToPdf(
      { ...analysis, deviationsAndObservations: deviations },
      reportTitle,
      footerDisclaimer
    );
    doc.save(`${analysis.analysisCode}_SST_Report.pdf`);
  };

  const handleXlsx = () => {
    const blob = exportAnalysisToXlsxBlob({ ...analysis, deviationsAndObservations: deviations });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${analysis.analysisCode}_SST_Report.xlsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-teal-600" />
            SST Report Generator — 20-Item Structured Record
          </h3>
          <p className="text-xs text-slate-500">
            Signatures and approval records are never fabricated. Blank fields stay explicitly unrecorded.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handlePdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-700"
          >
            <Download className="w-3.5 h-3.5" /> Export PDF
          </button>
          <button
            type="button"
            onClick={handleXlsx}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Export XLSX
          </button>
          <button
            type="button"
            onClick={() => triggerFileDownload(`${analysis.analysisCode}_injections.csv`, exportInjectionsToCsv(analysis.injections), 'text/csv')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Printer className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Editable Report Title</label>
          <input
            className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            value={reportTitle}
            onChange={(e) => setReportTitle(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Deviations & Observations</label>
          <input
            className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            value={deviations}
            onChange={(e) => setDeviations(e.target.value)}
            placeholder="Record observed deviations, re-injections, or notes…"
          />
        </div>
      </div>

      {/* 20-Item Preview Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        {[
          ['1. Report Title', reportTitle],
          ['2. Analysis Code & Type', `${analysis.analysisCode} (${analysis.analysisType.toUpperCase()})`],
          ['3. Laboratory / Department', analysis.laboratoryName || 'Not recorded'],
          ['4. Product / Analyte', `${analysis.productName || '—'} / ${analysis.analyteName || '—'}`],
          ['5. Method ID & Version', `${analysis.methodId} v${analysis.methodVersion} — ${analysis.methodTitle}`],
          ['6. Analysis Date & Analyst', `${analysis.analysisDate} · ${analysis.analyst || 'Not recorded'}`],
          ['7. Instrument & Detector', `${analysis.instrumentConfig.manufacturer} ${analysis.instrumentConfig.model} (${analysis.instrumentId || '—'}) · ${analysis.instrumentConfig.detectorType}`],
          ['8. Column Configuration', `${analysis.instrumentConfig.columnManufacturer} ${analysis.instrumentConfig.columnName} (${analysis.instrumentConfig.columnLengthMm ?? '—'}×${analysis.instrumentConfig.internalDiameterMm ?? '—'} mm, ${analysis.instrumentConfig.particleSizeUm ?? '—'} µm)`],
          ['9. Mobile Phase & Mode', `${analysis.instrumentConfig.mobilePhase || '—'} (${analysis.instrumentConfig.elutionMode})`],
          ['10. Flow / Temp / λ / Vol', `${analysis.instrumentConfig.flowRateMlMin ?? '—'} mL/min · ${analysis.instrumentConfig.columnTempC ?? '—'} °C · ${analysis.instrumentConfig.detectionWavelengthNm ?? '—'} nm · ${analysis.instrumentConfig.injectionVolumeUl ?? '—'} µL`],
          ['11. Reference Standard & Lot', `${analysis.standardPrep.referenceStandardName || '—'} · Lot ${analysis.standardPrep.batchOrLot || '—'}`],
          ['12. Purity & Calculated Conc.', `${analysis.standardPrep.purityPercent ?? 'MISSING'}% · ${analysis.standardPrep.calculatedConcUgMl !== null ? `${analysis.standardPrep.calculatedConcUgMl.toFixed(3)} µg/mL` : 'Not calculated'}`],
          ['13. Injection Count', `${analysis.injections.length} total rows`],
          ['14. Data Provenance Sources', analysis.provenance.length > 0 ? analysis.provenance.map((p) => `${p.originalFilename} (${p.sha256Hash.slice(0, 10)}…)`).join('; ') : 'Manual entry'],
          ['15. Width Conventions', `Rs: ${analysis.resolutionConvention} · N: ${analysis.platesConvention}`],
          ['16. Calculated Parameters', `${analysis.calculations.filter((c) => c.available).length} / ${analysis.calculations.length} available`],
          ['17. Overall Technical Status', analysis.evaluation?.overallTechnicalStatus || 'NOT EVALUATED'],
          ['18. Human Reviewer Status', `${analysis.reviewStatus} (${analysis.reviews.length} review record(s))`],
          ['19. Deviations & Notes', deviations || 'None recorded'],
          ['20. Electronic Signatures', analysis.reviews.length > 0 ? `Reviewed by ${analysis.reviews[analysis.reviews.length - 1].reviewerEmail}` : 'Unrecorded — no fabricated signatures'],
        ].map(([k, v]) => (
          <div key={k} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
            <div className="text-[10px] font-semibold uppercase text-slate-500">{k}</div>
            <div className="text-xs text-slate-900 dark:text-slate-100 mt-0.5 break-words">{v}</div>
          </div>
        ))}
      </div>

      <div className="p-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-2">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
        <span>{footerDisclaimer}</span>
      </div>
    </div>
  );
};
