import type {
  CaseScoreBreakdown,
  CaseSubmissionDraft,
  ClinicalCaseScenario,
} from '../types/clinicalCases';

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function scoreClinicalCase(
  scenario: ClinicalCaseScenario,
  draft: CaseSubmissionDraft
): CaseScoreBreakdown {
  // 1. Diagnosis Accuracy (30 pts)
  const chosenDx = scenario.diagnosisOptions.find((d) => d.id === draft.selectedDiagnosisId);
  const diagnosisScore = chosenDx?.isCorrect ? 30 : 0;

  // 2. DRP Identification (20 pts)
  const trueDrps = scenario.drpOptions.filter((d) => d.isCorrect);
  const selectedDrpSet = new Set(draft.selectedDrpIds);
  const tpDrp = trueDrps.filter((d) => selectedDrpSet.has(d.id)).length;
  const fpDrp = scenario.drpOptions.filter((d) => !d.isCorrect && selectedDrpSet.has(d.id)).length;
  const rawDrp =
    trueDrps.length > 0 ? ((tpDrp / trueDrps.length) * 20) - fpDrp * 4 : 20;
  const drpScore = Math.round(clamp(rawDrp, 0, 20));
  const missedDrps = trueDrps
    .filter((d) => !selectedDrpSet.has(d.id))
    .map((d) => `${d.category}: ${d.statement}`);

  // 3. Therapeutic Interventions & Safety (30 pts)
  const optimalInts = scenario.interventionOptions.filter((i) => i.classification === 'optimal');
  const selectedIntSet = new Set(draft.selectedInterventionIds);
  const tpInt = optimalInts.filter((i) => selectedIntSet.has(i.id)).length;
  const acceptableCount = scenario.interventionOptions.filter(
    (i) => i.classification === 'acceptable' && selectedIntSet.has(i.id)
  ).length;
  const suboptimalCount = scenario.interventionOptions.filter(
    (i) => i.classification === 'suboptimal' && selectedIntSet.has(i.id)
  ).length;
  const harmfulChosen = scenario.interventionOptions.filter(
    (i) => i.classification === 'harmful' && selectedIntSet.has(i.id)
  );

  const baseInt =
    optimalInts.length > 0 ? (tpInt / optimalInts.length) * 30 : 30;
  const rawInt =
    baseInt + acceptableCount * 1.5 - suboptimalCount * 4 - harmfulChosen.length * 12;
  const interventionScore = Math.round(clamp(rawInt, 0, 30));

  const harmfulAlerts = harmfulChosen.map((i) => ({
    order: i.order,
    alert: i.safetyAlert || i.rationale,
  }));
  const missedEssentialInterventions = optimalInts
    .filter((i) => !selectedIntSet.has(i.id))
    .map((i) => `${i.actionType}: ${i.order}`);

  // 4. Monitoring (12 pts) + Counseling (8 pts) = 20 pts
  const reqMon = scenario.monitoringOptions.filter((m) => m.isRequired);
  const selMonSet = new Set(draft.selectedMonitoringIds);
  const tpMon = reqMon.filter((m) => selMonSet.has(m.id)).length;
  const fpMon = scenario.monitoringOptions.filter((m) => !m.isRequired && selMonSet.has(m.id)).length;
  const monScore = clamp(
    reqMon.length > 0 ? (tpMon / reqMon.length) * 12 - fpMon * 2 : 12,
    0,
    12
  );

  const reqCounsel = scenario.counselingOptions.filter((c) => c.isEssential);
  const selCounselSet = new Set(draft.selectedCounselingIds);
  const tpCounsel = reqCounsel.filter((c) => selCounselSet.has(c.id)).length;
  const fpCounsel = scenario.counselingOptions.filter((c) => !c.isEssential && selCounselSet.has(c.id)).length;
  const counselScore = clamp(
    reqCounsel.length > 0 ? (tpCounsel / reqCounsel.length) * 8 - fpCounsel * 1.5 : 8,
    0,
    8
  );
  const monitoringCounselingScore = Math.round(clamp(monScore + counselScore, 0, 20));

  const missedMonitoring = reqMon
    .filter((m) => !selMonSet.has(m.id))
    .map((m) => `${m.parameter} (${m.timeframe})`);
  const missedCounseling = reqCounsel
    .filter((c) => !selCounselSet.has(c.id))
    .map((c) => c.point);

  // Diagnostic workup efficiency feedback (qualitative, non-punitive learning signal)
  const essentialWorkups = scenario.workupOptions.filter((w) => w.yieldType === 'essential');
  const orderedEssential = essentialWorkups.filter((w) => draft.orderedWorkupIds.includes(w.id)).length;
  const orderedUnnecessary = scenario.workupOptions.filter(
    (w) => w.yieldType === 'unnecessary' && draft.orderedWorkupIds.includes(w.id)
  ).length;
  const workupEfficiencyNote =
    orderedEssential === essentialWorkups.length && orderedUnnecessary === 0
      ? `Targeted workup: ordered all ${essentialWorkups.length} high-yield checks with no low-value tests.`
      : `Ordered ${orderedEssential} of ${essentialWorkups.length} essential workups${
          orderedUnnecessary > 0 ? ` and ${orderedUnnecessary} low-yield test(s).` : '.'
        }`;

  const totalScore = Math.round(
    clamp(diagnosisScore + drpScore + interventionScore + monitoringCounselingScore, 0, 100)
  );

  const gradeLabel: CaseScoreBreakdown['gradeLabel'] =
    harmfulChosen.length === 0 && totalScore >= 85
      ? 'Mastery'
      : harmfulChosen.length === 0 && totalScore >= 70
      ? 'Proficient'
      : totalScore >= 50
      ? 'Developing'
      : 'Needs Review';

  return {
    diagnosisScore,
    drpScore,
    interventionScore,
    monitoringCounselingScore,
    workupEfficiencyNote,
    totalScore,
    gradeLabel,
    harmfulAlerts,
    missedEssentialInterventions,
    missedDrps,
    missedMonitoring,
    missedCounseling,
  };
}

export function calculateCockcroftGault(params: {
  ageYears: number;
  weightKg: number;
  scrMgDl: number;
  sex: 'Male' | 'Female';
}): { crclMlMin: number; stageNote: string } {
  const { ageYears, weightKg, scrMgDl, sex } = params;
  if (ageYears <= 0 || ageYears >= 140 || weightKg <= 0 || scrMgDl <= 0) {
    return { crclMlMin: 0, stageNote: 'Enter valid positive age, weight, and SCr values.' };
  }
  const base = ((140 - ageYears) * weightKg) / (72 * scrMgDl);
  const crcl = Math.round((sex === 'Female' ? base * 0.85 : base) * 10) / 10;
  let stageNote = 'Normal/mildly preserved clearance (confirm with eGFR and clinical context).';
  if (crcl < 15) stageNote = 'Severe impairment (<15 mL/min): avoid renally cleared toxic agents; consult nephrology.';
  else if (crcl < 30) stageNote = 'Marked impairment (15–29 mL/min): major dose reductions/avoidance (e.g., metformin contraindicated).';
  else if (crcl < 45) stageNote = 'Moderate-severe impairment (30–44 mL/min): review metformin max dose, DOACs, and nephrotoxins.';
  else if (crcl < 60) stageNote = 'Moderate impairment (45–59 mL/min): screen antimicrobials and NSAID exposure closely.';
  return { crclMlMin: crcl, stageNote };
}

export function calculateCurb65(params: {
  confusion: boolean;
  bunOver19: boolean;
  rrOverOrEq30: boolean;
  lowBp: boolean;
  age65Plus: boolean;
}): { score: number; recommendation: string } {
  const score =
    (params.confusion ? 1 : 0) +
    (params.bunOver19 ? 1 : 0) +
    (params.rrOverOrEq30 ? 1 : 0) +
    (params.lowBp ? 1 : 0) +
    (params.age65Plus ? 1 : 0);
  if (score <= 1) {
    return {
      score,
      recommendation: 'Low mortality risk (~1.5%): outpatient care is generally appropriate if reliable oral intake and follow-up.',
    };
  }
  if (score === 2) {
    return {
      score,
      recommendation: 'Intermediate risk (~9%): consider short inpatient observation or closely supervised outpatient treatment.',
    };
  }
  return {
    score,
    recommendation: 'High mortality risk (≥22%): hospital admission required; evaluate for ICU if score is 4–5.',
  };
}

export function calculatePediatricAcetaminophen(params: {
  weightKg: number;
  doseMgPerKg: number;
  concentrationMgPer5mL: number;
}): { doseMg: number; volumeMl: number; maxDailyMg: number; safetyNote: string } {
  const { weightKg, doseMgPerKg, concentrationMgPer5mL } = params;
  if (weightKg <= 0 || doseMgPerKg <= 0 || concentrationMgPer5mL <= 0) {
    return { doseMg: 0, volumeMl: 0, maxDailyMg: 0, safetyNote: 'Enter valid positive numbers.' };
  }
  const doseMg = Math.round(weightKg * doseMgPerKg * 10) / 10;
  const volumeMl = Math.round((doseMg / (concentrationMgPer5mL / 5)) * 100) / 100;
  const maxDailyMg = Math.round(Math.min(weightKg * 75, 4000));
  const exceedsSingle = doseMgPerKg > 15 || doseMg > 1000;
  const safetyNote = exceedsSingle
    ? 'Caution: exceeds standard single dose range (10–15 mg/kg/dose, max 1000 mg/dose).'
    : `Within typical 10–15 mg/kg range every 4–6 h PRN. Max daily total: ${maxDailyMg} mg/day (account for ALL combo OTC products).`;
  return { doseMg, volumeMl, maxDailyMg, safetyNote };
}
