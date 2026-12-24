import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import type {
  ChromatogramAnalysisRecord,
  PeakParameterCalculation,
} from '../types/chromatogram';

export function exportPeaksToCsv(analysis: ChromatogramAnalysisRecord): string {
  const rows = analysis.peaks.map((p) => ({
    label: p.label,
    compoundName: p.compoundName,
    peakType: p.peakType,
    source: p.source,
    reviewStatus: p.reviewStatus,
    startTimeMin: p.startTimeMin,
    retentionTimeMin: p.retentionTimeMin,
    endTimeMin: p.endTimeMin,
    peakHeight: p.peakHeight,
    peakArea: p.peakArea,
    areaPercent: p.areaPercent,
    widthBaselineMin: p.widthBaselineMin ?? '',
    widthHalfHeightMin: p.widthHalfHeightMin ?? '',
    width5PctMin: p.width5PctMin ?? '',
    leadingEdge5PctMin: p.leadingEdge5PctMin ?? '',
    trailingEdge5PctMin: p.trailingEdge5PctMin ?? '',
    signalToNoise: p.signalToNoise ?? '',
    isOverlapping: p.isOverlapping,
    isAsymmetric: p.isAsymmetric,
    uncertainFlags: p.uncertainMeasurements.join(' | '),
    comments: p.comments,
  }));
  return XLSX.utils.sheet_to_csv(XLSX.utils.json_to_sheet(rows));
}

export function exportChromatogramXlsxBlob(
  analysis: ChromatogramAnalysisRecord,
  parameters: PeakParameterCalculation[]
): Blob {
  const wb = XLSX.utils.book_new();
  const metaRows = [
    ['Field', 'Value'],
    ['Analysis Code', analysis.analysisCode],
    ['Title', analysis.title],
    ['Sample Name', analysis.metadata.sampleName],
    ['Data Role', analysis.metadata.dataRole],
    ['Instrument ID', analysis.metadata.instrumentId],
    ['Method ID', analysis.metadata.methodId],
    ['Injection ID', analysis.metadata.injectionId],
    ['Detector', analysis.metadata.detectorType],
    ['Signal Channel', analysis.metadata.signalChannel],
    ['Original File', analysis.originalFile.originalFilename],
    ['SHA-256 Hash', analysis.originalFile.sha256Hash],
    ['Processing Version', analysis.currentProcessingVersion],
    ['Baseline Method', analysis.processingConfig.baseline.method],
    ['Smoothing Method', analysis.processingConfig.smoothingMethod],
    ['Review Status', analysis.reviewStatus],
    ['Simulated Dataset', analysis.isSimulation ? 'YES — EDUCATIONAL SIMULATION' : 'NO'],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(metaRows), 'Summary');

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      analysis.peaks.map((p) => ({
        Label: p.label,
        Compound: p.compoundName,
        Type: p.peakType,
        Source: p.source,
        Review: p.reviewStatus,
        Start_min: p.startTimeMin,
        tR_min: p.retentionTimeMin,
        End_min: p.endTimeMin,
        Height: p.peakHeight,
        Area: p.peakArea,
        AreaPct: p.areaPercent,
        W_Baseline_min: p.widthBaselineMin ?? '',
        W05_HalfHeight_min: p.widthHalfHeightMin ?? '',
        W005_5Pct_min: p.width5PctMin ?? '',
        f_Leading_min: p.leadingEdge5PctMin ?? '',
        S_N: p.signalToNoise ?? '',
        Uncertain: p.uncertainMeasurements.join('; '),
      }))
    ),
    'Peaks'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      parameters.map((c) => ({
        Peak: c.peakLabel,
        Parameter: c.parameterName,
        Result: c.formattedValue,
        Unit: c.unit,
        Convention: c.convention,
        Formula: c.formula,
        Status: c.status,
        Warnings: c.warnings.join('; '),
      }))
    ),
    'Parameters'
  );

  if (analysis.peakEdits.length > 0) {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(analysis.peakEdits),
      'ManualEdits'
    );
  }

  if (analysis.rawPoints && analysis.rawPoints.length > 0) {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        analysis.rawPoints.slice(0, 5000).map((pt) => ({ Time_min: pt.t, Raw_Response: pt.y }))
      ),
      'RawSignal'
    );
  }

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function exportChromatogramPdf(
  analysis: ChromatogramAnalysisRecord,
  parameters: PeakParameterCalculation[],
  footerDisclaimer: string,
  chartPngDataUrl?: string | null
): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 42;
  const line = (
    text: string,
    size = 9,
    bold = false,
    color: [number, number, number] = [30, 41, 59]
  ) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    const wrapped = doc.splitTextToSize(text, 515);
    for (const part of wrapped) {
      if (y > 780) {
        doc.addPage();
        y = 42;
      }
      doc.text(part, 40, y);
      y += size + 4;
    }
  };

  line(`Chromatogram Analysis Report — ${analysis.analysisCode}`, 14, true, [15, 118, 110]);
  line(
    `${analysis.isSimulation ? 'EDUCATIONAL SIMULATION DATASET — NOT REAL INSTRUMENT DATA' : 'ANALYTICAL DATA REPORT'} | Generated: ${new Date().toISOString()}`,
    8,
    analysis.isSimulation,
    analysis.isSimulation ? [180, 83, 9] : [100, 116, 139]
  );
  y += 6;

  line('1. Analysis, Sample, Instrument & Method Information', 11, true);
  line(`Title: ${analysis.title} | Sample: ${analysis.metadata.sampleName || '—'} (${analysis.metadata.dataRole.toUpperCase()})`);
  line(`Instrument: ${analysis.metadata.instrumentId || '—'} | Method: ${analysis.metadata.methodId || '—'} | Injection: ${analysis.metadata.injectionId || '—'}`);
  line(`Detector: ${analysis.metadata.detectorType || '—'} | Channel: ${analysis.metadata.signalChannel || '—'} | Acquisition: ${analysis.metadata.acquisitionDate || '—'}`);
  line(`Original File: ${analysis.originalFile.originalFilename} | Format: ${analysis.originalFile.format.toUpperCase()} | SHA-256: ${analysis.originalFile.sha256Hash}`);
  line(`Review Status: ${analysis.reviewStatus} ${analysis.reviewedBy ? `(Reviewed by ${analysis.reviewedBy})` : '(No reviewer sign-off recorded)'}`);
  y += 4;

  if (chartPngDataUrl) {
    try {
      if (y + 190 > 780) {
        doc.addPage();
        y = 42;
      }
      doc.addImage(chartPngDataUrl, 'PNG', 40, y, 515, 175);
      y += 188;
    } catch {
      // Skip image gracefully if canvas unavailable
    }
  }

  line('2. Signal Processing, Baseline & Detection Configuration', 11, true);
  line(`Processing Version: v${analysis.currentProcessingVersion} | Smoothing: ${analysis.processingConfig.smoothingMethod} (window=${analysis.processingConfig.smoothingWindow}) | Normalization: ${analysis.processingConfig.normalization}`);
  line(`Baseline Method: ${analysis.processingConfig.baseline.method} (polyDeg=${analysis.processingConfig.baseline.polynomialDegree}, AsLS λ=${analysis.processingConfig.baseline.aslsLambda}, p=${analysis.processingConfig.baseline.aslsP})`);
  line(`Peak Detection: sensitivity=${analysis.detectionConfig.sensitivity}, SNR multiplier=${analysis.detectionConfig.noiseThresholdMultiplier}, minWidth=${analysis.detectionConfig.minWidthMin} min, overlapSep=${analysis.detectionConfig.enableOverlapSeparation}`);
  line(`Noise Estimate σ=${analysis.noiseEstimate.toFixed(4)} | Baseline Noise h=${analysis.baselineNoiseHeight.toFixed(4)} ${analysis.metadata.responseUnit}`);
  y += 4;

  line(`3. Integrated Peak Table (${analysis.peaks.length} peaks)`, 11, true);
  for (const p of analysis.peaks.slice(0, 40)) {
    line(
      `${p.label} [${p.source}/${p.reviewStatus}] tR=${p.retentionTimeMin.toFixed(3)} min | H=${p.peakHeight.toFixed(2)} | Area=${p.peakArea.toFixed(2)} (${p.areaPercent.toFixed(2)}%) | W=${p.widthBaselineMin?.toFixed(4) ?? '—'} | W0.5=${p.widthHalfHeightMin?.toFixed(4) ?? '—'} | W0.05=${p.width5PctMin?.toFixed(4) ?? '—'} | f=${p.leadingEdge5PctMin?.toFixed(4) ?? '—'}`,
      8
    );
  }
  y += 4;

  line('4. Peak Parameter Calculations', 11, true);
  for (const c of parameters.filter((x) => x.available).slice(0, 40)) {
    line(`• ${c.peakLabel} — ${c.parameterName}: ${c.formattedValue} ${c.unit} [${c.convention}] (${c.status})`, 8);
  }
  y += 4;

  line(`5. Manual Corrections & Audit Trail (${analysis.peakEdits.length} edits)`, 11, true);
  if (analysis.peakEdits.length === 0) {
    line('No manual peak integration corrections recorded.', 8.5, false, [100, 116, 139]);
  } else {
    for (const e of analysis.peakEdits.slice(0, 20)) {
      line(`• ${e.timestamp} | ${e.actorEmail} | ${e.action} (${e.peakId}): ${e.reason || '—'}`, 8);
    }
  }
  y += 4;

  if (analysis.identifications.length > 0) {
    line('6. Standard Comparison / Peak Identification', 11, true);
    for (const id of analysis.identifications.slice(0, 20)) {
      line(`• ${id.peakLabel} (${id.observedRtMin.toFixed(3)} min) vs ${id.expectedStandardName}: ${id.matchLabel} — ${id.notes}`, 8);
    }
    y += 4;
  }

  line('7. Warnings & Scientific Limitations', 11, true);
  const allWarnings = [...analysis.warnings];
  if (allWarnings.length === 0) line('No dataset-level warnings recorded.', 8.5);
  else allWarnings.forEach((w) => line(`• ${w}`, 8));
  y += 6;
  line(footerDisclaimer, 8, false, [146, 64, 14]);
  return doc;
}

export function downloadSvgElement(svgEl: SVGSVGElement, filename: string): void {
  const serializer = new XMLSerializer();
  const raw = serializer.serializeToString(svgEl);
  const blob = new Blob([raw], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.svg') ? filename : `${filename}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function rasterizeSvgToPngDataUrl(svgEl: SVGSVGElement, scale = 2): Promise<string> {
  return new Promise((resolve, reject) => {
    const serializer = new XMLSerializer();
    const raw = serializer.serializeToString(svgEl);
    const rect = svgEl.getBoundingClientRect();
    const width = Math.max(300, Math.round(rect.width || 900));
    const height = Math.max(200, Math.round(rect.height || 380));
    const img = new Image();
    const blob = new Blob([raw], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to render SVG to PNG'));
    };
    img.src = url;
  });
}
