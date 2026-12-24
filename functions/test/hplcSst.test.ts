import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import {
  calculateStandardPrep,
  calculateAllSSTParameters,
  evaluateSSTAgainstCriteria,
  formatCriterionText,
  SST_RELEASE_NOTICE,
} from '../../src/lib/hplcSstEngine';
import {
  computeContentHash,
  parseInjectionsFromCsv,
  parseInjectionsFromXlsx,
  parseInjectionsFromJson,
  exportInjectionsToCsv,
} from '../../src/lib/hplcSstImport';
import {
  SEED_SST_METHODS,
  EDUCATIONAL_SIMULATION_INJECTIONS,
} from '../../src/data/hplcSstSeedData';
import type {
  SSTAcceptanceCriterion,
  SSTInjectionRecord,
  SSTInstrumentConfig,
} from '../../src/types/hplcSst';

const BASE_INSTRUMENT: SSTInstrumentConfig = {
  manufacturer: 'Agilent',
  model: '1260 Infinity II',
  instrumentId: 'LC-QC-01',
  detectorType: 'PDA',
  columnManufacturer: 'Waters',
  columnName: 'XBridge C18',
  stationaryPhase: 'C18 (L1)',
  columnLengthMm: 250,
  internalDiameterMm: 4.6,
  particleSizeUm: 5,
  mobilePhase: 'MeOH:Water (30:70)',
  flowRateMlMin: 1.0,
  columnTempC: 30,
  detectionWavelengthNm: 243,
  injectionVolumeUl: 20,
  runTimeMin: 10,
  elutionMode: 'isocratic',
  diluent: 'Mobile Phase',
  holdUpTimeMin: 2.0,
};

function makeInj(overrides: Partial<SSTInjectionRecord> & { injectionNumber: number }): SSTInjectionRecord {
  return {
    id: `inj-${overrides.injectionNumber}`,
    injectionType: 'SST Replicate',
    vialPosition: `A${overrides.injectionNumber}`,
    sampleName: `Std Rep ${overrides.injectionNumber}`,
    injectionVolumeUl: 20,
    expectedAnalyte: 'Paracetamol',
    peakLabel: 'Paracetamol',
    retentionTimeMin: 5.0,
    peakArea: 100000,
    peakHeight: 10000,
    widthBaselineMin: 0.4,
    widthHalfHeightMin: 0.2,
    width5PctMin: 0.36,
    leadingEdge5PctMin: 0.15,
    noiseHeight: 5,
    status: 'Valid',
    notes: '',
    ...overrides,
  };
}

describe('HPLC SST Engine — Standard Preparation', () => {
  it('computes potency-corrected concentration correctly', () => {
    const res = calculateStandardPrep({
      referenceStandardName: 'Paracetamol WS',
      batchOrLot: 'LOT-01',
      purityPercent: 99.5,
      weightMg: 50,
      finalVolumeMl: 100,
      dilutionFactor: 5,
      solventOrDiluent: 'Mobile Phase',
      preparationDate: '2026-01-10',
      expiryOrValidity: '2026-01-17',
    });
    expect(res.validationErrors).toHaveLength(0);
    // (50 * 0.995) / (100 * 5) = 0.0995 mg/mL = 99.5 ug/mL
    expect(res.calculatedConcMgMl).toBeCloseTo(0.0995, 6);
    expect(res.calculatedConcUgMl).toBeCloseTo(99.5, 4);
  });

  it('refuses missing standard purity instead of assuming 100%', () => {
    const res = calculateStandardPrep({
      referenceStandardName: 'Test Std',
      batchOrLot: 'LOT-02',
      purityPercent: null,
      weightMg: 25,
      finalVolumeMl: 50,
      dilutionFactor: 1,
      solventOrDiluent: 'MeOH',
      preparationDate: '2026-01-10',
      expiryOrValidity: '2026-01-17',
    });
    expect(res.calculatedConcUgMl).toBeNull();
    expect(res.validationErrors.length).toBeGreaterThan(0);
    expect(res.validationErrors[0]).toMatch(/purity/i);
  });

  it('rejects out-of-range purity, zero weight, zero volume, and dilutionFactor < 1', () => {
    const res = calculateStandardPrep({
      referenceStandardName: 'Invalid Std',
      batchOrLot: 'BAD',
      purityPercent: 105,
      weightMg: 0,
      finalVolumeMl: -10,
      dilutionFactor: 0.5,
      solventOrDiluent: 'Water',
      preparationDate: '',
      expiryOrValidity: '',
    });
    expect(res.calculatedConcMgMl).toBeNull();
    expect(res.validationErrors).toHaveLength(4);
  });
});

describe('HPLC SST Engine — Deterministic Parameter Calculations', () => {
  it('calculates precision %RSD (area, RT, height) using sample SD (ddof=1)', () => {
    const injections = [
      makeInj({ injectionNumber: 1, peakArea: 99000, retentionTimeMin: 4.98, peakHeight: 9900 }),
      makeInj({ injectionNumber: 2, peakArea: 100000, retentionTimeMin: 5.00, peakHeight: 10000 }),
      makeInj({ injectionNumber: 3, peakArea: 101000, retentionTimeMin: 5.02, peakHeight: 10100 }),
    ];
    const calcs = calculateAllSSTParameters({
      injections,
      instrumentConfig: BASE_INSTRUMENT,
      analysisType: 'actual',
      resolutionConvention: 'baseline',
      platesConvention: 'baseline',
    });
    const areaRsd = calcs.find((c) => c.parameterKey === 'area_rsd')!;
    const rtRsd = calcs.find((c) => c.parameterKey === 'rt_rsd')!;
    const heightRsd = calcs.find((c) => c.parameterKey === 'height_rsd')!;
    expect(areaRsd.available).toBe(true);
    expect(areaRsd.value).toBeCloseTo(1.0, 5); // SD=1000, mean=100000 => 1%
    expect(rtRsd.value).toBeCloseTo(0.4, 5); // SD=0.02, mean=5.0 => 0.4%
    expect(heightRsd.value).toBeCloseTo(1.0, 5);
    expect(areaRsd.convention).toContain('ddof=1');
  });

  it('guards against division by zero when mean is 0', () => {
    const injections = [
      makeInj({ injectionNumber: 1, peakArea: 0 }),
      makeInj({ injectionNumber: 2, peakArea: 0 }),
    ];
    const calcs = calculateAllSSTParameters({
      injections,
      instrumentConfig: BASE_INSTRUMENT,
      analysisType: 'actual',
      resolutionConvention: 'baseline',
      platesConvention: 'baseline',
    });
    const areaRsd = calcs.find((c) => c.parameterKey === 'area_rsd')!;
    expect(areaRsd.available).toBe(false);
    expect(areaRsd.unavailableReason).toMatch(/zero/i);
  });

  it('computes Resolution (Rs), Selectivity (α), ΔtR, RRT, ratios strictly by convention without mixing W and W0.5', () => {
    const injections = [
      makeInj({ injectionNumber: 1, peakLabel: 'Peak A', retentionTimeMin: 4.0, peakArea: 50000, peakHeight: 5000, widthBaselineMin: 0.4, widthHalfHeightMin: 0.2 }),
      makeInj({ injectionNumber: 2, peakLabel: 'Peak B', retentionTimeMin: 6.0, peakArea: 100000, peakHeight: 15000, widthBaselineMin: 0.6, widthHalfHeightMin: null }),
    ];
    // Baseline convention available (both have W)
    const baseline = calculateAllSSTParameters({
      injections,
      instrumentConfig: BASE_INSTRUMENT,
      analysisType: 'actual',
      resolutionConvention: 'baseline',
      platesConvention: 'baseline',
    });
    const rsBase = baseline.find((c) => c.parameterKey === 'resolution')!;
    expect(rsBase.available).toBe(true);
    // Rs = 2 * (6 - 4) / (0.4 + 0.6) = 4.0
    expect(rsBase.value).toBeCloseTo(4.0, 6);

    // Half-height convention MUST be unavailable because Peak B lacks W0.5 (never mix W and W0.5!)
    const halfHeight = calculateAllSSTParameters({
      injections,
      instrumentConfig: BASE_INSTRUMENT,
      analysisType: 'actual',
      resolutionConvention: 'half-height',
      platesConvention: 'half-height',
    });
    const rsHalf = halfHeight.find((c) => c.parameterKey === 'resolution')!;
    expect(rsHalf.available).toBe(false);
    expect(rsHalf.unavailableReason).toMatch(/mix conventions/i);

    // Selectivity: k1=(4-2)/2=1.0, k2=(6-2)/2=2.0 => α = 2.0
    const alpha = baseline.find((c) => c.parameterKey === 'selectivity')!;
    expect(alpha.value).toBeCloseTo(2.0, 6);
    expect(baseline.find((c) => c.parameterKey === 'rt_diff')!.value).toBeCloseTo(2.0, 6);
    expect(baseline.find((c) => c.parameterKey === 'relative_retention')!.value).toBeCloseTo(1.5, 6);
    expect(baseline.find((c) => c.parameterKey === 'area_ratio')!.value).toBeCloseTo(2.0, 6);
    expect(baseline.find((c) => c.parameterKey === 'height_ratio')!.value).toBeCloseTo(3.0, 6);
  });

  it('computes N (baseline & half-height), HETP H, Tailing T = W0.05/2f, k\', and S/N', () => {
    const injections = [
      makeInj({
        injectionNumber: 1,
        retentionTimeMin: 6.0,
        widthBaselineMin: 0.3,
        widthHalfHeightMin: 0.15,
        width5PctMin: 0.36,
        leadingEdge5PctMin: 0.15,
        peakHeight: 1000,
        noiseHeight: 4,
      }),
    ];
    const base = calculateAllSSTParameters({
      injections,
      instrumentConfig: BASE_INSTRUMENT,
      analysisType: 'actual',
      resolutionConvention: 'baseline',
      platesConvention: 'baseline',
    });
    // N = 16 * (6 / 0.3)^2 = 16 * 400 = 6400
    expect(base.find((c) => c.parameterKey === 'plates')!.value).toBeCloseTo(6400, 4);
    // H = (250 * 1000) / 6400 = 39.0625 um
    expect(base.find((c) => c.parameterKey === 'plate_height')!.value).toBeCloseTo(39.0625, 4);
    // T = 0.36 / (2 * 0.15) = 1.2
    expect(base.find((c) => c.parameterKey === 'tailing_factor')!.value).toBeCloseTo(1.2, 6);
    // k' = (6 - 2) / 2 = 2.0
    expect(base.find((c) => c.parameterKey === 'retention_factor')!.value).toBeCloseTo(2.0, 6);
    // S/N = (2 * 1000) / 4 = 500
    expect(base.find((c) => c.parameterKey === 'signal_to_noise')!.value).toBeCloseTo(500, 4);

    const hh = calculateAllSSTParameters({
      injections,
      instrumentConfig: BASE_INSTRUMENT,
      analysisType: 'actual',
      resolutionConvention: 'half-height',
      platesConvention: 'half-height',
    });
    // N = 5.54 * (6 / 0.15)^2 = 5.54 * 1600 = 8864
    expect(hh.find((c) => c.parameterKey === 'plates')!.value).toBeCloseTo(8864, 4);
  });

  it('never substitutes baseline width for missing W0.05/f in tailing factor', () => {
    const injections = [
      makeInj({ injectionNumber: 1, width5PctMin: null, leadingEdge5PctMin: null, widthBaselineMin: 0.4 }),
    ];
    const calcs = calculateAllSSTParameters({
      injections,
      instrumentConfig: BASE_INSTRUMENT,
      analysisType: 'actual',
      resolutionConvention: 'baseline',
      platesConvention: 'baseline',
    });
    const tail = calcs.find((c) => c.parameterKey === 'tailing_factor')!;
    expect(tail.available).toBe(false);
    expect(tail.unavailableReason).toMatch(/never substituted/i);
  });
});

describe('HPLC SST Engine — Evaluation & Safety Guardrails', () => {
  const validPrep = calculateStandardPrep({
    referenceStandardName: 'Paracetamol WS',
    batchOrLot: 'WS-01',
    purityPercent: 99.8,
    weightMg: 50,
    finalVolumeMl: 100,
    dilutionFactor: 10,
    solventOrDiluent: 'Mobile Phase',
    preparationDate: '2026-01-10',
    expiryOrValidity: '2026-01-20',
  });

  it('passes educational simulation with all approved criteria met', () => {
    const method = SEED_SST_METHODS[0];
    const calcs = calculateAllSSTParameters({
      injections: EDUCATIONAL_SIMULATION_INJECTIONS,
      instrumentConfig: method.instrumentConfig,
      analysisType: 'simulation',
      resolutionConvention: method.preferredResolutionConvention,
      platesConvention: method.preferredPlatesConvention,
    });
    const evalSummary = evaluateSSTAgainstCriteria({
      calculations: calcs,
      criteria: method.criteria,
      injections: EDUCATIONAL_SIMULATION_INJECTIONS,
      standardPrep: validPrep,
      requiredReplicateCount: method.requiredReplicateCount,
      analysisType: 'simulation',
      methodId: method.methodId,
      methodVersion: method.version,
      reviewStatus: 'Not Submitted',
    });
    expect(evalSummary.overallTechnicalStatus).toBe('PASS');
    expect(evalSummary.reviewStatus).toBe('Not Submitted');
    expect(evalSummary.releaseNotice).toBe(SST_RELEASE_NOTICE);
  });

  it('flags unapproved criteria on actual analysis as MANUAL REVIEW and overall PENDING REVIEW', () => {
    const injections = [
      makeInj({ injectionNumber: 1, peakArea: 100000 }),
      makeInj({ injectionNumber: 2, peakArea: 100500 }),
    ];
    const calcs = calculateAllSSTParameters({
      injections,
      instrumentConfig: BASE_INSTRUMENT,
      analysisType: 'actual',
      resolutionConvention: 'baseline',
      platesConvention: 'baseline',
    });
    const draftCrit: SSTAcceptanceCriterion = {
      id: 'c-draft',
      methodId: 'M1',
      methodVersion: '1.0',
      parameterKey: 'area_rsd',
      parameterName: 'Peak Area %RSD',
      operator: '<=',
      limitValue: 2.0,
      unit: '%',
      convention: 'sample-sd (ddof=1)',
      sourceType: 'method-specific',
      sourceReference: 'Draft SOP',
      effectiveDate: '2026-01-01',
      approvalStatus: 'Draft',
      required: true,
      version: 1,
    };
    const ev = evaluateSSTAgainstCriteria({
      calculations: calcs,
      criteria: [draftCrit],
      injections,
      standardPrep: validPrep,
      requiredReplicateCount: 2,
      analysisType: 'actual',
      methodId: 'M1',
      methodVersion: '1.0',
      reviewStatus: 'Not Submitted',
    });
    expect(ev.items.find((i) => i.parameterKey === 'area_rsd')!.status).toBe('MANUAL REVIEW');
    expect(ev.overallTechnicalStatus).toBe('PENDING REVIEW');
  });

  it('never passes when criteria are missing, custom, or standard prep is invalid', () => {
    const injections = [
      makeInj({ injectionNumber: 1, peakArea: 100000 }),
      makeInj({ injectionNumber: 2, peakArea: 100100 }),
    ];
    const calcs = calculateAllSSTParameters({
      injections,
      instrumentConfig: BASE_INSTRUMENT,
      analysisType: 'actual',
      resolutionConvention: 'baseline',
      platesConvention: 'baseline',
    });
    const customCrit: SSTAcceptanceCriterion = {
      id: 'c-custom',
      methodId: 'M2',
      methodVersion: '1.0',
      parameterKey: 'area_rsd',
      parameterName: 'Peak Area %RSD',
      operator: 'custom',
      limitValue: null,
      customRuleDescription: 'Compare against bracketing control chart',
      unit: '%',
      convention: 'custom',
      sourceType: 'validated-procedure',
      sourceReference: 'SOP-123',
      effectiveDate: '2026-01-01',
      approvalStatus: 'Approved',
      required: true,
      version: 1,
    };
    expect(formatCriterionText(customCrit)).toContain('bracketing');

    const evCustom = evaluateSSTAgainstCriteria({
      calculations: calcs,
      criteria: [customCrit],
      injections,
      standardPrep: validPrep,
      requiredReplicateCount: 2,
      analysisType: 'actual',
      methodId: 'M2',
      methodVersion: '1.0',
      reviewStatus: 'Not Submitted',
    });
    expect(evCustom.overallTechnicalStatus).toBe('PENDING REVIEW');

    const evNoCriteria = evaluateSSTAgainstCriteria({
      calculations: calcs,
      criteria: [],
      injections,
      standardPrep: validPrep,
      requiredReplicateCount: 2,
      analysisType: 'actual',
      methodId: 'M2',
      methodVersion: '1.0',
      reviewStatus: 'Not Submitted',
    });
    expect(evNoCriteria.overallTechnicalStatus).toBe('INCOMPLETE');
    expect(evNoCriteria.items.every((i) => i.status === 'NOT EVALUATED')).toBe(true);

    const invalidPrep = calculateStandardPrep({
      referenceStandardName: 'Missing Purity',
      batchOrLot: 'X',
      purityPercent: null,
      weightMg: 10,
      finalVolumeMl: 10,
      dilutionFactor: 1,
      solventOrDiluent: 'MeOH',
      preparationDate: '',
      expiryOrValidity: '',
    });
    const approvedRangeCrit: SSTAcceptanceCriterion = {
      ...customCrit,
      id: 'c-range',
      operator: 'range',
      limitMin: 0,
      limitMax: 2.0,
    };
    const evInvalidPrep = evaluateSSTAgainstCriteria({
      calculations: calcs,
      criteria: [approvedRangeCrit],
      injections,
      standardPrep: invalidPrep,
      requiredReplicateCount: 2,
      analysisType: 'actual',
      methodId: 'M2',
      methodVersion: '1.0',
      reviewStatus: 'Not Submitted',
    });
    expect(evInvalidPrep.overallTechnicalStatus).toBe('INCOMPLETE');
  });
});

describe('HPLC SST Import, Export & Provenance', () => {
  it('computes deterministic SHA-256 hash and parses CSV with raw snapshot', async () => {
    const csv = exportInjectionsToCsv(EDUCATIONAL_SIMULATION_INJECTIONS.slice(0, 3));
    const h1 = await computeContentHash(csv);
    const h2 = await computeContentHash(csv);
    expect(h1).toBe(h2);
    expect(h1.length).toBeGreaterThan(16);

    const parsed = await parseInjectionsFromCsv(csv, 'sample_sst.csv', 'analyst@lab.local');
    expect(parsed.injections).toHaveLength(3);
    expect(parsed.provenance.source).toBe('csv');
    expect(parsed.provenance.originalFilename).toBe('sample_sst.csv');
    expect(parsed.provenance.importedBy).toBe('analyst@lab.local');
    expect(parsed.provenance.sha256Hash).toBe(h1);
    expect(Array.isArray(parsed.provenance.immutableRawSnapshot)).toBe(true);
  });

  it('round-trips JSON and XLSX imports preserving numeric measurements', async () => {
    const jsonText = JSON.stringify({ injections: EDUCATIONAL_SIMULATION_INJECTIONS.slice(1, 3) });
    const parsedJson = await parseInjectionsFromJson(jsonText, 'runs.json', 'tester@lab.local');
    expect(parsedJson.injections).toHaveLength(2);
    expect(parsedJson.injections[0].retentionTimeMin).toBeCloseTo(5.42, 4);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(EDUCATIONAL_SIMULATION_INJECTIONS.slice(1, 4)),
      'Injections'
    );
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
    const parsedXlsx = await parseInjectionsFromXlsx(buf, 'runs.xlsx', 'tester@lab.local');
    expect(parsedXlsx.injections).toHaveLength(3);
    expect(parsedXlsx.provenance.source).toBe('xlsx');
    expect(parsedXlsx.injections[1].peakArea).toBe(1249100);
  });
});
