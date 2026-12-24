/**
 * RXScholar – Verified Scientific Calculation Engine (Phases 6–10)
 * Reuses Phase 1 formatFixed, computeSampleStats, and computeLinearRegression.
 * Strictly deterministic, unit-safe, transparent formulas, zero fabricated data.
 */

import { computeLinearRegression, computeSampleStats, formatFixed } from './pharmaCalcEngine';
import type { DoERunRow, FormulationIngredient } from '../types/pharmaSuite';

// ============================================================================
// PHASE 6 — Formulation Development, QbD & DoE
// ============================================================================

export function calculateBatchFormula(params: {
  ingredients: FormulationIngredient[];
  targetBatchUnits: number;
  processLossPercent: number;
}) {
  const units = Math.max(1, params.targetBatchUnits || 1);
  const lossFactor = 1 + Math.max(0, params.processLossPercent || 0) / 100;

  const baseUnitTotalMg = params.ingredients.reduce(
    (sum, i) => sum + Math.max(0, i.quantityPerUnitMg || 0) * (1 + Math.max(0, i.overagePercent || 0) / 100),
    0
  );

  const rows = params.ingredients.map((i) => {
    const qtyWithOverageMg = Math.max(0, i.quantityPerUnitMg || 0) * (1 + Math.max(0, i.overagePercent || 0) / 100);
    const pctWw = baseUnitTotalMg > 0 ? (qtyWithOverageMg / baseUnitTotalMg) * 100 : 0;
    const batchMassG = (qtyWithOverageMg * units * lossFactor) / 1000;
    const batchMassKg = batchMassG / 1000;
    return {
      ...i,
      qtyWithOverageMg,
      pctWw,
      batchMassG,
      batchMassKg,
    };
  });

  return {
    unitTotalMg: baseUnitTotalMg,
    totalBatchKg: (baseUnitTotalMg * units * lossFactor) / 1e6,
    lossFactor,
    rows,
    formulaSteps: [
      `Q_unit_eff = Q_unit × (1 + overage%/100)`,
      `Batch Mass (g) = (Q_unit_eff × ${units} units × ${formatFixed(lossFactor, 4)}) / 1000`,
      `Total Unit Mass = ${formatFixed(baseUnitTotalMg, 2)} mg | Total Batch = ${formatFixed((baseUnitTotalMg * units * lossFactor) / 1e6, 4)} kg`,
    ],
  };
}

export function calculateFmeaRpn(severity: number, occurrence: number, detection: number) {
  const s = Math.max(1, Math.min(10, Math.round(severity || 1)));
  const o = Math.max(1, Math.min(10, Math.round(occurrence || 1)));
  const d = Math.max(1, Math.min(10, Math.round(detection || 1)));
  const rpn = s * o * d;
  const riskLevel: 'Low' | 'Medium' | 'High' = rpn >= 100 ? 'High' : rpn >= 40 ? 'Medium' : 'Low';
  return { severity: s, occurrence: o, detection: d, rpn, riskLevel };
}

/** Simple 2-factor OLS with interaction: y = b0 + b1*x1 + b2*x2 + b12*x1*x2 */
export function fitDoE2FactorInteraction(runs: DoERunRow[]) {
  const valid = runs.filter((r) => r.response !== null && Number.isFinite(r.response));
  if (valid.length < 4) {
    return {
      valid: false,
      n: valid.length,
      b0: 0,
      b1: 0,
      b2: 0,
      b12: 0,
      rSquared: null as number | null,
      equation: 'Insufficient data (need ≥ 4 experimental runs with responses).',
      predictions: [] as Array<{ runLabel: string; observed: number; predicted: number; residual: number }>,
    };
  }

  // Build 4×4 normal equations X^T X b = X^T y via Gaussian elimination
  const X = valid.map((r) => [1, r.x1, r.x2, r.x1 * r.x2]);
  const y = valid.map((r) => r.response as number);
  const p = 4;
  const A: number[][] = Array.from({ length: p }, () => Array(p + 1).fill(0));
  for (let i = 0; i < p; i++) {
    for (let j = 0; j < p; j++) {
      let s = 0;
      for (let k = 0; k < X.length; k++) s += X[k][i] * X[k][j];
      A[i][j] = s;
    }
    let rhs = 0;
    for (let k = 0; k < X.length; k++) rhs += X[k][i] * y[k];
    A[i][p] = rhs;
  }

  // Gaussian elimination with partial pivoting
  for (let i = 0; i < p; i++) {
    let pivot = i;
    for (let r = i + 1; r < p; r++) {
      if (Math.abs(A[r][i]) > Math.abs(A[pivot][i])) pivot = r;
    }
    if (Math.abs(A[pivot][i]) < 1e-12) {
      return {
        valid: false,
        n: valid.length,
        b0: 0, b1: 0, b2: 0, b12: 0,
        rSquared: null,
        equation: 'Singular design matrix — vary both factors across levels.',
        predictions: [],
      };
    }
    [A[i], A[pivot]] = [A[pivot], A[i]];
    const diag = A[i][i];
    for (let c = i; c <= p; c++) A[i][c] /= diag;
    for (let r = 0; r < p; r++) {
      if (r === i) continue;
      const factor = A[r][i];
      for (let c = i; c <= p; c++) A[r][c] -= factor * A[i][c];
    }
  }

  const [b0, b1, b2, b12] = A.map((row) => row[p]);
  const meanY = y.reduce((a, b) => a + b, 0) / y.length;
  let ssTot = 0;
  let ssRes = 0;
  const predictions = valid.map((r, idx) => {
    const pred = b0 + b1 * r.x1 + b2 * r.x2 + b12 * r.x1 * r.x2;
    const obs = y[idx];
    const res = obs - pred;
    ssTot += (obs - meanY) ** 2;
    ssRes += res ** 2;
    return { runLabel: r.runLabel, observed: obs, predicted: pred, residual: res };
  });
  const rSquared = ssTot > 0 ? Math.max(0, 1 - ssRes / ssTot) : 1;

  return {
    valid: true,
    n: valid.length,
    b0,
    b1,
    b2,
    b12,
    rSquared,
    equation: `Y = ${formatFixed(b0, 3)} ${b1 >= 0 ? '+' : '−'} ${formatFixed(Math.abs(b1), 3)}·X₁ ${b2 >= 0 ? '+' : '−'} ${formatFixed(Math.abs(b2), 3)}·X₂ ${b12 >= 0 ? '+' : '−'} ${formatFixed(Math.abs(b12), 3)}·X₁X₂`,
    predictions,
  };
}

// ============================================================================
// PHASE 7 — Preformulation & Drug Characterization
// ============================================================================

export function calculatePowderFlow(params: {
  massG: number;
  bulkVolumeMl: number;
  tappedVolumeMl: number;
  pileHeightCm?: number | null;
  pileRadiusCm?: number | null;
}) {
  if (params.massG <= 0 || params.bulkVolumeMl <= 0 || params.tappedVolumeMl <= 0) {
    throw new Error('Mass, bulk volume, and tapped volume must be strictly positive.');
  }
  const bulkDensity = params.massG / params.bulkVolumeMl;
  const tappedDensity = params.massG / params.tappedVolumeMl;
  const hausnerRatio = tappedDensity / bulkDensity;
  const carrIndexPct = ((tappedDensity - bulkDensity) / tappedDensity) * 100;

  let flowClass = 'Very Poor';
  if (carrIndexPct <= 10 && hausnerRatio <= 1.11) flowClass = 'Excellent';
  else if (carrIndexPct <= 15 && hausnerRatio <= 1.18) flowClass = 'Good';
  else if (carrIndexPct <= 20 && hausnerRatio <= 1.25) flowClass = 'Fair';
  else if (carrIndexPct <= 25 && hausnerRatio <= 1.34) flowClass = 'Passable';
  else if (carrIndexPct <= 31 && hausnerRatio <= 1.45) flowClass = 'Poor';
  else if (carrIndexPct <= 37 && hausnerRatio <= 1.59) flowClass = 'Very Poor';
  else flowClass = 'Very, Very Poor';

  let angleOfReposeDeg: number | null = null;
  if (params.pileHeightCm && params.pileRadiusCm && params.pileRadiusCm > 0) {
    angleOfReposeDeg = (Math.atan(params.pileHeightCm / params.pileRadiusCm) * 180) / Math.PI;
  }

  return {
    bulkDensityGml: bulkDensity,
    tappedDensityGml: tappedDensity,
    hausnerRatio,
    carrIndexPct,
    angleOfReposeDeg,
    flowClass,
    formulaSteps: [
      `ρ_bulk = m / V_bulk = ${params.massG} / ${params.bulkVolumeMl} = ${formatFixed(bulkDensity, 4)} g/mL`,
      `ρ_tapped = m / V_tapped = ${params.massG} / ${params.tappedVolumeMl} = ${formatFixed(tappedDensity, 4)} g/mL`,
      `Hausner Ratio = ρ_tapped / ρ_bulk = ${formatFixed(hausnerRatio, 3)}`,
      `Carr's Index = ((ρ_tapped − ρ_bulk) / ρ_tapped) × 100 = ${formatFixed(carrIndexPct, 2)}% (${flowClass})`,
    ],
  };
}

export function calculateHendersonHasselbalch(params: {
  pKa: number;
  pH: number;
  type: 'weak-acid' | 'weak-base';
}): { percentIonized: number; percentUnionized: number; ratioIonizedToUnionized: number } {
  const exponent = params.type === 'weak-acid' ? params.pH - params.pKa : params.pKa - params.pH;
  const ratio = Math.pow(10, Math.max(-12, Math.min(12, exponent)));
  const percentIonized = (ratio / (1 + ratio)) * 100;
  return {
    percentIonized,
    percentUnionized: 100 - percentIonized,
    ratioIonizedToUnionized: ratio,
  };
}

export function calculatePartitionCoefficient(concOctanol: number, concWater: number) {
  if (concOctanol <= 0 || concWater <= 0) {
    throw new Error('Both octanol and aqueous phase concentrations must be > 0.');
  }
  const pValue = concOctanol / concWater;
  const logP = Math.log10(pValue);
  return { pValue, logP };
}

export function calculatePsdSpan(d10: number, d50: number, d90: number) {
  if (d50 <= 0) throw new Error('D50 must be strictly positive.');
  const span = (d90 - d10) / d50;
  return {
    span,
    interpretation: span < 1.0 ? 'Narrow distribution' : span < 2.0 ? 'Moderate distribution' : 'Broad distribution',
  };
}

export function calculateCrystallinityPct(crystallineArea: number, totalArea: number) {
  if (totalArea <= 0 || crystallineArea < 0 || crystallineArea > totalArea) {
    throw new Error('Verify XRD/DSC peak areas: 0 ≤ crystallineArea ≤ totalArea and totalArea > 0.');
  }
  return (crystallineArea / totalArea) * 100;
}

// ============================================================================
// PHASE 8 — Pharmaceutical Stability Kinetics & Tentative Shelf-Life
// ============================================================================

export function analyzeStabilityKinetics(params: {
  points: Array<{ month: number; assayPct: number }>;
  specLowerPct: number;
  confidenceNote?: string;
}) {
  const sorted = [...params.points]
    .filter((p) => Number.isFinite(p.month) && Number.isFinite(p.assayPct) && p.assayPct > 0)
    .sort((a, b) => a.month - b.month);

  if (sorted.length < 3) {
    return {
      valid: false,
      message: 'At least 3 stability time points are required for kinetic regression.',
      zeroOrder: null,
      firstOrder: null,
      pctDegradationLatest: null as number | null,
      disclaimer: 'Tentative educational projection only — NEVER auto-assign commercial expiry without approved regulatory assessment (ICH Q1E).',
    };
  }

  const ts = sorted.map((p) => p.month);
  const ys = sorted.map((p) => p.assayPct);
  const lnYs = sorted.map((p) => Math.log(p.assayPct));
  const c0 = sorted[0].assayPct;
  const latest = sorted[sorted.length - 1].assayPct;

  const reg0 = computeLinearRegression(ts, ys);
  const reg1 = computeLinearRegression(ts, lnYs);

  const k0 = reg0 ? -reg0.slope : null; // %/month degradation rate
  const tSpec0 = k0 && k0 > 0 && reg0 ? (reg0.intercept - params.specLowerPct) / k0 : null;

  const k1 = reg1 ? -reg1.slope : null; // 1/month
  const tSpec1 = k1 && k1 > 0 && reg1 ? (reg1.intercept - Math.log(params.specLowerPct)) / k1 : null;

  return {
    valid: true,
    message: 'Computed zero-order and first-order OLS regressions.',
    pctDegradationLatest: c0 > 0 ? ((c0 - latest) / c0) * 100 : null,
    zeroOrder: reg0
      ? {
          rateK: k0,
          intercept: reg0.intercept,
          r2: reg0.r2,
          tentativeMonthsToSpec: tSpec0 !== null && tSpec0 > 0 ? tSpec0 : null,
        }
      : null,
    firstOrder: reg1
      ? {
          rateK: k1,
          intercept: reg1.intercept,
          r2: reg1.r2,
          tentativeMonthsToSpec: tSpec1 !== null && tSpec1 > 0 ? tSpec1 : null,
        }
      : null,
    disclaimer:
      'Tentative point-estimate extrapolation only (excludes ICH Q1E 95% one-sided confidence bound). NEVER auto-assign an expiry date without approved scientific & QA assessment.',
  };
}

// ============================================================================
// PHASE 9 — ICH Q2(R2) Analytical Method Validation
// ============================================================================

export function calculateIchQ2Validation(params: {
  linearityPoints: Array<{ conc: number; response: number }>;
  accuracyRecoveriesPct?: number[];
  repeatabilityValues?: number[];
  intermediateValues?: number[];
}) {
  const linValid = params.linearityPoints.filter((p) => Number.isFinite(p.conc) && Number.isFinite(p.response));
  const reg = linValid.length >= 3 ? computeLinearRegression(linValid.map((p) => p.conc), linValid.map((p) => p.response)) : null;

  let residualSd: number | null = null;
  let lod: number | null = null;
  let loq: number | null = null;
  let residuals: Array<{ conc: number; observed: number; predicted: number; residual: number }> = [];

  if (reg && linValid.length >= 3) {
    residuals = linValid.map((p) => {
      const pred = reg.slope * p.conc + reg.intercept;
      return { conc: p.conc, observed: p.response, predicted: pred, residual: p.response - pred };
    });
    const sumSq = residuals.reduce((s, r) => s + r.residual * r.residual, 0);
    residualSd = Math.sqrt(sumSq / (linValid.length - 2));
    if (Math.abs(reg.slope) > 0) {
      lod = (3.3 * residualSd) / Math.abs(reg.slope);
      loq = (10 * residualSd) / Math.abs(reg.slope);
    }
  }

  const accStats =
    params.accuracyRecoveriesPct && params.accuracyRecoveriesPct.length >= 2
      ? computeSampleStats(params.accuracyRecoveriesPct)
      : null;
  const repStats =
    params.repeatabilityValues && params.repeatabilityValues.length >= 2
      ? computeSampleStats(params.repeatabilityValues)
      : null;
  const ipStats =
    params.intermediateValues && params.intermediateValues.length >= 2
      ? computeSampleStats(params.intermediateValues)
      : null;

  return {
    linearity: reg ? { slope: reg.slope, intercept: reg.intercept, r: reg.r, r2: reg.r2, residualSd } : null,
    lod,
    loq,
    residuals,
    accuracy: accStats ? { meanRecoveryPct: accStats.mean, rsdPct: accStats.rsd, n: accStats.n } : null,
    repeatability: repStats ? { mean: repStats.mean, sd: repStats.sd, rsdPct: repStats.rsd, n: repStats.n } : null,
    intermediatePrecision: ipStats ? { mean: ipStats.mean, sd: ipStats.sd, rsdPct: ipStats.rsd, n: ipStats.n } : null,
  };
}

// ============================================================================
// PHASE 10 — Pharmaceutical QC Calculators (CU, Friability, Assay, OOT)
// ============================================================================

export function calculateContentUniformityAv(valuesPct: number[], nIsTen = true) {
  if (valuesPct.length < 2) throw new Error('Enter at least 2 dosage unit values (%).');
  const stats = computeSampleStats(valuesPct);
  const mean = stats.mean;
  const s = stats.sd;
  const k = nIsTen ? 2.4 : 2.0; // USP <905> typical acceptability constant (n=10 -> 2.4, n=30 -> 2.0)
  const T = 100.0;
  let M = mean;
  if (mean < 98.5) M = 98.5;
  else if (mean > 101.5) M = 101.5;
  const av = Math.abs(M - mean) + k * s;
  return {
    n: valuesPct.length,
    meanPct: mean,
    sampleSd: s,
    rsdPct: stats.rsd,
    referenceM: M,
    kConstant: k,
    targetT: T,
    acceptanceValue: av,
    note: 'USP <905> L1 threshold is typically AV ≤ 15.0 when n=10 (confirm monograph-specific T value).',
  };
}

export function calculateFriabilityPct(initialG: number, finalG: number) {
  if (initialG <= 0 || finalG < 0 || finalG > initialG) {
    throw new Error('Verify weights: 0 ≤ final weight ≤ initial weight and initial > 0.');
  }
  return ((initialG - finalG) / initialG) * 100;
}

export function checkOotZScore(observed: number, historicalValues: number[]) {
  if (historicalValues.length < 3) {
    return { zScore: null as number | null, status: 'INSUFFICIENT HISTORY' as const };
  }
  const stats = computeSampleStats(historicalValues);
  if (!stats.sd || stats.sd === 0) {
    return { zScore: 0, status: 'WITHIN TREND' as const };
  }
  const z = (observed - stats.mean) / stats.sd;
  const status = Math.abs(z) >= 3 ? 'ALERT — OOT (|z|≥3)' : Math.abs(z) >= 2 ? 'WARNING (|z|≥2)' : 'WITHIN TREND';
  return { zScore: z, mean: stats.mean, sd: stats.sd, status };
}
