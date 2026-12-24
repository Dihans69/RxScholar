import { describe, it, expect } from 'vitest';
import {
  PHARMA_CALC_DEFINITIONS,
  runPharmaCalculation,
  formatSigFigs,
  computeLinearRegression,
  computeSampleStats,
} from '../../src/lib/pharmaCalcEngine';

describe('Pharma Lab Phase 1 Verified Calculation Engine', () => {
  it('registers all expected calculator categories A–E', () => {
    const categories = new Set(PHARMA_CALC_DEFINITIONS.map((c) => c.category));
    expect(categories).toEqual(new Set(['concentration', 'analytical', 'dissolution', 'formulation', 'unit-conversion']));
    expect(PHARMA_CALC_DEFINITIONS.length).toBeGreaterThanOrEqual(19);
  });

  describe('Category A: Concentration', () => {
    it('calculates Molarity accurately (NaCl 5.844 g / 58.44 g/mol in 1 L = 0.1 M)', () => {
      const res = runPharmaCalculation('molarity', {
        mass: 5.844,
        massUnit: 'g',
        molecularWeight: 58.44,
        volume: 1,
        volumeUnit: 'L',
      });
      expect(res.primaryValue).toBeCloseTo(0.1, 6);
      // Unit conversion: 5844 mg in 500 mL -> 0.2 M
      const res2 = runPharmaCalculation('molarity', {
        mass: 5844,
        massUnit: 'mg',
        molecularWeight: 58.44,
        volume: 500,
        volumeUnit: 'mL',
      });
      expect(res2.primaryValue).toBeCloseTo(0.2, 6);
    });

    it('calculates Normality accurately (H2SO4 4.904 g, MW 98.08, n=2, 1 L = 0.1 N)', () => {
      const res = runPharmaCalculation('normality', {
        mass: 4.904,
        molecularWeight: 98.08,
        nFactor: 2,
        volumeL: 1,
      });
      expect(res.primaryValue).toBeCloseTo(0.1, 6);
    });

    it('calculates % w/v, % w/w, % v/v and handles 0 solute', () => {
      expect(runPharmaCalculation('percentage-solution', { mode: 'wv', soluteAmount: 0.9, solutionAmount: 100 }).primaryValue).toBeCloseTo(0.9, 6);
      expect(runPharmaCalculation('percentage-solution', { mode: 'ww', soluteAmount: 15, solutionAmount: 200 }).primaryValue).toBeCloseTo(7.5, 6);
      expect(runPharmaCalculation('percentage-solution', { mode: 'vv', soluteAmount: 0, solutionAmount: 100 }).primaryValue).toBe(0);
    });

    it('calculates ppm and ppb accurately', () => {
      const res = runPharmaCalculation('ppm-ppb', { soluteMassMg: 2.5, solutionVolumeL: 0.5 });
      expect(res.primaryValue).toBeCloseTo(5.0, 6);
      expect(res.secondaryMetrics[0].value).toBe('5000');
    });

    it('calculates C1V1=C2V2 dilution both ways and blocks C2 > C1', () => {
      const resV1 = runPharmaCalculation('dilution-c1v1', { solveFor: 'v1', c1: 1000, c2: 25, v2: 100 });
      expect(resV1.primaryValue).toBeCloseTo(2.5, 6);
      const resC2 = runPharmaCalculation('dilution-c1v1', { solveFor: 'c2', c1: 1000, v1: 5, v2: 250 });
      expect(resC2.primaryValue).toBeCloseTo(20, 6);
      expect(() => runPharmaCalculation('dilution-c1v1', { solveFor: 'v1', c1: 10, c2: 50, v2: 100 })).toThrow();
    });

    it('calculates potency- and salt-corrected stock solution mass', () => {
      // Target 1 mg/mL * 100 mL = 100 mg active; purity 99.5% -> 100.5025 mg
      const res = runPharmaCalculation('stock-solution', {
        targetConcMgMl: 1,
        volumeMl: 100,
        purityPercent: 99.5,
        saltFactor: 1.0,
      });
      expect(res.primaryValue).toBeCloseTo(100.50251256, 5);
      expect(res.primaryFormatted).toBe('100.50');
    });

    it('calculates working standard aliquot and warns on tiny pipette volume', () => {
      const res = runPharmaCalculation('working-standard', {
        stockConcMgMl: 10,
        workingConcUgMl: 5,
        finalVolumeMl: 10,
      });
      // (5 * 10) / 10000 = 0.005 mL = 5 µL
      expect(res.primaryValue).toBeCloseTo(0.005, 6);
      expect(res.warnings.length).toBeGreaterThan(0);
    });
  });

  describe('Category B: Analytical', () => {
    it('calculates Assay % accurately', () => {
      const res = runPharmaCalculation('assay-percent', {
        sampleResponse: 492000,
        stdResponse: 500000,
        stdConcUgMl: 100,
        sampleConcNominalUgMl: 100,
        stdPotencyPercent: 99.8,
      });
      expect(res.primaryValue).toBeCloseTo(98.2032, 4);
      expect(res.primaryFormatted).toBe('98.20');
    });

    it('calculates % Purity and % Recovery / Accuracy', () => {
      expect(runPharmaCalculation('purity-percent', { pureMass: 98.4, sampleMass: 100 }).primaryValue).toBeCloseTo(98.4, 5);
      const rec = runPharmaCalculation('recovery-accuracy', { measuredAmount: 149.2, baselineAmount: 0, addedAmount: 150 });
      expect(rec.primaryValue).toBeCloseTo(99.466667, 4);
      expect(rec.primaryFormatted).toBe('99.47');
    });

    it('computes precision statistics (mean, sample SD ddof=1, variance, SE, %RSD)', () => {
      const stats = computeSampleStats([10, 12, 14, 16]);
      expect(stats.mean).toBeCloseTo(13, 6);
      expect(stats.variance).toBeCloseTo(20 / 3, 6);
      expect(stats.sd).toBeCloseTo(Math.sqrt(20 / 3), 6);
      expect(stats.se).toBeCloseTo(Math.sqrt(20 / 3) / 2, 6);
      expect(stats.rsd).toBeCloseTo((Math.sqrt(20 / 3) / 13) * 100, 6);

      const zeroMean = runPharmaCalculation('precision-stats', { values: '-2, 2, -1, 1' });
      expect(zeroMean.primaryValue).toBeNull();
      expect(zeroMean.primaryFormatted).toBe('Undefined');
    });

    it('computes exact OLS linear regression, LOD, and LOQ', () => {
      const reg = computeLinearRegression([1, 2, 3, 4, 5], [3, 5, 7, 9, 11]);
      expect(reg.slope).toBeCloseTo(2, 8);
      expect(reg.intercept).toBeCloseTo(1, 8);
      expect(reg.r2).toBeCloseTo(1, 8);
      expect(reg.residualSD).toBeCloseTo(0, 8);

      const calc = runPharmaCalculation('calibration-regression', {
        xValues: '5, 10, 20, 40, 60',
        yValues: '10200, 20100, 40350, 79800, 120100',
        unknownResponse: 50000,
      });
      expect(calc.primaryValue!).toBeGreaterThan(0.9999);
      const directLodLoq = runPharmaCalculation('lod-loq-direct', { sigma: 120, slope: 2000, unit: 'µg/mL' });
      expect(directLodLoq.primaryValue).toBeCloseTo(0.6, 6); // 10 * 120 / 2000
    });
  });

  describe('Category C: Dissolution (EXACT sampling & replacement volume correction)', () => {
    it('calculates single-point % drug release', () => {
      const res = runPharmaCalculation('dissolution-single', { concMgMl: 0.48, mediumVolumeMl: 900, labelClaimMg: 500 });
      expect(res.primaryValue).toBeCloseTo(86.4, 5);
    });

    it('applies exact cumulative sampling-volume correction (hand-verified reference example)', () => {
      // Independent hand calculation:
      // V_total = 900 mL, V_sample = 10 mL, LabelClaim = 500 mg = 500,000 µg
      // t=15: C1=100 µg/mL -> Q1 = 100*900 + 0 = 90,000 µg -> 18.00%
      //   removed1 = 100*10 = 1,000 µg
      // t=30: C2=200 µg/mL -> Q2 = 200*900 + 1,000 = 181,000 µg -> 36.20%
      //   removed2 = 200*10 = 2,000 µg (cumulative removed = 3,000 µg)
      // t=45: C3=400 µg/mL -> Q3 = 400*900 + 3,000 = 363,000 µg -> 72.60% (uncorrected 72.00%)
      const res = runPharmaCalculation('dissolution-cumulative', {
        timesMin: '15, 30, 45',
        concentrationsUgMl: '100, 200, 400',
        totalVolumeMl: 900,
        sampleVolumeMl: 10,
        labelClaimMg: 500,
      });
      expect(res.profilePoints).toHaveLength(3);
      expect(res.profilePoints![0].cumulativePercent).toBeCloseTo(18.0, 4);
      expect(res.profilePoints![1].cumulativePercent).toBeCloseTo(36.2, 4);
      expect(res.profilePoints![2].rawPercent).toBeCloseTo(72.0, 4);
      expect(res.profilePoints![2].cumulativePercent).toBeCloseTo(72.6, 4);
      expect(res.primaryValue).toBeCloseTo(72.6, 4);
    });

    it('calculates FDA/EMA similarity factor f2 accurately', () => {
      // Identical profiles => f2 = 50 * log10(100) = 100
      const identical = runPharmaCalculation('dissolution-f2', { referencePercent: '20, 50, 80', testPercent: '20, 50, 80' });
      expect(identical.primaryValue).toBeCloseTo(100, 6);

      // Constant difference of 10 => msd = 100 => 50 * log10((101)^-0.5 * 100) = 49.784...
      const diff10 = runPharmaCalculation('dissolution-f2', { referencePercent: '20, 50, 80', testPercent: '30, 60, 90' });
      expect(diff10.primaryValue).toBeCloseTo(50 * Math.log10(Math.pow(101, -0.5) * 100), 6);
      expect(diff10.primaryValue!).toBeLessThan(50);
    });
  });

  describe('Category D: Formulation', () => {
    it('calculates % composition, batch scaling with overage, and yield/loss', () => {
      expect(runPharmaCalculation('formulation-percent-comp', { ingredientMass: 250, totalMass: 500 }).primaryValue).toBeCloseTo(50, 6);
      const scaled = runPharmaCalculation('batch-scaling', {
        baseQty: 50,
        baseBatchSize: 100,
        targetBatchSize: 10000,
        overagePercent: 2,
      });
      expect(scaled.primaryValue).toBeCloseTo(5100, 6);
      const yld = runPharmaCalculation('yield-and-loss', { theoreticalYield: 5000, actualYield: 4875 });
      expect(yld.primaryValue).toBeCloseTo(97.5, 6);
      expect(yld.secondaryMetrics[1].value).toBe('2.50');
    });
  });

  describe('Category E: Unit Conversions & Edge Cases', () => {
    it('converts across all 7 dimensions accurately', () => {
      expect(runPharmaCalculation('unit-converter', { value: 25, fromUnit: 'C', toUnit: 'K' }).primaryValue).toBeCloseTo(298.15, 6);
      expect(runPharmaCalculation('unit-converter', { value: 100, fromUnit: 'C', toUnit: 'F' }).primaryValue).toBeCloseTo(212, 6);
      expect(runPharmaCalculation('unit-converter', { value: 1, fromUnit: 'kg', toUnit: 'mg' }).primaryValue).toBeCloseTo(1e6, 4);
      expect(runPharmaCalculation('unit-converter', { value: 1.5, fromUnit: 'L', toUnit: 'mL' }).primaryValue).toBeCloseTo(1500, 6);
      expect(runPharmaCalculation('unit-converter', { value: 1, fromUnit: 'atm', toUnit: 'kPa' }).primaryValue).toBeCloseTo(101.325, 4);
      expect(runPharmaCalculation('unit-converter', { value: 1, fromUnit: 'pct_wv', toUnit: 'ppm' }).primaryValue).toBeCloseTo(10000, 4);
      expect(runPharmaCalculation('unit-converter', { value: 2, fromUnit: 'h', toUnit: 'min' }).primaryValue).toBeCloseTo(120, 6);
      expect(runPharmaCalculation('unit-converter', { value: 1, fromUnit: 'mL_min', toUnit: 'mL_h' }).primaryValue).toBeCloseTo(60, 6);
    });

    it('rejects incompatible dimensions, negative invalid inputs, zeros, missing values, and non-numeric strings', () => {
      expect(() => runPharmaCalculation('unit-converter', { value: 10, fromUnit: 'kg', toUnit: 'mL' })).toThrow(/Incompatible/);
      expect(() => runPharmaCalculation('unit-converter', { value: -300, fromUnit: 'C', toUnit: 'K' })).toThrow(/absolute zero/);
      expect(() => runPharmaCalculation('molarity', { mass: 1, massUnit: 'g', molecularWeight: 0, volume: 1, volumeUnit: 'L' })).toThrow();
      expect(() => runPharmaCalculation('molarity', { mass: -5, massUnit: 'g', molecularWeight: 58, volume: 1, volumeUnit: 'L' })).toThrow();
      expect(() => runPharmaCalculation('assay-percent', { sampleResponse: '', stdResponse: 100, stdConcUgMl: 10, sampleConcNominalUgMl: 10, stdPotencyPercent: 100 })).toThrow(/Missing/);
      expect(() => runPharmaCalculation('assay-percent', { sampleResponse: '12abc', stdResponse: 100, stdConcUgMl: 10, sampleConcNominalUgMl: 10, stdPotencyPercent: 100 })).toThrow(/Invalid numeric/);
      expect(() => runPharmaCalculation('dissolution-cumulative', { timesMin: '10, 20', concentrationsUgMl: '100', totalVolumeMl: 900, sampleVolumeMl: 10, labelClaimMg: 500 })).toThrow();
      expect(() => runPharmaCalculation('dissolution-cumulative', { timesMin: '10', concentrationsUgMl: '100', totalVolumeMl: 10, sampleVolumeMl: 10, labelClaimMg: 500 })).toThrow();
    });

    it('handles very large/small values and rounding cleanly', () => {
      expect(formatSigFigs(0, 4)).toBe('0');
      expect(formatSigFigs(12345678, 4)).toBe('1.235e+7');
      expect(formatSigFigs(0.000012345, 3)).toBe('1.23e-5');
    });
  });
});
