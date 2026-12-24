import JSZip from 'jszip';
import { XMLParser } from 'fast-xml-parser';
import { IntegrationConfigService, validateHttpsUrl } from './integrationConfigService';
import { ResearchDrugLabRepository } from './researchDrugLabRepository';
import type {
  ComputationalJobRecord,
  DoEDesignMethod,
  DoEExperimentDesign,
  DoEFactorSpec,
  DoEResponseSpec,
  DoERunRow,
  PKPDDataPoint,
  PKPDParametersInput,
  PKPDSimulationResult,
  ParsedDatasetSummary,
  StatisticalTestResult,
} from '../types/researchDrugLab';

const xmlParser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });

// ====================================================
// MATHEMATICAL HELPERS FOR P-VALUE APPROXIMATION
// ====================================================
function logGamma(z: number): number {
  const c = [
    76.18009172947146, -86.50532032941677, 24.01409824083091,
    -1.231739572450155, 0.001208650973866179, -0.000005395239384953,
  ];
  let x = z;
  let y = z;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < c.length; j++) {
    y += 1;
    ser += c[j] / y;
  }
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

function betacf(a: number, b: number, x: number): number {
  const MAXIT = 100;
  const EPS = 3e-7;
  const FPMIN = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

function regularizedBeta(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betacf(a, b, x)) / a;
  }
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

function twoTailedTTestPValue(tStat: number, df: number): number {
  if (df <= 0 || !Number.isFinite(tStat)) return 1;
  const x = df / (df + tStat * tStat);
  return Math.max(0, Math.min(1, regularizedBeta(df / 2, 0.5, x)));
}

function fTestPValue(fStat: number, df1: number, df2: number): number {
  if (fStat <= 0 || df1 <= 0 || df2 <= 0) return 1;
  const x = (df1 * fStat) / (df1 * fStat + df2);
  return Math.max(0, Math.min(1, 1 - regularizedBeta(df1 / 2, df2 / 2, x)));
}

function erfApprox(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-ax * ax);
  return sign * y;
}

function normalTwoTailedP(z: number): number {
  return Math.max(0, Math.min(1, 1 - erfApprox(Math.abs(z) / Math.SQRT2)));
}

function chiSquarePValue(chiSq: number, df: number): number {
  if (chiSq <= 0 || df <= 0) return 1;
  // Wilson-Hilferty approximation
  const z = (Math.pow(chiSq / df, 1 / 3) - (1 - 2 / (9 * df))) / Math.sqrt(2 / (9 * df));
  return Math.max(0, Math.min(1, 0.5 * (1 - erfApprox(z / Math.SQRT2))));
}

function summarizeNumericArray(vals: number[]) {
  const sorted = [...vals].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = vals.reduce((s, v) => s + v, 0) / n;
  const median = n % 2 === 1 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const variance = n > 1 ? vals.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1) : 0;
  const sd = Math.sqrt(variance);
  const q1 = sorted[Math.floor(n * 0.25)] ?? sorted[0];
  const q3 = sorted[Math.floor(n * 0.75)] ?? sorted[n - 1];
  const iqr = q3 - q1;
  const skewness =
    sd > 0 && n > 2
      ? vals.reduce((s, v) => s + ((v - mean) / sd) ** 3, 0) / n
      : 0;
  return { mean, median, sd, min: sorted[0], max: sorted[n - 1], q1, q3, iqr, skewness };
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export class ResearchDrugLabComputeServiceClass {
  // ====================================================
  // 1. DESIGN OF EXPERIMENTS (DoE) MATRIX GENERATOR
  // ====================================================
  public generateDoEMatrix(params: {
    userId: string;
    projectId?: string;
    title: string;
    method: DoEDesignMethod;
    factors: DoEFactorSpec[];
    responses: DoEResponseSpec[];
  }): DoEExperimentDesign {
    if (!params.factors || params.factors.length < 2) {
      throw new Error('At least 2 experimental factors are required for DoE matrix generation.');
    }
    const factors = params.factors.slice(0, 6);
    const k = factors.length;
    const emptyResponses = Object.fromEntries((params.responses || []).map((r) => [r.id, null]));

    const codedRows: number[][] = [];

    if (params.method === 'Full Factorial') {
      const total = Math.min(64, 1 << k);
      for (let i = 0; i < total; i++) {
        codedRows.push(factors.map((_, bit) => ((i >> bit) & 1 ? 1 : -1)));
      }
      // Add 3 center points
      for (let c = 0; c < 3; c++) codedRows.push(factors.map(() => 0));
    } else if (params.method === 'Fractional Factorial') {
      const baseK = Math.max(1, k - 1);
      const total = Math.min(32, 1 << baseK);
      for (let i = 0; i < total; i++) {
        const row = Array.from({ length: baseK }, (_, bit) => ((i >> bit) & 1 ? 1 : -1));
        const prod = row.reduce((p, v) => p * v, 1);
        codedRows.push([...row, prod]);
      }
      codedRows.push(factors.map(() => 0), factors.map(() => 0));
    } else if (params.method === 'Box-Behnken') {
      for (let a = 0; a < k; a++) {
        for (let b = a + 1; b < k; b++) {
          for (const sa of [-1, 1]) {
            for (const sb of [-1, 1]) {
              const row = factors.map(() => 0);
              row[a] = sa;
              row[b] = sb;
              codedRows.push(row);
            }
          }
        }
      }
      for (let c = 0; c < 3; c++) codedRows.push(factors.map(() => 0));
    } else if (params.method === 'Central Composite') {
      const alpha = round4(Math.pow(2, k / 4));
      const facCount = Math.min(16, 1 << Math.min(k, 4));
      for (let i = 0; i < facCount; i++) {
        codedRows.push(factors.map((_, bit) => ((i >> (bit % 4)) & 1 ? 1 : -1)));
      }
      for (let a = 0; a < k; a++) {
        const rLow = factors.map(() => 0);
        const rHigh = factors.map(() => 0);
        rLow[a] = -alpha;
        rHigh[a] = alpha;
        codedRows.push(rLow, rHigh);
      }
      for (let c = 0; c < 4; c++) codedRows.push(factors.map(() => 0));
    } else if (params.method === 'Mixture Design') {
      // Simplex-lattice {k, 2}
      for (let i = 0; i < k; i++) {
        const pure = factors.map((_, idx) => (idx === i ? 1 : -1));
        codedRows.push(pure);
        for (let j = i + 1; j < k; j++) {
          const bin = factors.map((_, idx) => (idx === i || idx === j ? 0 : -1));
          codedRows.push(bin);
        }
      }
      codedRows.push(factors.map(() => 0));
    } else {
      // Plackett-Burman 12-run generator row
      const seed = [1, 1, -1, 1, 1, 1, -1, -1, -1, 1, -1];
      for (let r = 0; r < 11; r++) {
        const row = factors.map((_, c) => seed[(r + c) % seed.length]);
        codedRows.push(row);
      }
      codedRows.push(factors.map(() => -1));
    }

    const runs: DoERunRow[] = codedRows.map((coded, idx) => {
      const factorValues: Record<string, number> = {};
      const codedValues: Record<string, number> = {};
      factors.forEach((f, fIdx) => {
        const code = coded[fIdx] ?? 0;
        codedValues[f.id] = code;
        const halfSpan = (f.highLevel - f.lowLevel) / 2;
        const center = Number.isFinite(f.centerLevel) ? f.centerLevel : (f.lowLevel + f.highLevel) / 2;
        factorValues[f.id] = round4(center + code * halfSpan);
      });
      return {
        stdOrder: idx + 1,
        runOrder: idx + 1,
        block: 1,
        factorValues,
        codedValues,
        observedResponses: { ...emptyResponses },
        runStatus: 'planned',
      };
    });

    const now = new Date().toISOString();
    const design: DoEExperimentDesign = {
      id: `doe_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: params.userId,
      projectId: params.projectId,
      title: params.title.trim() || `${params.method} Study`,
      method: params.method,
      factors,
      responses: params.responses || [],
      runs,
      createdAt: now,
      updatedAt: now,
    };
    return ResearchDrugLabRepository.saveDoEDesign(design);
  }

  // ====================================================
  // 2. FILE PARSER (CSV / TSV / JSON / XLSX) & CLEANER
  // ====================================================
  private parseDelimited(text: string, delimiter: string): Array<Record<string, string | number | null>> {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) throw new Error('Dataset must contain a header row and at least one data row.');

    const splitLine = (line: string) => {
      const cells: string[] = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (ch === delimiter && !inQuotes) {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    };

    const headers = splitLine(lines[0]).map((h, i) => h || `Column_${i + 1}`);
    const rows: Array<Record<string, string | number | null>> = [];
    for (let r = 1; r < lines.length; r++) {
      const vals = splitLine(lines[r]);
      const obj: Record<string, string | number | null> = {};
      headers.forEach((h, cIdx) => {
        const raw = vals[cIdx] ?? '';
        if (raw === '' || raw.toLowerCase() === 'na' || raw.toLowerCase() === 'null') {
          obj[h] = null;
        } else {
          const num = Number(raw);
          obj[h] = !Number.isNaN(num) && raw.trim() !== '' ? num : raw;
        }
      });
      rows.push(obj);
    }
    return rows;
  }

  private async parseXlsxBase64(base64Content: string): Promise<Array<Record<string, string | number | null>>> {
    const buf = Buffer.from(base64Content.replace(/^data:[^;]+;base64,/, ''), 'base64');
    const zip = await JSZip.loadAsync(buf);
    const sharedXml = await zip.file('xl/sharedStrings.xml')?.async('string');
    const sharedStrings: string[] = [];
    if (sharedXml) {
      const parsedShared = xmlParser.parse(sharedXml) as { sst?: { si?: unknown } };
      const si = parsedShared?.sst?.si;
      const arr = Array.isArray(si) ? si : si ? [si] : [];
      for (const item of arr as any[]) {
        if (typeof item?.t === 'string') sharedStrings.push(item.t);
        else if (item?.t?.['#text']) sharedStrings.push(String(item.t['#text']));
        else if (Array.isArray(item?.r)) sharedStrings.push(item.r.map((r: any) => r?.t?.['#text'] || r?.t || '').join(''));
        else sharedStrings.push('');
      }
    }

    const sheetFile = zip.file('xl/worksheets/sheet1.xml') || zip.file(/^xl\/worksheets\/sheet\d+\.xml$/)?.[0];
    if (!sheetFile) throw new Error('Could not find any worksheet inside XLSX archive.');
    const sheetXml = await sheetFile.async('string');
    const sheetParsed = xmlParser.parse(sheetXml) as { worksheet?: { sheetData?: { row?: unknown } } };
    const rawRows = sheetParsed?.worksheet?.sheetData?.row;
    const rowArr = Array.isArray(rawRows) ? rawRows : rawRows ? [rawRows] : [];
    if (rowArr.length < 2) throw new Error('XLSX sheet requires a header row and at least one data row.');

    const colLettersToIdx = (ref: string) => {
      const letters = ref.replace(/\d+/g, '');
      let idx = 0;
      for (let i = 0; i < letters.length; i++) {
        idx = idx * 26 + (letters.charCodeAt(i) - 64);
      }
      return Math.max(0, idx - 1);
    };

    const matrix: Array<Array<string | number | null>> = [];
    for (const r of rowArr as any[]) {
      const cellsRaw = Array.isArray(r.c) ? r.c : r.c ? [r.c] : [];
      const rowValues: Array<string | number | null> = [];
      for (const cell of cellsRaw) {
        const colIdx = cell?.['@_r'] ? colLettersToIdx(String(cell['@_r'])) : rowValues.length;
        const type = cell?.['@_t'];
        let val: string | number | null = cell?.v ?? cell?.is?.t ?? null;
        if (type === 's' && val !== null) {
          val = sharedStrings[Number(val)] ?? '';
        } else if (val !== null && type !== 'str' && type !== 'inlineStr') {
          const num = Number(val);
          if (!Number.isNaN(num)) val = num;
        }
        rowValues[colIdx] = val === '' ? null : val;
      }
      matrix.push(rowValues);
    }

    const headers = matrix[0].map((h, i) => (h !== null && h !== undefined && String(h).trim() ? String(h).trim() : `Col_${i + 1}`));
    return matrix.slice(1).map((rowVals) => {
      const obj: Record<string, string | number | null> = {};
      headers.forEach((h, i) => {
        obj[h] = rowVals[i] ?? null;
      });
      return obj;
    });
  }

  public summarizeRows(
    userId: string,
    fileName: string,
    fileFormat: ParsedDatasetSummary['fileFormat'],
    allRows: Array<Record<string, string | number | null>>,
    projectId?: string,
    datasetId?: string
  ): ParsedDatasetSummary {
    const colNames = Array.from(new Set(allRows.flatMap((r) => Object.keys(r))));
    const columns = colNames.map((name) => {
      const rawVals = allRows.map((r) => r[name]);
      const nonMissing = rawVals.filter((v) => v !== null && v !== undefined && v !== '');
      const missingCount = rawVals.length - nonMissing.length;
      const numericVals = nonMissing.map((v) => Number(v)).filter((n) => Number.isFinite(n));
      const isNumeric = nonMissing.length > 0 && numericVals.length >= nonMissing.length * 0.8;
      const uniqueCount = new Set(nonMissing.map((v) => String(v))).size;

      if (isNumeric && numericVals.length > 0) {
        const stats = summarizeNumericArray(numericVals);
        const lowFence = stats.q1 - 1.5 * stats.iqr;
        const highFence = stats.q3 + 1.5 * stats.iqr;
        const outlierIndices: number[] = [];
        allRows.forEach((row, idx) => {
          const val = Number(row[name]);
          if (row[name] !== null && Number.isFinite(val) && (val < lowFence || val > highFence)) {
            outlierIndices.push(idx);
          }
        });
        return {
          name,
          inferredType: 'numeric' as const,
          missingCount,
          uniqueCount,
          mean: round4(stats.mean),
          median: round4(stats.median),
          sd: round4(stats.sd),
          min: round4(stats.min),
          max: round4(stats.max),
          q1: round4(stats.q1),
          q3: round4(stats.q3),
          iqr: round4(stats.iqr),
          skewness: round4(stats.skewness),
          outlierIndices,
        };
      }
      return {
        name,
        inferredType: 'categorical' as const,
        missingCount,
        uniqueCount,
      };
    });

    const ds: ParsedDatasetSummary = {
      datasetId: datasetId || `ds_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId,
      projectId,
      fileName,
      fileFormat,
      rowCount: allRows.length,
      columnCount: columns.length,
      columns,
      previewRows: allRows.slice(0, 25),
      allRows,
      createdAt: new Date().toISOString(),
    };
    return ResearchDrugLabRepository.saveDataset(ds);
  }

  public async ingestDataset(params: {
    userId: string;
    projectId?: string;
    fileName: string;
    content: string;
    isBase64?: boolean;
  }): Promise<ParsedDatasetSummary> {
    const ext = params.fileName.split('.').pop()?.toLowerCase() || 'csv';
    let rows: Array<Record<string, string | number | null>> = [];
    let format: ParsedDatasetSummary['fileFormat'] = 'csv';

    if (ext === 'xlsx') {
      format = 'xlsx';
      rows = await this.parseXlsxBase64(params.content);
    } else if (ext === 'json') {
      format = 'json';
      const parsed = JSON.parse(params.content);
      const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.data) ? parsed.data : [];
      if (!arr.length) throw new Error('JSON file must contain an array of row objects.');
      rows = arr;
    } else if (ext === 'tsv') {
      format = 'tsv';
      rows = this.parseDelimited(params.content, '\t');
    } else {
      format = 'csv';
      rows = this.parseDelimited(params.content, ',');
    }

    return this.summarizeRows(params.userId, params.fileName, format, rows, params.projectId);
  }

  public cleanDataset(
    userId: string,
    datasetId: string,
    action: 'drop_missing' | 'impute_mean' | 'impute_median' | 'remove_duplicates'
  ): ParsedDatasetSummary {
    const ds = ResearchDrugLabRepository.getDataset(userId, datasetId);
    if (!ds) throw new Error('Dataset not found.');
    let rows = ds.allRows.map((r) => ({ ...r }));

    if (action === 'drop_missing') {
      rows = rows.filter((r) => Object.values(r).every((v) => v !== null && v !== undefined && v !== ''));
    } else if (action === 'remove_duplicates') {
      const seen = new Set<string>();
      rows = rows.filter((r) => {
        const key = JSON.stringify(r);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    } else {
      const colFill: Record<string, number> = {};
      ds.columns.forEach((c) => {
        if (c.inferredType === 'numeric') {
          colFill[c.name] = action === 'impute_mean' ? (c.mean ?? 0) : (c.median ?? 0);
        }
      });
      rows = rows.map((r) => {
        const next = { ...r };
        for (const [col, val] of Object.entries(colFill)) {
          if (next[col] === null || next[col] === undefined || next[col] === '') {
            next[col] = val;
          }
        }
        return next;
      });
    }

    return this.summarizeRows(userId, `${ds.fileName} (${action})`, ds.fileFormat, rows, ds.projectId, ds.datasetId);
  }

  // ====================================================
  // 3. STATISTICAL ANALYSIS & BIOPHARMACEUTICS ENGINE
  // ====================================================
  public runStatisticalAnalysis(params: {
    userId: string;
    datasetId: string;
    testType: StatisticalTestResult['testType'];
    columnA: string;
    columnB?: string;
    groupColumn?: string;
  }): StatisticalTestResult {
    const ds = ResearchDrugLabRepository.getDataset(params.userId, params.datasetId);
    if (!ds) throw new Error('Dataset not found.');
    const rows = ds.allRows;

    const extractNum = (col: string) =>
      rows.map((r) => Number(r[col])).filter((v, idx) => rows[idx][col] !== null && rows[idx][col] !== '' && Number.isFinite(v));

    if (params.testType === 't-test' || params.testType === 'non-parametric-mann-whitney') {
      let g1: number[] = [];
      let g2: number[] = [];
      if (params.groupColumn) {
        const groups = Array.from(new Set(rows.map((r) => String(r[params.groupColumn!] ?? '')).filter(Boolean)));
        if (groups.length < 2) throw new Error('Grouping column must contain at least 2 distinct groups.');
        g1 = rows.filter((r) => String(r[params.groupColumn!]) === groups[0]).map((r) => Number(r[params.columnA])).filter(Number.isFinite);
        g2 = rows.filter((r) => String(r[params.groupColumn!]) === groups[1]).map((r) => Number(r[params.columnA])).filter(Number.isFinite);
      } else if (params.columnB) {
        g1 = extractNum(params.columnA);
        g2 = extractNum(params.columnB);
      } else {
        throw new Error('Provide either a grouping column or a second numeric column.');
      }
      if (g1.length < 2 || g2.length < 2) throw new Error('Each group requires at least 2 valid numeric observations.');

      if (params.testType === 'non-parametric-mann-whitney') {
        const combined = [
          ...g1.map((v) => ({ v, grp: 1 })),
          ...g2.map((v) => ({ v, grp: 2 })),
        ].sort((a, b) => a.v - b.v);
        let r1 = 0;
        combined.forEach((item, idx) => {
          if (item.grp === 1) r1 += idx + 1;
        });
        const n1 = g1.length;
        const n2 = g2.length;
        const u1 = r1 - (n1 * (n1 + 1)) / 2;
        const u2 = n1 * n2 - u1;
        const u = Math.min(u1, u2);
        const meanU = (n1 * n2) / 2;
        const sdU = Math.sqrt((n1 * n2 * (n1 + n2 + 1)) / 12);
        const z = sdU > 0 ? (u - meanU) / sdU : 0;
        const p = normalTwoTailedP(z);
        return {
          testType: 'non-parametric-mann-whitney',
          title: `Mann-Whitney U Test: ${params.columnA}`,
          sampleSize: n1 + n2,
          statisticLabel: 'U statistic',
          statisticValue: round4(u),
          pValue: round4(p),
          effectSizeLabel: 'Rank-Biserial r',
          effectSizeValue: round4(Math.abs(z) / Math.sqrt(n1 + n2)),
          secondaryMetrics: { n1, n2, median1: round4(summarizeNumericArray(g1).median), median2: round4(summarizeNumericArray(g2).median), z: round4(z) },
          interpretation: p < 0.05 ? 'Statistically significant rank difference between groups (p < 0.05).' : 'No statistically significant rank difference at alpha = 0.05.',
          assumptionsNote: 'Non-parametric test; does not assume normality.',
          computedAt: new Date().toISOString(),
        };
      }

      const s1 = summarizeNumericArray(g1);
      const s2 = summarizeNumericArray(g2);
      const se = Math.sqrt((s1.sd ** 2) / g1.length + (s2.sd ** 2) / g2.length);
      const t = se > 0 ? (s1.mean - s2.mean) / se : 0;
      const dfNum = ((s1.sd ** 2) / g1.length + (s2.sd ** 2) / g2.length) ** 2;
      const dfDen =
        ((s1.sd ** 2) / g1.length) ** 2 / Math.max(1, g1.length - 1) +
        ((s2.sd ** 2) / g2.length) ** 2 / Math.max(1, g2.length - 1);
      const df = dfDen > 0 ? dfNum / dfDen : g1.length + g2.length - 2;
      const p = twoTailedTTestPValue(t, df);
      const pooledSd = Math.sqrt(((g1.length - 1) * s1.sd ** 2 + (g2.length - 1) * s2.sd ** 2) / Math.max(1, g1.length + g2.length - 2));
      const cohenD = pooledSd > 0 ? Math.abs(s1.mean - s2.mean) / pooledSd : 0;
      return {
        testType: 't-test',
        title: `Welch Two-Sample t-Test: ${params.columnA}`,
        sampleSize: g1.length + g2.length,
        statisticLabel: 't statistic',
        statisticValue: round4(t),
        pValue: round4(p),
        effectSizeLabel: "Cohen's d",
        effectSizeValue: round4(cohenD),
        secondaryMetrics: { df: round4(df), mean1: round4(s1.mean), sd1: round4(s1.sd), mean2: round4(s2.mean), sd2: round4(s2.sd) },
        interpretation: p < 0.05 ? 'Significant difference between group means (p < 0.05).' : 'No significant difference detected between group means at alpha = 0.05.',
        assumptionsNote: "Welch's t-test handles unequal variances; verify approximate normality for small samples.",
        chartSeries: [
          { group: 'Group 1', mean: round4(s1.mean), sd: round4(s1.sd) },
          { group: 'Group 2', mean: round4(s2.mean), sd: round4(s2.sd) },
        ],
        computedAt: new Date().toISOString(),
      };
    }

    if (params.testType === 'paired-t-test') {
      if (!params.columnB) throw new Error('Second paired column is required.');
      const pairs = rows
        .map((r) => [Number(r[params.columnA]), Number(r[params.columnB!])])
        .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
      if (pairs.length < 2) throw new Error('At least 2 complete numeric pairs are required.');
      const diffs = pairs.map(([a, b]) => a - b);
      const sdObj = summarizeNumericArray(diffs);
      const t = sdObj.sd > 0 ? sdObj.mean / (sdObj.sd / Math.sqrt(diffs.length)) : 0;
      const p = twoTailedTTestPValue(t, diffs.length - 1);
      return {
        testType: 'paired-t-test',
        title: `Paired t-Test: ${params.columnA} vs ${params.columnB}`,
        sampleSize: pairs.length,
        statisticLabel: 'Paired t',
        statisticValue: round4(t),
        pValue: round4(p),
        effectSizeLabel: "Cohen's dz",
        effectSizeValue: round4(sdObj.sd > 0 ? Math.abs(sdObj.mean) / sdObj.sd : 0),
        secondaryMetrics: { meanDiff: round4(sdObj.mean), sdDiff: round4(sdObj.sd), df: diffs.length - 1 },
        interpretation: p < 0.05 ? 'Significant paired mean shift detected (p < 0.05).' : 'No statistically significant paired difference at alpha = 0.05.',
        assumptionsNote: 'Assumes approximate normality of paired differences.',
        computedAt: new Date().toISOString(),
      };
    }

    if (params.testType === 'anova') {
      if (!params.groupColumn) throw new Error('Grouping categorical column is required for One-Way ANOVA.');
      const byGroup = new Map<string, number[]>();
      rows.forEach((r) => {
        const g = String(r[params.groupColumn!] ?? '').trim();
        const v = Number(r[params.columnA]);
        if (g && Number.isFinite(v)) {
          if (!byGroup.has(g)) byGroup.set(g, []);
          byGroup.get(g)!.push(v);
        }
      });
      const groups = Array.from(byGroup.entries()).filter(([, arr]) => arr.length > 0);
      if (groups.length < 2) throw new Error('At least 2 groups with numeric observations are needed for ANOVA.');
      const allVals = groups.flatMap(([, arr]) => arr);
      const grandMean = allVals.reduce((s, v) => s + v, 0) / allVals.length;
      let ssb = 0;
      let ssw = 0;
      const chartSeries: Array<{ group: string; mean: number; n: number }> = [];
      groups.forEach(([name, arr]) => {
        const m = arr.reduce((s, v) => s + v, 0) / arr.length;
        ssb += arr.length * (m - grandMean) ** 2;
        ssw += arr.reduce((s, v) => s + (v - m) ** 2, 0);
        chartSeries.push({ group: name, mean: round4(m), n: arr.length });
      });
      const df1 = groups.length - 1;
      const df2 = allVals.length - groups.length;
      const msb = ssb / Math.max(1, df1);
      const msw = ssw / Math.max(1, df2);
      const fStat = msw > 0 ? msb / msw : 0;
      const p = fTestPValue(fStat, df1, df2);
      const eta2 = ssb + ssw > 0 ? ssb / (ssb + ssw) : 0;
      return {
        testType: 'anova',
        title: `One-Way ANOVA: ${params.columnA} by ${params.groupColumn}`,
        sampleSize: allVals.length,
        statisticLabel: 'F statistic',
        statisticValue: round4(fStat),
        pValue: round4(p),
        effectSizeLabel: 'Eta-squared (η²)',
        effectSizeValue: round4(eta2),
        secondaryMetrics: { groups: groups.length, dfBetween: df1, dfWithin: df2, grandMean: round4(grandMean) },
        interpretation: p < 0.05 ? 'At least one group mean differs significantly (p < 0.05).' : 'No statistically significant difference across group means at alpha = 0.05.',
        assumptionsNote: 'Assumes independent groups, approximate normality, and homogeneity of variance.',
        chartSeries,
        computedAt: new Date().toISOString(),
      };
    }

    if (params.testType === 'chi-square') {
      if (!params.columnB) throw new Error('Second categorical column is required for Chi-Square test.');
      const colACats = Array.from(new Set(rows.map((r) => String(r[params.columnA] ?? '')).filter(Boolean)));
      const colBCats = Array.from(new Set(rows.map((r) => String(r[params.columnB!] ?? '')).filter(Boolean)));
      if (colACats.length < 2 || colBCats.length < 2) throw new Error('Both columns need at least 2 categories.');
      const counts = new Map<string, number>();
      let total = 0;
      rows.forEach((r) => {
        const a = String(r[params.columnA] ?? '');
        const b = String(r[params.columnB!] ?? '');
        if (a && b) {
          counts.set(`${a}__${b}`, (counts.get(`${a}__${b}`) || 0) + 1);
          total += 1;
        }
      });
      let chiSq = 0;
      colACats.forEach((a) => {
        const rowSum = colBCats.reduce((s, b) => s + (counts.get(`${a}__${b}`) || 0), 0);
        colBCats.forEach((b) => {
          const colSum = colACats.reduce((s, aa) => s + (counts.get(`${aa}__${b}`) || 0), 0);
          const expected = (rowSum * colSum) / Math.max(1, total);
          const obs = counts.get(`${a}__${b}`) || 0;
          if (expected > 0) chiSq += (obs - expected) ** 2 / expected;
        });
      });
      const df = (colACats.length - 1) * (colBCats.length - 1);
      const p = chiSquarePValue(chiSq, df);
      return {
        testType: 'chi-square',
        title: `Chi-Square Independence: ${params.columnA} vs ${params.columnB}`,
        sampleSize: total,
        statisticLabel: 'χ² statistic',
        statisticValue: round4(chiSq),
        pValue: round4(p),
        secondaryMetrics: { df, categoriesA: colACats.length, categoriesB: colBCats.length },
        interpretation: p < 0.05 ? 'Significant categorical association detected (p < 0.05).' : 'No significant categorical association detected at alpha = 0.05.',
        assumptionsNote: 'Assumes expected cell frequencies >= 5 for most cells.',
        computedAt: new Date().toISOString(),
      };
    }

    if (params.testType === 'dissolution-f1-f2') {
      if (!params.columnB) throw new Error('Select Reference column (A) and Test column (B).');
      const pairs = rows
        .map((r, idx) => ({ rVal: Number(r[params.columnA]), tVal: Number(r[params.columnB!]), label: `Pt ${idx + 1}` }))
        .filter((p) => Number.isFinite(p.rVal) && Number.isFinite(p.tVal));
      if (pairs.length < 3) throw new Error('USP/FDA f1 & f2 comparison requires at least 3 dissolution timepoints.');
      const sumR = pairs.reduce((s, p) => s + p.rVal, 0);
      const sumAbsDiff = pairs.reduce((s, p) => s + Math.abs(p.rVal - p.tVal), 0);
      const sumSqDiff = pairs.reduce((s, p) => s + (p.rVal - p.tVal) ** 2, 0);
      const f1 = sumR > 0 ? (sumAbsDiff / sumR) * 100 : 0;
      const n = pairs.length;
      const f2 = 50 * Math.log10(Math.pow(1 + sumSqDiff / n, -0.5) * 100);
      const similar = f1 <= 15 && f2 >= 50;
      return {
        testType: 'dissolution-f1-f2',
        title: `Dissolution Profile Comparison (f1 & f2): ${params.columnA} vs ${params.columnB}`,
        sampleSize: n,
        statisticLabel: 'Similarity Factor f2',
        statisticValue: round4(f2),
        secondaryMetrics: { differenceFactorF1: round4(f1), regulatoryTarget: 'f1 ≤ 15 and f2 ≥ 50', status: similar ? 'Similar' : 'Dissimilar' },
        interpretation: similar
          ? `Profiles meet FDA/EMA similarity criteria (f2 = ${round4(f2)} ≥ 50, f1 = ${round4(f1)} ≤ 15).`
          : `Profiles do NOT meet similarity criteria (f2 = ${round4(f2)}, f1 = ${round4(f1)}).`,
        assumptionsNote: 'FDA guideline assumes ≤ 12% RSD after first timepoint and minimum 3 timepoints with <=1 above 85% release.',
        chartSeries: pairs.map((p, i) => ({ point: `T${i + 1}`, reference: p.rVal, test: p.tVal })),
        computedAt: new Date().toISOString(),
      };
    }

    if (params.testType === 'dose-response-4pl') {
      if (!params.columnB) throw new Error('Select Dose/Concentration (A) and Response % (B).');
      const pts = rows
        .map((r) => ({ x: Number(r[params.columnA]), y: Number(r[params.columnB!]) }))
        .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
        .sort((a, b) => a.x - b.x);
      if (pts.length < 4) throw new Error('Dose-response curve analysis requires at least 4 concentration points.');
      const minY = Math.min(...pts.map((p) => p.y));
      const maxY = Math.max(...pts.map((p) => p.y));
      const halfY = minY + (maxY - minY) / 2;
      let ic50 = pts[Math.floor(pts.length / 2)].x;
      for (let i = 0; i < pts.length - 1; i++) {
        const y0 = pts[i].y;
        const y1 = pts[i + 1].y;
        if ((y0 <= halfY && y1 >= halfY) || (y0 >= halfY && y1 <= halfY)) {
          const frac = Math.abs(y1 - y0) > 0 ? (halfY - y0) / (y1 - y0) : 0.5;
          ic50 = pts[i].x + frac * (pts[i + 1].x - pts[i].x);
          break;
        }
      }
      return {
        testType: 'dose-response-4pl',
        title: `Dose-Response Half-Maximal Estimator: ${params.columnA} → ${params.columnB}`,
        sampleSize: pts.length,
        statisticLabel: 'Interpolated EC50 / IC50',
        statisticValue: round4(ic50),
        secondaryMetrics: { topResponse: round4(maxY), bottomResponse: round4(minY), midResponse: round4(halfY) },
        interpretation: `Half-maximal response (${round4(halfY)}) occurs near concentration ${round4(ic50)}.`,
        assumptionsNote: 'Empirical piecewise half-maximal interpolation; run nonlinear regression (4PL) for full confidence intervals.',
        chartSeries: pts.map((p) => ({ dose: p.x, response: p.y })),
        computedAt: new Date().toISOString(),
      };
    }

    // Correlation / Regression / Stability shelf-life (y = mx + b)
    if (!params.columnB) throw new Error('Two numeric columns (X and Y) are required.');
    const pairs = rows
      .map((r) => [Number(r[params.columnA]), Number(r[params.columnB!])])
      .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
    if (pairs.length < 3) throw new Error('At least 3 numeric X/Y pairs are required.');
    const n = pairs.length;
    const meanX = pairs.reduce((s, [x]) => s + x, 0) / n;
    const meanY = pairs.reduce((s, [, y]) => s + y, 0) / n;
    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    pairs.forEach(([x, y]) => {
      sxx += (x - meanX) ** 2;
      syy += (y - meanY) ** 2;
      sxy += (x - meanX) * (y - meanY);
    });
    const slope = sxx > 0 ? sxy / sxx : 0;
    const intercept = meanY - slope * meanX;
    const r = sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
    const r2 = r * r;
    const tStat = Math.abs(r) < 1 ? r * Math.sqrt((n - 2) / (1 - r2)) : 0;
    const pVal = twoTailedTTestPValue(tStat, n - 2);
    const t90 = slope < 0 ? (90 - intercept) / slope : null;

    return {
      testType: params.testType,
      title:
        params.testType === 'stability-shelf-life'
          ? `Stability Assay Linear Regression: ${params.columnB} over ${params.columnA}`
          : `${params.testType === 'correlation' ? 'Pearson Correlation' : 'Linear Regression'}: ${params.columnA} vs ${params.columnB}`,
      sampleSize: n,
      statisticLabel: params.testType === 'correlation' ? 'Pearson r' : 'Coefficient of Determination R²',
      statisticValue: round4(params.testType === 'correlation' ? r : r2),
      pValue: round4(pVal),
      secondaryMetrics: {
        slope: round4(slope),
        intercept: round4(intercept),
        r: round4(r),
        r2: round4(r2),
        ...(t90 !== null ? { estimatedT90Time: round4(t90) } : {}),
      },
      interpretation:
        params.testType === 'stability-shelf-life'
          ? `Assay slope = ${round4(slope)}/unit time (R² = ${round4(r2)}).${t90 !== null ? ` Projected point reaching 90% assay ≈ ${round4(t90)} time units.` : ' Non-declining slope observed.'}`
          : `Fitted model: y = ${round4(slope)}x + ${round4(intercept)} (r = ${round4(r)}, R² = ${round4(r2)}, p = ${round4(pVal)}).`,
      assumptionsNote: 'OLS linear fit assumes linearity, homoscedasticity, and independent errors.',
      chartSeries: pairs.slice(0, 60).map(([x, y]) => ({ x, observedY: y, fittedY: round4(slope * x + intercept) })),
      computedAt: new Date().toISOString(),
    };
  }

  public async buildXlsxBuffer(headers: string[], rows: Array<Record<string, unknown>>): Promise<Buffer> {
    const zip = new JSZip();
    const esc = (v: unknown) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const colName = (idx: number) => {
      let s = '';
      let n = idx + 1;
      while (n > 0) {
        const rem = (n - 1) % 26;
        s = String.fromCharCode(65 + rem) + s;
        n = Math.floor((n - 1) / 26);
      }
      return s;
    };

    const xmlRows: string[] = [];
    const headerCells = headers
      .map((h, cIdx) => `<c r="${colName(cIdx)}1" t="inlineStr"><is><t>${esc(h)}</t></is></c>`)
      .join('');
    xmlRows.push(`<row r="1">${headerCells}</row>`);

    rows.forEach((r, rIdx) => {
      const rowNum = rIdx + 2;
      const cells = headers
        .map((h, cIdx) => {
          const val = r[h];
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${colName(cIdx)}${rowNum}"><v>${val}</v></c>`;
          }
          return `<c r="${colName(cIdx)}${rowNum}" t="inlineStr"><is><t>${esc(val)}</t></is></c>`;
        })
        .join('');
      xmlRows.push(`<row r="${rowNum}">${cells}</row>`);
    });

    zip.file(
      '[Content_Types].xml',
      '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'
    );
    zip.file(
      '_rels/.rels',
      '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'
    );
    zip.file(
      'xl/workbook.xml',
      '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Dataset" sheetId="1" r:id="rId1"/></sheets></workbook>'
    );
    zip.file(
      'xl/_rels/workbook.xml.rels',
      '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'
    );
    zip.file(
      'xl/worksheets/sheet1.xml',
      `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${xmlRows.join('')}</sheetData></worksheet>`
    );

    return zip.generateAsync({ type: 'nodebuffer' });
  }

  // ====================================================
  // 4. SMILES SUBSTRUCTURE FINGERPRINT & TANIMOTO SIMILARITY
  // ====================================================
  public computeSmilesSimilarity(smilesA: string, smilesB: string) {
    const extractTokens = (smi: string): Set<string> => {
      const s = smi.trim();
      const tokens = new Set<string>();
      for (let i = 0; i < s.length - 1; i++) tokens.add(`2g:${s.slice(i, i + 2)}`);
      for (let i = 0; i < s.length - 2; i++) tokens.add(`3g:${s.slice(i, i + 3)}`);
      const features = [
        ['carbonyl', /C\(=O\)/g],
        ['carboxyl', /C\(=O\)O/g],
        ['amide', /C\(=O\)N/g],
        ['sulfone', /S\(=O\)\(=O\)/g],
        ['fluoro', /F/g],
        ['chloro', /Cl/g],
        ['aromatic', /[a-z]/g],
        ['nitrile', /C#N/g],
        ['ring', /\d/g],
      ] as const;
      features.forEach(([label, regex]) => {
        const matches = s.match(regex);
        if (matches) tokens.add(`feat:${label}:${Math.min(5, matches.length)}`);
      });
      return tokens;
    };

    const setA = extractTokens(smilesA);
    const setB = extractTokens(smilesB);
    let intersection = 0;
    setA.forEach((t) => {
      if (setB.has(t)) intersection += 1;
    });
    const union = setA.size + setB.size - intersection;
    const tanimoto = union > 0 ? round4(intersection / union) : 0;

    return {
      tanimotoScore: tanimoto,
      sharedFeaturesCount: intersection,
      totalUnionFeatures: union,
      methodNote: 'Calculated SMILES Shingle & Functional-Group Jaccard/Tanimoto Similarity (in silico descriptor comparison; experimental SAR potency requires bioassay confirmation).',
    };
  }

  // ====================================================
  // 5. EDUCATIONAL PK / PD MATHEMATICAL MODELING
  // ====================================================
  public runPkPdSimulation(input: PKPDParametersInput): PKPDSimulationResult {
    const ke = Math.max(0.001, input.clearanceLPerHr / Math.max(0.5, input.vdL));
    const halfLifeHr = Math.LN2 / ke;
    const steps = Math.min(240, Math.max(24, Math.round(input.durationHr * 4)));
    const dt = input.durationHr / steps;

    const series: PKPDDataPoint[] = [];
    let cmax = 0;
    let tmax = 0;
    let peakPd = 0;

    for (let i = 0; i <= steps; i++) {
      const t = i * dt;
      let totalConc = 0;

      for (let d = 0; d < input.dosesCount; d++) {
        const tDose = d * input.tauHr;
        if (t < tDose) continue;
        const elapsed = t - tDose;
        if (input.route === 'iv_bolus') {
          totalConc += (input.doseMg / Math.max(0.5, input.vdL)) * Math.exp(-ke * elapsed);
        } else {
          const ka = Math.max(ke + 0.05, input.kaPerHr);
          const fDose = input.bioavailabilityF * input.doseMg;
          const coeff = (fDose * ka) / (Math.max(0.5, input.vdL) * (ka - ke));
          totalConc += Math.max(0, coeff * (Math.exp(-ke * elapsed) - Math.exp(-ka * elapsed)));
        }
      }

      const hillNum = Math.pow(Math.max(0, totalConc), input.hillCoefficient);
      const hillDen = Math.pow(Math.max(0.001, input.ec50MgPerL), input.hillCoefficient) + hillNum;
      const pdEffect = hillDen > 0 ? (input.emaxPct * hillNum) / hillDen : 0;

      if (totalConc > cmax) {
        cmax = totalConc;
        tmax = t;
      }
      if (pdEffect > peakPd) peakPd = pdEffect;

      series.push({
        timeHr: round4(t),
        plasmaConcMgL: round4(totalConc),
        pdEffectPct: round4(pdEffect),
      });
    }

    const aucTau = (input.bioavailabilityF * input.doseMg) / Math.max(0.01, input.clearanceLPerHr);
    const cssAvg = aucTau / Math.max(1, input.tauHr);

    return {
      parameters: input,
      metrics: {
        kePerHr: round4(ke),
        halfLifeHr: round4(halfLifeHr),
        cmaxMgL: round4(cmax),
        tmaxHr: round4(tmax),
        auc0ToTauMgHrL: round4(aucTau),
        cssAvgMgL: round4(cssAvg),
        peakPdEffectPct: round4(peakPd),
      },
      series,
      disclaimer:
        'Educational Mathematical Simulation Only: Uses standard one-compartment first-order equations and the Hill Emax model for pharmacology education and research planning. Do NOT use for clinical dosing or patient care.',
    };
  }

  // ====================================================
  // 6. MOLECULAR DOCKING & ADMET JOB DISPATCHER (HONEST EXTERNAL WORKER CHECK)
  // ====================================================
  public async dispatchDockingJob(params: {
    userId: string;
    projectId?: string;
    targetPdbId: string;
    ligandSmiles: string;
    ligandName: string;
    gridCenter?: { x: number; y: number; z: number };
    boxSize?: { x: number; y: number; z: number };
  }): Promise<ComputationalJobRecord> {
    const now = new Date().toISOString();
    const id = `dock_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const rt = IntegrationConfigService.getRuntimeConfig('docking_engine');

    const baseJob: ComputationalJobRecord = {
      id,
      userId: params.userId,
      projectId: params.projectId,
      jobType: 'docking',
      title: `Docking: ${params.ligandName} → PDB ${params.targetPdbId}`,
      status: 'queued',
      progressPct: 0,
      inputSummary: {
        targetPdbId: params.targetPdbId,
        ligandName: params.ligandName,
        ligandSmiles: params.ligandSmiles,
        gridCenter: params.gridCenter,
        boxSize: params.boxSize,
      },
      createdAt: now,
      updatedAt: now,
    };

    if (!rt.isEnabled || !rt.publicConfig.endpoint?.trim()) {
      baseJob.status = 'configuration_required';
      baseJob.errorCode = 'docking_engine_unconfigured';
      baseJob.errorMessage =
        'No external AutoDock Vina / GNINA docking worker endpoint is configured. RxScholar does not fabricate synthetic binding affinities or kcal/mol scores.';
      baseJob.setupInstructions =
        '1. Deploy a container running AutoDock Vina / Smina / GNINA exposing HTTPS POST /dock.\n2. Open Admin Panel → API & Integrations → Molecular Docking Worker (docking_engine).\n3. Set the HTTPS endpoint URL and optional Bearer API key, then re-run this docking job.';
      return ResearchDrugLabRepository.saveJob(baseJob);
    }

    try {
      const endpoint = validateHttpsUrl(rt.publicConfig.endpoint).toString();
      baseJob.status = 'running';
      baseJob.startedAt = now;
      baseJob.progressPct = 40;
      ResearchDrugLabRepository.saveJob(baseJob);

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (rt.secrets.apiKey) headers.Authorization = `Bearer ${rt.secrets.apiKey}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(baseJob.inputSummary),
      });
      if (!res.ok) {
        baseJob.status = 'failed';
        baseJob.errorCode = `http_${res.status}`;
        baseJob.errorMessage = `Docking worker returned HTTP ${res.status}.`;
        baseJob.completedAt = new Date().toISOString();
        return ResearchDrugLabRepository.saveJob(baseJob);
      }
      const data = (await res.json()) as Record<string, unknown>;
      baseJob.status = 'completed';
      baseJob.progressPct = 100;
      baseJob.resultPayload = data;
      baseJob.completedAt = new Date().toISOString();
      return ResearchDrugLabRepository.saveJob(baseJob);
    } catch (err: any) {
      baseJob.status = 'failed';
      baseJob.errorCode = 'docking_worker_error';
      baseJob.errorMessage = err?.message || 'Failed to contact external docking worker.';
      baseJob.completedAt = new Date().toISOString();
      return ResearchDrugLabRepository.saveJob(baseJob);
    }
  }

  public async dispatchAdmetJob(params: {
    userId: string;
    projectId?: string;
    compoundName: string;
    smiles: string;
  }): Promise<ComputationalJobRecord> {
    const now = new Date().toISOString();
    const id = `admet_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const rt = IntegrationConfigService.getRuntimeConfig('admet_engine');

    const baseJob: ComputationalJobRecord = {
      id,
      userId: params.userId,
      projectId: params.projectId,
      jobType: 'admet',
      title: `ADMET Prediction: ${params.compoundName}`,
      status: 'queued',
      progressPct: 0,
      inputSummary: { compoundName: params.compoundName, smiles: params.smiles },
      createdAt: now,
      updatedAt: now,
    };

    if (!rt.isEnabled || !rt.publicConfig.endpoint?.trim()) {
      baseJob.status = 'configuration_required';
      baseJob.errorCode = 'admet_engine_unconfigured';
      baseJob.errorMessage =
        'No external computational ADMET prediction microservice (RDKit/DeepChem/ADMETlab) is configured. RxScholar never invents synthetic hERG, Ames, or CYP450 probabilities.';
      baseJob.setupInstructions =
        '1. Host an HTTPS ADMET ML prediction service (POST /predict accepting {"smiles": "..."}).\n2. Open Admin Panel → API & Integrations → Computational ADMET Predictor Service (admet_engine).\n3. Enter the HTTPS endpoint URL and optional API key, then re-run.';
      return ResearchDrugLabRepository.saveJob(baseJob);
    }

    try {
      const endpoint = validateHttpsUrl(rt.publicConfig.endpoint).toString();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (rt.secrets.apiKey) headers.Authorization = `Bearer ${rt.secrets.apiKey}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ smiles: params.smiles, compoundName: params.compoundName }),
      });
      if (!res.ok) {
        baseJob.status = 'failed';
        baseJob.errorCode = `http_${res.status}`;
        baseJob.errorMessage = `ADMET engine returned HTTP ${res.status}.`;
        baseJob.completedAt = new Date().toISOString();
        return ResearchDrugLabRepository.saveJob(baseJob);
      }
      const data = (await res.json()) as Record<string, unknown>;
      baseJob.status = 'completed';
      baseJob.progressPct = 100;
      baseJob.resultPayload = data;
      baseJob.completedAt = new Date().toISOString();
      return ResearchDrugLabRepository.saveJob(baseJob);
    } catch (err: any) {
      baseJob.status = 'failed';
      baseJob.errorCode = 'admet_worker_error';
      baseJob.errorMessage = err?.message || 'Failed to contact external ADMET microservice.';
      baseJob.completedAt = new Date().toISOString();
      return ResearchDrugLabRepository.saveJob(baseJob);
    }
  }
}

export const ResearchDrugLabComputeService = new ResearchDrugLabComputeServiceClass();
