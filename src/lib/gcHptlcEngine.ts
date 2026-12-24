/**
 * RXScholar – Phase 4 Deterministic Analytical Engines
 * - External & Internal Standard Calibration (linear, weighted 1/x, 1/x², single-point)
 * - Sample Quantitation, Dilution Correction, Response Factor & Recovery
 * - HPTLC Rf Calculation & Image Coordinate Conversion with Strict Validation
 * - GC SST Evaluation Engine (reusing Phase 2 status conventions)
 * - HPTLC Method-Specific Suitability Engine (4 distinct suitability categories)
 * - Deterministic Educational GC & HPTLC Densitogram Simulators
 */

import { formatFixed } from './pharmaCalcEngine';
import type {
  CalibrationPoint,
  CalibrationResult,
  CriterionOperator,
  GCChromatogramRecord,
  GCSSTCriterion,
  GCSSTResultItem,
  HPTLCDensitogramRecord,
  HPTLCPlateRecord,
  HPTLCSSTCriterion,
  HPTLCSuitabilityCategory,
  QuantitativeSampleResult,
  SuiteEvalStatus,
} from '../types/gcHptlc';
import type { DetectedPeak, SignalPoint } from '../types/chromatogram';

// ---------------------------------------------------------------------------
// 1. Statistical Helpers (Sample SD ddof = 1)
// ---------------------------------------------------------------------------

export function computeMean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function computeSampleSD(values: number[]): number | null {
  if (values.length < 2) return null;
  const mean = computeMean(values)!;
  const variance =
    values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / (values.length - 1);
  return Math.sqrt(variance);
}

export function computePercentRSD(values: number[]): number | null {
  const mean = computeMean(values);
  const sd = computeSampleSD(values);
  if (mean === null || sd === null || mean === 0) return null;
  return (sd / Math.abs(mean)) * 100;
}

// ---------------------------------------------------------------------------
// 2. Calibration Curve Engine (External & Internal Standard)
// ---------------------------------------------------------------------------

export function calculateCalibrationCurve(params: {
  mode: 'external' | 'internal';
  regressionType: CalibrationResult['regressionType'];
  points: CalibrationPoint[];
}): CalibrationResult {
  const warnings: string[] = [];
  const steps: string[] = [];
  const included = params.points.filter((p) => p.included && Number.isFinite(p.concentration) && Number.isFinite(p.response));

  if (included.length === 0) {
    return {
      mode: params.mode,
      regressionType: params.regressionType,
      equation: '—',
      slope: null,
      intercept: null,
      correlationR: null,
      rSquared: null,
      minConc: null,
      maxConc: null,
      pointCount: 0,
      residuals: [],
      warnings: ['No valid included calibration points supplied.'],
      calculationSteps: [],
    };
  }

  // Build effective (x, y) pairs
  const pairs: Array<{ pt: CalibrationPoint; x: number; y: number }> = [];
  for (const pt of included) {
    if (params.mode === 'internal') {
      if (!pt.internalStdResponse || !Number.isFinite(pt.internalStdResponse) || pt.internalStdResponse <= 0) {
        warnings.push(`Point "${pt.levelLabel}" excluded: internal standard response missing or zero.`);
        continue;
      }
      const isConc = pt.internalStdConc && pt.internalStdConc > 0 ? pt.internalStdConc : 1;
      const x = pt.concentration / isConc;
      const y = pt.response / pt.internalStdResponse;
      pairs.push({ pt, x, y });
    } else {
      pairs.push({ pt, x: pt.concentration, y: pt.response });
    }
  }

  if (pairs.length === 0) {
    return {
      mode: params.mode,
      regressionType: params.regressionType,
      equation: '—',
      slope: null,
      intercept: null,
      correlationR: null,
      rSquared: null,
      minConc: null,
      maxConc: null,
      pointCount: 0,
      residuals: [],
      warnings: [...warnings, 'No usable calibration pairs after internal-standard validation.'],
      calculationSteps: [],
    };
  }

  const xs = pairs.map((p) => p.x);
  const ys = pairs.map((p) => p.y);
  const minConc = Math.min(...pairs.map((p) => p.pt.concentration));
  const maxConc = Math.max(...pairs.map((p) => p.pt.concentration));

  // Single-point calibration (passes through origin)
  if (params.regressionType === 'single-point') {
    const ref = pairs[0];
    if (ref.x === 0) {
      return {
        mode: params.mode,
        regressionType: 'single-point',
        equation: '—',
        slope: null,
        intercept: null,
        correlationR: null,
        rSquared: null,
        minConc,
        maxConc,
        pointCount: pairs.length,
        residuals: [],
        warnings: [...warnings, 'Single-point calibration concentration cannot be zero.'],
        calculationSteps: [],
      };
    }
    const slope = ref.y / ref.x;
    steps.push(`Single-point RF = y / x = ${ref.y} / ${ref.x} = ${formatFixed(slope, 6)}`);
    warnings.push('Single-point calibration assumes zero intercept and validated linearity across the operating range.');
    const residuals = pairs.map(({ pt, x, y }) => {
      const pred = slope * x;
      const backX = slope !== 0 ? y / slope : null;
      return {
        pointId: pt.id,
        levelLabel: pt.levelLabel,
        x,
        observedY: y,
        predictedY: pred,
        residual: y - pred,
        percentError: x !== 0 && backX !== null ? ((backX - x) / x) * 100 : null,
        backCalcConc: params.mode === 'internal' && pt.internalStdConc && backX !== null ? backX * pt.internalStdConc : backX,
      };
    });
    return {
      mode: params.mode,
      regressionType: 'single-point',
      equation: `y = ${formatFixed(slope, 6)}x`,
      slope,
      intercept: 0,
      correlationR: null,
      rSquared: null,
      minConc,
      maxConc,
      pointCount: pairs.length,
      residuals,
      warnings,
      calculationSteps: steps,
    };
  }

  if (pairs.length < 2) {
    return {
      mode: params.mode,
      regressionType: params.regressionType,
      equation: '—',
      slope: null,
      intercept: null,
      correlationR: null,
      rSquared: null,
      minConc,
      maxConc,
      pointCount: pairs.length,
      residuals: [],
      warnings: [...warnings, 'At least 2 calibration points are required for linear regression (recommended ≥ 5 per ICH Q2(R2)).'],
      calculationSteps: [],
    };
  }

  if (pairs.length < 5) {
    warnings.push(`Only ${pairs.length} calibration point(s) provided. Typical linearity validation uses ≥ 5 concentration levels (check method SOP / ICH Q2(R2)).`);
  }

  // Weights
  const weights = pairs.map(({ x }) => {
    if (params.regressionType === 'weighted-1x') {
      if (x <= 0) {
        warnings.push('Zero/negative concentration encountered for 1/x weighting; fell back to weight = 1 for that point.');
        return 1;
      }
      return 1 / x;
    }
    if (params.regressionType === 'weighted-1x2') {
      if (x <= 0) {
        warnings.push('Zero/negative concentration encountered for 1/x² weighting; fell back to weight = 1 for that point.');
        return 1;
      }
      return 1 / (x * x);
    }
    return 1;
  });

  const sumW = weights.reduce((a, b) => a + b, 0);
  const sumWX = pairs.reduce((s, p, i) => s + weights[i] * p.x, 0);
  const sumWY = pairs.reduce((s, p, i) => s + weights[i] * p.y, 0);
  const meanX = sumWX / sumW;
  const meanY = sumWY / sumW;

  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  pairs.forEach((p, i) => {
    const dx = p.x - meanX;
    const dy = p.y - meanY;
    sxx += weights[i] * dx * dx;
    syy += weights[i] * dy * dy;
    sxy += weights[i] * dx * dy;
  });

  if (sxx === 0) {
    return {
      mode: params.mode,
      regressionType: params.regressionType,
      equation: '—',
      slope: null,
      intercept: null,
      correlationR: null,
      rSquared: null,
      minConc,
      maxConc,
      pointCount: pairs.length,
      residuals: [],
      warnings: [...warnings, 'All calibration concentrations are identical; slope is undefined.'],
      calculationSteps: [],
    };
  }

  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  const correlationR = syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
  const rSquared = correlationR !== null ? correlationR * correlationR : null;

  const residuals = pairs.map(({ pt, x, y }) => {
    const predictedY = slope * x + intercept;
    const residual = y - predictedY;
    const backX = slope !== 0 ? (y - intercept) / slope : null;
    const isFactor = params.mode === 'internal' && pt.internalStdConc && pt.internalStdConc > 0 ? pt.internalStdConc : 1;
    const backCalcConc = backX !== null ? backX * isFactor : null;
    const percentError = pt.concentration !== 0 && backCalcConc !== null ? ((backCalcConc - pt.concentration) / pt.concentration) * 100 : null;
    return {
      pointId: pt.id,
      levelLabel: pt.levelLabel,
      x,
      observedY: y,
      predictedY,
      residual,
      percentError,
      backCalcConc,
    };
  });

  steps.push(`Weighted means (${params.regressionType}): x̄ = ${formatFixed(meanX, 5)}, ȳ = ${formatFixed(meanY, 5)}`);
  steps.push(`Slope m = Sxy / Sxx = ${formatFixed(sxy, 5)} / ${formatFixed(sxx, 5)} = ${formatFixed(slope, 6)}`);
  steps.push(`Intercept b = ȳ − m·x̄ = ${formatFixed(intercept, 6)}`);
  if (rSquared !== null) {
    steps.push(`R² = ${formatFixed(rSquared, 6)} (r = ${formatFixed(correlationR!, 6)})`);
  }
  warnings.push('A high R² alone does NOT prove analytical method linearity or validity — inspect residuals, bias, and intercept relative to response.');

  const eqSign = intercept >= 0 ? '+' : '−';
  const equation = `y = ${formatFixed(slope, 6)}x ${eqSign} ${formatFixed(Math.abs(intercept), 6)}`;

  return {
    mode: params.mode,
    regressionType: params.regressionType,
    equation,
    slope,
    intercept,
    correlationR,
    rSquared,
    minConc,
    maxConc,
    pointCount: pairs.length,
    residuals,
    warnings,
    calculationSteps: steps,
  };
}

export function quantifyUnknownSample(params: {
  calibration: CalibrationResult;
  sampleLabel: string;
  sampleResponse: number;
  internalStdResponse?: number | null;
  internalStdConc?: number | null;
  dilutionFactor: number;
  unit: string;
  expectedSpikedConc?: number | null;
}): QuantitativeSampleResult {
  const warnings: string[] = [];
  const steps: string[] = [];
  const df = Number.isFinite(params.dilutionFactor) && params.dilutionFactor > 0 ? params.dilutionFactor : 1;

  if (params.calibration.slope === null || params.calibration.slope === 0 || params.calibration.intercept === null) {
    return {
      sampleLabel: params.sampleLabel,
      sampleResponse: params.sampleResponse,
      internalStdResponse: params.internalStdResponse,
      internalStdConc: params.internalStdConc,
      dilutionFactor: df,
      rawCalculatedConc: null,
      dilutionCorrectedConc: null,
      unit: params.unit,
      responseFactor: null,
      withinCalibrationRange: false,
      recoveryPercent: null,
      warnings: ['Calibration curve slope/intercept unavailable — cannot calculate sample concentration.'],
      calculationSteps: [],
    };
  }

  let effectiveY = params.sampleResponse;
  let isFactor = 1;
  if (params.calibration.mode === 'internal') {
    if (!params.internalStdResponse || params.internalStdResponse <= 0) {
      return {
        sampleLabel: params.sampleLabel,
        sampleResponse: params.sampleResponse,
        internalStdResponse: params.internalStdResponse,
        internalStdConc: params.internalStdConc,
        dilutionFactor: df,
        rawCalculatedConc: null,
        dilutionCorrectedConc: null,
        unit: params.unit,
        responseFactor: null,
        withinCalibrationRange: false,
        recoveryPercent: null,
        warnings: ['Internal standard response is required for internal-standard quantitation.'],
        calculationSteps: [],
      };
    }
    effectiveY = params.sampleResponse / params.internalStdResponse;
    isFactor = params.internalStdConc && params.internalStdConc > 0 ? params.internalStdConc : 1;
    steps.push(`Response ratio = A_sample / A_IS = ${params.sampleResponse} / ${params.internalStdResponse} = ${formatFixed(effectiveY, 6)}`);
  }

  const xRaw = (effectiveY - params.calibration.intercept) / params.calibration.slope;
  const rawCalculatedConc = xRaw * isFactor;
  const dilutionCorrectedConc = rawCalculatedConc * df;
  const responseFactor = rawCalculatedConc > 0 ? effectiveY / rawCalculatedConc : null;

  steps.push(
    `C_raw = (y − b) / m${params.calibration.mode === 'internal' ? ' × C_IS' : ''} = (${formatFixed(effectiveY, 5)} − ${formatFixed(params.calibration.intercept, 5)}) / ${formatFixed(params.calibration.slope, 6)}${params.calibration.mode === 'internal' ? ` × ${isFactor}` : ''} = ${formatFixed(rawCalculatedConc, 5)} ${params.unit}`
  );
  steps.push(`C_final = C_raw × DF = ${formatFixed(rawCalculatedConc, 5)} × ${df} = ${formatFixed(dilutionCorrectedConc, 5)} ${params.unit}`);

  const withinCalibrationRange =
    params.calibration.minConc !== null &&
    params.calibration.maxConc !== null &&
    rawCalculatedConc >= params.calibration.minConc &&
    rawCalculatedConc <= params.calibration.maxConc;

  if (!withinCalibrationRange) {
    warnings.push(
      `OUT OF CALIBRATION RANGE: Raw concentration (${formatFixed(rawCalculatedConc, 4)} ${params.unit}) is outside validated range [${params.calibration.minConc}–${params.calibration.maxConc} ${params.unit}]. Dilute/re-analyze.`
    );
  }

  let recoveryPercent: number | null = null;
  if (params.expectedSpikedConc && params.expectedSpikedConc > 0) {
    recoveryPercent = (dilutionCorrectedConc / params.expectedSpikedConc) * 100;
    steps.push(`%Recovery = (C_found / C_expected) × 100 = (${formatFixed(dilutionCorrectedConc, 5)} / ${params.expectedSpikedConc}) × 100 = ${formatFixed(recoveryPercent, 2)}%`);
  }

  return {
    sampleLabel: params.sampleLabel,
    sampleResponse: params.sampleResponse,
    internalStdResponse: params.internalStdResponse,
    internalStdConc: params.internalStdConc,
    dilutionFactor: df,
    rawCalculatedConc,
    dilutionCorrectedConc,
    unit: params.unit,
    responseFactor,
    withinCalibrationRange,
    recoveryPercent,
    warnings,
    calculationSteps: steps,
  };
}

// ---------------------------------------------------------------------------
// 3. HPTLC Rf Calculation & Image Coordinate Mapping
// ---------------------------------------------------------------------------

export function calculateRfFromDistances(params: {
  spotDistanceCm: number | null | undefined;
  solventFrontDistanceCm: number | null | undefined;
}): {
  rfValue: number | null;
  status: 'CALCULATED' | 'INVALID' | 'MISSING DATA';
  warning: string;
} {
  const ds = params.spotDistanceCm;
  const df = params.solventFrontDistanceCm;

  if (ds === null || ds === undefined || !Number.isFinite(ds)) {
    return { rfValue: null, status: 'MISSING DATA', warning: 'Spot migration distance is missing.' };
  }
  if (df === null || df === undefined || !Number.isFinite(df)) {
    return { rfValue: null, status: 'MISSING DATA', warning: 'Solvent-front migration distance is missing.' };
  }
  if (df <= 0) {
    return { rfValue: null, status: 'INVALID', warning: 'Solvent-front distance must be strictly greater than zero.' };
  }
  if (ds < 0) {
    return { rfValue: null, status: 'INVALID', warning: 'Spot distance cannot be negative (below origin line).' };
  }
  if (ds > df) {
    return { rfValue: null, status: 'INVALID', warning: `Spot distance (${ds} cm) exceeds solvent front (${df} cm).` };
  }
  const rf = ds / df;
  return {
    rfValue: Number(rf.toFixed(4)),
    status: 'CALCULATED',
    warning: '',
  };
}

export function calculateRfFromPlateCoords(params: {
  spotYPercent: number;
  originLineYPercent: number | null;
  solventFrontYPercent: number | null;
  physicalDevelopmentDistanceCm: number | null;
}): {
  distanceFromOriginCm: number | null;
  solventFrontDistanceCm: number | null;
  rfValue: number | null;
  status: 'CALCULATED' | 'INVALID' | 'MISSING DATA';
  warning: string;
} {
  if (params.originLineYPercent === null || params.solventFrontYPercent === null) {
    return {
      distanceFromOriginCm: null,
      solventFrontDistanceCm: null,
      rfValue: null,
      status: 'MISSING DATA',
      warning: 'Mark both the Origin line and Solvent Front line before calculating Rf.',
    };
  }
  // Standard plate orientation: origin near bottom (larger Y%), solvent front near top (smaller Y%)
  const frontSpanPct = params.originLineYPercent - params.solventFrontYPercent;
  if (frontSpanPct <= 0) {
    return {
      distanceFromOriginCm: null,
      solventFrontDistanceCm: null,
      rfValue: null,
      status: 'INVALID',
      warning: 'Solvent front line must be positioned above the origin line.',
    };
  }
  const spotSpanPct = params.originLineYPercent - params.spotYPercent;
  if (spotSpanPct < -0.25 || spotSpanPct > frontSpanPct + 0.25) {
    return {
      distanceFromOriginCm: null,
      solventFrontDistanceCm: null,
      rfValue: null,
      status: 'INVALID',
      warning: 'Spot lies outside the development region between origin and solvent front.',
    };
  }
  const clampedSpotPct = Math.max(0, Math.min(frontSpanPct, spotSpanPct));
  const rf = clampedSpotPct / frontSpanPct;
  const frontCm =
    params.physicalDevelopmentDistanceCm && params.physicalDevelopmentDistanceCm > 0
      ? params.physicalDevelopmentDistanceCm
      : null;
  const distCm = frontCm !== null ? Number((rf * frontCm).toFixed(3)) : null;

  return {
    distanceFromOriginCm: distCm,
    solventFrontDistanceCm: frontCm,
    rfValue: Number(rf.toFixed(4)),
    status: 'CALCULATED',
    warning: frontCm === null ? 'Relative Rf calculated from pixel coordinates; enter physical development distance (cm) to report cm values.' : '',
  };
}

// ---------------------------------------------------------------------------
// 4. Shared Criterion Operator Evaluator
// ---------------------------------------------------------------------------

function checkOperator(
  value: number,
  operator: CriterionOperator,
  min: number | null,
  max: number | null
): boolean | null {
  switch (operator) {
    case 'gte':
      return min !== null ? value >= min : null;
    case 'gt':
      return min !== null ? value > min : null;
    case 'lte':
      return max !== null ? value <= max : min !== null ? value <= min : null;
    case 'lt':
      return max !== null ? value < max : min !== null ? value < min : null;
    case 'between':
      return min !== null && max !== null ? value >= min && value <= max : null;
    case 'eq':
      return min !== null ? Math.abs(value - min) <= 1e-6 : null;
    default:
      return null;
  }
}

function formatLimitText(c: { operator: CriterionOperator; limitMin: number | null; limitMax: number | null; unit: string }): string {
  const u = c.unit ? ` ${c.unit}` : '';
  if (c.operator === 'gte') return `≥ ${c.limitMin ?? '?'}${u}`;
  if (c.operator === 'gt') return `> ${c.limitMin ?? '?'}${u}`;
  if (c.operator === 'lte') return `≤ ${c.limitMax ?? c.limitMin ?? '?'}${u}`;
  if (c.operator === 'lt') return `< ${c.limitMax ?? c.limitMin ?? '?'}${u}`;
  if (c.operator === 'between') return `${c.limitMin ?? '?'} – ${c.limitMax ?? '?'}${u}`;
  return `= ${c.limitMin ?? '?'}${u}`;
}

// ---------------------------------------------------------------------------
// 5. GC System Suitability Testing (SST) Evaluation Engine
// ---------------------------------------------------------------------------

export function evaluateGCSST(params: {
  chromatograms: GCChromatogramRecord[];
  criteria: GCSSTCriterion[];
  analytePeakLabel?: string;
  requireApprovedCriteria?: boolean;
}): {
  computedMetrics: Record<string, number | null>;
  results: GCSSTResultItem[];
  overallStatus: SuiteEvalStatus;
} {
  const matchedPeaks: Array<{ chrom: GCChromatogramRecord; peak: DetectedPeak }> = [];
  const target = params.analytePeakLabel?.trim().toLowerCase() || '';

  for (const chrom of params.chromatograms) {
    if (!chrom.peaks || chrom.peaks.length === 0) continue;
    let chosen: DetectedPeak | undefined;
    if (target) {
      chosen = chrom.peaks.find(
        (p) =>
          p.label.toLowerCase() === target ||
          p.compoundName.toLowerCase() === target
      );
    }
    if (!chosen) {
      // Main analyte = largest peak area
      chosen = [...chrom.peaks].sort((a, b) => b.peakArea - a.peakArea)[0];
    }
    if (chosen) matchedPeaks.push({ chrom, peak: chosen });
  }

  const rts = matchedPeaks.map((m) => m.peak.retentionTimeMin);
  const areas = matchedPeaks.map((m) => m.peak.peakArea);
  const heights = matchedPeaks.map((m) => m.peak.peakHeight);

  const platesBaseList = matchedPeaks
    .map((m) =>
      m.peak.widthBaselineMin && m.peak.widthBaselineMin > 0
        ? 16 * Math.pow(m.peak.retentionTimeMin / m.peak.widthBaselineMin, 2)
        : null
    )
    .filter((v): v is number => v !== null);

  const platesHalfList = matchedPeaks
    .map((m) =>
      m.peak.widthHalfHeightMin && m.peak.widthHalfHeightMin > 0
        ? 5.54 * Math.pow(m.peak.retentionTimeMin / m.peak.widthHalfHeightMin, 2)
        : null
    )
    .filter((v): v is number => v !== null);

  const tailingList = matchedPeaks
    .map((m) =>
      m.peak.width5PctMin && m.peak.leadingEdge5PctMin && m.peak.leadingEdge5PctMin > 0
        ? m.peak.width5PctMin / (2 * m.peak.leadingEdge5PctMin)
        : null
    )
    .filter((v): v is number => v !== null);

  const snList = matchedPeaks
    .map((m) => m.peak.signalToNoise)
    .filter((v): v is number => v !== null);

  // Adjacent resolution across first multi-peak chromatogram if available
  let resBase: number | null = null;
  let resHalf: number | null = null;
  let rrtVal: number | null = null;
  const multiChrom = params.chromatograms.find((c) => c.peaks.length >= 2);
  if (multiChrom) {
    const sorted = [...multiChrom.peaks].sort((a, b) => a.retentionTimeMin - b.retentionTimeMin);
    const p1 = sorted[0];
    const p2 = sorted[1];
    if (p1.widthBaselineMin && p2.widthBaselineMin && p1.widthBaselineMin + p2.widthBaselineMin > 0) {
      resBase = (2 * (p2.retentionTimeMin - p1.retentionTimeMin)) / (p1.widthBaselineMin + p2.widthBaselineMin);
    }
    if (p1.widthHalfHeightMin && p2.widthHalfHeightMin && p1.widthHalfHeightMin + p2.widthHalfHeightMin > 0) {
      resHalf = (1.18 * (p2.retentionTimeMin - p1.retentionTimeMin)) / (p1.widthHalfHeightMin + p2.widthHalfHeightMin);
    }
    if (p1.retentionTimeMin > 0) {
      rrtVal = p2.retentionTimeMin / p1.retentionTimeMin;
    }
  }

  const computedMetrics: Record<string, number | null> = {
    retention_time: computeMean(rts),
    rt_rsd_pct: computePercentRSD(rts),
    area_rsd_pct: computePercentRSD(areas),
    height_rsd_pct: computePercentRSD(heights),
    resolution_baseline: resBase,
    resolution_half_height: resHalf,
    plates_baseline: computeMean(platesBaseList),
    plates_half_height: computeMean(platesHalfList),
    tailing_factor: computeMean(tailingList),
    signal_to_noise: computeMean(snList),
    relative_retention: rrtVal,
  };

  if (params.criteria.length === 0) {
    return {
      computedMetrics,
      results: [],
      overallStatus: 'NOT EVALUATED',
    };
  }

  const results: GCSSTResultItem[] = params.criteria.map((c) => {
    const val = computedMetrics[c.parameter] ?? null;
    const isReplicateMetric = ['rt_rsd_pct', 'area_rsd_pct', 'height_rsd_pct'].includes(c.parameter);
    const reqRep = c.requiredReplicates ?? (isReplicateMetric ? 2 : 1);

    if (params.requireApprovedCriteria && c.approvalStatus !== 'Approved') {
      return {
        criterionId: c.id,
        parameter: c.parameter,
        label: c.label,
        convention: c.convention,
        observedValue: val,
        formattedValue: val !== null ? formatFixed(val, 4) : '—',
        limitText: formatLimitText(c),
        unit: c.unit,
        replicateCount: matchedPeaks.length,
        status: 'PENDING APPROVAL',
        reason: 'Method criterion has not been formally approved yet.',
      };
    }

    if (val === null) {
      return {
        criterionId: c.id,
        parameter: c.parameter,
        label: c.label,
        convention: c.convention,
        observedValue: null,
        formattedValue: '—',
        limitText: formatLimitText(c),
        unit: c.unit,
        replicateCount: matchedPeaks.length,
        status: 'INSUFFICIENT DATA',
        reason: `Required measurement for "${c.label}" is missing (never inferred).`,
      };
    }

    if (isReplicateMetric && matchedPeaks.length < reqRep) {
      return {
        criterionId: c.id,
        parameter: c.parameter,
        label: c.label,
        convention: c.convention,
        observedValue: val,
        formattedValue: formatFixed(val, 4),
        limitText: formatLimitText(c),
        unit: c.unit,
        replicateCount: matchedPeaks.length,
        status: 'INSUFFICIENT DATA',
        reason: `Requires at least ${reqRep} replicate injections; only ${matchedPeaks.length} available.`,
      };
    }

    const passed = checkOperator(val, c.operator, c.limitMin, c.limitMax);
    if (passed === null) {
      return {
        criterionId: c.id,
        parameter: c.parameter,
        label: c.label,
        convention: c.convention,
        observedValue: val,
        formattedValue: formatFixed(val, 4),
        limitText: formatLimitText(c),
        unit: c.unit,
        replicateCount: matchedPeaks.length,
        status: 'MANUAL REVIEW',
        reason: 'Acceptance limit is incomplete; review manually.',
      };
    }

    return {
      criterionId: c.id,
      parameter: c.parameter,
      label: c.label,
      convention: c.convention,
      observedValue: val,
      formattedValue: formatFixed(val, 4),
      limitText: formatLimitText(c),
      unit: c.unit,
      replicateCount: matchedPeaks.length,
      status: passed ? 'PASS' : 'FAIL',
      reason: passed ? 'Meets configured method-specific criterion.' : 'Outside configured method-specific acceptance limit.',
    };
  });

  let overallStatus: SuiteEvalStatus = 'PASS';
  if (results.some((r) => r.status === 'FAIL')) overallStatus = 'FAIL';
  else if (results.some((r) => r.status === 'PENDING APPROVAL')) overallStatus = 'PENDING APPROVAL';
  else if (results.some((r) => r.status === 'INSUFFICIENT DATA')) overallStatus = 'INSUFFICIENT DATA';
  else if (results.some((r) => r.status === 'MANUAL REVIEW' || r.status === 'NOT EVALUATED')) overallStatus = 'MANUAL REVIEW';

  return { computedMetrics, results, overallStatus };
}

// ---------------------------------------------------------------------------
// 6. HPTLC Method-Specific Suitability Engine
// ---------------------------------------------------------------------------

export function evaluateHPTLCSuitability(params: {
  plates: HPTLCPlateRecord[];
  densitograms: HPTLCDensitogramRecord[];
  criteria: HPTLCSSTCriterion[];
  calibrationR2?: number | null;
  requireApprovedCriteria?: boolean;
}): {
  computedMetrics: Record<string, number | null>;
  results: Array<GCSSTResultItem & { category: HPTLCSuitabilityCategory }>;
  overallStatus: SuiteEvalStatus;
} {
  const allRfs = params.plates
    .flatMap((p) => p.spots)
    .map((s) => s.rfValue)
    .filter((v): v is number => v !== null && Number.isFinite(v));

  const mainAreas = params.densitograms
    .map((d) => [...d.peaks].sort((a, b) => b.peakArea - a.peakArea)[0]?.peakArea ?? null)
    .filter((v): v is number => v !== null);

  let peakRes: number | null = null;
  const multiDens = params.densitograms.find((d) => d.peaks.length >= 2);
  if (multiDens) {
    const s = [...multiDens.peaks].sort((a, b) => a.retentionTimeMin - b.retentionTimeMin);
    const w1 = s[0].widthBaselineMin;
    const w2 = s[1].widthBaselineMin;
    if (w1 && w2 && w1 + w2 > 0) {
      peakRes = (2 * (s[1].retentionTimeMin - s[0].retentionTimeMin)) / (w1 + w2);
    }
  }

  const computedMetrics: Record<string, number | null> = {
    rf_repeatability_sd: computeSampleSD(allRfs),
    rf_range_check: computeMean(allRfs),
    band_uniformity_cv: computePercentRSD(mainAreas),
    peak_area_rsd_pct: computePercentRSD(mainAreas),
    peak_resolution: peakRes,
    calibration_r2: params.calibrationR2 ?? null,
    spot_position_delta: allRfs.length >= 2 ? Math.max(...allRfs) - Math.min(...allRfs) : null,
  };

  if (params.criteria.length === 0) {
    return {
      computedMetrics,
      results: [],
      overallStatus: 'NOT EVALUATED',
    };
  }

  const results = params.criteria.map((c) => {
    const val = computedMetrics[c.parameter] ?? null;
    if (params.requireApprovedCriteria && c.approvalStatus !== 'Approved') {
      return {
        criterionId: c.id,
        category: c.category,
        parameter: c.parameter,
        label: c.label,
        convention: `HPTLC (${c.category})`,
        observedValue: val,
        formattedValue: val !== null ? formatFixed(val, 4) : '—',
        limitText: formatLimitText(c),
        unit: c.unit,
        replicateCount: params.densitograms.length || params.plates.length,
        status: 'PENDING APPROVAL' as SuiteEvalStatus,
        reason: 'Criterion awaits authorized approval.',
      };
    }
    if (val === null) {
      return {
        criterionId: c.id,
        category: c.category,
        parameter: c.parameter,
        label: c.label,
        convention: `HPTLC (${c.category})`,
        observedValue: null,
        formattedValue: '—',
        limitText: formatLimitText(c),
        unit: c.unit,
        replicateCount: params.densitograms.length || params.plates.length,
        status: 'INSUFFICIENT DATA' as SuiteEvalStatus,
        reason: 'Required measurement missing — plate image alone cannot substitute for densitometry.',
      };
    }
    const passed = checkOperator(val, c.operator, c.limitMin, c.limitMax);
    return {
      criterionId: c.id,
      category: c.category,
      parameter: c.parameter,
      label: c.label,
      convention: `HPTLC (${c.category})`,
      observedValue: val,
      formattedValue: formatFixed(val, 4),
      limitText: formatLimitText(c),
      unit: c.unit,
      replicateCount: params.densitograms.length || params.plates.length,
      status: (passed === null ? 'MANUAL REVIEW' : passed ? 'PASS' : 'FAIL') as SuiteEvalStatus,
      reason: passed === null ? 'Incomplete limit.' : passed ? 'Within method-specific criterion.' : 'Exceeds method-specific limit.',
    };
  });

  let overallStatus: SuiteEvalStatus = 'PASS';
  if (results.some((r) => r.status === 'FAIL')) overallStatus = 'FAIL';
  else if (results.some((r) => r.status === 'PENDING APPROVAL')) overallStatus = 'PENDING APPROVAL';
  else if (results.some((r) => r.status === 'INSUFFICIENT DATA')) overallStatus = 'INSUFFICIENT DATA';
  else if (results.some((r) => r.status === 'MANUAL REVIEW' || r.status === 'NOT EVALUATED')) overallStatus = 'MANUAL REVIEW';

  return { computedMetrics, results, overallStatus };
}

// ---------------------------------------------------------------------------
// 7. Deterministic Educational GC & HPTLC Densitogram Simulators
// ---------------------------------------------------------------------------

function gaussian(x: number, mu: number, sigma: number, amp: number): number {
  const z = (x - mu) / sigma;
  return amp * Math.exp(-0.5 * z * z);
}

function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateSimulatedGCChromatogram(
  preset: 'residual-solvents' | 'fatty-acid-fame' | 'menthol-is',
  seed = 101
): SignalPoint[] {
  const rng = seededRandom(seed);
  const randN = () => {
    const u = Math.max(1e-7, rng());
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
  };
  const n = 500;
  const maxT = 12.0;
  const pts: SignalPoint[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * maxT;
    let y = 1.8 + 0.08 * t;
    if (preset === 'residual-solvents') {
      y += gaussian(t, 1.85, 0.08, 95); // Ethanol
      y += gaussian(t, 2.75, 0.09, 140); // Acetone
      y += gaussian(t, 4.30, 0.11, 210); // Isopropanol
      y += gaussian(t, 6.80, 0.13, 125); // Toluene
    } else if (preset === 'fatty-acid-fame') {
      y += gaussian(t, 3.2, 0.1, 80);
      y += gaussian(t, 5.1, 0.11, 185);
      y += gaussian(t, 7.6, 0.12, 230);
      y += gaussian(t, 9.8, 0.14, 110);
    } else {
      y += gaussian(t, 4.5, 0.10, 175); // Menthol
      y += gaussian(t, 7.2, 0.11, 150); // Internal standard
    }
    y += randN() * 0.4;
    pts.push({ t: Number(t.toFixed(4)), y: Number(y.toFixed(4)) });
  }
  return pts;
}

export function generateSimulatedHPTLCDensitogram(
  preset: 'curcuminoids' | 'paracetamol-caffeine',
  seed = 202
): SignalPoint[] {
  const rng = seededRandom(seed);
  const randN = () => {
    const u = Math.max(1e-7, rng());
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
  };
  const n = 400;
  const pts: SignalPoint[] = [];
  for (let i = 0; i < n; i++) {
    const rf = i / (n - 1); // 0.00 to 1.00
    let y = 12 + 4 * rf;
    if (preset === 'curcuminoids') {
      y += gaussian(rf, 0.28, 0.025, 110); // Bisdemethoxycurcumin
      y += gaussian(rf, 0.44, 0.026, 165); // Demethoxycurcumin
      y += gaussian(rf, 0.62, 0.028, 290); // Curcumin
    } else {
      y += gaussian(rf, 0.35, 0.026, 240); // Paracetamol
      y += gaussian(rf, 0.68, 0.025, 180); // Caffeine
    }
    y += randN() * 0.8;
    pts.push({ t: Number(rf.toFixed(4)), y: Number(y.toFixed(4)) });
  }
  return pts;
}
