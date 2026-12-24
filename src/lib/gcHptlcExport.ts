import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import type {
  GCCalibrationRecord,
  GCChromatogramRecord,
  GCSSTAnalysisRecord,
  HPTLCCalibrationRecord,
  HPTLCDensitogramRecord,
  HPTLCPlateRecord,
  HPTLCSSTAnalysisRecord,
} from '../types/gcHptlc';

export function exportGcCsv(chrom: GCChromatogramRecord): string {
  const header = ['Code', 'Peak', 'Compound', 'tR_min', 'Height', 'Area', 'Area_Pct', 'W_min', 'W0.5_min', 'W0.05_min', 'f_min', 'S_N'];
  const rows = chrom.peaks.map((p) => [
    chrom.code,
    p.label,
    p.compoundName || '',
    p.retentionTimeMin.toFixed(4),
    p.peakHeight.toFixed(4),
    p.peakArea.toFixed(4),
    p.areaPercent.toFixed(3),
    p.widthBaselineMin?.toFixed(4) ?? '',
    p.widthHalfHeightMin?.toFixed(4) ?? '',
    p.width5PctMin?.toFixed(4) ?? '',
    p.leadingEdge5PctMin?.toFixed(4) ?? '',
    p.signalToNoise?.toFixed(2) ?? '',
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function exportGcXlsxBlob(params: {
  chrom: GCChromatogramRecord;
  calibration?: GCCalibrationRecord | null;
  sst?: GCSSTAnalysisRecord | null;
}): Blob {
  const wb = XLSX.utils.book_new();
  const metaRows = [
    ['Field', 'Value'],
    ['Code', params.chrom.code],
    ['Title', params.chrom.title],
    ['Method', params.chrom.methodCode],
    ['Detector', params.chrom.gcMetadata.detectorType],
    ['Carrier Gas', params.chrom.gcMetadata.carrierGas],
    ['Column', params.chrom.gcMetadata.columnSummary],
    ['Oven Program', params.chrom.gcMetadata.ovenProgramSummary],
    ['Injection Mode', params.chrom.gcMetadata.injectionMode],
    ['Split Ratio', params.chrom.gcMetadata.splitRatio],
    ['SHA-256 Hash', params.chrom.sha256Hash],
    ['Simulation', params.chrom.isSimulation ? 'YES — EDUCATIONAL SIMULATION' : 'No'],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(metaRows), 'Metadata');

  const peakRows = [
    ['Peak', 'tR (min)', 'Height', 'Area', 'Area %', 'W', 'W0.5', 'W0.05', 'f', 'S/N'],
    ...params.chrom.peaks.map((p) => [
      p.label,
      p.retentionTimeMin,
      p.peakHeight,
      p.peakArea,
      p.areaPercent,
      p.widthBaselineMin ?? '',
      p.widthHalfHeightMin ?? '',
      p.width5PctMin ?? '',
      p.leadingEdge5PctMin ?? '',
      p.signalToNoise ?? '',
    ]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(peakRows), 'Peaks');

  if (params.calibration) {
    const calRows = [
      ['Mode', params.calibration.mode, 'Equation', params.calibration.result.equation],
      ['R²', params.calibration.result.rSquared ?? '', 'Slope', params.calibration.result.slope ?? ''],
      ['Level', 'Conc', 'Observed Y', 'Predicted Y', 'Residual', '% Error'],
      ...params.calibration.result.residuals.map((r) => [
        r.levelLabel,
        r.x,
        r.observedY,
        r.predictedY,
        r.residual,
        r.percentError ?? '',
      ]),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(calRows), 'Calibration');
  }

  if (params.sst) {
    const sstRows = [
      ['Overall Status', params.sst.overallStatus, 'Review', params.sst.reviewStatus],
      ['Parameter', 'Observed', 'Limit', 'Unit', 'Status', 'Reason'],
      ...params.sst.results.map((r) => [r.label, r.formattedValue, r.limitText, r.unit, r.status, r.reason]),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sstRows), 'GC_SST');
  }

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

export function exportGcPdf(params: {
  chrom: GCChromatogramRecord;
  calibration?: GCCalibrationRecord | null;
  sst?: GCSSTAnalysisRecord | null;
  disclaimer: string;
  chartPngDataUrl?: string | null;
}): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 40;
  const line = (txt: string, size = 9, bold = false) => {
    if (y > 780) {
      doc.addPage();
      y = 40;
    }
    doc.setFontSize(size);
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.text(txt, 40, y, { maxWidth: 515 });
    y += size + 5;
  };
  line('RxScholar — Gas Chromatography (GC) Analytical Report', 15, true);
  if (params.chrom.isSimulation) {
    line('EDUCATIONAL SIMULATION — NOT REAL LABORATORY QC DATA', 10, true);
  }
  line(`Code: ${params.chrom.code}  |  Title: ${params.chrom.title}  |  Method: ${params.chrom.methodCode}`);
  line(`Detector: ${params.chrom.gcMetadata.detectorType}  |  Carrier: ${params.chrom.gcMetadata.carrierGas}  |  Mode: ${params.chrom.gcMetadata.injectionMode} (${params.chrom.gcMetadata.splitRatio || '—'})`);
  line(`Column: ${params.chrom.gcMetadata.columnSummary || '—'}`);
  line(`Oven Program: ${params.chrom.gcMetadata.ovenProgramSummary || '—'}`);
  line(`Original File: ${params.chrom.originalFilename}  |  SHA-256: ${params.chrom.sha256Hash.slice(0, 20)}...`);
  y += 6;

  if (params.chartPngDataUrl) {
    try {
      doc.addImage(params.chartPngDataUrl, 'PNG', 40, y, 515, 190);
      y += 205;
    } catch {
      // Ignore if canvas data URL missing
    }
  }

  line('Integrated Peaks', 11, true);
  params.chrom.peaks.slice(0, 25).forEach((p) => {
    line(`${p.label}: tR=${p.retentionTimeMin.toFixed(3)} min | H=${p.peakHeight.toFixed(2)} | Area=${p.peakArea.toFixed(2)} (${p.areaPercent.toFixed(2)}%) | W=${p.widthBaselineMin?.toFixed(3) ?? '—'} | W0.5=${p.widthHalfHeightMin?.toFixed(3) ?? '—'}`, 8);
  });

  if (params.calibration) {
    y += 8;
    line(`Calibration (${params.calibration.mode} / ${params.calibration.regressionType})`, 11, true);
    line(`Equation: ${params.calibration.result.equation}  |  R²: ${params.calibration.result.rSquared?.toFixed(5) ?? '—'}`);
  }

  if (params.sst) {
    y += 8;
    line(`GC SST Evaluation — Status: ${params.sst.overallStatus} (Review: ${params.sst.reviewStatus})`, 11, true);
    params.sst.results.forEach((r) => {
      line(`${r.label}: ${r.formattedValue} ${r.unit} (Limit: ${r.limitText}) → ${r.status}`, 8);
    });
  }

  y += 12;
  line(params.disclaimer, 7.5);
  return doc;
}

export function exportHptlcXlsxBlob(params: {
  plate?: HPTLCPlateRecord | null;
  densitogram?: HPTLCDensitogramRecord | null;
  calibration?: HPTLCCalibrationRecord | null;
  sst?: HPTLCSSTAnalysisRecord | null;
}): Blob {
  const wb = XLSX.utils.book_new();
  if (params.plate) {
    const spotRows = [
      ['Plate Code', params.plate.code, 'Mode', params.plate.visualizationMode],
      ['Spot Label', 'Track', 'Compound (Tentative)', 'Source', 'Dist (cm)', 'Front (cm)', 'Rf', 'Status'],
      ...params.plate.spots.map((s) => [
        s.label,
        params.plate!.tracks.find((t) => t.id === s.trackId)?.label || s.trackId,
        s.compoundGuess,
        s.source,
        s.distanceFromOriginCm ?? '',
        s.solventFrontDistanceCm ?? '',
        s.rfValue ?? '',
        s.rfStatus,
      ]),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(spotRows), 'Plate_Spots_Rf');
  }
  if (params.densitogram) {
    const dRows = [
      ['Densitogram', params.densitogram.code, 'Wavelength (nm)', params.densitogram.wavelengthNm ?? ''],
      ['Peak', 'Position', 'Height', 'Area', 'Area %'],
      ...params.densitogram.peaks.map((p) => [p.label, p.retentionTimeMin, p.peakHeight, p.peakArea, p.areaPercent]),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(dRows), 'Densitogram_Peaks');
  }
  if (params.calibration) {
    const cRows = [
      ['Equation', params.calibration.result.equation, 'R²', params.calibration.result.rSquared ?? ''],
      ['Sample', 'Response', 'DF', 'Raw Conc', 'Final Conc', 'In Range', 'Recovery %'],
      ...params.calibration.samples.map((s) => [
        s.sampleLabel,
        s.sampleResponse,
        s.dilutionFactor,
        s.rawCalculatedConc ?? '',
        s.dilutionCorrectedConc ?? '',
        s.withinCalibrationRange ? 'YES' : 'OUT OF RANGE',
        s.recoveryPercent ?? '',
      ]),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cRows), 'HPTLC_Calibration');
  }
  if (params.sst) {
    const sRows = [
      ['Overall', params.sst.overallStatus, 'Review', params.sst.reviewStatus],
      ['Category', 'Parameter', 'Observed', 'Limit', 'Status'],
      ...params.sst.results.map((r) => [r.category, r.label, r.formattedValue, r.limitText, r.status]),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sRows), 'HPTLC_Suitability');
  }
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

export function exportHptlcPdf(params: {
  plate?: HPTLCPlateRecord | null;
  densitogram?: HPTLCDensitogramRecord | null;
  calibration?: HPTLCCalibrationRecord | null;
  sst?: HPTLCSSTAnalysisRecord | null;
  disclaimer: string;
  platePngDataUrl?: string | null;
}): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 40;
  const line = (txt: string, size = 9, bold = false) => {
    if (y > 780) {
      doc.addPage();
      y = 40;
    }
    doc.setFontSize(size);
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.text(txt, 40, y, { maxWidth: 515 });
    y += size + 5;
  };
  line('RxScholar — High-Performance Thin-Layer Chromatography (HPTLC) Report', 14, true);
  if (params.plate) {
    if (params.plate.isSimulation) line('EDUCATIONAL SIMULATION — NOT REAL LABORATORY QC DATA', 10, true);
    line(`Plate: ${params.plate.code} — ${params.plate.title} (${params.plate.visualizationMode})`);
    line(`Origin Y%: ${params.plate.originLineYPercent ?? '—'}  |  Front Y%: ${params.plate.solventFrontYPercent ?? '—'}  |  Dev Distance: ${params.plate.physicalDevelopmentDistanceCm ?? '—'} cm`);
    line(`SHA-256: ${params.plate.sha256Hash.slice(0, 20)}...`);
    if (params.platePngDataUrl) {
      try {
        doc.addImage(params.platePngDataUrl, 'PNG', 40, y + 6, 400, 180);
        y += 196;
      } catch {
        // Skip invalid image
      }
    }
    line('Marked Spots & Rf Values', 11, true);
    params.plate.spots.forEach((s) => {
      line(`${s.label} [${s.source}]: Rf = ${s.rfValue ?? '—'} (${s.rfStatus}) | d=${s.distanceFromOriginCm ?? '—'} cm / ${s.solventFrontDistanceCm ?? '—'} cm`, 8);
    });
  }
  if (params.densitogram) {
    y += 8;
    line(`Densitogram: ${params.densitogram.code} (${params.densitogram.peaks.length} peaks, λ=${params.densitogram.wavelengthNm ?? '—'} nm)`, 11, true);
    params.densitogram.peaks.forEach((p) => {
      line(`${p.label}: Pos=${p.retentionTimeMin.toFixed(3)} | H=${p.peakHeight.toFixed(2)} | Area=${p.peakArea.toFixed(2)} (${p.areaPercent.toFixed(2)}%)`, 8);
    });
  }
  if (params.calibration) {
    y += 8;
    line(`Calibration: ${params.calibration.result.equation} (R² = ${params.calibration.result.rSquared?.toFixed(5) ?? '—'})`, 10, true);
  }
  if (params.sst) {
    y += 8;
    line(`HPTLC Suitability — Overall: ${params.sst.overallStatus}`, 11, true);
    params.sst.results.forEach((r) => {
      line(`[${r.category}] ${r.label}: ${r.formattedValue} (Limit: ${r.limitText}) → ${r.status}`, 8);
    });
  }
  y += 12;
  line(params.disclaimer, 7.5);
  return doc;
}
