import { describe, expect, it } from 'vitest';
import {
  calculateCalibrationCurve,
  calculateRfFromDistances,
  calculateRfFromPlateCoords,
  evaluateGCSST,
  evaluateHPTLCSuitability,
  generateSimulatedGCChromatogram,
  generateSimulatedHPTLCDensitogram,
  quantifyUnknownSample,
} from '../../src/lib/gcHptlcEngine';
import {
  DEFAULT_DETECTION_CONFIG,
  DEFAULT_PROCESSING_CONFIG,
  detectChromatogramPeaks,
  processChromatogramSignal,
} from '../../src/lib/chromatogramEngine';
import {
  checkUnsupportedInstrumentFormat,
  extractAndValidateSignal,
} from '../../src/lib/chromatogramImport';
import type { GCChromatogramRecord, GCSSTCriterion, HPTLCSSTCriterion } from '../../src/types/gcHptlc';

describe('Phase 4 — HPTLC Rf Calculation & Validation', () => {
  it('calculates exact textbook Rf = 4 / 8 = 0.5', () => {
    const res = calculateRfFromDistances({ spotDistanceCm: 4, solventFrontDistanceCm: 8 });
    expect(res.status).toBe('CALCULATED');
    expect(res.rfValue).toBeCloseTo(0.5, 6);
  });

  it('rejects zero solvent-front distance', () => {
    const res = calculateRfFromDistances({ spotDistanceCm: 4, solventFrontDistanceCm: 0 });
    expect(res.status).toBe('INVALID');
    expect(res.rfValue).toBeNull();
  });

  it('rejects spot outside development range', () => {
    const over = calculateRfFromDistances({ spotDistanceCm: 9, solventFrontDistanceCm: 8 });
    expect(over.status).toBe('INVALID');
    const neg = calculateRfFromDistances({ spotDistanceCm: -1, solventFrontDistanceCm: 8 });
    expect(neg.status).toBe('INVALID');
  });

  it('returns MISSING DATA when origin or front is missing', () => {
    const missingOrigin = calculateRfFromPlateCoords({
      spotYPercent: 50,
      originLineYPercent: null,
      solventFrontYPercent: 10,
      physicalDevelopmentDistanceCm: 8,
    });
    expect(missingOrigin.status).toBe('MISSING DATA');
    expect(missingOrigin.rfValue).toBeNull();

    const valid = calculateRfFromPlateCoords({
      spotYPercent: 50,
      originLineYPercent: 90,
      solventFrontYPercent: 10,
      physicalDevelopmentDistanceCm: 8,
    });
    expect(valid.status).toBe('CALCULATED');
    expect(valid.rfValue).toBeCloseTo(0.5, 4);
    expect(valid.distanceFromOriginCm).toBeCloseTo(4.0, 2);
  });
});

describe('Phase 4 — Quantitative Calibration (External & Internal)', () => {
  const linearPts = [
    { id: '1', levelLabel: 'L1', concentration: 10, unit: 'ug/mL', response: 100, included: true },
    { id: '2', levelLabel: 'L2', concentration: 20, unit: 'ug/mL', response: 200, included: true },
    { id: '3', levelLabel: 'L3', concentration: 40, unit: 'ug/mL', response: 400, included: true },
    { id: '4', levelLabel: 'L4', concentration: 60, unit: 'ug/mL', response: 600, included: true },
    { id: '5', levelLabel: 'L5', concentration: 80, unit: 'ug/mL', response: 800, included: true },
  ];

  it('computes exact linear external calibration slope=10, intercept=0, R²=1', () => {
    const cal = calculateCalibrationCurve({ mode: 'external', regressionType: 'linear', points: linearPts });
    expect(cal.slope).toBeCloseTo(10, 6);
    expect(cal.intercept).toBeCloseTo(0, 6);
    expect(cal.rSquared).toBeCloseTo(1, 6);
    expect(cal.residuals.length).toBe(5);
  });

  it('computes weighted 1/x and 1/x² regression without errors', () => {
    const w1 = calculateCalibrationCurve({ mode: 'external', regressionType: 'weighted-1x', points: linearPts });
    const w2 = calculateCalibrationCurve({ mode: 'external', regressionType: 'weighted-1x2', points: linearPts });
    expect(w1.slope).toBeCloseTo(10, 5);
    expect(w2.slope).toBeCloseTo(10, 5);
  });

  it('flags out-of-calibration-range unknown samples and computes dilution/recovery', () => {
    const cal = calculateCalibrationCurve({ mode: 'external', regressionType: 'linear', points: linearPts });
    const inRange = quantifyUnknownSample({
      calibration: cal,
      sampleLabel: 'S1',
      sampleResponse: 500,
      dilutionFactor: 2,
      unit: 'ug/mL',
      expectedSpikedConc: 100,
    });
    expect(inRange.withinCalibrationRange).toBe(true);
    expect(inRange.rawCalculatedConc).toBeCloseTo(50, 5);
    expect(inRange.dilutionCorrectedConc).toBeCloseTo(100, 5);
    expect(inRange.recoveryPercent).toBeCloseTo(100, 5);

    const outOfRange = quantifyUnknownSample({
      calibration: cal,
      sampleLabel: 'S2',
      sampleResponse: 1500,
      dilutionFactor: 1,
      unit: 'ug/mL',
    });
    expect(outOfRange.withinCalibrationRange).toBe(false);
    expect(outOfRange.warnings.some((w) => w.includes('OUT OF CALIBRATION RANGE'))).toBe(true);
  });

  it('handles internal standard calibration and rejects missing IS response', () => {
    const isPts = [
      { id: '1', levelLabel: 'L1', concentration: 10, unit: 'ug/mL', response: 100, internalStdResponse: 50, internalStdConc: 10, included: true },
      { id: '2', levelLabel: 'L2', concentration: 20, unit: 'ug/mL', response: 200, internalStdResponse: 50, internalStdConc: 10, included: true },
    ];
    const cal = calculateCalibrationCurve({ mode: 'internal', regressionType: 'linear', points: isPts });
    expect(cal.slope).toBeCloseTo(2, 6);
    const missing = quantifyUnknownSample({
      calibration: cal,
      sampleLabel: 'NoIS',
      sampleResponse: 150,
      internalStdResponse: null,
      dilutionFactor: 1,
      unit: 'ug/mL',
    });
    expect(missing.rawCalculatedConc).toBeNull();
  });
});

describe('Phase 4 — GC Signal Processing, Import & SST Evaluation', () => {
  it('rejects unsupported proprietary raw GC files safely', () => {
    expect(checkUnsupportedInstrumentFormat('sample.d')).toContain('Proprietary');
    expect(checkUnsupportedInstrumentFormat('run.raw')).toContain('Proprietary');
    expect(checkUnsupportedInstrumentFormat('gc_export.csv')).toBeNull();
  });

  it('validates GC CSV rows and detects peaks on simulated GC chromatogram', () => {
    const raw = generateSimulatedGCChromatogram('residual-solvents', 101);
    const rows = raw.map((p) => ({ time: p.t, response: p.y }));
    const { points, report } = extractAndValidateSignal(rows, 'time', 'response', 'min');
    expect(report.isValid).toBe(true);
    expect(points.length).toBe(500);

    const processed = processChromatogramSignal(points, DEFAULT_PROCESSING_CONFIG);
    const detected = detectChromatogramPeaks(processed.processedPoints, processed.baselinePoints, DEFAULT_DETECTION_CONFIG);
    expect(detected.peaks.length).toBeGreaterThanOrEqual(4);
  });

  it('evaluates GC SST strictly and never passes missing criteria or unapproved limits', () => {
    const makeChrom = (id: string, area: number, rt: number): GCChromatogramRecord => ({
      id,
      userId: 'u1',
      code: id,
      title: id,
      methodCode: 'M1',
      gcMetadata: {
        detectorType: 'FID',
        carrierGas: 'Helium',
        columnSummary: '30m',
        ovenProgramSummary: '40->220',
        injectionMode: 'split',
        splitRatio: '20:1',
        injectorTempC: 200,
        detectorTempC: 250,
        injectionId: id,
        sampleId: id,
      },
      baseMetadata: {
        sampleName: id,
        dataRole: 'standard',
        detectorType: 'FID',
        signalChannel: 'FID1',
        instrumentId: 'GC1',
        methodId: 'M1',
        injectionId: id,
        acquisitionDate: '2026-01-01',
        dataSource: 'test',
        originalTimeUnit: 'min',
        responseUnit: 'pA',
        holdUpTimeMin: 1.0,
      },
      originalFilename: `${id}.csv`,
      sha256Hash: 'abc',
      format: 'csv',
      storagePath: 'test',
      rawPointCount: 100,
      processingConfig: DEFAULT_PROCESSING_CONFIG,
      detectionConfig: DEFAULT_DETECTION_CONFIG,
      processingVersion: 1,
      noiseEstimate: 0.2,
      baselineNoiseHeight: 0.5,
      peaks: [
        {
          id: 'p1',
          label: 'P1',
          compoundName: 'Analyte',
          peakType: 'Analyte',
          source: 'automated',
          isReviewed: true,
          reviewStatus: 'Approved',
          startIdx: 10,
          apexIdx: 20,
          endIdx: 30,
          startTimeMin: rt - 0.2,
          retentionTimeMin: rt,
          endTimeMin: rt + 0.2,
          apexResponse: 100,
          baselineAtApex: 0,
          peakHeight: 100,
          peakArea: area,
          areaPercent: 100,
          widthBaselineMin: 0.2,
          widthHalfHeightMin: 0.12,
          width5PctMin: 0.22,
          leadingEdge5PctMin: 0.1,
          trailingEdge5PctMin: 0.12,
          baselinePoints: [],
          isOverlapping: false,
          isAsymmetric: false,
          uncertainMeasurements: [],
          signalToNoise: 400,
          prominence: 100,
          comments: '',
        },
      ],
      validationReport: {
        isValid: true, totalRows: 100, validPoints: 100, missingValues: 0, invalidNumbers: 0,
        duplicateTimes: 0, nonMonotonicCount: 0, abnormalGaps: 0, medianStep: 0.02,
        minTime: 0, maxTime: 10, minResponse: 0, maxResponse: 100, issues: [],
      },
      isSimulation: false,
      isArchived: false,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    });

    // No criteria -> NOT EVALUATED
    const emptyEval = evaluateGCSST({ chromatograms: [makeChrom('c1', 1000, 5.0)], criteria: [] });
    expect(emptyEval.overallStatus).toBe('NOT EVALUATED');

    // Approved criteria with 2 replicates -> PASS
    const criteria: GCSSTCriterion[] = [
      {
        id: 'cr1', methodDocId: 'm1', methodVersion: '1.0', parameter: 'area_rsd_pct',
        label: 'Peak Area %RSD', convention: 'ddof=1', operator: 'lte', limitMin: null, limitMax: 2.0,
        unit: '%', requiredReplicates: 2, referenceSource: 'Method SOP', effectiveDate: '2026-01-01',
        approvalStatus: 'Approved',
      },
    ];
    const passEval = evaluateGCSST({
      chromatograms: [makeChrom('c1', 1000, 5.0), makeChrom('c2', 1010, 5.0)],
      criteria,
      requireApprovedCriteria: true,
    });
    expect(passEval.overallStatus).toBe('PASS');

    // Unapproved criterion -> PENDING APPROVAL
    const pendingEval = evaluateGCSST({
      chromatograms: [makeChrom('c1', 1000, 5.0), makeChrom('c2', 1010, 5.0)],
      criteria: [{ ...criteria[0], approvalStatus: 'Draft' }],
      requireApprovedCriteria: true,
    });
    expect(pendingEval.overallStatus).toBe('PENDING APPROVAL');
  });
});

describe('Phase 4 — HPTLC Densitometry & Suitability', () => {
  it('detects peaks on simulated curcuminoids densitogram and evaluates suitability categories', () => {
    const densPts = generateSimulatedHPTLCDensitogram('curcuminoids', 202);
    const proc = processChromatogramSignal(densPts, DEFAULT_PROCESSING_CONFIG);
    const det = detectChromatogramPeaks(proc.processedPoints, proc.baselinePoints, DEFAULT_DETECTION_CONFIG);
    expect(det.peaks.length).toBeGreaterThanOrEqual(3);

    const crit: HPTLCSSTCriterion[] = [
      {
        id: 'hc1', methodDocId: 'hm1', methodVersion: '1.0', category: 'calibration',
        parameter: 'calibration_r2', label: 'Calibration R²', operator: 'gte',
        limitMin: 0.99, limitMax: null, unit: '', referenceSource: 'Validated Method',
        effectiveDate: '2026-01-01', approvalStatus: 'Approved',
      },
    ];
    const res = evaluateHPTLCSuitability({
      plates: [],
      densitograms: [],
      criteria: crit,
      calibrationR2: 0.996,
      requireApprovedCriteria: true,
    });
    expect(res.overallStatus).toBe('PASS');
    expect(res.results[0].category).toBe('calibration');
  });
});
