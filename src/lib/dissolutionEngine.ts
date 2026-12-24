/**
 * RXScholar – Phase 5 Verified Dissolution & Drug Release Calculation Engine
 * Deterministic, unit-safe, testable mathematical functions with strict safeguards.
 * Reuses Phase 1 formatFixed utility.
 */

import { formatFixed } from './pharmaCalcEngine';
import type {
  ConcUnit,
  DissolutionAcceptanceCriterion,
  DissolutionCalculatedPoint,
  DissolutionEvalStatus,
  DissolutionExperimentRecord,
  DissolutionTimePointStats,
  DissolutionVesselMeasurement,
  KineticModelResult,
  MassUnit,
  SamplingProtocolType,
  SimilarityF2Result,
  SimilarityF2RuleConfig,
  SinkConditionInput,
  SinkConditionResult,
  VolumeUnit,
} from '../types/dissolution';

// ---------------------------------------------------------------------------
// 1. Unit Conversion Helpers
// ---------------------------------------------------------------------------

export function convertVolumeToL(value: number, unit: VolumeUnit): number {
  return unit === 'mL' ? value / 1000 : value;
}

export function convertMassToMg(value: number, unit: MassUnit): number {
  if (unit === 'g') return value * 1000;
  if (unit === 'mcg' || unit === 'ug') return value / 1000;
  return value;
}

export function convertConcToMgPerL(value: number, unit: ConcUnit): number {
  if (unit === 'mg/mL') return value * 1000;
  if (unit === 'g/L') return value * 1000;
  // 1 mcg/mL = 1 ug/mL = 1 mg/L
  return value;
}

// ---------------------------------------------------------------------------
// 2. Basic Concentration & Single-Point Drug Release
// ---------------------------------------------------------------------------

export function calculateConcentrationFromAbsorbance(params: {
  absorbance: number;
  slope: number;
  intercept: number;
  dilutionFactor: number;
}): { rawConc: number | null; correctedConc: number | null; formulaSteps: string[] } {
  if (!Number.isFinite(params.slope) || params.slope === 0) {
    return { rawConc: null, correctedConc: null, formulaSteps: ['Invalid calibration slope (zero or non-finite).'] };
  }
  const df = Number.isFinite(params.dilutionFactor) && params.dilutionFactor > 0 ? params.dilutionFactor : 1;
  const rawConc = (params.absorbance - params.intercept) / params.slope;
  const correctedConc = rawConc * df;
  return {
    rawConc,
    correctedConc,
    formulaSteps: [
      `C_raw = (A − b) / m = (${params.absorbance} − ${params.intercept}) / ${params.slope} = ${formatFixed(rawConc, 5)}`,
      `C_final = C_raw × DF = ${formatFixed(rawConc, 5)} × ${df} = ${formatFixed(correctedConc, 5)}`,
    ],
  };
}

export function calculateSinglePointDrugRelease(params: {
  concentration: number;
  concentrationUnit: ConcUnit;
  mediumVolume: number;
  mediumVolumeUnit: VolumeUnit;
  labelClaim: number;
  labelClaimUnit: MassUnit;
}): { amountMg: number; percentReleased: number; formulaSteps: string[] } {
  const cMgL = convertConcToMgPerL(params.concentration, params.concentrationUnit);
  const vL = convertVolumeToL(params.mediumVolume, params.mediumVolumeUnit);
  const lcMg = convertMassToMg(params.labelClaim, params.labelClaimUnit);
  if (lcMg <= 0) {
    throw new Error('Label claim must be strictly positive.');
  }
  const amountMg = cMgL * vL;
  const percentReleased = (amountMg / lcMg) * 100;
  return {
    amountMg,
    percentReleased,
    formulaSteps: [
      `C = ${params.concentration} ${params.concentrationUnit} = ${formatFixed(cMgL, 4)} mg/L`,
      `V = ${params.mediumVolume} ${params.mediumVolumeUnit} = ${formatFixed(vL, 4)} L`,
      `M = C × V = ${formatFixed(cMgL, 4)} × ${formatFixed(vL, 4)} = ${formatFixed(amountMg, 4)} mg`,
      `% Released = (M / Label Claim) × 100 = (${formatFixed(amountMg, 4)} / ${formatFixed(lcMg, 4)}) × 100 = ${formatFixed(percentReleased, 3)}%`,
    ],
  };
}

// ---------------------------------------------------------------------------
// 3. Cumulative Drug Release & Sampling Volume Correction Engine
// ---------------------------------------------------------------------------

export function calculateCumulativeDrugRelease(params: {
  measurements: DissolutionVesselMeasurement[];
  labelClaimMg: number;
  protocol: SamplingProtocolType;
}): DissolutionCalculatedPoint[] {
  if (!Number.isFinite(params.labelClaimMg) || params.labelClaimMg <= 0) {
    throw new Error('Label claim (mg) must be strictly greater than zero.');
  }

  // Group by vesselNumber
  const byVessel = new Map<number, DissolutionVesselMeasurement[]>();
  for (const m of params.measurements) {
    const list = byVessel.get(m.vesselNumber) || [];
    list.push(m);
    byVessel.set(m.vesselNumber, list);
  }

  const results: DissolutionCalculatedPoint[] = [];

  for (const [vesselNumber, rawList] of [...byVessel.entries()].sort((a, b) => a[0] - b[0])) {
    const sorted = [...rawList].sort((a, b) => a.timeMin - b.timeMin);
    let cumulativeWithdrawnMg = 0;
    let runningVolumeL = (sorted[0]?.mediumVolumeMl ?? 900) / 1000;
    let prevVolumeL = runningVolumeL;
    let prevSampleVolL = (sorted[0]?.sampleVolumeMl ?? 0) / 1000;

    for (let i = 0; i < sorted.length; i++) {
      const m = sorted[i];
      const warnings: string[] = [];

      if (m.isMissing || m.concentration === null || !Number.isFinite(m.concentration)) {
        results.push({
          vesselNumber,
          timeMin: m.timeMin,
          concentrationMgPerL: null,
          amountUncorrectedMg: null,
          cumulativeWithdrawnMg,
          cumulativeAmountMg: null,
          percentReleased: null,
          protocolApplied: params.protocol,
          warnings: ['Missing or invalid concentration — not imputed.'],
        });
        continue;
      }

      const df = Number.isFinite(m.dilutionFactor) && m.dilutionFactor > 0 ? m.dilutionFactor : 1;
      const cMgL = convertConcToMgPerL(m.concentration * df, m.concentrationUnit);
      const vsL = Math.max(0, m.sampleVolumeMl) / 1000;
      const vrL = Math.max(0, m.replacementVolumeMl) / 1000;

      if (params.protocol === 'constant-volume-full-replacement') {
        const vConstL = m.mediumVolumeMl / 1000;
        if (i > 0 && Math.abs(vConstL - prevVolumeL) > 1e-6) {
          warnings.push('Vessel volume changed between points; verify constant-volume assumption.');
        }
        if (i > 0 && Math.abs(vsL - prevSampleVolL) > 1e-6) {
          warnings.push('Sample volume varied across points; consider generalized mass-balance protocol.');
        }
        if (Math.abs(vrL - vsL) > 1e-6) {
          warnings.push('Replacement volume differs from sample volume; constant-volume formula assumes full replacement.');
        }
        const amountUncorrectedMg = cMgL * vConstL;
        const cumulativeAmountMg = amountUncorrectedMg + cumulativeWithdrawnMg;
        const percentReleased = (cumulativeAmountMg / params.labelClaimMg) * 100;

        results.push({
          vesselNumber,
          timeMin: m.timeMin,
          concentrationMgPerL: cMgL,
          amountUncorrectedMg,
          cumulativeWithdrawnMg,
          cumulativeAmountMg,
          percentReleased,
          protocolApplied: params.protocol,
          warnings,
        });

        cumulativeWithdrawnMg += cMgL * vsL;
        prevVolumeL = vConstL;
        prevSampleVolL = vsL;
      } else {
        // Generalized mass-balance for no-replacement, partial-replacement, or variable volume
        const vAtSampleL = i === 0 ? m.mediumVolumeMl / 1000 : runningVolumeL;
        const amountUncorrectedMg = cMgL * vAtSampleL;
        const cumulativeAmountMg = amountUncorrectedMg + cumulativeWithdrawnMg;
        const percentReleased = (cumulativeAmountMg / params.labelClaimMg) * 100;

        if (params.protocol === 'no-replacement' && vrL > 0) {
          warnings.push('Replacement volume > 0 entered under no-replacement protocol.');
        }

        results.push({
          vesselNumber,
          timeMin: m.timeMin,
          concentrationMgPerL: cMgL,
          amountUncorrectedMg,
          cumulativeWithdrawnMg,
          cumulativeAmountMg,
          percentReleased,
          protocolApplied: params.protocol,
          warnings,
        });

        cumulativeWithdrawnMg += cMgL * vsL;
        const effectiveReplaceL = params.protocol === 'no-replacement' ? 0 : vrL;
        runningVolumeL = Math.max(0.001, vAtSampleL - vsL + effectiveReplaceL);
      }
    }
  }

  return results;
}

// ---------------------------------------------------------------------------
// 4. Mean, Sample SD, Population SD, SE, Variance, %RSD & Dissolution Efficiency
// ---------------------------------------------------------------------------

export function computeGroupStats(values: number[]): {
  n: number;
  mean: number | null;
  sampleSd: number | null;
  popSd: number | null;
  se: number | null;
  variance: number | null;
  rsdPct: number | null;
  min: number | null;
  max: number | null;
} {
  const valid = values.filter((v) => Number.isFinite(v));
  const n = valid.length;
  if (n === 0) {
    return { n: 0, mean: null, sampleSd: null, popSd: null, se: null, variance: null, rsdPct: null, min: null, max: null };
  }
  const mean = valid.reduce((a, b) => a + b, 0) / n;
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const sqSum = valid.reduce((s, v) => s + Math.pow(v - mean, 2), 0);
  const popSd = Math.sqrt(sqSum / n);
  const variance = n >= 2 ? sqSum / (n - 1) : null;
  const sampleSd = variance !== null ? Math.sqrt(variance) : null;
  const se = sampleSd !== null ? sampleSd / Math.sqrt(n) : null;
  const rsdPct = sampleSd !== null && mean !== 0 ? (sampleSd / Math.abs(mean)) * 100 : null;
  return { n, mean, sampleSd, popSd, se, variance, rsdPct, min, max };
}

export function aggregateTimePointStats(calculated: DissolutionCalculatedPoint[]): DissolutionTimePointStats[] {
  const byTime = new Map<number, Array<number | null>>();
  for (const pt of calculated) {
    const arr = byTime.get(pt.timeMin) || [];
    arr.push(pt.percentReleased);
    byTime.set(pt.timeMin, arr);
  }
  return [...byTime.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([timeMin, arr]) => {
      const valid = arr.filter((v): v is number => v !== null && Number.isFinite(v));
      const missingCount = arr.length - valid.length;
      const st = computeGroupStats(valid);
      return {
        timeMin,
        n: st.n,
        meanPct: st.mean,
        sampleSdPct: st.sampleSd,
        popSdPct: st.popSd,
        sePct: st.se,
        variancePct: st.variance,
        rsdPct: st.rsdPct,
        minPct: st.min,
        maxPct: st.max,
        missingCount,
      };
    });
}

export function calculateDissolutionEfficiency(
  stats: DissolutionTimePointStats[],
  startMin = 0,
  endMin?: number
): {
  valuePercent: number | null;
  intervalStartMin: number | null;
  intervalEndMin: number | null;
  referenceMaxPercent: number;
  warning: string;
} {
  const valid = stats
    .filter((s) => s.meanPct !== null && s.timeMin >= startMin && (endMin === undefined || s.timeMin <= endMin))
    .sort((a, b) => a.timeMin - b.timeMin);
  if (valid.length < 2) {
    return {
      valuePercent: null,
      intervalStartMin: null,
      intervalEndMin: null,
      referenceMaxPercent: 100,
      warning: 'Need at least two valid time points to compute Dissolution Efficiency (DE).',
    };
  }
  // Prepend (0,0) if first time > 0 and startMin === 0
  const curve =
    startMin === 0 && valid[0].timeMin > 0
      ? [{ t: 0, y: 0 }, ...valid.map((v) => ({ t: v.timeMin, y: v.meanPct! }))]
      : valid.map((v) => ({ t: v.timeMin, y: v.meanPct! }));

  let auc = 0;
  for (let i = 1; i < curve.length; i++) {
    auc += ((curve[i].y + curve[i - 1].y) / 2) * (curve[i].t - curve[i - 1].t);
  }
  const tStart = curve[0].t;
  const tEnd = curve[curve.length - 1].t;
  const span = tEnd - tStart;
  if (span <= 0) {
    return { valuePercent: null, intervalStartMin: tStart, intervalEndMin: tEnd, referenceMaxPercent: 100, warning: 'Zero time interval.' };
  }
  const refArea = 100 * span;
  const de = (auc / refArea) * 100;
  return {
    valuePercent: de,
    intervalStartMin: tStart,
    intervalEndMin: tEnd,
    referenceMaxPercent: 100,
    warning: 'Compare DE values ONLY when calculated across the exact same time interval [t_start, t_end].',
  };
}

// ---------------------------------------------------------------------------
// 5. Sink Condition Calculator
// ---------------------------------------------------------------------------

export function calculateSinkCondition(input: SinkConditionInput): SinkConditionResult {
  const warnings: string[] = [];
  const steps: string[] = [];
  const doseMg = convertMassToMg(input.doseValue, input.doseUnit);
  const solMgL = convertConcToMgPerL(input.solubilityValue, input.solubilityUnit);
  const volL = convertVolumeToL(input.mediumVolumeValue, input.mediumVolumeUnit);

  if (!Number.isFinite(doseMg) || doseMg <= 0 || !Number.isFinite(solMgL) || solMgL <= 0 || !Number.isFinite(volL) || volL <= 0) {
    return {
      doseMg,
      solubilityMgPerL: solMgL,
      requiredVolumeL: null,
      actualVolumeL: volL,
      sinkRatio: null,
      status: 'INVALID DATA',
      interpretation: 'Dose, solubility, and medium volume must all be strictly positive finite numbers.',
      warnings: ['Invalid or missing numeric inputs.'],
      formulaSteps: [],
    };
  }

  if (input.temperatureC === null || input.mediumPH === null) {
    warnings.push('Temperature and/or pH not specified. Solubility is strongly pH- and temperature-dependent.');
  }
  if (!input.solubilitySource?.trim()) {
    warnings.push('Solubility source is unverified — document experimental/literature reference.');
  }

  const requiredVolumeL = doseMg / solMgL;
  const sinkRatio = volL / requiredVolumeL;

  steps.push(`Dose = ${input.doseValue} ${input.doseUnit} = ${formatFixed(doseMg, 4)} mg`);
  steps.push(`Solubility (Cs) = ${input.solubilityValue} ${input.solubilityUnit} = ${formatFixed(solMgL, 4)} mg/L`);
  steps.push(`Required saturation volume V_sat = Dose / Cs = ${formatFixed(doseMg, 4)} / ${formatFixed(solMgL, 4)} = ${formatFixed(requiredVolumeL, 4)} L`);
  steps.push(`Actual volume V = ${input.mediumVolumeValue} ${input.mediumVolumeUnit} = ${formatFixed(volL, 4)} L`);
  steps.push(`Sink Ratio = V / V_sat = ${formatFixed(volL, 4)} / ${formatFixed(requiredVolumeL, 4)} = ${formatFixed(sinkRatio, 3)}×`);

  let status: SinkConditionResult['status'];
  let interpretation: string;
  if (sinkRatio >= 3) {
    status = 'SINK MET (≥3×)';
    interpretation = `Medium volume is ${formatFixed(sinkRatio, 2)}× the minimum saturation volume (meets common ≥3× sink convention; verify method guidance for ≥3× vs ≥5–10×).`;
  } else if (sinkRatio >= 1) {
    status = 'BORDERLINE (1×–3×)';
    interpretation = `Entire dose can dissolve thermodynamically (${formatFixed(sinkRatio, 2)}×), but falls below the common ≥3× sink threshold; dissolution rate may slow near saturation.`;
  } else {
    status = 'NON-SINK (<1×)';
    interpretation = `Medium volume is insufficient to dissolve the full dose at saturation (${formatFixed(sinkRatio, 2)}×). Evaluate larger volume, justified surfactant, or pH-appropriate medium under formal method development.`;
  }

  return {
    doseMg,
    solubilityMgPerL: solMgL,
    requiredVolumeL,
    actualVolumeL: volL,
    sinkRatio,
    status,
    interpretation,
    warnings,
    formulaSteps: steps,
  };
}

// ---------------------------------------------------------------------------
// 6. Similarity Factor (f2) Calculator with Strict Applicability Checks
// ---------------------------------------------------------------------------

export const DEFAULT_F2_RULES: SimilarityF2RuleConfig = {
  guidanceLabel: 'Configurable General Guidance (verify FDA / EMA / ICH applicable version)',
  minCommonPoints: 3,
  maxPointsAbove85: 1,
  maxRsdFirstPointPct: 20,
  maxRsdOtherPointsPct: 10,
  minUnitsPerBatch: 12,
};

export interface F2ProfileInputPoint {
  timeMin: number;
  meanPct: number;
  rsdPct?: number | null;
}

export function calculateSimilarityF2(params: {
  reference: F2ProfileInputPoint[];
  test: F2ProfileInputPoint[];
  refUnits?: number;
  testUnits?: number;
  rules?: Partial<SimilarityF2RuleConfig>;
  conditionMismatches?: string[];
}): SimilarityF2Result {
  const rules: SimilarityF2RuleConfig = { ...DEFAULT_F2_RULES, ...(params.rules || {}) };
  const warnings: string[] = [];
  const rejections: string[] = [];
  const steps: string[] = [];
  const disclaimer =
    'Similarity factor (f2) alone NEVER establishes therapeutic equivalence, bioequivalence, or product interchangeability. Confirm applicability against current FDA/EMA/USP guidance.';

  if (params.conditionMismatches && params.conditionMismatches.length > 0) {
    rejections.push(`Incompatible test conditions: ${params.conditionMismatches.join(', ')}.`);
  }
  if (params.refUnits !== undefined && params.refUnits < rules.minUnitsPerBatch) {
    warnings.push(`Reference unit count (${params.refUnits}) is below configured minimum (${rules.minUnitsPerBatch}).`);
  }
  if (params.testUnits !== undefined && params.testUnits < rules.minUnitsPerBatch) {
    warnings.push(`Test unit count (${params.testUnits}) is below configured minimum (${rules.minUnitsPerBatch}).`);
  }

  const refMap = new Map<number, F2ProfileInputPoint>();
  params.reference.forEach((p) => {
    if (Number.isFinite(p.timeMin) && Number.isFinite(p.meanPct)) refMap.set(p.timeMin, p);
  });

  const matchedTimes = params.test
    .filter((p) => Number.isFinite(p.timeMin) && Number.isFinite(p.meanPct) && refMap.has(p.timeMin))
    .map((p) => p.timeMin)
    .sort((a, b) => a - b);

  // Deduplicate matchedTimes
  const uniqueTimes = [...new Set(matchedTimes)];

  let above85Count = 0;
  const commonPoints = uniqueTimes.map((t, idx) => {
    const r = refMap.get(t)!;
    const te = params.test.find((p) => p.timeMin === t)!;
    const bothOver85 = r.meanPct > 85 && te.meanPct > 85;
    let included = true;
    let note = '';
    if (bothOver85) {
      above85Count++;
      if (above85Count > rules.maxPointsAbove85) {
        included = false;
        note = 'Excluded: exceeds max allowed points >85% dissolved for both profiles.';
      }
    }
    const maxRsd = idx === 0 ? rules.maxRsdFirstPointPct : rules.maxRsdOtherPointsPct;
    if ((r.rsdPct !== null && r.rsdPct !== undefined && r.rsdPct > maxRsd) ||
        (te.rsdPct !== null && te.rsdPct !== undefined && te.rsdPct > maxRsd)) {
      warnings.push(`At t=${t} min, %RSD exceeds configured guideline (${maxRsd}%). Verify applicability or consider multivariate/bootstrap method.`);
    }
    const diff = r.meanPct - te.meanPct;
    return {
      timeMin: t,
      refMeanPct: r.meanPct,
      testMeanPct: te.meanPct,
      diff,
      sqDiff: diff * diff,
      included,
      note,
    };
  });

  const used = commonPoints.filter((c) => c.included);
  if (used.length < rules.minCommonPoints) {
    rejections.push(
      `Only ${used.length} eligible common time point(s) available; minimum required is ${rules.minCommonPoints}.`
    );
  }

  if (rejections.length > 0) {
    return {
      eligible: false,
      f2Value: null,
      commonPoints,
      sumSqDiff: null,
      meanSqDiff: null,
      statusMessage: 'f2 calculation not appropriate for the selected dataset.',
      warnings,
      rejectionReasons: rejections,
      calculationSteps: [],
      interpretation: rejections.join(' '),
      disclaimer,
    };
  }

  const sumSqDiff = used.reduce((s, p) => s + p.sqDiff, 0);
  const meanSqDiff = sumSqDiff / used.length;
  const f2Value = 50 * Math.log10(Math.pow(1 + meanSqDiff, -0.5) * 100);

  steps.push(`n = ${used.length} eligible common time points`);
  steps.push(`Σ(Rt − Tt)² = ${formatFixed(sumSqDiff, 4)}`);
  steps.push(`(1/n)Σ(Rt − Tt)² = ${formatFixed(meanSqDiff, 4)}`);
  steps.push(`f2 = 50 × log10( [1 + ${formatFixed(meanSqDiff, 4)}]^(-0.5) × 100 ) = ${formatFixed(f2Value, 2)}`);

  const interpretation =
    f2Value >= 50
      ? `f2 = ${formatFixed(f2Value, 2)} (≥ 50 commonly indicates dissolution profile similarity under matching test conditions; verify all regulatory criteria).`
      : `f2 = ${formatFixed(f2Value, 2)} (< 50 suggests dissolution profiles are NOT similar under the evaluated comparison rule).`;

  return {
    eligible: true,
    f2Value: Number(f2Value.toFixed(2)),
    commonPoints,
    sumSqDiff,
    meanSqDiff,
    statusMessage: `f2 calculated (${formatFixed(f2Value, 2)})`,
    warnings,
    rejectionReasons: [],
    calculationSteps: steps,
    interpretation,
    disclaimer,
  };
}

// ---------------------------------------------------------------------------
// 7. Staged Dissolution Acceptance Criteria Evaluation (S1 / S2 / S3)
// ---------------------------------------------------------------------------

export function evaluateDissolutionAcceptance(params: {
  experiment: DissolutionExperimentRecord;
  criterion: DissolutionAcceptanceCriterion;
  requireApproved?: boolean;
}): {
  stageEvaluated: 'S1' | 'S2' | 'S3' | 'None';
  unitValuesPct: number[];
  meanPct: number | null;
  overallStatus: DissolutionEvalStatus;
  findings: string[];
} {
  const { experiment, criterion } = params;
  const findings: string[] = [];

  if (params.requireApproved && criterion.approvalStatus !== 'Approved') {
    return {
      stageEvaluated: 'None',
      unitValuesPct: [],
      meanPct: null,
      overallStatus: 'PENDING APPROVAL',
      findings: ['Selected acceptance criterion has not been formally approved by an authorized reviewer.'],
    };
  }

  const atTime = experiment.calculatedPoints.filter(
    (p) => Math.abs(p.timeMin - criterion.samplingTimeMin) < 1e-6 && p.percentReleased !== null
  );
  const unitValues = atTime.map((p) => p.percentReleased!);

  if (unitValues.length === 0) {
    return {
      stageEvaluated: 'None',
      unitValuesPct: [],
      meanPct: null,
      overallStatus: 'INSUFFICIENT DATA',
      findings: [`No valid calculated % release data found at specified time point ${criterion.samplingTimeMin} min.`],
    };
  }

  const meanPct = unitValues.reduce((a, b) => a + b, 0) / unitValues.length;
  const q = criterion.qValuePercent;

  // Stage 1 check
  if (unitValues.length >= criterion.stage1Units && unitValues.length < criterion.stage2Units) {
    const s1Min = q + criterion.s1IndividualMinOffset;
    const below = unitValues.filter((v) => v < s1Min);
    if (below.length === 0) {
      findings.push(`Stage S1 (${unitValues.length} units): All units ≥ Q+${criterion.s1IndividualMinOffset}% (${s1Min}%).`);
      return { stageEvaluated: 'S1', unitValuesPct: unitValues, meanPct, overallStatus: 'PASS', findings };
    }
    findings.push(`Stage S1: ${below.length} unit(s) below ${s1Min}% — proceed to S2 (${criterion.stage2Units} cumulative units) if method permits.`);
    return {
      stageEvaluated: 'S1',
      unitValuesPct: unitValues,
      meanPct,
      overallStatus: criterion.enableStagedEvaluation ? 'MANUAL REVIEW' : 'FAIL',
      findings,
    };
  }

  // Stage 2 check
  if (unitValues.length >= criterion.stage2Units && unitValues.length < criterion.stage3Units) {
    const avgOk = meanPct >= q + criterion.s2AvgMinOffset;
    const floor = q + criterion.s2IndividualFloorOffset;
    const belowFloor = unitValues.filter((v) => v < floor);
    if (avgOk && belowFloor.length === 0) {
      findings.push(`Stage S2 (${unitValues.length} units): Mean ${formatFixed(meanPct, 2)}% ≥ ${q + criterion.s2AvgMinOffset}%, no unit < ${floor}%.`);
      return { stageEvaluated: 'S2', unitValuesPct: unitValues, meanPct, overallStatus: 'PASS', findings };
    }
    if (!avgOk) findings.push(`Stage S2: Mean ${formatFixed(meanPct, 2)}% is below ${q + criterion.s2AvgMinOffset}%.`);
    if (belowFloor.length > 0) findings.push(`Stage S2: ${belowFloor.length} unit(s) below ${floor}%.`);
    return {
      stageEvaluated: 'S2',
      unitValuesPct: unitValues,
      meanPct,
      overallStatus: criterion.enableStagedEvaluation ? 'MANUAL REVIEW' : 'FAIL',
      findings,
    };
  }

  // Stage 3 check
  if (unitValues.length >= criterion.stage3Units) {
    const avgOk = meanPct >= q + criterion.s3AvgMinOffset;
    const below15 = unitValues.filter((v) => v < q - 15).length;
    const floor = q + criterion.s3IndividualFloorOffset;
    const belowFloor = unitValues.filter((v) => v < floor).length;
    const passed = avgOk && below15 <= criterion.s3MaxBelow15Count && belowFloor === 0;
    findings.push(
      `Stage S3 (${unitValues.length} units): Mean=${formatFixed(meanPct, 2)}% (limit ≥${q + criterion.s3AvgMinOffset}%), below Q−15% count=${below15} (max ${criterion.s3MaxBelow15Count}), below ${floor}% count=${belowFloor}.`
    );
    return { stageEvaluated: 'S3', unitValuesPct: unitValues, meanPct, overallStatus: passed ? 'PASS' : 'FAIL', findings };
  }

  return {
    stageEvaluated: 'None',
    unitValuesPct: unitValues,
    meanPct,
    overallStatus: 'INSUFFICIENT DATA',
    findings: [`Only ${unitValues.length} unit(s) available; Stage S1 requires at least ${criterion.stage1Units}.`],
  };
}

// ---------------------------------------------------------------------------
// 8. Drug Release Kinetics Analyzer (5 Models)
// ---------------------------------------------------------------------------

function simpleLinearReg(xs: number[], ys: number[]): {
  slope: number;
  intercept: number;
  r: number | null;
  r2: number | null;
} | null {
  const n = xs.length;
  if (n < 2) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxx = 0, syy = 0, sxy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  if (sxx === 0) return null;
  const slope = sxy / sxx;
  const intercept = my - slope * mx;
  const r = syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
  return { slope, intercept, r, r2: r !== null ? r * r : null };
}

export function analyzeReleaseKinetics(params: {
  timePoints: Array<{ timeMin: number; percentReleased: number }>;
  geometry?: 'slab-thin-film' | 'cylinder' | 'sphere' | 'matrix-unspecified';
  kpMaxFraction?: number;
}): KineticModelResult[] {
  const geometry = params.geometry || 'slab-thin-film';
  const kpMaxFrac = params.kpMaxFraction ?? 0.6;
  const sorted = [...params.timePoints]
    .filter((p) => Number.isFinite(p.timeMin) && Number.isFinite(p.percentReleased))
    .sort((a, b) => a.timeMin - b.timeMin);

  const buildModel = (
    model: KineticModelResult['model'],
    label: string,
    rateConstantLabel: string,
    ptsRaw: Array<{ timeMin: number; x: number; y: number }>,
    extraWarn: string[],
    transformResult: (reg: { slope: number; intercept: number; r: number | null; r2: number | null }) => {
      equation: string;
      rateConstant: number;
      exponentN?: number | null;
      interpretation: string;
    }
  ): KineticModelResult => {
    const warnings = [...extraWarn];
    if (ptsRaw.length < 3) {
      return {
        model,
        label,
        equation: '—',
        rateConstantLabel,
        rateConstant: null,
        intercept: null,
        rSquared: null,
        correlationR: null,
        pointCount: ptsRaw.length,
        suitable: false,
        warnings: [...warnings, 'At least 3 valid transformed points are required for kinetic regression.'],
        interpretation: 'Insufficient valid data points for this kinetic model.',
        points: [],
      };
    }
    const reg = simpleLinearReg(ptsRaw.map((p) => p.x), ptsRaw.map((p) => p.y));
    if (!reg) {
      return {
        model,
        label,
        equation: '—',
        rateConstantLabel,
        rateConstant: null,
        intercept: null,
        rSquared: null,
        correlationR: null,
        pointCount: ptsRaw.length,
        suitable: false,
        warnings: [...warnings, 'Regression undefined (zero variance in x).'],
        interpretation: 'Model unsuitable for supplied dataset.',
        points: [],
      };
    }
    const tr = transformResult(reg);
    warnings.push('High R² does NOT prove the physical release mechanism — always evaluate formulation design and residuals.');
    return {
      model,
      label,
      equation: tr.equation,
      rateConstantLabel,
      rateConstant: tr.rateConstant,
      intercept: reg.intercept,
      exponentN: tr.exponentN,
      rSquared: reg.r2,
      correlationR: reg.r,
      pointCount: ptsRaw.length,
      suitable: true,
      warnings,
      interpretation: tr.interpretation,
      points: ptsRaw.map((p) => {
        const pred = reg.slope * p.x + reg.intercept;
        return { timeMin: p.timeMin, x: p.x, observedY: p.y, predictedY: pred, residual: p.y - pred };
      }),
    };
  };

  // 1. Zero-Order: Q_t vs t
  const zeroOrder = buildModel(
    'zero-order',
    'Zero-Order Model',
    'k0 (% / min)',
    sorted.map((p) => ({ timeMin: p.timeMin, x: p.timeMin, y: p.percentReleased })),
    [],
    (r) => ({
      equation: `Qt = ${formatFixed(r.intercept, 3)} + ${formatFixed(r.slope, 4)}·t`,
      rateConstant: r.slope,
      interpretation: 'Constant release rate independent of remaining drug concentration (idealized ER behavior).',
    })
  );

  // 2. First-Order: log10(100 - Q_t) vs t (strictly Q_t < 100)
  const firstPts = sorted
    .filter((p) => p.percentReleased < 100)
    .map((p) => ({ timeMin: p.timeMin, x: p.timeMin, y: Math.log10(100 - p.percentReleased) }));
  const firstOrder = buildModel(
    'first-order',
    'First-Order Model',
    'k1 (min⁻¹)',
    firstPts,
    firstPts.length < sorted.length ? ['Excluded points where % released ≥ 100% (log10(100 − Qt) undefined).'] : [],
    (r) => ({
      equation: `log10(100 − Qt) = ${formatFixed(r.intercept, 4)} ${r.slope >= 0 ? '+' : '−'} ${formatFixed(Math.abs(r.slope), 5)}·t`,
      rateConstant: -r.slope * 2.303,
      interpretation: 'Release rate proportional to remaining undissolved drug concentration.',
    })
  );

  // 3. Higuchi: Q_t vs sqrt(t) (t >= 0)
  const higuchiPts = sorted
    .filter((p) => p.timeMin >= 0)
    .map((p) => ({ timeMin: p.timeMin, x: Math.sqrt(p.timeMin), y: p.percentReleased }));
  const higuchi = buildModel(
    'higuchi',
    'Higuchi Model',
    'kH (% / min^0.5)',
    higuchiPts,
    ['Assumes diffusion-controlled release from non-swelling planar matrix under sink conditions.'],
    (r) => ({
      equation: `Qt = ${formatFixed(r.intercept, 3)} + ${formatFixed(r.slope, 4)}·√t`,
      rateConstant: r.slope,
      interpretation: 'Linearity vs √t is consistent with Fickian matrix diffusion (contextualize with matrix swelling/erosion).',
    })
  );

  // 4. Korsmeyer-Peppas: log10(Mt/M∞) vs log10(t) for 0 < Mt/M∞ <= kpMaxFrac and t > 0
  const kpPts = sorted
    .filter((p) => p.timeMin > 0 && p.percentReleased > 0 && p.percentReleased / 100 <= kpMaxFrac)
    .map((p) => ({
      timeMin: p.timeMin,
      x: Math.log10(p.timeMin),
      y: Math.log10(p.percentReleased / 100),
    }));
  const kp = buildModel(
    'korsmeyer-peppas',
    'Korsmeyer–Peppas Model',
    'k (min^-n)',
    kpPts,
    [`Fitted only on t > 0 and 0 < Mt/M∞ ≤ ${kpMaxFrac.toFixed(2)} (geometry: ${geometry}).`],
    (r) => {
      const n = r.slope;
      let mech = 'Geometry-dependent interpretation required.';
      if (geometry === 'slab-thin-film') {
        mech = n <= 0.5 ? 'Fickian diffusion range (slab ≤ 0.5)' : n < 1.0 ? 'Anomalous / non-Fickian (0.5 < n < 1.0)' : 'Case-II transport (n ≥ 1.0)';
      } else if (geometry === 'cylinder') {
        mech = n <= 0.45 ? 'Fickian diffusion range (cylinder ≤ 0.45)' : n < 0.89 ? 'Anomalous transport (0.45 < n < 0.89)' : 'Case-II / Super Case-II (n ≥ 0.89)';
      } else if (geometry === 'sphere') {
        mech = n <= 0.43 ? 'Fickian diffusion range (sphere ≤ 0.43)' : n < 0.85 ? 'Anomalous transport (0.43 < n < 0.85)' : 'Case-II / Super Case-II (n ≥ 0.85)';
      }
      return {
        equation: `log10(Mt/M∞) = ${formatFixed(r.intercept, 4)} + ${formatFixed(n, 4)}·log10(t)`,
        rateConstant: Math.pow(10, r.intercept),
        exponentN: n,
        interpretation: `Release exponent n = ${formatFixed(n, 3)} → ${mech}.`,
      };
    }
  );

  // 5. Hixson-Crowell: W0^(1/3) - Wt^(1/3) vs t (using normalized W0 = 100)
  const hcPts = sorted
    .filter((p) => p.percentReleased <= 100)
    .map((p) => ({
      timeMin: p.timeMin,
      x: p.timeMin,
      y: Math.cbrt(100) - Math.cbrt(Math.max(0, 100 - p.percentReleased)),
    }));
  const hixson = buildModel(
    'hixson-crowell',
    'Hixson–Crowell Cube-Root Model',
    'kHC (min⁻¹)',
    hcPts,
    ['Assumes constant particle geometry and surface-area change proportional to cube root of volume.'],
    (r) => ({
      equation: `W0^(1/3) − Wt^(1/3) = ${formatFixed(r.intercept, 4)} + ${formatFixed(r.slope, 5)}·t`,
      rateConstant: r.slope,
      interpretation: 'Applies conceptually to eroding/dissolving dosage forms with changing surface area.',
    })
  );

  return [zeroOrder, firstOrder, higuchi, kp, hixson];
}

// ---------------------------------------------------------------------------
// 9. IVRT / IVPT Diffusion Flux & Lag Time Calculator
// ---------------------------------------------------------------------------

export function calculateIvrtIvptFlux(params: {
  points: Array<{ timeHr: number; cumulativeAmountMcg: number }>;
  diffusionAreaCm2: number;
}): {
  normalizedPoints: Array<{ timeHr: number; cumulativeAmountMcg: number; cumulativePerAreaMcgCm2: number }>;
  fluxMcgCm2Hr: number | null;
  lagTimeHr: number | null;
  rSquared: number | null;
} {
  const area = params.diffusionAreaCm2 > 0 ? params.diffusionAreaCm2 : 1;
  const normalizedPoints = [...params.points]
    .filter((p) => Number.isFinite(p.timeHr) && Number.isFinite(p.cumulativeAmountMcg))
    .sort((a, b) => a.timeHr - b.timeHr)
    .map((p) => ({
      timeHr: p.timeHr,
      cumulativeAmountMcg: p.cumulativeAmountMcg,
      cumulativePerAreaMcgCm2: p.cumulativeAmountMcg / area,
    }));

  if (normalizedPoints.length < 2) {
    return { normalizedPoints, fluxMcgCm2Hr: null, lagTimeHr: null, rSquared: null };
  }
  const reg = simpleLinearReg(
    normalizedPoints.map((p) => p.timeHr),
    normalizedPoints.map((p) => p.cumulativePerAreaMcgCm2)
  );
  if (!reg) return { normalizedPoints, fluxMcgCm2Hr: null, lagTimeHr: null, rSquared: null };
  const lagTimeHr = reg.slope > 0 ? -reg.intercept / reg.slope : null;
  return {
    normalizedPoints,
    fluxMcgCm2Hr: reg.slope,
    lagTimeHr: lagTimeHr !== null && lagTimeHr >= 0 ? lagTimeHr : 0,
    rSquared: reg.r2,
  };
}
