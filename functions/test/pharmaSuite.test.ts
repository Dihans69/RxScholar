import { describe, expect, it } from 'vitest';
import {
  analyzeStabilityKinetics,
  calculateBatchFormula,
  calculateContentUniformityAv,
  calculateCrystallinityPct,
  calculateFmeaRpn,
  calculateFriabilityPct,
  calculateHendersonHasselbalch,
  calculateIchQ2Validation,
  calculatePartitionCoefficient,
  calculatePowderFlow,
  calculatePsdSpan,
  checkOotZScore,
  fitDoE2FactorInteraction,
} from '../../src/lib/pharmaSuiteCalcPartA';
import {
  calculateEducationalBioequivalence,
  calculateLevelAIvivc,
  calculateNanotechMetrics,
  calculateNca,
  calculateScaleUpParameters,
  simulateOneCompartmentOral,
} from '../../src/lib/pharmaSuiteCalcPartB';

describe('Phase 6: Formulation, QbD & DoE', () => {
  it('calculates batch formula scaling with overage and process loss', () => {
    const res = calculateBatchFormula({
      ingredients: [
        { id: '1', name: 'API', role: 'API', quantityPerUnitMg: 100, overagePercent: 2 },
        { id: '2', name: 'MCC', role: 'Diluent/Filler', quantityPerUnitMg: 398, overagePercent: 0 },
      ],
      targetBatchUnits: 10000,
      processLossPercent: 0,
    });
    expect(res.unitTotalMg).toBeCloseTo(500, 4);
    expect(res.totalBatchKg).toBeCloseTo(5.0, 4);
    expect(res.rows[0].batchMassG).toBeCloseTo(1020, 4);
  });

  it('computes FMEA RPN and classifies risk band', () => {
    expect(calculateFmeaRpn(8, 5, 3)).toMatchObject({ rpn: 120, riskLevel: 'High' });
    expect(calculateFmeaRpn(4, 3, 2)).toMatchObject({ rpn: 24, riskLevel: 'Low' });
  });

  it('fits exact 2-factor DoE interaction OLS model', () => {
    // True model: y = 10 + 3*x1 - 2*x2 + 1*x1*x2
    const runs = [
      { id: '1', runLabel: 'R1', x1: -1, x2: -1, response: 10 - 3 + 2 + 1 },
      { id: '2', runLabel: 'R2', x1: 1, x2: -1, response: 10 + 3 + 2 - 1 },
      { id: '3', runLabel: 'R3', x1: -1, x2: 1, response: 10 - 3 - 2 - 1 },
      { id: '4', runLabel: 'R4', x1: 1, x2: 1, response: 10 + 3 - 2 + 1 },
    ];
    const fit = fitDoE2FactorInteraction(runs);
    expect(fit.valid).toBe(true);
    expect(fit.b0).toBeCloseTo(10, 6);
    expect(fit.b1).toBeCloseTo(3, 6);
    expect(fit.b2).toBeCloseTo(-2, 6);
    expect(fit.b12).toBeCloseTo(1, 6);
    expect(fit.rSquared).toBeCloseTo(1, 6);
  });
});

describe('Phase 7: Preformulation & Characterization', () => {
  it('computes Hausner ratio, Carr index, flow class, and angle of repose', () => {
    const res = calculatePowderFlow({
      massG: 50,
      bulkVolumeMl: 100,
      tappedVolumeMl: 80,
      pileHeightCm: 3,
      pileRadiusCm: 5,
    });
    expect(res.bulkDensityGml).toBeCloseTo(0.5, 4);
    expect(res.tappedDensityGml).toBeCloseTo(0.625, 4);
    expect(res.hausnerRatio).toBeCloseTo(1.25, 4);
    expect(res.carrIndexPct).toBeCloseTo(20, 4);
    expect(res.flowClass).toBe('Fair');
    expect(res.angleOfReposeDeg!).toBeCloseTo(30.96, 1);
  });

  it('computes Henderson-Hasselbalch ionization, LogP, PSD Span, and Crystallinity', () => {
    expect(calculateHendersonHasselbalch({ pKa: 4.5, pH: 4.5, type: 'weak-acid' }).percentIonized).toBeCloseTo(50, 4);
    expect(calculatePartitionCoefficient(100, 10).logP).toBeCloseTo(1, 4);
    expect(calculatePsdSpan(10, 50, 110).span).toBeCloseTo(2.0, 4);
    expect(calculateCrystallinityPct(75, 100)).toBeCloseTo(75, 4);
  });
});

describe('Phase 8: Stability Kinetics', () => {
  it('fits exact zero-order degradation and estimates tentative time to spec', () => {
    const res = analyzeStabilityKinetics({
      points: [
        { month: 0, assayPct: 100 },
        { month: 6, assayPct: 98 },
        { month: 12, assayPct: 96 },
        { month: 24, assayPct: 92 },
      ],
      specLowerPct: 90,
    });
    expect(res.valid).toBe(true);
    expect(res.zeroOrder?.rateK).toBeCloseTo(1 / 3, 5);
    expect(res.zeroOrder?.tentativeMonthsToSpec).toBeCloseTo(30, 3);
    expect(res.disclaimer).toContain('NEVER auto-assign');
  });
});

describe('Phase 9: ICH Q2(R2) Validation', () => {
  it('calculates exact linearity, LOD, LOQ, accuracy and precision', () => {
    const res = calculateIchQ2Validation({
      linearityPoints: [
        { conc: 10, response: 20 },
        { conc: 20, response: 40 },
        { conc: 30, response: 60 },
        { conc: 40, response: 80 },
      ],
      accuracyRecoveriesPct: [99.8, 100.1, 100.1],
      repeatabilityValues: [99.5, 100.0, 100.5],
    });
    expect(res.linearity?.slope).toBeCloseTo(2.0, 6);
    expect(res.linearity?.r2).toBeCloseTo(1.0, 6);
    expect(res.lod).toBeCloseTo(0, 6);
    expect(res.accuracy?.meanRecoveryPct).toBeCloseTo(100, 4);
    expect(res.repeatability?.sd).toBeCloseTo(0.5, 4);
  });
});

describe('Phase 10: QC Calculations & OOT', () => {
  it('computes USP <905> AV, friability, and OOT z-score', () => {
    const cu = calculateContentUniformityAv([100, 100, 100, 100], true);
    expect(cu.acceptanceValue).toBeCloseTo(0, 5);
    expect(calculateFriabilityPct(6.5, 6.435)).toBeCloseTo(1.0, 4);
    const oot = checkOotZScore(106, [99, 100, 101, 100]);
    expect(oot.status).toContain('OOT');
  });
});

describe('Phase 12–14: Scale-Up, Nanotech & Pharmacokinetics', () => {
  it('computes tip-speed matched scale-up parameters', () => {
    const res = calculateScaleUpParameters({
      labBatchUnits: 1000,
      targetCommercialUnits: 100000,
      unitMassMg: 500,
      labSpeedRpm: 120,
      labDiameterM: 0.2,
      commercialDiameterM: 0.6,
      equipmentCapacityKg: 80,
    });
    expect(res.scaleFactor).toBe(100);
    expect(res.commercialMassKg).toBeCloseTo(50, 4);
    expect(res.matchedSpeedRpm).toBeCloseTo(40, 4);
  });

  it('computes EE%, DL%, Yield%, PDI & Zeta bands', () => {
    const res = calculateNanotechMetrics({
      totalDrugAddedMg: 20,
      freeDrugMg: 4,
      totalCarrierMassMg: 84,
      theoreticalTotalMassMg: 100,
      recoveredMassMg: 82,
      pdi: 0.18,
      zetaPotentialMv: -34,
    });
    expect(res.entrapmentEfficiencyPct).toBeCloseTo(80, 4);
    expect(res.drugLoadingPct).toBeCloseTo(16, 4);
    expect(res.yieldPct).toBeCloseTo(82, 4);
    expect(res.zetaInterpretation).toContain('Strong');
  });

  it('computes NCA AUC, Cmax, Tmax, t½, BE GMR & IVIVC', () => {
    // Pure mono-exponential IV decay C(t) = 100 * exp(-0.1 * t)
    const pts = [0, 2, 4, 8, 12, 24].map((t) => ({ timeHr: t, concNgMl: 100 * Math.exp(-0.1 * t) }));
    const nca = calculateNca({ points: pts, doseMg: 10, terminalPointCount: 4 });
    expect(nca.cmaxNgMl).toBeCloseTo(100, 4);
    expect(nca.tmaxHr).toBe(0);
    expect(nca.kEl!).toBeCloseTo(0.1, 4);
    expect(nca.halfLifeHr!).toBeCloseTo(Math.LN2 / 0.1, 3);

    const be = calculateEducationalBioequivalence([100, 102, 98], [100, 100, 100]);
    expect(be.valid).toBe(true);
    expect(be.gmrPercent!).toBeCloseTo(100, 0);

    const ivivc = calculateLevelAIvivc([
      { pctDissolved: 20, pctAbsorbed: 18 },
      { pctDissolved: 50, pctAbsorbed: 48 },
      { pctDissolved: 80, pctAbsorbed: 78 },
    ]);
    expect(ivivc?.r2).toBeCloseTo(1.0, 4);

    const curve = simulateOneCompartmentOral({ doseMg: 100, kaHr: 1.2, keHr: 0.2, vdL: 20, fBioavail: 0.8 });
    expect(curve.length).toBeGreaterThan(5);
    expect(curve[0].concNgMl).toBe(0);
  });
});
