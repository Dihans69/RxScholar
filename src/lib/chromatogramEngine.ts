import { formatFixed, formatSigFigs } from './pharmaCalcEngine';
import type {
  BaselineConfig,
  BaselineMethod,
  ChromatogramPeakIdentification,
  ChromatogramReferenceStandard,
  DetectedPeak,
  DetectionSensitivity,
  NormalizationMethod,
  PeakDetectionConfig,
  PeakParameterCalculation,
  SignalPoint,
  SignalProcessingConfig,
} from '../types/chromatogram';

/**
 * Deterministic Chromatogram Signal Processing, Baseline Correction,
 * Peak Detection, Trapezoidal Integration & Parameter Calculation Engine.
 *
 * Scientific guarantees:
 * - Never mutates raw input signal arrays.
 * - Keeps baseline width (W), half-height width (W0.5), and 5%-height width (W0.05) strictly separate.
 * - Never invents missing measurements or calculates k'/α without a valid t0.
 * - Flags uncertain/overlapping/asymmetric measurements instead of guessing.
 */

export const DEFAULT_BASELINE_CONFIG: BaselineConfig = {
  method: 'rolling-minimum',
  polynomialDegree: 2,
  rollingWindow: 31,
  aslsLambda: 1e5,
  aslsP: 0.01,
  manualAnchors: [],
};

export const DEFAULT_PROCESSING_CONFIG: SignalProcessingConfig = {
  smoothingMethod: 'none',
  smoothingWindow: 7,
  polyOrder: 2,
  normalization: 'none',
  baseline: DEFAULT_BASELINE_CONFIG,
};

export const SENSITIVITY_PRESETS: Record<
  Exclude<DetectionSensitivity, 'custom'>,
  { noiseMultiplier: number; minPromFactor: number; minWidthMin: number; minDistanceMin: number; note: string }
> = {
  low: {
    noiseMultiplier: 12,
    minPromFactor: 15,
    minWidthMin: 0.08,
    minDistanceMin: 0.15,
    note: 'Conservative: suppresses minor noise spikes, may miss very small impurity peaks.',
  },
  medium: {
    noiseMultiplier: 6,
    minPromFactor: 6,
    minWidthMin: 0.04,
    minDistanceMin: 0.08,
    note: 'Balanced: suitable for standard HPLC/UPLC assay and impurity runs.',
  },
  high: {
    noiseMultiplier: 3,
    minPromFactor: 3,
    minWidthMin: 0.02,
    minDistanceMin: 0.04,
    note: 'Aggressive: detects trace peaks but may produce false positives on noisy baselines.',
  },
};

export const DEFAULT_DETECTION_CONFIG: PeakDetectionConfig = {
  sensitivity: 'medium',
  minHeight: null,
  minArea: 0,
  minProminence: null,
  minWidthMin: 0.04,
  minDistanceMin: 0.08,
  noiseThresholdMultiplier: 6,
  rtWindowMin: null,
  rtWindowMax: null,
  enableOverlapSeparation: true,
};

// ---------------------------------------------------------------------------
// 1. Noise Estimation & S/N
// ---------------------------------------------------------------------------

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * Estimates high-frequency white-noise sigma using the robust MAD of first differences:
 * σ ≈ MAD(Δy) / (0.67448975 * √2). Resistant to sparse chromatographic peaks.
 */
export function estimateNoiseSigma(points: SignalPoint[]): number {
  if (points.length < 4) return 0;
  const diffs: number[] = [];
  for (let i = 1; i < points.length; i++) {
    const d = points[i].y - points[i - 1].y;
    if (Number.isFinite(d)) diffs.push(Math.abs(d));
  }
  const med = median(diffs);
  const sigma = med / (0.67448975 * Math.SQRT2);
  return Number.isFinite(sigma) ? sigma : 0;
}

/**
 * Peak-to-peak baseline noise height (h) approximated conservatively from the quietest
 * 20% window of baseline-corrected points (range between 5th and 95th percentile of quietest segment).
 */
export function estimateBaselineNoiseHeight(corrected: SignalPoint[]): number {
  if (corrected.length < 10) return 0;
  const winSize = Math.max(8, Math.min(40, Math.floor(corrected.length / 5)));
  let bestRange = Infinity;
  const step = Math.max(1, Math.floor(winSize / 2));
  for (let start = 0; start <= corrected.length - winSize; start += step) {
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = start; i < start + winSize; i++) {
      const y = corrected[i].y;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const r = maxY - minY;
    if (Number.isFinite(r) && r < bestRange) bestRange = r;
  }
  if (!Number.isFinite(bestRange) || bestRange === Infinity) return 0;
  if (bestRange === 0) {
    const sigma = estimateNoiseSigma(corrected);
    return sigma > 0 ? sigma * 4 : 0;
  }
  return bestRange;
}

// ---------------------------------------------------------------------------
// 2. Smoothing & Normalization (Never Mutates Input)
// ---------------------------------------------------------------------------

/**
 * Moving average smoothing with edge clamping (preserves point count & times).
 */
export function applyMovingAverage(points: SignalPoint[], windowSize: number): SignalPoint[] {
  const n = points.length;
  if (n < 3) return points.map((p) => ({ ...p }));
  let w = Math.max(3, Math.round(windowSize));
  if (w % 2 === 0) w += 1;
  const half = Math.floor(w / 2);
  const out: SignalPoint[] = new Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    let cnt = 0;
    for (let j = i - half; j <= i + half; j++) {
      const idx = Math.max(0, Math.min(n - 1, j));
      sum += points[idx].y;
      cnt++;
    }
    out[i] = { t: points[i].t, y: sum / cnt };
  }
  return out;
}

/**
 * Solves small dense linear system A x = b via Gaussian elimination with partial pivoting.
 */
function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-14) return null;
    if (pivotRow !== col) {
      [M[col], M[pivotRow]] = [M[pivotRow], M[col]];
    }
    const diag = M[col][col];
    for (let j = col; j <= n; j++) M[col][j] /= diag;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let j = col; j <= n; j++) {
        M[r][j] -= factor * M[col][j];
      }
    }
  }
  return M.map((row) => row[n]);
}

/**
 * Computes exact Savitzky–Golay smoothing convolution weights for any odd window & polynomial order.
 */
export function computeSavitzkyGolayWeights(windowSize: number, polyOrder: number): number[] {
  let w = Math.max(5, Math.round(windowSize));
  if (w % 2 === 0) w += 1;
  const p = Math.max(2, Math.min(polyOrder, w - 2));
  const half = Math.floor(w / 2);
  const cols = p + 1;

  // Normal matrix J^T J and J^T e_0 (intercept weight at center k = 0)
  const JTJ: number[][] = Array.from({ length: cols }, () => new Array(cols).fill(0));
  for (let k = -half; k <= half; k++) {
    for (let r = 0; r < cols; r++) {
      for (let c = 0; c < cols; c++) {
        JTJ[r][c] += Math.pow(k, r + c);
      }
    }
  }
  const rhs = new Array(cols).fill(0);
  rhs[0] = 1;
  const alpha = solveLinearSystem(JTJ, rhs);
  if (!alpha) {
    return new Array(w).fill(1 / w);
  }
  const weights: number[] = [];
  for (let k = -half; k <= half; k++) {
    let wk = 0;
    for (let r = 0; r < cols; r++) wk += alpha[r] * Math.pow(k, r);
    weights.push(wk);
  }
  return weights;
}

export function applySavitzkyGolay(
  points: SignalPoint[],
  windowSize: number,
  polyOrder = 2
): SignalPoint[] {
  const n = points.length;
  let w = Math.max(5, Math.round(windowSize));
  if (w % 2 === 0) w += 1;
  if (n < w) return points.map((p) => ({ ...p }));
  const half = Math.floor(w / 2);
  const weights = computeSavitzkyGolayWeights(w, polyOrder);
  const out: SignalPoint[] = new Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = -half; k <= half; k++) {
      const idx = Math.max(0, Math.min(n - 1, i + k));
      sum += points[idx].y * weights[k + half];
    }
    out[i] = { t: points[i].t, y: sum };
  }
  return out;
}

export function applyNormalization(
  points: SignalPoint[],
  method: NormalizationMethod
): SignalPoint[] {
  if (method === 'none' || points.length === 0) return points.map((p) => ({ ...p }));
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  if (method === 'min-max') {
    const span = maxY - minY;
    if (span === 0) return points.map((p) => ({ t: p.t, y: 0 }));
    return points.map((p) => ({ t: p.t, y: (p.y - minY) / span }));
  }
  if (method === 'max-peak') {
    const absMax = Math.max(Math.abs(maxY), Math.abs(minY));
    if (absMax === 0) return points.map((p) => ({ t: p.t, y: 0 }));
    return points.map((p) => ({ t: p.t, y: p.y / absMax }));
  }
  // percent-height (0–100%)
  const span = maxY - minY;
  if (span === 0) return points.map((p) => ({ t: p.t, y: 0 }));
  return points.map((p) => ({ t: p.t, y: ((p.y - minY) / span) * 100 }));
}

// ---------------------------------------------------------------------------
// 3. Baseline Correction Engine (6 real algorithms)
// ---------------------------------------------------------------------------

function interpLinear(anchors: Array<{ t: number; y: number }>, t: number): number {
  if (anchors.length === 0) return 0;
  if (anchors.length === 1) return anchors[0].y;
  if (t <= anchors[0].t) return anchors[0].y;
  const last = anchors[anchors.length - 1];
  if (t >= last.t) return last.y;
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i];
    const b = anchors[i + 1];
    if (t >= a.t && t <= b.t) {
      const dt = b.t - a.t;
      if (dt === 0) return a.y;
      return a.y + ((t - a.t) / dt) * (b.y - a.y);
    }
  }
  return last.y;
}

/**
 * Solves symmetric positive-definite pentadiagonal linear system (bandwidth 2):
 * Used by Asymmetric Least Squares (Eilers & Boelens, 2005) baseline solver.
 */
function solvePentadiagonalSPD(
  d0: number[],
  d1: number[],
  d2: number[],
  rhs: number[]
): number[] {
  const n = rhs.length;
  // Banded Cholesky: L[i,i]=l0[i], L[i+1,i]=l1[i], L[i+2,i]=l2[i]
  const l0 = new Array<number>(n).fill(0);
  const l1 = new Array<number>(n).fill(0);
  const l2 = new Array<number>(n).fill(0);

  for (let i = 0; i < n; i++) {
    let s = d0[i];
    if (i >= 1) s -= l1[i - 1] * l1[i - 1];
    if (i >= 2) s -= l2[i - 2] * l2[i - 2];
    l0[i] = Math.sqrt(Math.max(s, 1e-12));

    if (i + 1 < n) {
      let s1 = d1[i];
      if (i >= 1) s1 -= l2[i - 1] * l1[i - 1];
      l1[i] = s1 / l0[i];
    }
    if (i + 2 < n) {
      l2[i] = d2[i] / l0[i];
    }
  }

  // Forward substitution L z = rhs
  const z = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    let s = rhs[i];
    if (i >= 1) s -= l1[i - 1] * z[i - 1];
    if (i >= 2) s -= l2[i - 2] * z[i - 2];
    z[i] = s / l0[i];
  }

  // Backward substitution L^T x = z
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = z[i];
    if (i + 1 < n) s -= l1[i] * x[i + 1];
    if (i + 2 < n) s -= l2[i] * x[i + 2];
    x[i] = s / l0[i];
  }
  return x;
}

/**
 * Computes Asymmetric Least Squares (AsLS) baseline:
 * minimizes Σ w_i (y_i - z_i)^2 + λ Σ (Δ^2 z_i)^2
 * where w_i = p if y_i > z_i else (1 - p).
 * Runs exact pentadiagonal Cholesky solver on up to 600 resampled knots for instant browser speed.
 */
function computeAslsBaseline(points: SignalPoint[], lambda: number, p: number): SignalPoint[] {
  const n = points.length;
  if (n < 6) return computeBaselinePoints(points, { ...DEFAULT_BASELINE_CONFIG, method: 'straight-line' });

  const safeLambda = Math.max(1, Number.isFinite(lambda) ? lambda : 1e5);
  const safeP = Math.max(0.0005, Math.min(0.45, Number.isFinite(p) ? p : 0.01));

  // Subsample to <= 500 evenly spaced points for ultra-fast O(n) solver, then linearly interpolate back
  const targetM = Math.min(n, 400);
  const knotIdx: number[] = [];
  if (targetM === n) {
    for (let i = 0; i < n; i++) knotIdx.push(i);
  } else {
    for (let k = 0; k < targetM; k++) {
      knotIdx.push(Math.round((k / (targetM - 1)) * (n - 1)));
    }
  }
  const m = knotIdx.length;
  const y = knotIdx.map((idx) => points[idx].y);
  const w = new Array<number>(m).fill(1);

  // Precompute second-difference penalty matrix P = λ D^T D (pentadiagonal)
  const p0 = new Array<number>(m).fill(0);
  const p1 = new Array<number>(m).fill(0);
  const p2 = new Array<number>(m).fill(0);
  for (let i = 0; i < m - 2; i++) {
    p0[i] += safeLambda * 1;
    p0[i + 1] += safeLambda * 4;
    p0[i + 2] += safeLambda * 1;
    p1[i] += safeLambda * -2;
    p1[i + 1] += safeLambda * -2;
    p2[i] += safeLambda * 1;
  }

  let z = [...y];
  for (let iter = 0; iter < 10; iter++) {
    const d0 = p0.map((v, i) => v + w[i]);
    const rhs = y.map((v, i) => w[i] * v);
    z = solvePentadiagonalSPD(d0, p1, p2, rhs);
    let changed = false;
    for (let i = 0; i < m; i++) {
      const nw = y[i] > z[i] ? safeP : 1 - safeP;
      if (nw !== w[i]) {
        w[i] = nw;
        changed = true;
      }
    }
    if (!changed && iter >= 2) break;
  }

  const anchors = knotIdx.map((idx, k) => ({ t: points[idx].t, y: z[k] }));
  return points.map((pt) => ({ t: pt.t, y: interpLinear(anchors, pt.t) }));
}

export function computeBaselinePoints(points: SignalPoint[], config: BaselineConfig): SignalPoint[] {
  const n = points.length;
  if (n === 0) return [];
  if (n === 1) return [{ t: points[0].t, y: points[0].y }];

  const method: BaselineMethod = config.method;

  if (method === 'straight-line') {
    const edge = Math.max(1, Math.min(5, Math.floor(n * 0.03)));
    const yStart = median(points.slice(0, edge).map((p) => p.y));
    const yEnd = median(points.slice(n - edge).map((p) => p.y));
    const t0 = points[0].t;
    const span = points[n - 1].t - t0 || 1;
    return points.map((p) => ({
      t: p.t,
      y: yStart + ((p.t - t0) / span) * (yEnd - yStart),
    }));
  }

  if (method === 'manual') {
    const sorted = [...(config.manualAnchors || [])]
      .filter((a) => Number.isFinite(a.t) && Number.isFinite(a.y))
      .sort((a, b) => a.t - b.t);
    if (sorted.length < 2) {
      return computeBaselinePoints(points, { ...config, method: 'straight-line' });
    }
    return points.map((p) => ({ t: p.t, y: interpLinear(sorted, p.t) }));
  }

  if (method === 'local') {
    const minima: Array<{ t: number; y: number }> = [{ t: points[0].t, y: points[0].y }];
    const step = Math.max(3, Math.floor(n / 18));
    for (let i = step; i < n - step; i += step) {
      let minIdx = i;
      for (let j = i; j < Math.min(n - 1, i + step); j++) {
        if (points[j].y < points[minIdx].y) minIdx = j;
      }
      minima.push({ t: points[minIdx].t, y: points[minIdx].y });
    }
    minima.push({ t: points[n - 1].t, y: points[n - 1].y });
    return points.map((p) => ({ t: p.t, y: interpLinear(minima, p.t) }));
  }

  if (method === 'polynomial') {
    const deg = Math.max(1, Math.min(4, Math.round(config.polynomialDegree || 2)));
    // Iteratively down-weight positive peaks (modified polynomial fit)
    const tMin = points[0].t;
    const tSpan = points[n - 1].t - tMin || 1;
    const xNorm = points.map((p) => ((p.t - tMin) / tSpan) * 2 - 1);
    let activeMask = new Array<boolean>(n).fill(true);
    let coeffs = new Array<number>(deg + 1).fill(0);

    for (let iter = 0; iter < 6; iter++) {
      const cols = deg + 1;
      const ATA: number[][] = Array.from({ length: cols }, () => new Array(cols).fill(0));
      const ATy = new Array<number>(cols).fill(0);
      for (let i = 0; i < n; i++) {
        if (!activeMask[i]) continue;
        const x = xNorm[i];
        const y = points[i].y;
        for (let r = 0; r < cols; r++) {
          const xr = Math.pow(x, r);
          ATy[r] += xr * y;
          for (let c = 0; c < cols; c++) {
            ATA[r][c] += xr * Math.pow(x, c);
          }
        }
      }
      const solved = solveLinearSystem(ATA, ATy);
      if (!solved) break;
      coeffs = solved;
      // Compute residuals and reject positive peak points above 1.5*sigma
      const residuals: number[] = [];
      const fitted = xNorm.map((x) => {
        let val = 0;
        for (let r = 0; r < coeffs.length; r++) val += coeffs[r] * Math.pow(x, r);
        return val;
      });
      for (let i = 0; i < n; i++) residuals.push(points[i].y - fitted[i]);
      const absMed = median(residuals.filter((_, i) => activeMask[i]).map((r) => Math.abs(r)));
      const thresh = Math.max(absMed * 2.2, 1e-9);
      let kept = 0;
      const nextMask = residuals.map((res, i) => {
        const keep = res <= thresh;
        if (keep) kept++;
        return keep || !activeMask[i] ? keep : false;
      });
      if (kept < deg + 3) break;
      activeMask = nextMask;
    }

    return points.map((p, i) => {
      const x = xNorm[i];
      let val = 0;
      for (let r = 0; r < coeffs.length; r++) val += coeffs[r] * Math.pow(x, r);
      return { t: p.t, y: val };
    });
  }

  if (method === 'asls') {
    return computeAslsBaseline(points, config.aslsLambda, config.aslsP);
  }

  // Default: rolling-minimum (morphological opening + light smoothing)
  const win = Math.max(5, Math.min(Math.floor(n / 2), Math.round(config.rollingWindow || 31)));
  const half = Math.floor(win / 2);
  const rolled: SignalPoint[] = new Array(n);
  for (let i = 0; i < n; i++) {
    let minY = Infinity;
    for (let j = Math.max(0, i - half); j <= Math.min(n - 1, i + half); j++) {
      if (points[j].y < minY) minY = points[j].y;
    }
    rolled[i] = { t: points[i].t, y: minY };
  }
  return applyMovingAverage(rolled, Math.max(5, Math.floor(win / 2) | 1));
}

export function processChromatogramSignal(
  rawPoints: SignalPoint[],
  config: SignalProcessingConfig
): {
  processedPoints: SignalPoint[];
  baselinePoints: SignalPoint[];
  correctedPoints: SignalPoint[];
  noiseEstimate: number;
  baselineNoiseHeight: number;
} {
  let working = rawPoints.map((p) => ({ t: p.t, y: p.y }));
  if (config.smoothingMethod === 'moving-average') {
    working = applyMovingAverage(working, config.smoothingWindow);
  } else if (config.smoothingMethod === 'savitzky-golay') {
    working = applySavitzkyGolay(working, config.smoothingWindow, config.polyOrder);
  }
  working = applyNormalization(working, config.normalization);
  const baselinePoints = computeBaselinePoints(working, config.baseline);
  const correctedPoints = working.map((pt, i) => ({
    t: pt.t,
    y: pt.y - (baselinePoints[i]?.y ?? 0),
  }));
  const noiseEstimate = estimateNoiseSigma(correctedPoints);
  const baselineNoiseHeight = estimateBaselineNoiseHeight(correctedPoints);
  return {
    processedPoints: working,
    baselinePoints,
    correctedPoints,
    noiseEstimate,
    baselineNoiseHeight,
  };
}

// ---------------------------------------------------------------------------
// 4. Trapezoidal Integration & Exact Separate Width Measurements
// ---------------------------------------------------------------------------

/**
 * Linearly interpolates time where y(t) crosses targetY searching left or right from apex.
 */
function findCrossingTime(
  times: number[],
  vals: number[],
  startIdx: number,
  endIdx: number,
  apexIdx: number,
  targetY: number,
  direction: 'left' | 'right'
): number | null {
  if (direction === 'left') {
    for (let i = apexIdx; i > startIdx; i--) {
      const y1 = vals[i - 1];
      const y2 = vals[i];
      if ((y1 <= targetY && y2 >= targetY) || (y1 >= targetY && y2 <= targetY)) {
        const dy = y2 - y1;
        if (Math.abs(dy) < 1e-15) return times[i];
        const frac = (targetY - y1) / dy;
        return times[i - 1] + frac * (times[i] - times[i - 1]);
      }
    }
    return null;
  }
  for (let i = apexIdx; i < endIdx; i++) {
    const y1 = vals[i];
    const y2 = vals[i + 1];
    if ((y1 >= targetY && y2 <= targetY) || (y1 <= targetY && y2 >= targetY)) {
      const dy = y2 - y1;
      if (Math.abs(dy) < 1e-15) return times[i];
      const frac = (targetY - y1) / dy;
      return times[i] + frac * (times[i + 1] - times[i]);
    }
  }
  return null;
}

/**
 * Integrates a single peak between startIdx and endIdx using the trapezoidal rule
 * on the local straight baseline between start and end OR supplied global baseline.
 */
export function integratePeakRegion(params: {
  id: string;
  label: string;
  processedPoints: SignalPoint[];
  baselinePoints: SignalPoint[];
  startIdx: number;
  apexIdx: number;
  endIdx: number;
  baselineNoiseHeight: number;
  source?: DetectedPeak['source'];
  customBaselinePoints?: Array<{ t: number; y: number }>;
  isOverlapping?: boolean;
  existingPeak?: Partial<DetectedPeak>;
}): DetectedPeak {
  const {
    id,
    label,
    processedPoints,
    baselinePoints,
    baselineNoiseHeight,
    source = 'automated',
    customBaselinePoints,
    isOverlapping = false,
    existingPeak,
  } = params;

  const n = processedPoints.length;
  const startIdx = Math.max(0, Math.min(n - 2, params.startIdx));
  const endIdx = Math.max(startIdx + 1, Math.min(n - 1, params.endIdx));

  // Locate true apex inside [startIdx, endIdx]
  let apexIdx = Math.max(startIdx, Math.min(endIdx, params.apexIdx));
  const getBaseAt = (idx: number): number => {
    const t = processedPoints[idx].t;
    if (customBaselinePoints && customBaselinePoints.length >= 2) {
      return interpLinear(customBaselinePoints, t);
    }
    return baselinePoints[idx]?.y ?? 0;
  };

  let bestH = -Infinity;
  for (let i = startIdx; i <= endIdx; i++) {
    const h = processedPoints[i].y - getBaseAt(i);
    if (h > bestH) {
      bestH = h;
      apexIdx = i;
    }
  }

  const times: number[] = [];
  const netVals: number[] = [];
  for (let i = startIdx; i <= endIdx; i++) {
    times.push(processedPoints[i].t);
    netVals.push(processedPoints[i].y - getBaseAt(i));
  }

  const localApex = apexIdx - startIdx;
  const peakHeight = Math.max(0, netVals[localApex]);

  // Trapezoidal numerical integration in (response * min)
  let area = 0;
  for (let i = 0; i < times.length - 1; i++) {
    const dt = times[i + 1] - times[i];
    const y1 = Math.max(0, netVals[i]);
    const y2 = Math.max(0, netVals[i + 1]);
    area += 0.5 * (y1 + y2) * dt;
  }

  const uncertain: string[] = [];

  // Half-height width W0.5 (strictly at 50% of apex height)
  let widthHalfHeightMin: number | null = null;
  if (peakHeight > 0) {
    const tL50 = findCrossingTime(times, netVals, 0, times.length - 1, localApex, 0.5 * peakHeight, 'left');
    const tR50 = findCrossingTime(times, netVals, 0, times.length - 1, localApex, 0.5 * peakHeight, 'right');
    if (tL50 !== null && tR50 !== null && tR50 > tL50) {
      widthHalfHeightMin = tR50 - tL50;
    } else {
      uncertain.push('W0.5 unavailable: signal does not cross 50% height on both sides (possible co-elution or clipped edge).');
    }
  }

  // 5% height width W0.05, leading edge f, trailing edge b (USP tailing convention)
  let width5PctMin: number | null = null;
  let leadingEdge5PctMin: number | null = null;
  let trailingEdge5PctMin: number | null = null;
  let isAsymmetric = false;
  if (peakHeight > 0) {
    const tL05 = findCrossingTime(times, netVals, 0, times.length - 1, localApex, 0.05 * peakHeight, 'left');
    const tR05 = findCrossingTime(times, netVals, 0, times.length - 1, localApex, 0.05 * peakHeight, 'right');
    if (tL05 !== null && tR05 !== null && tR05 > tL05) {
      width5PctMin = tR05 - tL05;
      leadingEdge5PctMin = times[localApex] - tL05;
      trailingEdge5PctMin = tR05 - times[localApex];
      if (leadingEdge5PctMin > 0) {
        const tailRatio = width5PctMin / (2 * leadingEdge5PctMin);
        if (tailRatio > 1.5 || tailRatio < 0.75) {
          isAsymmetric = true;
        }
      }
    } else {
      uncertain.push('W0.05 / f unavailable: baseline drop does not reach 5% height on both sides (overlap or truncated boundary).');
    }
  }

  // Baseline width W via inflection-point tangent extrapolation (never copies W0.5 or W0.05!)
  let widthBaselineMin: number | null = null;
  if (netVals.length >= 6 && peakHeight > 0 && !isOverlapping) {
    // Locate steepest rising slope (left inflection) and steepest falling slope (right inflection)
    let leftInfIdx = 0;
    let maxRise = -Infinity;
    for (let i = 1; i <= localApex; i++) {
      const dt = times[i] - times[i - 1];
      if (dt <= 0) continue;
      const slope = (netVals[i] - netVals[i - 1]) / dt;
      if (slope > maxRise) {
        maxRise = slope;
        leftInfIdx = i;
      }
    }
    let rightInfIdx = localApex;
    let maxFall = Infinity;
    for (let i = localApex + 1; i < netVals.length; i++) {
      const dt = times[i] - times[i - 1];
      if (dt <= 0) continue;
      const slope = (netVals[i] - netVals[i - 1]) / dt;
      if (slope < maxFall) {
        maxFall = slope;
        rightInfIdx = i;
      }
    }
    if (maxRise > 0 && maxFall < 0) {
      const tIntL = times[leftInfIdx] - netVals[leftInfIdx] / maxRise;
      const tIntR = times[rightInfIdx] - netVals[rightInfIdx] / maxFall;
      if (Number.isFinite(tIntL) && Number.isFinite(tIntR) && tIntR > tIntL) {
        widthBaselineMin = tIntR - tIntL;
      }
    }
  }
  if (widthBaselineMin === null) {
    uncertain.push(
      isOverlapping
        ? 'Baseline tangent width (W) flagged uncertain due to overlapping peak valley.'
        : 'Baseline tangent width (W) could not be determined reliably from inflection slopes.'
    );
  }

  if (isOverlapping) {
    uncertain.push('Overlapping peak boundary (perpendicular drop applied) — verify manually before SST transfer.');
  }

  const sn = baselineNoiseHeight > 0 ? (2 * peakHeight) / baselineNoiseHeight : null;
  const prominence = Math.max(0, peakHeight - Math.max(netVals[0], netVals[netVals.length - 1]));

  return {
    id,
    label: existingPeak?.label || label,
    compoundName: existingPeak?.compoundName || '',
    peakType: existingPeak?.peakType || 'Unknown',
    source,
    isReviewed: existingPeak?.isReviewed ?? false,
    reviewStatus: existingPeak?.reviewStatus || 'Pending',
    startIdx,
    apexIdx,
    endIdx,
    startTimeMin: processedPoints[startIdx].t,
    retentionTimeMin: processedPoints[apexIdx].t,
    endTimeMin: processedPoints[endIdx].t,
    apexResponse: processedPoints[apexIdx].y,
    baselineAtApex: getBaseAt(apexIdx),
    peakHeight,
    peakArea: area,
    areaPercent: 0,
    widthBaselineMin,
    widthHalfHeightMin,
    width5PctMin,
    leadingEdge5PctMin,
    trailingEdge5PctMin,
    baselinePoints:
      customBaselinePoints && customBaselinePoints.length >= 2
        ? customBaselinePoints
        : [
            { t: processedPoints[startIdx].t, y: getBaseAt(startIdx) },
            { t: processedPoints[endIdx].t, y: getBaseAt(endIdx) },
          ],
    isOverlapping,
    isAsymmetric,
    uncertainMeasurements: uncertain,
    signalToNoise: sn,
    prominence,
    comments: existingPeak?.comments || '',
  };
}

export function recomputeAreaPercentages(peaks: DetectedPeak[]): DetectedPeak[] {
  const total = peaks.reduce((s, p) => s + Math.max(0, p.peakArea), 0);
  if (total <= 0) return peaks.map((p) => ({ ...p, areaPercent: 0 }));
  return peaks.map((p) => ({ ...p, areaPercent: (Math.max(0, p.peakArea) / total) * 100 }));
}

// ---------------------------------------------------------------------------
// 5. Automated Peak Detection Engine
// ---------------------------------------------------------------------------

export function detectChromatogramPeaks(
  processedPoints: SignalPoint[],
  baselinePoints: SignalPoint[],
  config: PeakDetectionConfig
): { peaks: DetectedPeak[]; noiseEstimate: number; baselineNoiseHeight: number } {
  const n = processedPoints.length;
  if (n < 5) {
    return { peaks: [], noiseEstimate: 0, baselineNoiseHeight: 0 };
  }
  const corrected = processedPoints.map((pt, i) => ({
    t: pt.t,
    y: pt.y - (baselinePoints[i]?.y ?? 0),
  }));
  const noiseSigma = estimateNoiseSigma(corrected);
  const baselineNoiseHeight = estimateBaselineNoiseHeight(corrected);
  const maxSignal = corrected.reduce((m, p) => Math.max(m, p.y), 0);
  const effectiveNoise = noiseSigma > 0 ? noiseSigma : maxSignal * 0.002;

  const preset =
    config.sensitivity === 'custom'
      ? null
      : SENSITIVITY_PRESETS[config.sensitivity];

  const minHeight =
    config.minHeight !== null && Number.isFinite(config.minHeight)
      ? config.minHeight
      : effectiveNoise * (preset ? preset.noiseMultiplier : config.noiseThresholdMultiplier);

  const minProm =
    config.minProminence !== null && Number.isFinite(config.minProminence)
      ? config.minProminence
      : effectiveNoise * (preset ? preset.minPromFactor : Math.max(3, config.noiseThresholdMultiplier));

  const minWidthMin = preset && config.sensitivity !== 'custom' ? config.minWidthMin || preset.minWidthMin : config.minWidthMin;
  const minDistanceMin = preset && config.sensitivity !== 'custom' ? config.minDistanceMin || preset.minDistanceMin : config.minDistanceMin;

  // Step 1: candidate local maxima (handling flat-topped plateaus)
  const candidates: number[] = [];
  for (let i = 1; i < n - 1; i++) {
    const t = corrected[i].t;
    if (config.rtWindowMin !== null && t < config.rtWindowMin) continue;
    if (config.rtWindowMax !== null && t > config.rtWindowMax) continue;
    const y = corrected[i].y;
    if (y < minHeight) continue;
    if (y >= corrected[i - 1].y && y >= corrected[i + 1].y && (y > corrected[i - 1].y || y > corrected[i + 1].y)) {
      candidates.push(i);
    }
  }

  // Step 2: compute true topographic prominence for each candidate
  const acceptedCand: Array<{ idx: number; prom: number }> = [];
  for (const idx of candidates) {
    const y = corrected[idx].y;
    let leftMin = y;
    for (let j = idx - 1; j >= 0; j--) {
      if (corrected[j].y > y) break;
      if (corrected[j].y < leftMin) leftMin = corrected[j].y;
    }
    let rightMin = y;
    for (let j = idx + 1; j < n; j++) {
      if (corrected[j].y > y) break;
      if (corrected[j].y < rightMin) rightMin = corrected[j].y;
    }
    const prom = y - Math.max(leftMin, rightMin);
    if (prom >= minProm) {
      acceptedCand.push({ idx, prom });
    }
  }

  // Step 3: enforce minimum distance between peaks (keep taller peak)
  acceptedCand.sort((a, b) => corrected[b.idx].y - corrected[a.idx].y);
  const selectedApexes: number[] = [];
  for (const cand of acceptedCand) {
    const t = corrected[cand.idx].t;
    const tooClose = selectedApexes.some(
      (sel) => Math.abs(corrected[sel].t - t) < minDistanceMin
    );
    if (!tooClose) selectedApexes.push(cand.idx);
  }
  selectedApexes.sort((a, b) => a - b);

  // Step 4: determine peak boundaries & detect overlap valleys
  const peaks: DetectedPeak[] = [];
  const dropThreshold = Math.max(effectiveNoise * 1.5, maxSignal * 0.004);

  for (let k = 0; k < selectedApexes.length; k++) {
    const apex = selectedApexes[k];
    const prevApex = k > 0 ? selectedApexes[k - 1] : null;
    const nextApex = k < selectedApexes.length - 1 ? selectedApexes[k + 1] : null;

    let startIdx = apex;
    let overlapLeft = false;
    if (prevApex !== null) {
      // Find lowest valley between prevApex and apex
      let vIdx = prevApex;
      let vVal = Infinity;
      for (let j = prevApex; j <= apex; j++) {
        if (corrected[j].y < vVal) {
          vVal = corrected[j].y;
          vIdx = j;
        }
      }
      startIdx = vIdx;
      if (vVal > dropThreshold * 2 && config.enableOverlapSeparation) {
        overlapLeft = true;
      }
    } else {
      for (let j = apex - 1; j >= 0; j--) {
        startIdx = j;
        if (corrected[j].y <= dropThreshold) break;
        if (j > 0 && corrected[j].y < corrected[j - 1].y && corrected[j].y < corrected[apex].y * 0.25) break;
      }
    }

    let endIdx = apex;
    let overlapRight = false;
    if (nextApex !== null) {
      let vIdx = apex;
      let vVal = Infinity;
      for (let j = apex; j <= nextApex; j++) {
        if (corrected[j].y < vVal) {
          vVal = corrected[j].y;
          vIdx = j;
        }
      }
      endIdx = vIdx;
      if (vVal > dropThreshold * 2 && config.enableOverlapSeparation) {
        overlapRight = true;
      }
    } else {
      for (let j = apex + 1; j < n; j++) {
        endIdx = j;
        if (corrected[j].y <= dropThreshold) break;
        if (j < n - 1 && corrected[j].y < corrected[j + 1].y && corrected[j].y < corrected[apex].y * 0.25) break;
      }
    }

    const widthSpan = processedPoints[endIdx].t - processedPoints[startIdx].t;
    if (widthSpan < minWidthMin) continue;

    const peak = integratePeakRegion({
      id: `pk_${k + 1}_${Math.round(processedPoints[apex].t * 1000)}`,
      label: `P${peaks.length + 1}`,
      processedPoints,
      baselinePoints,
      startIdx,
      apexIdx: apex,
      endIdx,
      baselineNoiseHeight,
      source: 'automated',
      isOverlapping: overlapLeft || overlapRight,
    });

    if (peak.peakArea >= config.minArea && peak.peakHeight >= minHeight) {
      peaks.push(peak);
    }
  }

  return {
    peaks: recomputeAreaPercentages(peaks),
    noiseEstimate: noiseSigma,
    baselineNoiseHeight,
  };
}

// ---------------------------------------------------------------------------
// 6. Peak Split & Merge Helpers
// ---------------------------------------------------------------------------

export function splitPeakAtIndex(
  peaks: DetectedPeak[],
  peakId: string,
  splitIdx: number,
  processedPoints: SignalPoint[],
  baselinePoints: SignalPoint[],
  baselineNoiseHeight: number
): DetectedPeak[] {
  const idx = peaks.findIndex((p) => p.id === peakId);
  if (idx === -1) return peaks;
  const target = peaks[idx];
  if (splitIdx <= target.startIdx + 1 || splitIdx >= target.endIdx - 1) return peaks;

  const left = integratePeakRegion({
    id: `${target.id}_a`,
    label: `${target.label}a`,
    processedPoints,
    baselinePoints,
    startIdx: target.startIdx,
    apexIdx: target.startIdx + 1,
    endIdx: splitIdx,
    baselineNoiseHeight,
    source: 'split',
    isOverlapping: true,
  });
  const right = integratePeakRegion({
    id: `${target.id}_b`,
    label: `${target.label}b`,
    processedPoints,
    baselinePoints,
    startIdx: splitIdx,
    apexIdx: splitIdx + 1,
    endIdx: target.endIdx,
    baselineNoiseHeight,
    source: 'split',
    isOverlapping: true,
  });
  const next = [...peaks];
  next.splice(idx, 1, left, right);
  return recomputeAreaPercentages(next);
}

export function mergeAdjacentPeaks(
  peaks: DetectedPeak[],
  peakIdA: string,
  peakIdB: string,
  processedPoints: SignalPoint[],
  baselinePoints: SignalPoint[],
  baselineNoiseHeight: number
): DetectedPeak[] {
  const sorted = [...peaks].sort((a, b) => a.startIdx - b.startIdx);
  const a = sorted.find((p) => p.id === peakIdA);
  const b = sorted.find((p) => p.id === peakIdB);
  if (!a || !b || a.id === b.id) return peaks;
  const startIdx = Math.min(a.startIdx, b.startIdx);
  const endIdx = Math.max(a.endIdx, b.endIdx);
  const merged = integratePeakRegion({
    id: `pk_m_${Date.now()}`,
    label: `${a.label}+${b.label}`,
    processedPoints,
    baselinePoints,
    startIdx,
    apexIdx: a.peakHeight >= b.peakHeight ? a.apexIdx : b.apexIdx,
    endIdx,
    baselineNoiseHeight,
    source: 'merged',
    isOverlapping: false,
  });
  const remaining = sorted.filter((p) => p.id !== a.id && p.id !== b.id);
  remaining.push(merged);
  remaining.sort((x, y) => x.startIdx - y.startIdx);
  return recomputeAreaPercentages(remaining);
}

// ---------------------------------------------------------------------------
// 7. Peak Parameter Calculations (Reusing Phase 1 formatting, zero substitution)
// ---------------------------------------------------------------------------

export function calculatePeakParameters(
  peaks: DetectedPeak[],
  holdUpTimeMin: number | null,
  baselineNoiseHeight: number,
  responseUnit = 'mAU'
): PeakParameterCalculation[] {
  const sorted = [...peaks].sort((a, b) => a.retentionTimeMin - b.retentionTimeMin);
  const out: PeakParameterCalculation[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    const tR = p.retentionTimeMin;
    const baseWarnings = p.isOverlapping ? ['Overlapping peak — verify boundaries manually.'] : [];

    // A. Retention time
    out.push({
      peakId: p.id,
      peakLabel: p.label,
      parameterKey: 'retention_time',
      parameterName: 'Retention Time (tR)',
      available: Number.isFinite(tR),
      value: tR,
      formattedValue: formatFixed(tR, 3),
      unit: 'min',
      convention: 'Peak apex',
      formula: 'tR = time at peak apex',
      inputsSummary: `apexIdx=${p.apexIdx}`,
      substitutedExpression: `t[${p.apexIdx}] = ${formatFixed(tR, 4)} min`,
      warnings: baseWarnings,
      status: 'CALCULATED',
    });

    // B. Peak height
    out.push({
      peakId: p.id,
      peakLabel: p.label,
      parameterKey: 'peak_height',
      parameterName: 'Peak Height (H)',
      available: Number.isFinite(p.peakHeight) && p.peakHeight >= 0,
      value: p.peakHeight,
      formattedValue: formatSigFigs(p.peakHeight, 5),
      unit: responseUnit,
      convention: 'Apex − Baseline',
      formula: 'H = y_apex − y_baseline',
      inputsSummary: `y_apex=${formatSigFigs(p.apexResponse, 5)}, y_base=${formatSigFigs(p.baselineAtApex, 5)}`,
      substitutedExpression: `${formatSigFigs(p.apexResponse, 5)} − ${formatSigFigs(p.baselineAtApex, 5)}`,
      warnings: baseWarnings,
      status: 'CALCULATED',
    });

    // C. Peak area
    out.push({
      peakId: p.id,
      peakLabel: p.label,
      parameterKey: 'peak_area',
      parameterName: 'Peak Area (Trapezoidal)',
      available: Number.isFinite(p.peakArea) && p.peakArea >= 0,
      value: p.peakArea,
      formattedValue: formatSigFigs(p.peakArea, 5),
      unit: `${responseUnit}·min`,
      convention: 'Trapezoidal rule above baseline',
      formula: 'Area = Σ 0.5(yᵢ + yᵢ₊₁)(tᵢ₊₁ − tᵢ)',
      inputsSummary: `[${formatFixed(p.startTimeMin, 3)}, ${formatFixed(p.endTimeMin, 3)}] min`,
      substitutedExpression: `${formatSigFigs(p.peakArea, 5)} (${formatFixed(p.areaPercent, 2)}% rel.)`,
      warnings: baseWarnings,
      status: p.isOverlapping ? 'UNCERTAIN' : 'CALCULATED',
    });

    // D. Theoretical Plates N (Baseline W) = 16 * (tR / W)^2
    if (p.widthBaselineMin !== null && p.widthBaselineMin > 0 && tR > 0) {
      const nBase = 16 * Math.pow(tR / p.widthBaselineMin, 2);
      out.push({
        peakId: p.id,
        peakLabel: p.label,
        parameterKey: 'plates_baseline',
        parameterName: 'Theoretical Plates (N, Baseline W)',
        available: true,
        value: nBase,
        formattedValue: Math.round(nBase).toLocaleString('en-US'),
        unit: 'plates',
        convention: 'baseline (W)',
        formula: 'N = 16 × (tR / W)²',
        inputsSummary: `tR=${formatFixed(tR, 3)} min, W=${formatFixed(p.widthBaselineMin, 4)} min`,
        substitutedExpression: `16 × (${formatFixed(tR, 3)} / ${formatFixed(p.widthBaselineMin, 4)})²`,
        warnings: baseWarnings,
        status: p.isAsymmetric || p.isOverlapping ? 'UNCERTAIN' : 'CALCULATED',
      });
    } else {
      out.push({
        peakId: p.id,
        peakLabel: p.label,
        parameterKey: 'plates_baseline',
        parameterName: 'Theoretical Plates (N, Baseline W)',
        available: false,
        value: null,
        formattedValue: 'N/A',
        unit: 'plates',
        convention: 'baseline (W)',
        formula: 'N = 16 × (tR / W)²',
        inputsSummary: 'Baseline width W missing or zero',
        substitutedExpression: '—',
        warnings: ['Baseline tangent width (W) is unavailable. W0.5 is never substituted into this formula.'],
        status: 'MISSING DATA',
      });
    }

    // E. Theoretical Plates N (Half-height W0.5) = 5.54 * (tR / W0.5)^2
    if (p.widthHalfHeightMin !== null && p.widthHalfHeightMin > 0 && tR > 0) {
      const nHalf = 5.54 * Math.pow(tR / p.widthHalfHeightMin, 2);
      out.push({
        peakId: p.id,
        peakLabel: p.label,
        parameterKey: 'plates_half_height',
        parameterName: 'Theoretical Plates (N, Half-Height W0.5)',
        available: true,
        value: nHalf,
        formattedValue: Math.round(nHalf).toLocaleString('en-US'),
        unit: 'plates',
        convention: 'half-height (W0.5)',
        formula: 'N = 5.54 × (tR / W0.5)²',
        inputsSummary: `tR=${formatFixed(tR, 3)} min, W0.5=${formatFixed(p.widthHalfHeightMin, 4)} min`,
        substitutedExpression: `5.54 × (${formatFixed(tR, 3)} / ${formatFixed(p.widthHalfHeightMin, 4)})²`,
        warnings: baseWarnings,
        status: p.isOverlapping ? 'UNCERTAIN' : 'CALCULATED',
      });
    } else {
      out.push({
        peakId: p.id,
        peakLabel: p.label,
        parameterKey: 'plates_half_height',
        parameterName: 'Theoretical Plates (N, Half-Height W0.5)',
        available: false,
        value: null,
        formattedValue: 'N/A',
        unit: 'plates',
        convention: 'half-height (W0.5)',
        formula: 'N = 5.54 × (tR / W0.5)²',
        inputsSummary: 'Half-height width W0.5 missing or zero',
        substitutedExpression: '—',
        warnings: ['W0.5 is missing. Baseline width (W) is never substituted.'],
        status: 'MISSING DATA',
      });
    }

    // F. Resolution vs previous peak (baseline & half-height kept separate)
    if (i > 0) {
      const prev = sorted[i - 1];
      if (
        prev.widthBaselineMin !== null &&
        p.widthBaselineMin !== null &&
        prev.widthBaselineMin + p.widthBaselineMin > 0 &&
        tR > prev.retentionTimeMin
      ) {
        const rsBase = (2 * (tR - prev.retentionTimeMin)) / (prev.widthBaselineMin + p.widthBaselineMin);
        out.push({
          peakId: p.id,
          peakLabel: `${prev.label}→${p.label}`,
          parameterKey: 'resolution_baseline',
          parameterName: 'Resolution (Rs, Baseline W)',
          available: true,
          value: rsBase,
          formattedValue: formatFixed(rsBase, 2),
          unit: '',
          convention: 'baseline (W)',
          formula: 'Rs = 2(tR2 − tR1) / (W1 + W2)',
          inputsSummary: `tR1=${formatFixed(prev.retentionTimeMin, 3)}, tR2=${formatFixed(tR, 3)}, W1=${formatFixed(prev.widthBaselineMin, 4)}, W2=${formatFixed(p.widthBaselineMin, 4)}`,
          substitutedExpression: `2 × (${formatFixed(tR, 3)} − ${formatFixed(prev.retentionTimeMin, 3)}) / (${formatFixed(prev.widthBaselineMin, 4)} + ${formatFixed(p.widthBaselineMin, 4)})`,
          warnings: baseWarnings,
          status: p.isOverlapping || prev.isOverlapping ? 'UNCERTAIN' : 'CALCULATED',
        });
      }
      if (
        prev.widthHalfHeightMin !== null &&
        p.widthHalfHeightMin !== null &&
        prev.widthHalfHeightMin + p.widthHalfHeightMin > 0 &&
        tR > prev.retentionTimeMin
      ) {
        const rsHalf = (1.18 * (tR - prev.retentionTimeMin)) / (prev.widthHalfHeightMin + p.widthHalfHeightMin);
        out.push({
          peakId: p.id,
          peakLabel: `${prev.label}→${p.label}`,
          parameterKey: 'resolution_half_height',
          parameterName: 'Resolution (Rs, Half-Height W0.5)',
          available: true,
          value: rsHalf,
          formattedValue: formatFixed(rsHalf, 2),
          unit: '',
          convention: 'half-height (W0.5)',
          formula: 'Rs = 1.18(tR2 − tR1) / (W0.5,1 + W0.5,2)',
          inputsSummary: `tR1=${formatFixed(prev.retentionTimeMin, 3)}, tR2=${formatFixed(tR, 3)}, W0.5_1=${formatFixed(prev.widthHalfHeightMin, 4)}, W0.5_2=${formatFixed(p.widthHalfHeightMin, 4)}`,
          substitutedExpression: `1.18 × (${formatFixed(tR, 3)} − ${formatFixed(prev.retentionTimeMin, 3)}) / (${formatFixed(prev.widthHalfHeightMin, 4)} + ${formatFixed(p.widthHalfHeightMin, 4)})`,
          warnings: baseWarnings,
          status: p.isOverlapping || prev.isOverlapping ? 'UNCERTAIN' : 'CALCULATED',
        });
      }
    }

    // G. Tailing Factor T = W0.05 / (2f)
    if (p.width5PctMin !== null && p.leadingEdge5PctMin !== null && p.leadingEdge5PctMin > 0) {
      const tail = p.width5PctMin / (2 * p.leadingEdge5PctMin);
      out.push({
        peakId: p.id,
        peakLabel: p.label,
        parameterKey: 'tailing_factor',
        parameterName: 'Tailing Factor (T)',
        available: true,
        value: tail,
        formattedValue: formatFixed(tail, 2),
        unit: '',
        convention: 'USP 5% height (W0.05 / 2f)',
        formula: 'T = W0.05 / (2f)',
        inputsSummary: `W0.05=${formatFixed(p.width5PctMin, 4)} min, f=${formatFixed(p.leadingEdge5PctMin, 4)} min`,
        substitutedExpression: `${formatFixed(p.width5PctMin, 4)} / (2 × ${formatFixed(p.leadingEdge5PctMin, 4)})`,
        warnings: baseWarnings,
        status: p.isOverlapping ? 'UNCERTAIN' : 'CALCULATED',
      });
    } else {
      out.push({
        peakId: p.id,
        peakLabel: p.label,
        parameterKey: 'tailing_factor',
        parameterName: 'Tailing Factor (T)',
        available: false,
        value: null,
        formattedValue: 'N/A',
        unit: '',
        convention: 'USP 5% height (W0.05 / 2f)',
        formula: 'T = W0.05 / (2f)',
        inputsSummary: 'W0.05 or f missing',
        substitutedExpression: '—',
        warnings: ['Tailing factor requires W0.05 and f at 5% height. Half-height width is never substituted.'],
        status: 'MISSING DATA',
      });
    }

    // H. Retention Factor k' = (tR - t0) / t0 (only if t0 > 0)
    if (holdUpTimeMin !== null && Number.isFinite(holdUpTimeMin) && holdUpTimeMin > 0) {
      if (tR >= holdUpTimeMin) {
        const k = (tR - holdUpTimeMin) / holdUpTimeMin;
        out.push({
          peakId: p.id,
          peakLabel: p.label,
          parameterKey: 'retention_factor',
          parameterName: "Retention Factor (k')",
          available: true,
          value: k,
          formattedValue: formatFixed(k, 2),
          unit: '',
          convention: 'hold-up time (t0)',
          formula: "k' = (tR − t0) / t0",
          inputsSummary: `tR=${formatFixed(tR, 3)}, t0=${formatFixed(holdUpTimeMin, 3)} min`,
          substitutedExpression: `(${formatFixed(tR, 3)} − ${formatFixed(holdUpTimeMin, 3)}) / ${formatFixed(holdUpTimeMin, 3)}`,
          warnings: baseWarnings,
          status: 'CALCULATED',
        });
      } else {
        out.push({
          peakId: p.id,
          peakLabel: p.label,
          parameterKey: 'retention_factor',
          parameterName: "Retention Factor (k')",
          available: false,
          value: null,
          formattedValue: 'N/A',
          unit: '',
          convention: 'hold-up time (t0)',
          formula: "k' = (tR − t0) / t0",
          inputsSummary: `tR=${formatFixed(tR, 3)} < t0=${formatFixed(holdUpTimeMin, 3)}`,
          substitutedExpression: '—',
          warnings: ['Peak elutes before the supplied hold-up time t0 (check unretained marker).'],
          status: 'INVALID',
        });
      }

      // I. Selectivity Factor α = k'2 / k'1
      if (i > 0) {
        const prev = sorted[i - 1];
        const k1 = (prev.retentionTimeMin - holdUpTimeMin) / holdUpTimeMin;
        const k2 = (tR - holdUpTimeMin) / holdUpTimeMin;
        if (k1 > 0 && k2 >= k1) {
          const alpha = k2 / k1;
          out.push({
            peakId: p.id,
            peakLabel: `${prev.label}→${p.label}`,
            parameterKey: 'selectivity',
            parameterName: 'Selectivity Factor (α)',
            available: true,
            value: alpha,
            formattedValue: formatFixed(alpha, 2),
            unit: '',
            convention: "ordered pair (k'2 / k'1)",
            formula: "α = k'2 / k'1",
            inputsSummary: `k'1=${formatFixed(k1, 3)}, k'2=${formatFixed(k2, 3)}`,
            substitutedExpression: `${formatFixed(k2, 3)} / ${formatFixed(k1, 3)}`,
            warnings: baseWarnings,
            status: 'CALCULATED',
          });
        }
      }
    }

    // Signal-to-Noise S/N
    if (baselineNoiseHeight > 0) {
      const sn = (2 * p.peakHeight) / baselineNoiseHeight;
      out.push({
        peakId: p.id,
        peakLabel: p.label,
        parameterKey: 'signal_to_noise',
        parameterName: 'Signal-to-Noise (S/N)',
        available: true,
        value: sn,
        formattedValue: formatFixed(sn, 1),
        unit: '',
        convention: 'USP <621> (2H / h)',
        formula: 'S/N = 2H / h',
        inputsSummary: `H=${formatSigFigs(p.peakHeight, 4)}, noise h=${formatSigFigs(baselineNoiseHeight, 4)}`,
        substitutedExpression: `(2 × ${formatSigFigs(p.peakHeight, 4)}) / ${formatSigFigs(baselineNoiseHeight, 4)}`,
        warnings: baseWarnings,
        status: 'CALCULATED',
      });
    }
  }

  return out;
}

/**
 * Textbook-formula direct verification helpers (used by Unit Tests & interactive parameter previews).
 */
export function computePlatesBaseline(tR: number, widthW: number): number | null {
  if (!Number.isFinite(tR) || !Number.isFinite(widthW) || tR <= 0 || widthW <= 0) return null;
  return 16 * Math.pow(tR / widthW, 2);
}

export function computePlatesHalfHeight(tR: number, widthHalf: number): number | null {
  if (!Number.isFinite(tR) || !Number.isFinite(widthHalf) || tR <= 0 || widthHalf <= 0) return null;
  return 5.54 * Math.pow(tR / widthHalf, 2);
}

export function computeResolutionBaseline(
  tR1: number,
  tR2: number,
  w1: number,
  w2: number
): number | null {
  if (
    ![tR1, tR2, w1, w2].every(Number.isFinite) ||
    tR2 <= tR1 ||
    w1 <= 0 ||
    w2 <= 0
  ) {
    return null;
  }
  return (2 * (tR2 - tR1)) / (w1 + w2);
}

// ---------------------------------------------------------------------------
// 8. Peak Identification & Optional RT Alignment (never definitive chemical ID)
// ---------------------------------------------------------------------------

export function identifyPeaksAgainstStandards(
  peaks: DetectedPeak[],
  standards: ChromatogramReferenceStandard[],
  referencePeakRtMin?: number | null
): ChromatogramPeakIdentification[] {
  return peaks.map((p) => {
    let bestStd: ChromatogramReferenceStandard | null = null;
    let bestDelta = Infinity;
    for (const std of standards) {
      const d = Math.abs(p.retentionTimeMin - std.expectedRtMin);
      if (d < bestDelta) {
        bestDelta = d;
        bestStd = std;
      }
    }
    const rrt =
      referencePeakRtMin && referencePeakRtMin > 0
        ? p.retentionTimeMin / referencePeakRtMin
        : null;

    if (!bestStd) {
      return {
        peakId: p.id,
        peakLabel: p.label,
        observedRtMin: p.retentionTimeMin,
        observedArea: p.peakArea,
        observedHeight: p.peakHeight,
        observedWidthMin: p.widthBaselineMin ?? p.widthHalfHeightMin,
        expectedStandardName: '—',
        expectedRtMin: null,
        toleranceMin: 0,
        rtDeltaMin: null,
        relativeRt: rrt,
        matchLabel: 'Unidentified peak',
        notes: 'No reference standard defined for comparison.',
      };
    }

    const delta = p.retentionTimeMin - bestStd.expectedRtMin;
    const withinTol = Math.abs(delta) <= bestStd.rtToleranceMin;
    const matchLabel = p.isOverlapping
      ? 'Manual review required'
      : withinTol
      ? 'Possible match'
      : 'Outside selected tolerance';

    return {
      peakId: p.id,
      peakLabel: p.label,
      observedRtMin: p.retentionTimeMin,
      observedArea: p.peakArea,
      observedHeight: p.peakHeight,
      observedWidthMin: p.widthBaselineMin ?? p.widthHalfHeightMin,
      expectedStandardName: bestStd.name,
      expectedRtMin: bestStd.expectedRtMin,
      toleranceMin: bestStd.rtToleranceMin,
      rtDeltaMin: delta,
      relativeRt: rrt,
      matchLabel,
      notes: withinTol
        ? `Retention time agrees within ±${bestStd.rtToleranceMin} min. Retention time alone does NOT prove definitive chemical identity — confirm orthogonally (PDA/MS/standard co-injection).`
        : `Differs from ${bestStd.name} by ${delta >= 0 ? '+' : ''}${formatFixed(delta, 3)} min (outside ±${bestStd.rtToleranceMin} min tolerance).`,
    };
  });
}

export function alignRetentionTimesShift(
  points: SignalPoint[],
  shiftMin: number
): SignalPoint[] {
  if (!Number.isFinite(shiftMin) || shiftMin === 0) return points.map((p) => ({ ...p }));
  return points.map((p) => ({ t: p.t + shiftMin, y: p.y }));
}

// ---------------------------------------------------------------------------
// 9. Deterministic Educational Practice Chromatogram Generator (clearly SIMULATED)
// ---------------------------------------------------------------------------

export type SimulatedChromatogramPreset =
  | 'single_peak'
  | 'multi_peak_std'
  | 'noisy_signal'
  | 'overlapping_peaks'
  | 'tailing_peak'
  | 'fronting_peak'
  | 'drift_baseline'
  | 'split_peak';

function emgPeak(t: number, center: number, sigma: number, height: number, tau: number): number {
  const z = (t - center) / sigma;
  if (Math.abs(tau) < 1e-4) {
    return height * Math.exp(-0.5 * z * z);
  }
  // Asymmetric bi-Gaussian approximation (tau > 0 = tailing, tau < 0 = fronting)
  const s = t >= center ? sigma * (1 + Math.max(0, tau)) : sigma * (1 + Math.max(0, -tau));
  const zz = (t - center) / Math.max(s, 0.005);
  return height * Math.exp(-0.5 * zz * zz);
}

/** Deterministic PRNG (Mulberry32) so tests and learning examples stay reproducible. */
function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateEducationalChromatogram(
  preset: SimulatedChromatogramPreset,
  seed = 42
): SignalPoint[] {
  const rng = seededRng(seed);
  const randNormal = () => {
    const u1 = Math.max(1e-7, rng());
    const u2 = rng();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  const n = 500;
  const maxT = 10.0;
  const pts: SignalPoint[] = [];

  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * maxT;
    let y = 0;
    let noiseAmp = 0.35;

    if (preset === 'single_peak') {
      y += emgPeak(t, 5.0, 0.125, 180, 0);
    } else if (preset === 'multi_peak_std') {
      y += 2.5 + 0.35 * t;
      y += emgPeak(t, 2.35, 0.09, 65, 0.05);
      y += emgPeak(t, 4.15, 0.11, 210, 0.12);
      y += emgPeak(t, 6.4, 0.13, 140, 0.08);
      y += emgPeak(t, 8.2, 0.15, 42, 0);
    } else if (preset === 'noisy_signal') {
      noiseAmp = 4.2;
      y += 10 + 0.4 * Math.sin(t * 0.6);
      y += emgPeak(t, 3.6, 0.12, 95, 0);
      y += emgPeak(t, 6.2, 0.14, 150, 0.05);
      y += emgPeak(t, 7.9, 0.11, 32, 0);
    } else if (preset === 'overlapping_peaks') {
      y += emgPeak(t, 4.85, 0.16, 145, 0);
      y += emgPeak(t, 5.22, 0.15, 120, 0);
    } else if (preset === 'tailing_peak') {
      y += emgPeak(t, 4.6, 0.11, 195, 1.85);
    } else if (preset === 'fronting_peak') {
      y += emgPeak(t, 4.6, 0.11, 195, -1.75);
    } else if (preset === 'drift_baseline') {
      y += 12 + 3.2 * t + 0.65 * Math.pow(t - 5, 2) - 4 * Math.sin(t * 0.5);
      y += emgPeak(t, 3.0, 0.11, 130, 0.1);
      y += emgPeak(t, 6.5, 0.14, 185, 0.15);
    } else if (preset === 'split_peak') {
      y += emgPeak(t, 4.92, 0.09, 140, 0);
      y += emgPeak(t, 5.14, 0.09, 132, 0);
    }

    y += randNormal() * noiseAmp;
    pts.push({ t: Number(t.toFixed(4)), y: Number(y.toFixed(4)) });
  }
  return pts;
}

/**
 * Downsamples signal points strictly for fast SVG rendering while preserving local min/max peaks.
 * Mathematical engines ALWAYS operate on full-resolution arrays.
 */
export function decimateForChart(points: SignalPoint[], maxPoints = 1200): SignalPoint[] {
  if (points.length <= maxPoints) return points;
  const bucketSize = Math.ceil(points.length / (maxPoints / 2));
  const out: SignalPoint[] = [];
  for (let i = 0; i < points.length; i += bucketSize) {
    const end = Math.min(points.length, i + bucketSize);
    let minPt = points[i];
    let maxPt = points[i];
    for (let j = i + 1; j < end; j++) {
      if (points[j].y < minPt.y) minPt = points[j];
      if (points[j].y > maxPt.y) maxPt = points[j];
    }
    if (minPt.t <= maxPt.t) {
      out.push(minPt);
      if (maxPt !== minPt) out.push(maxPt);
    } else {
      out.push(maxPt);
      if (maxPt !== minPt) out.push(minPt);
    }
  }
  return out;
}
