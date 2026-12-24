import {
  ADREntry,
  ADRCaseStudy,
  SignalDetectionMetric,
  ADRRegulatoryWarning,
} from '../types';

export const ADR_DATABASE: ADREntry[] = [
  {
    id: 'adr-abacavir-hla-hypersensitivity',
    drugGenericName: 'Abacavir',
    drugBrandNames: ['Ziagen', 'Epzicom', 'Triumeq'],
    drugClass: 'Nucleoside Reverse Transcriptase Inhibitor (NRTI)',
    reactionName: 'Abacavir Hypersensitivity Reaction (AHR)',
    medDraSoc: 'Immune system disorders',
    medDraPt: 'Drug hypersensitivity syndrome',
    severity: 'Life-Threatening / Fatal',
    frequency: 'Common (1-10%)',
    rawlsThompsonType: 'Type B (Bizarre/Idiosyncratic)',
    onsetTiming: 'Delayed (Days to Weeks)',
    riskFactors: [
      'Presence of HLA-B*57:01 allele (odds ratio > 1000)',
      'Previous unconfirmed rash with abacavir',
    ],
    pharmacogenomicBiomarkers: [
      {
        gene: 'HLA-B',
        allele: 'HLA-B*57:01',
        riskDescription:
          'Abacavir binds specifically within the antigen-binding groove of the HLA-B*57:01 molecule, altering the stereochemistry and presenting novel self-peptides, triggering an acute polyclonal CD8+ T-cell autoimmune attack.',
        testingRecommendation:
          'Mandatory prospective genetic screening before initiating abacavir. Patients testing positive for HLA-B*57:01 must never receive abacavir.',
      },
    ],
    clinicalManifestations:
      'Multi-organ syndrome characterized by high fever, maculopapular rash, gastrointestinal distress (nausea, vomiting, abdominal pain), severe malaise/fatigue, and respiratory symptoms (dyspnea, pharyngitis, cough).',
    preventionAndMitigation:
      'Universal pre-treatment HLA-B*57:01 screening has reduced the incidence of AHR from ~8% to <0.5%. Document HLA status in electronic health record (EHR).',
    treatmentAndAntidotes:
      'Immediately and permanently discontinue abacavir. Provide supportive care and systemic corticosteroids if indicated. Rechallenge is STRICTLY CONTRAINDICATED as it can cause fatal anaphylactoid cardiovascular collapse within hours.',
    regulatoryWarnings: [
      {
        agency: 'FDA',
        warningType: 'Boxed Warning',
        date: '2008-07-24',
        summary:
          'Fatal hypersensitivity reactions: Screen for the HLA-B*57:01 allele prior to initiating therapy. Discontinue immediately if hypersensitivity is suspected; never restart.',
        url: 'https://www.accessdata.fda.gov/scripts/cder/daf/',
      },
    ],
    references: [
      {
        title: 'Prospective HLA-B*5701 screening to prevent abacavir hypersensitivity (PREDICT-1)',
        source: 'New England Journal of Medicine',
        pmidOrDoi: 'PMID: 18256392',
      },
    ],
    tags: ['HLA-B*5701', 'Pharmacogenomics', 'Boxed Warning', 'Immunology', 'HIV'],
  },
  {
    id: 'adr-carbamazepine-sjs-ten',
    drugGenericName: 'Carbamazepine',
    drugBrandNames: ['Tegretol', 'Carbatrol'],
    drugClass: 'Anticonvulsant / Mood Stabilizer (Voltage-Gated Sodium Channel Blocker)',
    reactionName: 'Stevens-Johnson Syndrome (SJS) & Toxic Epidermal Necrolysis (TEN)',
    medDraSoc: 'Skin and subcutaneous tissue disorders',
    medDraPt: 'Toxic epidermal necrolysis',
    severity: 'Life-Threatening / Fatal',
    frequency: 'Rare (0.01-0.1%)',
    rawlsThompsonType: 'Type B (Bizarre/Idiosyncratic)',
    onsetTiming: 'Delayed (Days to Weeks)',
    riskFactors: [
      'Asian ancestry carrying HLA-B*15:02 (Han Chinese, Thai, Malaysian, Filipino)',
      'European ancestry carrying HLA-A*31:01',
      'Rapid dose escalation',
    ],
    pharmacogenomicBiomarkers: [
      {
        gene: 'HLA-B',
        allele: 'HLA-B*15:02',
        riskDescription:
          'HLA-B*15:02 protein binds carbamazepine directly, activating cytotoxic T-lymphocytes and NK cells that release granulysin, perforin, and granzyme B, causing massive keratinocyte apoptosis.',
        testingRecommendation:
          'Mandatory genetic testing for HLA-B*15:02 in patients of Asian descent prior to carbamazepine initiation.',
      },
      {
        gene: 'HLA-A',
        allele: 'HLA-A*31:01',
        riskDescription:
          'Associated with increased risk of SJS/TEN, DRESS, and maculopapular exanthema in European, Japanese, and Korean populations.',
        testingRecommendation:
          'Recommended in patients of European or Japanese descent where feasible.',
      },
    ],
    clinicalManifestations:
      'Prodromal flu-like illness followed by painful erythematous purpuric macules rapidly evolving into extensive epidermal detachment (>30% BSA in TEN; <10% in SJS), positive Nikolsky sign, and severe mucosal ulceration (oral, ocular, urogenital).',
    preventionAndMitigation:
      'Avoid carbamazepine and chemically related tricyclic anticonvulsants (Oxcarbazepine, Phenytoin) in HLA-B*15:02 positive patients. Advise prompt reporting of any rash.',
    treatmentAndAntidotes:
      'Immediate drug cessation, transfer to a specialized burn ICU, fluid/electrolyte stabilization, high-dose IVIG (Intravenous Immunoglobulin), Cyclosporine, or Etanercept.',
    regulatoryWarnings: [
      {
        agency: 'FDA',
        warningType: 'Boxed Warning',
        date: '2007-12-12',
        summary:
          'Serious dermatologic reactions including toxic epidermal necrolysis and Stevens-Johnson syndrome: Screen for HLA-B*15:02 in genetically at-risk populations.',
      },
    ],
    references: [
      {
        title: 'A marker for Stevens-Johnson syndrome: Association with HLA-B*1502',
        source: 'Nature',
        pmidOrDoi: 'PMID: 15057288',
      },
    ],
    tags: ['HLA-B*1502', 'HLA-A*3101', 'SJS/TEN', 'Dermatology', 'Neurology'],
  },
  {
    id: 'adr-amiodarone-pulmonary-fibrosis',
    drugGenericName: 'Amiodarone',
    drugBrandNames: ['Cordarone', 'Pacerone', 'Nexterone'],
    drugClass: 'Class III Antiarrhythmic (Multi-Channel Blocker)',
    reactionName: 'Amiodarone-Induced Pulmonary Toxicity (AIPT) / Interstitial Pneumonitis',
    medDraSoc: 'Respiratory, thoracic and mediastinal disorders',
    medDraPt: 'Pneumonitis',
    severity: 'Severe',
    frequency: 'Common (1-10%)',
    rawlsThompsonType: 'Type C (Chronic)',
    onsetTiming: 'Latent (Months to Years)',
    riskFactors: [
      'Cumulative maintenance dose (>400 mg/day)',
      'Treatment duration > 12 months',
      'Pre-existing chronic lung disease',
      'Advanced age',
    ],
    clinicalManifestations:
      'Insidious exertional dyspnea, non-productive dry cough, pleuritic chest pain, bilateral basilar crackles, weight loss, and hypoxemia. High-resolution chest CT shows ground-glass opacities and "foamy alveolar macrophages" on bronchoalveolar lavage (BAL).',
    preventionAndMitigation:
      'Maintain lowest effective dose (typically ≤ 200 mg/day). Perform baseline and annual chest radiography and pulmonary function tests with DLCO (Diffusion capacity of the lung for carbon monoxide).',
    treatmentAndAntidotes:
      'Discontinue amiodarone immediately (note long terminal elimination half-life of 40-60 days due to massive lipophilic tissue storage). Initiate high-dose systemic corticosteroid therapy (Prednisone 40-60 mg/day tapered over several months).',
    regulatoryWarnings: [
      {
        agency: 'FDA',
        warningType: 'Boxed Warning',
        date: '2015-03-01',
        summary:
          'Fatal pulmonary toxicity, hepatotoxicity, and proarrhythmic exacerbation: Only indicated for life-threatening recurrent ventricular fibrillation or hemodynamically unstable ventricular tachycardia.',
      },
    ],
    references: [
      {
        title: 'Amiodarone pulmonary toxicity: Clinical presentation, diagnosis, and management',
        source: 'Chest',
        pmidOrDoi: 'PMID: 15302833',
      },
    ],
    tags: ['Boxed Warning', 'Pulmonary Toxicity', 'DLCO', 'Cardiology', 'Long Half-Life'],
  },
  {
    id: 'adr-clozapine-agranulocytosis',
    drugGenericName: 'Clozapine',
    drugBrandNames: ['Clozaril', 'Fazaclo', 'Versacloz'],
    drugClass: 'Second-Generation Atypical Antipsychotic',
    reactionName: 'Severe Neutropenia & Agranulocytosis (ANC < 500/µL)',
    medDraSoc: 'Blood and lymphatic system disorders',
    medDraPt: 'Agranulocytosis',
    severity: 'Life-Threatening / Fatal',
    frequency: 'Uncommon (0.1-1%)',
    rawlsThompsonType: 'Type B (Bizarre/Idiosyncratic)',
    onsetTiming: 'Delayed (Days to Weeks)',
    riskFactors: [
      'First 18 weeks of treatment (peak vulnerability)',
      'Female sex, elderly patients',
      'HLA-DQB1 and HLA-B polymorphisms',
    ],
    clinicalManifestations:
      'Sudden onset of high fever, severe sore throat (pharyngitis), oral ulcerations, rigors, and life-threatening sepsis without localized signs due to complete absence of circulating neutrophils.',
    preventionAndMitigation:
      'Mandatory participation in national Clozapine REMS (Risk Evaluation and Mitigation Strategy) program. Mandatory absolute neutrophil count (ANC) monitoring: Weekly for months 1-6, every 2 weeks for months 7-12, and every 4 weeks thereafter.',
    treatmentAndAntidotes:
      'Immediately stop clozapine if ANC < 1000/µL. If ANC < 500/µL (agranulocytosis), admit to protective isolation, administer Granulocyte Colony-Stimulating Factor (G-CSF / Filgrastim), and initiate broad-spectrum empiric IV antibiotics.',
    regulatoryWarnings: [
      {
        agency: 'FDA',
        warningType: 'REMS',
        date: '2021-11-15',
        summary:
          'Clozapine REMS Program: Severe neutropenia risk. Absolute neutrophil count (ANC) must be reported to the registry prior to dispensing each prescription.',
      },
    ],
    references: [
      {
        title: 'Clozapine-induced agranulocytosis: 25-year surveillance data',
        source: 'American Journal of Psychiatry',
        pmidOrDoi: 'PMID: 17548744',
      },
    ],
    tags: ['REMS', 'Agranulocytosis', 'Absolute Neutrophil Count', 'Psychiatry', 'G-CSF'],
  },
  {
    id: 'adr-fluoroquinolones-tendinopathy',
    drugGenericName: 'Levofloxacin / Ciprofloxacin',
    drugBrandNames: ['Levaquin', 'Cipro'],
    drugClass: 'Fluoroquinolone Antibacterial',
    reactionName: 'Tendinitis & Tendon Rupture (Achilles Tendon Predilection)',
    medDraSoc: 'Musculoskeletal and connective tissue disorders',
    medDraPt: 'Tendon rupture',
    severity: 'Severe',
    frequency: 'Uncommon (0.1-1%)',
    rawlsThompsonType: 'Type A (Augmented)',
    onsetTiming: 'Subacute (1-24h)',
    riskFactors: [
      'Age > 60 years',
      'Concomitant systemic corticosteroid therapy (increases risk > 40-fold)',
      'Renal failure',
      'Solid organ transplant recipients',
      'High-impact athletic exertion',
    ],
    clinicalManifestations:
      'Sudden onset of severe pain, swelling, tenderness, and inability to bear weight on the Achilles tendon (or rotator cuff, biceps, patellar tendon). A palpable gap in the tendon and positive Thompson squeeze test indicates complete rupture.',
    preventionAndMitigation:
      'Reserve fluoroquinolones for severe infections where no alternative exists. Avoid co-prescribing with oral corticosteroids. Instruct patients to rest the affected joint and discontinue immediately upon onset of tendon pain.',
    treatmentAndAntidotes:
      'Immediately stop fluoroquinolone. Immobilize the joint with a walking boot or splint. Orthopedic surgical consultation for acute tendon re-approximation.',
    regulatoryWarnings: [
      {
        agency: 'FDA',
        warningType: 'Boxed Warning',
        date: '2016-07-26',
        summary:
          'Disabling and potentially irreversible serious adverse reactions including tendinitis, tendon rupture, peripheral neuropathy, and CNS effects: Reserve use for conditions without alternative options.',
      },
    ],
    references: [
      {
        title: 'Fluoroquinolone-induced tendinopathy: What do we know?',
        source: 'American Journal of Medicine',
        pmidOrDoi: 'PMID: 23141528',
      },
    ],
    tags: ['Boxed Warning', 'Achilles Tendon', 'Corticosteroid Synergism', 'Musculoskeletal'],
  },
  {
    id: 'adr-doxorubicin-cardiotoxicity',
    drugGenericName: 'Doxorubicin',
    drugBrandNames: ['Adriamycin', 'Doxil'],
    drugClass: 'Anthracycline Topoisomerase II Inhibitor Antineoplastic',
    reactionName: 'Anthracycline-Induced Dilated Cardiomyopathy & Congestive Heart Failure',
    medDraSoc: 'Cardiac disorders',
    medDraPt: 'Cardiomyopathy',
    severity: 'Severe',
    frequency: 'Common (1-10%)',
    rawlsThompsonType: 'Type C (Chronic)',
    onsetTiming: 'Latent (Months to Years)',
    riskFactors: [
      'Cumulative lifetime dose > 450-550 mg/m²',
      'Concomitant mediastinal chest radiation',
      'Pre-existing hypertension or coronary artery disease',
      'Concomitant Trastuzumab (Herceptin)',
    ],
    clinicalManifestations:
      'Progressive left ventricular ejection fraction (LVEF) decline, orthopnea, paroxysmal nocturnal dyspnea, peripheral lower extremity edema, S3 gallop, elevated BNP/NT-proBNP.',
    preventionAndMitigation:
      'Cap cumulative lifetime exposure (< 450 mg/m²). Perform baseline echocardiogram or MUGA scan and re-evaluate periodically. Administer cardioprotective chelator Dexrazoxane (Zinecard) when cumulative dose exceeds 300 mg/m².',
    treatmentAndAntidotes:
      'Withhold or discontinue anthracyclines. Initiate guideline-directed medical therapy for HFrEF (ACEi/ARNI, beta-blocker, aldosterone antagonist, SGLT2i). Dexrazoxane acts as an iron-chelating antioxidant that prevents reactive oxygen species (ROS) myocardial damage.',
    regulatoryWarnings: [
      {
        agency: 'FDA',
        warningType: 'Boxed Warning',
        date: '2012-08-10',
        summary:
          'Cardiomyopathy: Severe congestive heart failure may occur during or months to years following therapy. Risk increases sharply at cumulative doses exceeding 450 mg/m².',
      },
    ],
    references: [
      {
        title: 'Mechanisms of anthracycline-induced cardiotoxicity and role of dexrazoxane',
        source: 'Circulation Research',
        pmidOrDoi: 'PMID: 29519894',
      },
    ],
    tags: ['Anthracycline', 'Cardiomyopathy', 'Dexrazoxane', 'Cumulative Toxicity', 'Oncology'],
  },
];

// ==========================================
// PRE-POPULATED EDUCATIONAL CASE STUDIES
// ==========================================
export const ADR_EDUCATIONAL_CASES: ADRCaseStudy[] = [
  {
    id: 'case-adr-001',
    caseTitle: 'Abacavir-Induced Severe Hypersensitivity Reaction in an HIV-Positive Patient',
    anonymizedPatient: {
      ageGroup: 'Adult (18-64)',
      sex: 'Male',
      medicalHistory: ['HIV-1 Infection (treatment-naive, CD4 count 340 cells/µL)', 'Hypertension'],
      concurrentMedications: [
        { drug: 'Amlodipine', dose: '5 mg daily', indication: 'Hypertension' },
        { drug: 'Trimethoprim/Sulfamethoxazole', dose: '1 DS daily', indication: 'PCP Prophylaxis' },
      ],
    },
    suspectedDrug: {
      name: 'Abacavir/Lamivudine (Epzicom)',
      dose: '600/300 mg orally once daily',
      route: 'Oral',
      startDate: '2026-02-01',
      stopDate: '2026-02-11',
      indication: 'HIV-1 Antiretroviral Regimen',
      lotBatchNumber: 'AB-88219-X',
    },
    adverseEvent: {
      reaction: 'Systemic Drug Hypersensitivity (High fever, confluent morbilliform rash, dyspnea, nausea)',
      medDraSoc: 'Immune system disorders',
      onsetDate: '2026-02-10',
      dechallengeOutcome: 'Positive (Resolved on stopping)',
      rechallengeOutcome: 'Not Done',
      seriousnessCriteria: ['Hospitalization', 'Life-threatening'],
      laboratoryFindings:
        'WBC 11.2 x 10^9/L, Eosinophils 8.4%, ALT 142 U/L, AST 118 U/L, Serum Creatinine 1.4 mg/dL. Retrospective HLA typing confirmed positive HLA-B*57:01 allele.',
    },
    naranjoAssessment: {
      answers: {
        1: 1, // Previous conclusive reports? Yes (+1)
        2: 2, // Adverse event appeared after drug? Yes (+2)
        3: 1, // Reaction improved on dechallenge? Yes (+1)
        4: 0, // Did reaction reappear on rechallenge? Not done (0)
        5: 2, // Alternative causes ruled out? Yes (+2)
        6: 0, // Reaction with placebo? No (0)
        7: 0, // Drug detected in toxic concentration? Not done (0)
        8: 0, // Dose increased/decreased effect? (0)
        9: 1, // Similar reaction to similar substances? (+1)
        10: 1, // Confirmed by objective evidence? Yes (+1, HLA biomarker)
      },
      totalScore: 8,
      probability: 'Probable (5-8)',
    },
    whoUmcAssessment: {
      causality: 'Probable/Likely',
      rationale:
        'Event occurred within classic 9-11 day latency window for abacavir hypersensitivity, resolved upon immediate cessation, no rechallenge attempted due to life-threatening risk, confirmed by positive HLA-B*57:01 genetic biomarker.',
    },
    hartwigSeverity: {
      level: 5,
      category: 'Severe (Levels 5-7)',
    },
    schumockPreventability: {
      classification: 'Definitely Preventable',
      rationale:
        'HLA-B*57:01 screening prior to abacavir initiation is a mandatory standard of care. Failure to obtain genetic testing prior to prescribing directly precipitated the adverse event.',
    },
    status: 'Documented',
    createdDate: '2026-02-14',
  },
  {
    id: 'case-adr-002',
    caseTitle: 'Ciprofloxacin-Induced Acute Achilles Tendon Rupture in an Elderly Patient on Steroids',
    anonymizedPatient: {
      ageGroup: 'Geriatric (65+)',
      sex: 'Female',
      medicalHistory: ['Severe COPD exacerbation', 'Osteoarthritis', 'Stage 3 Chronic Kidney Disease (eGFR 42 mL/min)'],
      concurrentMedications: [
        { drug: 'Prednisone', dose: '40 mg orally daily', indication: 'COPD Exacerbation' },
        { drug: 'Tiotropium HandiHaler', dose: '18 mcg inhaled daily', indication: 'COPD Maintenance' },
      ],
    },
    suspectedDrug: {
      name: 'Ciprofloxacin HCl',
      dose: '500 mg orally twice daily',
      route: 'Oral',
      startDate: '2026-03-01',
      stopDate: '2026-03-05',
      indication: 'Acute Purulent Bronchitis',
      lotBatchNumber: 'CPX-44021',
    },
    adverseEvent: {
      reaction: 'Complete Right Achilles Tendon Rupture',
      medDraSoc: 'Musculoskeletal and connective tissue disorders',
      onsetDate: '2026-03-04',
      dechallengeOutcome: 'Positive (Resolved on stopping)',
      rechallengeOutcome: 'Not Done',
      seriousnessCriteria: ['Disability / Incapacity', 'Requires Surgical Intervention'],
      laboratoryFindings:
        'Right ankle MRI: Full-thickness rupture of the distal Achilles tendon 3.5 cm proximal to calcaneal insertion with 2 cm tendon gap and surrounding hematoma.',
    },
    naranjoAssessment: {
      answers: {
        1: 1, // Conclusive reports (+1)
        2: 2, // Appeared after drug (+2)
        3: 1, // Improved on dechallenge (+1)
        4: 0, // Rechallenge (0)
        5: 1, // Alternative causes (+1, synergistic steroid risk)
        6: 0, // Placebo (0)
        7: 0, // Toxic concentration (0)
        8: 0, // Dose change (0)
        9: 0, // Similar substances (0)
        10: 1, // Objective MRI evidence (+1)
      },
      totalScore: 6,
      probability: 'Probable (5-8)',
    },
    whoUmcAssessment: {
      causality: 'Probable/Likely',
      rationale:
        'Temporal relationship is sound (onset day 4 of ciprofloxacin), highly consistent with known fluoroquinolone mitochondrial collagen toxicity exacerbated by oral corticosteroid therapy.',
    },
    hartwigSeverity: {
      level: 4,
      category: 'Moderate (Levels 3-4)',
    },
    schumockPreventability: {
      classification: 'Probably Preventable',
      rationale:
        'Patient had multiple high-risk factors (age > 65, concurrent oral prednisone, CKD). An alternative non-quinolone antibiotic (e.g. Cefuroxime or Azithromycin) should have been prioritized.',
    },
    status: 'Simulated Reported',
    createdDate: '2026-03-06',
  },
];

// ==========================================
// SIGNAL DETECTION DISPROPORTIONALITY DATA
// ==========================================
export const SIGNAL_DETECTION_METRICS: SignalDetectionMetric[] = [
  {
    id: 'sig-001',
    drugName: 'SGLT2 Inhibitors (Empagliflozin / Dapagliflozin)',
    adverseEvent: 'Euglycemic Diabetic Ketoacidosis (euDKA)',
    a: 412, // Drug + Event
    b: 18200, // Drug + Other Events
    c: 125, // Other Drugs + Event
    d: 385000, // Other Drugs + Other Events
    prr: 68.1,
    prrCiLower: 55.4,
    prrCiUpper: 83.7,
    ror: 69.8,
    rorCiLower: 56.7,
    rorCiUpper: 85.9,
    chiSquare: 7420.5,
    ic: 5.8,
    signalStatus: 'Strong Signal (PRR≥2, Chi2≥4, N≥3)',
    surveillanceAgency: 'FDA FAERS / EMA EudraVigilance',
    investigationStatus: 'Confirmed Signal',
  },
  {
    id: 'sig-002',
    drugName: 'Immune Checkpoint Inhibitors (Pembrolizumab / Nivolumab)',
    adverseEvent: 'Fulminant Autoimmune Myocarditis',
    a: 188,
    b: 24500,
    c: 92,
    d: 620000,
    prr: 51.7,
    prrCiLower: 40.2,
    prrCiUpper: 66.5,
    ror: 52.1,
    rorCiLower: 40.5,
    rorCiUpper: 67.1,
    chiSquare: 3810.2,
    ic: 5.2,
    signalStatus: 'Strong Signal (PRR≥2, Chi2≥4, N≥3)',
    surveillanceAgency: 'WHO VigiBase (Uppsala Monitoring Centre)',
    investigationStatus: 'Confirmed Signal',
  },
  {
    id: 'sig-003',
    drugName: 'GLP-1 Receptor Agonists (Semaglutide / Tirzepatide)',
    adverseEvent: 'Non-Arteritic Anterior Ischemic Optic Neuropathy (NAION)',
    a: 48,
    b: 32000,
    c: 110,
    d: 890000,
    prr: 12.1,
    prrCiLower: 8.6,
    prrCiUpper: 17.1,
    ror: 12.2,
    rorCiLower: 8.6,
    rorCiUpper: 17.2,
    chiSquare: 395.4,
    ic: 3.4,
    signalStatus: 'Strong Signal (PRR≥2, Chi2≥4, N≥3)',
    surveillanceAgency: 'FDA FAERS Active Surveillance',
    investigationStatus: 'Active Investigation',
  },
  {
    id: 'sig-004',
    drugName: 'Direct Oral Anticoagulants (Rivaroxaban / Apixaban)',
    adverseEvent: 'Anticoagulant-Related Nephropathy (ARN)',
    a: 64,
    b: 41000,
    c: 210,
    d: 780000,
    prr: 5.8,
    prrCiLower: 4.4,
    prrCiUpper: 7.7,
    ror: 5.8,
    rorCiLower: 4.4,
    rorCiUpper: 7.7,
    chiSquare: 198.6,
    ic: 2.3,
    signalStatus: 'Strong Signal (PRR≥2, Chi2≥4, N≥3)',
    surveillanceAgency: 'PvPI (Indian Pharmacopoeia Commission)',
    investigationStatus: 'Under Review',
  },
];

// ==========================================
// REGULATORY SAFETY ALERTS
// ==========================================
export const REGULATORY_SAFETY_ALERTS: Array<ADRRegulatoryWarning & { id: string; drugName: string }> = [
  {
    id: 'alert-001',
    drugName: 'Finasteride & Dutasteride (5-ARIs)',
    agency: 'FDA',
    warningType: 'Safety Alert',
    date: '2026-01-18',
    summary:
      'FDA strengthens warnings on persistent sexual dysfunction and updates labeling regarding neuropsychiatric suicidal ideation post-discontinuation.',
    url: 'https://www.fda.gov/drugs/drug-safety-and-availability',
  },
  {
    id: 'alert-002',
    drugName: 'JAK Inhibitors (Tofacitinib, Baricitinib, Upadacitinib)',
    agency: 'EMA',
    warningType: 'DHPC',
    date: '2025-11-20',
    summary:
      'Direct Healthcare Professional Communication (DHPC): Increased risk of major adverse cardiovascular events (MACE), venous thromboembolism (VTE), malignancies, and serious infections.',
    url: 'https://www.ema.europa.eu/en/medicines',
  },
  {
    id: 'alert-003',
    drugName: 'Montelukast (Singulair)',
    agency: 'FDA',
    warningType: 'Boxed Warning',
    date: '2025-09-12',
    summary:
      'Boxed warning reinforcement on serious neuropsychiatric events including nightmares, aggression, depression, and suicidal thoughts or actions in pediatric and adult patients.',
  },
  {
    id: 'alert-004',
    drugName: 'Ceftriaxone + Calcium Infusions in Neonates',
    agency: 'WHO',
    warningType: 'Safety Alert',
    date: '2025-07-04',
    summary:
      'Contraindication in neonates (≤28 days): Risk of fatal ceftriaxone-calcium salt precipitation in lungs and kidneys even if administered via separate infusion lines.',
  },
];
