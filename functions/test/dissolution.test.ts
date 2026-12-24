import { describe, expect, it } from 'vitest';
import {
  aggregateTimePointStats,
  analyzeReleaseKinetics,
  calculateCumulativeDrugRelease,
  calculateDissolutionEfficiency,
  computeGroupStats,
  calculateIvrtIvptFlux,
  calculateSimilarityF2,
  calculateSinglePointDrugRelease,
  calculateSinkCondition,
  evaluateDissolutionAcceptance,
} from '../../src/lib/dissolutionEngine';
import type {
  DissolutionAcceptanceCriterion,
  DissolutionExperimentRecord,
  DissolutionVesselMeasurement,
} from '../../src/types/dissolution';

describe('Phase 5 Dissolution & Drug Release Engine', () => {
  it('Test A: basic drug release (10 mg/L, 900 mL, 100 mg label claim -> 9 mg, 9%)', () => {
    const res = calculateSinglePointDrugRelease({
      concentration: 10,
      concentrationUnit: 'mg/L',
      mediumVolume: 900,
      mediumVolumeUnit: 'mL',
      labelClaim: 100,
      labelClaimUnit: 'mg',
    });
    expect(res.amountMg).toBeCloseTo(9.0, 6);
    expect(res.percentReleased).toBeCloseTo(9.0, 6);
  });

  it('Test B: constant-volume full-replacement sampling correction (18.1 mg, 18.1%)', () => {
    const measurements: DissolutionVesselMeasurement[] = [
      {
        id: 'm1',
        vesselNumber: 1,
        unitNumber: 1,
        sampleId: 'S1',
        timeMin: 15,
        concentration: 10,
        concentrationUnit: 'mg/L',
        dilutionFactor: 1,
        sampleVolumeMl: 10,
        replacementVolumeMl: 10,
        mediumVolumeMl: 900,
        calibrationRef: 'CAL1',
        analyticalMethodRef: 'UV',
      },
      {
        id: 'm2',
        vesselNumber: 1,
        unitNumber: 1,
        sampleId: 'S2',
        timeMin: 30,
        concentration: 20,
        concentrationUnit: 'mg/L',
        dilutionFactor: 1,
        sampleVolumeMl: 10,
        replacementVolumeMl: 10,
        mediumVolumeMl: 900,
        calibrationRef: 'CAL1',
        analyticalMethodRef: 'UV',
      },
    ];
    const res = calculateCumulativeDrugRelease({
      measurements,
      labelClaimMg: 100,
      protocol: 'constant-volume-full-replacement',
    });
    expect(res[0].cumulativeAmountMg).toBeCloseTo(9.0, 6);
    expect(res[0].percentReleased).toBeCloseTo(9.0, 6);
    expect(res[1].cumulativeAmountMg).toBeCloseTo(18.1, 6);
    expect(res[1].percentReleased).toBeCloseTo(18.1, 6);
  });

  it('handles generalized no-replacement variable vessel volume cleanly', () => {
    const measurements: DissolutionVesselMeasurement[] = [
      {
        id: 'nr1', vesselNumber: 1, unitNumber: 1, sampleId: 'S1', timeMin: 15,
        concentration: 10, concentrationUnit: 'mg/L', dilutionFactor: 1,
        sampleVolumeMl: 50, replacementVolumeMl: 0, mediumVolumeMl: 500,
        calibrationRef: '', analyticalMethodRef: '',
      },
      {
        id: 'nr2', vesselNumber: 1, unitNumber: 1, sampleId: 'S2', timeMin: 30,
        concentration: 20, concentrationUnit: 'mg/L', dilutionFactor: 1,
        sampleVolumeMl: 50, replacementVolumeMl: 0, mediumVolumeMl: 500,
        calibrationRef: '', analyticalMethodRef: '',
      },
    ];
    const res = calculateCumulativeDrugRelease({
      measurements,
      labelClaimMg: 100,
      protocol: 'no-replacement',
    });
    // At t=15: 10*0.5 = 5 mg; withdrawn = 10*0.05 = 0.5 mg; V_next = 0.45 L
    // At t=30: 20*0.45 + 0.5 = 9.5 mg
    expect(res[0].cumulativeAmountMg).toBeCloseTo(5.0, 6);
    expect(res[1].cumulativeAmountMg).toBeCloseTo(9.5, 6);
  });

  it('Test C: computes mean, sample SD, population SD, SE, and %RSD accurately', () => {
    const stats = computeGroupStats([80, 82, 84, 86, 88]);
    expect(stats.n).toBe(5);
    expect(stats.mean).toBeCloseTo(84, 6);
    expect(stats.sampleSd).toBeCloseTo(Math.sqrt(10), 6);
    expect(stats.popSd).toBeCloseTo(Math.sqrt(8), 6);
    expect(stats.rsdPct).toBeCloseTo((Math.sqrt(10) / 84) * 100, 6);
  });

  it('does not impute missing replicates when aggregating time-point stats', () => {
    const agg = aggregateTimePointStats([
      { vesselNumber: 1, timeMin: 30, concentrationMgPerL: 10, amountUncorrectedMg: 9, cumulativeWithdrawnMg: 0, cumulativeAmountMg: 9, percentReleased: 90, protocolApplied: 'constant-volume-full-replacement', warnings: [] },
      { vesselNumber: 2, timeMin: 30, concentrationMgPerL: null, amountUncorrectedMg: null, cumulativeWithdrawnMg: 0, cumulativeAmountMg: null, percentReleased: null, protocolApplied: 'constant-volume-full-replacement', warnings: [] },
    ]);
    expect(agg[0].n).toBe(1);
    expect(agg[0].missingCount).toBe(1);
    expect(agg[0].meanPct).toBeCloseTo(90, 6);
  });

  it('computes Dissolution Efficiency (DE) over explicit interval', () => {
    const de = calculateDissolutionEfficiency([
      { timeMin: 30, n: 6, meanPct: 50, sampleSdPct: 2, popSdPct: 1.8, sePct: 0.8, variancePct: 4, rsdPct: 4, minPct: 47, maxPct: 53, missingCount: 0 },
      { timeMin: 60, n: 6, meanPct: 100, sampleSdPct: 1, popSdPct: 0.9, sePct: 0.4, variancePct: 1, rsdPct: 1, minPct: 98, maxPct: 101, missingCount: 0 },
    ]);
    // Area = (0+50)/2*30 + (50+100)/2*30 = 750 + 2250 = 3000; ref = 6000 -> 50%
    expect(de.valuePercent).toBeCloseTo(50, 4);
  });

  it('Test D: f2 similarity factor calculation & dataset rejection', () => {
    const identical = calculateSimilarityF2({
      reference: [{ timeMin: 10, meanPct: 30 }, { timeMin: 20, meanPct: 55 }, { timeMin: 30, meanPct: 75 }],
      test: [{ timeMin: 10, meanPct: 30 }, { timeMin: 20, meanPct: 55 }, { timeMin: 30, meanPct: 75 }],
    });
    expect(identical.eligible).toBe(true);
    expect(identical.f2Value).toBeCloseTo(100, 2);

    const diff = calculateSimilarityF2({
      reference: [{ timeMin: 10, meanPct: 30 }, { timeMin: 20, meanPct: 55 }, { timeMin: 30, meanPct: 75 }],
      test: [{ timeMin: 10, meanPct: 25 }, { timeMin: 20, meanPct: 50 }, { timeMin: 30, meanPct: 70 }],
    });
    // diff=5 at all points -> meanSqDiff=25 -> 50*log10(100/sqrt(26)) = 64.63
    expect(diff.f2Value).toBeCloseTo(64.63, 1);

    const mismatch = calculateSimilarityF2({
      reference: [{ timeMin: 10, meanPct: 30 }, { timeMin: 20, meanPct: 55 }, { timeMin: 30, meanPct: 75 }],
      test: [{ timeMin: 10, meanPct: 30 }, { timeMin: 20, meanPct: 55 }, { timeMin: 30, meanPct: 75 }],
      conditionMismatches: ['Different dissolution medium pH'],
    });
    expect(mismatch.eligible).toBe(false);
    expect(mismatch.statusMessage).toBe('f2 calculation not appropriate for the selected dataset.');
  });

  it('Test E: sink condition calculator unit conversions & warnings', () => {
    const ok = calculateSinkCondition({
      doseValue: 100,
      doseUnit: 'mg',
      solubilityValue: 500,
      solubilityUnit: 'mg/L',
      mediumVolumeValue: 900,
      mediumVolumeUnit: 'mL',
      temperatureC: 37,
      mediumPH: 6.8,
      mediumName: 'PBS pH 6.8',
      solubilitySource: 'Measured lab value',
    });
    // V_sat = 100 / 500 = 0.2 L -> ratio = 0.9 / 0.2 = 4.5x
    expect(ok.requiredVolumeL).toBeCloseTo(0.2, 6);
    expect(ok.sinkRatio).toBeCloseTo(4.5, 6);
    expect(ok.status).toBe('SINK MET (≥3×)');

    const bad = calculateSinkCondition({
      doseValue: 100, doseUnit: 'mg', solubilityValue: 0, solubilityUnit: 'mg/L',
      mediumVolumeValue: 900, mediumVolumeUnit: 'mL', temperatureC: null, mediumPH: null,
      mediumName: '', solubilitySource: '',
    });
    expect(bad.status).toBe('INVALID DATA');
  });

  it('Test F: kinetic models (perfect zero-order and Higuchi synthetic data)', () => {
    const zeroData = [
      { timeMin: 10, percentReleased: 10 },
      { timeMin: 20, percentReleased: 20 },
      { timeMin: 30, percentReleased: 30 },
      { timeMin: 40, percentReleased: 40 },
      { timeMin: 50, percentReleased: 50 },
    ];
    const models = analyzeReleaseKinetics({ timePoints: zeroData, geometry: 'slab-thin-film', kpMaxFraction: 0.6 });
    const z = models.find((m) => m.model === 'zero-order')!;
    expect(z.rSquared).toBeCloseTo(1.0, 5);
    expect(z.rateConstant).toBeCloseTo(1.0, 5);

    const kp = models.find((m) => m.model === 'korsmeyer-peppas')!;
    expect(kp.exponentN).toBeCloseTo(1.0, 4);
  });

  it('evaluates staged acceptance criteria and never passes unapproved criteria', () => {
    const crit: DissolutionAcceptanceCriterion = {
      id: 'c1', methodDocId: 'm1', methodVersion: '1.0', productName: 'Test',
      qValuePercent: 80, samplingTimeMin: 30, stage1Units: 6, stage2Units: 12, stage3Units: 24,
      stageRulesLabel: 'S1/S2/S3', enableStagedEvaluation: true,
      s1IndividualMinOffset: 5, s2AvgMinOffset: 0, s2IndividualFloorOffset: -15,
      s3AvgMinOffset: 0, s3MaxBelow15Count: 2, s3IndividualFloorOffset: -25,
      referenceSource: 'Test SOP', pharmacopoeiaRef: 'USP <711>', effectiveDate: '2025-01-01',
      approvalStatus: 'Draft',
    };
    const fakeExp = {
      calculatedPoints: [1, 2, 3, 4, 5, 6].map((v) => ({
        vesselNumber: v, timeMin: 30, concentrationMgPerL: 80, amountUncorrectedMg: 88,
        cumulativeWithdrawnMg: 0, cumulativeAmountMg: 88, percentReleased: 88,
        protocolApplied: 'constant-volume-full-replacement' as const, warnings: [],
      })),
    } as DissolutionExperimentRecord;

    const pending = evaluateDissolutionAcceptance({ experiment: fakeExp, criterion: crit, requireApproved: true });
    expect(pending.overallStatus).toBe('PENDING APPROVAL');

    const passed = evaluateDissolutionAcceptance({
      experiment: fakeExp,
      criterion: { ...crit, approvalStatus: 'Approved' },
      requireApproved: true,
    });
    expect(passed.overallStatus).toBe('PASS');
    expect(passed.stageEvaluated).toBe('S1');
  });

  it('calculates IVRT/IVPT diffusion flux and lag time', () => {
    const res = calculateIvrtIvptFlux({
      diffusionAreaCm2: 2,
      points: [
        { timeHr: 1, cumulativeAmountMcg: 20 },
        { timeHr: 2, cumulativeAmountMcg: 40 },
        { timeHr: 3, cumulativeAmountMcg: 60 },
      ],
    });
    // Per area: 10, 20, 30 mcg/cm2 -> flux = 10 mcg/cm2/hr
    expect(res.fluxMcgCm2Hr).toBeCloseTo(10, 5);
    expect(res.rSquared).toBeCloseTo(1.0, 5);
  });
});
