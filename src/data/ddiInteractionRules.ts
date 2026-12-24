import { DDIInteractionPair, DDIPresetScenario, DDIMedicineSummary } from '../types';

export interface RawDDIInteractionRule {
  pairKeys: [string, string]; // [medicineIdA, medicineIdB] or generic stems
  genericNames: [string, string];
  severity: 'Contraindicated' | 'Major' | 'Moderate' | 'Minor';
  category:
    | 'Pharmacokinetic (CYP Inhibition)'
    | 'Pharmacokinetic (CYP Induction)'
    | 'Pharmacokinetic (Absorption / Chelation)'
    | 'Pharmacokinetic (Renal Elimination / Clearance)'
    | 'Pharmacokinetic (P-glycoprotein Efflux)'
    | 'Pharmacodynamic (Synergistic Bleeding)'
    | 'Pharmacodynamic (QT Interval Prolongation)'
    | 'Pharmacodynamic (CNS / Respiratory Depression)'
    | 'Pharmacodynamic (Electrolyte / Hyperkalemia)'
    | 'Pharmacodynamic (Antagonistic MOA)'
    | 'Pharmacodynamic (Serotonergic Toxicity)';
  organSystems: (
    | 'Cardiovascular & QT'
    | 'Hepatic & CYP Enzymes'
    | 'Renal & Electrolytes'
    | 'Hematologic & Bleeding'
    | 'Central Nervous System'
    | 'Gastrointestinal & Ulceration'
    | 'Endocrine & Metabolic'
  )[];
  mechanism: string;
  clinicalConsequence: string;
  managementRecommendation: string;
  onset: 'Rapid (< 24h)' | 'Delayed (Days to Weeks)' | 'Variable / Cumulative';
  evidenceLevel: 'Level 1: Controlled Clinical Trials & FDA Label' | 'Level 2: Cohort Studies & Case Reports' | 'Level 3: Pharmacokinetic Extrapolation';
  cypInvolved?: string[];
  contraindicatedReason?: string;
}

export const DDI_INTERACTION_RULES: RawDDIInteractionRule[] = [
  // 1. Clopidogrel + Omeprazole (CYP2C19 competitive bioactivation block)
  {
    pairKeys: ['med-clopidogrel-plavix', 'med-omeprazole-prilosec'],
    genericNames: ['Clopidogrel Bisulfate', 'Omeprazole'],
    severity: 'Major',
    category: 'Pharmacokinetic (CYP Inhibition)',
    organSystems: ['Hepatic & CYP Enzymes', 'Hematologic & Bleeding', 'Cardiovascular & QT'],
    mechanism:
      'Omeprazole is a competitive inhibitor of hepatic CYP2C19. Clopidogrel is a prodrug requiring biotransformation via CYP2C19 into its active thiol metabolite. Co-administration reduces active metabolite formation by ~45% and decreases platelet inhibition by ~40%.',
    clinicalConsequence:
      'Significantly diminished antiplatelet efficacy, increasing the clinical risk of major adverse cardiovascular events (MACE), stent thrombosis, and recurrent myocardial infarction in post-PCI / ACS patients.',
    managementRecommendation:
      'Avoid concurrent use. If gastroprotection is required during dual antiplatelet therapy (DAPT), switch to a PPI with minimal CYP2C19 inhibition (such as Pantoprazole or Rabeprazole) or an H2-receptor antagonist (such as Famotidine).',
    onset: 'Rapid (< 24h)',
    evidenceLevel: 'Level 1: Controlled Clinical Trials & FDA Label',
    cypInvolved: ['CYP2C19'],
  },

  // 2. Warfarin + Ciprofloxacin (CYP1A2 / CYP2C9 inhibition + gut flora disruption)
  {
    pairKeys: ['med-warfarin-coumadin', 'med-ciprofloxacin-cipro'],
    genericNames: ['Warfarin Sodium', 'Ciprofloxacin HCl'],
    severity: 'Major',
    category: 'Pharmacokinetic (CYP Inhibition)',
    organSystems: ['Hematologic & Bleeding', 'Hepatic & CYP Enzymes'],
    mechanism:
      'Ciprofloxacin inhibits CYP1A2 and moderately interferes with CYP2C9 metabolism of the more potent S-warfarin enantiomer. Additionally, broad-spectrum antimicrobial activity eradicates vitamin K2-producing gut microflora, reducing endogenous prothrombin synthesis.',
    clinicalConsequence:
      'Substantial supratherapeutic elevation of International Normalized Ratio (INR), leading to severe or life-threatening hemorrhage (GI bleeding, hematuria, intracranial bleed).',
    managementRecommendation:
      'Closely monitor INR within 48 to 72 hours of starting ciprofloxacin. Anticipate empirical 25% to 50% downward dose titration of warfarin. Counsel patient on bleeding signs (bruising, melena, epistaxis).',
    onset: 'Delayed (Days to Weeks)',
    evidenceLevel: 'Level 1: Controlled Clinical Trials & FDA Label',
    cypInvolved: ['CYP1A2', 'CYP2C9'],
  },

  // 3. Atorvastatin + Clarithromycin (CYP3A4 strong inhibition)
  {
    pairKeys: ['med-atorvastatin-lipitor', 'med-clarithromycin-biaxin'],
    genericNames: ['Atorvastatin Calcium', 'Clarithromycin'],
    severity: 'Major',
    category: 'Pharmacokinetic (CYP Inhibition)',
    organSystems: ['Hepatic & CYP Enzymes', 'Renal & Electrolytes'],
    mechanism:
      'Clarithromycin is a potent mechanism-based inhibitor of hepatic and intestinal CYP3A4 as well as OATP1B1 hepatic uptake transporters. Co-administration increases atorvastatin AUC and Cmax by 3.5 to 5.6-fold.',
    clinicalConsequence:
      'Marked accumulation of active statin in systemic circulation, dramatically elevating the risk of severe drug-induced myopathy and rhabdomyolysis with acute myoglobinuric renal failure.',
    managementRecommendation:
      'Temporary suspension of atorvastatin therapy during the course of clarithromycin therapy is strongly recommended. Alternatively, cap atorvastatin dose at maximum 20 mg/day with intensive monitoring of serum CK and muscle symptoms.',
    onset: 'Delayed (Days to Weeks)',
    evidenceLevel: 'Level 1: Controlled Clinical Trials & FDA Label',
    cypInvolved: ['CYP3A4', 'OATP1B1'],
  },

  // 4. Warfarin + Clopidogrel (Synergistic Pharmacodynamic Bleeding)
  {
    pairKeys: ['med-warfarin-coumadin', 'med-clopidogrel-plavix'],
    genericNames: ['Warfarin Sodium', 'Clopidogrel Bisulfate'],
    severity: 'Major',
    category: 'Pharmacodynamic (Synergistic Bleeding)',
    organSystems: ['Hematologic & Bleeding', 'Gastrointestinal & Ulceration'],
    mechanism:
      'Simultaneous dual pathway anti-hemostatic impairment: Warfarin inhibits vitamin K-dependent coagulation factors (II, VII, IX, X), while Clopidogrel irreversibly inhibits platelet P2Y12 ADP receptors, disabling primary platelet plug formation.',
    clinicalConsequence:
      'Synergistic 3- to 5-fold elevation in major bleeding incidence (gastrointestinal hemorrhage, intracranial bleeding, retroperitoneal hematoma).',
    managementRecommendation:
      'Maintain strict INR target range (typically 2.0 - 2.5). Add proton pump inhibitor gastroprotection (e.g., Pantoprazole). Shorten combination duration to the absolute clinical minimum post-PCI/ACS as guided by AF-PCI consensus guidelines.',
    onset: 'Rapid (< 24h)',
    evidenceLevel: 'Level 1: Controlled Clinical Trials & FDA Label',
  },

  // 5. Tramadol + Fluoxetine (Serotonin Syndrome + CYP2D6 inhibition)
  {
    pairKeys: ['med-tramadol-ultram', 'med-fluoxetine-prozac'],
    genericNames: ['Tramadol HCl', 'Fluoxetine HCl'],
    severity: 'Contraindicated',
    category: 'Pharmacodynamic (Serotonergic Toxicity)',
    organSystems: ['Central Nervous System', 'Hepatic & CYP Enzymes'],
    mechanism:
      'Dual mechanism: (1) Additive serotonergic neurotransmission enhancement via serotonin reuptake inhibition by both agents precipitating central 5-HT overactivation; (2) Fluoxetine is a potent CYP2D6 inhibitor that blocks tramadol bioactivation into its potent mu-opioid O-desmethyltramadol (M1) metabolite, causing parent tramadol accumulation.',
    clinicalConsequence:
      'Life-threatening Serotonin Syndrome (hyperthermia, autonomic instability, clonus, hyperreflexia, delirium, seizures) and decreased analgesic efficacy.',
    managementRecommendation:
      'Avoid concurrent use. Select an alternative non-serotonergic analgesic (e.g., acetaminophen or non-tramadol opioid) or utilize an antidepressant with minimal CYP2D6 and serotonergic interaction risk.',
    onset: 'Rapid (< 24h)',
    evidenceLevel: 'Level 1: Controlled Clinical Trials & FDA Label',
    cypInvolved: ['CYP2D6'],
    contraindicatedReason: 'High risk of fatal Serotonin Syndrome and severe seizure induction.',
  },

  // 6. Lisinopril + Spironolactone (Severe Hyperkalemia Risk)
  {
    pairKeys: ['med-lisinopril-zestril', 'med-spironolactone-aldactone'],
    genericNames: ['Lisinopril Dihydrate', 'Spironolactone'],
    severity: 'Moderate',
    category: 'Pharmacodynamic (Electrolyte / Hyperkalemia)',
    organSystems: ['Cardiovascular & QT', 'Renal & Electrolytes'],
    mechanism:
      'Lisinopril suppresses angiotensin II formation (decreasing adrenal aldosterone secretion), while spironolactone competitively blocks mineralocorticoid receptors in the renal distal tubule and collecting duct, synergistically suppressing urinary potassium excretion.',
    clinicalConsequence:
      'Severe hyperkalemia ([K+] > 5.5 - 6.5 mEq/L), potentially precipitating peaked T-waves, PR prolongation, fatal cardiac conduction arrest, ventricular arrhythmias, or flaccid paralysis.',
    managementRecommendation:
      'Commonly combined with proven mortality benefit in HFrEF; however, intensive monitoring of serum potassium and creatinine is mandatory (baseline, 1 week, 4 weeks, and quarterly). Keep spironolactone dose at 12.5 - 25 mg daily; counsel patient to avoid potassium supplements and salt substitutes.',
    onset: 'Delayed (Days to Weeks)',
    evidenceLevel: 'Level 1: Controlled Clinical Trials & FDA Label',
  },

  // 7. Ciprofloxacin + Clarithromycin (Additive QT Prolongation & TdP)
  {
    pairKeys: ['med-ciprofloxacin-cipro', 'med-clarithromycin-biaxin'],
    genericNames: ['Ciprofloxacin HCl', 'Clarithromycin'],
    severity: 'Contraindicated',
    category: 'Pharmacodynamic (QT Interval Prolongation)',
    organSystems: ['Cardiovascular & QT'],
    mechanism:
      'Both fluoroquinolones (ciprofloxacin) and macrolides (clarithromycin) block cardiac voltage-gated potassium channels (hERG/IKr), delaying ventricular repolarization and synergistically prolonging the corrected QT (QTc) interval.',
    clinicalConsequence:
      'Marked additive QTc prolongation (>500 ms) predisposing to Torsades de Pointes (TdP), polymorphic ventricular tachycardia, ventricular fibrillation, and sudden cardiac death.',
    managementRecommendation:
      'Avoid concurrent administration of two potent QTc-prolonging antimicrobials. Choose an alternative agent without cardiac electrophysiological repolarization liabilities.',
    onset: 'Rapid (< 24h)',
    evidenceLevel: 'Level 1: Controlled Clinical Trials & FDA Label',
    contraindicatedReason: 'Synergistic cardiac hERG channel blockade with severe risk of Torsades de Pointes and sudden cardiac arrest.',
  },

  // 8. Clarithromycin + Digoxin (P-glycoprotein efflux inhibition)
  {
    pairKeys: ['med-clarithromycin-biaxin', 'med-digoxin-lanoxin'],
    genericNames: ['Clarithromycin', 'Digoxin'],
    severity: 'Major',
    category: 'Pharmacokinetic (P-glycoprotein Efflux)',
    organSystems: ['Cardiovascular & QT', 'Gastrointestinal & Ulceration'],
    mechanism:
      'Clarithromycin is a potent inhibitor of intestinal and renal P-glycoprotein (MDR1/ABCB1) efflux transporters. It increases digoxin oral absorption and decreases renal tubular secretion, doubling serum digoxin concentrations.',
    clinicalConsequence:
      'Digitalis toxicity: severe bradycardia, AV block, ventricular ectopy/arrhythmias, nausea, vomiting, yellow-green visual halos (xanthopsia), and confusion.',
    managementRecommendation:
      'Reduce digoxin dose by 30% to 50% upon initiating clarithromycin. Perform baseline and follow-up serum digoxin level monitoring (target range 0.5 - 0.9 ng/mL for heart failure) and monitor ECG/electrolytes.',
    onset: 'Rapid (< 24h)',
    evidenceLevel: 'Level 1: Controlled Clinical Trials & FDA Label',
  },

  // 9. Spironolactone + Digoxin (Renal clearance reduction)
  {
    pairKeys: ['med-spironolactone-aldactone', 'med-digoxin-lanoxin'],
    genericNames: ['Spironolactone', 'Digoxin'],
    severity: 'Moderate',
    category: 'Pharmacokinetic (Renal Elimination / Clearance)',
    organSystems: ['Cardiovascular & QT', 'Renal & Electrolytes'],
    mechanism:
      'Spironolactone and its canrenone metabolites decrease renal tubular secretion of digoxin and can cross-react in older radioimmunoassays, increasing apparent serum digoxin concentrations by 15% to 30%.',
    clinicalConsequence:
      'Elevated risk of digoxin-induced cardiac arrhythmias and toxicity, particularly in patients with baseline borderline renal function.',
    managementRecommendation:
      'Monitor serum digoxin concentrations and serum potassium closely. Adjust digoxin dosage to maintain therapeutic serum levels (0.5 to 0.9 ng/mL).',
    onset: 'Delayed (Days to Weeks)',
    evidenceLevel: 'Level 2: Cohort Studies & Case Reports',
  },

  // 10. Omeprazole + Levothyroxine (Gastric pH elevation / decreased absorption)
  {
    pairKeys: ['med-omeprazole-prilosec', 'med-levothyroxine-synthroid'],
    genericNames: ['Omeprazole', 'Levothyroxine Sodium'],
    severity: 'Moderate',
    category: 'Pharmacokinetic (Absorption / Chelation)',
    organSystems: ['Endocrine & Metabolic', 'Gastrointestinal & Ulceration'],
    mechanism:
      'Levothyroxine dissolution and intestinal absorption is highly dependent on an acidic gastric microenvironment. Omeprazole-induced hypochlorhydria significantly impairs thyroxine dissolution and bioavailability.',
    clinicalConsequence:
      'Subtherapeutic thyroid hormone levels, elevated Serum Thyroid-Stimulating Hormone (TSH), and recurrence of hypothyroid symptoms (fatigue, weight gain, cold intolerance).',
    managementRecommendation:
      'Take levothyroxine on an empty stomach at least 4 hours before omeprazole or switch to liquid or soft-gel levothyroxine formulations that are less dependent on gastric acid. Monitor TSH 6 to 8 weeks after starting or stopping PPI.',
    onset: 'Delayed (Days to Weeks)',
    evidenceLevel: 'Level 1: Controlled Clinical Trials & FDA Label',
  },

  // 11. Ciprofloxacin + Levothyroxine (Chelation / Absorption interference)
  {
    pairKeys: ['med-ciprofloxacin-cipro', 'med-levothyroxine-synthroid'],
    genericNames: ['Ciprofloxacin HCl', 'Levothyroxine Sodium'],
    severity: 'Moderate',
    category: 'Pharmacokinetic (Absorption / Chelation)',
    organSystems: ['Endocrine & Metabolic', 'Gastrointestinal & Ulceration'],
    mechanism:
      'Ciprofloxacin forms insoluble chelation complexes with thyroxine molecules in the gastrointestinal tract, markedly reducing levothyroxine absorption by 30% to 50%.',
    clinicalConsequence:
      'Transient loss of hypothyroid control with elevated TSH.',
    managementRecommendation:
      'Separate oral administration times by at least 4 to 6 hours. Monitor clinical thyroid symptoms in prolonged antimicrobial courses.',
    onset: 'Rapid (< 24h)',
    evidenceLevel: 'Level 2: Cohort Studies & Case Reports',
  },

  // 12. Metformin + Ciprofloxacin (OCT2 / MATE renal elimination competition)
  {
    pairKeys: ['med-metformin-glucophage', 'med-ciprofloxacin-cipro'],
    genericNames: ['Metformin HCl', 'Ciprofloxacin HCl'],
    severity: 'Moderate',
    category: 'Pharmacokinetic (Renal Elimination / Clearance)',
    organSystems: ['Renal & Electrolytes', 'Endocrine & Metabolic'],
    mechanism:
      'Ciprofloxacin inhibits renal Organic Cation Transporter 2 (OCT2) and Multidrug and Toxin Extrusion (MATE) transporters responsible for renal tubular excretion of metformin, increasing metformin AUC by 20% to 40%.',
    clinicalConsequence:
      'Increased risk of hypoglycemia and, in patients with pre-existing renal impairment, elevated risk of metformin-associated lactic acidosis (MALA).',
    managementRecommendation:
      'Monitor blood glucose more frequently during ciprofloxacin therapy. Ensure adequate hydration and assess renal function (eGFR).',
    onset: 'Delayed (Days to Weeks)',
    evidenceLevel: 'Level 2: Cohort Studies & Case Reports',
  },

  // 13. Fluoxetine + Warfarin (CYP2C9 inhibition + platelet serotonergic depletion)
  {
    pairKeys: ['med-fluoxetine-prozac', 'med-warfarin-coumadin'],
    genericNames: ['Fluoxetine HCl', 'Warfarin Sodium'],
    severity: 'Major',
    category: 'Pharmacokinetic (CYP Inhibition)',
    organSystems: ['Hematologic & Bleeding', 'Hepatic & CYP Enzymes'],
    mechanism:
      'Fluoxetine and its metabolite norfluoxetine inhibit CYP2C9 (warfarin metabolism) and impair platelet aggregation via intra-platelet serotonin depletion.',
    clinicalConsequence:
      'Elevated INR and synergistic 2.5-fold increase in gastrointestinal and systemic bleeding risk.',
    managementRecommendation:
      'Monitor INR weekly upon initiating or adjusting fluoxetine. Counsel patient on bleeding precautions and consider lower initial warfarin titration.',
    onset: 'Delayed (Days to Weeks)',
    evidenceLevel: 'Level 1: Controlled Clinical Trials & FDA Label',
    cypInvolved: ['CYP2C9', 'CYP2C19'],
  },

  // 14. Fluoxetine + Clopidogrel (CYP2C19 inhibition)
  {
    pairKeys: ['med-fluoxetine-prozac', 'med-clopidogrel-plavix'],
    genericNames: ['Fluoxetine HCl', 'Clopidogrel Bisulfate'],
    severity: 'Moderate',
    category: 'Pharmacokinetic (CYP Inhibition)',
    organSystems: ['Hepatic & CYP Enzymes', 'Hematologic & Bleeding'],
    mechanism:
      'Fluoxetine is a moderate inhibitor of CYP2C19, decreasing clopidogrel biotransformation into active antiplatelet metabolite.',
    clinicalConsequence:
      'Attenuated platelet inhibition with potential increase in thrombotic events.',
    managementRecommendation:
      'Consider alternative SSRIs with minimal CYP2C19 inhibition (e.g., Sertraline or Escitalopram) for patients receiving clopidogrel.',
    onset: 'Delayed (Days to Weeks)',
    evidenceLevel: 'Level 2: Cohort Studies & Case Reports',
    cypInvolved: ['CYP2C19'],
  },

  // 15. Tramadol + Warfarin (CYP2D6 / CYP3A4 competition + INR enhancement)
  {
    pairKeys: ['med-tramadol-ultram', 'med-warfarin-coumadin'],
    genericNames: ['Tramadol HCl', 'Warfarin Sodium'],
    severity: 'Moderate',
    category: 'Pharmacokinetic (CYP Inhibition)',
    organSystems: ['Hematologic & Bleeding'],
    mechanism:
      'Tramadol co-administration has been reported to competitively inhibit CYP metabolism and displace warfarin protein binding, causing unpredictable INR spikes.',
    clinicalConsequence:
      'Increased INR with elevated risk of bleeding and bruising.',
    managementRecommendation:
      'Monitor INR within 3 to 5 days of starting tramadol in patients on stable warfarin anticoagulation.',
    onset: 'Delayed (Days to Weeks)',
    evidenceLevel: 'Level 2: Cohort Studies & Case Reports',
  },

  // 16. Lisinopril + Allopurinol / Metformin (Renal function & Lactic Acidosis synergy)
  {
    pairKeys: ['med-lisinopril-zestril', 'med-metformin-glucophage'],
    genericNames: ['Lisinopril Dihydrate', 'Metformin HCl'],
    severity: 'Minor',
    category: 'Pharmacokinetic (Renal Elimination / Clearance)',
    organSystems: ['Renal & Electrolytes', 'Endocrine & Metabolic'],
    mechanism:
      'ACE inhibitors alter renal hemodynamics by dilating the efferent arteriole, which in dehydrated or vulnerable patients can cause acute drops in GFR, impairing metformin renal clearance.',
    clinicalConsequence:
      'Enhanced metformin accumulation during acute kidney injury episodes.',
    managementRecommendation:
      'Routine renal monitoring (eGFR, serum creatinine). Instruct patient to temporarily withhold metformin and ACEi during acute dehydrating illnesses (gastroenteritis).',
    onset: 'Delayed (Days to Weeks)',
    evidenceLevel: 'Level 3: Pharmacokinetic Extrapolation',
  },

  // 17. Clarithromycin + Fluoxetine (CYP3A4 inhibition + Additive QT prolongation)
  {
    pairKeys: ['med-clarithromycin-biaxin', 'med-fluoxetine-prozac'],
    genericNames: ['Clarithromycin', 'Fluoxetine HCl'],
    severity: 'Major',
    category: 'Pharmacodynamic (QT Interval Prolongation)',
    organSystems: ['Cardiovascular & QT', 'Hepatic & CYP Enzymes'],
    mechanism:
      'Clarithromycin inhibits CYP3A4-mediated fluoxetine elimination, while both agents independently prolong cardiac ventricular repolarization.',
    clinicalConsequence:
      'High risk of marked QTc prolongation, ventricular arrhythmias, and CNS serotonergic symptoms.',
    managementRecommendation:
      'Avoid combination when feasible. If mandatory, obtain baseline and serial ECGs, monitor electrolytes (potassium, magnesium), and counsel on palpitations/syncope.',
    onset: 'Rapid (< 24h)',
    evidenceLevel: 'Level 1: Controlled Clinical Trials & FDA Label',
    cypInvolved: ['CYP3A4'],
  },

  // 18. Paracetamol (Acetaminophen) + Warfarin (Glucuronidation competition & toxic metabolite INR effect)
  {
    pairKeys: ['med-paracetamol-tylenol', 'med-warfarin-coumadin'],
    genericNames: ['Acetaminophen / Paracetamol', 'Warfarin Sodium'],
    severity: 'Moderate',
    category: 'Pharmacokinetic (CYP Inhibition)',
    organSystems: ['Hematologic & Bleeding', 'Hepatic & CYP Enzymes'],
    mechanism:
      'Chronic high-dose acetaminophen (>2 g/day for >3-5 consecutive days) produces NAPQI metabolites that inhibit vitamin K-dependent carboxylase and competitively interact with warfarin metabolism.',
    clinicalConsequence:
      'Significant elevation in INR by 0.5 to 1.5 units, elevating bleeding susceptibility.',
    managementRecommendation:
      'Occasional single doses (e.g. 500-1000 mg PRN) are generally safe and preferred over NSAIDs; however, for continuous scheduled therapy lasting >3 days, limit paracetamol dose to <2 g/day and monitor INR regularly.',
    onset: 'Delayed (Days to Weeks)',
    evidenceLevel: 'Level 1: Controlled Clinical Trials & FDA Label',
  },
];

export const DDI_PRESET_SCENARIOS: DDIPresetScenario[] = [
  {
    id: 'preset-cardio-triple',
    title: 'Post-PCI / ACS Cardiovascular Regimen',
    subtitle: 'Atorvastatin + Clopidogrel + Omeprazole + Warfarin',
    category: 'Cardiovascular',
    description:
      'High-risk polypharmacy commonly encountered in patients post-percutaneous coronary intervention (PCI) with atrial fibrillation. Evaluates CYP2C19 bioactivation blockade, dual pathway bleeding synergy, and statin interactions.',
    medicineIds: [
      'med-atorvastatin-lipitor',
      'med-clopidogrel-plavix',
      'med-omeprazole-prilosec',
      'med-warfarin-coumadin',
    ],
    expectedHighRiskAlerts: 'CYP2C19 Clopidogrel Efficacy Failure & Major Synergistic Bleeding Risk',
  },
  {
    id: 'preset-antimicrobial-cardiac',
    title: 'Critical Antimicrobial & QT Risk Regimen',
    subtitle: 'Clarithromycin + Ciprofloxacin + Fluoxetine + Digoxin',
    category: 'Critical Care',
    description:
      'Simulates concurrent macrolide + fluoroquinolone prescription in a patient on neuropsychiatric and cardiovascular medications. Highlights synergistic hERG cardiac channel blockade and P-gp efflux inhibition.',
    medicineIds: [
      'med-clarithromycin-biaxin',
      'med-ciprofloxacin-cipro',
      'med-fluoxetine-prozac',
      'med-digoxin-lanoxin',
    ],
    expectedHighRiskAlerts: 'CONTRAINDICATED: Synergistic Torsades de Pointes (TdP) & Digoxin Toxicity',
  },
  {
    id: 'preset-hfref-renal',
    title: 'Heart Failure & Hypertension Therapy',
    subtitle: 'Lisinopril + Spironolactone + Digoxin + Metformin',
    category: 'Cardiovascular',
    description:
      'Standard guideline-directed medical therapy for HFrEF and Type 2 Diabetes. Assesses potassium retention, renal clearance dynamics, and digitalis monitoring parameters.',
    medicineIds: [
      'med-lisinopril-zestril',
      'med-spironolactone-aldactone',
      'med-digoxin-lanoxin',
      'med-metformin-glucophage',
    ],
    expectedHighRiskAlerts: 'Hyperkalemia Synergy & Digoxin Clearance Elevation',
  },
  {
    id: 'preset-neuro-pain',
    title: 'Psychiatry & Analgesic Combination',
    subtitle: 'Fluoxetine + Tramadol + Warfarin + Acetaminophen',
    category: 'Psychiatry & Pain',
    description:
      'Evaluates severe serotonergic neurotoxicity when combining an SSRI with a synthetic opioid (Tramadol), alongside anticoagulant INR interaction monitoring.',
    medicineIds: [
      'med-fluoxetine-prozac',
      'med-tramadol-ultram',
      'med-warfarin-coumadin',
      'med-paracetamol-tylenol',
    ],
    expectedHighRiskAlerts: 'CONTRAINDICATED: Serotonin Syndrome & CYP2D6 Metabolic Blockade',
  },
  {
    id: 'preset-geriatric-metabolic',
    title: 'Geriatric Metabolic & Endocrine Regimen',
    subtitle: 'Metformin + Levothyroxine + Omeprazole + Atorvastatin',
    category: 'Geriatric Polypharmacy',
    description:
      'Frequent chronic combination for elderly patients with hypothyroidism, dyslipidemia, T2DM, and GERD. Examines gastric pH absorption impediments and long-term metabolic tolerance.',
    medicineIds: [
      'med-metformin-glucophage',
      'med-levothyroxine-synthroid',
      'med-omeprazole-prilosec',
      'med-atorvastatin-lipitor',
    ],
    expectedHighRiskAlerts: 'PPI-Induced Levothyroxine Malabsorption & Renal Hemodynamic Safety',
  },
];
