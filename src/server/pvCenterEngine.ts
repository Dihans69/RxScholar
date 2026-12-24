import type {
  PVCaseRecord,
  PVDuplicateCandidate,
  PVE2BR3ValidationResult,
  PVNaranjoAssessment,
  PVReportRecord,
  PVSignalStatisticsInput,
  PVSignalStatisticsResult,
  PVTerminologyEntry,
  PVValidationResult,
} from '../types/pharmacovigilanceCenter';

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function escapeXml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// ====================================================
// 1. MINIMUM CASE VALIDATION ENGINE (ICH + PvPI)
// ====================================================
export function validatePVReportData(
  report: PVReportRecord,
  validatedBy: string,
  potentialDuplicatesCount = 0
): PVValidationResult {
  const identifiablePatient = Boolean(
    report.patient?.codedIdentifier?.trim() ||
      report.patient?.initials?.trim() ||
      report.patient?.ageGroup ||
      typeof report.patient?.ageYears === 'number' ||
      (report.patient?.sex && report.patient.sex !== 'unknown')
  );

  const identifiableReporter = Boolean(
    report.reporter?.nameOrIdentifier?.trim() ||
      report.reporter?.contactEmail?.trim() ||
      report.reporter?.category
  );

  const suspectedProduct =
    Array.isArray(report.products) &&
    report.products.some((p) => Boolean(p.genericName?.trim() || p.brandName?.trim()));

  const suspectedReaction =
    Array.isArray(report.reactions) &&
    report.reactions.some((r) => Boolean(r.reactionTerm?.trim() || r.verbatimTerm?.trim()));

  const missingFields: string[] = [];
  if (!identifiablePatient) missingFields.push('Identifiable patient (initials, coded ID, age group, or sex)');
  if (!identifiableReporter) missingFields.push('Identifiable reporter (name/identifier, category, or contact)');
  if (!suspectedProduct) missingFields.push('At least one suspected medicinal product');
  if (!suspectedReaction) missingFields.push('At least one suspected adverse reaction or event');

  // PvPI-specific completeness checklist (retained even if missing — never auto-rejected)
  const pvpiChecklistMissing: string[] = [];
  if (!report.patient?.ageYears && !report.patient?.ageGroup) pvpiChecklistMissing.push('Patient age / age group');
  if (!report.patient?.sex || report.patient.sex === 'unknown') pvpiChecklistMissing.push('Patient sex');
  if (!report.reactions.some((r) => r.onsetDate)) pvpiChecklistMissing.push('Reaction onset date');
  if (!report.products.some((p) => p.dose)) pvpiChecklistMissing.push('Suspected medicine dose');
  if (!report.products.some((p) => p.route)) pvpiChecklistMissing.push('Route of administration');
  if (!report.products.some((p) => p.startDate)) pvpiChecklistMissing.push('Medication start date');
  if (!report.reporter?.institution && report.pathway === 'adr_hcp') {
    pvpiChecklistMissing.push('Reporter institution / hospital');
  }
  if (report.overallOutcome === 'unknown') pvpiChecklistMissing.push('Reaction outcome');

  const warnings: string[] = [];
  if (report.isSerious && report.seriousnessCriteria.length === 0) {
    warnings.push('Case marked serious without selecting a specific regulatory seriousness criterion.');
  }
  if (potentialDuplicatesCount > 0) {
    warnings.push(`${potentialDuplicatesCount} potential duplicate candidate(s) flagged for manual reviewer inspection.`);
  }
  if (report.pathway === 'medication_error' || report.pathway === 'product_quality' || report.pathway === 'lack_of_efficacy') {
    warnings.push(`Pathway "${report.pathway}" is non-standard ADR classification — ensure distinct coding.`);
  }

  const isValidMinimumICSR =
    identifiablePatient && identifiableReporter && suspectedProduct && suspectedReaction;

  let status: PVValidationResult['status'] = 'valid';
  if (!isValidMinimumICSR) {
    status = 'incomplete';
  } else if (potentialDuplicatesCount > 0) {
    status = 'potential_duplicate';
  } else if (warnings.length > 0 || (report.pathway === 'adr_hcp' && pvpiChecklistMissing.length > 3)) {
    status = 'requires_manual_review';
  }

  return {
    caseId: report.id,
    isValidMinimumICSR,
    status,
    minimumElements: {
      identifiablePatient,
      identifiableReporter,
      suspectedProduct,
      suspectedReaction,
    },
    missingFields,
    pvpiChecklistMissing,
    warnings,
    validatedAt: new Date().toISOString(),
    validatedBy,
  };
}

// ====================================================
// 2. DUPLICATE CASE DETECTION ENGINE
// ====================================================
function normalizeText(s?: string): string {
  return (s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function jaccardTokenSimilarity(a: string, b: string): number {
  const tokensA = new Set(normalizeText(a).split(' ').filter((w) => w.length > 1));
  const tokensB = new Set(normalizeText(b).split(' ').filter((w) => w.length > 1));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let intersect = 0;
  tokensA.forEach((t) => {
    if (tokensB.has(t)) intersect += 1;
  });
  const union = tokensA.size + tokensB.size - intersect;
  return union > 0 ? intersect / union : 0;
}

export function detectDuplicateCandidates(
  target: PVReportRecord,
  existingReports: PVReportRecord[],
  threshold = 0.55
): PVDuplicateCandidate[] {
  const candidates: PVDuplicateCandidate[] = [];
  const targetDrugs = target.products.map((p) => normalizeText(p.genericName || p.brandName)).filter(Boolean);
  const targetRxText = target.reactions.map((r) => `${r.reactionTerm} ${r.verbatimTerm}`).join(' ');
  const targetOnset = target.reactions.find((r) => r.onsetDate)?.onsetDate || '';
  const targetPatientId = normalizeText(target.patient.codedIdentifier || target.patient.initials);
  const targetReporter = normalizeText(target.reporter.contactEmail || target.reporter.nameOrIdentifier);

  for (const other of existingReports) {
    if (other.id === target.id) continue;
    // Do not cross-match educational simulations with real submissions
    if (other.isEducationalSimulation !== target.isEducationalSimulation) continue;

    let score = 0;
    const matchedFields: string[] = [];

    const otherPatientId = normalizeText(other.patient.codedIdentifier || other.patient.initials);
    if (targetPatientId && otherPatientId && targetPatientId === otherPatientId) {
      score += 0.25;
      matchedFields.push('Patient identifier');
    }

    if (
      target.patient.ageYears != null &&
      other.patient.ageYears != null &&
      Math.abs(target.patient.ageYears - other.patient.ageYears) <= 1
    ) {
      score += 0.1;
      matchedFields.push('Age');
    } else if (
      target.patient.ageGroup &&
      other.patient.ageGroup &&
      target.patient.ageGroup !== 'unknown' &&
      target.patient.ageGroup === other.patient.ageGroup
    ) {
      score += 0.06;
      matchedFields.push('Age group');
    }

    if (
      target.patient.sex &&
      other.patient.sex &&
      target.patient.sex !== 'unknown' &&
      target.patient.sex === other.patient.sex
    ) {
      score += 0.07;
      matchedFields.push('Sex');
    }

    const otherOnset = other.reactions.find((r) => r.onsetDate)?.onsetDate || '';
    if (targetOnset && otherOnset && targetOnset === otherOnset) {
      score += 0.2;
      matchedFields.push('Reaction onset date');
    }

    const otherDrugs = other.products.map((p) => normalizeText(p.genericName || p.brandName)).filter(Boolean);
    const drugOverlap = targetDrugs.some((td) =>
      otherDrugs.some((od) => od === td || od.includes(td) || td.includes(od))
    );
    if (drugOverlap) {
      score += 0.2;
      matchedFields.push('Suspected medicine');
    }

    const otherRxText = other.reactions.map((r) => `${r.reactionTerm} ${r.verbatimTerm}`).join(' ');
    const rxSim = jaccardTokenSimilarity(targetRxText, otherRxText);
    if (rxSim >= 0.4) {
      score += 0.15 * Math.min(1, rxSim + 0.2);
      matchedFields.push('Reaction description');
    }

    const otherReporter = normalizeText(other.reporter.contactEmail || other.reporter.nameOrIdentifier);
    if (targetReporter && otherReporter && targetReporter === otherReporter) {
      score += 0.08;
      matchedFields.push('Reporter');
    }

    if (target.parentCaseId && target.parentCaseId === other.internalCaseId) {
      score = Math.min(1, score + 0.3);
      matchedFields.push('Previous case reference');
    }

    const finalScore = round4(Math.min(1, score));
    if (finalScore >= threshold && matchedFields.length >= 2) {
      candidates.push({
        id: `dup_${target.id}_${other.id}`,
        caseId: target.id,
        candidateCaseId: other.id,
        candidateInternalCaseId: other.internalCaseId,
        similarityScore: finalScore,
        matchedFields,
        status: 'pending_review',
        createdAt: new Date().toISOString(),
      });
    }
  }

  return candidates.sort((a, b) => b.similarityScore - a.similarityScore).slice(0, 10);
}

// ====================================================
// 3. NARANJO ALGORITHM SCORER (EDUCATIONAL / OPTIONAL)
// ====================================================
export const NARANJO_QUESTIONS: Array<{
  num: number;
  question: string;
  yes: number;
  no: number;
  unknown: number;
}> = [
  { num: 1, question: 'Are there previous conclusive reports on this reaction?', yes: 1, no: 0, unknown: 0 },
  { num: 2, question: 'Did the adverse event appear after the suspected drug was administered?', yes: 2, no: -1, unknown: 0 },
  { num: 3, question: 'Did the adverse reaction improve when the drug was discontinued or a specific antagonist was administered?', yes: 1, no: 0, unknown: 0 },
  { num: 4, question: 'Did the adverse reaction reappear when the drug was readministered?', yes: 2, no: -1, unknown: 0 },
  { num: 5, question: 'Are there alternative causes that could on their own have caused the reaction?', yes: -1, no: 2, unknown: 0 },
  { num: 6, question: 'Did the reaction reappear when a placebo was given?', yes: -1, no: 1, unknown: 0 },
  { num: 7, question: 'Was the drug detected in blood (or other fluids) in concentrations known to be toxic?', yes: 1, no: 0, unknown: 0 },
  { num: 8, question: 'Was the reaction more severe when the dose was increased or less severe when the dose was decreased?', yes: 1, no: 0, unknown: 0 },
  { num: 9, question: 'Did the patient have a similar reaction to the same or similar drugs in any previous exposure?', yes: 1, no: 0, unknown: 0 },
  { num: 10, question: 'Was the adverse event confirmed by any objective evidence?', yes: 1, no: 0, unknown: 0 },
];

export function computeNaranjoAssessment(
  responses: Record<number, 'yes' | 'no' | 'unknown'>
): PVNaranjoAssessment {
  const itemScores: Record<number, number> = {};
  let totalScore = 0;

  for (const q of NARANJO_QUESTIONS) {
    const ans = responses[q.num] || 'unknown';
    const score = q[ans];
    itemScores[q.num] = score;
    totalScore += score;
  }

  let interpretation: PVNaranjoAssessment['interpretation'] = 'Doubtful (≤0)';
  if (totalScore >= 9) interpretation = 'Definite (≥9)';
  else if (totalScore >= 5) interpretation = 'Probable (5-8)';
  else if (totalScore >= 1) interpretation = 'Possible (1-4)';

  return {
    method: 'Naranjo (Educational/Optional)',
    responses,
    itemScores,
    totalScore,
    interpretation,
  };
}

// ====================================================
// 4. DISPROPORTIONALITY SIGNAL DETECTION ENGINE
//    PRR, ROR, Chi-square (Yates), Fisher Exact, IC
// ====================================================
function logFactorial(n: number): number {
  if (n <= 1) return 0;
  let sum = 0;
  if (n > 20) {
    // Stirling series approximation for stability on large pharmacovigilance databases
    return n * Math.log(n) - n + 0.5 * Math.log(2 * Math.PI * n) + 1 / (12 * n) - 1 / (360 * n ** 3);
  }
  for (let i = 2; i <= n; i++) sum += Math.log(i);
  return sum;
}

function hypergeometricProb(a: number, b: number, c: number, d: number): number {
  const n = a + b + c + d;
  const logP =
    logFactorial(a + b) +
    logFactorial(c + d) +
    logFactorial(a + c) +
    logFactorial(b + d) -
    (logFactorial(a) + logFactorial(b) + logFactorial(c) + logFactorial(d) + logFactorial(n));
  return Math.exp(logP);
}

function fisherExactTwoSided(a: number, b: number, c: number, d: number): number {
  const ia = Math.max(0, Math.round(a));
  const ib = Math.max(0, Math.round(b));
  const ic = Math.max(0, Math.round(c));
  const id = Math.max(0, Math.round(d));
  const n = ia + ib + ic + id;
  if (n === 0) return 1;
  // For very large spontaneous databases (> 15000), skip exact enumeration and fall back to chi-square asymptotic p-value
  if (n > 15000) {
    const chiNum = n * Math.pow(Math.max(0, Math.abs(ia * id - ib * ic) - n / 2), 2);
    const chiDen = Math.max(1, (ia + ib) * (ic + id) * (ia + ic) * (ib + id));
    const z = Math.sqrt(chiNum / chiDen);
    return Math.max(0, Math.min(1, erfcApprox(z / Math.SQRT2)));
  }

  const r1 = ia + ib;
  const r2 = ic + id;
  const c1 = ia + ic;
  const minA = Math.max(0, c1 - r2);
  const maxA = Math.min(r1, c1);
  const pObs = hypergeometricProb(ia, ib, ic, id);
  let pTwoSided = 0;
  for (let x = minA; x <= maxA; x++) {
    const y = r1 - x;
    const z = c1 - x;
    const w = r2 - z;
    const p = hypergeometricProb(x, y, z, w);
    if (p <= pObs + 1e-12) pTwoSided += p;
  }
  return Math.max(0, Math.min(1, pTwoSided));
}

function erfcApprox(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const ans =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (-0.18628806 +
                        t *
                          (0.27886807 +
                            t *
                              (-1.13520398 +
                                t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))
    );
  return x >= 0 ? ans : 2 - ans;
}

export function calculateSignalStatistics(
  input: PVSignalStatisticsInput,
  minCaseThreshold = 3,
  prrThreshold = 2
): PVSignalStatisticsResult {
  const rawA = Math.max(0, Math.floor(Number(input.a) || 0));
  const rawB = Math.max(0, Math.floor(Number(input.b) || 0));
  const rawC = Math.max(0, Math.floor(Number(input.c) || 0));
  const rawD = Math.max(0, Math.floor(Number(input.d) || 0));
  const N = rawA + rawB + rawC + rawD;

  if (N === 0) {
    throw new Error('Contingency table total (a + b + c + d) must be greater than zero.');
  }

  const hasZeroCell = rawA === 0 || rawB === 0 || rawC === 0 || rawD === 0;
  // Haldane-Anscombe 0.5 continuity correction when any cell is zero
  const a = hasZeroCell ? rawA + 0.5 : rawA;
  const b = hasZeroCell ? rawB + 0.5 : rawB;
  const c = hasZeroCell ? rawC + 0.5 : rawC;
  const d = hasZeroCell ? rawD + 0.5 : rawD;
  const Nadj = a + b + c + d;

  // PRR
  const prrNum = a / (a + b);
  const prrDen = c / (c + d);
  const prr = prrDen > 0 ? prrNum / prrDen : 0;
  const seLnPrr = Math.sqrt(Math.max(0, 1 / a - 1 / (a + b) + 1 / c - 1 / (c + d)));
  const prrCiLow = prr > 0 ? Math.exp(Math.log(prr) - 1.96 * seLnPrr) : 0;
  const prrCiHigh = prr > 0 ? Math.exp(Math.log(prr) + 1.96 * seLnPrr) : 0;

  // ROR
  const rorNum = a / b;
  const rorDen = c / d;
  const ror = rorDen > 0 ? rorNum / rorDen : 0;
  const seLnRor = Math.sqrt(1 / a + 1 / b + 1 / c + 1 / d);
  const rorCiLow = ror > 0 ? Math.exp(Math.log(ror) - 1.96 * seLnRor) : 0;
  const rorCiHigh = ror > 0 ? Math.exp(Math.log(ror) + 1.96 * seLnRor) : 0;

  // Chi-square with Yates continuity correction (unadjusted integer counts)
  const chiDenom = (rawA + rawB) * (rawC + rawD) * (rawA + rawC) * (rawB + rawD);
  const chiSqYates =
    chiDenom > 0
      ? (N * Math.pow(Math.max(0, Math.abs(rawA * rawD - rawB * rawC) - N / 2), 2)) / chiDenom
      : 0;

  const fisherP = fisherExactTwoSided(rawA, rawB, rawC, rawD);

  // WHO-UMC BCPNN Information Component (simplified Bayesian shrinkage IC = log2((a + 0.5) / (E + 0.5)))
  const expected = ((rawA + rawB) * (rawA + rawC)) / N;
  const ic = Math.log2((rawA + 0.5) / (expected + 0.5));
  const icSd = Math.sqrt(
    (1 / (rawA + 0.5) + 1 / (expected + 0.5)) / Math.pow(Math.LN2, 2)
  );
  const ic025 = ic - 1.96 * icSd;
  const ic975 = ic + 1.96 * icSd;

  const limitations: string[] = [
    'Statistical disproportionality indicates a reporting association only and NEVER proves causality.',
    'Spontaneous reporting counts cannot estimate ADR incidence, absolute risk, or drug exposure frequency.',
    'Subject to under-reporting, Weber effect, notoriety bias, and duplicate submission bias.',
  ];
  if (hasZeroCell) {
    limitations.push('Haldane-Anscombe (+0.5) continuity correction applied because one or more 2×2 table cells contained 0.');
  }
  if (rawA < minCaseThreshold) {
    limitations.push(`Small sample warning: observed drug-event count (a = ${rawA}) is below screening threshold (${minCaseThreshold}).`);
  }
  if (N > 15000) {
    limitations.push('Dataset size exceeds 15,000; asymptotic Yates-corrected p-value reported instead of exact hypergeometric enumeration.');
  }

  const screeningCriteriaMet = rawA >= minCaseThreshold && prr >= prrThreshold && chiSqYates >= 4;

  return {
    input: { ...input, a: rawA, b: rawB, c: rawC, d: rawD },
    totalReportsN: N,
    continuityCorrectionApplied: hasZeroCell,
    prr: {
      estimate: round4(prr),
      ciLow: round4(prrCiLow),
      ciHigh: round4(prrCiHigh),
      numerator: round4(prrNum),
      denominator: round4(prrDen),
    },
    ror: {
      estimate: round4(ror),
      ciLow: round4(rorCiLow),
      ciHigh: round4(rorCiHigh),
      numerator: round4(rorNum),
      denominator: round4(rorDen),
    },
    chiSquareYates: round4(chiSqYates),
    fisherExactTwoSidedP: round4(fisherP),
    informationComponent: {
      ic: round4(ic),
      ic025: round4(ic025),
      ic975: round4(ic975),
      expected: round4(expected),
    },
    ebgmStatus:
      'EBGM (MGPS) requires full multi-parameter Gamma-Poisson Shrinker calibration on a validated national spontaneous database; not estimated here to avoid unvalidated outputs.',
    screeningCriteriaMet,
    limitations,
    computedAt: new Date().toISOString(),
  };
}

// ====================================================
// 5. PATIENT DATA DE-IDENTIFICATION FOR AI PROMPTS
// ====================================================
export function deidentifyReportForAI(report: PVReportRecord): Record<string, unknown> {
  return {
    internalCaseId: report.internalCaseId,
    pathway: report.pathway,
    isEducationalSimulation: report.isEducationalSimulation,
    patient: {
      ageGroup: report.patient.ageGroup || 'unknown',
      ageYearsBucket:
        typeof report.patient.ageYears === 'number'
          ? `${Math.floor(report.patient.ageYears / 5) * 5}-${Math.floor(report.patient.ageYears / 5) * 5 + 4} yrs`
          : 'unspecified',
      sex: report.patient.sex || 'unknown',
      weightKg: report.patient.weightKg ?? null,
      pregnancyStatus: report.patient.pregnancyStatus || 'unknown',
      lactationStatus: report.patient.lactationStatus || 'unknown',
      medicalHistorySummary: redactPotentialIdentifiers(report.patient.medicalHistory || ''),
    },
    products: report.products.map((p) => ({
      classification: p.classification,
      genericName: p.genericName,
      brandName: p.brandName,
      dose: p.dose,
      route: p.route,
      frequency: p.frequency,
      indication: p.indication,
      startDate: p.startDate,
      stopDate: p.stopDate,
    })),
    concomitantMedicines: report.concomitantMedicines.map((c) => ({
      genericName: c.genericName,
      dose: c.dose,
      route: c.route,
    })),
    reactions: report.reactions.map((r) => ({
      reactionTerm: r.reactionTerm,
      verbatimTerm: redactPotentialIdentifiers(r.verbatimTerm),
      onsetDate: r.onsetDate,
      endDate: r.endDate,
      outcome: r.outcome,
      dechallenge: r.dechallenge,
      rechallenge: r.rechallenge,
    })),
    seriousnessCriteria: report.seriousnessCriteria,
    isSerious: report.isSerious,
    severity: report.severity,
    overallOutcome: report.overallOutcome,
    narrativeRedacted: redactPotentialIdentifiers(report.narrative),
    reporterCategory: report.reporterCategory,
  };
}

export function redactPotentialIdentifiers(text: string): string {
  return (text || '')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]')
    .replace(/\b(?:\+?\d[\d\s\-()]{7,}\d)\b/g, '[REDACTED_PHONE]')
    .replace(/\b\d{4}[-\s]\d{4}[-\s]\d{4}\b/g, '[REDACTED_ID]');
}

// ====================================================
// 6. ICH E2B(R3) READINESS MAPPER & SCHEMA VALIDATOR
// ====================================================
export function buildE2BR3ReadinessExport(
  report: PVReportRecord,
  pvCase?: PVCaseRecord
): PVE2BR3ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!report.internalCaseId) errors.push('C.1.1 Sender Case Safety Report Unique Identifier missing.');
  if (!report.reporter.country) errors.push('C.2.r.3 Reporter Country Code missing.');
  if (!report.products.length || !report.products[0].genericName) {
    errors.push('G.k.2.2 Medicinal Product Name missing.');
  }
  if (!report.reactions.length || !report.reactions[0].reactionTerm) {
    errors.push('E.i.1.1a Reaction / Event verbatim text missing.');
  }
  if (!report.patient.sex || report.patient.sex === 'unknown') {
    warnings.push('D.5 Patient Sex is unspecified or unknown.');
  }
  if (report.patient.ageYears == null && !report.patient.ageGroup) {
    warnings.push('D.2.2a Patient Age at Onset missing.');
  }
  if (!report.reactions.some((r) => r.onsetDate)) {
    warnings.push('E.i.4 Date of Start of Reaction missing.');
  }
  warnings.push('Licensed MedDRA LLT/PT numeric codes (E.i.2.1b) are NOT assigned — unlicensed basic classification only.');

  const mappedPayload = {
    'C.1.1': report.internalCaseId,
    'C.1.2': report.createdAt,
    'C.1.3': '1 (Spontaneous Report — Internal RxScholar Record)',
    'C.2.r.3': report.reporter.country || 'IN',
    'C.2.r.4': report.reporterCategory,
    'D.1': report.patient.codedIdentifier || 'PRIVACY_CODED',
    'D.2.2a': report.patient.ageYears ?? report.patient.ageGroup ?? null,
    'D.5': report.patient.sex || 'unknown',
    'E.i': report.reactions.map((r, idx) => ({
      seq: idx + 1,
      'E.i.1.1a': r.verbatimTerm,
      'E.i.2.1b_meddra_note': 'REQUIRES_LICENSED_MEDDRA',
      'E.i.3.2_seriousness': report.seriousnessCriteria,
      'E.i.4': r.onsetDate || null,
      'E.i.7': r.outcome,
    })),
    'G.k': report.products.map((p, idx) => ({
      seq: idx + 1,
      'G.k.1': p.classification === 'suspected' ? '1 (Suspect)' : '2 (Concomitant)',
      'G.k.2.2': p.genericName,
      'G.k.2.5_batch': p.batchNumber || null,
      'G.k.4.r.8': p.dose || null,
      'G.k.7.r.1': p.indication || null,
    })),
    'H.1': report.narrative || pvCase?.narrative || '',
  };

  const xmlPreview = `<?xml version="1.0" encoding="UTF-8"?>
<!-- DRAFT ICH E2B(R3) READINESS STRUCTURE — NOT REGULATOR-CERTIFIED OR SUBMITTED TO PvPI/WHO/FDA -->
<MCCI_IN200100UV01>
  <id extension="${escapeXml(report.internalCaseId)}" root="RXSCHOLAR.INTERNAL.PV"/>
  <creationTime value="${escapeXml(report.createdAt)}"/>
  <senderNotice>Not yet submitted to PvPI or another regulatory authority.</senderNotice>
  <PORR_IN049016UV>
    <subject>
      <investigationEvent>
        <id extension="${escapeXml(report.internalCaseId)}"/>
        <patient>
          <codedId>${escapeXml(report.patient.codedIdentifier || 'CODED')}</codedId>
          <age>${escapeXml(report.patient.ageYears ?? report.patient.ageGroup ?? 'UNK')}</age>
          <sex>${escapeXml(report.patient.sex || 'UNK')}</sex>
        </patient>
        <reactions>
${report.reactions
  .map(
    (r) =>
      `          <reaction><verbatim>${escapeXml(r.verbatimTerm)}</verbatim><onset>${escapeXml(r.onsetDate || '')}</onset><outcome>${escapeXml(r.outcome)}</outcome><meddraStatus>UNLICENSED_BASIC_MODE</meddraStatus></reaction>`
  )
  .join('\n')}
        </reactions>
        <products>
${report.products
  .map(
    (p) =>
      `          <product role="${escapeXml(p.classification)}"><genericName>${escapeXml(p.genericName)}</genericName><dose>${escapeXml(p.dose || '')}</dose><batch>${escapeXml(p.batchNumber || '')}</batch></product>`
  )
  .join('\n')}
        </products>
        <serious>${report.isSerious ? 'true' : 'false'}</serious>
        <seriousnessCriteria>${escapeXml(report.seriousnessCriteria.join(','))}</seriousnessCriteria>
        <narrative>${escapeXml(report.narrative || pvCase?.narrative || '')}</narrative>
      </investigationEvent>
    </subject>
  </PORR_IN049016UV>
</MCCI_IN200100UV01>`;

  return {
    caseId: report.id,
    internalCaseId: report.internalCaseId,
    schemaVersion: 'ICH E2B(R3) Readiness Structure (Not Regulator-Certified)',
    isReadyForDraftExport: errors.length === 0,
    validationErrors: errors,
    validationWarnings: warnings,
    mappedPayload,
    xmlPreview,
    disclaimer:
      'This export maps structured fields toward ICH E2B(R3) concepts for research and readiness review only. It is NOT certified regulatory XML, does not carry licensed MedDRA codes, and has not been transmitted to any authority.',
  };
}

// ====================================================
// 7. BASIC UNLICENSED TERMINOLOGY CATALOG (HONESTLY LABELED)
// ====================================================
export const BASIC_UNLICENSED_TERMINOLOGY: PVTerminologyEntry[] = [
  { id: 't_derm_01', system: 'RxScholar Basic Classification (Unlicensed)', code: 'RXS-DERM-001', term: 'Cutaneous rash / maculopapular eruption', hierarchy: ['Skin and Subcutaneous Tissue', 'Hypersensitivity Rash'], synonyms: ['skin rash', 'eruption', 'exanthem'], version: 'basic-2026.1', isLicenseVerified: false },
  { id: 't_derm_02', system: 'RxScholar Basic Classification (Unlicensed)', code: 'RXS-DERM-002', term: 'Urticaria / angioedema', hierarchy: ['Skin and Subcutaneous Tissue', 'Acute Hypersensitivity'], synonyms: ['hives', 'swelling', 'angioedema'], version: 'basic-2026.1', isLicenseVerified: false },
  { id: 't_derm_03', system: 'RxScholar Basic Classification (Unlicensed)', code: 'RXS-DERM-003', term: 'Severe cutaneous adverse reaction (SJS/TEN suspected)', hierarchy: ['Skin and Subcutaneous Tissue', 'Serious Mucocutaneous'], synonyms: ['SJS', 'TEN', 'blistering rash'], version: 'basic-2026.1', isLicenseVerified: false },
  { id: 't_imm_01', system: 'RxScholar Basic Classification (Unlicensed)', code: 'RXS-IMM-001', term: 'Anaphylactic / anaphylactoid reaction', hierarchy: ['Immune System', 'Systemic Hypersensitivity'], synonyms: ['anaphylaxis', 'shock', 'severe allergy'], version: 'basic-2026.1', isLicenseVerified: false },
  { id: 't_hep_01', system: 'RxScholar Basic Classification (Unlicensed)', code: 'RXS-HEP-001', term: 'Drug-induced liver injury / transaminitis', hierarchy: ['Hepatobiliary Disorders', 'Hepatic Injury'], synonyms: ['DILI', 'jaundice', 'elevated ALT/AST'], version: 'basic-2026.1', isLicenseVerified: false },
  { id: 't_ren_01', system: 'RxScholar Basic Classification (Unlicensed)', code: 'RXS-REN-001', term: 'Acute kidney injury / nephrotoxicity', hierarchy: ['Renal and Urinary Disorders', 'Renal Impairment'], synonyms: ['AKI', 'elevated creatinine', 'renal failure'], version: 'basic-2026.1', isLicenseVerified: false },
  { id: 't_gi_01', system: 'RxScholar Basic Classification (Unlicensed)', code: 'RXS-GI-001', term: 'Nausea, vomiting, or gastrointestinal distress', hierarchy: ['Gastrointestinal Disorders', 'Upper GI'], synonyms: ['nausea', 'vomiting', 'stomach upset'], version: 'basic-2026.1', isLicenseVerified: false },
  { id: 't_gi_02', system: 'RxScholar Basic Classification (Unlicensed)', code: 'RXS-GI-002', term: 'Gastrointestinal bleeding', hierarchy: ['Gastrointestinal Disorders', 'Haemorrhage'], synonyms: ['melena', 'hematemesis', 'GI bleed'], version: 'basic-2026.1', isLicenseVerified: false },
  { id: 't_cv_01', system: 'RxScholar Basic Classification (Unlicensed)', code: 'RXS-CV-001', term: 'QT prolongation / arrhythmia', hierarchy: ['Cardiac Disorders', 'Conduction Disorders'], synonyms: ['palpitations', 'torsades', 'arrhythmia'], version: 'basic-2026.1', isLicenseVerified: false },
  { id: 't_cns_01', system: 'RxScholar Basic Classification (Unlicensed)', code: 'RXS-CNS-001', term: 'Headache, dizziness, or somnolence', hierarchy: ['Nervous System Disorders', 'General CNS'], synonyms: ['headache', 'dizziness', 'drowsiness'], version: 'basic-2026.1', isLicenseVerified: false },
  { id: 't_resp_01', system: 'RxScholar Basic Classification (Unlicensed)', code: 'RXS-RESP-001', term: 'Dyspnoea / bronchospasm', hierarchy: ['Respiratory Disorders', 'Airway'], synonyms: ['shortness of breath', 'wheezing'], version: 'basic-2026.1', isLicenseVerified: false },
  { id: 't_hem_01', system: 'RxScholar Basic Classification (Unlicensed)', code: 'RXS-HEM-001', term: 'Thrombocytopenia / blood dyscrasia', hierarchy: ['Blood and Lymphatic Disorders', 'Cytopenia'], synonyms: ['low platelets', 'bleeding', 'neutropenia'], version: 'basic-2026.1', isLicenseVerified: false },
  { id: 't_atc_01', system: 'ATC / INN', code: 'J01CR02', term: 'Amoxicillin and beta-lactamase inhibitor', hierarchy: ['J Antiinfectives', 'J01 Antibacterials', 'Penicillins'], synonyms: ['amoxicillin-clavulanate', 'co-amoxiclav'], version: 'ATC-ref', isLicenseVerified: false },
  { id: 't_atc_02', system: 'ATC / INN', code: 'M01AE01', term: 'Ibuprofen', hierarchy: ['M Musculoskeletal', 'M01 Anti-inflammatory', 'NSAID'], synonyms: ['ibuprofen'], version: 'ATC-ref', isLicenseVerified: false },
  { id: 't_atc_03', system: 'ATC / INN', code: 'N02BE01', term: 'Paracetamol (Acetaminophen)', hierarchy: ['N Nervous System', 'N02 Analgesics'], synonyms: ['acetaminophen', 'paracetamol'], version: 'ATC-ref', isLicenseVerified: false },
  { id: 't_atc_04', system: 'ATC / INN', code: 'C10AA05', term: 'Atorvastatin', hierarchy: ['C Cardiovascular', 'C10 Lipid Modifying', 'Statins'], synonyms: ['atorvastatin'], version: 'ATC-ref', isLicenseVerified: false },
  { id: 't_atc_05', system: 'ATC / INN', code: 'A10BA02', term: 'Metformin', hierarchy: ['A Alimentary', 'A10 Antidiabetics', 'Biguanides'], synonyms: ['metformin'], version: 'ATC-ref', isLicenseVerified: false },
];
