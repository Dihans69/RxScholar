import * as XLSX from 'xlsx';
import { computeContentHash } from './hplcSstImport';
import type {
  ChromatogramTimeUnit,
  ChromatogramValidationIssue,
  ChromatogramValidationReport,
  SignalPoint,
} from '../types/chromatogram';

export const PROPRIETARY_RAW_EXTENSIONS = [
  '.d',
  '.raw',
  '.lcd',
  '.arw',
  '.wiff',
  '.wiff2',
  '.ch',
  '.uv',
  '.rst',
  '.cdf',
  '.mzml',
  '.mzxml',
  '.ezc',
  '.dat',
  '.mth',
];

export const SUPPORTED_IMPORT_EXTENSIONS = ['.csv', '.xlsx', '.xls', '.txt', '.tsv', '.json'];

export interface ParsedTablePreview {
  filename: string;
  format: 'csv' | 'xlsx' | 'txt' | 'json';
  headers: string[];
  rows: Record<string, unknown>[];
  suggestedTimeColumn: string;
  suggestedResponseColumn: string;
  sha256Hash: string;
  sizeBytes: number;
  rawTextOrBase64?: string;
}

export function checkUnsupportedInstrumentFormat(filename: string): string | null {
  const lower = filename.trim().toLowerCase();
  const matched = PROPRIETARY_RAW_EXTENSIONS.find((ext) => lower.endsWith(ext));
  if (matched) {
    return `Proprietary instrument file format ("${matched}") cannot be parsed directly without a licensed vendor converter/SDK. Export the chromatogram from Empower, ChemStation/OpenLab, LabSolutions, or Chromeleon into CSV, XLSX, TXT, or JSON (time vs detector response columns) and upload again.`;
  }
  if (!SUPPORTED_IMPORT_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return `Unsupported file extension for "${filename}". Supported numerical formats: ${SUPPORTED_IMPORT_EXTENSIONS.join(', ')}.`;
  }
  return null;
}

function guessColumns(headers: string[]): { timeCol: string; respCol: string } {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const timeCandidates = ['time', 'retentiontime', 'rt', 'tr', 'min', 'minutes', 'sec', 'seconds', 'x'];
  const respCandidates = ['response', 'signal', 'intensity', 'absorbance', 'au', 'mau', 'uv', 'abundance', 'area', 'y', 'value'];

  const timeCol =
    headers.find((h) => timeCandidates.some((c) => norm(h) === c)) ||
    headers.find((h) => timeCandidates.some((c) => norm(h).includes(c))) ||
    headers[0] ||
    '';
  const respCol =
    headers.find((h) => h !== timeCol && respCandidates.some((c) => norm(h) === c)) ||
    headers.find((h) => h !== timeCol && respCandidates.some((c) => norm(h).includes(c))) ||
    headers.find((h) => h !== timeCol) ||
    '';
  return { timeCol, respCol };
}

function parseDelimitedText(text: string): { headers: string[]; rows: Record<string, unknown>[] } {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#') && !l.startsWith('//'));

  if (lines.length === 0) return { headers: [], rows: [] };

  // Detect delimiter from first 5 non-comment lines
  const sample = lines.slice(0, 5).join('\n');
  let sep: string | RegExp = ',';
  if (sample.includes('\t')) sep = '\t';
  else if (sample.includes(';')) sep = ';';
  else if (!sample.includes(',') && /\s{1,}/.test(lines[0])) sep = /\s+/;

  const splitLine = (line: string) =>
    line.split(sep).map((cell) => cell.trim().replace(/^"|"$/g, ''));

  const firstCells = splitLine(lines[0]);
  const firstIsHeader = firstCells.some((c) => c !== '' && !Number.isFinite(Number(c)));
  const headers = firstIsHeader
    ? firstCells.map((h, i) => h || `Column_${i + 1}`)
    : firstCells.map((_, i) => (i === 0 ? 'time' : i === 1 ? 'response' : `Column_${i + 1}`));

  const startRow = firstIsHeader ? 1 : 0;
  const rows: Record<string, unknown>[] = [];
  for (let i = startRow; i < lines.length; i++) {
    const cells = splitLine(lines[i]);
    if (cells.length === 0 || cells.every((c) => c === '')) continue;
    const obj: Record<string, unknown> = {};
    headers.forEach((h, colIdx) => {
      obj[h] = cells[colIdx] ?? '';
    });
    rows.push(obj);
  }
  return { headers, rows };
}

export async function parseChromatogramFile(
  filename: string,
  content: string | ArrayBuffer,
  sizeBytes?: number
): Promise<ParsedTablePreview> {
  const unsupported = checkUnsupportedInstrumentFormat(filename);
  if (unsupported) throw new Error(unsupported);

  const lower = filename.toLowerCase();
  const sha256Hash = await computeContentHash(content);

  let format: ParsedTablePreview['format'] = 'csv';
  let headers: string[] = [];
  let rows: Record<string, unknown>[] = [];

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    format = 'xlsx';
    const wb =
      typeof content === 'string'
        ? XLSX.read(content, { type: 'base64' })
        : XLSX.read(content, { type: 'array' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    headers = rows.length > 0 ? Object.keys(rows[0]) : [];
  } else if (lower.endsWith('.json')) {
    format = 'json';
    const text =
      typeof content === 'string'
        ? content
        : new TextDecoder().decode(new Uint8Array(content));
    const parsed = JSON.parse(text);
    const list: unknown[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.points)
      ? parsed.points
      : Array.isArray(parsed?.data)
      ? parsed.data
      : Array.isArray(parsed?.chromatogram)
      ? parsed.chromatogram
      : [];
    if (!Array.isArray(list)) {
      throw new Error('JSON must be an array of { time, response } records or contain a "points"/"data" array.');
    }
    rows = list
      .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
      .map((r) => r);
    headers = rows.length > 0 ? Object.keys(rows[0]) : [];
  } else {
    format = lower.endsWith('.txt') || lower.endsWith('.tsv') ? 'txt' : 'csv';
    const text =
      typeof content === 'string'
        ? content
        : new TextDecoder().decode(new Uint8Array(content));
    if (format === 'csv' && text.includes(',')) {
      const wb = XLSX.read(text, { type: 'string' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const sheetRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      if (sheetRows.length > 0) {
        rows = sheetRows;
        headers = Object.keys(sheetRows[0]);
      } else {
        ({ headers, rows } = parseDelimitedText(text));
      }
    } else {
      ({ headers, rows } = parseDelimitedText(text));
    }
  }

  const { timeCol, respCol } = guessColumns(headers);
  return {
    filename,
    format,
    headers,
    rows,
    suggestedTimeColumn: timeCol,
    suggestedResponseColumn: respCol,
    sha256Hash,
    sizeBytes:
      sizeBytes ??
      (typeof content === 'string' ? new TextEncoder().encode(content).byteLength : content.byteLength),
  };
}

/**
 * Validates mapped time/response rows strictly without silently discarding invalid points.
 * Converts seconds -> minutes cleanly for internal calculations.
 */
export function extractAndValidateSignal(
  rows: Record<string, unknown>[],
  timeColumn: string,
  responseColumn: string,
  timeUnit: ChromatogramTimeUnit
): { points: SignalPoint[]; report: ChromatogramValidationReport } {
  const issues: ChromatogramValidationIssue[] = [];
  if (!rows || rows.length === 0) {
    return {
      points: [],
      report: {
        isValid: false,
        totalRows: 0,
        validPoints: 0,
        missingValues: 0,
        invalidNumbers: 0,
        duplicateTimes: 0,
        nonMonotonicCount: 0,
        abnormalGaps: 0,
        medianStep: null,
        minTime: null,
        maxTime: null,
        minResponse: null,
        maxResponse: null,
        issues: [{ severity: 'error', code: 'EMPTY_DATASET', message: 'Dataset contains zero rows.' }],
      },
    };
  }

  if (!timeColumn || !responseColumn || timeColumn === responseColumn) {
    return {
      points: [],
      report: {
        isValid: false,
        totalRows: rows.length,
        validPoints: 0,
        missingValues: 0,
        invalidNumbers: 0,
        duplicateTimes: 0,
        nonMonotonicCount: 0,
        abnormalGaps: 0,
        medianStep: null,
        minTime: null,
        maxTime: null,
        minResponse: null,
        maxResponse: null,
        issues: [
          {
            severity: 'error',
            code: 'INVALID_MAPPING',
            message: 'Time column and detector response column must both be selected and distinct.',
          },
        ],
      },
    };
  }

  const unitFactor = timeUnit === 's' ? 1 / 60 : 1;
  const points: SignalPoint[] = [];
  let missingValues = 0;
  let invalidNumbers = 0;
  const badRows: number[] = [];

  for (let i = 0; i < rows.length; i++) {
    const rawT = rows[i][timeColumn];
    const rawY = rows[i][responseColumn];
    const tStr = rawT === undefined || rawT === null ? '' : String(rawT).trim();
    const yStr = rawY === undefined || rawY === null ? '' : String(rawY).trim();
    if (tStr === '' || yStr === '') {
      missingValues++;
      if (badRows.length < 10) badRows.push(i + 1);
      continue;
    }
    const tNum = Number(tStr);
    const yNum = Number(yStr);
    if (!Number.isFinite(tNum) || !Number.isFinite(yNum)) {
      invalidNumbers++;
      if (badRows.length < 10) badRows.push(i + 1);
      continue;
    }
    points.push({ t: tNum * unitFactor, y: yNum });
  }

  if (missingValues > 0) {
    issues.push({
      severity: 'warning',
      code: 'MISSING_VALUES',
      count: missingValues,
      rowIndices: badRows,
      message: `${missingValues} row(s) have blank/missing time or response values (excluded from numeric array; preserved in raw upload).`,
    });
  }
  if (invalidNumbers > 0) {
    issues.push({
      severity: 'warning',
      code: 'INVALID_NUMBERS',
      count: invalidNumbers,
      rowIndices: badRows,
      message: `${invalidNumbers} row(s) contain non-numeric/non-finite entries (check column mapping or decimal separators).`,
    });
  }

  // Check duplicate & non-monotonic time values
  let duplicateTimes = 0;
  let nonMonotonicCount = 0;
  const seen = new Set<number>();
  const steps: number[] = [];
  for (let i = 0; i < points.length; i++) {
    const roundedT = Number(points[i].t.toFixed(9));
    if (seen.has(roundedT)) duplicateTimes++;
    seen.add(roundedT);
    if (i > 0) {
      const dt = points[i].t - points[i - 1].t;
      if (dt < 0) nonMonotonicCount++;
      else if (dt > 0) steps.push(dt);
    }
  }

  if (duplicateTimes > 0) {
    issues.push({
      severity: 'warning',
      code: 'DUPLICATE_TIMES',
      count: duplicateTimes,
      message: `${duplicateTimes} duplicate retention time point(s) detected.`,
    });
  }
  if (nonMonotonicCount > 0) {
    issues.push({
      severity: 'error',
      code: 'NON_MONOTONIC',
      count: nonMonotonicCount,
      message: `${nonMonotonicCount} non-monotonic (decreasing) time step(s) detected. Sort or inspect raw export before peak integration.`,
    });
  }

  // Check abnormal sampling gaps (> 5× median positive step)
  let medianStep: number | null = null;
  let abnormalGaps = 0;
  if (steps.length >= 3) {
    const sortedSteps = [...steps].sort((a, b) => a - b);
    medianStep = sortedSteps[Math.floor(sortedSteps.length / 2)];
    for (const s of steps) {
      if (medianStep > 0 && s > medianStep * 5) abnormalGaps++;
    }
    if (abnormalGaps > 0) {
      issues.push({
        severity: 'warning',
        code: 'ABNORMAL_GAPS',
        count: abnormalGaps,
        message: `${abnormalGaps} abnormal sampling gap(s) (>5× median step of ${medianStep.toFixed(4)} min) detected.`,
      });
    }
  }

  if (points.length < 5) {
    issues.push({
      severity: 'error',
      code: 'TOO_FEW_POINTS',
      message: `At least 5 valid numerical points are required for chromatographic analysis (found ${points.length}).`,
    });
  }

  const minTime = points.length ? Math.min(...points.map((p) => p.t)) : null;
  const maxTime = points.length ? Math.max(...points.map((p) => p.t)) : null;
  const minResponse = points.length ? Math.min(...points.map((p) => p.y)) : null;
  const maxResponse = points.length ? Math.max(...points.map((p) => p.y)) : null;

  const hasError = issues.some((i) => i.severity === 'error');
  return {
    points,
    report: {
      isValid: !hasError,
      totalRows: rows.length,
      validPoints: points.length,
      missingValues,
      invalidNumbers,
      duplicateTimes,
      nonMonotonicCount,
      abnormalGaps,
      medianStep,
      minTime,
      maxTime,
      minResponse,
      maxResponse,
      issues,
    },
  };
}
