/**
 * RXScholar – Verified Scientific Calculation Engine (Phases 12–14)
 * Manufacturing Scale-Up, Nanotechnology Characterization, and Biopharmaceutics / PK.
 */

import { computeLinearRegression, formatFixed } from './pharmaCalcEngine';

// ============================================================================
// PHASE 12 — Manufacturing Scale-Up & Educational Process Simulation
// ============================================================================

export function calculateScaleUpParameters(params: {
  labBatchUnits: number;
  targetCommercialUnits: number;
  unitMassMg: number;
  labSpeedRpm: number;
  labDiameterM: number;
  commercialDiameterM: number;
  equipmentCapacityKg: number;
}) {
  if (params.labBatchUnits <= 0 || params.labDiameterM <= 0 || params.commercialDiameterM <= 0) {
    throw new Error('Batch units and impeller/drum diameters must be strictly positive.');
  }
  const scaleFactor = params.targetCommercialUnits / params.labBatchUnits;
  const commercialMassKg = (params.targetCommercialUnits * params.unitMassMg) / 1e6;
  const labTipSpeedMs = (Math.PI * params.labDiameterM * params.labSpeedRpm) / 60;
  // Constant tip speed: N2 = N1 * (D1 / D2)
  const matchedSpeedRpm = params.labSpeedRpm * (params.labDiameterM / params.commercialDiameterM);
  const equipmentFillRatioPct =
    params.equipmentCapacityKg > 0 ? (commercialMassKg / params.equipmentCapacityKg) * 100 : null;

  return {
    scaleFactor,
    commercialMassKg,
    labTipSpeedMs,
    matchedSpeedRpm,
    equipmentFillRatioPct,
    warning:
      equipmentFillRatioPct !== null && equipmentFillRatioPct > 85
        ? 'Equipment fill exceeds 85% rated capacity — select larger vessel or split into sub-batches.'
        : equipmentFillRatioPct !== null && equipmentFillRatioPct < 20
        ? 'Equipment fill below 20% — risk of poor mixing efficiency.'
        : null,
    formulaSteps: [
      `Scale Factor = ${params.targetCommercialUnits} / ${params.labBatchUnits} = ${formatFixed(scaleFactor, 2)}×`,
      `Tip Speed (Lab) = π × D₁ × N₁ / 60 = ${formatFixed(labTipSpeedMs, 3)} m/s`,
      `Tip-Speed Matched N₂ = N₁ × (D₁ / D₂) = ${formatFixed(matchedSpeedRpm, 1)} rpm`,
    ],
  };
}

/** Strictly labeled EDUCATIONAL trend simulation (not calibrated plant control) */
export function simulateTabletProcessTrends(params: {
  mixingTimeMin: number;
  granulationBinderPct: number;
  dryingTempC: number;
  compressionForceKN: number;
  coatingSprayRateGmin: number;
}) {
  const blendUniformityPct = Math.min(99.5, Math.max(70, 99 - Math.abs(params.mixingTimeMin - 15) * 0.9));
  const moistureLodPct = Math.max(0.8, Math.min(8, 5.2 - (params.dryingTempC - 40) * 0.085));
  const predictedHardnessN = Math.max(20, Math.min(220, 45 + params.compressionForceKN * 4.8 + params.granulationBinderPct * 5));
  const predictedFriabilityPct = Math.max(0.05, Math.min(4.5, 1.8 - params.compressionForceKN * 0.075 - params.granulationBinderPct * 0.1));
  const coatingRoughnessRisk = params.coatingSprayRateGmin > 80 ? 'High (over-wetting risk)' : params.coatingSprayRateGmin > 55 ? 'Moderate' : 'Low';
  return {
    isSimulation: true,
    blendUniformityPct,
    moistureLodPct,
    predictedHardnessN,
    predictedFriabilityPct,
    coatingRoughnessRisk,
  };
}

// ============================================================================
// PHASE 13 — Advanced Drug Delivery & Nanotechnology Characterization
// ============================================================================

export function calculateNanotechMetrics(params: {
  totalDrugAddedMg: number;
  freeDrugMg: number;
  totalCarrierMassMg: number;
  theoreticalTotalMassMg: number;
  recoveredMassMg: number;
  pdi?: number | null;
  zetaPotentialMv?: number | null;
}) {
  if (params.totalDrugAddedMg <= 0) throw new Error('Total drug added must be > 0 mg.');
  const entrappedMg = Math.max(0, params.totalDrugAddedMg - Math.max(0, params.freeDrugMg));
  const entrapmentEfficiencyPct = (entrappedMg / params.totalDrugAddedMg) * 100;
  const totalSystemMass = entrappedMg + Math.max(0, params.totalCarrierMassMg);
  const drugLoadingPct = totalSystemMass > 0 ? (entrappedMg / totalSystemMass) * 100 : null;
  const yieldPct =
    params.theoreticalTotalMassMg > 0 ? (Math.max(0, params.recoveredMassMg) / params.theoreticalTotalMassMg) * 100 : null;

  let pdiInterpretation = 'Not entered';
  if (params.pdi !== undefined && params.pdi !== null) {
    if (params.pdi < 0.1) pdiInterpretation = 'Highly monodisperse (< 0.1)';
    else if (params.pdi <= 0.3) pdiInterpretation = 'Narrow / generally acceptable dispersion (0.1–0.3)';
    else if (params.pdi <= 0.5) pdiInterpretation = 'Moderately broad dispersion (0.3–0.5)';
    else pdiInterpretation = 'Broad / polydisperse (> 0.5) — aggregation risk';
  }

  let zetaInterpretation = 'Not entered';
  if (params.zetaPotentialMv !== undefined && params.zetaPotentialMv !== null) {
    const absZ = Math.abs(params.zetaPotentialMv);
    if (absZ >= 30) zetaInterpretation = 'Strong electrostatic stability (|ζ| ≥ 30 mV)';
    else if (absZ >= 20) zetaInterpretation = 'Moderate colloidal stability (20–30 mV)';
    else if (absZ >= 10) zetaInterpretation = 'Incipient instability (10–20 mV)';
    else zetaInterpretation = 'Low electrostatic repulsion (< 10 mV; verify steric stabilization)';
  }

  return {
    entrappedMg,
    entrapmentEfficiencyPct,
    drugLoadingPct,
    yieldPct,
    pdiInterpretation,
    zetaInterpretation,
  };
}

// ============================================================================
// PHASE 14 — Biopharmaceutics & Pharmacokinetics (NCA, BE, IVIVC)
// ============================================================================

export interface PkResultSummary {
  cmaxNgMl: number;
  tmaxHr: number;
  auc0t: number; // ng·hr/mL
  aumc0t: number; // ng·hr²/mL
  kEl: number | null; // 1/hr
  halfLifeHr: number | null;
  auc0Inf: number | null;
  aumc0Inf: number | null;
  mrtHr: number | null;
  clearanceLhr: number | null; // CL/F for oral
  vdL: number | null; // Vd/F for oral
  terminalR2: number | null;
}

export function calculateNca(params: {
  points: Array<{ timeHr: number; concNgMl: number }>;
  doseMg: number;
  terminalPointCount?: number;
}): PkResultSummary {
  const sorted = [...params.points]
    .filter((p) => Number.isFinite(p.timeHr) && Number.isFinite(p.concNgMl) && p.timeHr >= 0 && p.concNgMl >= 0)
    .sort((a, b) => a.timeHr - b.timeHr);

  if (sorted.length < 3) throw new Error('At least 3 plasma concentration-time points are required for NCA.');

  let cmaxNgMl = -1;
  let tmaxHr = 0;
  for (const p of sorted) {
    if (p.concNgMl > cmaxNgMl) {
      cmaxNgMl = p.concNgMl;
      tmaxHr = p.timeHr;
    }
  }

  // Linear trapezoidal rule for AUC(0-t) and AUMC(0-t)
  let auc0t = 0;
  let aumc0t = 0;
  for (let i = 1; i < sorted.length; i++) {
    const dt = sorted[i].timeHr - sorted[i - 1].timeHr;
    auc0t += 0.5 * (sorted[i].concNgMl + sorted[i - 1].concNgMl) * dt;
    aumc0t += 0.5 * (sorted[i].timeHr * sorted[i].concNgMl + sorted[i - 1].timeHr * sorted[i - 1].concNgMl) * dt;
  }

  // Terminal elimination phase log-linear regression (strictly positive tail points after Tmax)
  const postTmax = sorted.filter((p) => p.timeHr >= tmaxHr && p.concNgMl > 0);
  const tailN = Math.max(3, Math.min(params.terminalPointCount || 3, postTmax.length));
  const tail = postTmax.slice(-tailN);

  let kEl: number | null = null;
  let halfLifeHr: number | null = null;
  let terminalR2: number | null = null;
  let auc0Inf: number | null = null;
  let aumc0Inf: number | null = null;
  let mrtHr: number | null = null;
  let clearanceLhr: number | null = null;
  let vdL: number | null = null;

  if (tail.length >= 2) {
    const reg = computeLinearRegression(
      tail.map((p) => p.timeHr),
      tail.map((p) => Math.log(p.concNgMl))
    );
    if (reg && reg.slope < 0) {
      kEl = -reg.slope;
      halfLifeHr = Math.log(2) / kEl;
      terminalR2 = reg.r2;
      const last = sorted[sorted.length - 1];
      auc0Inf = auc0t + last.concNgMl / kEl;
      aumc0Inf = aumc0t + (last.timeHr * last.concNgMl) / kEl + last.concNgMl / (kEl * kEl);
      mrtHr = auc0Inf > 0 ? aumc0Inf / auc0Inf : null;
      // Dose mg = Dose * 1e6 ng; AUC ng·hr/mL -> CL mL/hr = (Dose*1e6)/AUC -> /1000 = L/hr = Dose * 1000 / AUC
      if (params.doseMg > 0 && auc0Inf > 0) {
        clearanceLhr = (params.doseMg * 1000) / auc0Inf;
        vdL = clearanceLhr / kEl;
      }
    }
  }

  return {
    cmaxNgMl,
    tmaxHr,
    auc0t,
    aumc0t,
    kEl,
    halfLifeHr,
    auc0Inf,
    aumc0Inf,
    mrtHr,
    clearanceLhr,
    vdL,
    terminalR2,
  };
}

/** Educational 2-group Bioequivalence geometric mean ratio + 90% CI helper (never regulatory BE claim) */
export function calculateEducationalBioequivalence(testValues: number[], refValues: number[]) {
  const t = testValues.filter((v) => Number.isFinite(v) && v > 0);
  const r = refValues.filter((v) => Number.isFinite(v) && v > 0);
  if (t.length < 2 || r.length < 2) {
    return {
      valid: false,
      gmrPercent: null as number | null,
      ci90LowerPct: null as number | null,
      ci90UpperPct: null as number | null,
      note: 'At least 2 positive observations per group required.',
      disclaimer: 'Educational calculation only — cannot establish regulatory bioequivalence.',
    };
  }
  const lnT = t.map(Math.log);
  const lnR = r.map(Math.log);
  const meanLnT = lnT.reduce((a, b) => a + b, 0) / lnT.length;
  const meanLnR = lnR.reduce((a, b) => a + b, 0) / lnR.length;
  const varLnT = lnT.reduce((s, x) => s + (x - meanLnT) ** 2, 0) / (lnT.length - 1);
  const varLnR = lnR.reduce((s, x) => s + (x - meanLnR) ** 2, 0) / (lnR.length - 1);
  const diff = meanLnT - meanLnR;
  const se = Math.sqrt(varLnT / lnT.length + varLnR / lnR.length);
  const z90 = 1.6449; // normal approx for educational display (crossover ANOVA uses t-distribution)
  return {
    valid: true,
    gmrPercent: Math.exp(diff) * 100,
    ci90LowerPct: Math.exp(diff - z90 * se) * 100,
    ci90UpperPct: Math.exp(diff + z90 * se) * 100,
    note: `Normal-approx 90% CI on log-transformed means (crossover BE requires validated ANOVA t-interval). Standard window reference: 80.00–125.00%.`,
    disclaimer: 'Educational calculation only — NOT a validated regulatory bioequivalence conclusion.',
  };
}

export function calculateLevelAIvivc(pairs: Array<{ pctDissolved: number; pctAbsorbed: number }>) {
  const valid = pairs.filter((p) => Number.isFinite(p.pctDissolved) && Number.isFinite(p.pctAbsorbed));
  if (valid.length < 3) return null;
  const reg = computeLinearRegression(
    valid.map((p) => p.pctDissolved),
    valid.map((p) => p.pctAbsorbed)
  );
  return reg;
}

/** Educational 1-compartment oral Bateman curve generator */
export function simulateOneCompartmentOral(params: {
  doseMg: number;
  kaHr: number;
  keHr: number;
  vdL: number;
  fBioavail: number;
  hours?: number[];
}) {
  const hours = params.hours || [0, 0.25, 0.5, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24];
  const { doseMg, kaHr, keHr, vdL, fBioavail } = params;
  if (vdL <= 0 || Math.abs(kaHr - keHr) < 1e-6) return [];
  // Convert mg/L -> ng/mL (×1000)
  const coeff = ((fBioavail * doseMg * kaHr) / (vdL * (kaHr - keHr))) * 1000;
  return hours.map((t) => ({
    timeHr: t,
    concNgMl: Math.max(0, coeff * (Math.exp(-keHr * t) - Math.exp(-kaHr * t))),
  }));
}
