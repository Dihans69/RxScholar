import type {
  PharmaCalcCategory,
  PharmaCalcDefinition,
  PharmaCalcOutputMetric,
  PharmaCalcResult,
  PharmaCalcStep,
} from '../types/pharmaLab';

/**
 * Pure, deterministic Pharmaceutical Calculation Engine (Phase 1).
 *
 * Design guarantees:
 * - Zero silent intermediate rounding: all intermediate math runs in full IEEE-754 double precision.
 * - Explicit significant figures and rounding rules applied only at presentation time.
 * - Strict input validation: rejects NaN, Infinity, non-numeric strings, division by zero,
 *   negative physical quantities, and incompatible unit conversion pairs.
 * - Exact dissolution cumulative release correction for withdrawn & replaced sampling volume:
 *     Q_n = C_n * V_total + sum_{i=1}^{n-1} (C_i * V_sample)
 */

export function formatSigFigs(value: number, sigFigs: number): string {
  if (!Number.isFinite(value)) {
    throw new Error('Calculation produced a non-finite value.');
  }
  if (value === 0) return '0';
  const clamped = Math.max(1, Math.min(10, Math.floor(sigFigs)));
  const abs = Math.abs(value);
  if (abs >= 1e7 || abs < 1e-4) {
    return value.toExponential(clamped - 1);
  }
  const rounded = Number(value.toPrecision(clamped));
  // Preserve meaningful trailing precision without excessive floating noise
  const exp = Math.floor(Math.log10(Math.abs(rounded)));
  const decimals = Math.max(0, clamped - 1 - exp);
  return rounded.toFixed(Math.min(decimals, 8));
}

export function formatFixed(value: number, decimals: number): string {
  if (!Number.isFinite(value)) {
    throw new Error('Calculation produced a non-finite value.');
  }
  const factor = Math.pow(10, decimals);
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return (Object.is(rounded, -0) ? 0 : rounded).toFixed(decimals);
}

function parseFiniteNumber(
  raw: string | number | undefined | null,
  label: string,
  opts: { allowZero?: boolean; allowNegative?: boolean; min?: number; max?: number } = {}
): number {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    throw new Error(`Missing required input: "${label}".`);
  }
  const str = String(raw).trim();
  // Reject values with trailing junk like "12abc"
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(str)) {
    throw new Error(`Invalid numeric value for "${label}": "${str}".`);
  }
  const num = Number(str);
  if (!Number.isFinite(num)) {
    throw new Error(`"${label}" must be a finite number.`);
  }
  if (!opts.allowNegative && num < 0) {
    throw new Error(`"${label}" cannot be negative (received ${num}).`);
  }
  if (!opts.allowZero && num === 0) {
    throw new Error(`"${label}" must be greater than zero (division by zero or non-physical zero prevented).`);
  }
  if (opts.min !== undefined && num < opts.min) {
    throw new Error(`"${label}" must be >= ${opts.min} (received ${num}).`);
  }
  if (opts.max !== undefined && num > opts.max) {
    throw new Error(`"${label}" must be <= ${opts.max} (received ${num}).`);
  }
  return num;
}

function parseNumberSeries(raw: string | number | undefined, label: string, minCount = 2): number[] {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    throw new Error(`Missing required data series: "${label}".`);
  }
  const tokens = String(raw)
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length < minCount) {
    throw new Error(`"${label}" requires at least ${minCount} numeric values (received ${tokens.length}).`);
  }
  return tokens.map((tok, i) =>
    parseFiniteNumber(tok, `${label}[${i + 1}]`, { allowZero: true, allowNegative: true })
  );
}

// ---------------------------------------------------------------------------
// Unit Conversion Table (Explicit, strictly categorized to block cross-dimension conversions)
// ---------------------------------------------------------------------------
export type ConversionDimension =
  | 'weight'
  | 'volume'
  | 'temperature'
  | 'pressure'
  | 'concentration'
  | 'time'
  | 'flow-rate';

interface UnitFactor {
  label: string;
  dimension: ConversionDimension;
  toBase: (v: number) => number;
  fromBase: (v: number) => number;
  baseSymbol: string;
}

export const UNIT_CONVERSION_TABLE: Record<string, UnitFactor> = {
  // Weight (base: g)
  kg: { label: 'Kilogram (kg)', dimension: 'weight', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3, baseSymbol: 'g' },
  g: { label: 'Gram (g)', dimension: 'weight', toBase: (v) => v, fromBase: (v) => v, baseSymbol: 'g' },
  mg: { label: 'Milligram (mg)', dimension: 'weight', toBase: (v) => v * 1e-3, fromBase: (v) => v * 1e3, baseSymbol: 'g' },
  ug: { label: 'Microgram (µg)', dimension: 'weight', toBase: (v) => v * 1e-6, fromBase: (v) => v * 1e6, baseSymbol: 'g' },
  ng: { label: 'Nanogram (ng)', dimension: 'weight', toBase: (v) => v * 1e-9, fromBase: (v) => v * 1e9, baseSymbol: 'g' },
  lb: { label: 'Pound (lb)', dimension: 'weight', toBase: (v) => v * 453.59237, fromBase: (v) => v / 453.59237, baseSymbol: 'g' },
  oz: { label: 'Ounce (oz)', dimension: 'weight', toBase: (v) => v * 28.349523125, fromBase: (v) => v / 28.349523125, baseSymbol: 'g' },

  // Volume (base: L)
  L: { label: 'Liter (L)', dimension: 'volume', toBase: (v) => v, fromBase: (v) => v, baseSymbol: 'L' },
  mL: { label: 'Milliliter (mL)', dimension: 'volume', toBase: (v) => v * 1e-3, fromBase: (v) => v * 1e3, baseSymbol: 'L' },
  uL: { label: 'Microliter (µL)', dimension: 'volume', toBase: (v) => v * 1e-6, fromBase: (v) => v * 1e6, baseSymbol: 'L' },
  nL: { label: 'Nanoliter (nL)', dimension: 'volume', toBase: (v) => v * 1e-9, fromBase: (v) => v * 1e9, baseSymbol: 'L' },
  m3: { label: 'Cubic Meter (m³)', dimension: 'volume', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3, baseSymbol: 'L' },

  // Temperature (base: K)
  C: { label: 'Celsius (°C)', dimension: 'temperature', toBase: (v) => v + 273.15, fromBase: (v) => v - 273.15, baseSymbol: 'K' },
  F: { label: 'Fahrenheit (°F)', dimension: 'temperature', toBase: (v) => ((v - 32) * 5) / 9 + 273.15, fromBase: (v) => ((v - 273.15) * 9) / 5 + 32, baseSymbol: 'K' },
  K: { label: 'Kelvin (K)', dimension: 'temperature', toBase: (v) => v, fromBase: (v) => v, baseSymbol: 'K' },

  // Pressure (base: Pa)
  Pa: { label: 'Pascal (Pa)', dimension: 'pressure', toBase: (v) => v, fromBase: (v) => v, baseSymbol: 'Pa' },
  kPa: { label: 'Kilopascal (kPa)', dimension: 'pressure', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3, baseSymbol: 'Pa' },
  MPa: { label: 'Megapascal (MPa)', dimension: 'pressure', toBase: (v) => v * 1e6, fromBase: (v) => v / 1e6, baseSymbol: 'Pa' },
  bar: { label: 'Bar (bar)', dimension: 'pressure', toBase: (v) => v * 1e5, fromBase: (v) => v / 1e5, baseSymbol: 'Pa' },
  psi: { label: 'psi (lb/in²)', dimension: 'pressure', toBase: (v) => v * 6894.757293168, fromBase: (v) => v / 6894.757293168, baseSymbol: 'Pa' },
  atm: { label: 'Atmosphere (atm)', dimension: 'pressure', toBase: (v) => v * 101325, fromBase: (v) => v / 101325, baseSymbol: 'Pa' },
  mmHg: { label: 'mmHg (Torr)', dimension: 'pressure', toBase: (v) => v * 133.322387415, fromBase: (v) => v / 133.322387415, baseSymbol: 'Pa' },

  // Concentration (aqueous mass/volume, base: mg/L == ppm)
  pct_wv: { label: '% w/v (g/100 mL)', dimension: 'concentration', toBase: (v) => v * 1e4, fromBase: (v) => v / 1e4, baseSymbol: 'mg/L' },
  g_L: { label: 'g/L (mg/mL)', dimension: 'concentration', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3, baseSymbol: 'mg/L' },
  mg_mL: { label: 'mg/mL', dimension: 'concentration', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3, baseSymbol: 'mg/L' },
  mg_L: { label: 'mg/L (µg/mL, ppm)', dimension: 'concentration', toBase: (v) => v, fromBase: (v) => v, baseSymbol: 'mg/L' },
  ug_mL: { label: 'µg/mL (ppm)', dimension: 'concentration', toBase: (v) => v, fromBase: (v) => v, baseSymbol: 'mg/L' },
  ppm: { label: 'ppm (aqueous mg/L)', dimension: 'concentration', toBase: (v) => v, fromBase: (v) => v, baseSymbol: 'mg/L' },
  ug_L: { label: 'µg/L (ng/mL, ppb)', dimension: 'concentration', toBase: (v) => v * 1e-3, fromBase: (v) => v * 1e3, baseSymbol: 'mg/L' },
  ng_mL: { label: 'ng/mL (ppb)', dimension: 'concentration', toBase: (v) => v * 1e-3, fromBase: (v) => v * 1e3, baseSymbol: 'mg/L' },
  ppb: { label: 'ppb (aqueous µg/L)', dimension: 'concentration', toBase: (v) => v * 1e-3, fromBase: (v) => v * 1e3, baseSymbol: 'mg/L' },

  // Time (base: s)
  s: { label: 'Seconds (s)', dimension: 'time', toBase: (v) => v, fromBase: (v) => v, baseSymbol: 's' },
  min: { label: 'Minutes (min)', dimension: 'time', toBase: (v) => v * 60, fromBase: (v) => v / 60, baseSymbol: 's' },
  h: { label: 'Hours (h)', dimension: 'time', toBase: (v) => v * 3600, fromBase: (v) => v / 3600, baseSymbol: 's' },
  day: { label: 'Days (d)', dimension: 'time', toBase: (v) => v * 86400, fromBase: (v) => v / 86400, baseSymbol: 's' },

  // Flow rate (base: mL/min)
  mL_min: { label: 'mL/min', dimension: 'flow-rate', toBase: (v) => v, fromBase: (v) => v, baseSymbol: 'mL/min' },
  uL_min: { label: 'µL/min', dimension: 'flow-rate', toBase: (v) => v * 1e-3, fromBase: (v) => v * 1e3, baseSymbol: 'mL/min' },
  mL_h: { label: 'mL/h', dimension: 'flow-rate', toBase: (v) => v / 60, fromBase: (v) => v * 60, baseSymbol: 'mL/min' },
  L_min: { label: 'L/min', dimension: 'flow-rate', toBase: (v) => v * 1e3, fromBase: (v) => v / 1e3, baseSymbol: 'mL/min' },
  L_h: { label: 'L/h', dimension: 'flow-rate', toBase: (v) => (v * 1e3) / 60, fromBase: (v) => (v * 60) / 1e3, baseSymbol: 'mL/min' },
};

const unitOptionsFor = (dim: ConversionDimension) =>
  Object.entries(UNIT_CONVERSION_TABLE)
    .filter(([, meta]) => meta.dimension === dim)
    .map(([value, meta]) => ({ value, label: meta.label }));

const ALL_UNIT_OPTIONS = Object.entries(UNIT_CONVERSION_TABLE).map(([value, meta]) => ({
  value,
  label: `${meta.dimension.toUpperCase()} — ${meta.label}`,
}));

// Helper to compute sample statistics cleanly in full precision
export function computeSampleStats(values: number[]) {
  const n = values.length;
  if (n === 0) throw new Error('Data series cannot be empty.');
  const sum = values.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const sorted = [...values].sort((a, b) => a - b);
  const median = n % 2 === 0 ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2 : sorted[Math.floor(n / 2)];
  const variance = n > 1 ? values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1) : 0;
  const sd = Math.sqrt(variance);
  const se = n > 0 ? sd / Math.sqrt(n) : 0;
  const rsd = mean !== 0 ? (sd / Math.abs(mean)) * 100 : null;
  return { n, sum, mean, median, min, max, variance, sd, se, rsd };
}

export function computeLinearRegression(xs: number[], ys: number[]) {
  if (xs.length !== ys.length) {
    throw new Error(`X series length (${xs.length}) must match Y series length (${ys.length}).`);
  }
  const n = xs.length;
  if (n < 2) throw new Error('Linear regression requires at least 2 (x, y) data pairs.');
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }
  if (sxx === 0) {
    throw new Error('All X values are identical; slope is undefined (division by zero).');
  }
  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  const r2 = syy === 0 ? 1 : (sxy * sxy) / (sxx * syy);
  const r = Math.sqrt(Math.max(0, Math.min(1, r2))) * Math.sign(sxy || 1);
  let sse = 0;
  for (let i = 0; i < n; i++) {
    const pred = slope * xs[i] + intercept;
    sse += (ys[i] - pred) ** 2;
  }
  const residualSD = n > 2 ? Math.sqrt(sse / (n - 2)) : 0;
  const lod = Math.abs(slope) > 0 && n > 2 ? (3.3 * residualSD) / Math.abs(slope) : null;
  const loq = Math.abs(slope) > 0 && n > 2 ? (10 * residualSD) / Math.abs(slope) : null;
  return { n, meanX, meanY, slope, intercept, r, r2, sse, residualSD, lod, loq };
}

// ---------------------------------------------------------------------------
// Calculator Registry (Categories A–E)
// ---------------------------------------------------------------------------
export const PHARMA_CALC_DEFINITIONS: PharmaCalcDefinition[] = [
  // A. Concentration
  {
    id: 'molarity',
    category: 'concentration',
    title: 'Molarity (M)',
    shortDescription: 'Calculate molar concentration (mol/L) from solute mass, molecular weight, and solution volume.',
    formulaDisplay: 'M = (mass_g / MW) / Volume_L',
    roundingRule: 'Round final output to 4 significant figures; keep full precision during intermediate division.',
    significantFigures: 4,
    fields: [
      { key: 'mass', label: 'Solute Mass', type: 'number', unit: 'g', required: true, min: 0, step: 'any', placeholder: 'e.g. 5.844' },
      {
        key: 'massUnit',
        label: 'Mass Unit',
        type: 'select',
        defaultValue: 'g',
        options: unitOptionsFor('weight'),
      },
      { key: 'molecularWeight', label: 'Molecular Weight (MW)', type: 'number', unit: 'g/mol', required: true, min: 0, step: 'any', placeholder: 'e.g. 58.44' },
      { key: 'volume', label: 'Solution Volume', type: 'number', unit: 'L', required: true, min: 0, step: 'any', placeholder: 'e.g. 1.0' },
      {
        key: 'volumeUnit',
        label: 'Volume Unit',
        type: 'select',
        defaultValue: 'L',
        options: unitOptionsFor('volume'),
      },
    ],
    exampleInputs: { mass: 5.844, massUnit: 'g', molecularWeight: 58.44, volume: 1, volumeUnit: 'L' },
  },
  {
    id: 'normality',
    category: 'concentration',
    title: 'Normality (N)',
    shortDescription: 'Calculate equivalent concentration (eq/L) using molecular weight and equivalence factor (n-factor).',
    formulaDisplay: 'N = (mass_g / (MW / n)) / Volume_L = M × n',
    roundingRule: 'Round final output to 4 significant figures.',
    significantFigures: 4,
    fields: [
      { key: 'mass', label: 'Solute Mass', type: 'number', unit: 'g', required: true, min: 0, step: 'any', placeholder: 'e.g. 4.904' },
      { key: 'molecularWeight', label: 'Molecular Weight (MW)', type: 'number', unit: 'g/mol', required: true, min: 0, step: 'any', placeholder: 'e.g. 98.08' },
      { key: 'nFactor', label: 'Equivalence Factor (n-factor)', type: 'number', unit: 'eq/mol', required: true, min: 0, step: 'any', placeholder: 'e.g. 2 for H2SO4' },
      { key: 'volumeL', label: 'Final Volume', type: 'number', unit: 'L', required: true, min: 0, step: 'any', placeholder: 'e.g. 1' },
    ],
    exampleInputs: { mass: 4.904, molecularWeight: 98.08, nFactor: 2, volumeL: 1 },
  },
  {
    id: 'percentage-solution',
    category: 'concentration',
    title: 'Percentage Solutions (% w/v, % w/w, % v/v)',
    shortDescription: 'Compute pharmaceutical percentage concentration across w/v, w/w, and v/v conventions.',
    formulaDisplay: '% = (Solute Amount / Total Solution Amount) × 100',
    roundingRule: 'Round final percentage to 3 decimal places / 4 significant figures.',
    significantFigures: 4,
    fields: [
      {
        key: 'mode',
        label: 'Convention',
        type: 'select',
        defaultValue: 'wv',
        options: [
          { value: 'wv', label: '% w/v (g solute per 100 mL solution)' },
          { value: 'ww', label: '% w/w (g solute per 100 g mixture)' },
          { value: 'vv', label: '% v/v (mL solute per 100 mL solution)' },
        ],
      },
      { key: 'soluteAmount', label: 'Solute Amount (g for w/v or w/w; mL for v/v)', type: 'number', required: true, min: 0, step: 'any', placeholder: 'e.g. 0.9' },
      { key: 'solutionAmount', label: 'Total Solution Amount (mL for w/v or v/v; g for w/w)', type: 'number', required: true, min: 0, step: 'any', placeholder: 'e.g. 100' },
    ],
    exampleInputs: { mode: 'wv', soluteAmount: 0.9, solutionAmount: 100 },
  },
  {
    id: 'ppm-ppb',
    category: 'concentration',
    title: 'Trace Concentration (ppm & ppb)',
    shortDescription: 'Compute parts per million (mg/L or µg/mL) and parts per billion (µg/L or ng/mL) for dilute solutions.',
    formulaDisplay: 'ppm = mg_solute / L_solution;  ppb = µg_solute / L_solution = ppm × 1000',
    roundingRule: 'Round final output to 4 significant figures.',
    significantFigures: 4,
    fields: [
      { key: 'soluteMassMg', label: 'Solute Mass', type: 'number', unit: 'mg', required: true, min: 0, step: 'any', placeholder: 'e.g. 10' },
      { key: 'solutionVolumeL', label: 'Total Solution Volume', type: 'number', unit: 'L', required: true, min: 0, step: 'any', placeholder: 'e.g. 1' },
    ],
    exampleInputs: { soluteMassMg: 10, solutionVolumeL: 1 },
  },
  {
    id: 'dilution-c1v1',
    category: 'concentration',
    title: 'Dilution Equation (C₁V₁ = C₂V₂)',
    shortDescription: 'Solve for stock volume (V₁) or final concentration (C₂) using conservation of mass during dilution.',
    formulaDisplay: 'C₁V₁ = C₂V₂',
    roundingRule: 'Round final output to 4 significant figures. Add solvent = V₂ − V₁.',
    significantFigures: 4,
    fields: [
      {
        key: 'solveFor',
        label: 'Solve For',
        type: 'select',
        defaultValue: 'v1',
        options: [
          { value: 'v1', label: 'Required Stock Volume (V₁)' },
          { value: 'c2', label: 'Final Concentration (C₂)' },
        ],
      },
      { key: 'c1', label: 'Stock Concentration (C₁)', type: 'number', unit: 'same unit as C₂', required: true, min: 0, step: 'any', placeholder: 'e.g. 1000' },
      { key: 'v1', label: 'Stock Volume (V₁) — used when solving for C₂', type: 'number', unit: 'mL', required: false, min: 0, step: 'any', placeholder: 'e.g. 5' },
      { key: 'c2', label: 'Target Concentration (C₂) — used when solving for V₁', type: 'number', unit: 'same unit as C₁', required: false, min: 0, step: 'any', placeholder: 'e.g. 25' },
      { key: 'v2', label: 'Final Total Volume (V₂)', type: 'number', unit: 'mL', required: true, min: 0, step: 'any', placeholder: 'e.g. 100' },
    ],
    exampleInputs: { solveFor: 'v1', c1: 1000, c2: 25, v2: 100 },
  },
  {
    id: 'stock-solution',
    category: 'concentration',
    title: 'Stock Solution Preparation (Potency Corrected)',
    shortDescription: 'Calculate exact reference standard mass to weigh accounting for assay purity/potency and salt factor.',
    formulaDisplay: 'm_weigh (mg) = (C_target_mg_mL × V_mL) / ((Purity_% / 100) × SaltFactor)',
    roundingRule: 'Round mass to weigh to 2 decimal places (analytical balance resolution ±0.01 mg).',
    significantFigures: 5,
    fields: [
      { key: 'targetConcMgMl', label: 'Target Stock Concentration', type: 'number', unit: 'mg/mL', required: true, min: 0, step: 'any', placeholder: 'e.g. 1.0' },
      { key: 'volumeMl', label: 'Volumetric Flask Volume', type: 'number', unit: 'mL', required: true, min: 0, step: 'any', placeholder: 'e.g. 100' },
      { key: 'purityPercent', label: 'Standard Potency / Purity', type: 'number', unit: '%', required: true, min: 0, defaultValue: 99.5, step: 'any' },
      { key: 'saltFactor', label: 'Salt-to-Base Ratio (1.0 if free acid/base)', type: 'number', required: true, min: 0, defaultValue: 1.0, step: 'any' },
    ],
    exampleInputs: { targetConcMgMl: 1.0, volumeMl: 100, purityPercent: 99.5, saltFactor: 1.0 },
  },
  {
    id: 'working-standard',
    category: 'concentration',
    title: 'Working Standard Preparation',
    shortDescription: 'Calculate serial or single-step aliquot volume from a stock solution to reach a working standard concentration.',
    formulaDisplay: 'Aliquot_mL = (C_working_ug_mL × V_final_mL) / (C_stock_mg_mL × 1000)',
    roundingRule: 'Round pipette aliquot to 3 decimal places (µL resolution).',
    significantFigures: 4,
    fields: [
      { key: 'stockConcMgMl', label: 'Stock Concentration', type: 'number', unit: 'mg/mL', required: true, min: 0, step: 'any', placeholder: 'e.g. 1.0' },
      { key: 'workingConcUgMl', label: 'Target Working Concentration', type: 'number', unit: 'µg/mL', required: true, min: 0, step: 'any', placeholder: 'e.g. 20' },
      { key: 'finalVolumeMl', label: 'Final Flask Volume', type: 'number', unit: 'mL', required: true, min: 0, step: 'any', placeholder: 'e.g. 50' },
    ],
    exampleInputs: { stockConcMgMl: 1.0, workingConcUgMl: 20, finalVolumeMl: 50 },
  },

  // B. Analytical
  {
    id: 'assay-percent',
    category: 'analytical',
    title: 'Assay % (External Standard Method)',
    shortDescription: 'Calculate percentage label claim using sample vs. reference standard response, weights, dilutions, and potency.',
    formulaDisplay: 'Assay % = (R_spl / R_std) × (W_std / V_std) × (V_spl / W_spl) × (AvgWt / LabelClaim) × P_std',
    roundingRule: 'Report final pharmaceutical assay to 2 decimal places (USP/IP convention).',
    significantFigures: 4,
    fields: [
      { key: 'sampleResponse', label: 'Sample Peak Area / Absorbance', type: 'number', required: true, min: 0, step: 'any', placeholder: 'e.g. 492000' },
      { key: 'stdResponse', label: 'Standard Peak Area / Absorbance', type: 'number', required: true, min: 0, step: 'any', placeholder: 'e.g. 500000' },
      { key: 'stdConcUgMl', label: 'Standard Concentration (C_std)', type: 'number', unit: 'µg/mL', required: true, min: 0, step: 'any', placeholder: 'e.g. 100' },
      { key: 'sampleConcNominalUgMl', label: 'Nominal Sample Concentration (C_spl)', type: 'number', unit: 'µg/mL', required: true, min: 0, step: 'any', placeholder: 'e.g. 100' },
      { key: 'stdPotencyPercent', label: 'Standard Potency (P_std)', type: 'number', unit: '%', required: true, min: 0, defaultValue: 99.8, step: 'any' },
    ],
    exampleInputs: { sampleResponse: 492000, stdResponse: 500000, stdConcUgMl: 100, sampleConcNominalUgMl: 100, stdPotencyPercent: 99.8 },
  },
  {
    id: 'purity-percent',
    category: 'analytical',
    title: '% Purity (Mass Balance / Assay)',
    shortDescription: 'Determine percentage purity from measured pure analyte mass versus total sample mass weighed.',
    formulaDisplay: '% Purity = (Pure Mass / Total Sample Mass) × 100',
    roundingRule: 'Report purity to 2 decimal places.',
    significantFigures: 4,
    fields: [
      { key: 'pureMass', label: 'Measured Pure Analyte Mass', type: 'number', unit: 'mg', required: true, min: 0, step: 'any', placeholder: 'e.g. 98.4' },
      { key: 'sampleMass', label: 'Total Sample Mass Weighed', type: 'number', unit: 'mg', required: true, min: 0, step: 'any', placeholder: 'e.g. 100' },
    ],
    exampleInputs: { pureMass: 98.4, sampleMass: 100 },
  },
  {
    id: 'recovery-accuracy',
    category: 'analytical',
    title: '% Recovery & Accuracy (Bias)',
    shortDescription: 'Evaluate ICH Q2(R2) method accuracy by comparing measured spiked recovery against true added amount.',
    formulaDisplay: '% Recovery = ((Measured − Baseline) / Added) × 100;  % Bias = % Recovery − 100',
    roundingRule: 'Report recovery and bias to 2 decimal places.',
    significantFigures: 4,
    fields: [
      { key: 'measuredAmount', label: 'Measured Total Amount', type: 'number', unit: 'mg', required: true, min: 0, step: 'any', placeholder: 'e.g. 149.2' },
      { key: 'baselineAmount', label: 'Baseline / Unspiked Amount (0 for placebo spike)', type: 'number', unit: 'mg', required: true, min: 0, defaultValue: 0, step: 'any' },
      { key: 'addedAmount', label: 'Known Spiked / True Amount Added', type: 'number', unit: 'mg', required: true, min: 0, step: 'any', placeholder: 'e.g. 150.0' },
    ],
    exampleInputs: { measuredAmount: 149.2, baselineAmount: 0, addedAmount: 150.0 },
  },
  {
    id: 'precision-stats',
    category: 'analytical',
    title: 'Precision Statistics (Mean, SD, Variance, SE, %RSD)',
    shortDescription: 'Compute descriptive dispersion metrics from replicate analytical measurements (ICH Q2 repeatability).',
    formulaDisplay: 'SD = √[Σ(xᵢ − x̄)² / (n−1)];  SE = SD / √n;  %RSD = (SD / |x̄|) × 100',
    roundingRule: 'Report Mean, SD, SE to 4 sig figs and %RSD to 2 decimal places.',
    significantFigures: 4,
    fields: [
      {
        key: 'values',
        label: 'Replicate Measurements (comma or space separated)',
        type: 'textarea',
        required: true,
        placeholder: 'e.g. 99.8, 100.2, 99.6, 100.1, 99.9, 100.0',
      },
      { key: 'rsdLimit', label: 'Acceptance Criterion Max %RSD (optional)', type: 'number', unit: '%', defaultValue: 2.0, min: 0, step: 'any' },
    ],
    exampleInputs: { values: '99.8, 100.2, 99.6, 100.1, 99.9, 100.0', rsdLimit: 2.0 },
  },
  {
    id: 'calibration-regression',
    category: 'analytical',
    title: 'Calibration Curve, Regression, LOD & LOQ',
    shortDescription: 'Ordinary least-squares regression (slope, intercept, R²), residual SD, and ICH Q2(R2) LOD/LOQ estimates.',
    formulaDisplay: 'y = mx + b;  LOD = 3.3σ / |S|;  LOQ = 10σ / |S|',
    roundingRule: 'Report slope/intercept/LOD/LOQ to 4 significant figures; R² to 5 decimal places.',
    significantFigures: 4,
    fields: [
      { key: 'xValues', label: 'Concentrations (X series)', type: 'textarea', required: true, placeholder: 'e.g. 5, 10, 20, 40, 60' },
      { key: 'yValues', label: 'Responses / Peak Areas (Y series)', type: 'textarea', required: true, placeholder: 'e.g. 10200, 20100, 40350, 79800, 120100' },
      { key: 'unknownResponse', label: 'Unknown Sample Response (optional — back-calculate X)', type: 'number', required: false, step: 'any', placeholder: 'e.g. 50000' },
    ],
    exampleInputs: { xValues: '5, 10, 20, 40, 60', yValues: '10200, 20100, 40350, 79800, 120100', unknownResponse: 50000 },
  },
  {
    id: 'lod-loq-direct',
    category: 'analytical',
    title: 'LOD & LOQ (Direct ICH Q2(R2) Formula)',
    shortDescription: 'Calculate Limits of Detection and Quantitation directly from response standard deviation (σ) and slope (S).',
    formulaDisplay: 'LOD = 3.3 × (σ / |S|);  LOQ = 10 × (σ / |S|)',
    roundingRule: 'Report LOD and LOQ to 4 significant figures.',
    significantFigures: 4,
    fields: [
      { key: 'sigma', label: 'Standard Deviation of Response (σ)', type: 'number', required: true, min: 0, step: 'any', placeholder: 'e.g. 120' },
      { key: 'slope', label: 'Calibration Curve Slope (S)', type: 'number', required: true, step: 'any', placeholder: 'e.g. 2000' },
      { key: 'unit', label: 'Concentration Unit', type: 'text', defaultValue: 'µg/mL', placeholder: 'µg/mL' },
    ],
    exampleInputs: { sigma: 120, slope: 2000, unit: 'µg/mL' },
  },

  // C. Dissolution
  {
    id: 'dissolution-single',
    category: 'dissolution',
    title: '% Drug Release (Single Time Point)',
    shortDescription: 'Calculate percentage of labeled drug dissolved at a single sampling time point before cumulative replacement.',
    formulaDisplay: '% Release = (C_sample_mg_mL × V_medium_mL / LabelClaim_mg) × 100',
    roundingRule: 'Report % drug release to 2 decimal places.',
    significantFigures: 4,
    fields: [
      { key: 'concMgMl', label: 'Measured Concentration in Vessel (C)', type: 'number', unit: 'mg/mL', required: true, min: 0, step: 'any', placeholder: 'e.g. 0.48' },
      { key: 'mediumVolumeMl', label: 'Dissolution Medium Volume (V)', type: 'number', unit: 'mL', required: true, min: 0, step: 'any', placeholder: 'e.g. 900' },
      { key: 'labelClaimMg', label: 'Dosage Unit Label Claim', type: 'number', unit: 'mg', required: true, min: 0, step: 'any', placeholder: 'e.g. 500' },
    ],
    exampleInputs: { concMgMl: 0.48, mediumVolumeMl: 900, labelClaimMg: 500 },
  },
  {
    id: 'dissolution-cumulative',
    category: 'dissolution',
    title: 'Cumulative % Drug Release (Exact Volume Replacement Correction)',
    shortDescription: 'Computes the exact corrected dissolution profile accounting for drug removed in every prior withdrawn & replaced aliquot.',
    formulaDisplay: 'Qₙ = Cₙ·V_total + Σᵢ₌₁ⁿ⁻¹ (Cᵢ·V_sample);   %Qₙ = (Qₙ / LabelClaim) × 100',
    roundingRule: 'Full double precision summed across all prior aliquots; final % displayed to 2 decimal places.',
    significantFigures: 4,
    fields: [
      { key: 'timesMin', label: 'Sampling Time Points (min)', type: 'text', required: true, placeholder: 'e.g. 5, 10, 15, 30, 45, 60' },
      { key: 'concentrationsUgMl', label: 'Corrected Vessel Concentrations Cᵢ (µg/mL)', type: 'textarea', required: true, placeholder: 'e.g. 120, 240, 340, 460, 510, 535' },
      { key: 'totalVolumeMl', label: 'Total Vessel Medium Volume (V_total)', type: 'number', unit: 'mL', required: true, min: 0, defaultValue: 900, step: 'any' },
      { key: 'sampleVolumeMl', label: 'Withdrawn & Replaced Aliquot Volume (V_sample)', type: 'number', unit: 'mL', required: true, min: 0, defaultValue: 10, step: 'any' },
      { key: 'labelClaimMg', label: 'Dosage Form Label Claim', type: 'number', unit: 'mg', required: true, min: 0, defaultValue: 500, step: 'any' },
    ],
    exampleInputs: {
      timesMin: '5, 10, 15, 30, 45, 60',
      concentrationsUgMl: '120, 240, 340, 460, 510, 535',
      totalVolumeMl: 900,
      sampleVolumeMl: 10,
      labelClaimMg: 500,
    },
  },
  {
    id: 'dissolution-f2',
    category: 'dissolution',
    title: 'Similarity Factor (f₂)',
    shortDescription: 'FDA/EMA profile comparison metric between Reference (Rₜ) and Test (Tₜ) dissolution curves.',
    formulaDisplay: 'f₂ = 50 · log₁₀([1 + (1/n) · Σ(Rₜ − Tₜ)²]⁻⁰·⁵ × 100)',
    roundingRule: 'Report f₂ to 2 decimal places. Profiles are considered similar when 50 ≤ f₂ ≤ 100.',
    significantFigures: 4,
    fields: [
      { key: 'referencePercent', label: 'Reference Profile % Release (Rₜ)', type: 'textarea', required: true, placeholder: 'e.g. 22, 45, 68, 84, 92' },
      { key: 'testPercent', label: 'Test Profile % Release (Tₜ)', type: 'textarea', required: true, placeholder: 'e.g. 20, 43, 66, 82, 90' },
    ],
    exampleInputs: { referencePercent: '22, 45, 68, 84, 92', testPercent: '20, 43, 66, 82, 90' },
  },

  // D. Formulation
  {
    id: 'formulation-percent-comp',
    category: 'formulation',
    title: '% Composition of Ingredient',
    shortDescription: 'Determine percentage weight/weight composition of an ingredient within a total dosage unit or batch formula.',
    formulaDisplay: '% Composition = (Ingredient Mass / Total Formula Mass) × 100',
    roundingRule: 'Round percentage to 2 decimal places.',
    significantFigures: 4,
    fields: [
      { key: 'ingredientMass', label: 'Ingredient Mass', type: 'number', unit: 'mg or g', required: true, min: 0, step: 'any', placeholder: 'e.g. 250' },
      { key: 'totalMass', label: 'Total Unit / Batch Mass', type: 'number', unit: 'same unit', required: true, min: 0, step: 'any', placeholder: 'e.g. 500' },
    ],
    exampleInputs: { ingredientMass: 250, totalMass: 500 },
  },
  {
    id: 'batch-scaling',
    category: 'formulation',
    title: 'Batch Scaling & Ingredient Quantity',
    shortDescription: 'Scale a lab-scale formula up or down to target production batch size with optional overage percentage.',
    formulaDisplay: 'Scaled Qty = Base Qty × (Target Batch / Base Batch) × (1 + Overage%/100)',
    roundingRule: 'Report scaled quantity to 4 significant figures.',
    significantFigures: 4,
    fields: [
      { key: 'baseQty', label: 'Ingredient Quantity in Base Formula', type: 'number', unit: 'g', required: true, min: 0, step: 'any', placeholder: 'e.g. 50' },
      { key: 'baseBatchSize', label: 'Base Batch Size (units)', type: 'number', required: true, min: 0, step: 'any', placeholder: 'e.g. 100' },
      { key: 'targetBatchSize', label: 'Target Batch Size (units)', type: 'number', required: true, min: 0, step: 'any', placeholder: 'e.g. 10000' },
      { key: 'overagePercent', label: 'Process Overage (if justified)', type: 'number', unit: '%', defaultValue: 0, min: 0, max: 100, step: 'any' },
    ],
    exampleInputs: { baseQty: 50, baseBatchSize: 100, targetBatchSize: 10000, overagePercent: 0 },
  },
  {
    id: 'yield-and-loss',
    category: 'formulation',
    title: 'Theoretical Yield, Actual Yield, % Yield & Manufacturing Loss',
    shortDescription: 'Reconcile batch output against theoretical input mass and quantify manufacturing loss.',
    formulaDisplay: '% Yield = (Actual / Theoretical) × 100;  Loss = Theoretical − Actual;  % Loss = 100 − % Yield',
    roundingRule: 'Report % Yield and % Loss to 2 decimal places.',
    significantFigures: 4,
    fields: [
      { key: 'theoreticalYield', label: 'Theoretical Yield', type: 'number', unit: 'g or units', required: true, min: 0, step: 'any', placeholder: 'e.g. 5000' },
      { key: 'actualYield', label: 'Actual Obtained Yield', type: 'number', unit: 'same unit', required: true, min: 0, step: 'any', placeholder: 'e.g. 4875' },
    ],
    exampleInputs: { theoreticalYield: 5000, actualYield: 4875 },
  },

  // E. Unit Conversion
  {
    id: 'unit-converter',
    category: 'unit-conversion',
    title: 'Verified Scientific Unit Converter',
    shortDescription: 'Converts across Weight, Volume, Temperature, Pressure, Concentration, Time, and Flow Rate while blocking incompatible dimensions.',
    formulaDisplay: 'v_out = fromBase(toBase(v_in))',
    roundingRule: 'Report converted output to 6 significant figures to prevent downstream rounding drift.',
    significantFigures: 6,
    fields: [
      { key: 'value', label: 'Input Value', type: 'number', required: true, step: 'any', placeholder: 'e.g. 25' },
      { key: 'fromUnit', label: 'From Unit', type: 'select', defaultValue: 'C', options: ALL_UNIT_OPTIONS },
      { key: 'toUnit', label: 'To Unit', type: 'select', defaultValue: 'K', options: ALL_UNIT_OPTIONS },
    ],
    exampleInputs: { value: 25, fromUnit: 'C', toUnit: 'K' },
  },
];

export const PHARMA_CALC_CATEGORIES: Array<{ id: PharmaCalcCategory; title: string; subtitle: string }> = [
  { id: 'concentration', title: 'A. Concentration', subtitle: 'Molarity, normality, %, ppm/ppb, dilution, stock & working standards' },
  { id: 'analytical', title: 'B. Analytical', subtitle: 'Assay %, purity, recovery, precision stats, regression, LOD & LOQ' },
  { id: 'dissolution', title: 'C. Dissolution', subtitle: 'Single release, exact volume-corrected cumulative profile & f₂ factor' },
  { id: 'formulation', title: 'D. Formulation', subtitle: '% composition, batch scaling, overage, yield & manufacturing loss' },
  { id: 'unit-conversion', title: 'E. Unit Conversion', subtitle: 'Mass, volume, temperature, pressure, concentration, time & flow rate' },
];

export function runPharmaCalculation(
  calculatorId: string,
  rawInputs: Record<string, string | number>
): PharmaCalcResult {
  const def = PHARMA_CALC_DEFINITIONS.find((d) => d.id === calculatorId);
  if (!def) {
    throw new Error(`Unknown calculator ID: "${calculatorId}".`);
  }

  const now = new Date().toISOString();
  const warnings: string[] = [];
  const steps: PharmaCalcStep[] = [];
  let secondaryMetrics: PharmaCalcOutputMetric[] = [];
  let primaryLabel = 'Result';
  let primaryValue: number | null = null;
  let primaryFormatted = '';
  let primaryUnit = '';
  let interpretation = '';
  let profilePoints: PharmaCalcResult['profilePoints'];

  switch (calculatorId) {
    case 'molarity': {
      const massVal = parseFiniteNumber(rawInputs.mass, 'Solute Mass', { allowZero: true });
      const massUnit = String(rawInputs.massUnit || 'g');
      const mw = parseFiniteNumber(rawInputs.molecularWeight, 'Molecular Weight');
      const volVal = parseFiniteNumber(rawInputs.volume, 'Solution Volume');
      const volUnit = String(rawInputs.volumeUnit || 'L');
      const massMeta = UNIT_CONVERSION_TABLE[massUnit];
      const volMeta = UNIT_CONVERSION_TABLE[volUnit];
      if (!massMeta || massMeta.dimension !== 'weight') throw new Error(`Invalid mass unit: ${massUnit}`);
      if (!volMeta || volMeta.dimension !== 'volume') throw new Error(`Invalid volume unit: ${volUnit}`);

      const massG = massMeta.toBase(massVal);
      const volL = volMeta.toBase(volVal);
      const moles = massG / mw;
      const molarity = moles / volL;

      steps.push(
        { stepNumber: 1, label: 'Convert mass to grams', expression: `${massVal} ${massUnit} → g`, result: `${formatSigFigs(massG, 6)} g` },
        { stepNumber: 2, label: 'Convert volume to liters', expression: `${volVal} ${volUnit} → L`, result: `${formatSigFigs(volL, 6)} L` },
        { stepNumber: 3, label: 'Compute moles of solute', expression: `${formatSigFigs(massG, 6)} / ${mw}`, result: `${formatSigFigs(moles, 6)} mol` },
        { stepNumber: 4, label: 'Compute molarity (full precision)', expression: `${formatSigFigs(moles, 6)} / ${formatSigFigs(volL, 6)}`, result: `${formatSigFigs(molarity, def.significantFigures)} M` }
      );
      primaryLabel = 'Molarity';
      primaryValue = molarity;
      primaryFormatted = formatSigFigs(molarity, def.significantFigures);
      primaryUnit = 'mol/L (M)';
      secondaryMetrics = [
        { label: 'Moles of solute', value: formatSigFigs(moles, 4), unit: 'mol' },
        { label: 'Millimolar', value: formatSigFigs(molarity * 1e3, 4), unit: 'mM' },
        { label: 'Micromolar', value: formatSigFigs(molarity * 1e6, 4), unit: 'µM' },
      ];
      interpretation = `Solution contains ${primaryFormatted} moles of solute per liter (${formatSigFigs(molarity * 1e3, 4)} mM).`;
      break;
    }

    case 'normality': {
      const mass = parseFiniteNumber(rawInputs.mass, 'Solute Mass', { allowZero: true });
      const mw = parseFiniteNumber(rawInputs.molecularWeight, 'Molecular Weight');
      const nFactor = parseFiniteNumber(rawInputs.nFactor, 'Equivalence Factor (n)');
      const volL = parseFiniteNumber(rawInputs.volumeL, 'Final Volume');
      const eqWeight = mw / nFactor;
      const equivalents = mass / eqWeight;
      const normality = equivalents / volL;
      const molarity = (mass / mw) / volL;

      steps.push(
        { stepNumber: 1, label: 'Equivalent weight', expression: `${mw} / ${nFactor}`, result: `${formatSigFigs(eqWeight, 6)} g/eq` },
        { stepNumber: 2, label: 'Gram equivalents', expression: `${mass} / ${formatSigFigs(eqWeight, 6)}`, result: `${formatSigFigs(equivalents, 6)} eq` },
        { stepNumber: 3, label: 'Normality', expression: `${formatSigFigs(equivalents, 6)} / ${volL}`, result: `${formatSigFigs(normality, def.significantFigures)} N` }
      );
      primaryLabel = 'Normality';
      primaryValue = normality;
      primaryFormatted = formatSigFigs(normality, def.significantFigures);
      primaryUnit = 'eq/L (N)';
      secondaryMetrics = [
        { label: 'Equivalent Weight', value: formatSigFigs(eqWeight, 4), unit: 'g/eq' },
        { label: 'Corresponding Molarity', value: formatSigFigs(molarity, 4), unit: 'M' },
      ];
      interpretation = `At n-factor = ${nFactor}, ${primaryFormatted} N corresponds to ${formatSigFigs(molarity, 4)} M.`;
      break;
    }

    case 'percentage-solution': {
      const mode = String(rawInputs.mode || 'wv');
      const solute = parseFiniteNumber(rawInputs.soluteAmount, 'Solute Amount', { allowZero: true });
      const total = parseFiniteNumber(rawInputs.solutionAmount, 'Total Solution Amount');
      if (mode !== 'wv' && mode !== 'ww' && mode !== 'vv') {
        throw new Error(`Invalid percentage mode: ${mode}`);
      }
      if ((mode === 'ww' || mode === 'vv') && solute > total) {
        warnings.push('Solute amount exceeds total mixture amount (>100%). Verify inputs.');
      }
      const pct = (solute / total) * 100;
      const modeLabel = mode === 'wv' ? '% w/v' : mode === 'ww' ? '% w/w' : '% v/v';
      steps.push(
        { stepNumber: 1, label: 'Ratio of solute to total', expression: `${solute} / ${total}`, result: formatSigFigs(solute / total, 6) },
        { stepNumber: 2, label: 'Multiply by 100', expression: `${formatSigFigs(solute / total, 6)} × 100`, result: `${formatFixed(pct, 3)} ${modeLabel}` }
      );
      primaryLabel = `Percentage (${modeLabel})`;
      primaryValue = pct;
      primaryFormatted = formatFixed(pct, 3);
      primaryUnit = modeLabel;
      secondaryMetrics = [{ label: 'Fraction (unitless)', value: formatSigFigs(solute / total, 5) }];
      interpretation = `Contains ${primaryFormatted} ${mode === 'wv' ? 'g per 100 mL' : mode === 'ww' ? 'g per 100 g' : 'mL per 100 mL'}.`;
      break;
    }

    case 'ppm-ppb': {
      const massMg = parseFiniteNumber(rawInputs.soluteMassMg, 'Solute Mass (mg)', { allowZero: true });
      const volL = parseFiniteNumber(rawInputs.solutionVolumeL, 'Solution Volume (L)');
      const ppm = massMg / volL;
      const ppb = ppm * 1000;
      steps.push(
        { stepNumber: 1, label: 'Compute ppm (mg/L)', expression: `${massMg} mg / ${volL} L`, result: `${formatSigFigs(ppm, def.significantFigures)} ppm` },
        { stepNumber: 2, label: 'Convert to ppb (µg/L)', expression: `${formatSigFigs(ppm, 6)} × 1000`, result: `${formatSigFigs(ppb, def.significantFigures)} ppb` }
      );
      primaryLabel = 'Concentration (ppm)';
      primaryValue = ppm;
      primaryFormatted = formatSigFigs(ppm, def.significantFigures);
      primaryUnit = 'ppm (mg/L)';
      secondaryMetrics = [
        { label: 'Concentration (ppb)', value: formatSigFigs(ppb, 4), unit: 'ppb (µg/L)' },
        { label: 'Equivalent µg/mL', value: formatSigFigs(ppm, 4), unit: 'µg/mL' },
        { label: 'Equivalent % w/v', value: formatSigFigs(ppm / 10000, 4), unit: '% w/v' },
      ];
      interpretation = `Dilute aqueous equivalence: ${primaryFormatted} mg/L = ${formatSigFigs(ppb, 4)} µg/L (valid for density ≈ 1.0 g/mL).`;
      break;
    }

    case 'dilution-c1v1': {
      const solveFor = String(rawInputs.solveFor || 'v1');
      const c1 = parseFiniteNumber(rawInputs.c1, 'Stock Concentration (C₁)');
      const v2 = parseFiniteNumber(rawInputs.v2, 'Final Volume (V₂)');
      if (solveFor === 'v1') {
        const c2 = parseFiniteNumber(rawInputs.c2, 'Target Concentration (C₂)', { allowZero: true });
        if (c2 > c1) {
          throw new Error('Target concentration (C₂) cannot exceed stock concentration (C₁) for a dilution.');
        }
        const v1 = (c2 * v2) / c1;
        const diluent = v2 - v1;
        steps.push(
          { stepNumber: 1, label: 'Rearrange C₁V₁ = C₂V₂', expression: `V₁ = (${c2} × ${v2}) / ${c1}`, result: `${formatSigFigs(v1, def.significantFigures)} mL` },
          { stepNumber: 2, label: 'Diluent volume to add (q.s.)', expression: `${v2} − ${formatSigFigs(v1, 6)}`, result: `${formatSigFigs(diluent, 4)} mL` }
        );
        primaryLabel = 'Required Stock Volume (V₁)';
        primaryValue = v1;
        primaryFormatted = formatSigFigs(v1, def.significantFigures);
        primaryUnit = 'mL';
        secondaryMetrics = [
          { label: 'Diluent to make up volume', value: formatSigFigs(diluent, 4), unit: 'mL' },
          { label: 'Dilution Factor', value: c2 > 0 ? formatSigFigs(c1 / c2, 4) : '∞', unit: '×' },
        ];
        interpretation = `Measure ${primaryFormatted} mL of stock and dilute to exactly ${v2} mL final volume (≈${formatSigFigs(diluent, 4)} mL solvent).`;
      } else {
        const v1 = parseFiniteNumber(rawInputs.v1, 'Stock Volume (V₁)', { allowZero: true });
        if (v1 > v2) {
          throw new Error('Stock volume (V₁) cannot exceed final total volume (V₂).');
        }
        const c2 = (c1 * v1) / v2;
        steps.push(
          { stepNumber: 1, label: 'Rearrange C₁V₁ = C₂V₂', expression: `C₂ = (${c1} × ${v1}) / ${v2}`, result: formatSigFigs(c2, def.significantFigures) }
        );
        primaryLabel = 'Final Concentration (C₂)';
        primaryValue = c2;
        primaryFormatted = formatSigFigs(c2, def.significantFigures);
        primaryUnit = 'same unit as C₁';
        secondaryMetrics = [
          { label: 'Diluent added', value: formatSigFigs(v2 - v1, 4), unit: 'mL' },
          { label: 'Dilution Factor', value: v1 > 0 ? formatSigFigs(v2 / v1, 4) : '∞', unit: '×' },
        ];
        interpretation = `Diluting ${v1} mL of stock to ${v2} mL yields ${primaryFormatted} (same unit as C₁).`;
      }
      break;
    }

    case 'stock-solution': {
      const targetConc = parseFiniteNumber(rawInputs.targetConcMgMl, 'Target Concentration (mg/mL)');
      const volMl = parseFiniteNumber(rawInputs.volumeMl, 'Flask Volume (mL)');
      const purity = parseFiniteNumber(rawInputs.purityPercent, 'Standard Purity (%)', { max: 100 });
      const saltFactor = parseFiniteNumber(rawInputs.saltFactor, 'Salt Factor');
      const netMgNeeded = targetConc * volMl;
      const denom = (purity / 100) * saltFactor;
      const massToWeighMg = netMgNeeded / denom;

      steps.push(
        { stepNumber: 1, label: 'Net active base mass required', expression: `${targetConc} mg/mL × ${volMl} mL`, result: `${formatSigFigs(netMgNeeded, 6)} mg` },
        { stepNumber: 2, label: 'Correction factor (purity × salt)', expression: `(${purity} / 100) × ${saltFactor}`, result: formatSigFigs(denom, 6) },
        { stepNumber: 3, label: 'Mass of reference standard to weigh', expression: `${formatSigFigs(netMgNeeded, 6)} / ${formatSigFigs(denom, 6)}`, result: `${formatFixed(massToWeighMg, 2)} mg` }
      );
      primaryLabel = 'Mass to Weigh';
      primaryValue = massToWeighMg;
      primaryFormatted = formatFixed(massToWeighMg, 2);
      primaryUnit = 'mg';
      secondaryMetrics = [
        { label: 'Net Active Required', value: formatFixed(netMgNeeded, 2), unit: 'mg' },
        { label: 'Mass in grams', value: formatSigFigs(massToWeighMg / 1000, 5), unit: 'g' },
      ];
      interpretation = `Weigh accurately ${primaryFormatted} mg of reference standard and dissolve/make up to ${volMl} mL to obtain ${targetConc} mg/mL active base.`;
      break;
    }

    case 'working-standard': {
      const stockMgMl = parseFiniteNumber(rawInputs.stockConcMgMl, 'Stock Concentration (mg/mL)');
      const targetUgMl = parseFiniteNumber(rawInputs.workingConcUgMl, 'Working Concentration (µg/mL)');
      const finalVolMl = parseFiniteNumber(rawInputs.finalVolumeMl, 'Final Volume (mL)');
      const stockUgMl = stockMgMl * 1000;
      if (targetUgMl > stockUgMl) {
        throw new Error(`Target concentration (${targetUgMl} µg/mL) exceeds stock concentration (${stockUgMl} µg/mL).`);
      }
      const aliquotMl = (targetUgMl * finalVolMl) / stockUgMl;
      const aliquotUl = aliquotMl * 1000;

      steps.push(
        { stepNumber: 1, label: 'Convert stock to µg/mL', expression: `${stockMgMl} × 1000`, result: `${formatSigFigs(stockUgMl, 6)} µg/mL` },
        { stepNumber: 2, label: 'Required aliquot volume', expression: `(${targetUgMl} × ${finalVolMl}) / ${stockUgMl}`, result: `${formatFixed(aliquotMl, 3)} mL` }
      );
      primaryLabel = 'Aliquot Volume';
      primaryValue = aliquotMl;
      primaryFormatted = formatFixed(aliquotMl, 3);
      primaryUnit = 'mL';
      secondaryMetrics = [
        { label: 'Aliquot in microliters', value: formatFixed(aliquotUl, 1), unit: 'µL' },
        { label: 'Dilution Factor', value: formatSigFigs(stockUgMl / targetUgMl, 4), unit: '×' },
      ];
      if (aliquotMl < 0.05) {
        warnings.push('Aliquot < 50 µL: consider preparing an intermediate dilution to minimize volumetric pipetting error.');
      }
      interpretation = `Pipette ${primaryFormatted} mL (${formatFixed(aliquotUl, 1)} µL) of stock into a ${finalVolMl} mL volumetric flask and dilute to mark.`;
      break;
    }

    case 'assay-percent': {
      const rSpl = parseFiniteNumber(rawInputs.sampleResponse, 'Sample Response', { allowZero: true });
      const rStd = parseFiniteNumber(rawInputs.stdResponse, 'Standard Response');
      const cStd = parseFiniteNumber(rawInputs.stdConcUgMl, 'Standard Concentration');
      const cSpl = parseFiniteNumber(rawInputs.sampleConcNominalUgMl, 'Nominal Sample Concentration');
      const pStd = parseFiniteNumber(rawInputs.stdPotencyPercent, 'Standard Potency (%)', { max: 100 });
      const assay = (rSpl / rStd) * (cStd / cSpl) * pStd;

      steps.push(
        { stepNumber: 1, label: 'Response ratio (Sample / Std)', expression: `${rSpl} / ${rStd}`, result: formatSigFigs(rSpl / rStd, 6) },
        { stepNumber: 2, label: 'Concentration factor (C_std / C_spl)', expression: `${cStd} / ${cSpl}`, result: formatSigFigs(cStd / cSpl, 6) },
        { stepNumber: 3, label: 'Multiply by standard potency', expression: `${formatSigFigs(rSpl / rStd, 6)} × ${formatSigFigs(cStd / cSpl, 6)} × ${pStd}`, result: `${formatFixed(assay, 2)} %` }
      );
      primaryLabel = 'Assay % Label Claim';
      primaryValue = assay;
      primaryFormatted = formatFixed(assay, 2);
      primaryUnit = '%';
      const status = assay >= 90 && assay <= 110 ? 'pass' : 'warning';
      secondaryMetrics = [{ label: 'Response Ratio', value: formatSigFigs(rSpl / rStd, 4), status }];
      interpretation = `Calculated assay is ${primaryFormatted}%. Confirm acceptance limits (typically 90.0%–110.0% or 95.0%–105.0%) against the applicable pharmacopoeial monograph.`;
      break;
    }

    case 'purity-percent': {
      const pure = parseFiniteNumber(rawInputs.pureMass, 'Pure Analyte Mass', { allowZero: true });
      const total = parseFiniteNumber(rawInputs.sampleMass, 'Total Sample Mass');
      const purity = (pure / total) * 100;
      if (purity > 100) warnings.push('Calculated purity exceeds 100%. Verify weighing/assay calibration.');
      steps.push({ stepNumber: 1, label: 'Mass ratio × 100', expression: `(${pure} / ${total}) × 100`, result: `${formatFixed(purity, 2)} %` });
      primaryLabel = '% Purity';
      primaryValue = purity;
      primaryFormatted = formatFixed(purity, 2);
      primaryUnit = '%';
      secondaryMetrics = [{ label: 'Impurities / Moisture (by diff)', value: formatFixed(Math.max(0, 100 - purity), 2), unit: '%' }];
      interpretation = `Sample purity is ${primaryFormatted}% (${formatFixed(Math.max(0, 100 - purity), 2)}% non-active/impurity mass by difference).`;
      break;
    }

    case 'recovery-accuracy': {
      const measured = parseFiniteNumber(rawInputs.measuredAmount, 'Measured Amount', { allowZero: true });
      const baseline = parseFiniteNumber(rawInputs.baselineAmount, 'Baseline Amount', { allowZero: true });
      const added = parseFiniteNumber(rawInputs.addedAmount, 'Added Amount');
      const recovered = measured - baseline;
      const recoveryPct = (recovered / added) * 100;
      const biasPct = recoveryPct - 100;
      const pass = recoveryPct >= 98 && recoveryPct <= 102;
      steps.push(
        { stepNumber: 1, label: 'Net recovered analyte', expression: `${measured} − ${baseline}`, result: `${formatSigFigs(recovered, 6)} mg` },
        { stepNumber: 2, label: '% Recovery', expression: `(${formatSigFigs(recovered, 6)} / ${added}) × 100`, result: `${formatFixed(recoveryPct, 2)} %` },
        { stepNumber: 3, label: 'Bias from true value', expression: `${formatFixed(recoveryPct, 4)} − 100`, result: `${biasPct >= 0 ? '+' : ''}${formatFixed(biasPct, 2)} %` }
      );
      primaryLabel = '% Recovery';
      primaryValue = recoveryPct;
      primaryFormatted = formatFixed(recoveryPct, 2);
      primaryUnit = '%';
      secondaryMetrics = [
        { label: 'Net Recovered', value: formatSigFigs(recovered, 4), unit: 'mg' },
        { label: 'Relative Bias', value: `${biasPct >= 0 ? '+' : ''}${formatFixed(biasPct, 2)}`, unit: '%', status: pass ? 'pass' : 'warning' },
      ];
      interpretation = pass
        ? `Recovery (${primaryFormatted}%) lies within the typical 98.0%–102.0% finished-product assay acceptance window.`
        : `Recovery (${primaryFormatted}%) falls outside 98.0%–102.0%. Review matrix effects, extraction efficiency, or analyte concentration level.`;
      break;
    }

    case 'precision-stats': {
      const series = parseNumberSeries(rawInputs.values, 'Replicate Measurements', 2);
      const rsdLimit = rawInputs.rsdLimit !== undefined && String(rawInputs.rsdLimit).trim() !== ''
        ? parseFiniteNumber(rawInputs.rsdLimit, 'RSD Limit', { allowZero: true })
        : null;
      const stats = computeSampleStats(series);
      steps.push(
        { stepNumber: 1, label: 'Sample mean (x̄)', expression: `Σxᵢ / ${stats.n}`, result: formatSigFigs(stats.mean, 6) },
        { stepNumber: 2, label: 'Sample variance (s², ddof=1)', expression: `Σ(xᵢ − x̄)² / ${stats.n - 1}`, result: formatSigFigs(stats.variance, 6) },
        { stepNumber: 3, label: 'Sample SD (s)', expression: `√(${formatSigFigs(stats.variance, 6)})`, result: formatSigFigs(stats.sd, 4) },
        { stepNumber: 4, label: 'Standard Error (SE)', expression: `SD / √${stats.n}`, result: formatSigFigs(stats.se, 4) },
        {
          stepNumber: 5,
          label: 'Relative SD (%RSD)',
          expression: stats.rsd !== null ? `(SD / |x̄|) × 100` : 'Undefined (mean = 0)',
          result: stats.rsd !== null ? `${formatFixed(stats.rsd, 2)} %` : 'N/A',
        }
      );
      primaryLabel = '%RSD (Precision)';
      primaryValue = stats.rsd;
      primaryFormatted = stats.rsd !== null ? formatFixed(stats.rsd, 2) : 'Undefined';
      primaryUnit = stats.rsd !== null ? '%' : '';
      const pass = rsdLimit !== null && stats.rsd !== null ? stats.rsd <= rsdLimit : undefined;
      secondaryMetrics = [
        { label: 'Count (n)', value: stats.n },
        { label: 'Mean', value: formatSigFigs(stats.mean, 5) },
        { label: 'Sample SD', value: formatSigFigs(stats.sd, 4) },
        { label: 'Variance (s²)', value: formatSigFigs(stats.variance, 4) },
        { label: 'Standard Error (SE)', value: formatSigFigs(stats.se, 4) },
        { label: 'Range (Min–Max)', value: `${formatSigFigs(stats.min, 4)} – ${formatSigFigs(stats.max, 4)}` },
        ...(pass !== undefined ? [{ label: `RSD ≤ ${rsdLimit}%`, value: pass ? 'PASS' : 'FAIL', status: (pass ? 'pass' : 'fail') as 'pass' | 'fail' }] : []),
      ];
      interpretation = stats.rsd === null
        ? 'Mean is zero so %RSD is undefined; evaluate dispersion using SD and SE.'
        : `Across n=${stats.n} replicates, mean is ${formatSigFigs(stats.mean, 5)} with SD ${formatSigFigs(stats.sd, 4)} and %RSD ${primaryFormatted}%.`;
      break;
    }

    case 'calibration-regression': {
      const xs = parseNumberSeries(rawInputs.xValues, 'X Concentrations', 2);
      const ys = parseNumberSeries(rawInputs.yValues, 'Y Responses', 2);
      const reg = computeLinearRegression(xs, ys);
      const unknownYRaw = rawInputs.unknownResponse;
      let unknownX: number | null = null;
      if (unknownYRaw !== undefined && String(unknownYRaw).trim() !== '') {
        const uY = parseFiniteNumber(unknownYRaw, 'Unknown Sample Response', { allowZero: true, allowNegative: true });
        if (reg.slope === 0) throw new Error('Slope is zero; cannot back-calculate unknown concentration.');
        unknownX = (uY - reg.intercept) / reg.slope;
      }

      steps.push(
        { stepNumber: 1, label: 'Means', expression: `x̄=${formatSigFigs(reg.meanX, 5)}, ȳ=${formatSigFigs(reg.meanY, 5)}`, result: `n = ${reg.n}` },
        { stepNumber: 2, label: 'Slope (m = Sₓᵧ / Sₓₓ)', expression: 'OLS linear fit', result: formatSigFigs(reg.slope, 5) },
        { stepNumber: 3, label: 'Intercept (b = ȳ − mx̄)', expression: `${formatSigFigs(reg.meanY, 5)} − (${formatSigFigs(reg.slope, 5)} × ${formatSigFigs(reg.meanX, 5)})`, result: formatSigFigs(reg.intercept, 5) },
        { stepNumber: 4, label: 'Coefficient of determination (R²)', expression: 'Sₓᵧ² / (Sₓₓ · Sᵧᵧ)', result: formatFixed(reg.r2, 5) }
      );
      if (reg.lod !== null && reg.loq !== null) {
        steps.push({
          stepNumber: 5,
          label: 'Residual-based LOD & LOQ',
          expression: `σ_res = ${formatSigFigs(reg.residualSD, 4)}`,
          result: `LOD=${formatSigFigs(reg.lod, 4)}, LOQ=${formatSigFigs(reg.loq, 4)}`,
        });
      }
      primaryLabel = 'Linearity (R²)';
      primaryValue = reg.r2;
      primaryFormatted = formatFixed(reg.r2, 5);
      primaryUnit = '';
      secondaryMetrics = [
        { label: 'Slope (m)', value: formatSigFigs(reg.slope, 5) },
        { label: 'Intercept (b)', value: formatSigFigs(reg.intercept, 5) },
        { label: 'Correlation (r)', value: formatFixed(reg.r, 5) },
        { label: 'Residual SD (σ)', value: formatSigFigs(reg.residualSD, 4) },
        { label: 'Est. LOD (3.3σ/S)', value: reg.lod !== null ? formatSigFigs(reg.lod, 4) : 'Need n≥3' },
        { label: 'Est. LOQ (10σ/S)', value: reg.loq !== null ? formatSigFigs(reg.loq, 4) : 'Need n≥3' },
        ...(unknownX !== null ? [{ label: 'Back-calculated X', value: formatSigFigs(unknownX, 4) }] : []),
      ];
      interpretation = `Equation: y = ${formatSigFigs(reg.slope, 5)}x ${reg.intercept >= 0 ? '+' : '−'} ${formatSigFigs(Math.abs(reg.intercept), 5)} (R² = ${primaryFormatted}). ${reg.r2 >= 0.999 ? 'Strong linearity (≥ 0.999).' : 'Verify residuals and heteroscedasticity.'}`;
      break;
    }

    case 'lod-loq-direct': {
      const sigma = parseFiniteNumber(rawInputs.sigma, 'Standard Deviation (σ)', { allowZero: true });
      const slope = parseFiniteNumber(rawInputs.slope, 'Slope (S)', { allowNegative: true });
      if (slope === 0) throw new Error('Slope (S) cannot be zero.');
      const unit = String(rawInputs.unit || 'µg/mL').trim();
      const absSlope = Math.abs(slope);
      const lod = (3.3 * sigma) / absSlope;
      const loq = (10 * sigma) / absSlope;
      steps.push(
        { stepNumber: 1, label: 'Limit of Detection (LOD)', expression: `3.3 × ${sigma} / ${absSlope}`, result: `${formatSigFigs(lod, 4)} ${unit}` },
        { stepNumber: 2, label: 'Limit of Quantitation (LOQ)', expression: `10 × ${sigma} / ${absSlope}`, result: `${formatSigFigs(loq, 4)} ${unit}` }
      );
      primaryLabel = 'LOQ';
      primaryValue = loq;
      primaryFormatted = formatSigFigs(loq, 4);
      primaryUnit = unit;
      secondaryMetrics = [{ label: 'LOD (3.3σ/S)', value: formatSigFigs(lod, 4), unit }];
      interpretation = `ICH Q2(R2) estimates: LOD = ${formatSigFigs(lod, 4)} ${unit}, LOQ = ${primaryFormatted} ${unit}. Verify experimentally by precision & accuracy at LOQ.`;
      break;
    }

    case 'dissolution-single': {
      const concMgMl = parseFiniteNumber(rawInputs.concMgMl, 'Concentration (mg/mL)', { allowZero: true });
      const volMl = parseFiniteNumber(rawInputs.mediumVolumeMl, 'Medium Volume (mL)');
      const labelMg = parseFiniteNumber(rawInputs.labelClaimMg, 'Label Claim (mg)');
      const massDissolvedMg = concMgMl * volMl;
      const pct = (massDissolvedMg / labelMg) * 100;
      steps.push(
        { stepNumber: 1, label: 'Total drug dissolved in vessel', expression: `${concMgMl} mg/mL × ${volMl} mL`, result: `${formatSigFigs(massDissolvedMg, 6)} mg` },
        { stepNumber: 2, label: '% of label claim released', expression: `(${formatSigFigs(massDissolvedMg, 6)} / ${labelMg}) × 100`, result: `${formatFixed(pct, 2)} %` }
      );
      primaryLabel = '% Drug Release';
      primaryValue = pct;
      primaryFormatted = formatFixed(pct, 2);
      primaryUnit = '%';
      secondaryMetrics = [{ label: 'Dissolved Mass', value: formatFixed(massDissolvedMg, 2), unit: 'mg' }];
      interpretation = `${primaryFormatted}% (${formatFixed(massDissolvedMg, 2)} mg of ${labelMg} mg) dissolved in ${volMl} mL medium.`;
      break;
    }

    case 'dissolution-cumulative': {
      const times = parseNumberSeries(rawInputs.timesMin, 'Sampling Time Points', 1);
      const concsUgMl = parseNumberSeries(rawInputs.concentrationsUgMl, 'Concentrations (µg/mL)', 1);
      if (times.length !== concsUgMl.length) {
        throw new Error(`Number of time points (${times.length}) must equal number of concentrations (${concsUgMl.length}).`);
      }
      if (concsUgMl.some((c) => c < 0)) {
        throw new Error('Dissolution concentrations cannot be negative.');
      }
      const vTotal = parseFiniteNumber(rawInputs.totalVolumeMl, 'Total Medium Volume (mL)');
      const vSample = parseFiniteNumber(rawInputs.sampleVolumeMl, 'Withdrawn Sample Volume (mL)', { allowZero: true });
      const labelClaimMg = parseFiniteNumber(rawInputs.labelClaimMg, 'Label Claim (mg)');
      if (vSample >= vTotal) {
        throw new Error('Withdrawn sample volume must be strictly smaller than total medium volume.');
      }

      const labelClaimUg = labelClaimMg * 1000;
      let cumulativeRemovedUg = 0;
      const points: Array<{ time: number; rawPercent: number; cumulativePercent: number }> = [];
      let lastCumPct = 0;
      let lastRawPct = 0;

      for (let i = 0; i < times.length; i++) {
        const ci = concsUgMl[i]; // µg/mL
        const massInVesselUg = ci * vTotal;
        const correctedTotalUg = massInVesselUg + cumulativeRemovedUg;
        const rawPct = (massInVesselUg / labelClaimUg) * 100;
        const cumPct = (correctedTotalUg / labelClaimUg) * 100;

        steps.push({
          stepNumber: i + 1,
          label: `t = ${times[i]} min (prior removed = ${formatFixed(cumulativeRemovedUg / 1000, 3)} mg)`,
          expression: `(${ci}×${vTotal} + ${formatFixed(cumulativeRemovedUg, 1)}) / ${labelClaimUg} × 100`,
          result: `${formatFixed(cumPct, 2)}% (uncorrected ${formatFixed(rawPct, 2)}%)`,
        });

        points.push({
          time: times[i],
          rawPercent: Number(rawPct.toFixed(4)),
          cumulativePercent: Number(cumPct.toFixed(4)),
        });

        // Accumulate mass withdrawn at time i (to be added to time i+1, i+2, ...)
        cumulativeRemovedUg += ci * vSample;
        lastCumPct = cumPct;
        lastRawPct = rawPct;
      }

      if (lastCumPct > 105) {
        warnings.push(`Final cumulative release (${formatFixed(lastCumPct, 2)}%) exceeds 105%. Verify assay potency or unit inputs.`);
      }

      primaryLabel = 'Final Cumulative % Release';
      primaryValue = lastCumPct;
      primaryFormatted = formatFixed(lastCumPct, 2);
      primaryUnit = '%';
      profilePoints = points;
      secondaryMetrics = [
        { label: 'Uncorrected Final %', value: formatFixed(lastRawPct, 2), unit: '%' },
        { label: 'Correction Delta', value: `+${formatFixed(lastCumPct - lastRawPct, 2)}`, unit: '%' },
        { label: 'Total Drug Sampled Out', value: formatFixed(cumulativeRemovedUg / 1000, 3), unit: 'mg' },
        { label: 'Sampling Time Points', value: times.length },
      ];
      interpretation = `Exact volume-replacement correction added +${formatFixed(lastCumPct - lastRawPct, 2)}% to the final time point (corrected ${primaryFormatted}% vs uncorrected ${formatFixed(lastRawPct, 2)}%).`;
      break;
    }

    case 'dissolution-f2': {
      const refArr = parseNumberSeries(rawInputs.referencePercent, 'Reference % Release', 1);
      const testArr = parseNumberSeries(rawInputs.testPercent, 'Test % Release', 1);
      if (refArr.length !== testArr.length) {
        throw new Error(`Reference (${refArr.length}) and Test (${testArr.length}) profiles must have equal time points.`);
      }
      if (refArr.some((v) => v < 0) || testArr.some((v) => v < 0)) {
        throw new Error('Dissolution percentages cannot be negative.');
      }
      const n = refArr.length;
      const sumSq = refArr.reduce((acc, r, i) => acc + (r - testArr[i]) ** 2, 0);
      const msd = sumSq / n;
      const inner = Math.pow(1 + msd, -0.5) * 100;
      const f2 = 50 * Math.log10(inner);
      const similar = f2 >= 50;

      steps.push(
        { stepNumber: 1, label: 'Sum of squared differences Σ(Rₜ − Tₜ)²', expression: `${n} time points`, result: formatSigFigs(sumSq, 6) },
        { stepNumber: 2, label: 'Mean squared difference', expression: `${formatSigFigs(sumSq, 6)} / ${n}`, result: formatSigFigs(msd, 6) },
        { stepNumber: 3, label: 'Similarity factor f₂', expression: `50 × log₁₀((1 + ${formatSigFigs(msd, 6)})⁻⁰·⁵ × 100)`, result: formatFixed(f2, 2) }
      );
      if (n < 3) warnings.push('Regulatory guidance (FDA/EMA) typically recommends at least 3 time points (not more than one point above 85% dissolved).');
      primaryLabel = 'Similarity Factor (f₂)';
      primaryValue = f2;
      primaryFormatted = formatFixed(f2, 2);
      primaryUnit = '';
      secondaryMetrics = [
        { label: 'Mean Squared Diff', value: formatSigFigs(msd, 4) },
        { label: 'Equivalence Verdict', value: similar ? 'SIMILAR (50–100)' : 'DISSIMILAR (<50)', status: similar ? 'pass' : 'fail' },
      ];
      interpretation = similar
        ? `f₂ = ${primaryFormatted} (≥ 50): Test and Reference dissolution profiles are considered similar under FDA/EMA criteria.`
        : `f₂ = ${primaryFormatted} (< 50): Profiles are not considered similar; evaluate formulation or process differences.`;
      break;
    }

    case 'formulation-percent-comp': {
      const ing = parseFiniteNumber(rawInputs.ingredientMass, 'Ingredient Mass', { allowZero: true });
      const total = parseFiniteNumber(rawInputs.totalMass, 'Total Formula Mass');
      if (ing > total) throw new Error('Ingredient mass cannot exceed total formula mass.');
      const pct = (ing / total) * 100;
      steps.push({ stepNumber: 1, label: '% w/w composition', expression: `(${ing} / ${total}) × 100`, result: `${formatFixed(pct, 2)} %` });
      primaryLabel = '% Composition';
      primaryValue = pct;
      primaryFormatted = formatFixed(pct, 2);
      primaryUnit = '% w/w';
      secondaryMetrics = [{ label: 'Remaining Formula Share', value: formatFixed(100 - pct, 2), unit: '%' }];
      interpretation = `Ingredient represents ${primaryFormatted}% w/w of the total dosage/batch mass.`;
      break;
    }

    case 'batch-scaling': {
      const baseQty = parseFiniteNumber(rawInputs.baseQty, 'Base Ingredient Quantity', { allowZero: true });
      const baseBatch = parseFiniteNumber(rawInputs.baseBatchSize, 'Base Batch Size');
      const targetBatch = parseFiniteNumber(rawInputs.targetBatchSize, 'Target Batch Size');
      const overage = parseFiniteNumber(rawInputs.overagePercent ?? 0, 'Overage %', { allowZero: true, max: 100 });
      const scaleFactor = targetBatch / baseBatch;
      const unadjusted = baseQty * scaleFactor;
      const scaled = unadjusted * (1 + overage / 100);

      steps.push(
        { stepNumber: 1, label: 'Scale factor', expression: `${targetBatch} / ${baseBatch}`, result: `${formatSigFigs(scaleFactor, 6)}×` },
        { stepNumber: 2, label: 'Scaled base quantity', expression: `${baseQty} × ${formatSigFigs(scaleFactor, 6)}`, result: `${formatSigFigs(unadjusted, 5)} g` },
        { stepNumber: 3, label: 'Apply overage', expression: `${formatSigFigs(unadjusted, 5)} × (1 + ${overage}/100)`, result: `${formatSigFigs(scaled, 4)} g` }
      );
      primaryLabel = 'Scaled Ingredient Quantity';
      primaryValue = scaled;
      primaryFormatted = formatSigFigs(scaled, def.significantFigures);
      primaryUnit = 'g';
      secondaryMetrics = [
        { label: 'Scale Factor', value: formatSigFigs(scaleFactor, 4), unit: '×' },
        { label: 'Quantity in kg', value: formatSigFigs(scaled / 1000, 4), unit: 'kg' },
        { label: 'Overage Added', value: formatSigFigs(scaled - unadjusted, 4), unit: 'g' },
      ];
      interpretation = `Scale-up factor ${formatSigFigs(scaleFactor, 4)}× requires ${primaryFormatted} g (${formatSigFigs(scaled / 1000, 4)} kg) including ${overage}% overage.`;
      break;
    }

    case 'yield-and-loss': {
      const theo = parseFiniteNumber(rawInputs.theoreticalYield, 'Theoretical Yield');
      const actual = parseFiniteNumber(rawInputs.actualYield, 'Actual Yield', { allowZero: true });
      const pctYield = (actual / theo) * 100;
      const loss = theo - actual;
      const pctLoss = (loss / theo) * 100;
      if (pctYield > 100) warnings.push('Actual yield exceeds theoretical yield (>100%). Investigate excess moisture, contamination, or weighing error.');

      steps.push(
        { stepNumber: 1, label: '% Yield', expression: `(${actual} / ${theo}) × 100`, result: `${formatFixed(pctYield, 2)} %` },
        { stepNumber: 2, label: 'Manufacturing loss', expression: `${theo} − ${actual}`, result: `${formatSigFigs(loss, 5)} units` },
        { stepNumber: 3, label: '% Loss', expression: `(${formatSigFigs(loss, 5)} / ${theo}) × 100`, result: `${formatFixed(pctLoss, 2)} %` }
      );
      primaryLabel = '% Yield';
      primaryValue = pctYield;
      primaryFormatted = formatFixed(pctYield, 2);
      primaryUnit = '%';
      const status = pctYield >= 95 && pctYield <= 102 ? 'pass' : 'warning';
      secondaryMetrics = [
        { label: 'Manufacturing Loss', value: formatSigFigs(loss, 4) },
        { label: '% Loss', value: formatFixed(pctLoss, 2), unit: '%' },
        { label: 'Reconciliation', value: status === 'pass' ? 'IN TYPICAL RANGE' : 'INVESTIGATE', status },
      ];
      interpretation = `Batch achieved ${primaryFormatted}% yield with ${formatFixed(pctLoss, 2)}% manufacturing loss (${formatSigFigs(loss, 4)} units).`;
      break;
    }

    case 'unit-converter': {
      const fromKey = String(rawInputs.fromUnit || '');
      const toKey = String(rawInputs.toUnit || '');
      const fromMeta = UNIT_CONVERSION_TABLE[fromKey];
      const toMeta = UNIT_CONVERSION_TABLE[toKey];
      if (!fromMeta) throw new Error(`Unknown source unit: "${fromKey}".`);
      if (!toMeta) throw new Error(`Unknown target unit: "${toKey}".`);
      if (fromMeta.dimension !== toMeta.dimension) {
        throw new Error(
          `Incompatible unit conversion: cannot convert ${fromMeta.dimension} (${fromMeta.label}) to ${toMeta.dimension} (${toMeta.label}).`
        );
      }
      const allowNeg = fromMeta.dimension === 'temperature';
      const inputVal = parseFiniteNumber(rawInputs.value, 'Input Value', { allowZero: true, allowNegative: allowNeg });
      const baseVal = fromMeta.toBase(inputVal);
      if (fromMeta.dimension === 'temperature' && baseVal < 0) {
        throw new Error('Temperature cannot be below absolute zero (0 K).');
      }
      const converted = toMeta.fromBase(baseVal);
      steps.push(
        { stepNumber: 1, label: `Convert to base (${fromMeta.baseSymbol})`, expression: `${inputVal} ${fromKey} → ${fromMeta.baseSymbol}`, result: `${formatSigFigs(baseVal, 8)} ${fromMeta.baseSymbol}` },
        { stepNumber: 2, label: `Convert to target (${toKey})`, expression: `${formatSigFigs(baseVal, 8)} ${fromMeta.baseSymbol} → ${toKey}`, result: `${formatSigFigs(converted, def.significantFigures)} ${toKey}` }
      );
      primaryLabel = 'Converted Value';
      primaryValue = converted;
      primaryFormatted = formatSigFigs(converted, def.significantFigures);
      primaryUnit = toMeta.label;
      secondaryMetrics = [{ label: 'Dimension', value: fromMeta.dimension.toUpperCase() }];
      interpretation = `${inputVal} ${fromMeta.label} = ${primaryFormatted} ${toMeta.label}.`;
      break;
    }

    default:
      throw new Error(`Calculator "${calculatorId}" is not yet implemented.`);
  }

  return {
    calculatorId: def.id,
    calculatorTitle: def.title,
    category: def.category,
    timestamp: now,
    inputs: { ...rawInputs },
    formulaUsed: def.formulaDisplay,
    steps,
    primaryLabel,
    primaryValue,
    primaryFormatted,
    primaryUnit,
    significantFigures: def.significantFigures,
    roundingRule: def.roundingRule,
    secondaryMetrics,
    interpretation,
    warnings,
    ...(profilePoints ? { profilePoints } : {}),
  };
}
