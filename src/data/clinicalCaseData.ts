import type { ClinicalCaseScenario, ClinicalSpecialty } from '../types/clinicalCases';
import { CLINICAL_CASES_PART_A } from './clinicalCaseDataPartA';
import { CLINICAL_CASES_PART_B } from './clinicalCaseDataPartB';

export const CLINICAL_CASE_SCENARIOS: ClinicalCaseScenario[] = [
  ...CLINICAL_CASES_PART_A,
  ...CLINICAL_CASES_PART_B,
];

export const CLINICAL_SPECIALTIES: ClinicalSpecialty[] = [
  'Cardiology',
  'Infectious Disease',
  'Endocrinology',
  'Anticoagulation',
  'Pulmonology',
  'Psychiatry & Toxicology',
  'Renal & Electrolytes',
  'Pediatrics',
];
