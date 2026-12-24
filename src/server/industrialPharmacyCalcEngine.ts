import type {
  IndustrialCalcInput,
  IndustrialCalcResult,
  IndustrialCalcStep,
} from '../types/industrialPharmacyHub';

export interface CalculatorDefinitionMeta {
  id: string;
  category: 'Production & Scale-Up' | 'Formulation & Solutions' | 'Tablet & Capsule' | 'QC & Statistics' | 'Utilities & Cleaning';
  title: string;
  shortDesc: string;
  fields: Array<{
    key: string;
    label: string;
    type: 'number' | 'text' | 'select';
    unit?: string;
    defaultValue: string | number;
    placeholder?: string;
    options?: Array<{ value: string; label: string }>;
  }>;
}

export const INDUSTRIAL_CALCULATOR_REGISTRY: CalculatorDefinitionMeta[] = [
  {
    id: 'batch-scaling',
    category: 'Production & Scale-Up',
    title: 'Batch Scaling & Overage',
    shortDesc: 'Scales a unit formula to commercial batch quantity with explicit optional overage %.',
    fields: [
      { key: 'apiPerUnitMg', label: 'Ingredient per Unit', type: 'number', unit: 'mg', defaultValue: 500 },
      { key: 'targetBatchUnits', label: 'Target Batch Size', type: 'number', unit: 'units', defaultValue: 100000 },
      { key: 'overagePercent', label: 'Explicit Overage', type: 'number', unit: '%', defaultValue: 0 },
      { key: 'expectedLossPercent', label: 'Allowable Process Loss', type: 'number', unit: '%', defaultValue: 2 },
    ],
  },
  {
    id: 'yield-reconciliation',
    category: 'Production & Scale-Up',
    title: 'Batch Yield & Loss Reconciliation',
    shortDesc: 'Computes theoretical vs actual yield, % yield, manufacturing loss, and unaccounted variance.',
    fields: [
      { key: 'theoreticalKg', label: 'Theoretical Input Weight', type: 'number', unit: 'kg', defaultValue: 100 },
      { key: 'actualGoodKg', label: 'Actual Good Output', type: 'number', unit: 'kg', defaultValue: 96.4 },
      { key: 'sampleKg', label: 'IPC / QC Sample Weight', type: 'number', unit: 'kg', defaultValue: 0.8 },
      { key: 'rejectKg', label: 'Documented Rejects / Waste', type: 'number', unit: 'kg', defaultValue: 1.9 },
    ],
  },
  {
    id: 'production-efficiency',
    category: 'Production & Scale-Up',
    title: 'Production Output & Line Efficiency',
    shortDesc: 'Calculates effective press/line throughput and % efficiency against rated speed.',
    fields: [
      { key: 'ratedUnitsPerHour', label: 'Rated Machine Speed', type: 'number', unit: 'units/h', defaultValue: 60000 },
      { key: 'actualGoodUnits', label: 'Good Units Produced', type: 'number', unit: 'units', defaultValue: 215000 },
      { key: 'runHours', label: 'Scheduled Run Duration', type: 'number', unit: 'hours', defaultValue: 4.5 },
    ],
  },
  {
    id: 'formulation-percent',
    category: 'Formulation & Solutions',
    title: 'Concentration & % Solution Builder',
    shortDesc: 'Calculates % w/v, % w/w, or % v/v and required solute mass/volume.',
    fields: [
      { key: 'targetPercent', label: 'Target Concentration', type: 'number', unit: '%', defaultValue: 2.5 },
      { key: 'totalAmount', label: 'Final Batch Volume / Mass', type: 'number', unit: 'mL or g', defaultValue: 1000 },
      { key: 'mode', label: 'Solution Basis', type: 'select', defaultValue: 'wv', options: [{ value: 'wv', label: '% w/v (g per 100 mL)' }, { value: 'ww', label: '% w/w (g per 100 g)' }, { value: 'vv', label: '% v/v (mL per 100 mL)' }] },
    ],
  },
  {
    id: 'dilution-c1v1',
    category: 'Formulation & Solutions',
    title: 'Dilution & Standard Prep (C₁V₁ = C₂V₂)',
    shortDesc: 'Determines stock volume needed to prepare a target standard or working solution.',
    fields: [
      { key: 'c1', label: 'Stock Concentration (C₁)', type: 'number', unit: 'mg/mL', defaultValue: 1000 },
      { key: 'c2', label: 'Target Concentration (C₂)', type: 'number', unit: 'mg/mL', defaultValue: 25 },
      { key: 'v2', label: 'Final Volume (V₂)', type: 'number', unit: 'mL', defaultValue: 100 },
    ],
  },
  {
    id: 'qc-molarity',
    category: 'Formulation & Solutions',
    title: 'Molarity & Normality Calculator',
    shortDesc: 'Computes required solute mass (g) for molar/normal laboratory solutions.',
    fields: [
      { key: 'molarity', label: 'Target Molarity (M)', type: 'number', unit: 'mol/L', defaultValue: 0.1 },
      { key: 'molarMass', label: 'Molecular Weight', type: 'number', unit: 'g/mol', defaultValue: 40.0 },
      { key: 'volumeMl', label: 'Solution Volume', type: 'number', unit: 'mL', defaultValue: 500 },
      { key: 'nFactor', label: 'Equivalence Factor (n-factor)', type: 'number', unit: 'eq/mol', defaultValue: 1 },
    ],
  },
  {
    id: 'tablet-friability-weight',
    category: 'Tablet & Capsule',
    title: 'Tablet Friability & Weight Stats',
    shortDesc: 'Calculates % friability, mean weight, SD, and %RSD from comma-separated tablet weights (mg).',
    fields: [
      { key: 'initialWeightG', label: 'Initial Sample Weight (Friability)', type: 'number', unit: 'g', defaultValue: 6.52 },
      { key: 'finalWeightG', label: 'Final Dedusted Weight', type: 'number', unit: 'g', defaultValue: 6.49 },
      { key: 'weightsListMg', label: 'Individual Tablet Weights (mg, comma-separated)', type: 'text', defaultValue: '501, 498, 504, 499, 500, 503, 497, 502, 501, 499' },
    ],
  },
  {
    id: 'qc-assay-percent',
    category: 'QC & Statistics',
    title: 'QC HPLC / UV Assay % Calculator',
    shortDesc: 'Determines % label claim assay from sample/standard response, dilution, potency, and avg weight.',
    fields: [
      { key: 'sampleArea', label: 'Sample Peak Area / Abs', type: 'number', unit: 'units', defaultValue: 452100 },
      { key: 'stdArea', label: 'Standard Peak Area / Abs', type: 'number', unit: 'units', defaultValue: 448000 },
      { key: 'stdConcMgMl', label: 'Standard Conc.', type: 'number', unit: 'mg/mL', defaultValue: 0.5 },
      { key: 'stdPotencyPct', label: 'Standard Potency (as-is)', type: 'number', unit: '%', defaultValue: 99.6 },
      { key: 'sampleWeightMg', label: 'Composite Sample Mass Weighed', type: 'number', unit: 'mg', defaultValue: 620 },
      { key: 'avgTabletWeightMg', label: 'Average Tablet Weight', type: 'number', unit: 'mg', defaultValue: 620 },
      { key: 'sampleDilutionMl', label: 'Total Sample Dilution Volume', type: 'number', unit: 'mL', defaultValue: 1000 },
      { key: 'labelClaimMg', label: 'Label Claim per Tablet', type: 'number', unit: 'mg', defaultValue: 500 },
    ],
  },
  {
    id: 'qc-calibration-curve',
    category: 'QC & Statistics',
    title: 'Calibration Curve, Regression & LOD/LOQ',
    shortDesc: 'Ordinary least-squares fit (slope, intercept, R²), residuals, and ICH Q2 LOD/LOQ estimates.',
    fields: [
      { key: 'xValues', label: 'Concentrations (x, comma-separated)', type: 'text', defaultValue: '2, 4, 6, 8, 10' },
      { key: 'yValues', label: 'Responses / Absorbances (y, comma-separated)', type: 'text', defaultValue: '0.122, 0.241, 0.365, 0.483, 0.605' },
    ],
  },
  {
    id: 'qc-recovery-precision',
    category: 'QC & Statistics',
    title: 'Accuracy (% Recovery) & Precision',
    shortDesc: 'Calculates % recovery against spiked amount plus mean, SD, and %RSD.',
    fields: [
      { key: 'spikedAmount', label: 'Theoretical Spiked Amount', type: 'number', unit: 'mg', defaultValue: 100 },
      { key: 'foundList', label: 'Recovered Amounts (comma-separated)', type: 'text', defaultValue: '99.4, 100.2, 99.8, 100.5, 99.6, 100.1' },
    ],
  },
  {
    id: 'qc-rsd',
    category: 'QC & Statistics',
    title: 'Descriptive Statistics (Mean, SD, %RSD, 95% CI)',
    shortDesc: 'Sample statistics with variance and approximate 95% confidence interval.',
    fields: [
      { key: 'values', label: 'Numeric Observations (comma-separated)', type: 'text', defaultValue: '99.2, 99.8, 100.1, 99.5, 100.4, 99.9' },
    ],
  },
  {
    id: 'qc-f2-similarity',
    category: 'QC & Statistics',
    title: 'Dissolution Profile Similarity Factor (f₂)',
    shortDesc: 'Computes Moore & Flanner f₂ with explicit FDA/EMA assumption warnings.',
    fields: [
      { key: 'timePoints', label: 'Time Points (min, comma-separated)', type: 'text', defaultValue: '10, 15, 30, 45, 60' },
      { key: 'refProfile', label: 'Reference % Dissolved (Rₜ)', type: 'text', defaultValue: '28, 45, 68, 82, 90' },
      { key: 'testProfile', label: 'Test % Dissolved (Tₜ)', type: 'text', defaultValue: '25, 42, 65, 80, 88' },
    ],
  },
  {
    id: 'stability-trend',
    category: 'QC & Statistics',
    title: 'Stability Linear Trend (Zero / First Order)',
    shortDesc: 'Fits assay % vs months to estimate apparent degradation slope and time to 95% assay.',
    fields: [
      { key: 'months', label: 'Pull Time Points (months)', type: 'text', defaultValue: '0, 3, 6, 9, 12' },
      { key: 'assayPct', label: 'Observed Assay (%)', type: 'text', defaultValue: '100.2, 99.4, 98.7, 98.0, 97.3' },
      { key: 'order', label: 'Kinetic Model', type: 'select', defaultValue: 'zero', options: [{ value: 'zero', label: 'Zero-Order (C vs t)' }, { value: 'first', label: 'First-Order (ln C vs t)' }] },
    ],
  },
  {
    id: 'maco-cleaning',
    category: 'Utilities & Cleaning',
    title: 'MACO Cleaning Validation (Dose & Swab)',
    shortDesc: 'Computes Maximum Allowable Carryover (MACO) and swab limit based on user-supplied parameters.',
    fields: [
      { key: 'minDailyDosePrevMg', label: 'Product A Min Daily Dose (MDD)', type: 'number', unit: 'mg', defaultValue: 50 },
      { key: 'minBatchSizeNextKg', label: 'Product B Min Batch Size', type: 'number', unit: 'kg', defaultValue: 100 },
      { key: 'maxDailyDoseNextG', label: 'Product B Max Daily Dose', type: 'number', unit: 'g', defaultValue: 2 },
      { key: 'safetyFactor', label: 'Safety Factor (e.g., 1000)', type: 'number', unit: 'unitless', defaultValue: 1000 },
      { key: 'totalSurfaceAreaCm2', label: 'Shared Equipment Surface Area', type: 'number', unit: 'cm²', defaultValue: 25000 },
      { key: 'swabAreaCm2', label: 'Swab Area', type: 'number', unit: 'cm²', defaultValue: 25 },
      { key: 'swabRecoveryPct', label: 'Validated Swab Recovery', type: 'number', unit: '%', defaultValue: 85 },
    ],
  },
  {
    id: 'unit-converter',
    category: 'Utilities & Cleaning',
    title: 'Industrial Unit Converter & Blender Capacity',
    shortDesc: 'Converts temperature, pressure, mass, or estimates usable blender mass capacity.',
    fields: [
      { key: 'mode', label: 'Conversion Type', type: 'select', defaultValue: 'blender', options: [{ value: 'blender', label: 'Blender Capacity (Volume + Bulk Density + Fill %)' }, { value: 'temp_c_f', label: 'Temperature (°C → °F & K)' }, { value: 'press_bar_psi', label: 'Pressure (bar → psi & kPa & Pa)' }, { value: 'mass_kg_g_mg', label: 'Mass (kg → g, mg, lb)' }] },
      { key: 'value', label: 'Input Value / Total Blender Vol (L)', type: 'number', defaultValue: 500 },
      { key: 'bulkDensity', label: 'Bulk Density (g/mL, for Blender)', type: 'number', defaultValue: 0.55 },
      { key: 'fillPercent', label: 'Working Fill % (for Blender)', type: 'number', defaultValue: 60 },
    ],
  },
];

function parseNumberList(raw: unknown): number[] {
  if (Array.isArray(raw)) return raw.map(Number).filter((n) => Number.isFinite(n));
  if (typeof raw !== 'string') return [];
  return raw
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number)
    .filter((n) => Number.isFinite(n));
}

function mustPositive(val: unknown, name: string): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`${name} must be a positive finite number.`);
  }
  return n;
}

function mustNonNegative(val: unknown, name: string): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) {
    throw new Error(`${name} must be a non-negative finite number.`);
  }
  return n;
}

function round(val: number, decimals = 4): number {
  const p = 10 ** decimals;
  return Math.round(val * p) / p;
}

function calcStats(vals: number[]) {
  const n = vals.length;
  const mean = vals.reduce((a, b) => a + b, 0) / n;
  const variance = n > 1 ? vals.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1) : 0;
  const sd = Math.sqrt(variance);
  const rsd = mean !== 0 ? (sd / Math.abs(mean)) * 100 : 0;
  const sorted = [...vals].sort((a, b) => a - b);
  const median = n % 2 === 0 ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2 : sorted[Math.floor(n / 2)];
  return { n, mean, variance, sd, rsd, median, min: sorted[0], max: sorted[n - 1] };
}

function linearRegression(x: number[], y: number[]) {
  const n = x.length;
  const meanX = x.reduce((a, b) => a + b, 0) / n;
  const meanY = y.reduce((a, b) => a + b, 0) / n;
  let ssXY = 0;
  let ssXX = 0;
  let ssYY = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    ssXY += dx * dy;
    ssXX += dx * dx;
    ssYY += dy * dy;
  }
  if (ssXX === 0) throw new Error('All X values are identical; linear regression slope is undefined.');
  const slope = ssXY / ssXX;
  const intercept = meanY - slope * meanX;
  const r2 = ssYY === 0 ? 1 : (ssXY * ssXY) / (ssXX * ssYY);
  const residuals = x.map((xi, i) => y[i] - (slope * xi + intercept));
  const ssRes = residuals.reduce((a, r) => a + r * r, 0);
  const syx = n > 2 ? Math.sqrt(ssRes / (n - 2)) : 0;
  return { slope, intercept, r2, syx, residuals };
}

export function runIndustrialCalculation(payload: IndustrialCalcInput): IndustrialCalcResult {
  const { calculatorId, inputs = {} } = payload;
  const computedAt = new Date().toISOString();

  switch (calculatorId) {
    case 'batch-scaling': {
      const apiMg = mustPositive(inputs.apiPerUnitMg, 'Ingredient per Unit (mg)');
      const units = mustPositive(inputs.targetBatchUnits, 'Target Batch Size (units)');
      const overagePct = mustNonNegative(inputs.overagePercent ?? 0, 'Overage (%)');
      const lossPct = mustNonNegative(inputs.expectedLossPercent ?? 0, 'Allowable Process Loss (%)');
      if (lossPct >= 100) throw new Error('Allowable Process Loss (%) must be less than 100%.');

      const baseKg = (apiMg * units) / 1_000_000;
      const withOverageKg = baseKg * (1 + overagePct / 100);
      const dispensedWithLossKg = withOverageKg / (1 - lossPct / 100);

      const steps: IndustrialCalcStep[] = [
        { label: 'Theoretical Base Mass', formula: '(mg/unit × batch units) ÷ 1,000,000', substitution: `(${apiMg} × ${units}) ÷ 1,000,000`, result: `${round(baseKg, 4)} kg` },
        { label: 'Apply Explicit Overage', formula: 'Base × (1 + overage% / 100)', substitution: `${round(baseKg, 4)} × (1 + ${overagePct}/100)`, result: `${round(withOverageKg, 4)} kg` },
        { label: 'Compensate Expected Loss', formula: 'Mass_with_overage ÷ (1 - loss% / 100)', substitution: `${round(withOverageKg, 4)} ÷ (1 - ${lossPct}/100)`, result: `${round(dispensedWithLossKg, 4)} kg` },
      ];
      return {
        calculatorId,
        calculatorTitle: 'Batch Scaling & Overage',
        primaryLabel: 'Required Dispensed Mass',
        primaryValue: round(dispensedWithLossKg, 4),
        primaryUnit: 'kg',
        secondaryMetrics: [
          { label: 'Theoretical Base', value: round(baseKg, 4), unit: 'kg' },
          { label: 'With Overage Only', value: round(withOverageKg, 4), unit: 'kg' },
          { label: 'Overage Added', value: round(withOverageKg - baseKg, 4), unit: 'kg' },
          { label: 'Loss Compensation', value: round(dispensedWithLossKg - withOverageKg, 4), unit: 'kg' },
        ],
        steps,
        assumptions: ['Assumes 100% API potency (adjust separately for salt factor, potency, or water content).'],
        warnings: overagePct > 0 ? ['Overages must be scientifically justified and approved by regulatory authorities — never add arbitrarily.'] : [],
        computedAt,
      };
    }

    case 'yield-reconciliation': {
      const theo = mustPositive(inputs.theoreticalKg, 'Theoretical Input (kg)');
      const good = mustNonNegative(inputs.actualGoodKg, 'Actual Good Output (kg)');
      const sample = mustNonNegative(inputs.sampleKg ?? 0, 'Sample Weight (kg)');
      const reject = mustNonNegative(inputs.rejectKg ?? 0, 'Reject Weight (kg)');
      const totalAccounted = good + sample + reject;
      const pctYield = (good / theo) * 100;
      const pctReconciled = (totalAccounted / theo) * 100;
      const unaccountedKg = theo - totalAccounted;
      const warnings: string[] = [];
      if (pctReconciled > 100.5) warnings.push('Reconciliation exceeds 100.5% — investigate weighing error, moisture uptake, or residual carryover.');
      if (Math.abs(100 - pctReconciled) > 2) warnings.push('Unaccounted variance exceeds ±2% (verify site-specific BMR alert/action limits).');
      return {
        calculatorId,
        calculatorTitle: 'Batch Yield & Loss Reconciliation',
        primaryLabel: 'Good Product Yield',
        primaryValue: round(pctYield, 2),
        primaryUnit: '%',
        secondaryMetrics: [
          { label: 'Total Accounted Mass', value: round(totalAccounted, 3), unit: 'kg' },
          { label: 'Reconciliation %', value: round(pctReconciled, 2), unit: '%' },
          { label: 'Unaccounted Loss/Gain', value: round(unaccountedKg, 3), unit: 'kg' },
        ],
        steps: [
          { label: 'Good Yield %', formula: '(Actual Good ÷ Theoretical) × 100', substitution: `(${good} ÷ ${theo}) × 100`, result: `${round(pctYield, 2)}%` },
          { label: 'Accounted Reconciliation %', formula: '((Good + Samples + Rejects) ÷ Theoretical) × 100', substitution: `(${round(totalAccounted, 3)} ÷ ${theo}) × 100`, result: `${round(pctReconciled, 2)}%` },
        ],
        assumptions: ['Educational alert thresholds shown; actual acceptable yield limits are defined in approved commercial BMRs.'],
        warnings,
        computedAt,
      };
    }

    case 'production-efficiency': {
      const rated = mustPositive(inputs.ratedUnitsPerHour, 'Rated Speed (units/h)');
      const good = mustNonNegative(inputs.actualGoodUnits, 'Good Units Produced');
      const hours = mustPositive(inputs.runHours, 'Run Duration (hours)');
      const expected = rated * hours;
      const actualRate = good / hours;
      const effPct = (actualRate / rated) * 100;
      return {
        calculatorId,
        calculatorTitle: 'Production Output & Line Efficiency',
        primaryLabel: 'Line Efficiency',
        primaryValue: round(effPct, 2),
        primaryUnit: '%',
        secondaryMetrics: [
          { label: 'Effective Throughput', value: Math.round(actualRate), unit: 'units/h' },
          { label: 'Theoretical Max Output', value: Math.round(expected), unit: 'units' },
          { label: 'Output Gap', value: Math.round(expected - good), unit: 'units' },
        ],
        steps: [
          { label: 'Effective Rate', formula: 'Good Units ÷ Run Hours', substitution: `${good} ÷ ${hours}`, result: `${round(actualRate, 1)} units/h` },
          { label: 'Efficiency %', formula: '(Effective Rate ÷ Rated Speed) × 100', substitution: `(${round(actualRate, 1)} ÷ ${rated}) × 100`, result: `${round(effPct, 2)}%` },
        ],
        assumptions: ['Does not separate planned changeovers or line clearance unless excluded from Run Hours.'],
        warnings: effPct > 100 ? ['Efficiency exceeds 100% — verify rated speed setting or total run duration.'] : [],
        computedAt,
      };
    }

    case 'formulation-percent': {
      const pct = mustNonNegative(inputs.targetPercent, 'Target Concentration (%)');
      const total = mustPositive(inputs.totalAmount, 'Final Batch Volume/Mass');
      const mode = String(inputs.mode || 'wv');
      const solute = (pct / 100) * total;
      const unitLabel = mode === 'vv' ? 'mL' : 'g';
      const baseLabel = mode === 'ww' ? 'g total' : 'mL total';
      return {
        calculatorId,
        calculatorTitle: 'Concentration & % Solution Builder',
        primaryLabel: 'Required Solute',
        primaryValue: round(solute, 4),
        primaryUnit: unitLabel,
        secondaryMetrics: [
          { label: 'Basis', value: mode === 'wv' ? '% w/v' : mode === 'ww' ? '% w/w' : '% v/v' },
          { label: 'Final Batch', value: total, unit: baseLabel },
          { label: mode === 'ww' ? 'Remaining Solvent/Base' : 'Solvent', value: mode === 'ww' ? round(total - solute, 4) : 'Q.S. to target volume', unit: mode === 'ww' ? 'g' : '' },
        ],
        steps: [
          { label: 'Solute Quantity', formula: '(Target % ÷ 100) × Final Quantity', substitution: `(${pct} ÷ 100) × ${total}`, result: `${round(solute, 4)} ${unitLabel}` },
        ],
        assumptions: ['For % w/v and % v/v, bring solvent up to final volume (q.s.) rather than adding solute directly to full volume.'],
        warnings: pct > 100 ? ['Concentration exceeds 100% — check physical feasibility.'] : [],
        computedAt,
      };
    }

    case 'dilution-c1v1': {
      const c1 = mustPositive(inputs.c1, 'Stock Concentration (C₁)');
      const c2 = mustPositive(inputs.c2, 'Target Concentration (C₂)');
      const v2 = mustPositive(inputs.v2, 'Final Volume (V₂)');
      if (c2 > c1) throw new Error('Target concentration (C₂) cannot exceed stock concentration (C₁) for a dilution.');
      const v1 = (c2 * v2) / c1;
      const diluent = v2 - v1;
      return {
        calculatorId,
        calculatorTitle: 'Dilution & Standard Prep (C₁V₁ = C₂V₂)',
        primaryLabel: 'Stock Volume Needed (V₁)',
        primaryValue: round(v1, 4),
        primaryUnit: 'mL',
        secondaryMetrics: [
          { label: 'Diluent to Q.S. (approx)', value: round(diluent, 4), unit: 'mL' },
          { label: 'Dilution Factor (DF)', value: round(c1 / c2, 2), unit: '×' },
        ],
        steps: [
          { label: 'Solve for V₁', formula: 'V₁ = (C₂ × V₂) ÷ C₁', substitution: `(${c2} × ${v2}) ÷ ${c1}`, result: `${round(v1, 4)} mL` },
        ],
        assumptions: ['C₁ and C₂ must share identical concentration units; assumes negligible volume contraction on mixing.'],
        warnings: [],
        computedAt,
      };
    }

    case 'qc-molarity': {
      const M = mustPositive(inputs.molarity, 'Target Molarity (M)');
      const mw = mustPositive(inputs.molarMass, 'Molecular Weight (g/mol)');
      const volMl = mustPositive(inputs.volumeMl, 'Solution Volume (mL)');
      const nFactor = mustPositive(inputs.nFactor ?? 1, 'Equivalence Factor (n-factor)');
      const volL = volMl / 1000;
      const grams = M * mw * volL;
      const normality = M * nFactor;
      const eqWeight = mw / nFactor;
      return {
        calculatorId,
        calculatorTitle: 'Molarity & Normality Calculator',
        primaryLabel: 'Required Solute Mass',
        primaryValue: round(grams, 4),
        primaryUnit: 'g',
        secondaryMetrics: [
          { label: 'Equivalent Normality', value: round(normality, 4), unit: 'N' },
          { label: 'Equivalent Weight', value: round(eqWeight, 3), unit: 'g/eq' },
          { label: 'Moles Needed', value: round(M * volL, 5), unit: 'mol' },
        ],
        steps: [
          { label: 'Mass from Molarity', formula: 'Mass (g) = Molarity × MW × Volume (L)', substitution: `${M} × ${mw} × ${round(volL, 4)}`, result: `${round(grams, 4)} g` },
          { label: 'Normality Relation', formula: 'N = M × n-factor', substitution: `${M} × ${nFactor}`, result: `${round(normality, 4)} N` },
        ],
        assumptions: ['Assumes 100% pure anhydrous solute — adjust for purity or hydration factor before weighing.'],
        warnings: [],
        computedAt,
      };
    }

    case 'tablet-friability-weight': {
      const initG = mustPositive(inputs.initialWeightG, 'Initial Weight (g)');
      const finalG = mustNonNegative(inputs.finalWeightG, 'Final Weight (g)');
      if (finalG > initG) throw new Error('Final dedusted weight cannot exceed initial sample weight.');
      const friability = ((initG - finalG) / initG) * 100;
      const weights = parseNumberList(inputs.weightsListMg);
      const stats = weights.length >= 2 ? calcStats(weights) : null;
      const warnings: string[] = [];
      if (friability > 1.0) warnings.push('Friability exceeds 1.0% — verify USP <1216> acceptance criterion & tablet defect inspection.');
      return {
        calculatorId,
        calculatorTitle: 'Tablet Friability & Weight Stats',
        primaryLabel: 'Friability',
        primaryValue: round(friability, 3),
        primaryUnit: '%',
        secondaryMetrics: [
          { label: 'Weight Loss', value: round(initG - finalG, 4), unit: 'g' },
          ...(stats
            ? [
                { label: 'Mean Weight', value: round(stats.mean, 2), unit: 'mg' },
                { label: 'Weight SD', value: round(stats.sd, 2), unit: 'mg' },
                { label: 'Weight %RSD', value: round(stats.rsd, 2), unit: '%' },
              ]
            : []),
        ],
        steps: [
          { label: 'Friability %', formula: '[(W₁ - W₂) ÷ W₁] × 100', substitution: `[(${initG} - ${finalG}) ÷ ${initG}] × 100`, result: `${round(friability, 3)}%` },
          ...(stats ? [{ label: 'Weight Sample Summary', formula: 'Mean ± SD (n = count)', substitution: `n = ${stats.n}`, result: `${round(stats.mean, 2)} ± ${round(stats.sd, 2)} mg` }] : []),
        ],
        assumptions: ['Compendial friability limits depend on specific pharmacopoeia and tablet type (cracked/capped tablets always fail).'],
        warnings,
        computedAt,
      };
    }

    case 'qc-assay-percent': {
      const splA = mustNonNegative(inputs.sampleArea, 'Sample Area/Abs');
      const stdA = mustPositive(inputs.stdArea, 'Standard Area/Abs');
      const stdC = mustPositive(inputs.stdConcMgMl, 'Standard Conc (mg/mL)');
      const stdP = mustPositive(inputs.stdPotencyPct ?? 100, 'Standard Potency (%)');
      const splW = mustPositive(inputs.sampleWeightMg, 'Sample Mass Weighed (mg)');
      const avgW = mustPositive(inputs.avgTabletWeightMg, 'Avg Tablet Weight (mg)');
      const splDil = mustPositive(inputs.sampleDilutionMl, 'Sample Dilution Volume (mL)');
      const labelClaim = mustPositive(inputs.labelClaimMg, 'Label Claim (mg)');

      const apiPerTabMg = (splA / stdA) * stdC * (stdP / 100) * splDil * (avgW / splW);
      const assayPct = (apiPerTabMg / labelClaim) * 100;
      return {
        calculatorId,
        calculatorTitle: 'QC HPLC / UV Assay % Calculator',
        primaryLabel: 'Assay (% Label Claim)',
        primaryValue: round(assayPct, 2),
        primaryUnit: '%',
        secondaryMetrics: [
          { label: 'Found API / Tablet', value: round(apiPerTabMg, 3), unit: 'mg' },
          { label: 'Label Claim', value: labelClaim, unit: 'mg' },
          { label: 'Response Ratio (Spl/Std)', value: round(splA / stdA, 4) },
        ],
        steps: [
          { label: 'mg API per Tablet', formula: '(A_spl/A_std) × C_std × (P_std/100) × V_dil × (W_avg/W_spl)', substitution: `(${splA}/${stdA}) × ${stdC} × (${stdP}/100) × ${splDil} × (${avgW}/${splW})`, result: `${round(apiPerTabMg, 3)} mg` },
          { label: '% Label Claim', formula: '(Found mg ÷ Label Claim mg) × 100', substitution: `(${round(apiPerTabMg, 3)} ÷ ${labelClaim}) × 100`, result: `${round(assayPct, 2)}%` },
        ],
        assumptions: ['Verify monograph-specific acceptance limits (e.g., 90–110% or 95–105% varies by product) and confirm HPLC system suitability first.'],
        warnings: assayPct < 90 || assayPct > 110 ? ['Value lies outside typical 90–110% range — verify dilution inputs and initiate OOS review if real data.'] : [],
        computedAt,
      };
    }

    case 'qc-calibration-curve': {
      const x = parseNumberList(inputs.xValues);
      const y = parseNumberList(inputs.yValues);
      if (x.length < 3 || x.length !== y.length) {
        throw new Error('Provide at least 3 paired numeric X and Y observations of equal length.');
      }
      const { slope, intercept, r2, syx } = linearRegression(x, y);
      const lod = slope !== 0 ? (3.3 * syx) / Math.abs(slope) : 0;
      const loq = slope !== 0 ? (10 * syx) / Math.abs(slope) : 0;
      const chartData = x.map((xi, i) => ({
        x: xi,
        observed: round(y[i], 4),
        predicted: round(slope * xi + intercept, 4),
      }));
      return {
        calculatorId,
        calculatorTitle: 'Calibration Curve, Regression & LOD/LOQ',
        primaryLabel: 'Coefficient of Determination (R²)',
        primaryValue: round(r2, 5),
        primaryUnit: '',
        secondaryMetrics: [
          { label: 'Slope (m)', value: round(slope, 5) },
          { label: 'Intercept (b)', value: round(intercept, 5) },
          { label: 'Residual SD (Sy/x)', value: round(syx, 5) },
          { label: 'Est. LOD (3.3 σ/S)', value: round(lod, 4) },
          { label: 'Est. LOQ (10 σ/S)', value: round(loq, 4) },
        ],
        steps: [
          { label: 'Regression Equation', formula: 'y = m·x + b', substitution: `n = ${x.length} points`, result: `y = ${round(slope, 5)}x ${intercept >= 0 ? '+' : '-'} ${Math.abs(round(intercept, 5))}` },
          { label: 'ICH Q2(R2) LOD / LOQ Estimate', formula: 'LOD = 3.3 × Sy/x / |m|; LOQ = 10 × Sy/x / |m|', substitution: `Sy/x = ${round(syx, 5)}, |m| = ${round(Math.abs(slope), 5)}`, result: `LOD=${round(lod, 4)}, LOQ=${round(loq, 4)}` },
        ],
        assumptions: ['Ordinary least squares assumes homoscedastic residuals; LOD/LOQ from regression must be experimentally confirmed with S/N or precision/accuracy studies.'],
        warnings: r2 < 0.99 ? ['R² is below 0.99 — inspect residuals for non-linearity, outliers, or weighting need.'] : [],
        chartData,
        computedAt,
      };
    }

    case 'qc-recovery-precision': {
      const spiked = mustPositive(inputs.spikedAmount, 'Theoretical Spiked Amount');
      const found = parseNumberList(inputs.foundList);
      if (found.length < 2) throw new Error('Enter at least 2 numeric recovered amounts.');
      const recoveries = found.map((f) => (f / spiked) * 100);
      const stats = calcStats(recoveries);
      return {
        calculatorId,
        calculatorTitle: 'Accuracy (% Recovery) & Precision',
        primaryLabel: 'Mean % Recovery',
        primaryValue: round(stats.mean, 2),
        primaryUnit: '%',
        secondaryMetrics: [
          { label: 'Recovery SD', value: round(stats.sd, 3), unit: '%' },
          { label: 'Precision %RSD', value: round(stats.rsd, 2), unit: '%' },
          { label: 'Range (Min–Max)', value: `${round(stats.min, 2)}–${round(stats.max, 2)}`, unit: '%' },
        ],
        steps: [
          { label: 'Individual Recovery', formula: '(Recovered ÷ Spiked) × 100', substitution: `n = ${found.length}, spiked = ${spiked}`, result: `Mean = ${round(stats.mean, 2)}%` },
          { label: 'Relative Standard Deviation', formula: '(SD ÷ Mean) × 100', substitution: `(${round(stats.sd, 3)} ÷ ${round(stats.mean, 2)}) × 100`, result: `${round(stats.rsd, 2)}%` },
        ],
        assumptions: ['Acceptance criteria depend on matrix and analyte concentration level (e.g., assay vs trace impurity).'],
        warnings: stats.rsd > 2.0 ? ['%RSD > 2.0% — confirm method category limits (trace impurity methods may allow higher RSD).'] : [],
        computedAt,
      };
    }

    case 'qc-rsd': {
      const vals = parseNumberList(inputs.values);
      if (vals.length < 2) throw new Error('Provide at least 2 numeric observations.');
      const stats = calcStats(vals);
      const sem = stats.sd / Math.sqrt(stats.n);
      const tApprox = stats.n >= 30 ? 1.96 : 2.26;
      const ciLow = stats.mean - tApprox * sem;
      const ciHigh = stats.mean + tApprox * sem;
      return {
        calculatorId,
        calculatorTitle: 'Descriptive Statistics (Mean, SD, %RSD, 95% CI)',
        primaryLabel: 'Mean',
        primaryValue: round(stats.mean, 4),
        primaryUnit: '',
        secondaryMetrics: [
          { label: 'Count (n)', value: stats.n },
          { label: 'Median', value: round(stats.median, 4) },
          { label: 'Sample SD', value: round(stats.sd, 4) },
          { label: 'Variance', value: round(stats.variance, 5) },
          { label: '%RSD', value: round(stats.rsd, 2), unit: '%' },
          { label: 'Approx. 95% CI', value: `${round(ciLow, 3)} to ${round(ciHigh, 3)}` },
        ],
        steps: [
          { label: 'Sample SD', formula: '√[Σ(xᵢ - x̄)² ÷ (n - 1)]', substitution: `n = ${stats.n}`, result: `${round(stats.sd, 4)}` },
          { label: '%RSD', formula: '(SD ÷ |Mean|) × 100', substitution: `(${round(stats.sd, 4)} ÷ ${round(Math.abs(stats.mean), 4)}) × 100`, result: `${round(stats.rsd, 2)}%` },
        ],
        assumptions: ['95% CI uses normal/approx small-sample multiplier (educational estimate); confirm exact Student-t critical value for regulated reports.'],
        warnings: [],
        computedAt,
      };
    }

    case 'qc-f2-similarity': {
      const times = parseNumberList(inputs.timePoints);
      const ref = parseNumberList(inputs.refProfile);
      const test = parseNumberList(inputs.testProfile);
      if (ref.length < 3 || ref.length !== test.length || times.length !== ref.length) {
        throw new Error('Time points, reference %, and test % must all have equal length (at least 3 points).');
      }
      const n = ref.length;
      const sumSq = ref.reduce((acc, r, i) => acc + (r - test[i]) ** 2, 0);
      const f2 = 50 * Math.log10(100 / Math.sqrt(1 + sumSq / n));
      const warnings: string[] = [];
      const above85Count = ref.filter((r) => r >= 85).length;
      if (above85Count > 1) {
        warnings.push('More than one time point has Reference ≥ 85% dissolved — standard FDA/EMA f₂ rules allow at most ONE point after 85% dissolution.');
      }
      if (n > 12) warnings.push('Excessive time points may artificially inflate similarity.');
      const chartData = times.map((t, i) => ({ time: t, reference: ref[i], test: test[i] }));
      return {
        calculatorId,
        calculatorTitle: 'Dissolution Profile Similarity Factor (f₂)',
        primaryLabel: 'Similarity Factor (f₂)',
        primaryValue: round(f2, 2),
        primaryUnit: '',
        secondaryMetrics: [
          { label: 'Interpretation (if valid)', value: f2 >= 50 ? '≥ 50 (Similar)' : '< 50 (Not Similar)' },
          { label: 'Time Points Used (n)', value: n },
          { label: 'Sum of Sq. Diff.', value: round(sumSq, 2) },
        ],
        steps: [
          { label: 'Moore & Flanner f₂', formula: '50 × log₁₀[(1 + (1/n)Σ(Rₜ - Tₜ)²)^(-0.5) × 100]', substitution: `n=${n}, Σ(Rₜ-Tₜ)²=${round(sumSq, 2)}`, result: `${round(f2, 2)}` },
        ],
        assumptions: ['Requires same media/conditions, ≥12 dosage units per profile, %RSD ≤20% at early time point and ≤10% at subsequent points, and ≤1 point above 85% dissolved.'],
        warnings,
        chartData,
        computedAt,
      };
    }

    case 'stability-trend': {
      const months = parseNumberList(inputs.months);
      const assays = parseNumberList(inputs.assayPct);
      const order = String(inputs.order || 'zero');
      if (months.length < 3 || months.length !== assays.length) {
        throw new Error('Provide at least 3 paired time (months) and assay (%) entries.');
      }
      if (order === 'first' && assays.some((a) => a <= 0)) {
        throw new Error('All assay % values must be > 0 for first-order ln(C) regression.');
      }
      const yReg = order === 'first' ? assays.map((a) => Math.log(a)) : assays;
      const { slope, intercept, r2 } = linearRegression(months, yReg);
      let estMonthsTo95: string | number = 'N/A (non-decreasing)';
      if (slope < 0) {
        estMonthsTo95 =
          order === 'first'
            ? round((Math.log(95) - intercept) / slope, 1)
            : round((95 - intercept) / slope, 1);
      }
      const chartData = months.map((m, i) => ({
        month: m,
        observed: assays[i],
        fitted: order === 'first' ? round(Math.exp(slope * m + intercept), 2) : round(slope * m + intercept, 2),
      }));
      return {
        calculatorId,
        calculatorTitle: `Stability Linear Trend (${order === 'first' ? 'First-Order' : 'Zero-Order'})`,
        primaryLabel: 'Est. Time to 95% Assay',
        primaryValue: estMonthsTo95,
        primaryUnit: typeof estMonthsTo95 === 'number' ? 'months' : '',
        secondaryMetrics: [
          { label: 'Apparent Rate Slope', value: round(slope, 5), unit: order === 'first' ? 'ln(%/mo)' : '%/mo' },
          { label: 'Fit R²', value: round(r2, 4) },
          { label: 'Intercept', value: round(intercept, 3) },
        ],
        steps: [
          { label: 'Linear Fit', formula: order === 'first' ? 'ln(C) = ln(C₀) - k·t' : 'C = C₀ - k·t', substitution: `n = ${months.length} pulls`, result: `slope = ${round(slope, 5)}, R² = ${round(r2, 4)}` },
        ],
        assumptions: ['Educational point estimate only — formal ICH Q1E shelf-life assignment requires lower one-sided 95% confidence bounds and multi-batch poolability tests.'],
        warnings: ['Do NOT extrapolate far beyond observed stability pull duration without ICH Q1E statistical evaluation.'],
        chartData,
        computedAt,
      };
    }

    case 'maco-cleaning': {
      const mddA = mustPositive(inputs.minDailyDosePrevMg, 'Product A MDD (mg)');
      const minBatchBKg = mustPositive(inputs.minBatchSizeNextKg, 'Product B Min Batch Size (kg)');
      const maxDailyBG = mustPositive(inputs.maxDailyDoseNextG, 'Product B Max Daily Dose (g)');
      const sf = mustPositive(inputs.safetyFactor ?? 1000, 'Safety Factor');
      const totalArea = mustPositive(inputs.totalSurfaceAreaCm2, 'Total Shared Area (cm²)');
      const swabArea = mustPositive(inputs.swabAreaCm2, 'Swab Area (cm²)');
      const recPct = mustPositive(inputs.swabRecoveryPct ?? 100, 'Swab Recovery (%)');

      const minBatchBMg = minBatchBKg * 1_000_000;
      const maxDailyBMg = maxDailyBG * 1000;
      const macoMg = (mddA * minBatchBMg) / (sf * maxDailyBMg);
      const limitPerCm2Ug = (macoMg * 1000) / totalArea;
      const swabLimitUg = limitPerCm2Ug * swabArea * (recPct / 100);
      return {
        calculatorId,
        calculatorTitle: 'MACO Cleaning Validation (Dose & Swab)',
        primaryLabel: 'MACO (Dose-Based)',
        primaryValue: round(macoMg, 3),
        primaryUnit: 'mg',
        secondaryMetrics: [
          { label: 'Surface Limit', value: round(limitPerCm2Ug, 4), unit: 'µg/cm²' },
          { label: 'Adjusted Swab Limit', value: round(swabLimitUg, 3), unit: 'µg/swab' },
          { label: 'Recovery Factor Used', value: recPct, unit: '%' },
        ],
        steps: [
          { label: 'MACO Calculation', formula: '(MDD_A × MinBatch_B) ÷ (SF × MaxDaily_B)', substitution: `(${mddA} × ${minBatchBMg}) ÷ (${sf} × ${maxDailyBMg})`, result: `${round(macoMg, 3)} mg` },
          { label: 'Swab Residue Limit', formula: '(MACO_µg ÷ TotalArea) × SwabArea × Recovery', substitution: `(${round(macoMg * 1000, 1)} ÷ ${totalArea}) × ${swabArea} × ${recPct / 100}`, result: `${round(swabLimitUg, 3)} µg/swab` },
        ],
        assumptions: ['Uses traditional dose-based formula; modern EU/EMA & ISPE guidelines also require Health-Based Exposure Limits (ADE/PDE) for shared facilities.'],
        warnings: ['Always compare against 10 ppm, visual cleanliness (typically ~1–4 µg/cm²), and PDE-based limits and take the lowest justified limit.'],
        computedAt,
      };
    }

    case 'unit-converter': {
      const mode = String(inputs.mode || 'blender');
      const v = Number(inputs.value);
      if (!Number.isFinite(v)) throw new Error('Input value must be a valid number.');
      if (mode === 'blender') {
        const volL = mustPositive(v, 'Blender Total Volume (L)');
        const rho = mustPositive(inputs.bulkDensity ?? 0.55, 'Bulk Density (g/mL)');
        const fill = mustPositive(inputs.fillPercent ?? 60, 'Working Fill (%)');
        if (fill > 100) throw new Error('Fill % cannot exceed 100%.');
        const workingVolL = volL * (fill / 100);
        const massKg = workingVolL * rho;
        return {
          calculatorId,
          calculatorTitle: 'Blender Working Capacity Estimator',
          primaryLabel: 'Usable Batch Mass',
          primaryValue: round(massKg, 2),
          primaryUnit: 'kg',
          secondaryMetrics: [
            { label: 'Working Volume', value: round(workingVolL, 2), unit: 'L' },
            { label: 'Bulk Density', value: rho, unit: 'g/mL (kg/L)' },
          ],
          steps: [
            { label: 'Working Mass', formula: 'TotalVol(L) × (Fill% / 100) × BulkDensity(kg/L)', substitution: `${volL} × ${fill / 100} × ${rho}`, result: `${round(massKg, 2)} kg` },
          ],
          assumptions: ['Confirm actual min/max working fill % in blender OEM manual and OQ protocol.'],
          warnings: [],
          computedAt,
        };
      }
      if (mode === 'temp_c_f') {
        const f = (v * 9) / 5 + 32;
        const k = v + 273.15;
        return {
          calculatorId,
          calculatorTitle: 'Temperature Unit Converter',
          primaryLabel: 'Fahrenheit',
          primaryValue: round(f, 2),
          primaryUnit: '°F',
          secondaryMetrics: [{ label: 'Kelvin', value: round(k, 2), unit: 'K' }, { label: 'Celsius', value: v, unit: '°C' }],
          steps: [{ label: '°C to °F', formula: '(°C × 9/5) + 32', substitution: `(${v} × 1.8) + 32`, result: `${round(f, 2)} °F` }],
          assumptions: ['Exact thermodynamic conversion.'],
          warnings: k < 0 ? ['Temperature is below absolute zero (0 K).'] : [],
          computedAt,
        };
      }
      if (mode === 'press_bar_psi') {
        const psi = v * 14.50377;
        const kpa = v * 100;
        return {
          calculatorId,
          calculatorTitle: 'Pressure Unit Converter',
          primaryLabel: 'Pressure (psi)',
          primaryValue: round(psi, 3),
          primaryUnit: 'psi',
          secondaryMetrics: [{ label: 'kPa', value: round(kpa, 2), unit: 'kPa' }, { label: 'Pa', value: Math.round(kpa * 1000), unit: 'Pa' }],
          steps: [{ label: 'bar to psi', formula: 'bar × 14.50377', substitution: `${v} × 14.50377`, result: `${round(psi, 3)} psi` }],
          assumptions: ['Standard conversion factor (distinguish gauge vs absolute pressure).'],
          warnings: [],
          computedAt,
        };
      }
      const g = v * 1000;
      const mg = v * 1_000_000;
      const lb = v * 2.20462;
      return {
        calculatorId,
        calculatorTitle: 'Mass Unit Converter',
        primaryLabel: 'Grams',
        primaryValue: round(g, 2),
        primaryUnit: 'g',
        secondaryMetrics: [{ label: 'Milligrams', value: Math.round(mg), unit: 'mg' }, { label: 'Pounds', value: round(lb, 4), unit: 'lb' }],
        steps: [{ label: 'kg to g', formula: 'kg × 1000', substitution: `${v} × 1000`, result: `${round(g, 2)} g` }],
        assumptions: ['Exact SI mass conversion.'],
        warnings: [],
        computedAt,
      };
    }

    default:
      throw new Error(`Unsupported calculatorId: ${calculatorId}`);
  }
}
