import { DrugInteractionEntry, InteractionTargetType, DrugInteractionCategory } from '../types';

export const DRUG_INTERACTION_DATABASE: DrugInteractionEntry[] = [
  // ==========================================
  // 1. DRUG + DRUG INTERACTIONS
  // ==========================================
  {
    id: 'ddi-clopidogrel-omeprazole',
    primaryDrug: 'Clopidogrel',
    primaryDrugClass: 'Antiplatelet (P2Y12 Receptor Antagonist)',
    targetType: 'drug',
    interactingEntity: 'Omeprazole',
    interactingEntityClass: 'Proton Pump Inhibitor (PPI)',
    severity: 'Major',
    category: 'Pharmacokinetic (Metabolism - CYP450)',
    mechanism:
      'Omeprazole competitively and potently inhibits hepatic CYP2C19. Clopidogrel is an inactive prodrug requiring two-step bioactivation via CYP2C19, CYP1A2, and CYP2B6 to its active thiol metabolite. Co-administration reduces active metabolite formation by ~45% and platelet inhibition by ~40%.',
    expectedEffect:
      'Diminished antiplatelet efficacy resulting in increased risk of stent thrombosis, recurrent myocardial infarction, and major adverse cardiovascular events (MACE) in post-PCI or acute coronary syndrome (ACS) patients.',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Avoid concomitant use. If gastroprotection is required during dual antiplatelet therapy (DAPT), prescribe a PPI with low CYP2C19 inhibitory affinity such as Pantoprazole or Rabeprazole, or an H2-receptor antagonist such as Famotidine.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'FDA Drug Safety Communication: Reduced effectiveness of Plavix (clopidogrel) when taken with certain PPIs',
        source: 'FDA Prescribing Information & Safety Alert',
        citationUrl: 'https://www.fda.gov/drugs/postmarket-drug-safety-information-patients-and-providers',
      },
      {
        title: 'CYP2C19 genotype, clopidogrel metabolism, and platelet responsiveness: A randomized trial',
        source: 'Circulation',
        pmidOrDoi: 'PMID: 19808471',
      },
      {
        title: "Stockley's Drug Interactions (12th Edition)",
        source: 'Pharmaceutical Press',
      },
    ],
    tags: ['CYP2C19', 'Prodrug Bioactivation', 'Cardiovascular', 'Platelet Inhibition'],
    cypEnzymes: ['CYP2C19'],
    onset: 'Rapid (< 24h)',
  },
  {
    id: 'ddi-warfarin-ciprofloxacin',
    primaryDrug: 'Warfarin',
    primaryDrugClass: 'Anticoagulant (Vitamin K Antagonist)',
    targetType: 'drug',
    interactingEntity: 'Ciprofloxacin',
    interactingEntityClass: 'Fluoroquinolone Antibiotic',
    severity: 'Major',
    category: 'Pharmacokinetic (Metabolism - CYP450)',
    mechanism:
      'Ciprofloxacin inhibits CYP1A2 and moderately inhibits CYP2C9 (which metabolizes the more potent S-warfarin enantiomer). Furthermore, broad-spectrum antibiotic activity eradicates vitamin K2-producing gut flora, reducing endogenous coagulation cofactor synthesis.',
    expectedEffect:
      'Substantial supratherapeutic prolongation of the International Normalized Ratio (INR), leading to severe or life-threatening hemorrhage (gastrointestinal bleeding, hematuria, intracranial bleed).',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Monitor INR closely within 48 to 72 hours of initiating fluoroquinolone therapy. Consider empirical downward dose titration of warfarin by 25% to 50%. Educate patient on early hemorrhage warning signs.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'Warfarin-Fluoroquinolone Interaction: Clinical evidence and mechanism',
        source: 'Annals of Pharmacotherapy',
        pmidOrDoi: 'PMID: 18413685',
      },
      {
        title: 'Coumadin (Warfarin Sodium) Official Prescribing Information',
        source: 'Bristol-Myers Squibb / FDA',
      },
    ],
    tags: ['CYP2C9', 'CYP1A2', 'Anticoagulation', 'Bleeding Risk', 'Gut Microbiome'],
    cypEnzymes: ['CYP2C9', 'CYP1A2'],
    onset: 'Delayed (Days to Weeks)',
  },
  {
    id: 'ddi-atorvastatin-clarithromycin',
    primaryDrug: 'Atorvastatin',
    primaryDrugClass: 'HMG-CoA Reductase Inhibitor (Statin)',
    targetType: 'drug',
    interactingEntity: 'Clarithromycin',
    interactingEntityClass: 'Macrolide Antibiotic',
    severity: 'Major',
    category: 'Pharmacokinetic (Metabolism - CYP450)',
    mechanism:
      'Clarithromycin is a mechanism-based, potent inhibitor of intestinal and hepatic CYP3A4 and hepatic OATP1B1 uptake transporters. Concomitant administration increases atorvastatin AUC by 4.5- to 5.6-fold and Cmax by up to 8-fold.',
    expectedEffect:
      'Significant systemic statin accumulation, precipitating statin-induced myopathy, severe rhabdomyolysis with myoglobinuria, and secondary acute kidney injury (AKI).',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Temporarily withhold atorvastatin during the short course of clarithromycin therapy. If co-administration is unavoidable, cap atorvastatin dose at maximum 20 mg daily and monitor serum creatine kinase (CK) and renal function.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'Lipitor (atorvastatin calcium) Prescribing Information',
        source: 'Pfizer / FDA',
      },
      {
        title: 'Drug-Induced Rhabdomyolysis: Statin-Macrolide Interactions',
        source: 'New England Journal of Medicine',
        pmidOrDoi: 'PMID: 15152060',
      },
    ],
    tags: ['CYP3A4', 'OATP1B1', 'Myopathy', 'Rhabdomyolysis', 'Statin Safety'],
    cypEnzymes: ['CYP3A4'],
    transporters: ['OATP1B1'],
    onset: 'Delayed (Days to Weeks)',
  },
  {
    id: 'ddi-tramadol-fluoxetine',
    primaryDrug: 'Tramadol',
    primaryDrugClass: 'Synthetic Opioid Analgesic / SNRI',
    targetType: 'drug',
    interactingEntity: 'Fluoxetine',
    interactingEntityClass: 'Selective Serotonin Reuptake Inhibitor (SSRI)',
    severity: 'Contraindicated',
    category: 'Pharmacodynamic (Serotonergic Toxicity)',
    mechanism:
      'Dual toxic synergy: (1) Additive serotonergic activity via dual inhibition of neuronal serotonin reuptake causing central 5-HT overactivation; (2) Fluoxetine is a potent CYP2D6 inhibitor that blocks tramadol bioactivation into its potent M1 (O-desmethyltramadol) opioid metabolite, resulting in unmetabolized parent tramadol accumulation.',
    expectedEffect:
      'Life-threatening Serotonin Syndrome (autonomic hyper-reactivity, hyperthermia, ocular clonus, tremors, delirium, rigidity, seizures) and decreased analgesic efficacy.',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Contraindicated / Strongly avoid. Choose alternative non-serotonergic analgesics (e.g. acetaminophen, short-acting morphine, or topical NSAIDs). Monitor for Hunter Criteria for Serotonin Toxicity.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'Serotonin Syndrome with Tramadol and SSRIs: Review of Hunter Toxicity Criteria',
        source: 'Lancet Neurology',
        pmidOrDoi: 'PMID: 15610797',
      },
      {
        title: 'Ultram (tramadol hydrochloride) FDA Prescribing Information',
        source: 'Janssen Pharmaceuticals / FDA',
      },
    ],
    tags: ['CYP2D6', 'Serotonin Syndrome', 'CNS Toxicity', 'Hunter Criteria'],
    cypEnzymes: ['CYP2D6'],
    onset: 'Rapid (< 24h)',
  },
  {
    id: 'ddi-digoxin-amiodarone',
    primaryDrug: 'Digoxin',
    primaryDrugClass: 'Cardiac Glycoside',
    targetType: 'drug',
    interactingEntity: 'Amiodarone',
    interactingEntityClass: 'Class III Antiarrhythmic',
    severity: 'Major',
    category: 'Pharmacokinetic (Transporter - P-gp/BCRP/OATP)',
    mechanism:
      'Amiodarone and its active metabolite desethylamiodarone potently inhibit renal and biliary P-glycoprotein (ABCB1 / MDR1) efflux transporters, reducing digoxin renal tubular secretion and non-renal clearance by 50%.',
    expectedEffect:
      'Serum digoxin concentration doubles, resulting in digitalis intoxication (fatal ventricular arrhythmias, AV block, sinus bradycardia, xanthopsia/yellow-green vision, intractable nausea, and vomiting).',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Reduce digoxin dose by 50% immediately upon initiating amiodarone. Measure baseline and steady-state serum digoxin levels (therapeutic range: 0.5 - 0.9 ng/mL for heart failure; < 1.2 ng/mL for atrial fibrillation) and check serum potassium.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'P-glycoprotein-mediated drug interactions: Digoxin and antiarrhythmic agents',
        source: 'Pharmacological Reviews',
        pmidOrDoi: 'PMID: 12615953',
      },
      {
        title: 'Lanoxin (digoxin) Prescribing Information',
        source: 'GlaxoSmithKline / FDA',
      },
    ],
    tags: ['P-glycoprotein', 'ABCB1', 'Digitalis Toxicity', 'Narrow Therapeutic Index'],
    transporters: ['P-gp (ABCB1)'],
    onset: 'Delayed (Days to Weeks)',
  },
  {
    id: 'ddi-methotrexate-ibuprofen',
    primaryDrug: 'Methotrexate',
    primaryDrugClass: 'Antimetabolite / Antirheumatic (DMARD)',
    targetType: 'drug',
    interactingEntity: 'Ibuprofen',
    interactingEntityClass: 'Nonsteroidal Anti-inflammatory Drug (NSAID)',
    severity: 'Major',
    category: 'Pharmacokinetic (Renal Elimination)',
    mechanism:
      'NSAIDs inhibit renal prostaglandin synthesis (PGE2/PGI2), decreasing renal blood flow and glomerular filtration. In addition, NSAIDs compete with methotrexate for organic anion transporters (OAT1/OAT3) in the renal proximal tubules, blunting renal tubular secretion.',
    expectedEffect:
      'Severe methotrexate accumulation with life-threatening bone marrow suppression (pancytopenia, severe neutropenia), mucositis, hepatotoxicity, and acute renal failure.',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Avoid NSAIDs in patients receiving intermediate- to high-dose methotrexate oncologic regimens. In low-dose weekly rheumatoid arthritis regimens, co-prescribe with caution, monitor complete blood count (CBC), serum creatinine, and liver transaminases.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'Methotrexate toxicity induced by concurrent NSAID administration: Renal clearance mechanisms',
        source: 'British Journal of Clinical Pharmacology',
        pmidOrDoi: 'PMID: 3567021',
      },
    ],
    tags: ['OAT1', 'OAT3', 'Renal Clearance', 'Myelosuppression', 'Chemotherapy'],
    transporters: ['OAT1', 'OAT3'],
    onset: 'Delayed (Days to Weeks)',
  },
  {
    id: 'ddi-spironolactone-lisinopril',
    primaryDrug: 'Spironolactone',
    primaryDrugClass: 'Potassium-Sparing Aldosterone Antagonist',
    targetType: 'drug',
    interactingEntity: 'Lisinopril',
    interactingEntityClass: 'ACE Inhibitor',
    severity: 'Moderate',
    category: 'Pharmacodynamic (Electrolyte Imbalance)',
    mechanism:
      'Dual inhibition of renin-angiotensin-aldosterone system (RAAS): Lisinopril blocks angiotensin II and aldosterone production, while Spironolactone competitively blocks mineralocorticoid receptors in distal nephrons, severely reducing urinary potassium excretion.',
    expectedEffect:
      'Severe hyperkalemia (serum K+ > 5.5 - 6.5 mEq/L) predisposing to fatal cardiac dysrhythmias (peaked T-waves, PR prolongation, QRS widening, sine wave, asystole) and muscle flaccid paralysis.',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Co-administration provides proven mortality benefit in HFrEF (RALES trial) but requires strict vigilance: measure baseline eGFR and serum K+. Check serum potassium at 1 week, 4 weeks, and every 3-6 months. Avoid if baseline K+ > 5.0 mEq/L or eGFR < 30 mL/min/1.73m².',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'The Effect of Spironolactone on Morbidity and Mortality in Patients with Severe Heart Failure (RALES)',
        source: 'New England Journal of Medicine',
        pmidOrDoi: 'PMID: 10471456',
      },
      {
        title: 'Hyperkalemia Associated with Aldosterone Antagonist Therapy in Clinical Practice',
        source: 'N Engl J Med',
        pmidOrDoi: 'PMID: 15295048',
      },
    ],
    tags: ['RAAS', 'Hyperkalemia', 'Heart Failure', 'Electrolytes', 'Cardiology'],
    onset: 'Delayed (Days to Weeks)',
  },
  {
    id: 'ddi-levothyroxine-calcium-carbonate',
    primaryDrug: 'Levothyroxine',
    primaryDrugClass: 'Thyroid Hormone Replacement (T4)',
    targetType: 'drug',
    interactingEntity: 'Calcium Carbonate',
    interactingEntityClass: 'Mineral Supplement / Antacid',
    severity: 'Moderate',
    category: 'Pharmacokinetic (Absorption)',
    mechanism:
      'Calcium ions form insoluble, non-absorbable coordination chelates with levothyroxine in the acidic gastrointestinal tract, significantly decreasing oral bioavailability by 20% to 35%.',
    expectedEffect:
      'Subtherapeutic thyroid hormone levels resulting in elevated TSH, clinical hypothyroidism relapse (fatigue, weight gain, cold intolerance, depression).',
    clinicalSignificance: 'Moderate',
    managementRecommendation:
      'Separate administration by at least 4 hours. Administer levothyroxine first thing in the morning on an empty stomach with a full glass of water, 30-60 minutes before breakfast.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'Effect of Calcium Carbonate on the Absorption of Levothyroxine',
        source: 'JAMA',
        pmidOrDoi: 'PMID: 10842880',
      },
    ],
    tags: ['Chelation', 'Absorption Impairment', 'Thyroid Replacement', 'Dosing Separation'],
    onset: 'Delayed (Days to Weeks)',
  },
  {
    id: 'ddi-sildenafil-nitroglycerin',
    primaryDrug: 'Sildenafil',
    primaryDrugClass: 'Phosphodiesterase-5 (PDE5) Inhibitor',
    targetType: 'drug',
    interactingEntity: 'Nitroglycerin',
    interactingEntityClass: 'Organic Nitrate Vasodilator',
    severity: 'Contraindicated',
    category: 'Pharmacodynamic (Synergy / Additive Toxicity)',
    mechanism:
      'Nitrates donate nitric oxide (NO) stimulating guanylate cyclase to synthesize cyclic GMP (cGMP). Sildenafil blocks PDE5-mediated breakdown of cGMP. The massive intracellular accumulation of cGMP causes profound, uninhibited vascular smooth muscle relaxation.',
    expectedEffect:
      'Severe, refractory systemic vasodilation, catastrophic hypotension, coronary hypoperfusion, syncope, myocardial infarction, and death.',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Absolute contraindication. Nitrates must not be administered within 24 hours of sildenafil or vardenafil, or within 48 hours of tadalafil. If angina occurs, use non-nitrate anti-ischemics (e.g. beta-blockers, morphine).',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'ACC/AHA Expert Consensus Document: Use of sildenafil in patients with cardiovascular disease',
        source: 'Journal of the American College of Cardiology',
        pmidOrDoi: 'PMID: 9934373',
      },
      {
        title: 'Viagra (sildenafil citrate) FDA Prescribing Information',
        source: 'Pfizer / FDA',
      },
    ],
    tags: ['cGMP', 'Vasodilation', 'Hypotension', 'Nitrates', 'Contraindication'],
    onset: 'Rapid (< 24h)',
  },
  {
    id: 'ddi-lithium-hydrochlorothiazide',
    primaryDrug: 'Lithium Carbonate',
    primaryDrugClass: 'Mood Stabilizer',
    targetType: 'drug',
    interactingEntity: 'Hydrochlorothiazide',
    interactingEntityClass: 'Thiazide Diuretic',
    severity: 'Major',
    category: 'Pharmacokinetic (Renal Elimination)',
    mechanism:
      'Thiazide diuretics induce renal natriuresis at the distal convoluted tubule. Compensatory proximal tubular sodium reabsorption is accompanied by avidity for lithium ions (which share the Na+/H+ exchanger), reducing lithium renal clearance by 25% to 40%.',
    expectedEffect:
      'Supratherapeutic serum lithium accumulation leading to acute lithium neurotoxicity (coarse tremors, ataxia, hyperreflexia, slurred speech, confusion, seizures, acute tubular necrosis, coma).',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Avoid thiazides if possible. If diuretic is required, loop diuretics (e.g. Furosemide) have less impact on lithium clearance. If thiazide is started, reduce lithium dosage by 50% and measure serum lithium levels every 3-5 days until stable.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'Lithium-induced nephrotoxicity and diuretic interactions',
        source: 'American Journal of Kidney Diseases',
        pmidOrDoi: 'PMID: 10432328',
      },
    ],
    tags: ['Renal Handling', 'Lithium Toxicity', 'Narrow Therapeutic Index', 'Proximal Tubule'],
    onset: 'Delayed (Days to Weeks)',
  },

  // ==========================================
  // 2. DRUG + FOOD INTERACTIONS
  // ==========================================
  {
    id: 'ddi-simvastatin-grapefruit',
    primaryDrug: 'Simvastatin',
    primaryDrugClass: 'HMG-CoA Reductase Inhibitor',
    targetType: 'food',
    interactingEntity: 'Grapefruit Juice / Whole Fruit',
    interactingEntityClass: 'Citrus Fruit (Furanocoumarins)',
    severity: 'Major',
    category: 'Pharmacokinetic (Metabolism - CYP450)',
    mechanism:
      'Grapefruit contains furanocoumarins (e.g. 6\',7\'-dihydroxybergamottin and bergapten) that irreversibly inhibit intestinal CYP3A4 enzymes via mechanism-based suicide inhibition. This bypasses first-pass metabolism, increasing simvastatin bioavailability and peak plasma concentrations by up to 7- to 12-fold.',
    expectedEffect:
      'Severe statin intoxication, leading to profound skeletal muscle toxicity, rhabdomyolysis, myoglobinuria, and acute renal failure.',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Advise complete avoidance of grapefruit, grapefruit juice, and Seville oranges during simvastatin or lovastatin therapy. Alternatively, switch to statins not metabolized by CYP3A4 (such as Rosuvastatin or Pravastatin).',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'Grapefruit-medication interactions: Forbidden fruit or avoidable consequences?',
        source: 'Canadian Medical Association Journal (CMAJ)',
        pmidOrDoi: 'PMID: 23184849',
      },
      {
        title: 'FDA Consumer Health Information: Grapefruit Juice and Some Drugs Don’t Mix',
        source: 'US FDA',
        citationUrl: 'https://www.fda.gov/consumers/consumer-updates/grapefruit-juice-and-some-drugs-dont-mix',
      },
    ],
    tags: ['CYP3A4', 'Furanocoumarins', 'First-Pass Metabolism', 'Food Interaction', 'Rhabdomyolysis'],
    cypEnzymes: ['CYP3A4'],
    onset: 'Rapid (< 24h)',
  },
  {
    id: 'ddi-phenelzine-aged-cheese',
    primaryDrug: 'Phenelzine',
    primaryDrugClass: 'Monoamine Oxidase Inhibitor (Non-selective MAOI)',
    targetType: 'food',
    interactingEntity: 'Tyramine-Rich Foods (Aged Cheeses, Cured Meats, Yeast Extracts)',
    interactingEntityClass: 'Dietary Biogenic Amines',
    severity: 'Contraindicated',
    category: 'Pharmacodynamic (Synergy / Additive Toxicity)',
    mechanism:
      'Irreversible MAO-A inhibition prevents the enzymatic breakdown of dietary tyramine in the gastrointestinal tract and liver. Ingested tyramine enters systemic circulation and is transported into sympathetic nerve terminals, displacing massive quantities of norepinephrine into the synaptic cleft.',
    expectedEffect:
      'Severe Hypertensive Crisis (diastolic BP > 120 mmHg, explosive occipital headache, palpitations, neck stiffness, intracranial hemorrhage, cardiac arrhythmias, death). Known as the "Cheese Reaction".',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Enforce strict low-tyramine diet (avoid aged cheeses, draft beers, Chianti wine, fava beans, salami, soy sauce, pickled herring) during MAOI therapy and for 14 days after discontinuation. In emergency crisis, treat with phentolamine or nitroprusside.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'Tyramine content of food and the cheese effect in patients taking MAO inhibitors',
        source: 'Lancet',
        pmidOrDoi: 'PMID: 4181958',
      },
      {
        title: 'Nardil (phenelzine sulfate) Prescribing Information',
        source: 'Pfizer / FDA',
      },
    ],
    tags: ['MAO-A', 'Tyramine', 'Hypertensive Crisis', 'Sympathetic Surge', 'Dietary Restriction'],
    onset: 'Rapid (< 24h)',
  },
  {
    id: 'ddi-warfarin-vitamin-k-greens',
    primaryDrug: 'Warfarin',
    primaryDrugClass: 'Anticoagulant (Vitamin K Antagonist)',
    targetType: 'food',
    interactingEntity: 'Vitamin K-Rich Green Leafy Vegetables (Kale, Spinach, Broccoli, Brussels Sprouts)',
    interactingEntityClass: 'Fat-Soluble Vitamin K1 (Phylloquinone)',
    severity: 'Moderate',
    category: 'Pharmacodynamic (Antagonism)',
    mechanism:
      'Warfarin exerts anticoagulation by inhibiting vitamin K epoxide reductase (VKORC1), depleting reduced vitamin K necessary for gamma-carboxylation of clotting factors II, VII, IX, and X. Ingestion of high-dose vitamin K directly bypasses VKORC1 via alternate vitamin K reductase enzymes.',
    expectedEffect:
      'Rapid resistance to warfarin anticoagulation, precipitous drop in INR (< 2.0), and elevated risk of thromboembolism, stroke, or deep vein thrombosis (DVT).',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Patients should maintain a consistent, steady daily intake of dietary vitamin K rather than completely avoiding green vegetables. Avoid sudden large fluctuations in green vegetable consumption.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'Dietary intake of vitamin K and stability of oral anticoagulation: A systematic review',
        source: 'Thrombosis and Haemostasis',
        pmidOrDoi: 'PMID: 16003444',
      },
    ],
    tags: ['VKORC1', 'Vitamin K1', 'Dietary Consistency', 'INR Fluctuation', 'Thromboembolism'],
    onset: 'Delayed (Days to Weeks)',
  },
  {
    id: 'ddi-doxycycline-dairy-milk',
    primaryDrug: 'Doxycycline',
    primaryDrugClass: 'Tetracycline Antibiotic',
    targetType: 'food',
    interactingEntity: 'Dairy Products & Calcium-Fortified Foods (Milk, Yogurt, Cheese)',
    interactingEntityClass: 'Divalent Cations (Calcium)',
    severity: 'Moderate',
    category: 'Pharmacokinetic (Absorption)',
    mechanism:
      'Divalent calcium cations (Ca2+) in milk bind to the alpha-dicarbonyl and phenolic moieties of doxycycline, forming insoluble, non-absorbable chelate complexes in the gut lumen, cutting bioavailability by 30% to 50%.',
    expectedEffect:
      'Subtherapeutic antibiotic plasma concentrations leading to clinical antimicrobial failure and development of bacterial resistance.',
    clinicalSignificance: 'Moderate',
    managementRecommendation:
      'Separate administration of doxycycline or other tetracyclines from dairy products by at least 2 hours before or 4 hours after consuming milk or calcium supplements.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'Drug-Nutrient Interactions: Tetracyclines and Dietary Cations',
        source: 'American Journal of Health-System Pharmacy',
        pmidOrDoi: 'PMID: 15510651',
      },
    ],
    tags: ['Chelation', 'Divalent Cations', 'Antibiotic Efficacy', 'Dosing Separation'],
    onset: 'Rapid (< 24h)',
  },
  {
    id: 'ddi-levodopa-high-protein',
    primaryDrug: 'Levodopa / Carbidopa',
    primaryDrugClass: 'Dopamine Precursor / Antiparkinsonian',
    targetType: 'food',
    interactingEntity: 'High-Protein Meals (Steak, Eggs, Whey Protein)',
    interactingEntityClass: 'Large Neutral Amino Acids (LNAA)',
    severity: 'Moderate',
    category: 'Pharmacokinetic (Absorption)',
    mechanism:
      'Levodopa is absorbed from the small intestine and crosses the blood-brain barrier via the Large Neutral Amino Acid Transporter (LAT1 / SLC7A5). Dietary amino acids (e.g. leucine, isoleucine, valine, phenylalanine) compete directly with levodopa for LAT1 transport.',
    expectedEffect:
      'Impaired brain penetration of levodopa resulting in sudden "off" periods, motor fluctuations, bradykinesia, and worsening Parkinsonian tremors after meals.',
    clinicalSignificance: 'Moderate',
    managementRecommendation:
      'Advise patients to take levodopa 30-45 minutes before meals or utilize a "protein redistribution diet" (shifting the majority of protein consumption to the evening meal to maintain daytime mobility).',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'Protein redistribution diet in the management of Parkinson disease: Long-term follow-up',
        source: 'Neurology',
        pmidOrDoi: 'PMID: 2579294',
      },
    ],
    tags: ['LAT1', 'Blood-Brain Barrier', 'Parkinsons', 'Motor Fluctuations', 'Amino Acid Competition'],
    transporters: ['LAT1 (SLC7A5)'],
    onset: 'Rapid (< 24h)',
  },
  {
    id: 'ddi-metronidazole-alcohol',
    primaryDrug: 'Metronidazole',
    primaryDrugClass: 'Nitroimidazole Antimicrobial',
    targetType: 'food',
    interactingEntity: 'Alcohol / Ethanol (Beer, Wine, Spirits, Alcohol-containing cough syrups)',
    interactingEntityClass: 'Ethanol',
    severity: 'Major',
    category: 'Pharmacodynamic (Synergy / Additive Toxicity)',
    mechanism:
      'Metronidazole inhibits aldehyde dehydrogenase (ALDH), the key enzyme responsible for oxidizing acetaldehyde to acetic acid during ethanol metabolism. Acetaldehyde rapidly accumulates in systemic circulation.',
    expectedEffect:
      'Disulfiram-like reaction characterized by severe facial flushing, throbbing headache, palpitations, tachycardia, nausea, copious vomiting, hypotension, and diaphoresis.',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Strictly avoid all alcohol-containing beverages, elixirs, and mouthwashes during metronidazole therapy and for at least 48 hours following completion of the antibiotic course.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'Flagyl (metronidazole) Prescribing Information: Warning on Alcohol Interaction',
        source: 'Pfizer / FDA',
      },
      {
        title: 'Disulfiram-like reactions with antimicrobial agents: Fact or fiction?',
        source: 'Annals of Pharmacotherapy',
        pmidOrDoi: 'PMID: 10834320',
      },
    ],
    tags: ['Aldehyde Dehydrogenase', 'ALDH', 'Acetaldehyde Toxicity', 'Disulfiram Reaction', 'Ethanol'],
    onset: 'Rapid (< 24h)',
  },

  // ==========================================
  // 3. DRUG + DISEASE INTERACTIONS
  // ==========================================
  {
    id: 'ddi-propranolol-asthma',
    primaryDrug: 'Propranolol',
    primaryDrugClass: 'Non-Selective Beta-Adrenergic Blocker',
    targetType: 'disease',
    interactingEntity: 'Bronchial Asthma / COPD with Bronchospastic Component',
    interactingEntityClass: 'Respiratory Disease',
    severity: 'Contraindicated',
    category: 'Pharmacodynamic (Antagonism)',
    mechanism:
      'Non-selective beta-blockade antagonizes beta-2 adrenergic receptors located on bronchial smooth muscle, inhibiting cAMP-mediated bronchodilation and unopposing cholinergic/parasympathetic bronchoconstriction.',
    expectedEffect:
      'Severe, potentially fatal bronchospasm, refractory status asthmaticus, acute respiratory failure, and complete blockade of rescue beta-2 agonist bronchodilators (e.g. Albuterol).',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Strictly contraindicated. In asthmatic patients requiring beta-blocker therapy (e.g. post-MI), select a highly cardioselective beta-1 blocker (such as Bisoprolol, Metoprolol succinate, or Nebivolol) with cautious dose titration, or use alternative non-beta-blocker agents.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'Cardiovascular drugs and asthma: Beta-blocker safety and alternatives',
        source: 'Thorax',
        pmidOrDoi: 'PMID: 12511726',
      },
      {
        title: 'Inderal (propranolol hydrochloride) Prescribing Information',
        source: 'Wyeth / FDA',
      },
    ],
    tags: ['Beta-2 Receptors', 'Bronchospasm', 'Asthma', 'COPD', 'Cardioselectivity'],
    onset: 'Rapid (< 24h)',
  },
  {
    id: 'ddi-nsaid-peptic-ulcer',
    primaryDrug: 'Naproxen / Ketorolac / Indomethacin',
    primaryDrugClass: 'Nonsteroidal Anti-inflammatory Drugs (NSAIDs)',
    targetType: 'disease',
    interactingEntity: 'Active Peptic Ulcer Disease (PUD) / History of GI Bleeding',
    interactingEntityClass: 'Gastrointestinal Disease',
    severity: 'Contraindicated',
    category: 'Pharmacodynamic (Bleeding Risk)',
    mechanism:
      'Systemic inhibition of cyclooxygenase-1 (COX-1) depletes mucosal prostaglandins (PGE2, PGI2), impairing gastric mucus secretion, bicarbonate buffer generation, and mucosal blood flow. Topical direct acid-trapping irritates the mucosa, while COX-1 platelet inhibition hinders local hemostasis.',
    expectedEffect:
      'Massive upper gastrointestinal hemorrhage, gastric ulcer perforation, hemorrhagic shock, and death.',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Avoid non-selective NSAIDs in active PUD. For patients with a high GI risk requiring anti-inflammatory therapy, utilize a selective COX-2 inhibitor (Celecoxib) co-prescribed with a Proton Pump Inhibitor (PPI), or alternative analgesics like Acetaminophen.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'American College of Gastroenterology Clinical Guideline: Prevention of NSAID-Related Ulcer Complications',
        source: 'American Journal of Gastroenterology',
        pmidOrDoi: 'PMID: 19240698',
      },
    ],
    tags: ['COX-1', 'Prostaglandins', 'GI Hemorrhage', 'Gastric Ulcer', 'Perforation'],
    onset: 'Delayed (Days to Weeks)',
  },
  {
    id: 'ddi-metformin-severe-renal-failure',
    primaryDrug: 'Metformin',
    primaryDrugClass: 'Biguanide Antihyperglycemic',
    targetType: 'disease',
    interactingEntity: 'Severe Chronic Kidney Disease (eGFR < 30 mL/min/1.73m²)',
    interactingEntityClass: 'Renal Impairment',
    severity: 'Contraindicated',
    category: 'Pharmacokinetic (Renal Elimination)',
    mechanism:
      'Metformin is cleared 90-100% unchanged via glomerular filtration and organic cation transporter 2 (OCT2) tubular secretion. Severe renal impairment leads to massive metformin accumulation, inhibiting mitochondrial complex I in hepatocytes and halting gluconeogenesis from lactate.',
    expectedEffect:
      'Metformin-Associated Lactic Acidosis (MALA) with arterial pH < 7.25, blood lactate > 5.0 mmol/L, refractory cardiogenic shock, and ~30-50% mortality.',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Contraindicated if eGFR < 30 mL/min/1.73m². Dose reduce by 50% (max 1000 mg/day) if eGFR is 30-44 mL/min/1.73m². Temporarily hold prior to iodinated radiocontrast procedures.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'FDA Drug Safety Communication: FDA revises warnings regarding use of the diabetes medicine metformin in certain patients with reduced kidney function',
        source: 'US FDA',
        citationUrl: 'https://www.fda.gov/drugs/drug-safety-and-availability/fda-drug-safety-communication',
      },
    ],
    tags: ['OCT2', 'Lactic Acidosis', 'MALA', 'Renal Clearance', 'eGFR Threshold'],
    transporters: ['OCT2 (SLC22A2)'],
    onset: 'Delayed (Days to Weeks)',
  },
  {
    id: 'ddi-anticholinergic-glaucoma',
    primaryDrug: 'Oxybutynin / Atropine / Amitriptyline',
    primaryDrugClass: 'Anticholinergic / Antimuscarinic Agents',
    targetType: 'disease',
    interactingEntity: 'Primary Angle-Closure Glaucoma (Narrow-Angle Glaucoma)',
    interactingEntityClass: 'Ophthalmic Disease',
    severity: 'Contraindicated',
    category: 'Pharmacodynamic (Antagonism)',
    mechanism:
      'Muscarinic receptor blockade on the pupillary sphincter muscle induces mydriasis (pupil dilation). The iris root bunches into the anterior chamber angle, mechanically obstructing the trabecular meshwork and preventing aqueous humor outflow.',
    expectedEffect:
      'Acute angle-closure glaucoma attack with dramatic spike in intraocular pressure (IOP > 50-70 mmHg), intense ocular pain, corneal edema, optic nerve ischemia, and permanent vision loss if untreated.',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Strictly avoid systemically absorbed antimuscarinics in unoperated angle-closure glaucoma. In urinary incontinence, consider beta-3 adrenergic agonists (Mirabegron) which do not cause pupillary dilation.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'Drug-Induced Acute Angle-Closure Glaucoma: Review of Prescribing Hazards',
        source: 'British Journal of Ophthalmology',
        pmidOrDoi: 'PMID: 17297121',
      },
    ],
    tags: ['Mydriasis', 'Intraocular Pressure', 'Angle Closure', 'Anticholinergic Toxicity'],
    onset: 'Rapid (< 24h)',
  },
  {
    id: 'ddi-thiazide-gout',
    primaryDrug: 'Hydrochlorothiazide / Chlorthalidone',
    primaryDrugClass: 'Thiazide & Thiazide-like Diuretics',
    targetType: 'disease',
    interactingEntity: 'Hyperuricemia & Recurrent Gouty Arthritis',
    interactingEntityClass: 'Metabolic & Rheumatologic Disease',
    severity: 'Moderate',
    category: 'Pharmacokinetic (Renal Elimination)',
    mechanism:
      'Thiazides induce extracellular volume depletion which enhances proximal tubular reabsorption of urate via URAT1 / SLC22A12. Additionally, diuretic metabolites compete with uric acid for OAT-mediated renal tubular secretion.',
    expectedEffect:
      'Marked hyperuricemia precipitating acute, severely painful podagra and polyarticular gouty arthritis flare-ups, and tophi formation.',
    clinicalSignificance: 'Moderate',
    managementRecommendation:
      'In hypertensive gout patients, switch from thiazides to Losartan (an ARB with unique intrinsic uricosuric properties that lowers serum uric acid via URAT1 inhibition) or Calcium Channel Blockers.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: 'American College of Rheumatology Guideline for the Management of Gout',
        source: 'Arthritis & Rheumatology',
        pmidOrDoi: 'PMID: 32391934',
      },
    ],
    tags: ['URAT1', 'Hyperuricemia', 'Gout Flare', 'Uric Acid Clearance', 'Losartan Advantage'],
    transporters: ['URAT1 (SLC22A12)'],
    onset: 'Delayed (Days to Weeks)',
  },

  // ==========================================
  // 4. DRUG + SUPPLEMENT / HERBAL INTERACTIONS
  // ==========================================
  {
    id: 'ddi-st-johns-wort-cyclosporine',
    primaryDrug: 'Cyclosporine',
    primaryDrugClass: 'Calcineurin Inhibitor Immunosuppressant',
    targetType: 'supplement',
    interactingEntity: "St. John's Wort (Hypericum perforatum)",
    interactingEntityClass: 'Herbal Mood Supplement (Hyperforin)',
    severity: 'Contraindicated',
    category: 'Pharmacokinetic (Metabolism - CYP450)',
    mechanism:
      'Hyperforin in St. John\'s Wort is a potent ligand for the Pregnane X Receptor (PXR), profoundly upregulating transcription of hepatic/intestinal CYP3A4 enzymes and P-glycoprotein (ABCB1) transporters. Cyclosporine clearance increases by >60%.',
    expectedEffect:
      'Catastrophic drop in whole blood cyclosporine trough levels below the immunosuppressive therapeutic threshold, leading to acute organ transplant allograft rejection (kidney, heart, liver).',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Strictly contraindicated in all solid organ and bone marrow transplant recipients. Inquire actively about herbal supplement use during medication reconciliation.',
    evidenceLevel: 'Level 1: Controlled Trials & Label',
    references: [
      {
        title: "St John's wort and cyclosporin interaction in transplant patients: Induction of PXR and CYP3A4",
        source: 'Lancet',
        pmidOrDoi: 'PMID: 10686368',
      },
      {
        title: 'Neoral (cyclosporine) Prescribing Information',
        source: 'Novartis / FDA',
      },
    ],
    tags: ['PXR', 'CYP3A4', 'P-glycoprotein', 'Transplant Rejection', 'Herbal Induction'],
    cypEnzymes: ['CYP3A4'],
    transporters: ['P-gp (ABCB1)'],
    onset: 'Delayed (Days to Weeks)',
  },
  {
    id: 'ddi-ginkgo-warfarin',
    primaryDrug: 'Warfarin / Aspirin / Clopidogrel',
    primaryDrugClass: 'Antithrombotic & Anticoagulant Agents',
    targetType: 'supplement',
    interactingEntity: 'Ginkgo Biloba Extract (EGb 761)',
    interactingEntityClass: 'Herbal Cognitive Supplement (Ginkgolide B)',
    severity: 'Major',
    category: 'Pharmacodynamic (Bleeding Risk)',
    mechanism:
      'Ginkgo biloba contains ginkgolides (specifically Ginkgolide B) which are potent, selective antagonists of Platelet-Activating Factor (PAF) receptors. When combined with anticoagulants or antiplatelets, dual-mechanism hemostatic failure occurs.',
    expectedEffect:
      'Spontaneous, life-threatening hemorrhage (subdural hematoma, hyphema, gastrointestinal hemorrhage, retroperitoneal bleed) even in patients with therapeutic INR values.',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Discontinue Ginkgo biloba before initiating antithrombotic therapy and at least 2 weeks prior to scheduled elective surgical or dental procedures.',
    evidenceLevel: 'Level 2: Well-documented Cohorts & Case Series',
    references: [
      {
        title: 'Spontaneous hyphema associated with ingestion of Ginkgo biloba extract',
        source: 'New England Journal of Medicine',
        pmidOrDoi: 'PMID: 9087452',
      },
      {
        title: 'Herbal remedies and coagulation: A clinical perspective',
        source: 'Archives of Internal Medicine',
        pmidOrDoi: 'PMID: 10794541',
      },
    ],
    tags: ['PAF Antagonist', 'Ginkgolide B', 'Platelet Inhibition', 'Spontaneous Bleed', 'Herbal Risk'],
    onset: 'Delayed (Days to Weeks)',
  },
  {
    id: 'ddi-kava-acetaminophen',
    primaryDrug: 'Acetaminophen (Paracetamol)',
    primaryDrugClass: 'Analgesic / Antipyretic',
    targetType: 'supplement',
    interactingEntity: 'Kava Kava (Piper methysticum)',
    interactingEntityClass: 'Anxiolytic Herbal Supplement (Kavalactones)',
    severity: 'Major',
    category: 'Pharmacodynamic (Synergy / Additive Toxicity)',
    mechanism:
      'Kavalactones inhibit multiple CYP isoforms (CYP1A2, CYP2E1) and deplete intracellular hepatic glutathione (GSH) reserves. When co-administered with acetaminophen, the reactive toxic metabolite NAPQI cannot be conjugated, inducing hepatocellular necrosis.',
    expectedEffect:
      'Severe hepatotoxicity, acute liver failure requiring urgent liver transplantation, encephalopathy, and fulminant hepatitis.',
    clinicalSignificance: 'High',
    managementRecommendation:
      'Avoid concurrent use of Kava with any known hepatotoxic medications or regular acetaminophen. Assess baseline liver function tests (LFTs) if patient consumed kava preparations.',
    evidenceLevel: 'Level 2: Well-documented Cohorts & Case Series',
    references: [
      {
        title: 'FDA Public Health Advisory: Consumer Advisory on Kava Products and Risk of Severe Liver Damage',
        source: 'US FDA',
        citationUrl: 'https://www.fda.gov/food/dietary-supplements',
      },
    ],
    tags: ['Glutathione Depletion', 'NAPQI', 'Hepatotoxicity', 'Liver Failure', 'Kavalactones'],
    onset: 'Delayed (Days to Weeks)',
  },
  {
    id: 'ddi-ginseng-sulfonylureas',
    primaryDrug: 'Glipizide / Glyburide / Glimepiride',
    primaryDrugClass: 'Sulfonylurea Antidiabetic',
    targetType: 'supplement',
    interactingEntity: 'Panax Ginseng (Asian / American Ginseng)',
    interactingEntityClass: 'Adaptogenic Herbal Supplement (Ginsenosides)',
    severity: 'Moderate',
    category: 'Pharmacodynamic (Synergy / Additive Toxicity)',
    mechanism:
      'Ginsenosides stimulate pancreatic beta-cell insulin secretion, enhance peripheral insulin sensitivity via GLUT4 translocation, and reduce hepatic gluconeogenesis, producing additive hypoglycemia with sulfonylureas.',
    expectedEffect:
      'Uncontrolled symptomatic hypoglycemia (neuroglycopenic confusion, diaphoresis, tremors, seizures, coma) in diabetic patients.',
    clinicalSignificance: 'Moderate',
    managementRecommendation:
      'Intensify self-monitoring of blood glucose (SMBG) if ginseng is added or stopped. Anticipate downward dose titration of sulfonylurea.',
    evidenceLevel: 'Level 2: Well-documented Cohorts & Case Series',
    references: [
      {
        title: 'American ginseng improves postprandial glycemia in individuals with type 2 diabetes',
        source: 'Archives of Internal Medicine',
        pmidOrDoi: 'PMID: 10761967',
      },
    ],
    tags: ['Ginsenosides', 'GLUT4', 'Hypoglycemia', 'Diabetes Safety', 'Additive Efficacy'],
    onset: 'Rapid (< 24h)',
  },
];
