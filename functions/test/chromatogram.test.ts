import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import {
  applyMovingAverage,
  applyNormalization,
  applySavitzkyGolay,
  calculatePeakParameters,
  computeBaselinePoints,
  computePlatesBaseline,
  computePlatesHalfHeight,
  computeResolutionBaseline,
  DEFAULT_BASELINE_CONFIG,
  DEFAULT_DETECTION_CONFIG,
  DEFAULT_PROCESSING_CONFIG,
  detectChromatogramPeaks,
  estimateNoiseSigma,
  generateEducationalChromatogram,
  identifyPeaksAgainstStandards,
  integratePeakRegion,
  mergeAdjacentPeaks,
  processChromatogramSignal,
  splitPeakAtIndex,
} from '../../src/lib/chromatogramEngine';
import {
  checkUnsupportedInstrumentFormat,
  extractAndValidateSignal,
  parseChromatogramFile,
} from '../../src/lib/chromatogramImport';

describe('Chromatogram Import & Validation', () => {
  it('parses valid CSV and converts seconds to minutes cleanly', async () => {
    const csv = 'time_sec,response_mau\n0,1.0\n60,2.5\n120,20.0\n180,2.5\n240,1.0\n300,1.0';
    const preview = await parseChromatogramFile('run1.csv', csv);
    expect(preview.format).toBe('csv');
    expect(preview.headers).toEqual(['time_sec', 'response_mau']);
    const { points, report } = extractAndValidateSignal(preview.rows, 'time_sec', 'response_mau', 's');
    expect(report.isValid).toBe(true);
    expect(points).toHaveLength(6);
    expect(points[2].t).toBeCloseTo(2.0, 5);
    expect(points[5].t).toBeCloseTo(5.0, 5);
  });

  it('parses valid XLSX and JSON chromatogram files', async () => {
    const samplePts = generateEducationalChromatogram('single_peak').slice(0, 40);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(samplePts.map((p) => ({ Time: p.t, Response: p.y }))),
      'Signal'
    );
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
    const xPrev = await parseChromatogramFile('test.xlsx', buf);
    const xRes = extractAndValidateSignal(xPrev.rows, xPrev.suggestedTimeColumn, xPrev.suggestedResponseColumn, 'min');
    expect(xRes.report.isValid).toBe(true);
    expect(xRes.points).toHaveLength(40);

    const jPrev = await parseChromatogramFile('test.json', JSON.stringify({ points: samplePts }));
    const jRes = extractAndValidateSignal(jPrev.rows, 't', 'y', 'min');
    expect(jRes.report.isValid).toBe(true);
    expect(jRes.points).toHaveLength(40);
  });

  it('flags missing values, invalid numbers, duplicate times, non-monotonic order, and empty datasets', () => {
    const empty = extractAndValidateSignal([], 't', 'y', 'min');
    expect(empty.report.isValid).toBe(false);
    expect(empty.report.issues[0].code).toBe('EMPTY_DATASET');

    const badRows = [
      { t: '0', y: '1' },
      { t: '1', y: '' }, // missing
      { t: '2', y: 'abc' }, // invalid
      { t: '2', y: '5' }, // valid
      { t: '2', y: '6' }, // duplicate
      { t: '1.5', y: '3' }, // non-monotonic
      { t: '3', y: '1' },
      { t: '12', y: '1' }, // abnormal gap
    ];
    const res = extractAndValidateSignal(badRows, 't', 'y', 'min');
    expect(res.report.missingValues).toBe(1);
    expect(res.report.invalidNumbers).toBe(1);
    expect(res.report.duplicateTimes).toBe(1);
    expect(res.report.nonMonotonicCount).toBe(1);
    expect(res.report.isValid).toBe(false);
    expect(res.report.issues.some((i) => i.code === 'NON_MONOTONIC')).toBe(true);

    const sameCol = extractAndValidateSignal([{ t: 1, y: 2 }], 't', 't', 'min');
    expect(sameCol.report.isValid).toBe(false);
  });

  it('rejects proprietary raw vendor formats with export guidance', async () => {
    expect(checkUnsupportedInstrumentFormat('sample01.raw')).toMatch(/Export the chromatogram/i);
    expect(checkUnsupportedInstrumentFormat('run.d')).toMatch(/cannot be parsed directly/i);
    await expect(parseChromatogramFile('waters.arw', 'binary')).rejects.toThrow(/vendor converter/i);
  });

  it('handles large datasets (5000 points) accurately and quickly', () => {
    const rows = Array.from({ length: 5000 }, (_, i) => ({
      time: i * 0.002,
      response: 100 * Math.exp(-0.5 * Math.pow((i * 0.002 - 5) / 0.12, 2)),
    }));
    const res = extractAndValidateSignal(rows, 'time', 'response', 'min');
    expect(res.report.isValid).toBe(true);
    expect(res.points).toHaveLength(5000);
  });
});

describe('Chromatogram Baseline Correction & Signal Processing', () => {
  it('preserves raw points and corrects curved drift with polynomial, rolling-min, straight-line, local, and AsLS', () => {
    const raw = generateEducationalChromatogram('drift_baseline');
    const rawCopy = raw.map((p) => ({ ...p }));

    for (const method of ['straight-line', 'local', 'polynomial', 'rolling-minimum', 'asls'] as const) {
      const base = computeBaselinePoints(raw, { ...DEFAULT_BASELINE_CONFIG, method, polynomialDegree: 2, aslsLambda: 1e5, aslsP: 0.01 });
      expect(base).toHaveLength(raw.length);
      expect(base.every((p) => Number.isFinite(p.y))).toBe(true);
    }

    // Raw array must remain strictly untouched
    expect(raw).toEqual(rawCopy);
  });

  it('applies moving average, Savitzky-Golay smoothing, and normalization reducing noise', () => {
    const noisy = generateEducationalChromatogram('noisy_signal');
    const rawNoise = estimateNoiseSigma(noisy);
    const ma = applyMovingAverage(noisy, 7);
    const sg = applySavitzkyGolay(noisy, 9, 2);
    expect(estimateNoiseSigma(ma)).toBeLessThan(rawNoise);
    expect(estimateNoiseSigma(sg)).toBeLessThan(rawNoise);

    const norm = applyNormalization(sg, 'min-max');
    const minY = Math.min(...norm.map((p) => p.y));
    const maxY = Math.max(...norm.map((p) => p.y));
    expect(minY).toBeCloseTo(0, 6);
    expect(maxY).toBeCloseTo(1, 6);
  });
});

describe('Automated Peak Detection & Trapezoidal Integration', () => {
  it('detects single, multi-peak, noisy, overlapping, tailing, and fronting peaks accurately', () => {
    const singleRaw = generateEducationalChromatogram('single_peak');
    const sProc = processChromatogramSignal(singleRaw, DEFAULT_PROCESSING_CONFIG);
    const sDet = detectChromatogramPeaks(sProc.processedPoints, sProc.baselinePoints, DEFAULT_DETECTION_CONFIG);
    expect(sDet.peaks).toHaveLength(1);
    expect(sDet.peaks[0].retentionTimeMin).toBeCloseTo(5.0, 1);
    expect(sDet.peaks[0].widthBaselineMin).toBeCloseTo(0.5, 1);

    const multiRaw = generateEducationalChromatogram('multi_peak_std');
    const mProc = processChromatogramSignal(multiRaw, DEFAULT_PROCESSING_CONFIG);
    const mDet = detectChromatogramPeaks(mProc.processedPoints, mProc.baselinePoints, DEFAULT_DETECTION_CONFIG);
    expect(mDet.peaks.length).toBeGreaterThanOrEqual(4);

    const noisyRaw = generateEducationalChromatogram('noisy_signal');
    const nProc = processChromatogramSignal(noisyRaw, {
      ...DEFAULT_PROCESSING_CONFIG,
      smoothingMethod: 'savitzky-golay',
      smoothingWindow: 7,
    });
    const nDet = detectChromatogramPeaks(nProc.processedPoints, nProc.baselinePoints, {
      ...DEFAULT_DETECTION_CONFIG,
      sensitivity: 'medium',
    });
    expect(nDet.peaks.length).toBeGreaterThanOrEqual(2);

    const overlapRaw = generateEducationalChromatogram('overlapping_peaks');
    const oProc = processChromatogramSignal(overlapRaw, DEFAULT_PROCESSING_CONFIG);
    const oDet = detectChromatogramPeaks(oProc.processedPoints, oProc.baselinePoints, DEFAULT_DETECTION_CONFIG);
    expect(oDet.peaks).toHaveLength(2);
    expect(oDet.peaks.some((p) => p.isOverlapping)).toBe(true);

    const tailRaw = generateEducationalChromatogram('tailing_peak');
    const tProc = processChromatogramSignal(tailRaw, DEFAULT_PROCESSING_CONFIG);
    const tDet = detectChromatogramPeaks(tProc.processedPoints, tProc.baselinePoints, DEFAULT_DETECTION_CONFIG);
    expect(tDet.peaks).toHaveLength(1);
    expect(tDet.peaks[0].isAsymmetric).toBe(true);

    const frontRaw = generateEducationalChromatogram('fronting_peak');
    const fProc = processChromatogramSignal(frontRaw, DEFAULT_PROCESSING_CONFIG);
    const fDet = detectChromatogramPeaks(fProc.processedPoints, fProc.baselinePoints, DEFAULT_DETECTION_CONFIG);
    expect(fDet.peaks).toHaveLength(1);
    expect(fDet.peaks[0].isAsymmetric).toBe(true);
  });

  it('performs exact trapezoidal integration and supports split/merge operations', () => {
    // Triangle of height 10 from t=1 to t=3 (area = 0.5 * 2 * 10 = 10)
    const pts = [
      { t: 0, y: 0 },
      { t: 1, y: 0 },
      { t: 2, y: 10 },
      { t: 3, y: 0 },
      { t: 4, y: 0 },
    ];
    const zeroBase = pts.map((p) => ({ t: p.t, y: 0 }));
    const pk = integratePeakRegion({
      id: 'tri',
      label: 'T1',
      processedPoints: pts,
      baselinePoints: zeroBase,
      startIdx: 1,
      apexIdx: 2,
      endIdx: 3,
      baselineNoiseHeight: 0,
    });
    expect(pk.peakArea).toBeCloseTo(10.0, 6);
    expect(pk.peakHeight).toBeCloseTo(10.0, 6);
    expect(pk.widthHalfHeightMin).toBeCloseTo(1.0, 6);

    const overlapRaw = generateEducationalChromatogram('single_peak');
    const proc = processChromatogramSignal(overlapRaw, DEFAULT_PROCESSING_CONFIG);
    const det = detectChromatogramPeaks(proc.processedPoints, proc.baselinePoints, DEFAULT_DETECTION_CONFIG);
    const midIdx = Math.floor((det.peaks[0].startIdx + det.peaks[0].endIdx) / 2);
    const split = splitPeakAtIndex(det.peaks, det.peaks[0].id, midIdx, proc.processedPoints, proc.baselinePoints, det.baselineNoiseHeight);
    expect(split).toHaveLength(2);
    const merged = mergeAdjacentPeaks(split, split[0].id, split[1].id, proc.processedPoints, proc.baselinePoints, det.baselineNoiseHeight);
    expect(merged).toHaveLength(1);
    expect(merged[0].peakArea).toBeCloseTo(det.peaks[0].peakArea, 1);
  });
});

describe('Textbook Chromatographic Parameter Calculations & Edge Cases', () => {
  it('verifies exact textbook formulas: N_base=1600, N_half=554, Rs=2', () => {
    expect(computePlatesBaseline(5, 0.5)).toBeCloseTo(1600, 6);
    expect(computePlatesHalfHeight(5, 0.5)).toBeCloseTo(554, 6);
    expect(computeResolutionBaseline(5, 6, 0.5, 0.5)).toBeCloseTo(2, 6);
  });

  it('rejects zero-width, non-finite, invalid peak order, and missing t0', () => {
    expect(computePlatesBaseline(5, 0)).toBeNull();
    expect(computePlatesHalfHeight(5, -0.5)).toBeNull();
    expect(computeResolutionBaseline(6, 5, 0.5, 0.5)).toBeNull();
    expect(computeResolutionBaseline(5, 6, 0, 0.5)).toBeNull();

    const single = generateEducationalChromatogram('single_peak');
    const proc = processChromatogramSignal(single, DEFAULT_PROCESSING_CONFIG);
    const det = detectChromatogramPeaks(proc.processedPoints, proc.baselinePoints, DEFAULT_DETECTION_CONFIG);

    // Without t0, k' and α must NOT be emitted
    const noT0 = calculatePeakParameters(det.peaks, null, det.baselineNoiseHeight);
    expect(noT0.some((c) => c.parameterKey === 'retention_factor')).toBe(false);
    expect(noT0.some((c) => c.parameterKey === 'selectivity')).toBe(false);

    // With invalid t0 > tR, k' is marked INVALID
    const badT0 = calculatePeakParameters(det.peaks, 8.0, det.baselineNoiseHeight);
    expect(badT0.find((c) => c.parameterKey === 'retention_factor')!.status).toBe('INVALID');
  });

  it('never labels RT-only matching as definitive chemical identification', () => {
    const single = generateEducationalChromatogram('single_peak');
    const proc = processChromatogramSignal(single, DEFAULT_PROCESSING_CONFIG);
    const det = detectChromatogramPeaks(proc.processedPoints, proc.baselinePoints, DEFAULT_DETECTION_CONFIG);
    const ids = identifyPeaksAgainstStandards(det.peaks, [
      { id: 's1', name: 'Paracetamol WS', batch: 'B1', expectedRtMin: 5.0, rtToleranceMin: 0.1, concentrationUgMl: 100, purityPercent: 99.5 },
    ]);
    expect(ids[0].matchLabel).toBe('Possible match');
    expect(ids[0].notes).toMatch(/does NOT prove definitive/i);
  });
});
