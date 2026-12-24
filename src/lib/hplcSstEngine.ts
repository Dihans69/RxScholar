import { computeSampleStats, formatFixed, formatSigFigs } from './pharmaCalcEngine';
import type {
  SSTAcceptanceCriterion,
  SSTAnalysisType,
  SSTEvaluationItem,
  SSTEvaluationSummary,
  SSTInjectionRecord,
  SSTInstrumentConfig,
  SSTOverallStatus,
  SSTParameterCalculation,
  SSTParameterKey,
  SSTParameterStatus,
  SSTReviewStatus,
  SSTStandardPreparation,
  SSTWidthConvention,
} from '../types/hplcSst';

/**
 * Deterministic HPLC System Suitability Testing (SST) Calculation & Evaluation Engine.
 * Reuses Phase 1 `computeSampleStats`, `formatFixed`, and `formatSigFigs` from pharmaCalcEngine.ts.
 *
 * Guarantees:
 * - Zero silent intermediate rounding.
 * - Never infers missing measurements or assumes 100% standard purity.
 * - Never mixes baseline (W) vs. half-height (W0.5) peak-width conventions.
 * - Separates technical evaluation status from human reviewer approval status.
 */

export const SST_RELEASE_NOTICE =
  'Technical SST evaluation only. This result does NOT authorize batch release, sample approval, or product release. Qualified analyst review is required.';

export function calculateStandardPrep(
  prep: Omit<SSTStandardPreparation, 'calculatedConcUgMl' | 'calculatedConcMgMl' | 'validationErrors'>
): SSTStandardPreparation {
  const errors: string[] = [];
  if (prep.purityPercent === null || prep.purityPercent === undefined || !Number.isFinite(prep.purityPercent)) {
    errors.push('Standard purity/potency (%) is required and cannot be assumed to be 100%.');
  } else if (prep.purityPercent <= 0 || prep.purityPercent > 100) {
    errors.push(`Standard purity (%) must be between >0 and 100 (received ${prep.purityPercent}).`);
  }
  if (prep.weightMg === null || !Number.isFinite(prep.weightMg) || prep.weightMg <= 0) {
    errors.push('Standard weight (mg) must be greater than zero.');
  }
  if (prep.finalVolumeMl === null || !Number.isFinite(prep.finalVolumeMl) || prep.finalVolumeMl <= 0) {
    errors.push('Final volumetric volume (mL) must be greater than zero.');
  }
  const df = prep.dilutionFactor;
  if (df === null || !Number.isFinite(df) || df < 1) {
    errors.push('Dilution factor must be ≥ 1 (enter 1 if undiluted).');
  }

  if (errors.length > 0) {
    return {
      ...prep,
      calculatedConcMgMl: null,
      calculatedConcUgMl: null,
      validationErrors: errors,
    };
  }

  const concMgMl = (prep.weightMg! * (prep.purityPercent! / 100)) / (prep.finalVolumeMl! * df!);
  const concUgMl = concMgMl * 1000;
  return {
    ...prep,
    calculatedConcMgMl: concMgMl,
    calculatedConcUgMl: concUgMl,
    validationErrors: [],
  };
}

function unavailableParam(
  parameterKey: SSTParameterKey,
  parameterName: string,
  unit: string,
  convention: string,
  formula: string,
  reason: string,
  dataSource: SSTAnalysisType | 'calculated'
): SSTParameterCalculation {
  return {
    parameterKey,
    parameterName,
    available: false,
    value: null,
    formattedValue: 'N/A',
    unit,
    convention,
    formula,
    substitutedExpression: '—',
    steps: [],
    inputsSummary: 'Insufficient or missing measurements',
    dataSource,
    unavailableReason: reason,
  };
}

export function getSSTReplicateInjections(injections: SSTInjectionRecord[]): SSTInjectionRecord[] {
  return injections.filter(
    (inj) =>
      (inj.injectionType === 'SST Replicate' || inj.injectionType === 'Standard') &&
      inj.status === 'Valid'
  );
}

export interface SSTCalculationOptions {
  injections: SSTInjectionRecord[];
  instrumentConfig: SSTInstrumentConfig;
  analysisType: SSTAnalysisType;
  resolutionConvention: SSTWidthConvention;
  platesConvention: SSTWidthConvention;
}

export function calculateAllSSTParameters(opts: SSTCalculationOptions): SSTParameterCalculation[] {
  const { injections, instrumentConfig, analysisType, resolutionConvention, platesConvention } = opts;
  const replicates = getSSTReplicateInjections(injections);
  const results: SSTParameterCalculation[] = [];

  // Helper for Precision (%RSD) reusing Phase 1 computeSampleStats
  const buildPrecision = (
    key: SSTParameterKey,
    name: string,
    values: number[],
    unit: string
  ): SSTParameterCalculation => {
    const formula = 'x̄ = Σxᵢ/n;  SD = √[Σ(xᵢ−x̄)²/(n−1)];  %RSD = (SD / x̄) × 100';
    if (values.length < 2) {
      return unavailableParam(
        key,
        name,
        '%',
        'sample-sd (ddof=1)',
        formula,
        `At least 2 valid replicate injections with ${name.replace(' %RSD', '')} are required (found ${values.length}).`,
        analysisType
      );
    }
    if (values.some((v) => !Number.isFinite(v) || v < 0)) {
      return unavailableParam(
        key,
        name,
        '%',
        'sample-sd (ddof=1)',
        formula,
        `Invalid negative or non-finite value detected in ${name} series.`,
        analysisType
      );
    }
    const stats = computeSampleStats(values);
    if (stats.mean === 0) {
      return unavailableParam(
        key,
        name,
        '%',
        'sample-sd (ddof=1)',
        formula,
        'Mean is zero; %RSD is mathematically undefined (division by zero prevented).',
        analysisType
      );
    }
    const rsd = stats.rsd!;
    return {
      parameterKey: key,
      parameterName: name,
      available: true,
      value: rsd,
      formattedValue: formatFixed(rsd, 2),
      unit: '%',
      convention: 'sample-sd (ddof=1)',
      formula,
      substitutedExpression: `(${formatSigFigs(stats.sd, 5)} / ${formatSigFigs(stats.mean, 6)}) × 100`,
      steps: [
        `Values (n=${stats.n}): ${values.map((v) => formatSigFigs(v, 6)).join(', ')} ${unit}`.trim(),
        `Mean (x̄) = ${formatSigFigs(stats.mean, 6)} ${unit}`.trim(),
        `Sample SD (s, ddof=1) = ${formatSigFigs(stats.sd, 5)} ${unit}`.trim(),
        `%RSD = (${formatSigFigs(stats.sd, 5)} / ${formatSigFigs(stats.mean, 6)}) × 100 = ${formatFixed(rsd, 2)}%`,
      ],
      inputsSummary: `n=${stats.n}, x̄=${formatSigFigs(stats.mean, 5)}, SD=${formatSigFigs(stats.sd, 4)}`,
      dataSource: analysisType,
    };
  };

  // A, B, C: Precision (%RSD) for Peak Area, Retention Time, Peak Height
  const areas = replicates.map((i) => i.peakArea).filter((v): v is number => v !== null && Number.isFinite(v));
  const rts = replicates.map((i) => i.retentionTimeMin).filter((v): v is number => v !== null && Number.isFinite(v));
  const heights = replicates.map((i) => i.peakHeight).filter((v): v is number => v !== null && Number.isFinite(v));

  results.push(buildPrecision('area_rsd', 'Peak Area %RSD', areas, 'AU·s'));
  results.push(buildPrecision('rt_rsd', 'Retention Time %RSD', rts, 'min'));
  results.push(buildPrecision('height_rsd', 'Peak Height %RSD', heights, 'mAU'));

  // Reference representative injection (first valid replicate with peak data)
  const primaryInj = replicates.find((i) => i.retentionTimeMin !== null && i.retentionTimeMin > 0) || null;

  // D. Resolution (strictly enforces selected convention without mixing W and W0.5)
  const resFormula =
    resolutionConvention === 'baseline'
      ? 'Rs = 2 × (tR2 − tR1) / (W1 + W2)'
      : 'Rs = 1.18 × (tR2 − tR1) / (W0.5,1 + W0.5,2)';
  const resCandidates = injections
    .filter((i) => i.status === 'Valid' && i.retentionTimeMin !== null && i.retentionTimeMin > 0)
    .filter((i) =>
      resolutionConvention === 'baseline'
        ? i.widthBaselineMin !== null && i.widthBaselineMin > 0
        : i.widthHalfHeightMin !== null && i.widthHalfHeightMin > 0
    );

  // Prefer distinct peak labels ordered by retention time (for adjacent pair)
  const uniqueByRt: SSTInjectionRecord[] = [];
  for (const cand of [...resCandidates].sort((a, b) => a.retentionTimeMin! - b.retentionTimeMin!)) {
    const label = (cand.peakLabel || cand.expectedAnalyte || '').trim().toLowerCase();
    const existsSameLabel = label && uniqueByRt.some((u) => (u.peakLabel || u.expectedAnalyte || '').trim().toLowerCase() === label);
    const existsSameRt = uniqueByRt.some((u) => Math.abs(u.retentionTimeMin! - cand.retentionTimeMin!) < 1e-9);
    if (!existsSameLabel && !existsSameRt) {
      uniqueByRt.push(cand);
    }
  }

  if (uniqueByRt.length >= 2) {
    const p1 = uniqueByRt[0];
    const p2 = uniqueByRt[1];
    const w1 = resolutionConvention === 'baseline' ? p1.widthBaselineMin! : p1.widthHalfHeightMin!;
    const w2 = resolutionConvention === 'baseline' ? p2.widthBaselineMin! : p2.widthHalfHeightMin!;
    const factor = resolutionConvention === 'baseline' ? 2 : 1.18;
    const rs = (factor * (p2.retentionTimeMin! - p1.retentionTimeMin!)) / (w1 + w2);
    results.push({
      parameterKey: 'resolution',
      parameterName: 'Resolution (Rs)',
      available: true,
      value: rs,
      formattedValue: formatFixed(rs, 2),
      unit: '',
      convention: resolutionConvention === 'baseline' ? 'baseline (W)' : 'half-height (W0.5)',
      formula: resFormula,
      substitutedExpression: `${factor} × (${p2.retentionTimeMin} − ${p1.retentionTimeMin}) / (${w1} + ${w2})`,
      steps: [
        `Peak 1 (${p1.peakLabel || p1.sampleName}): tR1=${p1.retentionTimeMin} min, width=${w1} min`,
        `Peak 2 (${p2.peakLabel || p2.sampleName}): tR2=${p2.retentionTimeMin} min, width=${w2} min`,
        `Rs = ${factor} × ${formatSigFigs(p2.retentionTimeMin! - p1.retentionTimeMin!, 5)} / ${formatSigFigs(w1 + w2, 5)} = ${formatFixed(rs, 2)}`,
      ],
      inputsSummary: `tR1=${p1.retentionTimeMin}, tR2=${p2.retentionTimeMin}, w1=${w1}, w2=${w2}`,
      dataSource: analysisType,
    });
  } else {
    results.push(
      unavailableParam(
        'resolution',
        'Resolution (Rs)',
        '',
        resolutionConvention === 'baseline' ? 'baseline (W)' : 'half-height (W0.5)',
        resFormula,
        `Requires two distinct resolved peaks with valid ${resolutionConvention === 'baseline' ? 'baseline width (W)' : 'half-height width (W0.5)'}. Do not mix conventions.`,
        analysisType
      )
    );
  }

  // E. Theoretical Plates (N)
  const platesFormula =
    platesConvention === 'baseline'
      ? 'N = 16 × (tR / W)²'
      : 'N = 5.54 × (tR / W0.5)²';
  const platesCoeff = platesConvention === 'baseline' ? 16 : 5.54;
  const platesInj =
    replicates.find(
      (i) =>
        i.retentionTimeMin !== null &&
        i.retentionTimeMin > 0 &&
        (platesConvention === 'baseline'
          ? i.widthBaselineMin !== null && i.widthBaselineMin > 0
          : i.widthHalfHeightMin !== null && i.widthHalfHeightMin > 0)
    ) || null;

  let computedPlates: number | null = null;
  if (platesInj) {
    const tr = platesInj.retentionTimeMin!;
    const w = platesConvention === 'baseline' ? platesInj.widthBaselineMin! : platesInj.widthHalfHeightMin!;
    const nVal = platesCoeff * Math.pow(tr / w, 2);
    computedPlates = nVal;
    results.push({
      parameterKey: 'plates',
      parameterName: 'Theoretical Plate Count (N)',
      available: true,
      value: nVal,
      formattedValue: Math.round(nVal).toLocaleString('en-US'),
      unit: 'plates',
      convention: platesConvention === 'baseline' ? 'baseline (16·(tR/W)²)' : 'half-height (5.54·(tR/W0.5)²)',
      formula: platesFormula,
      substitutedExpression: `${platesCoeff} × (${tr} / ${w})²`,
      steps: [
        `Representative injection #${platesInj.injectionNumber}: tR=${tr} min, width=${w} min`,
        `Ratio tR / width = ${formatSigFigs(tr / w, 6)}`,
        `N = ${platesCoeff} × (${formatSigFigs(tr / w, 6)})² = ${formatSigFigs(nVal, 6)} plates`,
      ],
      inputsSummary: `tR=${tr} min, width=${w} min`,
      dataSource: analysisType,
    });
  } else {
    results.push(
      unavailableParam(
        'plates',
        'Theoretical Plate Count (N)',
        'plates',
        platesConvention === 'baseline' ? 'baseline (16·(tR/W)²)' : 'half-height (5.54·(tR/W0.5)²)',
        platesFormula,
        `Requires retention time and ${platesConvention === 'baseline' ? 'baseline width (W)' : 'half-height width (W0.5)'}.`,
        analysisType
      )
    );
  }

  // F. Tailing Factor T = W0.05 / (2f) (strictly USP 5% convention)
  const tailFormula = 'T = W0.05 / (2f)';
  const tailInj =
    replicates.find(
      (i) =>
        i.width5PctMin !== null &&
        i.width5PctMin > 0 &&
        i.leadingEdge5PctMin !== null &&
        i.leadingEdge5PctMin > 0
    ) || null;
  if (tailInj) {
    const w05 = tailInj.width5PctMin!;
    const f = tailInj.leadingEdge5PctMin!;
    const tVal = w05 / (2 * f);
    results.push({
      parameterKey: 'tailing_factor',
      parameterName: 'Tailing Factor (T)',
      available: true,
      value: tVal,
      formattedValue: formatFixed(tVal, 2),
      unit: '',
      convention: 'usp-5pct (W0.05 / 2f)',
      formula: tailFormula,
      substitutedExpression: `${w05} / (2 × ${f})`,
      steps: [
        `Injection #${tailInj.injectionNumber}: W0.05 = ${w05} min, f = ${f} min`,
        `T = ${w05} / ${formatSigFigs(2 * f, 6)} = ${formatFixed(tVal, 2)}`,
      ],
      inputsSummary: `W0.05=${w05} min, f=${f} min`,
      dataSource: analysisType,
    });
  } else {
    results.push(
      unavailableParam(
        'tailing_factor',
        'Tailing Factor (T)',
        '',
        'usp-5pct (W0.05 / 2f)',
        tailFormula,
        'Requires peak width at 5% height (W0.05) and leading-edge distance (f). Unrelated widths are never substituted.',
        analysisType
      )
    );
  }

  // G. Retention Factor k' = (tR - t0) / t0
  const t0 = instrumentConfig.holdUpTimeMin;
  const kFormula = "k' = (tR − t0) / t0";
  if (t0 !== null && t0 > 0 && primaryInj && primaryInj.retentionTimeMin !== null && primaryInj.retentionTimeMin >= t0) {
    const tr = primaryInj.retentionTimeMin;
    const kPrime = (tr - t0) / t0;
    results.push({
      parameterKey: 'retention_factor',
      parameterName: "Retention Factor (k')",
      available: true,
      value: kPrime,
      formattedValue: formatFixed(kPrime, 2),
      unit: '',
      convention: 'hold-up time (t0)',
      formula: kFormula,
      substitutedExpression: `(${tr} − ${t0}) / ${t0}`,
      steps: [
        `tR = ${tr} min (Injection #${primaryInj.injectionNumber}), t0 = ${t0} min`,
        `k' = ${formatSigFigs(tr - t0, 5)} / ${t0} = ${formatFixed(kPrime, 2)}`,
      ],
      inputsSummary: `tR=${tr} min, t0=${t0} min`,
      dataSource: analysisType,
    });
  } else {
    results.push(
      unavailableParam(
        'retention_factor',
        "Retention Factor (k')",
        '',
        'hold-up time (t0)',
        kFormula,
        t0 === null || t0 <= 0
          ? 'Requires a valid measured/established hold-up time (t0 > 0).'
          : 'Requires valid retention time tR ≥ t0.',
        analysisType
      )
    );
  }

  // H. Selectivity Factor α = k'2 / k'1
  const alphaFormula = "α = k'2 / k'1";
  const allDistinct = [...injections]
    .filter((i) => i.status === 'Valid' && i.retentionTimeMin !== null && i.retentionTimeMin > 0)
    .sort((a, b) => a.retentionTimeMin! - b.retentionTimeMin!)
    .reduce<SSTInjectionRecord[]>((acc, cur) => {
      const label = (cur.peakLabel || cur.expectedAnalyte || '').trim().toLowerCase();
      if (
        !acc.some((u) => Math.abs(u.retentionTimeMin! - cur.retentionTimeMin!) < 1e-9) &&
        !(label && acc.some((u) => (u.peakLabel || u.expectedAnalyte || '').trim().toLowerCase() === label))
      ) {
        acc.push(cur);
      }
      return acc;
    }, []);

  if (t0 !== null && t0 > 0 && allDistinct.length >= 2) {
    const tR1 = allDistinct[0].retentionTimeMin!;
    const tR2 = allDistinct[1].retentionTimeMin!;
    const k1 = (tR1 - t0) / t0;
    const k2 = (tR2 - t0) / t0;
    if (k1 > 0 && k2 >= k1) {
      const alpha = k2 / k1;
      results.push({
        parameterKey: 'selectivity',
        parameterName: 'Selectivity Factor (α)',
        available: true,
        value: alpha,
        formattedValue: formatFixed(alpha, 2),
        unit: '',
        convention: "ordered pair (k'2 / k'1)",
        formula: alphaFormula,
        substitutedExpression: `${formatSigFigs(k2, 5)} / ${formatSigFigs(k1, 5)}`,
        steps: [
          `Peak 1: tR1=${tR1} → k'1 = ${formatSigFigs(k1, 5)}`,
          `Peak 2: tR2=${tR2} → k'2 = ${formatSigFigs(k2, 5)}`,
          `α = ${formatSigFigs(k2, 5)} / ${formatSigFigs(k1, 5)} = ${formatFixed(alpha, 2)}`,
        ],
        inputsSummary: `t0=${t0}, tR1=${tR1}, tR2=${tR2}`,
        dataSource: analysisType,
      });
    } else {
      results.push(
        unavailableParam('selectivity', 'Selectivity Factor (α)', '', "ordered pair (k'2 / k'1)", alphaFormula, "k'1 must be > 0 and k'2 ≥ k'1 (check t0 and peak order).", analysisType)
      );
    }
  } else {
    results.push(
      unavailableParam('selectivity', 'Selectivity Factor (α)', '', "ordered pair (k'2 / k'1)", alphaFormula, 'Requires valid hold-up time t0 > 0 and two distinct ordered peaks.', analysisType)
    );
  }

  // I. Additional Parameters
  if (allDistinct.length >= 2) {
    const p1 = allDistinct[0];
    const p2 = allDistinct[1];
    const dt = p2.retentionTimeMin! - p1.retentionTimeMin!;
    results.push({
      parameterKey: 'rt_diff',
      parameterName: 'Retention Time Difference (ΔtR)',
      available: true,
      value: dt,
      formattedValue: formatFixed(dt, 3),
      unit: 'min',
      convention: 'tR2 − tR1',
      formula: 'ΔtR = tR2 − tR1',
      substitutedExpression: `${p2.retentionTimeMin} − ${p1.retentionTimeMin}`,
      steps: [`ΔtR = ${p2.retentionTimeMin} − ${p1.retentionTimeMin} = ${formatFixed(dt, 3)} min`],
      inputsSummary: `tR1=${p1.retentionTimeMin}, tR2=${p2.retentionTimeMin}`,
      dataSource: analysisType,
    });
    const rrt = p2.retentionTimeMin! / p1.retentionTimeMin!;
    results.push({
      parameterKey: 'relative_retention',
      parameterName: 'Relative Retention (RRT)',
      available: true,
      value: rrt,
      formattedValue: formatFixed(rrt, 3),
      unit: '',
      convention: 'tR2 / tR1',
      formula: 'RRT = tR2 / tR1',
      substitutedExpression: `${p2.retentionTimeMin} / ${p1.retentionTimeMin}`,
      steps: [`RRT = ${p2.retentionTimeMin} / ${p1.retentionTimeMin} = ${formatFixed(rrt, 3)}`],
      inputsSummary: `tR1=${p1.retentionTimeMin}, tR2=${p2.retentionTimeMin}`,
      dataSource: analysisType,
    });
    if (p1.peakArea !== null && p1.peakArea > 0 && p2.peakArea !== null) {
      const ratio = p2.peakArea / p1.peakArea;
      results.push({
        parameterKey: 'area_ratio',
        parameterName: 'Peak Area Ratio',
        available: true,
        value: ratio,
        formattedValue: formatFixed(ratio, 3),
        unit: '',
        convention: 'Area2 / Area1',
        formula: 'Ratio = Area2 / Area1',
        substitutedExpression: `${p2.peakArea} / ${p1.peakArea}`,
        steps: [`Peak Area Ratio = ${p2.peakArea} / ${p1.peakArea} = ${formatFixed(ratio, 3)}`],
        inputsSummary: `A1=${p1.peakArea}, A2=${p2.peakArea}`,
        dataSource: analysisType,
      });
    }
    if (p1.peakHeight !== null && p1.peakHeight > 0 && p2.peakHeight !== null) {
      const hRatio = p2.peakHeight / p1.peakHeight;
      results.push({
        parameterKey: 'height_ratio',
        parameterName: 'Peak Height Ratio',
        available: true,
        value: hRatio,
        formattedValue: formatFixed(hRatio, 3),
        unit: '',
        convention: 'Height2 / Height1',
        formula: 'Ratio = Height2 / Height1',
        substitutedExpression: `${p2.peakHeight} / ${p1.peakHeight}`,
        steps: [`Peak Height Ratio = ${p2.peakHeight} / ${p1.peakHeight} = ${formatFixed(hRatio, 3)}`],
        inputsSummary: `H1=${p1.peakHeight}, H2=${p2.peakHeight}`,
        dataSource: analysisType,
      });
    }
  }

  // Plate Height H = L / N (in µm, from columnLengthMm)
  if (computedPlates !== null && computedPlates > 0 && instrumentConfig.columnLengthMm !== null && instrumentConfig.columnLengthMm > 0) {
    const hMm = instrumentConfig.columnLengthMm / computedPlates;
    const hUm = hMm * 1000;
    results.push({
      parameterKey: 'plate_height',
      parameterName: 'Plate Height (HETP, H)',
      available: true,
      value: hUm,
      formattedValue: formatFixed(hUm, 2),
      unit: 'µm',
      convention: 'L / N',
      formula: 'H = (L_mm × 1000) / N',
      substitutedExpression: `(${instrumentConfig.columnLengthMm} × 1000) / ${formatSigFigs(computedPlates, 6)}`,
      steps: [
        `Column length L = ${instrumentConfig.columnLengthMm} mm = ${instrumentConfig.columnLengthMm * 1000} µm`,
        `H = ${instrumentConfig.columnLengthMm * 1000} / ${formatSigFigs(computedPlates, 6)} = ${formatFixed(hUm, 2)} µm`,
      ],
      inputsSummary: `L=${instrumentConfig.columnLengthMm} mm, N=${Math.round(computedPlates)}`,
      dataSource: analysisType,
    });
  } else {
    results.push(
      unavailableParam('plate_height', 'Plate Height (HETP, H)', 'µm', 'L / N', 'H = (L_mm × 1000) / N', 'Requires valid theoretical plate count (N) and column length (mm).', analysisType)
    );
  }

  // Signal-to-Noise S/N = 2H / h (only when peakHeight and noiseHeight > 0 supplied)
  const snInj = replicates.find(
    (i) => i.peakHeight !== null && i.peakHeight > 0 && i.noiseHeight !== null && i.noiseHeight > 0
  );
  if (snInj) {
    const sn = (2 * snInj.peakHeight!) / snInj.noiseHeight!;
    results.push({
      parameterKey: 'signal_to_noise',
      parameterName: 'Signal-to-Noise Ratio (S/N)',
      available: true,
      value: sn,
      formattedValue: formatFixed(sn, 1),
      unit: '',
      convention: 'USP <621> (2H / h)',
      formula: 'S/N = 2H / h',
      substitutedExpression: `(2 × ${snInj.peakHeight}) / ${snInj.noiseHeight}`,
      steps: [`S/N = 2 × ${snInj.peakHeight} / ${snInj.noiseHeight} = ${formatFixed(sn, 1)}`],
      inputsSummary: `H=${snInj.peakHeight}, noise h=${snInj.noiseHeight}`,
      dataSource: analysisType,
    });
  } else {
    results.push(
      unavailableParam('signal_to_noise', 'Signal-to-Noise Ratio (S/N)', '', 'USP <621> (2H / h)', 'S/N = 2H / h', 'Requires measured peak height (H) and baseline noise height (h > 0).', analysisType)
    );
  }

  return results;
}

export function formatCriterionText(c: SSTAcceptanceCriterion): string {
  if (c.operator === 'range') {
    return `${c.limitMin ?? '—'} to ${c.limitMax ?? '—'} ${c.unit}`.trim();
  }
  if (c.operator === 'custom') {
    return c.customRuleDescription || 'Custom method rule (manual review)';
  }
  return `${c.operator} ${c.limitValue ?? '—'} ${c.unit}`.trim();
}

export function evaluateSSTAgainstCriteria(params: {
  calculations: SSTParameterCalculation[];
  criteria: SSTAcceptanceCriterion[];
  injections: SSTInjectionRecord[];
  standardPrep: SSTStandardPreparation;
  requiredReplicateCount: number | null;
  analysisType: SSTAnalysisType;
  methodId: string;
  methodVersion: string;
  reviewStatus: SSTReviewStatus;
  requireApprovedCriteriaForControlled?: boolean;
}): SSTEvaluationSummary {
  const {
    calculations,
    criteria,
    injections,
    standardPrep,
    requiredReplicateCount,
    analysisType,
    methodId,
    methodVersion,
    reviewStatus,
    requireApprovedCriteriaForControlled = true,
  } = params;

  const warnings: string[] = [];
  const replicates = getSSTReplicateInjections(injections);

  // Structural data quality warnings
  if (standardPrep.validationErrors.length > 0) {
    warnings.push(`Standard preparation incomplete/invalid: ${standardPrep.validationErrors[0]}`);
  }
  if (injections.some((i) => i.status === 'Missing Peak')) {
    warnings.push('One or more injections are flagged as "Missing Peak".');
  }
  if (requiredReplicateCount !== null && replicates.length < requiredReplicateCount) {
    warnings.push(
      `Method requires ${requiredReplicateCount} valid replicate injections, but only ${replicates.length} were found.`
    );
  }
  if (injections.length === 0) {
    warnings.push('No injection records entered or imported yet.');
  }
  if (criteria.length === 0) {
    warnings.push('No method-specific acceptance criteria defined. Generic limits are never applied automatically.');
  }

  const calcMap = new Map<SSTParameterKey, SSTParameterCalculation>();
  for (const c of calculations) calcMap.set(c.parameterKey, c);

  const items: SSTEvaluationItem[] = [];
  const isControlled = analysisType === 'actual' || analysisType === 'uploaded';

  // Evaluate every criterion defined on the method
  for (const crit of criteria) {
    const calc = calcMap.get(crit.parameterKey);
    const critText = formatCriterionText(crit);

    if (requireApprovedCriteriaForControlled && isControlled && crit.approvalStatus !== 'Approved') {
      warnings.push(`Criterion "${crit.parameterName}" has status "${crit.approvalStatus}" (unapproved for controlled analysis).`);
      items.push({
        parameterKey: crit.parameterKey,
        parameterName: crit.parameterName,
        calculatedValue: calc?.value ?? null,
        formattedResult: calc?.formattedValue ?? 'N/A',
        unit: crit.unit || calc?.unit || '',
        convention: crit.convention,
        requiredCriterionText: critText,
        criterionId: crit.id,
        criterionApprovalStatus: crit.approvalStatus,
        criterionSourceType: crit.sourceType,
        status: 'MANUAL REVIEW',
        explanation: `Unapproved criterion (${crit.approvalStatus}) cannot be silently used for a controlled ${analysisType} analysis.`,
        dataSource: calc?.dataSource || analysisType,
      });
      continue;
    }

    if (!calc || !calc.available || calc.value === null) {
      items.push({
        parameterKey: crit.parameterKey,
        parameterName: crit.parameterName,
        calculatedValue: null,
        formattedResult: 'N/A',
        unit: crit.unit || calc?.unit || '',
        convention: crit.convention,
        requiredCriterionText: critText,
        criterionId: crit.id,
        criterionApprovalStatus: crit.approvalStatus,
        criterionSourceType: crit.sourceType,
        status: 'INSUFFICIENT DATA',
        explanation: calc?.unavailableReason || 'Required injection measurement is missing.',
        dataSource: analysisType,
      });
      continue;
    }

    if (crit.requiredInjectionsOrPeaks && (crit.parameterKey === 'area_rsd' || crit.parameterKey === 'rt_rsd' || crit.parameterKey === 'height_rsd')) {
      if (replicates.length < crit.requiredInjectionsOrPeaks) {
        items.push({
          parameterKey: crit.parameterKey,
          parameterName: crit.parameterName,
          calculatedValue: calc.value,
          formattedResult: calc.formattedValue,
          unit: calc.unit,
          convention: calc.convention,
          requiredCriterionText: critText,
          criterionId: crit.id,
          criterionApprovalStatus: crit.approvalStatus,
          criterionSourceType: crit.sourceType,
          status: 'INSUFFICIENT DATA',
          explanation: `Requires ${crit.requiredInjectionsOrPeaks} replicate injections (found ${replicates.length}).`,
          dataSource: calc.dataSource,
        });
        continue;
      }
    }

    // Evaluate operator deterministically
    const v = calc.value;
    let status: SSTParameterStatus = 'MANUAL REVIEW';
    let explanation = '';

    if (crit.operator === 'custom') {
      status = 'MANUAL REVIEW';
      explanation = `Custom rule requires human review: ${crit.customRuleDescription || 'See method SOP'}.`;
    } else if (crit.operator === 'range') {
      if (crit.limitMin === undefined || crit.limitMin === null || crit.limitMax === undefined || crit.limitMax === null) {
        status = 'NOT EVALUATED';
        explanation = 'Incomplete range criterion (min/max missing).';
      } else {
        const ok = v >= crit.limitMin && v <= crit.limitMax;
        status = ok ? 'PASS' : 'FAIL';
        explanation = ok
          ? `${calc.formattedValue} lies within [${crit.limitMin}, ${crit.limitMax}].`
          : `${calc.formattedValue} lies outside [${crit.limitMin}, ${crit.limitMax}].`;
      }
    } else if (crit.limitValue === null || !Number.isFinite(crit.limitValue)) {
      status = 'NOT EVALUATED';
      explanation = 'Criterion limit value is missing.';
    } else {
      let ok = false;
      if (crit.operator === '<') ok = v < crit.limitValue;
      else if (crit.operator === '<=') ok = v <= crit.limitValue;
      else if (crit.operator === '>') ok = v > crit.limitValue;
      else if (crit.operator === '>=') ok = v >= crit.limitValue;
      status = ok ? 'PASS' : 'FAIL';
      explanation = ok
        ? `${calc.formattedValue} ${calc.unit} satisfies ${crit.operator} ${crit.limitValue} ${crit.unit}.`.trim()
        : `${calc.formattedValue} ${calc.unit} violates ${crit.operator} ${crit.limitValue} ${crit.unit}.`.trim();
    }

    items.push({
      parameterKey: crit.parameterKey,
      parameterName: crit.parameterName,
      calculatedValue: v,
      formattedResult: calc.formattedValue,
      unit: calc.unit,
      convention: calc.convention,
      requiredCriterionText: critText,
      criterionId: crit.id,
      criterionApprovalStatus: crit.approvalStatus,
      criterionSourceType: crit.sourceType,
      status,
      explanation,
      dataSource: calc.dataSource,
    });
  }

  // Surface calculated parameters that have NO criterion as NOT EVALUATED
  const coveredKeys = new Set(criteria.map((c) => c.parameterKey));
  for (const calc of calculations) {
    if (coveredKeys.has(calc.parameterKey) || !calc.available) continue;
    items.push({
      parameterKey: calc.parameterKey,
      parameterName: calc.parameterName,
      calculatedValue: calc.value,
      formattedResult: calc.formattedValue,
      unit: calc.unit,
      convention: calc.convention,
      requiredCriterionText: 'No criterion configured',
      criterionId: null,
      criterionApprovalStatus: 'Missing',
      criterionSourceType: 'None',
      status: 'NOT EVALUATED',
      explanation: 'No method-specific acceptance criterion was supplied for this parameter.',
      dataSource: calc.dataSource,
    });
  }

  // Determine overall technical status (NEVER pass an incomplete or unreviewed-required analysis)
  const requiredItems = items.filter((it) => it.criterionId !== null && criteria.find((c) => c.id === it.criterionId)?.required !== false);
  const hasFail = requiredItems.some((it) => it.status === 'FAIL');
  const hasManual = requiredItems.some((it) => it.status === 'MANUAL REVIEW');
  const hasMissing =
    requiredItems.length === 0 ||
    requiredItems.some((it) => it.status === 'INSUFFICIENT DATA' || it.status === 'NOT EVALUATED') ||
    (requiredReplicateCount !== null && replicates.length < requiredReplicateCount) ||
    standardPrep.validationErrors.length > 0;

  let overallTechnicalStatus: SSTOverallStatus;
  if (hasFail) overallTechnicalStatus = 'FAIL';
  else if (hasManual) overallTechnicalStatus = 'PENDING REVIEW';
  else if (hasMissing) overallTechnicalStatus = 'INCOMPLETE';
  else overallTechnicalStatus = 'PASS';

  return {
    overallTechnicalStatus,
    reviewStatus,
    items,
    warnings,
    evaluatedAt: new Date().toISOString(),
    methodId,
    methodVersion,
    releaseNotice: SST_RELEASE_NOTICE,
  };
}
