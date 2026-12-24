import { describe, expect, it } from 'vitest';
import { CLINICAL_CASE_SCENARIOS } from '../../src/data/clinicalCaseData';
import {
  calculateCockcroftGault,
  calculateCurb65,
  calculatePediatricAcetaminophen,
  scoreClinicalCase,
} from '../../src/lib/clinicalCaseScoring';

describe('Clinical Case Studies — Scoring & Calculators', () => {
  it('contains 8 valid patient scenarios with exactly one correct diagnosis per case', () => {
    expect(CLINICAL_CASE_SCENARIOS.length).toBe(8);
    for (const c of CLINICAL_CASE_SCENARIOS) {
      expect(c.diagnosisOptions.filter((d) => d.isCorrect).length).toBe(1);
      expect(c.drpOptions.some((d) => d.isCorrect)).toBe(true);
      expect(c.interventionOptions.some((i) => i.classification === 'optimal')).toBe(true);
      expect(c.monitoringOptions.some((m) => m.isRequired)).toBe(true);
      expect(c.counselingOptions.some((k) => k.isEssential)).toBe(true);
    }
  });

  it('awards 100/100 Mastery for an optimal ADHF care plan', () => {
    const adhf = CLINICAL_CASE_SCENARIOS.find((c) => c.id === 'case-adhf-cardiorenal')!;
    const score = scoreClinicalCase(adhf, {
      orderedWorkupIds: adhf.workupOptions.filter((w) => w.yieldType === 'essential').map((w) => w.id),
      selectedDiagnosisId: adhf.diagnosisOptions.find((d) => d.isCorrect)!.id,
      selectedDrpIds: adhf.drpOptions.filter((d) => d.isCorrect).map((d) => d.id),
      selectedInterventionIds: adhf.interventionOptions.filter((i) => i.classification === 'optimal').map((i) => i.id),
      selectedMonitoringIds: adhf.monitoringOptions.filter((m) => m.isRequired).map((m) => m.id),
      selectedCounselingIds: adhf.counselingOptions.filter((c) => c.isEssential).map((c) => c.id),
      clinicalNote: 'Hold NSAID, lisinopril, spironolactone; initiate IV loop diuretic.',
    });
    expect(score.totalScore).toBe(100);
    expect(score.gradeLabel).toBe('Mastery');
    expect(score.harmfulAlerts).toHaveLength(0);
  });

  it('flags harmful orders and blocks Mastery grade', () => {
    const peds = CLINICAL_CASE_SCENARIOS.find((c) => c.id === 'case-peds-apap-safety')!;
    const aspirin = peds.interventionOptions.find((i) => i.classification === 'harmful')!;
    const score = scoreClinicalCase(peds, {
      orderedWorkupIds: [],
      selectedDiagnosisId: peds.diagnosisOptions.find((d) => d.isCorrect)!.id,
      selectedDrpIds: peds.drpOptions.filter((d) => d.isCorrect).map((d) => d.id),
      selectedInterventionIds: [
        ...peds.interventionOptions.filter((i) => i.classification === 'optimal').map((i) => i.id),
        aspirin.id,
      ],
      selectedMonitoringIds: peds.monitoringOptions.filter((m) => m.isRequired).map((m) => m.id),
      selectedCounselingIds: peds.counselingOptions.filter((c) => c.isEssential).map((c) => c.id),
      clinicalNote: '',
    });
    expect(score.harmfulAlerts.length).toBe(1);
    expect(score.gradeLabel).not.toBe('Mastery');
    expect(score.totalScore).toBeLessThan(100);
  });

  it('computes Cockcroft-Gault CrCl accurately for male and female', () => {
    const male = calculateCockcroftGault({ ageYears: 68, weightKg: 84, scrMgDl: 1.9, sex: 'Male' });
    expect(male.crclMlMin).toBeCloseTo(44.2, 1);
    const female = calculateCockcroftGault({ ageYears: 72, weightKg: 62, scrMgDl: 1.0, sex: 'Female' });
    expect(female.crclMlMin).toBeCloseTo(49.8, 1);
  });

  it('computes CURB-65 and pediatric weight-based acetaminophen doses', () => {
    const curb = calculateCurb65({
      confusion: true,
      bunOver19: true,
      rrOverOrEq30: false,
      lowBp: false,
      age65Plus: true,
    });
    expect(curb.score).toBe(3);

    const peds = calculatePediatricAcetaminophen({
      weightKg: 14,
      doseMgPerKg: 15,
      concentrationMgPer5mL: 160,
    });
    expect(peds.doseMg).toBe(210);
    expect(peds.volumeMl).toBeCloseTo(6.56, 2);
    expect(peds.maxDailyMg).toBe(1050);
  });
});
