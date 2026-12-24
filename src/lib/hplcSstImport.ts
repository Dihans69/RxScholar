import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import type {
  SSTAnalysisRecord,
  SSTDatasetProvenance,
  SSTInjectionRecord,
  SSTInjectionType,
} from '../types/hplcSst';

/**
 * Pure client/server-compatible SHA-256 hex digest using Web Crypto when available,
 * with deterministic FNV-1a fallback strictly for older/non-secure contexts.
 */
export async function computeContentHash(content: string | ArrayBuffer): Promise<string> {
  try {
    if (typeof globalThis.crypto?.subtle?.digest === 'function') {
      const data = typeof content === 'string' ? new TextEncoder().encode(content) : new Uint8Array(content);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below
  }
  const str = typeof content === 'string' ? content : String(content.byteLength);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `fnv32-${(h >>> 0).toString(16).padStart(8, '0')}`;
}

function toNumOrNull(raw: unknown): number | null {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const n = Number(String(raw).trim());
  return Number.isFinite(n) ? n : null;
}

const TYPE_MAP: Record<string, SSTInjectionType> = {
  blank: 'Blank',
  standard: 'Standard',
  'sst replicate': 'SST Replicate',
  replicate: 'SST Replicate',
  sst: 'SST Replicate',
  sample: 'Sample',
  'bracketing standard': 'Bracketing Standard',
  bracketing: 'Bracketing Standard',
  wash: 'System Wash',
  'system wash': 'System Wash',
  equilibration: 'Equilibration',
};

function normalizeRow(row: Record<string, unknown>, idx: number): SSTInjectionRecord {
  const get = (...keys: string[]) => {
    for (const k of keys) {
      for (const rk of Object.keys(row)) {
        if (rk.toLowerCase().replace(/[^a-z0-9]/g, '') === k.toLowerCase().replace(/[^a-z0-9]/g, '')) {
          return row[rk];
        }
      }
    }
    return undefined;
  };
  const typeRaw = String(get('injectionType', 'type') || 'SST Replicate').trim().toLowerCase();
  const injectionType: SSTInjectionType = TYPE_MAP[typeRaw] || 'SST Replicate';
  const rt = toNumOrNull(get('retentionTimeMin', 'retentionTime', 'rt', 'tR'));
  const area = toNumOrNull(get('peakArea', 'area'));
  const height = toNumOrNull(get('peakHeight', 'height'));

  return {
    id: `inj_imp_${Date.now()}_${idx}`,
    injectionNumber: toNumOrNull(get('injectionNumber', 'injNo', 'number', 'no')) ?? idx + 1,
    injectionType,
    vialPosition: String(get('vialPosition', 'vial') || `V${idx + 1}`),
    sampleName: String(get('sampleName', 'sample', 'name') || `Injection ${idx + 1}`),
    injectionVolumeUl: toNumOrNull(get('injectionVolumeUl', 'injVol', 'volume')),
    expectedAnalyte: String(get('expectedAnalyte', 'analyte', 'peak') || 'Analyte'),
    retentionTimeMin: rt,
    peakArea: area,
    peakHeight: height,
    widthBaselineMin: toNumOrNull(get('widthBaselineMin', 'widthBaseline', 'w', 'baselineWidth')),
    widthHalfHeightMin: toNumOrNull(get('widthHalfHeightMin', 'widthHalfHeight', 'w05', 'halfHeightWidth')),
    width5PctMin: toNumOrNull(get('width5PctMin', 'width5Pct', 'w005')),
    leadingEdge5PctMin: toNumOrNull(get('leadingEdge5PctMin', 'leadingEdge', 'f')),
    noiseHeight: toNumOrNull(get('noiseHeight', 'noise')),
    peakLabel: String(get('peakLabel', 'peak', 'expectedAnalyte') || ''),
    status: rt === null && injectionType !== 'Blank' && injectionType !== 'System Wash' ? 'Missing Peak' : 'Valid',
    notes: String(get('notes', 'note') || ''),
  };
}

export async function parseInjectionsFromCsv(
  csvText: string,
  filename: string,
  importedBy: string
): Promise<{ injections: SSTInjectionRecord[]; provenance: SSTDatasetProvenance }> {
  const wb = XLSX.read(csvText, { type: 'string' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const injections = rows.map((r, i) => normalizeRow(r, i));
  const sha256Hash = await computeContentHash(csvText);
  return {
    injections,
    provenance: {
      originalFilename: filename,
      importedAt: new Date().toISOString(),
      source: 'csv',
      dataFormat: 'text/csv',
      importedBy,
      sha256Hash,
      rowCount: rows.length,
      immutableRawSnapshot: rows,
    },
  };
}

export async function parseInjectionsFromXlsx(
  buffer: ArrayBuffer,
  filename: string,
  importedBy: string
): Promise<{ injections: SSTInjectionRecord[]; provenance: SSTDatasetProvenance }> {
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const injections = rows.map((r, i) => normalizeRow(r, i));
  const sha256Hash = await computeContentHash(buffer);
  return {
    injections,
    provenance: {
      originalFilename: filename,
      importedAt: new Date().toISOString(),
      source: 'xlsx',
      dataFormat: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      importedBy,
      sha256Hash,
      rowCount: rows.length,
      immutableRawSnapshot: rows,
    },
  };
}

export async function parseInjectionsFromJson(
  jsonText: string,
  filename: string,
  importedBy: string
): Promise<{ injections: SSTInjectionRecord[]; provenance: SSTDatasetProvenance }> {
  const parsed = JSON.parse(jsonText);
  const rows: Record<string, unknown>[] = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.injections)
    ? parsed.injections
    : [];
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('JSON file must contain an array of injection records or { injections: [...] }.');
  }
  const injections = rows.map((r, i) => normalizeRow(r, i));
  const sha256Hash = await computeContentHash(jsonText);
  return {
    injections,
    provenance: {
      originalFilename: filename,
      importedAt: new Date().toISOString(),
      source: 'json',
      dataFormat: 'application/json',
      importedBy,
      sha256Hash,
      rowCount: rows.length,
      immutableRawSnapshot: rows,
    },
  };
}

export function exportInjectionsToCsv(injections: SSTInjectionRecord[]): string {
  const rows = injections.map((i) => ({
    injectionNumber: i.injectionNumber,
    injectionType: i.injectionType,
    vialPosition: i.vialPosition,
    sampleName: i.sampleName,
    injectionVolumeUl: i.injectionVolumeUl ?? '',
    expectedAnalyte: i.expectedAnalyte,
    peakLabel: i.peakLabel ?? '',
    retentionTimeMin: i.retentionTimeMin ?? '',
    peakArea: i.peakArea ?? '',
    peakHeight: i.peakHeight ?? '',
    widthBaselineMin: i.widthBaselineMin ?? '',
    widthHalfHeightMin: i.widthHalfHeightMin ?? '',
    width5PctMin: i.width5PctMin ?? '',
    leadingEdge5PctMin: i.leadingEdge5PctMin ?? '',
    noiseHeight: i.noiseHeight ?? '',
    status: i.status,
    notes: i.notes,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  return XLSX.utils.sheet_to_csv(ws);
}

export function exportAnalysisToXlsxBlob(analysis: SSTAnalysisRecord): Blob {
  const wb = XLSX.utils.book_new();
  const metaRows = [
    ['Field', 'Value'],
    ['Analysis Code', analysis.analysisCode],
    ['Title', analysis.title],
    ['Analysis Type', analysis.analysisType],
    ['Product', analysis.productName],
    ['Analyte', analysis.analyteName],
    ['Method ID / Version', `${analysis.methodId} v${analysis.methodVersion}`],
    ['Instrument ID', analysis.instrumentId],
    ['Analyst', analysis.analyst],
    ['Laboratory', analysis.laboratoryName],
    ['Technical Status', analysis.evaluation?.overallTechnicalStatus || 'Not Evaluated'],
    ['Reviewer Status', analysis.reviewStatus],
    ['Std Conc (µg/mL)', analysis.standardPrep.calculatedConcUgMl ?? 'Invalid/Missing'],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(metaRows), 'Summary');
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(analysis.injections),
    'Injections'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      analysis.calculations.map((c) => ({
        Parameter: c.parameterName,
        Result: c.formattedValue,
        Unit: c.unit,
        Convention: c.convention,
        Formula: c.formula,
        Substituted: c.substitutedExpression,
        DataSource: c.dataSource,
      }))
    ),
    'Calculations'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      (analysis.evaluation?.items || []).map((e) => ({
        Parameter: e.parameterName,
        Result: e.formattedResult,
        Unit: e.unit,
        Criterion: e.requiredCriterionText,
        Status: e.status,
        CriterionApproval: e.criterionApprovalStatus,
        Explanation: e.explanation,
      }))
    ),
    'Evaluation'
  );
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function exportAnalysisToPdf(analysis: SSTAnalysisRecord, customTitle?: string, footerDisclaimer?: string): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 44;
  const line = (text: string, size = 9, bold = false, color: [number, number, number] = [30, 41, 59]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    const wrapped = doc.splitTextToSize(text, 515);
    for (const part of wrapped) {
      if (y > 780) {
        doc.addPage();
        y = 44;
      }
      doc.text(part, 40, y);
      y += size + 4;
    }
  };

  line(customTitle || `HPLC System Suitability Test Report — ${analysis.analysisCode}`, 14, true, [15, 118, 110]);
  line(`Data Provenance: ${analysis.analysisType.toUpperCase()} | Generated: ${new Date().toISOString()}`, 8, false, [100, 116, 139]);
  y += 6;

  line('1. Analysis & Method Information', 11, true);
  line(`Title: ${analysis.title}`);
  line(`Product / Analyte: ${analysis.productName} / ${analysis.analyteName}`);
  line(`Method: ${analysis.methodId} (v${analysis.methodVersion}) — ${analysis.methodTitle}`);
  line(`Analyst: ${analysis.analyst || 'Not recorded'} | Lab: ${analysis.laboratoryName || 'Not recorded'} | Date: ${analysis.analysisDate}`);
  line(`Instrument: ${analysis.instrumentConfig.manufacturer} ${analysis.instrumentConfig.model} (${analysis.instrumentId})`);
  line(`Column: ${analysis.instrumentConfig.columnManufacturer} ${analysis.instrumentConfig.columnName} (${analysis.instrumentConfig.columnLengthMm ?? '—'} × ${analysis.instrumentConfig.internalDiameterMm ?? '—'} mm, ${analysis.instrumentConfig.particleSizeUm ?? '—'} µm)`);
  line(`Mobile Phase: ${analysis.instrumentConfig.mobilePhase} | Mode: ${analysis.instrumentConfig.elutionMode} | Flow: ${analysis.instrumentConfig.flowRateMlMin ?? '—'} mL/min | λ: ${analysis.instrumentConfig.detectionWavelengthNm ?? '—'} nm`);
  y += 4;

  line('2. Standard Preparation', 11, true);
  line(`Standard: ${analysis.standardPrep.referenceStandardName} | Lot: ${analysis.standardPrep.batchOrLot} | Purity: ${analysis.standardPrep.purityPercent ?? 'MISSING'}%`);
  line(`Weight: ${analysis.standardPrep.weightMg ?? '—'} mg / ${analysis.standardPrep.finalVolumeMl ?? '—'} mL (DF: ${analysis.standardPrep.dilutionFactor ?? '—'}) → Final Conc: ${analysis.standardPrep.calculatedConcUgMl !== null ? `${analysis.standardPrep.calculatedConcUgMl.toFixed(3)} µg/mL` : 'INVALID / NOT CALCULATED'}`);
  y += 4;

  line('3. Injection Sequence & Data', 11, true);
  for (const inj of analysis.injections.slice(0, 40)) {
    line(`#${inj.injectionNumber} [${inj.injectionType}] ${inj.sampleName} | Vial ${inj.vialPosition} | tR=${inj.retentionTimeMin ?? '—'} | Area=${inj.peakArea ?? '—'} | W=${inj.widthBaselineMin ?? '—'} | W0.5=${inj.widthHalfHeightMin ?? '—'} | W0.05=${inj.width5PctMin ?? '—'} | f=${inj.leadingEdge5PctMin ?? '—'} (${inj.status})`, 8);
  }
  y += 4;

  line('4. Parameter Calculations & Acceptance Criteria Evaluation', 11, true);
  if (analysis.evaluation) {
    line(`Overall Technical Status: ${analysis.evaluation.overallTechnicalStatus} | Human Reviewer Status: ${analysis.reviewStatus}`, 10, true, [15, 118, 110]);
    for (const item of analysis.evaluation.items) {
      line(`• ${item.parameterName}: ${item.formattedResult} ${item.unit} | Criterion: ${item.requiredCriterionText} (${item.criterionApprovalStatus}) → ${item.status}`, 8.5, item.status === 'FAIL');
    }
  } else {
    line('Not evaluated yet.');
  }
  y += 4;

  line('5. Deviations, Observations & Reviewer Notes', 11, true);
  line(analysis.deviationsAndObservations || 'None recorded.');
  if (analysis.reviews.length > 0) {
    for (const r of analysis.reviews) {
      line(`Review (${r.createdAt}): ${r.reviewerEmail} — ${r.decision}. ${r.comments}`, 8.5);
    }
  } else {
    line('No human reviewer decision recorded. Signatures are never fabricated.', 8.5, false, [100, 116, 139]);
  }
  y += 6;
  line(footerDisclaimer || 'Educational & structured QC evaluation report only. Verify against official pharmacopoeial monographs and authorized QA/QC review. Does NOT authorize batch or product release.', 8, false, [146, 64, 14]);
  return doc;
}
