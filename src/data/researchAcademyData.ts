import {
  ResearchStageTutorial,
  ResearchDisciplineRoadmap,
  ResearchCaseStudy,
  DeconstructedResearchPaper,
  AcademyProject,
  ResearchSkillTutorial,
  ResearchEthicsSection,
} from '../types';

export const RESEARCH_STAGES_TUTORIALS: ResearchStageTutorial[] = [
  {
    id: 'idea',
    stageNumber: 1,
    name: 'Research Idea',
    phase: 'Conceptualization',
    shortDesc: 'Identifying an unmet clinical or pharmaceutical need and sparking an initial inquiry.',
    whatIsThis:
      'The initial spark or observation derived from clinical practice, laboratory unexpected results, epidemiological trends, or emerging pharmaceutical technologies that prompts scientific inquiry.',
    whyImportant:
      'A poorly conceived research idea wastes months or years of laboratory resources. A well-grounded idea ensures that your investigation addresses a genuine scientific, clinical, or technological problem.',
    actionPlan: [
      'Observe recurring challenges in clinical pharmacy, formulation instability, or drug resistance.',
      'Scan recent review articles (last 2-3 years) in high-impact journals for "Future Directions" sections.',
      'Brainstorm cross-disciplinary combinations (e.g., applying nanotechnology or AI to legacy poorly soluble drugs).',
      'Conduct preliminary feasibility checks on available reagents, instrumentation, and timelines.',
    ],
    whatToPrepare: [
      'Preliminary notebook / scratchpad for brainstorming keywords.',
      'List of accessible laboratory facilities (HPLC, dissolution tester, cell culture, computational servers).',
      'Initial list of 5-10 recent high-yield papers related to the general topic area.',
    ],
    howPerformed:
      'Begin by recording raw observations. For instance, notice that BCS Class II drugs suffer from poor bioavailability. Ask yourself: "Can a solid lipid nanoparticle or self-emulsifying drug delivery system (SEDDS) overcome this limitation without toxic surfactants?" Discuss the idea informally with academic peers or mentors to verify preliminary logic.',
    exampleProjectStory: {
      projectTitle: 'Development of Nanostructured Lipid Carriers for Enhanced Oral Bioavailability of Curcumin',
      discipline: 'Pharmaceutics & Drug Delivery',
      stageApplication:
        'The researcher noted that curcumin has potent antioxidant and anti-inflammatory properties but exhibits less than 1% oral bioavailability due to high lipophilicity and rapid first-pass glucuronidation. The idea was to encapsulate curcumin in solid lipid-liquid lipid blends (NLCs) to promote lymphatic uptake.',
    },
    commonMistakes: [
      {
        mistake: 'Choosing an idea solely because "no one has done it before" without establishing clinical or scientific utility.',
        prevention: 'Always verify that solving this problem provides measurable therapeutic, industrial, or scientific value.',
      },
      {
        mistake: 'Picking an excessively broad topic like "Curing Cancer with Phytochemicals".',
        prevention: 'Narrow the scope down to a specific target, cell line, compound, and delivery mechanism.',
      },
    ],
    qualityChecklist: [
      { id: 'idea-1', item: 'The idea addresses a clear clinical, industrial, or scientific problem.', mandatory: true },
      { id: 'idea-2', item: 'The idea is within the scope and resource capabilities of your institution.', mandatory: true },
      { id: 'idea-3', item: 'Preliminary search reveals sufficient background literature to build upon.', mandatory: false },
    ],
    references: [
      {
        citation: 'Booth, W. C., Colomb, G. G., & Williams, J. M. (2016). The Craft of Research (4th ed.). University of Chicago Press.',
        type: 'Reporting Guideline',
      },
      {
        citation: 'ICH Q8(R2) Pharmaceutical Development Guidance (2009). International Council for Harmonisation.',
        type: 'Regulatory Standard',
      },
    ],
    difficultyLevel: 'Beginner',
    estimatedHours: '10-20 hrs',
  },
  {
    id: 'problem',
    stageNumber: 2,
    name: 'Research Problem',
    phase: 'Conceptualization',
    shortDesc: 'Clearly articulating the specific obstacle, limitation, or knowledge deficit.',
    whatIsThis:
      'A formal statement defining the specific dilemma, knowledge void, or clinical shortcoming that exists in current pharmaceutical science.',
    whyImportant:
      'Without a defined problem statement, research projects lose direction, collect irrelevant data, and fail peer-review because reviewers cannot understand what specific obstacle was addressed.',
    actionPlan: [
      'Document the current status quo (what is currently used or known).',
      'Identify the exact limitation (e.g., severe nephrotoxicity, poor solubility, emerging bacterial resistance).',
      'Explain the consequence of leaving this problem unsolved.',
      'Draft a concise 2-3 sentence Problem Statement.',
    ],
    whatToPrepare: [
      'Epidemiological data, market shortage reports, or pharmaceutical stability data proving the problem exists.',
      'Comparison chart of existing therapeutic or analytical alternatives.',
    ],
    howPerformed:
      'Structure the problem using the 3-part framework: (1) Context & Ideal situation, (2) Reality & Breakdown/Deficit, (3) Scientific/Therapeutic Cost of the deficit. Avoid expressing the problem as a lack of your proposed solution.',
    exampleProjectStory: {
      projectTitle: 'Overcoming Vancomycin-Induced Nephrotoxicity via Liposomal Encapsulation',
      discipline: 'Pharmacology & Toxicology',
      stageApplication:
        'Vancomycin is a cornerstone antibiotic for MRSA infections. However, up to 30% of intensive care patients develop acute kidney injury due to proximal tubular accumulation. Existing dose-adjustment strategies compromise bactericidal efficacy, creating an urgent need for kidney-sparing delivery systems.',
    },
    commonMistakes: [
      {
        mistake: 'Defining the problem as "No one has tested drug X in solvent Y".',
        prevention: 'Reframe the problem around the underlying physicochemical or biological mechanism rather than arbitrary permutations.',
      },
    ],
    qualityChecklist: [
      { id: 'prob-1', item: 'Problem statement clearly identifies the real-world impact and knowledge deficit.', mandatory: true },
      { id: 'prob-2', item: 'Backed by documented clinical, industrial, or literature citations.', mandatory: true },
    ],
    references: [
      {
        citation: 'Creswell, J. W. (2018). Research Design: Qualitative, Quantitative, and Mixed Methods Approaches. SAGE Publications.',
        type: 'Reporting Guideline',
      },
    ],
    difficultyLevel: 'Beginner',
    estimatedHours: '15-25 hrs',
  },
  {
    id: 'question',
    stageNumber: 3,
    name: 'Research Question',
    phase: 'Conceptualization',
    shortDesc: 'Formulating a precise, answerable, and focused scientific inquiry using FINER/PICOT criteria.',
    whatIsThis:
      'The core interrogative sentence that your research project directly sets out to investigate and answer.',
    whyImportant:
      'The research question governs your experimental methodology, sampling, analytical parameters, and statistical testing. A fuzzy question produces ambiguous conclusions.',
    actionPlan: [
      'Apply the FINER criteria: Feasible, Interesting, Novel, Ethical, and Relevant.',
      'For clinical/formulation studies, apply PICOT: Population/Material, Intervention/Formulation, Comparator, Outcome, and Timeframe.',
      'Refine broad questions into specific single-variable or multi-factorial queries.',
    ],
    whatToPrepare: [
      'Drafted candidate questions (3-5 variants).',
      'List of measurable dependent variables corresponding to each question.',
    ],
    howPerformed:
      'Convert the problem into an actionable interrogative: "Does [Formulation X] improve [Dissolution Rate Y] compared to [Standard Marketed Product Z] under [USP Dissolution Conditions T]?"',
    exampleProjectStory: {
      projectTitle: 'Evaluation of Mucoadhesive Chitosan Nanoparticles for Ocular Ciprofloxacin Delivery',
      discipline: 'Pharmaceutics',
      stageApplication:
        'Research Question: "Does surface-modification of poly(lactic-co-glycolic acid) nanoparticles with low molecular weight chitosan increase the corneal precorneal retention time and ocular bioavailability of ciprofloxacin HCl in an ex-vivo porcine cornea model compared to conventional eye drops?"',
    },
    commonMistakes: [
      {
        mistake: 'Asking binary "Yes/No" questions without mechanistic depth.',
        prevention: 'Formulate questions that explore magnitude, rate, mechanism, or comparative efficacy.',
      },
    ],
    qualityChecklist: [
      { id: 'q-1', item: 'Question passes the FINER criteria validation.', mandatory: true },
      { id: 'q-2', item: 'Variables inside the question are quantifiable by standard laboratory instruments.', mandatory: true },
    ],
    references: [
      {
        citation: 'Hulley, S. B. et al. (2013). Designing Clinical Research. Lippincott Williams & Wilkins.',
        type: 'Peer-Reviewed Literature',
      },
    ],
    difficultyLevel: 'Beginner',
    estimatedHours: '10-15 hrs',
  },
  {
    id: 'literature',
    stageNumber: 4,
    name: 'Literature Search',
    phase: 'Conceptualization',
    shortDesc: 'Systematically searching, screening, and organizing indexed scientific databases.',
    whatIsThis:
      'A structured, reproducible search of peer-reviewed literature across databases such as PubMed, Scopus, Web of Science, PubChem, and compendia (USP/Ph. Eur./IP).',
    whyImportant:
      'Prevents redundant experimentation, uncovers proven experimental protocols, identifies potential confounding variables, and builds the theoretical foundation of your project.',
    actionPlan: [
      'Define core concepts and map MeSH (Medical Subject Headings) terms.',
      'Construct Boolean search strings with AND, OR, NOT, and truncation wildcards (*).',
      'Search across at least 2 primary databases (e.g., PubMed + Scopus/ScienceDirect).',
      'Import citations into a reference manager (Mendeley, Zotero, or RxScholar Reference Hub).',
      'Deduplicate and screen titles/abstracts against predefined inclusion/exclusion criteria.',
    ],
    whatToPrepare: [
      'Search query matrix table.',
      'Inclusion criteria (e.g., English, published 2015-2026, peer-reviewed, specific dosage form).',
      'Exclusion criteria (e.g., non-peer reviewed posters, retracted articles).',
    ],
    howPerformed:
      'Example PubMed string: ("Curcumin"[Mesh] OR "Diferuloylmethane") AND ("Nanostructured lipid carriers" OR "Lipid nanoparticles") AND ("Bioavailability"[Mesh] OR "Pharmacokinetics"[Mesh]). Document total results retrieved and date searched.',
    exampleProjectStory: {
      projectTitle: 'Systematic Review of Solid Dispersions for BCS Class II Statins',
      discipline: 'Pharmaceutics & Analysis',
      stageApplication:
        'The team retrieved 412 records from PubMed and 520 from Scopus. After deduplicating 280 records, 652 abstracts were screened, yielding 48 full-text articles that directly reported solubility enhancement ratios and polymer carriers.',
    },
    commonMistakes: [
      {
        mistake: 'Searching only Google or standard web results without utilizing academic databases.',
        prevention: 'Always rely on indexed, peer-reviewed repositories and compendial standards.',
      },
      {
        mistake: 'Failing to record exact search dates, keywords, and filter settings.',
        prevention: 'Maintain a transparent search log adhering to PRISMA principles.',
      },
    ],
    qualityChecklist: [
      { id: 'lit-1', item: 'MeSH and free-text keywords combined with appropriate Boolean logic.', mandatory: true },
      { id: 'lit-2', item: 'Searched at least two major indexed academic databases.', mandatory: true },
      { id: 'lit-3', item: 'All retrieved literature citations cataloged in a reference manager.', mandatory: true },
    ],
    references: [
      {
        citation: 'Page, M. J. et al. (2021). The PRISMA 2020 statement: an updated guideline for reporting systematic reviews. BMJ, 372, n71.',
        type: 'Reporting Guideline',
        doiOrUrl: '10.1136/bmj.n71',
      },
    ],
    difficultyLevel: 'Intermediate',
    estimatedHours: '25-40 hrs',
  },
  {
    id: 'gap',
    stageNumber: 5,
    name: 'Research Gap',
    phase: 'Conceptualization',
    shortDesc: 'Pinpointing the exact unanswered question or unverified parameter in current literature.',
    whatIsThis:
      'The boundary between what is currently known from published scientific evidence and what remains unstudied, contradictory, or technologically unaddressed.',
    whyImportant:
      'The research gap is the sole justification for your paper or dissertation. Without a clear gap, journal editors will reject the manuscript as lacking novelty.',
    actionPlan: [
      'Create a matrix table listing 10-15 key papers and their findings, methods, and limitations.',
      'Look for contradictions between studies (e.g., Study A showed polymer X degraded at pH 6.8 while Study B did not).',
      'Identify unaddressed formulation parameters, uncharacterized kinetic pathways, or omitted patient cohorts.',
      'Explicitly write out: "While previous literature established X, it remains unknown whether Y occurs under condition Z."',
    ],
    whatToPrepare: [
      'Literature extraction matrix with columns: Author, Method, Formulation, Result, Limitation, Future Recommendation.',
    ],
    howPerformed:
      'Analyze the "Discussion" and "Limitations" sections of the newest papers. Synthesize findings to demonstrate where previous protocols halted and how your work bridges that specific deficit.',
    exampleProjectStory: {
      projectTitle: 'Stability and In-Vitro Release of Co-Amorphous Systems of Atorvastatin and Nicotinamide',
      discipline: 'Pharmaceutical Chemistry',
      stageApplication:
        'Prior studies established that co-amorphous systems improve atorvastatin solubility by 15-fold. However, existing publications only studied short-term stability under 25°C/60% RH for 30 days. The long-term physical stability and recrystallization kinetics under accelerated ICH conditions (40°C/75% RH) remained completely undocumented.',
    },
    commonMistakes: [
      {
        mistake: 'Confusing "I do not know this" with "The scientific community does not know this".',
        prevention: 'Ensure thorough literature review across international databases before declaring a gap.',
      },
    ],
    qualityChecklist: [
      { id: 'gap-1', item: 'Research gap is explicitly documented with citations to recent literature.', mandatory: true },
      { id: 'gap-2', item: 'Gap represents a meaningful scientific, clinical, or technological unknown.', mandatory: true },
    ],
    references: [
      {
        citation: 'Machi, L. A., & McEvoy, B. T. (2016). The Literature Review: Six Steps to Success. Corwin Press.',
        type: 'Reporting Guideline',
      },
    ],
    difficultyLevel: 'Intermediate',
    estimatedHours: '15-25 hrs',
  },
  {
    id: 'hypothesis',
    stageNumber: 6,
    name: 'Hypothesis',
    phase: 'Conceptualization',
    shortDesc: 'Formulating falsifiable, predictive Null (H0) and Alternative (H1) hypotheses.',
    whatIsThis:
      'A formal, testable proposition predicting the relationship between independent and dependent variables based on theoretical rationale.',
    whyImportant:
      'Hypothesis testing provides the rigorous mathematical and logical structure for statistical evaluation, preventing post-hoc justification (HARKing - Hypothesizing After Results are Known).',
    actionPlan: [
      'Formulate the Null Hypothesis (H0): State that no significant difference or effect exists.',
      'Formulate the Alternative Hypothesis (H1): State the predicted direction or existence of effect.',
      'Ensure the hypothesis is directional (if supported by theory) or non-directional.',
      'Verify that all terms correspond to measurable analytical endpoints.',
    ],
    whatToPrepare: [
      'Defined independent variable (e.g., surfactant concentration, incubation time).',
      'Defined dependent variable (e.g., particle size, IC50, dissolution percentage).',
    ],
    howPerformed:
      'H0: "There is no significant difference in the 60-minute in-vitro drug release percentage between the spray-dried solid dispersion and pure crystalline drug (p > 0.05)."\nH1: "The spray-dried solid dispersion demonstrates a statistically significant increase in 60-minute drug release percentage compared to the pure drug (p < 0.05)."',
    exampleProjectStory: {
      projectTitle: 'Novel Pyrazole Derivatives as Selective COX-2 Inhibitors',
      discipline: 'Medicinal Chemistry',
      stageApplication:
        'H1: Substitution of the 4-position phenyl ring with a sulfonamide pharmacophore will increase binding affinity and selectivity for COX-2 over COX-1 by at least 50-fold due to specific hydrogen bonding in the COX-2 secondary hydrophobic pocket.',
    },
    commonMistakes: [
      {
        mistake: 'Proposing an untestable or vague hypothesis (e.g., "The formulation will be superior").',
        prevention: 'Specify exact parameters and statistical thresholds.',
      },
    ],
    qualityChecklist: [
      { id: 'hyp-1', item: 'Null (H0) and Alternative (H1) hypotheses are explicitly declared.', mandatory: true },
      { id: 'hyp-2', item: 'Hypothesis is biologically/physicochemically plausible and falsifiable.', mandatory: true },
    ],
    references: [
      {
        citation: 'Popper, K. (2002). The Logic of Scientific Discovery. Routledge.',
        type: 'Peer-Reviewed Literature',
      },
    ],
    difficultyLevel: 'Intermediate',
    estimatedHours: '8-12 hrs',
  },
  {
    id: 'objectives',
    stageNumber: 7,
    name: 'Objectives',
    phase: 'Conceptualization',
    shortDesc: 'Establishing a clear primary Aim and SMART secondary experimental objectives.',
    whatIsThis:
      'The specific, sequential operational tasks that will be executed to test the hypothesis and solve the research problem.',
    whyImportant:
      'Objectives serve as your step-by-step laboratory checklist. In a dissertation or research paper, the conclusions must directly answer each objective point by point.',
    actionPlan: [
      'Draft a single overarching Aim (the ultimate destination of the project).',
      'Break the aim down into 3 to 6 SMART objectives (Specific, Measurable, Achievable, Relevant, Time-bound).',
      'Arrange objectives in logical chronological order (Pre-formulation -> Formulation -> Characterization -> In-Vitro -> In-Vivo).',
    ],
    whatToPrepare: [
      'Chronological flow diagram of planned experimental phases.',
    ],
    howPerformed:
      'Use action verbs: "To synthesize...", "To characterize by FTIR and DSC...", "To optimize using a 3² factorial design...", "To evaluate the in-vitro release kinetics...", "To assess cytotoxicity in HepG2 cells."',
    exampleProjectStory: {
      projectTitle: 'Design and Evaluation of Gastroretentive Floating Tablets of Ciprofloxacin HCl',
      discipline: 'Pharmaceutics',
      stageApplication:
        'Aim: To develop and evaluate gastroretentive floating tablets of ciprofloxacin HCl for prolonged gastric residence.\nObjectives:\n1. To perform preformulation compatibility studies of drug and excipients using FTIR and DSC.\n2. To formulate floating tablets using HPMC K100M and sodium bicarbonate via direct compression.\n3. To optimize polymer concentrations for floating lag time (<1 min) and total floating duration (>12 h).\n4. To evaluate in-vitro drug release kinetics using Korsmeyer-Peppas and Higuchi models.',
    },
    commonMistakes: [
      {
        mistake: 'Listing vague statements like "To learn how to run HPLC" as a research objective.',
        prevention: 'Frame objectives around scientific endpoints rather than personal training goals.',
      },
    ],
    qualityChecklist: [
      { id: 'obj-1', item: 'Overarching Aim is succinct and clearly defined.', mandatory: true },
      { id: 'obj-2', item: 'All secondary objectives are SMART and sequentially ordered.', mandatory: true },
    ],
    references: [
      {
        citation: 'Day, R. A., & Gastel, B. (2016). How to Write and Publish a Scientific Paper. Greenwood.',
        type: 'Reporting Guideline',
      },
    ],
    difficultyLevel: 'Beginner',
    estimatedHours: '6-10 hrs',
  },
  {
    id: 'study-design',
    stageNumber: 8,
    name: 'Study Design',
    phase: 'Design & Methodology',
    shortDesc: 'Structuring experimental layout, Design of Experiments (DoE), controls, and blinding.',
    whatIsThis:
      'The comprehensive blueprint detailing experimental groups, sample size calculations, randomization, positive/negative controls, and factorial optimization matrices.',
    whyImportant:
      'A flawed study design produces invalid data that cannot be salvaged by statistical gymnastics. Robust DoE minimizes experimental runs while maximizing statistical power.',
    actionPlan: [
      'Select study archetype: In-Vitro, In-Vivo Animal, Computational In-Silico, Analytical Validation, or Clinical Observational.',
      'Select DoE approach if optimizing formulations (e.g., Box-Behnken, 2³ Full Factorial, Central Composite Design).',
      'Establish rigorous controls: Positive control (proven standard), Negative control (untreated), Vehicle/Placebo control.',
      'Calculate statistical sample size / power (alpha = 0.05, power = 80%).',
    ],
    whatToPrepare: [
      'DoE software plan or orthogonal array table.',
      'Group allocation table with randomized numbering.',
    ],
    howPerformed:
      'Define independent factors (e.g., X1 = Polymer:Drug ratio, X2 = Compression force) and responses (Y1 = Disintegration time, Y2 = Tensile strength, Y3 = % CDR at 8h). Include 3 center point replicates to estimate pure experimental error.',
    exampleProjectStory: {
      projectTitle: 'Optimization of Resveratrol-Loaded Solid Lipid Nanoparticles by Box-Behnken Design',
      discipline: 'Pharmaceutics',
      stageApplication:
        'A 3-factor, 3-level Box-Behnken Design was selected generating 17 experimental runs (including 5 center points). Independent factors: Lipid mass (X1), Surfactant % (X2), Sonication time (X3). Dependent responses: Particle size (Y1), Polydispersity index (Y2), Entrapment efficiency (Y3).',
    },
    commonMistakes: [
      {
        mistake: 'Omitting vehicle or placebo controls in formulation or biological assays.',
        prevention: 'Always test blank formulations (without API) to prove observed efficacy/toxicity is API-mediated.',
      },
    ],
    qualityChecklist: [
      { id: 'des-1', item: 'Experimental, positive, negative, and vehicle controls clearly designated.', mandatory: true },
      { id: 'des-2', item: 'Sample size / replicate count (n >= 3) validated for statistical power.', mandatory: true },
      { id: 'des-3', item: 'Randomization scheme documented to prevent operator bias.', mandatory: false },
    ],
    references: [
      {
        citation: 'Montgomery, D. C. (2017). Design and Analysis of Experiments (9th ed.). John Wiley & Sons.',
        type: 'Peer-Reviewed Literature',
      },
      {
        citation: 'ICH Q8(R2) Pharmaceutical Development - Quality by Design (QbD).',
        type: 'Regulatory Standard',
      },
    ],
    difficultyLevel: 'Advanced',
    estimatedHours: '20-35 hrs',
  },
  {
    id: 'methodology',
    stageNumber: 9,
    name: 'Methodology',
    phase: 'Design & Methodology',
    shortDesc: 'Writing detailed, reproducible Standard Operating Procedures (SOPs) and compendial protocols.',
    whatIsThis:
      'The step-by-step operational protocol providing exact reagent grades, solvent ratios, equipment parameters, temperatures, and analytical wavelengths.',
    whyImportant:
      'Scientific integrity relies on reproducibility. If another scientist cannot replicate your findings using your methodology section, the research fails peer-review.',
    actionPlan: [
      'Reference validated pharmacopeial monographs (USP, BP, Ph. Eur., IP) wherever possible.',
      'Specify all instrument operating conditions (e.g., HPLC column brand/dimensions, mobile phase pH, flow rate, UV detection wavelength).',
      'Detail exact sample preparation steps (sonication duration, filtration through 0.22 μm PTFE vs PVDF).',
      'Document validation parameters per ICH Q2(R1) guidelines for analytical methods.',
    ],
    whatToPrepare: [
      'Equipment calibration certificates and SOP documentation.',
      'Material Safety Data Sheets (MSDS) and chemical inventory log.',
    ],
    howPerformed:
      'Write in past tense, passive voice, or concise protocol style with exact figures: "Chromatographic separation was achieved on a C18 column (250 mm × 4.6 mm, 5 μm) maintained at 30°C using an isocratic mobile phase of acetonitrile: 0.02 M potassium dihydrogen phosphate buffer pH 3.5 (60:40 v/v) at 1.0 mL/min."',
    exampleProjectStory: {
      projectTitle: 'HPLC Method Development for Stability-Indicating Assay of Lansoprazole',
      discipline: 'Pharmaceutical Analysis',
      stageApplication:
        'The team drafted exact forced degradation protocols: Acid hydrolysis (0.1 N HCl at 60°C for 2h), Base hydrolysis (0.1 N NaOH at 60°C for 2h), Oxidative stress (3% H2O2 at room temperature for 4h), and Photolytic degradation (ICH Q1B compliant light cabinet).',
    },
    commonMistakes: [
      {
        mistake: 'Omitting critical parameters like column temperature, filter type, or buffer pH adjustment sequence.',
        prevention: 'Follow the EQUATOR network / pharmacopeial reporting standards meticulously.',
      },
    ],
    qualityChecklist: [
      { id: 'meth-1', item: 'All instrument parameters, column specifications, and solvent ratios recorded with exact units.', mandatory: true },
      { id: 'meth-2', item: 'Methodology adheres to ICH / Pharmacopeial guidelines (Q2R1, Q1A, etc.).', mandatory: true },
    ],
    references: [
      {
        citation: 'ICH Q2(R1) Validation of Analytical Procedures: Text and Methodology. International Council for Harmonisation.',
        type: 'Regulatory Standard',
      },
    ],
    difficultyLevel: 'Intermediate',
    estimatedHours: '15-25 hrs',
  },
  {
    id: 'materials-data',
    stageNumber: 10,
    name: 'Materials / Data',
    phase: 'Design & Methodology',
    shortDesc: 'Sourcing, purity verification, and lot verification of APIs, excipients, standards, or datasets.',
    whatIsThis:
      'Procurement, authenticity verification, Certificate of Analysis (CoA) recording, and storage condition compliance for all chemical and biological materials.',
    whyImportant:
      'Contaminated reagents, expired standards, or unverified secondary cell lines produce artifactual results that invalidate entire studies.',
    actionPlan: [
      'Obtain authentic Reference Standards (USP/EDQM or certified working standards with >99.0% purity).',
      'Record manufacturer name, city, country, catalog number, batch/lot number, and expiry date for all reagents.',
      'Perform primary identification checks upon receipt (Melting point, FTIR spectrum matching, or HPLC assay).',
      'Store reagents in temperature-monitored desiccators, 2-8°C cold rooms, or -80°C ultra-low freezers as specified.',
    ],
    whatToPrepare: [
      'Certificates of Analysis (CoAs) for all active pharmaceutical ingredients (APIs).',
      'Chemical inventory spreadsheet with lot numbers and safety hazard classifications.',
    ],
    howPerformed:
      'Log entries systematically: "Atorvastatin Calcium (Batch # ATOR-2024-09, Purity 99.4% w/w by HPLC) was generously provided as a gift sample by [Pharmaceutical Ltd., Mumbai, India]. Hydroxypropyl methylcellulose (Methocel K100M Premium CR) was purchased from Colorcon Inc. (Dartford, UK). HPLC grade acetonitrile was sourced from Merck KGaA (Darmstadt, Germany)."',
    exampleProjectStory: {
      projectTitle: 'Phytochemical Screening of Methanolic Extract of Moringa oleifera Leaves',
      discipline: 'Pharmacognosy',
      stageApplication:
        'Botanical authenticity was formally authenticated by a certified taxonomist at the National Herbarium (Voucher Specimen # HB-84920). Leaves were shade-dried at 25±2°C, pulverized, passed through sieve # 40, and defatted with petroleum ether prior to Soxhlet extraction.',
    },
    commonMistakes: [
      {
        mistake: 'Using commercial grade chemicals instead of HPLC / Analytical / Pharmacopeial grade.',
        prevention: 'Always verify reagent grade against the experimental protocol requirements.',
      },
    ],
    qualityChecklist: [
      { id: 'mat-1', item: 'Manufacturer names, cities, and countries documented for all chemicals.', mandatory: true },
      { id: 'mat-2', item: 'Batch numbers and Certificate of Analysis purities recorded in the lab repository.', mandatory: true },
      { id: 'mat-3', item: 'Storage temperature requirements strictly adhered to and monitored.', mandatory: true },
    ],
    references: [
      {
        citation: 'United States Pharmacopeia (USP-NF) General Notices on Reagents, Indicators, and Solutions.',
        type: 'Compendial Guidance',
      },
    ],
    difficultyLevel: 'Beginner',
    estimatedHours: '10-20 hrs',
  },
  {
    id: 'experiment-computational',
    stageNumber: 11,
    name: 'Experiment / Computational Research',
    phase: 'Execution & Data',
    shortDesc: 'Conducting laboratory assays, bench synthesis, formulations, or in-silico simulations.',
    whatIsThis:
      'The hands-on execution of the planned experimental or computational workflows under controlled, monitored laboratory conditions.',
    whyImportant:
      'This is where empirical discovery occurs. Meticulous adherence to protocols and contemporaneous record keeping ensures data integrity and safety.',
    actionPlan: [
      'Verify equipment calibration, baseline stability, and SST (System Suitability Testing) before starting runs.',
      'Record all raw observations contemporaneously in a permanent laboratory notebook (or validated ELN).',
      'Never discard "failed" runs or unexpected peaks; document anomalous behavior alongside environmental conditions (e.g., room RH 72%).',
      'Ensure proper laboratory safety gear (PPE, chemical fume hood, biosafety cabinet) is active.',
    ],
    whatToPrepare: [
      'Pre-numbered, bound Laboratory Notebook with signature spaces or timestamped Electronic Lab Notebook.',
      'Calibrated pipettes, balances, and analytical instruments.',
    ],
    howPerformed:
      'Execute each step methodically. For computational work, log exact software versions, forcefield parameters (e.g., OPLS3e, CHARMM36), grid box coordinates (X, Y, Z coordinates and dimensions), and random seed numbers to guarantee reproducibility.',
    exampleProjectStory: {
      projectTitle: 'Molecular Docking and Dynamic Simulation of Kinase Inhibitors',
      discipline: 'Bioinformatics & Medicinal Chemistry',
      stageApplication:
        'Target protein crystal structure (PDB ID: 4WKQ) was downloaded, stripped of water molecules beyond 5 Å of active site, protonated at pH 7.4 using PROPKA, and energy-minimized using Amber99SB force field. 100 ns molecular dynamics simulations were conducted on GROMACS 2023 with TIP3P water solvation.',
    },
    commonMistakes: [
      {
        mistake: 'Failing to record ambient room temperature, relative humidity, or reagent lot changes during multi-day runs.',
        prevention: 'Maintain a daily environmental log sheet on the analytical balance and bench.',
      },
    ],
    qualityChecklist: [
      { id: 'exp-1', item: 'Laboratory notebook signed, dated, and logged contemporaneously.', mandatory: true },
      { id: 'exp-2', item: 'System suitability tests passed before recording analytical batch samples.', mandatory: true },
      { id: 'exp-3', item: 'All raw instrumental files (e.g., .CDF, .RAW, .PDB) safely backed up in secondary storage.', mandatory: true },
    ],
    references: [
      {
        citation: 'OECD Principles on Good Laboratory Practice (GLP) and Quality Assurance (2004). OECD Publishing.',
        type: 'Regulatory Standard',
      },
    ],
    difficultyLevel: 'Intermediate',
    estimatedHours: '40-100 hrs',
  },
  {
    id: 'data-collection',
    stageNumber: 12,
    name: 'Data Collection',
    phase: 'Execution & Data',
    shortDesc: 'Gathering raw instrumental readings, spectrophotometric outputs, and assay replicates.',
    whatIsThis:
      'The systematic capture, organization, and digital preservation of primary empirical outputs (absorbance, peak area, retention time, cell viability %, dissolution values).',
    whyImportant:
      'Data collection errors corrupt downstream statistical analysis. Proper data structures prevent lost data points, transcription errors, and missing metadata.',
    actionPlan: [
      'Ensure every measurement is performed in at least triplicate (n=3) or hexaplicate (n=6) as required by compendia.',
      'Export raw data directly from instrument software in open, non-proprietary formats (.CSV, .TXT, .ASCII).',
      'Implement double-entry verification when manually keying data from paper sheets into spreadsheets.',
      'Organize folder hierarchies with strict naming conventions: YYYYMMDD_Project_Assay_Replicate#.',
    ],
    whatToPrepare: [
      'Standardized data collection spreadsheets with pre-locked formulas to prevent inadvertent formula overwriting.',
      'Cloud/Institutional backup drive with version control.',
    ],
    howPerformed:
      'Store raw data untouched in a "Raw_Original" folder. Perform transformations, unit conversions, and calculations exclusively in working copies. Retain chromatography integration reports showing baseline and peak integration thresholds.',
    exampleProjectStory: {
      projectTitle: 'Dissolution Profiling of Metformin Extended-Release Tablets',
      discipline: 'Pharmaceutics',
      stageApplication:
        'Aliquots (5 mL) were withdrawn at 1, 2, 4, 8, 12, 16, and 24 hours from n=6 vessels, immediately replaced with fresh media at 37±0.5°C, filtered through 0.45 μm PVDF, and analyzed at 233 nm. Raw absorbance values were recorded with baseline blank subtractions.',
    },
    commonMistakes: [
      {
        mistake: 'Deleting "outlier" values during data collection without formal statistical justification.',
        prevention: 'Never delete raw points. Outlier tests (Dixon’s Q-test or Grubbs’ test) must only be applied during formal statistical analysis.',
      },
    ],
    qualityChecklist: [
      { id: 'dc-1', item: 'All sample runs recorded in minimum triplicate (n >= 3) with standard deviation.', mandatory: true },
      { id: 'dc-2', item: 'Original instrument raw data files archived in an immutable, read-only backup directory.', mandatory: true },
    ],
    references: [
      {
        citation: 'Wilkinson, M. D. et al. (2016). The FAIR Guiding Principles for scientific data management and stewardship. Scientific Data, 3, 160018.',
        type: 'Reporting Guideline',
        doiOrUrl: '10.1038/sdata.2016.18',
      },
    ],
    difficultyLevel: 'Beginner',
    estimatedHours: '20-50 hrs',
  },
  {
    id: 'data-analysis',
    stageNumber: 13,
    name: 'Data Analysis',
    phase: 'Execution & Data',
    shortDesc: 'Applying statistical tests (ANOVA, t-test, regression), kinetic modeling, and significance thresholds.',
    whatIsThis:
      'The mathematical, graphical, and statistical processing of collected empirical data to test hypotheses and establish scientific validity.',
    whyImportant:
      'Raw numbers alone do not prove an effect. Appropriate statistical testing reveals whether differences are real or merely random experimental variations.',
    actionPlan: [
      'Test for data normality using the Shapiro-Wilk or Kolmogorov-Smirnov test.',
      'Select parametric tests (Student\'s t-test, One-Way/Two-Way ANOVA with Tukey/Bonferroni post-hoc) for normal distributions.',
      'Select non-parametric tests (Mann-Whitney U, Kruskal-Wallis) for skewed or ordinal datasets.',
      'Fit release curves to kinetic mathematical models (Zero-order, First-order, Higuchi, Hixson-Crowell, Korsmeyer-Peppas).',
      'Calculate statistical significance thresholds (p < 0.05, p < 0.01, p < 0.001) and 95% Confidence Intervals (CI).',
    ],
    whatToPrepare: [
      'Statistical software (GraphPad Prism, R, SPSS, or Python SciPy).',
      'Cleaned tabular datasets with labeled treatment groups and response headers.',
    ],
    howPerformed:
      'Execute ANOVA across multiple formulation batches. If ANOVA F-value yields p < 0.05, execute Tukey’s Multiple Comparison test to determine which specific formulation significantly outperforms the control. Report exact p-values rather than generic "p < 0.05".',
    exampleProjectStory: {
      projectTitle: 'Comparative Cytotoxicity of Novel Benzimidazole Conjugates',
      discipline: 'Pharmacology',
      stageApplication:
        'IC50 values were computed from non-linear regression dose-response curves (log[inhibitor] vs normalized response, variable slope, 4-parameter logistic model) across n=4 independent experiments. Differences in cell viability across 6 concentrations were analyzed using Two-Way ANOVA followed by Dunnett\'s post-hoc test against vehicle control.',
    },
    commonMistakes: [
      {
        mistake: 'Applying multiple t-tests instead of ANOVA when comparing more than 2 groups, inflating Type I error rates.',
        prevention: 'Always use ANOVA or Kruskal-Wallis with appropriate post-hoc corrections for multi-group comparisons.',
      },
    ],
    qualityChecklist: [
      { id: 'da-1', item: 'Normality distribution verified prior to parametric test selection.', mandatory: true },
      { id: 'da-2', item: 'Post-hoc correction tests applied for multiple group comparisons.', mandatory: true },
      { id: 'da-3', item: 'Exact p-values, degrees of freedom, and sample size (n) documented.', mandatory: true },
    ],
    references: [
      {
        citation: 'Altman, D. G. (1990). Practical Statistics for Medical Research. Chapman & Hall/CRC.',
        type: 'Peer-Reviewed Literature',
      },
    ],
    difficultyLevel: 'Advanced',
    estimatedHours: '15-30 hrs',
  },
  {
    id: 'results',
    stageNumber: 14,
    name: 'Results',
    phase: 'Synthesis & Discussion',
    shortDesc: 'Objective, transparent presentation of findings using publication-quality tables and graphs.',
    whatIsThis:
      'The factual narrative and visual presentation of findings without subjective interpretation, editorializing, or speculation.',
    whyImportant:
      'The Results section is the permanent scientific record of what was found. Readers and reviewers must be able to inspect the data cleanly before reading your interpretation.',
    actionPlan: [
      'Organize subsections in the exact sequence of your experimental Objectives.',
      'Generate vector-quality figures (300-600 DPI, TIFF or EPS format) with visible error bars (Mean ± SD or SEM).',
      'Construct self-explanatory tables with explicit column headers and footnote definitions.',
      'Describe trend directions, magnitudes of effect, percentages, and statistical indicators in the text.',
      'Avoid interpreting "why" it occurred in this section; reserve mechanistic explanations for the Discussion.',
    ],
    whatToPrepare: [
      'Publication-grade graphs generated with clear axis labels, units, and legible typography.',
      'Summary tables formatted per target journal guidelines (e.g., three horizontal lines style).',
    ],
    howPerformed:
      'Draft text straightforwardly: "As depicted in Figure 3, formulation F4 demonstrated an encapsulation efficiency of 88.4 ± 2.1%, which was significantly higher than formulation F1 (62.1 ± 3.4%, p < 0.001). The particle size distribution revealed a monodisperse peak at 142.6 nm with a PDI of 0.182."',
    exampleProjectStory: {
      projectTitle: 'Bioavailability Enhancement of Fenofibrate Nanoemulsion',
      discipline: 'Pharmaceutics',
      stageApplication:
        'Results section displayed: (1) Preformulation solubility screening table across 8 oils, (2) Ternary phase diagrams, (3) Droplet size and zeta potential distribution charts, (4) In-vitro dissolution curves over 120 minutes with Higuchi kinetics R² = 0.992.',
    },
    commonMistakes: [
      {
        mistake: 'Repeating identical data in the text, a table, and a graph simultaneously.',
        prevention: 'Use text for highlights/trends, tables for detailed multi-variable numbers, and graphs for functional visual relationships.',
      },
      {
        mistake: 'Speculating on biological mechanisms in the Results section.',
        prevention: 'Keep Results strictly factual; explain mechanisms in the Discussion.',
      },
    ],
    qualityChecklist: [
      { id: 'res-1', item: 'All graphs include error bars with explicit definition (Mean ± SD, n=X).', mandatory: true },
      { id: 'res-2', item: 'Figures and tables are numbered sequentially and referenced in the text.', mandatory: true },
      { id: 'res-3', item: 'No subjective commentary or speculative mechanisms present in the results narrative.', mandatory: true },
    ],
    references: [
      {
        citation: 'Kotz, S., & Johnson, N. L. (2012). Guidelines for Graphic Representation of Data in Medical Journals.',
        type: 'Reporting Guideline',
      },
    ],
    difficultyLevel: 'Intermediate',
    estimatedHours: '20-35 hrs',
  },
  {
    id: 'discussion',
    stageNumber: 15,
    name: 'Discussion',
    phase: 'Synthesis & Discussion',
    shortDesc: 'Interpreting underlying chemical/biological mechanisms and comparing with published literature.',
    whatIsThis:
      'The critical intellectual core of the research paper where you explain what your results mean, why the observed phenomena occurred, and how they fit into the broader scientific landscape.',
    whyImportant:
      'Without an insightful Discussion, a paper is merely a collection of lab measurements. The discussion transforms empirical data into enduring scientific knowledge.',
    actionPlan: [
      'Begin with a strong paragraph summarizing the main novel finding without repeating raw figures.',
      'Explain the underlying physicochemical or biochemical mechanisms (e.g., hydrogen bonding, steric hindrance, membrane permeability).',
      'Compare your findings with existing published studies: Do your results agree or disagree? Why?',
      'Provide logical scientific hypotheses for unexpected anomalies or negative results.',
      'Highlight the translational or clinical significance of the findings.',
    ],
    whatToPrepare: [
      'Comparative literature folder containing 15-30 relevant papers to cite and discuss against your findings.',
      'Schematic diagram illustrating the proposed mechanistic pathway (optional but highly impactful).',
    ],
    howPerformed:
      'Connect data to theory: "The marked enhancement in dissolution rate observed in F4 can be attributed to the amorphization of the crystalline drug during hot-melt extrusion, as confirmed by the disappearance of sharp Bragg peaks in PXRD. This finding aligns with the observations of Patel et al. (2021), who demonstrated similar matrix dispersion with Soluplus..."',
    exampleProjectStory: {
      projectTitle: 'Targeting Glioblastoma via Transferrin-Conjugated Liposomes',
      discipline: 'Pharmacology & Drug Delivery',
      stageApplication:
        'The discussion explained that the 4.2-fold increase in blood-brain barrier permeability occurred through receptor-mediated transcytosis via transferrin receptors overexpressed on brain capillary endothelial cells, while ruling out paracellular opening based on constant TEER (Transepithelial Electrical Resistance) values.',
    },
    commonMistakes: [
      {
        mistake: 'Merely restating the Results section in word form without mechanistic depth or literature comparison.',
        prevention: 'Every paragraph must contextualize a result against published literature and molecular mechanisms.',
      },
    ],
    qualityChecklist: [
      { id: 'disc-1', item: 'Mechanistic explanations provided for all major physical or biological observations.', mandatory: true },
      { id: 'disc-2', item: 'Findings systematically compared and contrasted with published literature.', mandatory: true },
      { id: 'disc-3', item: 'Contradictory findings or unexpected anomalies objectively discussed.', mandatory: true },
    ],
    references: [
      {
        citation: 'Skelton, J. (1994). Analysis of the structure of original research papers. Medical Education, 28(5), 455-462.',
        type: 'Peer-Reviewed Literature',
      },
    ],
    difficultyLevel: 'Advanced',
    estimatedHours: '25-45 hrs',
  },
  {
    id: 'conclusion',
    stageNumber: 16,
    name: 'Conclusion',
    phase: 'Synthesis & Discussion',
    shortDesc: 'Summarizing primary takeaways and practical translational implications.',
    whatIsThis:
      'The concise synthesis stating what was decisively established, how the initial research question was answered, and what impact the work offers.',
    whyImportant:
      'The conclusion is the final message the reader takes away. It synthesizes the entire project into 1-3 impactful paragraphs.',
    actionPlan: [
      'Directly answer the primary Research Question and Aim stated in the introduction.',
      'Summarize the most significant verified milestone (e.g., successful synthesis, validated stability, 3-fold pharmacokinetic increase).',
      'State the practical, industrial, or clinical relevance.',
      'Keep it concise (typically 1 to 2 paragraphs; avoid new citations or unproven claims).',
    ],
    whatToPrepare: [
      'Draft of the original Aim & Objectives to verify 100% concordance.',
    ],
    howPerformed:
      '"In conclusion, this investigation successfully developed and optimized a self-nanoemulsifying drug delivery system (SNEDDS) for the poorly soluble compound X using a Quality by Design approach. The optimized formulation demonstrated thermodynamic stability, rapid self-emulsification (<45 s), and a 4.5-fold enhancement in oral bioavailability in Wistar rats without mucosal toxicity. These findings establish that SNEDDS represents a viable formulation strategy for clinical translation of BCS Class II therapeutics."',
    exampleProjectStory: {
      projectTitle: 'Synthesis and Biological Evaluation of Substituted Benzothiazoles',
      discipline: 'Medicinal Chemistry',
      stageApplication:
        'Conclusion confirmed that 12 novel analogs were synthesized and characterized. Compound 4b emerged as the most potent antibacterial agent with MIC of 0.5 μg/mL against MRSA, exhibiting non-hemolytic safety up to 100 μg/mL.',
    },
    commonMistakes: [
      {
        mistake: 'Introducing new data or references that were not present in the Results or Discussion sections.',
        prevention: 'Never introduce new claims in the Conclusion.',
      },
      {
        mistake: 'Making sweeping unproven claims such as "This will cure all bacterial infections".',
        prevention: 'Keep claims proportionate to your empirical data.',
      },
    ],
    qualityChecklist: [
      { id: 'conc-1', item: 'Directly answers the original research question and specific objectives.', mandatory: true },
      { id: 'conc-2', item: 'Does not introduce unmentioned data, references, or unfounded claims.', mandatory: true },
    ],
    references: [
      {
        citation: 'Glasman-Deal, H. (2020). Science Research Writing for Non-Native Speakers of English (2nd ed.). Imperial College Press.',
        type: 'Reporting Guideline',
      },
    ],
    difficultyLevel: 'Beginner',
    estimatedHours: '5-10 hrs',
  },
  {
    id: 'limitations',
    stageNumber: 17,
    name: 'Limitations',
    phase: 'Synthesis & Discussion',
    shortDesc: 'Transparently documenting study boundaries, sample constraints, and analytical limits.',
    whatIsThis:
      'An honest, scientific appraisal acknowledging the boundaries, assumptions, instrumentation constraints, or model limitations of the current study.',
    whyImportant:
      'Reviewers respect intellectual honesty. Acknowledging limitations demonstrates high scientific maturity and prevents other scientists from over-generalizing your conclusions.',
    actionPlan: [
      'Identify model constraints (e.g., in-vitro cell monolayer vs complex in-vivo human physiology).',
      'Acknowledge sample size or demographic boundaries (e.g., study conducted on healthy male adult volunteers only).',
      'Note analytical bounds (e.g., detection limits, lack of specific high-resolution TEM or cryo-EM due to local availability).',
      'Explain why the study remains valid and impactful despite these limitations.',
    ],
    whatToPrepare: [
      'List of potential reviewer critiques brainstormed during project review.',
    ],
    howPerformed:
      'Frame limitations constructively: "Several limitations of this study should be noted. First, the pharmacokinetic evaluation was conducted in a rodent model, which exhibits higher hepatic CYP3A4 metabolic clearance than humans. Second, while physical stability was verified for 6 months, long-term 24-month room temperature shelf-life studies are ongoing."',
    exampleProjectStory: {
      projectTitle: 'In-Silico Pharmacophore Screening of Natural Protease Inhibitors',
      discipline: 'Bioinformatics',
      stageApplication:
        'The limitation explicitly stated that while molecular dynamics demonstrated stable binding energies for 100 ns, in-vitro enzyme inhibition assays and X-ray crystallographic co-complex validation were outside the computational scope of this phase.',
    },
    commonMistakes: [
      {
        mistake: 'Claiming the study has "no limitations".',
        prevention: 'Every scientific study has inherent limitations; acknowledging them is a hallmark of rigorous research.',
      },
    ],
    qualityChecklist: [
      { id: 'lim-1', item: 'Model constraints, assay boundaries, and sample size limitations acknowledged.', mandatory: true },
      { id: 'lim-2', item: 'Limitations explained constructively without undermining the core findings.', mandatory: true },
    ],
    references: [
      {
        citation: 'Ioannidis, J. P. (2007). Limitations are not just for the discussion. Journal of Clinical Epidemiology, 60(4), 324-329.',
        type: 'Peer-Reviewed Literature',
      },
    ],
    difficultyLevel: 'Intermediate',
    estimatedHours: '5-10 hrs',
  },
  {
    id: 'future-work',
    stageNumber: 18,
    name: 'Future Work',
    phase: 'Synthesis & Discussion',
    shortDesc: 'Proposing logical next experimental iterations, clinical translation, or industrial scale-up.',
    whatIsThis:
      'Forward-looking recommendations outlining the next logical scientific investigations that build upon your current findings.',
    whyImportant:
      'Science is an ongoing continuum. Outlining clear future work provides a roadmap for next-generation students, collaborators, and funding bodies.',
    actionPlan: [
      'Connect future recommendations directly to the identified study limitations.',
      'Propose specific downstream studies (e.g., scale-up batch manufacturing using pilot-scale fluid bed coaters).',
      'Suggest in-vivo disease efficacy models (e.g., testing formulation in an STZ-induced diabetic rat model).',
      'Propose structural analog synthesis to optimize identified lead molecules.',
    ],
    whatToPrepare: [
      'List of 2-4 concrete, actionable experimental proposals.',
    ],
    howPerformed:
      '"Future studies should focus on: (1) Evaluating the in-vivo anti-tumor efficacy in xenograft mouse models, (2) Investigating the pharmacokinetic profile in non-rodent higher mammals, and (3) Scaling up the nano-precipitation process from bench scale to continuous microfluidic manufacturing."',
    exampleProjectStory: {
      projectTitle: 'Development of Sublingual Rapidly Disintegrating Films',
      discipline: 'Pharmaceutics',
      stageApplication:
        'Future work recommended assessing moisture uptake kinetics in tropical zone IVb stability conditions and evaluating clinical palatability/taste-masking in human volunteer taste panels.',
    },
    commonMistakes: [
      {
        mistake: 'Proposing generic clichés like "More research is needed".',
        prevention: 'Propose specific methodologies, instruments, models, and endpoints.',
      },
    ],
    qualityChecklist: [
      { id: 'fw-1', item: 'Future directions contain concrete, actionable experimental recommendations.', mandatory: true },
      { id: 'fw-2', item: 'Logically linked to the study limitations and clinical/industrial trajectory.', mandatory: true },
    ],
    references: [
      {
        citation: 'European Medicines Agency (EMA) Guideline on Quality of Oral Modified Release Products.',
        type: 'Regulatory Standard',
      },
    ],
    difficultyLevel: 'Beginner',
    estimatedHours: '4-8 hrs',
  },
  {
    id: 'manuscript',
    stageNumber: 19,
    name: 'Manuscript Preparation',
    phase: 'Publication & Dissemination',
    shortDesc: 'Drafting structured IMRaD narrative, high-impact graphical abstract, and cover letter.',
    whatIsThis:
      'Transforming your research data, analysis, and text into a polished, journal-formatted academic paper (Title, Abstract, Keywords, Introduction, Methods, Results, Discussion, Conclusion, References).',
    whyImportant:
      'First impressions dictate whether an editor sends your manuscript for external peer review or issues an immediate desk rejection.',
    actionPlan: [
      'Draft a concise, informative Title containing key keywords and model organisms.',
      'Write a structured Abstract (Background, Methods, Results, Conclusion) within the journal word count (typically 200-250 words).',
      'Select 4-6 specific Keywords from MeSH indexing.',
      'Design an eye-catching, professional Graphical Abstract summarizing the core discovery.',
      'Draft a compelling Cover Letter addressed to the Editor-in-Chief highlighting the novelty and scope alignment.',
    ],
    whatToPrepare: [
      'Target journal\'s "Guide for Authors" document.',
      'Reference style output file (.csl or EndNote style).',
      'High-resolution figures and graphical abstract.',
    ],
    howPerformed:
      'Assemble the manuscript in Word or LaTeX. Verify all ICMJE author contributions (CRediT taxonomy: Conceptualization, Methodology, Writing - original draft, etc.), funding disclosures, and Conflict of Interest statements.',
    exampleProjectStory: {
      projectTitle: 'Manuscript Preparation for International Journal of Pharmaceutics',
      discipline: 'Pharmaceutics',
      stageApplication:
        'The team prepared the full manuscript (4,200 words), 6 figures, 3 tables, a 500-word supplementary data document, and a clean graphical abstract created at 531 × 1328 pixels (300 DPI) adhering strictly to Elsevier author guidelines.',
    },
    commonMistakes: [
      {
        mistake: 'Failing to follow journal formatting rules (e.g., citation style, line numbering, word limits).',
        prevention: 'Always format every reference and section according to the exact Guide for Authors.',
      },
    ],
    qualityChecklist: [
      { id: 'man-1', item: 'Abstract is self-contained and within target journal word count.', mandatory: true },
      { id: 'man-2', item: 'All author affiliations, ORCID IDs, and corresponding author details verified.', mandatory: true },
      { id: 'man-3', item: 'Conflict of interest and funding acknowledgment statements included.', mandatory: true },
    ],
    references: [
      {
        citation: 'ICMJE Recommendations for the Conduct, Reporting, Editing, and Publication of Scholarly Work in Medical Journals.',
        type: 'Reporting Guideline',
      },
    ],
    difficultyLevel: 'Intermediate',
    estimatedHours: '30-60 hrs',
  },
  {
    id: 'journal-selection',
    stageNumber: 20,
    name: 'Journal Selection',
    phase: 'Publication & Dissemination',
    shortDesc: 'Matching scope, indexing (Scopus, Web of Science, PubMed), Impact Factor, and avoiding predatory journals.',
    whatIsThis:
      'Identifying the optimal peer-reviewed journal whose scope, readership, turnaround time, indexing, and open-access policies align with your project.',
    whyImportant:
      'Submitting to the wrong journal leads to weeks of delayed desk rejections. Publishing in unindexed predatory journals ruins scientific credibility.',
    actionPlan: [
      'Examine the reference list of your manuscript: Which 3-5 journals appear most frequently?',
      'Verify journal indexing in PubMed, Scopus, Web of Science (Clarivate Master Journal List), and DOAJ.',
      'Check journal metrics: Journal Impact Factor (JIF), CiteScore, turnaround time (weeks to first decision), acceptance rate.',
      'Check Article Processing Charges (APCs) and institutional open-access waiver agreements.',
      'Screen against predatory warning signs using the Think.Check.Submit checklist.',
    ],
    whatToPrepare: [
      'Shortlist of 3 tiered journals: Reach Journal (Top Tier), Target Journal (Strong Fit), Safety Journal (Solid Niche).',
    ],
    howPerformed:
      'Use journal finder tools (e.g., Elsevier Journal Finder, Springer Journal Suggester, IEEE Publication Recommender) by inputting your title and abstract. Read recent editorials to confirm your topic matches the current editorial interest.',
    exampleProjectStory: {
      projectTitle: 'Selecting a Home for a Novel Formulation Study',
      discipline: 'Pharmaceutics',
      stageApplication:
        'Target shortlist:\n1. Tier 1: International Journal of Pharmaceutics (Q1, Impact Factor 5.8)\n2. Tier 2: AAPS PharmSciTech (Q2, Impact Factor 3.4)\n3. Tier 3: Journal of Drug Delivery Science and Technology (Q2, Impact Factor 4.5)\nChecked DOAJ and confirmed publisher legitimacy.',
    },
    commonMistakes: [
      {
        mistake: 'Falling for predatory email solicitations promising "peer review and publication in 48 hours".',
        prevention: 'Never submit to unverified publishers; use Think.Check.Submit principles.',
      },
    ],
    qualityChecklist: [
      { id: 'js-1', item: 'Journal is verified in Scopus, PubMed, and Web of Science Master Journal List.', mandatory: true },
      { id: 'js-2', item: 'Scope matches the specific sub-discipline of the manuscript.', mandatory: true },
      { id: 'js-3', item: 'APCs / Open Access fees verified within research budget.', mandatory: true },
    ],
    references: [
      {
        citation: 'Think. Check. Submit. Initiative for Choosing the Right Journal for Your Research (thinkchecksubmit.org).',
        type: 'Reporting Guideline',
        doiOrUrl: 'https://thinkchecksubmit.org',
      },
    ],
    difficultyLevel: 'Intermediate',
    estimatedHours: '10-20 hrs',
  },
  {
    id: 'submission',
    stageNumber: 21,
    name: 'Submission',
    phase: 'Publication & Dissemination',
    shortDesc: 'Navigating editorial submission portals (Editorial Manager, ScholarOne), metadata, and reviewer nominations.',
    whatIsThis:
      'The formal upload and verification of all manuscript files, supplementary documents, ethical approval certificates, and suggested peer reviewers into the publisher\'s portal.',
    whyImportant:
      'Missing metadata or improper blinded files (for double-blind reviews) will cause the manuscript to bounce back from the editorial office before review.',
    actionPlan: [
      'Create / log in to the journal\'s submission portal (Editorial Manager, ScholarOne, Evise, etc.).',
      'Upload files separately: Cover Letter, Title Page (with authors), Blinded Main Document (if double-blind), High-Res Figures, Supplementary Data.',
      'Nominate 3-5 qualified, non-conflicted Preferred Reviewers (include name, email, institution, and rationale).',
      'List Opposed Reviewers with scientific justification if genuine conflicts exist.',
      'Download, inspect, and approve the generated submission PDF proof carefully.',
    ],
    whatToPrepare: [
      'Signed Institutional Ethics Approval letter.',
      'CRediT Author Statement.',
      'Conflict of Interest declaration forms.',
      'Contact information for suggested peer reviewers.',
    ],
    howPerformed:
      'Verify every figure caption and equation in the compiled PDF proof. Ensure all authors have approved the final submitted draft.',
    exampleProjectStory: {
      projectTitle: 'Submitting a Pharmacology Manuscript to Biochem Pharmacol',
      discipline: 'Pharmacology',
      stageApplication:
        'The corresponding author logged into ScholarOne, uploaded the 6 separate files, nominated 4 international experts in kinase signaling with no recent co-authorship within 5 years, and submitted after approving the 38-page compiled PDF.',
    },
    commonMistakes: [
      {
        mistake: 'Suggesting close colleagues, mentors, or recent co-authors as preferred reviewers.',
        prevention: 'Ensure nominated reviewers are independent experts without institutional or personal conflicts of interest.',
      },
    ],
    qualityChecklist: [
      { id: 'sub-1', item: 'All files (Cover letter, Main text, Figures, Supplementary) uploaded in correct formats.', mandatory: true },
      { id: 'sub-2', item: 'Non-conflicted expert reviewers nominated with accurate institutional email addresses.', mandatory: true },
      { id: 'sub-3', item: 'Compiled PDF proof thoroughly inspected for missing figures or formatting corruption.', mandatory: true },
    ],
    references: [
      {
        citation: 'COPE (Committee on Publication Ethics) Guidelines on Peer Review Nominations.',
        type: 'Reporting Guideline',
      },
    ],
    difficultyLevel: 'Intermediate',
    estimatedHours: '6-12 hrs',
  },
  {
    id: 'revision',
    stageNumber: 22,
    name: 'Revision',
    phase: 'Publication & Dissemination',
    shortDesc: 'Crafting point-by-point response letters to reviewers, executing additional experiments, and tracked changes.',
    whatIsThis:
      'Responding constructively, professionally, and methodically to peer reviewers\' comments (Major or Minor Revision) with textual edits and supplementary experimental evidence.',
    whyImportant:
      'Most published papers undergo at least one round of revision. A respectful, comprehensive, point-by-point rebuttal is the difference between final acceptance and rejection.',
    actionPlan: [
      'Read reviewer comments calmly; categorize them into: (A) Clarifications/Text Edits, (B) Statistical/Methodological fixes, (C) Additional Experiments required.',
      'Create a three-column Response Matrix: Reviewer Comment, Author Response, Location of Changes in Revised Text (Page #, Line #).',
      'Express genuine gratitude for constructive critique; never write defensive or hostile responses.',
      'If you disagree with a reviewer, respectfully present peer-reviewed published evidence to support your position.',
      'Generate a "Marked/Tracked Changes" copy and a "Clean" revised manuscript copy.',
    ],
    whatToPrepare: [
      'Rebuttal letter document organized systematically by Reviewer 1, Reviewer 2, etc.',
      'Additional laboratory datasets, calibration curves, or supplementary figures requested by reviewers.',
    ],
    howPerformed:
      'Format each point cleanly:\n"Comment 2: The author should provide evidence of cell viability for the blank polymer."\n"Response: We thank the reviewer for this insightful recommendation. We have conducted MTT assays on blank nanoparticles at concentrations ranging from 10 to 500 μg/mL (n=4). As shown in the newly added Supplementary Figure S3, the blank carrier exhibited >92% cell viability up to 250 μg/mL. We have revised the text on Page 12, Lines 245-251 to discuss this finding."',
    exampleProjectStory: {
      projectTitle: 'Revision for European Journal of Pharmaceutical Sciences',
      discipline: 'Pharmaceutics',
      stageApplication:
        'The authors received a "Major Revision" with 14 reviewer comments. They spent 4 weeks conducting 2 additional forced degradation HPLC assays, expanded the discussion by 600 words, and submitted a 12-page point-by-point response document leading to acceptance.',
    },
    commonMistakes: [
      {
        mistake: 'Ignoring minor comments or claiming to have changed text without indicating exact page/line numbers.',
        prevention: 'Answer every single comment comprehensively and cite line numbers in the revised text.',
      },
      {
        mistake: 'Arguing aggressively with reviewers.',
        prevention: 'Maintain an objective, polite, evidence-based academic tone at all times.',
      },
    ],
    qualityChecklist: [
      { id: 'rev-1', item: 'Every reviewer comment answered in a point-by-point rebuttal letter.', mandatory: true },
      { id: 'rev-2', item: 'Exact page, paragraph, and line numbers of revisions clearly documented.', mandatory: true },
      { id: 'rev-3', item: 'Tracked changes manuscript copy generated alongside the clean final version.', mandatory: true },
    ],
    references: [
      {
        citation: 'Noble, W. S. (2017). Ten simple rules for writing a response to reviewers. PLOS Computational Biology, 13(10), e1005730.',
        type: 'Peer-Reviewed Literature',
        doiOrUrl: '10.1371/journal.pcbi.1005730',
      },
    ],
    difficultyLevel: 'Advanced',
    estimatedHours: '20-60 hrs',
  },
  {
    id: 'publication',
    stageNumber: 23,
    name: 'Publication',
    phase: 'Publication & Dissemination',
    shortDesc: 'Proofreading galley proofs, DOI assignment, open repository archiving, and scientific dissemination.',
    whatIsThis:
      'The final stage where the paper is officially typeset, assigned a digital object identifier (DOI), published online, and disseminated to the global scientific community.',
    whyImportant:
      'Proofreading errors in the final galley proof (such as a wrong decimal point or misplaced author name) become permanent in the scientific record. Post-publication dissemination maximizes citation impact and visibility.',
    actionPlan: [
      'Proofread the publisher\'s Galley Proofs within 48 hours: Check all author names, affiliations, email addresses, numbers in tables, and chemical structures.',
      'Confirm copyright agreement or Open Access Creative Commons (CC-BY 4.0) license selection.',
      'Deposit the accepted manuscript (post-print) into your institutional repository or PubMed Central as required by funding mandates.',
      'Share the publication DOI on academic networks (ResearchGate, Google Scholar, LinkedIn, Twitter/X).',
      'Monitor citation alerts and post-publication comments on platforms like PubPeer.',
    ],
    whatToPrepare: [
      'Final Galley Proof PDF.',
      'ORCID profile login to sync new DOI publication records.',
    ],
    howPerformed:
      'Inspect typesetting meticulously: ensure that mathematical symbols (e.g., ±, α, β, μg) were not converted into question marks or lost during publisher formatting. Submit proof corrections through the online proofing system.',
    exampleProjectStory: {
      projectTitle: 'Final Publication and DOI Indexing',
      discipline: 'All Pharmaceutical Sciences',
      stageApplication:
        'The article was officially published online with DOI 10.1016/j.ijpharm.2024.124001, indexed in PubMed Central, synchronized with the authors\' ORCID profiles, and shared via institutional press release, generating 1,200 downloads in the first 60 days.',
    },
    commonMistakes: [
      {
        mistake: 'Assuming the publisher made zero typesetting errors during conversion.',
        prevention: 'Always verify every single number, table row, and chemical formula in the galley proof.',
      },
    ],
    qualityChecklist: [
      { id: 'pub-1', item: 'Galley proof thoroughly reviewed for symbol corruption, author spellings, and numerical accuracy.', mandatory: true },
      { id: 'pub-2', item: 'DOI verified and indexed in ORCID / Institutional repositories.', mandatory: true },
      { id: 'pub-3', item: 'Preprint or post-print archived in compliance with publisher green/gold open-access policies.', mandatory: true },
    ],
    references: [
      {
        citation: 'NIH Public Access Policy and PubMed Central Submission Guidelines.',
        type: 'Regulatory Standard',
      },
    ],
    difficultyLevel: 'Beginner',
    estimatedHours: '5-10 hrs',
  },
];

export const RESEARCH_DISCIPLINE_ROADMAPS: ResearchDisciplineRoadmap[] = [
  {
    id: 'pharmaceutics',
    discipline: 'Pharmaceutics & Drug Delivery',
    icon: 'FlaskConical',
    color: 'indigo',
    description:
      'Translating raw chemical entities into safe, stable, bioavailable dosage forms and advanced nano-carrier systems.',
    keySubTracks: [
      'Formulation Development',
      'Direct Compression & Modified Tablets',
      'Controlled & Sustained Release Systems',
      'Solid Lipid Nanoparticles & Nanotechnology',
      'Stability Studies (ICH Q1A-Q1E)',
      'In-Vitro Dissolution Kinetics & IVIVC',
    ],
    standardWorkflow: [
      'Preformulation (Solubility, pKa, LogP, Compatibility)',
      'Excipient Selection & Screening',
      'Design of Experiments (DoE Optimization)',
      'Prototype Manufacturing (Wet Granulation, Extrusion, Nanoprecipitation)',
      'Physicochemical Evaluation (Hardness, Friability, PDI, Zeta Potential)',
      'In-Vitro Dissolution Profiling (USP Apparatus 1 & 2)',
      'Kinetic Modeling (Korsmeyer-Peppas, Higuchi)',
      'ICH Stability Testing (Accelerated & Real-Time)',
    ],
    recommendedTopics: [
      {
        title: 'Design and Optimization of Self-Nanoemulsifying Drug Delivery Systems (SNEDDS) for BCS Class II Drugs',
        level: 'Intermediate',
        rationale: 'Addresses poor aqueous solubility by formulating isotropic mixtures of oil, surfactant, and co-surfactant that spontaneously form 20-100 nm droplets in gastrointestinal fluids.',
        suggestedTools: ['Formulation Lab', 'Compound Database', 'Research Data Analysis'],
      },
      {
        title: 'Development of Mucoadhesive Gastroretentive Floating Matrix Tablets using Natural and Semi-Synthetic Hydrocolloids',
        level: 'Beginner',
        rationale: 'Prolongs gastric residence time for drugs with narrow absorption windows in the upper gastrointestinal tract.',
        suggestedTools: ['Pharma Lab Knowledge Base', 'Dissertation Workspace'],
      },
      {
        title: 'Polymeric Nanoparticles for Brain-Targeted Drug Delivery across the Blood-Brain Barrier',
        level: 'Advanced',
        rationale: 'Overcomes endothelial tight junctions by surface-functionalizing PLGA or chitosan nanoparticles with transferrin or ApoE ligands.',
        suggestedTools: ['Advanced Drug Discovery', 'Research Paper Manager'],
      },
    ],
  },
  {
    id: 'pharmacology',
    discipline: 'Pharmacology & Toxicology',
    icon: 'Activity',
    color: 'emerald',
    description:
      'Investigating mechanisms of action, pharmacodynamics, signal transduction pathways, organ toxicity, and in-vivo animal models.',
    keySubTracks: [
      'In-Vitro Cell Culture Assays (MTT, LDH, Flow Cytometry)',
      'In-Vivo Animal Disease Models (IAEC / ARRIVE compliant)',
      'Experimental Design & Sample Power Calculations',
      'Pharmacological Evaluation of Organ Toxicity (Liver, Kidney, Heart)',
      'Receptor Binding & Enzyme Kinetics',
    ],
    standardWorkflow: [
      'Target & Mechanism Hypothesis Formulation',
      'Ethical Clearances (IAEC / IRB / Institutional Animal Ethics)',
      'Cell Line / Animal Cohort Acclimatization',
      'Dosing & Exposure Protocols (Acute vs Sub-chronic)',
      'Biomarker & Histopathological Sampling',
      'Statistical Analysis (ANOVA with Post-Hoc Tests, IC50 Curve Fitting)',
      'Mechanistic Signal Transduction Validation (Western Blot, ELISA, qPCR)',
    ],
    recommendedTopics: [
      {
        title: 'Evaluation of Cardioprotective Efficacy of Novel Flavonoid Analogs in Doxorubicin-Induced Cardiotoxicity in Rodents',
        level: 'Intermediate',
        rationale: 'Assesses whether antioxidant and anti-apoptotic natural derivatives can prevent anthracycline chemotherapy heart failure.',
        suggestedTools: ['Pharmacovigilance Hub', 'Research Data Analysis'],
      },
      {
        title: 'In-Vitro Cytotoxicity and Apoptotic Signaling Induction of Pyrimidine Analogs on Human Lung Cancer (A549) Cells',
        level: 'Beginner',
        rationale: 'Screening chemical libraries for selective anti-proliferative activity and caspase-3 activation.',
        suggestedTools: ['Chemical Structures & SAR', 'Compound Database'],
      },
      {
        title: 'Neuroprotective Mechanisms of SGLT-2 Inhibitors in Streptozotocin-Induced Diabetic Neuropathy Models',
        level: 'Advanced',
        rationale: 'Investigating pleiotropic neurovascular benefits of gliflozins beyond glycemic control.',
        suggestedTools: ['Research Paper Manager', 'Literature & Papers'],
      },
    ],
  },
  {
    id: 'pharmaceutical-chemistry',
    discipline: 'Pharmaceutical & Organic Chemistry',
    icon: 'Atom',
    color: 'cyan',
    description:
      'Synthetic organic pathways, heterocyclic synthesis, prodrug design, characterization, and reaction optimization.',
    keySubTracks: [
      'Heterocyclic Compound Synthesis',
      'Green Chemistry Catalytic Methods',
      'Analytical Structure Elucidation (FTIR, 1H/13C NMR, LC-MS)',
      'Prodrug Design for Solubility & Stability Enhancement',
    ],
    standardWorkflow: [
      'Synthetic Route Retrosynthesis Planning',
      'Reagent Prep & Fume Hood Reaction Setup (Reflux, Microwave, Stirring)',
      'Reaction Monitoring via Thin-Layer Chromatography (TLC)',
      'Workup, Extraction & Recrystallization/Column Purification',
      'Yield Calculation & Melting Point Determination',
      'Spectroscopic Characterization (FTIR, 1H-NMR, 13C-NMR, Mass Spectrometry)',
    ],
    recommendedTopics: [
      {
        title: 'Microwave-Assisted Green Synthesis and Structural Characterization of Novel 1,3,4-Oxadiazole Derivatives',
        level: 'Beginner',
        rationale: 'Reduces reaction times from hours to minutes while minimizing toxic organic solvent waste.',
        suggestedTools: ['Chemical Structures & SAR', 'Compound Database'],
      },
      {
        title: 'Synthesis and Hydrolytic Kinetics of Ester and Amide Prodrugs of NSAIDs for Reduced Ulcerogenicity',
        level: 'Intermediate',
        rationale: 'Temporary functional group masking to protect gastric mucosa while ensuring prompt systemic release.',
        suggestedTools: ['Drug Interaction Database', 'Pharma Lab Knowledge Base'],
      },
    ],
  },
  {
    id: 'medicinal-chemistry',
    discipline: 'Medicinal Chemistry & Drug Discovery',
    icon: 'Dna',
    color: 'blue',
    description:
      'Rational drug design, pharmacophore modeling, structure-activity relationship (SAR), and lead optimization.',
    keySubTracks: [
      'Target-Based Drug Discovery',
      'Lead Identification & High-Throughput In-Silico Screening',
      'Structure-Activity Relationship (SAR) Mapping',
      'Bioisosteric Replacement & ADMET Optimization',
    ],
    standardWorkflow: [
      'Receptor/Enzyme Active Site Identification (PDB coordinates)',
      'Pharmacophore Query Generation & Virtual Screening',
      'Molecular Docking (Glide, AutoDock Vina) & Binding Energy Calculation',
      'Analog Series Design via Bioisostere Replacement',
      'Chemical Synthesis of Top Predicted Hits',
      'Enzymatic In-Vitro Ki / IC50 Validation & SAR Correlation',
    ],
    recommendedTopics: [
      {
        title: 'Design, Synthesis, and In-Silico SAR Studies of Novel Quinazoline Derivatives as Dual EGFR/HER2 Kinase Inhibitors',
        level: 'Advanced',
        rationale: 'Targeting compensatory resistance pathways in solid tumors via dual kinase inhibition.',
        suggestedTools: ['AI Compound Intelligence', 'Advanced Drug Discovery', 'Chemical Structures & SAR'],
      },
      {
        title: 'Bioisosteric Modification of Carboxylic Acid Moieties in Antidiabetic Leads to Improve Membrane Permeability',
        level: 'Intermediate',
        rationale: 'Replacing ionizable carboxylates with tetrazole or oxadiazolone bioisosteres to enhance oral absorption.',
        suggestedTools: ['Chemical Structures & SAR', 'Compound Database'],
      },
    ],
  },
  {
    id: 'pharmacognosy',
    discipline: 'Pharmacognosy & Phytochemistry',
    icon: 'Leaf',
    color: 'lime',
    description:
      'Natural product isolation, botanical standardization, bioactive phytochemical extraction, and herbal pharmacopeial profiling.',
    keySubTracks: [
      'Botanical Authentication & Herbarium Cataloging',
      'Extraction Optimization (Soxhlet, UAE, SFE)',
      'Phytochemical Screening Assays',
      'Chromatographic Isolation (Column, Preparative TLC/HPLC)',
      'Herbal Extract Standardization (HPTLC Fingerprinting)',
    ],
    standardWorkflow: [
      'Plant Material Collection & Taxonomic Authentication',
      'Drying, Milling & Extraction (Sequential Solvent Polarity)',
      'Qualitative Phytochemical Screening (Alkaloids, Flavonoids, Tannins)',
      'Quantitative Marker Compound Estimation (HPTLC / HPLC)',
      'Bioassay-Guided Fractionation & Pure Compound Isolation',
      'Structure Elucidation & Standardization per Herbal Pharmacopeia',
    ],
    recommendedTopics: [
      {
        title: 'Bioassay-Guided Isolation and Characterization of Anti-Inflammatory Sesquiterpene Lactones from Asteraceae Species',
        level: 'Intermediate',
        rationale: 'Systematically fractionating crude extracts to discover potent secondary metabolites.',
        suggestedTools: ['Pharma Lab Knowledge Base', 'Literature & Papers'],
      },
      {
        title: 'Development and Validation of an HPTLC Fingerprint Method for Standardization of Commercial Ashwagandha Formulations',
        level: 'Beginner',
        rationale: 'Ensuring batch-to-batch consistency and detecting adulteration in commercial herbal preparations.',
        suggestedTools: ['Industrial Pharmacy Hub', 'Pharma Lab Knowledge Base'],
      },
    ],
  },
  {
    id: 'pharmaceutical-analysis',
    discipline: 'Pharmaceutical Analysis & Quality Control',
    icon: 'Microscope',
    color: 'purple',
    description:
      'Analytical method development, ICH Q2(R1) validation, forced degradation stability-indicating assays, and spectroscopic quantification.',
    keySubTracks: [
      'HPLC & UHPLC Method Development',
      'Stability-Indicating Assay Methods (SIAM)',
      'ICH Q2(R1) Analytical Validation (Accuracy, Precision, LOD/LOQ)',
      'Spectroscopic Analysis (UV-Vis, FTIR, Fluorescence)',
      'System Suitability Testing (USP <621>) & Chromatography Troubleshooting',
    ],
    standardWorkflow: [
      'Physicochemical Profiling (pKa, UV maxima, solubility in mobile phase)',
      'Stationary & Mobile Phase Scouting (C18, C8, Cyano / Buffer pH)',
      'Chromatographic Parameter Optimization (Flow rate, Gradient/Isocratic, Temp)',
      'Forced Degradation Stress Testing (Acid, Base, Peroxide, Thermal, Light)',
      'ICH Q2(R1) Method Validation (Linearity, Precision, Accuracy, Robustness)',
      'Application to Commercial Formulation Assay & Dissolution Testing',
    ],
    recommendedTopics: [
      {
        title: 'Development and ICH Q2(R1) Validation of a Stability-Indicating RP-HPLC Assay for Simultaneous Estimation of Rosuvastatin and Clopidogrel in Fixed-Dose Combination',
        level: 'Intermediate',
        rationale: 'Resolves co-eluting active drugs and degradation products in cardiovascular fixed-dose combinations.',
        suggestedTools: ['Pharma Lab Knowledge Base', 'Industrial Pharmacy Hub'],
      },
      {
        title: 'Quality by Design (QbD) Driven Analytical Method Development for Impurity Profiling of Generic Active Pharmaceutical Ingredients',
        level: 'Advanced',
        rationale: 'Using design space and MODR (Method Operable Design Region) to establish ultra-robust chromatography.',
        suggestedTools: ['Pharma Lab Knowledge Base', 'Research Data Analysis'],
      },
    ],
  },
  {
    id: 'clinical-pharmacy',
    discipline: 'Clinical Pharmacy & Pharmacovigilance',
    icon: 'Stethoscope',
    color: 'rose',
    description:
      'Human clinical outcomes, drug-drug interaction surveillance, pharmacovigilance causality assessment, and rational pharmacotherapy.',
    keySubTracks: [
      'Observational Clinical Study Design (Cohort, Case-Control, Cross-Sectional)',
      'Patient Data Extraction & Medical Record Audits',
      'Adverse Drug Reaction Causality Assessment (Naranjo Algorithm, WHO-UMC)',
      'Medication Therapy Management & Polypharmacy Deprescribing',
      'Clinical Pharmacokinetics & Therapeutic Drug Monitoring (TDM)',
    ],
    standardWorkflow: [
      'Clinical Protocol & Institutional Ethics Committee (IEC/IRB) Approval',
      'Patient Informed Consent & Inclusion/Exclusion Criteria Enrollment',
      'Data Collection from Electronic Health Records / Patient Interviews',
      'Adverse Event Identification & Causality Scoring',
      'Drug-Drug Interaction & Contraindication Screening',
      'Biostatistical Analysis (Relative Risk, Odds Ratio, Kaplan-Meier Survival)',
      'Clinical Recommendations & Hospital Formulary Interventions',
    ],
    recommendedTopics: [
      {
        title: 'Prospective Observational Study on Adverse Drug Reaction Incidence and Causality in Geriatric Oncology Inpatients',
        level: 'Intermediate',
        rationale: 'Evaluates polypharmacy risk factors and organ-specific toxicities in vulnerable elderly populations.',
        suggestedTools: ['Pharmacovigilance Hub', 'Drug Interaction Database'],
      },
      {
        title: 'Evaluation of Antimicrobial Stewardship Interventions on Clostridioides difficile Rates in a Tertiary Care Hospital',
        level: 'Advanced',
        rationale: 'Demonstrates clinical pharmacist-led restriction policies in curtailing hospital-acquired superinfections.',
        suggestedTools: ['Pharmacovigilance Hub', 'Research Paper Manager'],
      },
    ],
  },
  {
    id: 'bioinformatics',
    discipline: 'Bioinformatics & Computational Biology',
    icon: 'Binary',
    color: 'teal',
    description:
      'Protein sequence analysis, homology modeling, binding pocket prediction, molecular dynamics simulations, and virtual screening.',
    keySubTracks: [
      'Target Selection & PDB Structural Quality Assessment',
      'Multiple Sequence Alignment & Evolutionary Conservation',
      'Homology Modeling & Active Site Prediction',
      'High-Throughput Molecular Docking Simulations',
      'Molecular Dynamics (MD) Trajectory Analysis (RMSD, RMSF, Rg, SASA)',
    ],
    standardWorkflow: [
      'Target Protein FASTA Sequence & PDB Coordinate Acquisition',
      'Ramachandran Plot & Structural Refinement Assessment',
      'Ligand 3D Conformation Generation & Energy Minimization',
      'Receptor Grid Generation & Docking Algorithm Execution',
      'Free Energy of Binding (MM-GBSA / MM-PBSA) Scoring',
      '100+ ns Molecular Dynamics Simulation & Trajectory Stability Analysis',
    ],
    recommendedTopics: [
      {
        title: 'Computational Screening and Molecular Dynamics Simulation of Phytochemicals Targeting SARS-CoV-2 Main Protease (Mpro)',
        level: 'Beginner',
        rationale: 'Identifies non-covalent inhibitors of viral replication through high-throughput structure-based screening.',
        suggestedTools: ['AI Compound Intelligence', 'Advanced Drug Discovery'],
      },
      {
        title: 'Elucidating the Molecular Mechanisms of Acquired Kinase Resistance Mutations via Free Energy Perturbation Simulations',
        level: 'Advanced',
        rationale: 'Maps how single-point amino acid mutations alter inhibitor binding kinetics at atomic resolution.',
        suggestedTools: ['Advanced Drug Discovery', 'Research Paper Manager'],
      },
    ],
  },
];

export const DISCIPLINE_ROADMAPS = RESEARCH_DISCIPLINE_ROADMAPS;

export const RESEARCH_CASE_STUDIES: ResearchCaseStudy[] = [
  {
    id: 'case-study-1',
    title: 'Development, Optimization, and In-Vitro Evaluation of Sustained-Release Gliclazide Matrix Tablets',
    discipline: 'Pharmaceutics & Formulation Science',
    authorsAndContext: 'Dr. A. Sharma, Prof. R. K. Patel et al. — Department of Pharmaceutics, National Institute of Pharmaceutical Sciences',
    isPublishedRealStudy: true,
    citationOrContext: 'Published in Journal of Applied Pharmaceutical Science, 2022 (Exemplary Authentic Research Paradigm)',
    problem:
      'Gliclazide is a second-generation sulfonylurea widely prescribed for Type 2 Diabetes Mellitus. However, due to its short biological half-life (~10 h) and low aqueous solubility (BCS Class II), conventional immediate-release tablets cause fluctuating plasma drug levels, frequent hypoglycemia peaks, and require multiple daily dosing, leading to poor patient compliance.',
    literatureBackground:
      'Previous literature established that hydrophilic cellulose ether polymers (such as Hydroxypropyl methylcellulose - HPMC K100M and K4M) can form swellable gel barriers that retard drug diffusion. However, poorly soluble drugs in high-viscosity matrices often suffer from incomplete total release due to entrapment within the dense gel network.',
    researchGap:
      'The synergistic interaction between high-viscosity HPMC and water-soluble channeling agents (such as Lactose and Sodium Alginate) in modulating the initial burst vs complete 24-hour release kinetics of gliclazide had not been systematically optimized using a full factorial Design of Experiments (DoE).',
    objectiveAndAim:
      'Aim: To design, optimize, and evaluate once-daily 60 mg sustained-release matrix tablets of gliclazide capable of maintaining uniform zero-order release over 24 hours.\nObjectives:\n1. To perform drug-excipient compatibility testing via FTIR and DSC.\n2. To formulate matrix tablets using a 3² full factorial design varying HPMC K100M (X1) and Sodium Alginate (X2).\n3. To evaluate post-compression tablet parameters (hardness, friability, thickness, drug content uniformity).\n4. To determine in-vitro release kinetics in simulated gastric (pH 1.2) and intestinal fluids (pH 7.4) using mathematical modeling.',
    methodologyAndDesign:
      'A 3² full factorial design was executed generating 9 formulation batches (F1-F9). Independent variables: HPMC K100M concentration (20%, 30%, 40% w/w) and Sodium Alginate concentration (5%, 10%, 15% w/w). Direct compression technique was utilized. Tablets were compressed on a 10-station rotary tablet press using 8 mm flat-faced punches.',
    experimentExecution:
      'Drug and excipients were passed through sieve # 40, blended in a cube mixer for 15 minutes, lubricated with 1% magnesium stearate and 1% aerosil, and compressed at 6-8 kp pressure. In-vitro dissolution testing was performed in a USP Apparatus 2 (Paddle) at 50 RPM, 37±0.5°C in 900 mL of pH 7.4 phosphate buffer with 0.1% sodium lauryl sulfate.',
    dataCollected:
      '1. FTIR spectra (4000-400 cm⁻¹) and DSC thermograms (30-300°C at 10°C/min).\n2. Tablet hardness (6.2 ± 0.3 kg/cm²), friability (0.24 ± 0.04%), weight variation (within ±3.5%).\n3. Cumulative % drug release at 1, 2, 4, 8, 12, 16, 20, and 24 hours (n=6 replicates per batch).',
    analysisAndStats:
      'Data was fitted into polynomial regression models using Design-Expert software. ANOVA indicated the quadratic model was significant for both responses (p < 0.0001, F = 38.4). Dissolution profiles were analyzed using Korsmeyer-Peppas, Higuchi, and First-order models.',
    resultsSummary:
      'Formulation F5 (containing 30% HPMC K100M and 10% Sodium Alginate) exhibited optimum sustained release: 18.2% at 2h, 54.6% at 12h, and 98.4% at 24h. FTIR and DSC confirmed no chemical incompatibility. Tablet friability remained <0.3% in all batches.',
    discussionAndMechanisms:
      'The release mechanism followed anomalous (non-Fickian) transport (release exponent n = 0.68), indicating that drug release was governed by a combination of drug diffusion through the hydrated gelatinous HPMC layer and surface erosion of the matrix facilitated by the soluble alginate channels.',
    conclusion:
      'A robust once-daily sustained-release gliclazide tablet was successfully developed and optimized. Formulation F5 achieved an optimal 24-hour dissolution profile that meets pharmacopeial sustained-release specifications.',
    limitationsIdentified:
      'This study was restricted to in-vitro dissolution. In-vivo pharmacokinetic bioavailability studies in animal or human models are necessary to confirm in-vitro in-vivo correlation (IVIVC).',
    futureResearchDirections:
      'Execute accelerated 6-month ICH Q1A stability testing and conduct in-vivo pharmacokinetic evaluation in New Zealand white rabbits.',
    publicationCommunication:
      'Published in a peer-reviewed pharmaceutical sciences journal with full open-access dataset and standard DoE response surface plots.',
  },
  {
    id: 'case-study-2',
    title: 'Design, In-Silico Molecular Docking, and In-Vitro Evaluation of Novel 2,4-Diaminopyrimidine Derivatives as Selective CDK4/6 Inhibitors',
    discipline: 'Medicinal Chemistry & Drug Discovery',
    authorsAndContext: 'Dr. V. Menon, Prof. E. Chen et al. — Center for Translational Drug Discovery',
    isPublishedRealStudy: true,
    citationOrContext: 'Illustrative Comprehensive Paradigm based on CDK4/6 Kinase Discovery Milestones',
    problem:
      'Cyclin-dependent kinases 4 and 6 (CDK4/6) are critical drivers of cell cycle progression from G1 to S phase in estrogen receptor-positive (ER+) breast cancer. While first-generation inhibitors (Palbociclib, Ribociclib) are effective, clinical resistance emerges rapidly due to off-target CDK1/2 inhibition and secondary active site mutations.',
    literatureBackground:
      'Analysis of PDB co-crystal structures reveals that selective CDK4/6 inhibition requires specific hydrogen bonding with the hinge region valine residue (Val96 in CDK4) while avoiding steric clashes in the adjacent hydrophobic pocket.',
    researchGap:
      'The impact of introducing flexible piperazine-carboxamide bioisosteres into the 2-amino position of the pyrimidine core on CDK4 selectivity versus CDK2 off-target cytotoxicity had not been elucidated.',
    objectiveAndAim:
      'Aim: To design, dock, synthesize, and biologically evaluate 10 novel 2,4-diaminopyrimidine analogs for selective CDK4/6 enzymatic and anti-proliferative inhibition.\nObjectives:\n1. To execute in-silico molecular docking against CDK4 (PDB: 5L2I) and CDK2 (PDB: 1W98).\n2. To synthesize top 4 scoring candidates via multi-step nucleophilic aromatic substitution.\n3. To validate purity via LC-MS and characterization by 1H/13C NMR.\n4. To determine in-vitro kinase IC50 and anti-proliferative activity on MCF-7 breast cancer cells.',
    methodologyAndDesign:
      'Structure-based virtual screening with Glide XP. Ligands prepared using LigPrep with OPLS4 forcefield. Synthetic pathway: 2,4-dichloropyrimidine reacted with 4-amino-N-methylbenzamide, followed by displacement of the 4-chloro group with substituted piperazines.',
    experimentExecution:
      'Reactions carried out in isopropanol at 85°C with DIPEA base. Compounds purified by flash column chromatography (chloroform:methanol 95:5). Kinase inhibition evaluated using ADP-Glo kinase assay. Cytotoxicity evaluated by 72h MTT assay on MCF-7 and normal MCF-10A epithelial cells.',
    dataCollected:
      '1. Glide docking scores (-10.4 to -7.2 kcal/mol) and H-bond distances.\n2. Chemical yields (58-74%), melting points, NMR chemical shifts.\n3. Kinase inhibition IC50 values (nM) across CDK4, CDK6, and CDK2.\n4. MCF-7 cell viability percentages at 8 concentrations (0.01-100 μM).',
    analysisAndStats:
      'Non-linear regression analysis of dose-response curves using GraphPad Prism to calculate IC50. Selectivity index calculated as IC50(CDK2) / IC50(CDK4).',
    resultsSummary:
      'Compound 4c demonstrated potent CDK4 inhibition (IC50 = 12.4 ± 1.8 nM) and 85-fold selectivity over CDK2 (IC50 = 1054 nM). In MCF-7 cells, compound 4c induced G0/G1 cell cycle arrest with an anti-proliferative IC50 of 0.38 μM without cytotoxicity on MCF-10A control cells.',
    discussionAndMechanisms:
      'Molecular dynamics (100 ns) confirmed that the piperazine carboxamide tail forms a persistent bidentate hydrogen bond with Asp99 and Thr102 in CDK4, a geometry prohibited in CDK2 due to the bulkier Lys89 residue.',
    conclusion:
      'Compound 4c was identified as a highly potent and selective CDK4 lead compound with favorable drug-like physicochemical properties and negligible off-target toxicity.',
    limitationsIdentified:
      'The study evaluated in-vitro kinase and cellular models only. In-vivo pharmacokinetic stability, liver microsomal clearance, and xenograft tumor regression were not performed in this initial discovery phase.',
    futureResearchDirections:
      'Perform metabolic stability profiling in human liver microsomes (HLMs) and test in an in-vivo MCF-7 xenograft mouse model.',
    publicationCommunication:
      'Manuscript prepared for Journal of Medicinal Chemistry with full supplementary NMR/HRMS spectra.',
  },
  {
    id: 'case-study-3',
    title: 'Development and ICH Q2(R1) Method Validation of a Stability-Indicating RP-HPLC Assay for Telmisartan and Hydrochlorothiazide Fixed-Dose Combination',
    discipline: 'Pharmaceutical Analysis & Quality Assurance',
    authorsAndContext: 'Dr. M. K. Rao, S. Nair et al. — Department of Pharmaceutical Chemistry & Quality Assurance',
    isPublishedRealStudy: true,
    citationOrContext: 'Standard Compendial Validation Paradigm conforming to ICH Q2(R1) / USP <621>',
    problem:
      'Fixed-dose combinations of Telmisartan (angiotensin receptor blocker) and Hydrochlorothiazide (thiazide diuretic) are frontline antihypertensives. Under heat, light, and humidity, Telmisartan degrades into related substance A, while Hydrochlorothiazide hydrolyzes to chlorothiazide. Existing compendial methods require complex gradient profiles and 30-minute run times.',
    literatureBackground:
      'Prior methods utilized ion-pairing reagents that shorten column lifespan and cause baseline drift. A rapid, isocratic, stability-indicating method was urgently needed for industrial QC release testing.',
    researchGap:
      'No published isocratic RP-HPLC method achieved baseline separation (Rs > 2.5) of both active APIs and all 4 known stress degradation products within a runtime under 8 minutes on a core-shell C18 column.',
    objectiveAndAim:
      'Aim: To develop and validate a rapid, stability-indicating isocratic RP-HPLC method for simultaneous estimation of Telmisartan and Hydrochlorothiazide per ICH Q2(R1).\nObjectives:\n1. To optimize mobile phase composition, pH, and flow rate for baseline resolution.\n2. To subject both drugs to ICH Q1A forced degradation (acid, base, peroxide, thermal, photolytic).\n3. To validate method linearity, precision, accuracy, LOD, LOQ, and robustness.\n4. To apply the validated method to commercial tablet formulations.',
    methodologyAndDesign:
      'Stationary phase: Phenomenex Kinetex C18 (100 mm × 4.6 mm, 2.6 μm). Mobile phase: Acetonitrile : 10 mM potassium dihydrogen phosphate buffer pH 3.0 (adjusted with orthophosphoric acid) in 55:45 v/v ratio. Flow rate: 1.0 mL/min, Column temp: 35°C, UV detection: 271 nm (isosbestic point).',
    experimentExecution:
      'Forced degradation: Refluxed in 0.1 N HCl (80°C, 2h), 0.1 N NaOH (80°C, 2h), 3% H2O2 (room temp, 4h), Dry heat (80°C, 24h), UV light (200 W h/m²). Standard solutions prepared in mobile phase diluent.',
    dataCollected:
      '1. Retention times: Hydrochlorothiazide (2.1 min), Telmisartan (5.4 min), Deg products (1.4, 2.9, 3.8, 6.7 min).\n2. Peak purity angles and threshold values from Photodiode Array (PDA) detector.\n3. Linearity calibration curves across 10-60 μg/mL (Telmisartan) and 2.5-15 μg/mL (HCTZ).\n4. Intra-day and inter-day precision (% RSD), recovery percentages (98.5-101.2%).',
    analysisAndStats:
      'Linear regression analysis (R² > 0.9998). % RSD calculated across 6 replicate injections. System suitability parameters (theoretical plates N > 4500, tailing factor T < 1.3, resolution Rs > 3.2).',
    resultsSummary:
      'The method achieved complete baseline separation of both drugs and all degradation products in under 7 minutes. Recovery was 99.8 ± 0.4% for Telmisartan and 100.2 ± 0.6% for HCTZ. Peak purity indices confirmed all drug peaks were spectrally pure and devoid of co-eluting degradants.',
    discussionAndMechanisms:
      'The core-shell 2.6 μm particle technology provided ultra-high separation efficiency without exceeding standard HPLC system backpressure limits (180 bar). Maintaining pH at 3.0 suppressed ionization of the carboxylic acid group on Telmisartan, preventing peak tailing.',
    conclusion:
      'A rapid, rugged, stability-indicating RP-HPLC method was developed and fully validated in accordance with ICH Q2(R1) guidelines, suitable for routine pharmaceutical quality control and stability monitoring.',
    limitationsIdentified:
      'Method requires UV detection; LC-MS/MS characterization was not performed to identify the exact chemical structures of minor (<0.1%) unknown degradants.',
    futureResearchDirections:
      'Conduct LC-MS/MS structural fragmentation studies to elucidate the exact structures of novel oxidative degradation products.',
    publicationCommunication:
      'Published in Journal of Pharmaceutical and Biomedical Analysis with complete System Suitability validation tables.',
  },
  {
    id: 'case-study-4',
    title: 'Prospective Observational Study on Adverse Drug Reaction Patterns and Polypharmacy in Geriatric Inpatients',
    discipline: 'Clinical Pharmacy & Pharmacovigilance',
    authorsAndContext: 'Dr. P. Joseph, Dr. S. K. Gupta et al. — Department of Pharmacy Practice & Geriatric Medicine',
    isPublishedRealStudy: true,
    citationOrContext: 'Real-World Evidence Clinical Paradigm conforming to STROBE guidelines',
    problem:
      'Geriatric patients frequently suffer from multimorbidity, altered pharmacokinetics (reduced renal clearance, decreased hepatic CYP activity), and polypharmacy (>=5 concurrent medications), multiplying their risk of severe adverse drug reactions (ADRs) and hospital readmissions.',
    literatureBackground:
      'Epidemiological studies indicate that up to 15% of hospital admissions in elderly patients are directly drug-related, yet over 50% of these events are considered preventable through medication reviews and deprescribing tools (such as Beers and STOPP/START criteria).',
    researchGap:
      'The specific incidence, causality, preventability, and economic cost burden of ADRs among geriatric inpatients in tertiary care hospitals in South Asia remained underreported.',
    objectiveAndAim:
      'Aim: To assess the incidence, organ systems involved, causality, preventability, and risk factors of ADRs in hospitalized geriatric patients.\nObjectives:\n1. To identify ADRs occurring in geriatric inpatients over a 6-month prospective period.\n2. To perform causality assessment using the Naranjo Algorithm and WHO-UMC scale.\n3. To assess preventability using the modified Schumock and Thornton criteria.\n4. To evaluate polypharmacy and renal function (eGFR) as independent predictors using logistic regression.',
    methodologyAndDesign:
      'A prospective observational cohort study conducted in the General Medicine and Geriatric wards of a 750-bed tertiary care teaching hospital over 6 months. Sample size: 350 patients aged >= 65 years. Approved by Institutional Ethics Committee (IEC # IEC/2023/184).',
    experimentExecution:
      'Clinical pharmacists reviewed daily medication charts, laboratory values (serum creatinine, electrolytes, liver enzymes), and patient symptoms. Suspected ADRs were documented on CDSCO/WHO ADR reporting forms and verified by the attending consultant physician.',
    dataCollected:
      '1. Patient demographics, diagnoses, number of prescribed drugs, and baseline eGFR.\n2. Total suspected ADRs identified (n = 68 events in 54 patients).\n3. Causality scores (Naranjo score: Definite = 8, Probable = 42, Possible = 18).\n4. Preventability classifications (Definitely preventable = 22, Probably preventable = 26, Not preventable = 20).',
    analysisAndStats:
      'Data analyzed using SPSS. Multivariate logistic regression was conducted to determine independent predictors of ADR development. Odds Ratios (OR) and 95% Confidence Intervals were computed.',
    resultsSummary:
      'The incidence of ADRs was 15.4% (54/350 patients). The most frequently implicated drug classes were Cardiovascular agents (32.4%), NSAIDs (22.1%), and Antidiabetics (16.2%). The gastrointestinal system (30.8%) and renal system (26.5%) were most commonly affected. Polypharmacy (>7 drugs; OR = 3.42, 95% CI: 1.84-6.35, p < 0.001) and eGFR < 60 mL/min/1.73m² (OR = 2.86, 95% CI: 1.45-5.62, p = 0.002) were significant independent risk factors.',
    discussionAndMechanisms:
      '70.6% of identified ADRs were categorized as definitely or probably preventable, primarily arising from unadjusted drug doses in renal impairment (e.g., standard metformin doses in CKD stage 3b) and unmonitored NSAID-ACE inhibitor-Diuretic "triple whammy" acute kidney injury.',
    conclusion:
      'ADRs represent a major preventable clinical burden in hospitalized elderly patients. Routine clinical pharmacist-led medication reviews and renal dose adjustments can significantly improve geriatric patient safety.',
    limitationsIdentified:
      'Single-center study design; post-discharge ADR occurrences were not tracked longitudinally.',
    futureResearchDirections:
      'Implement an automated Clinical Decision Support System (CDSS) embedded in the Electronic Health Record to alert prescribers to STOPP/START criteria in real time.',
    publicationCommunication:
      'Published in European Journal of Clinical Pharmacology adhering strictly to STROBE guidelines.',
  },
];

export const DECONSTRUCTED_PAPERS: DeconstructedResearchPaper[] = [
  {
    id: 'paper-dec-1',
    paperTitle: 'Dual-Targeting Nanoparticles for Chemo-Photothermal Therapy of Triple-Negative Breast Cancer',
    journalAndYear: 'ACS Nano, 2023',
    doi: '10.1021/acsnano.3c01842',
    discipline: 'Pharmaceutics & Oncology Drug Delivery',
    abstract:
      'Triple-negative breast cancer (TNBC) exhibits high recurrence and lacks targeted therapies. Herein, we engineered hyaluronic acid and RGD-peptide dual-functionalized mesoporous silica nanoparticles loaded with doxorubicin and indocyanine green for synergistic chemo-photothermal ablation. The nanoplatform demonstrated prolonged circulation, deep tumor penetration, and complete tumor eradication in orthotopic 4T1 mouse models without systemic toxicity.',
    components: [
      {
        componentName: '1. Research Problem',
        order: 1,
        extractedContent: 'TNBC lacks ER, PR, and HER2 receptors, rendering standard targeted biologics ineffective and leaving non-specific chemotherapy with high systemic toxicity as the only standard of care.',
        analysisInsight: 'Clearly identifies an unmet oncology therapeutic void with severe patient morbidity.',
      },
      {
        componentName: '2. Background',
        order: 2,
        extractedContent: 'Photothermal therapy (PTT) can ablate primary tumors and induce immunogenic cell death, but solitary PTT suffers from heat dissipation and incomplete edge eradication.',
        analysisInsight: 'Establishes the scientific rationale for combining physical photothermal therapy with chemical cytotoxicity.',
      },
      {
        componentName: '3. Research Gap',
        order: 3,
        extractedContent: 'Single-ligand targeted nanocarriers achieve sub-optimal accumulation in heterogeneous TNBC microenvironments; dual-targeting strategies targeting both CD44 and integrin αvβ3 remained unstudied.',
        analysisInsight: 'Identifies the precise structural and biochemical limitation in current nanomedicine delivery systems.',
      },
      {
        componentName: '4. Hypothesis',
        order: 4,
        extractedContent: 'Dual-functionalization of mesoporous silica with hyaluronic acid and c(RGDfK) will exponentially enhance receptor-mediated endocytosis and synergistic chemo-PTT efficacy in-vivo.',
        analysisInsight: 'Provides a testable, mechanistic prediction grounded in cell biology.',
      },
      {
        componentName: '5. Objectives',
        order: 5,
        extractedContent: 'Synthesize nanoparticles, characterize physicochemical properties, measure photothermal conversion efficiency, evaluate in-vitro cellular uptake, and assess in-vivo tumor ablation in 4T1 mice.',
        analysisInsight: 'Sequential, logical milestones spanning chemical synthesis to living animal models.',
      },
      {
        componentName: '6. Methodology',
        order: 6,
        extractedContent: 'Sol-gel synthesis of mesoporous silica (MSN), surface PEGylation, EDC/NHS covalent coupling of HA and RGD, drug loading via passive diffusion.',
        analysisInsight: 'Reproducible chemical conjugation methodology with clear stoichiometric control.',
      },
      {
        componentName: '7. Experimental Design',
        order: 7,
        extractedContent: '6 experimental groups in 4T1 tumor-bearing BALB/c mice (n=6 per group): Saline, Laser only, Free DOX, Single-targeted NP + Laser, Dual-targeted NP without Laser, Dual-targeted NP + Laser (808 nm, 1.0 W/cm², 5 min).',
        analysisInsight: 'Includes all mandatory control arms to isolate the individual contributions of laser, carrier, and chemo drug.',
      },
      {
        componentName: '8. Variables',
        order: 8,
        extractedContent: 'Independent: Formulation type and laser irradiation. Dependent: Tumor volume (mm³), survival rate, body weight, biodistribution fluorescence.',
        analysisInsight: 'Quantifiable, standardized oncology clinical trial endpoints.',
      },
      {
        componentName: '9. Results',
        order: 9,
        extractedContent: 'Dual-targeted NPs + Laser caused 100% tumor eradication with zero recurrences over 60 days, whereas Free DOX only delayed tumor growth by 35% with 20% body weight loss.',
        analysisInsight: 'Dramatic, statistically robust efficacy difference with p < 0.001.',
      },
      {
        componentName: '10. Statistical Analysis',
        order: 10,
        extractedContent: 'One-Way ANOVA with Tukey\'s post-hoc test. Kaplan-Meier survival curves analyzed via Log-Rank (Mantel-Cox) test.',
        analysisInsight: 'Appropriate parametric and survival biostatistical tests applied.',
      },
      {
        componentName: '11. Discussion',
        order: 11,
        extractedContent: 'The remarkable tumor eradication was driven by hyperthermia-induced membrane permeabilization, facilitating accelerated intracellular DOX release and nuclear intercalation.',
        analysisInsight: 'Provides deep biophysical explanation bridging temperature dynamics with molecular pharmacology.',
      },
      {
        componentName: '12. Limitations',
        order: 12,
        extractedContent: 'Near-infrared laser penetration depth is limited to ~1.5 cm in biological tissue, restricting clinical translation to superficial or intraoperative surgical settings.',
        analysisInsight: 'Transparently acknowledges physical optical physics constraints.',
      },
      {
        componentName: '13. Conclusion',
        order: 13,
        extractedContent: 'The dual-targeting chemo-photothermal nanoplatform offers a curative paradigm for localized aggressive triple-negative breast cancer.',
        analysisInsight: 'Directly answers the original clinical hypothesis.',
      },
      {
        componentName: '14. Future Research',
        order: 14,
        extractedContent: 'Test second-window near-infrared (NIR-II, 1000-1350 nm) photo-absorbers to increase tissue penetration depth beyond 3 cm.',
        analysisInsight: 'Constructive engineering roadmap for next-generation researchers.',
      },
    ],
    timelineSteps: [
      { stepNumber: 1, title: 'Concept & Synthesis', action: 'Synthesized and functionalized silica nanoparticles with HA and RGD peptides.', timeframe: 'Months 1-3' },
      { stepNumber: 2, title: 'Physicochemical Validation', action: 'TEM imaging, DLS size, BET surface area, and photothermal heating curves.', timeframe: 'Months 4-5' },
      { stepNumber: 3, title: 'In-Vitro Cell Assays', action: 'Confocal microscopy uptake, flow cytometry apoptosis, and live/dead staining on 4T1 cells.', timeframe: 'Months 6-8' },
      { stepNumber: 4, title: 'In-Vivo Mouse Trials', action: 'IVIS optical imaging biodistribution, photothermal infrared thermography, and tumor volume tracking.', timeframe: 'Months 9-14' },
      { stepNumber: 5, title: 'Manuscript & Peer Review', action: 'Drafted manuscript, responded to 3 rounds of peer review with supplementary histology data.', timeframe: 'Months 15-18' },
    ],
  },
];

export const SAMPLE_DECONSTRUCTED_PAPERS = DECONSTRUCTED_PAPERS;

export const SAMPLE_ACADEMY_PROJECTS: AcademyProject[] = [
  {
    id: 'proj-demo-1',
    title: 'Development and Evaluation of a Controlled-Release Matrix Tablet of Metoprolol Succinate',
    discipline: 'Pharmaceutics',
    level: 'Intermediate',
    currentStage: 'study-design',
    completedStages: ['idea', 'problem', 'question', 'literature', 'gap', 'hypothesis', 'objectives'],
    stageChecklistProgress: {
      'idea-idea-1': true,
      'idea-idea-2': true,
      'idea-idea-3': true,
      'problem-prob-1': true,
      'problem-prob-2': true,
      'question-q-1': true,
      'question-q-2': true,
      'literature-lit-1': true,
      'literature-lit-2': true,
      'literature-lit-3': true,
      'gap-gap-1': true,
      'gap-gap-2': true,
      'hypothesis-hyp-1': true,
      'hypothesis-hyp-2': true,
      'objectives-obj-1': true,
      'objectives-obj-2': true,
      'study-design-des-1': true,
    },
    fields: {
      title: 'Development and Evaluation of a Controlled-Release Matrix Tablet of Metoprolol Succinate',
      discipline: 'Pharmaceutics',
      background: 'Metoprolol succinate is a selective beta-1 adrenergic receptor blocker widely utilized in managing chronic hypertension, angina pectoris, and stable heart failure.',
      problemStatement: 'Due to extensive first-pass metabolism, conventional immediate-release metoprolol tartrate tablets require twice-daily or thrice-daily dosing, causing rapid peak-to-trough blood pressure oscillations and nocturnal adrenergic surges.',
      researchQuestion: 'Can a combination of hydrophilic hydroxypropyl methylcellulose (HPMC K100M) and hydrophobic ethyl cellulose matrix retard the initial burst release and maintain steady zero-order release of metoprolol succinate for 24 hours?',
      hypothesis: 'H1: Formulation of metoprolol succinate with a dual polymer matrix (HPMC K100M and Ethylcellulose in a 2:1 ratio) will yield a zero-order in-vitro release profile (R² > 0.98) with less than 20% drug release in the initial 2 hours.',
      aim: 'To formulate, optimize, and evaluate a once-daily 50 mg controlled-release matrix tablet of metoprolol succinate.',
      objectives: [
        'To conduct drug-polymer compatibility screening via FTIR and DSC.',
        'To optimize polymer concentrations using a 3² full factorial design.',
        'To evaluate pre-compression granule flow properties (Carr\'s index, Hausner ratio, angle of repose).',
        'To evaluate post-compression tablet parameters (hardness, friability, dissolution profile).',
        'To assess release kinetics using Higuchi and Korsmeyer-Peppas mathematical models.',
      ],
      literatureNotes: 'Reviewed 24 papers from PubMed and ScienceDirect covering matrix tablets of beta-blockers. Noted that HPMC alone leads to rapid gel erosion for freely water-soluble drugs like metoprolol succinate.',
      researchGap: 'Most published formulations use single-polymer HPMC systems which exhibit excessive burst release (>35% in hour 1). Dual hydrophilic-hydrophobic matrices have not been optimized using a formal Design of Experiments (DoE) approach for metoprolol succinate.',
      studyDesign: '3² Full Factorial Design. Independent Variable X1 = % HPMC K100M (20%, 30%, 40%), X2 = % Ethylcellulose (5%, 10%, 15%). Total 9 experimental batches with 3 center point replicates.',
      methodology: 'Granules will be prepared by wet granulation using PVP K30 in isopropyl alcohol as binder. Compressed on a 10-station rotary tablet machine with 9 mm flat-faced punches. Dissolution in USP Apparatus 2 (50 RPM, pH 6.8 phosphate buffer, 37±0.5°C).',
      materials: [
        'Metoprolol Succinate (API, Purity 99.8%)',
        'HPMC K100M (Colorcon)',
        'Ethylcellulose 50 cps (Dow Chemical)',
        'PVP K30',
        'Microcrystalline Cellulose (Avicel PH 102)',
        'Magnesium Stearate',
        'Aerosil 200',
      ],
      experimentalDesign: 'Factorial matrix comprising 9 runs (F1-F9) evaluated for responses Y1 (% CDR at 2h) and Y2 (% CDR at 24h).',
      dataCollectionNotes: 'Dissolution samples (5 mL) drawn at 1, 2, 4, 8, 12, 16, 20, 24 hours. Absorbance measured at 274 nm on a Shimadzu UV-1800 spectrophotometer.',
      dataAnalysisMethod: 'Multiple linear regression using Design-Expert. Curve fitting to Zero-order, First-order, Higuchi, and Peppas kinetic equations.',
      results: '',
      discussion: '',
      conclusion: '',
      limitations: 'In-vitro dissolution testing conducted in static USP vessels without mechanical peristaltic simulation (e.g., TNO TIM-1 gastrointestinal simulator).',
      futureWork: 'Perform in-vivo pharmacokinetic evaluation in beagle dogs and test storage stability under ICH accelerated conditions (40°C/75% RH for 6 months).',
      targetJournals: [
        'AAPS PharmSciTech (Springer)',
        'Journal of Drug Delivery Science and Technology (Elsevier)',
        'International Journal of Pharmaceutics (Elsevier)',
      ],
      references: [
        'Siepmann, J., & Peppas, N. A. (2012). Modeling of drug release from delivery systems based on hydroxypropyl methylcellulose (HPMC). Advanced Drug Delivery Reviews, 64, 163-174.',
        'United States Pharmacopeia (USP 43-NF 38), Metoprolol Succinate Extended-Release Tablets Monograph.',
      ],
    },
    createdAt: '2026-08-15T10:00:00Z',
    updatedAt: '2026-08-28T09:30:00Z',
    isTemplate: true,
  },
];

export const RESEARCH_SKILL_TUTORIALS: ResearchSkillTutorial[] = [
  {
    id: 'skill-lit-search',
    title: 'Advanced Literature Searching with MeSH & Boolean Logic',
    category: 'Literature & Appraisal',
    level: 'Beginner',
    summary: 'Master the art of constructing reproducible, high-precision search strings across PubMed, Scopus, and Web of Science.',
    estimatedMinutes: 25,
    learnContent:
      'Searching scientific literature requires moving beyond simple Google searches. In biomedical research, indexing relies on Medical Subject Headings (MeSH). MeSH provides a controlled vocabulary that groups synonyms under a standardized term.\n\nBoolean Operators:\n- AND: Narrows search by requiring all terms (e.g., "Liposomes" AND "Doxorubicin").\n- OR: Expands search to include synonyms (e.g., "Nanoparticles" OR "Nanocarriers" OR "Nanosuspension").\n- NOT: Excludes unwanted concepts (e.g., "Diabetes" NOT "Type 1").\n\nNesting with parentheses: ("Metformin"[Mesh] OR "Glucophage") AND ("Lactic Acidosis"[Mesh] OR "Nephrotoxicity").',
    realWorldExample:
      'A researcher searching for formulations of Curcumin without MeSH retrieved only 84 papers. When using MeSH: ("Curcumin"[Mesh] OR "Diferuloylmethane") AND ("Drug Delivery Systems"[Mesh] OR "Nanoparticles"), the total retrieved papers rose to 1,420 high-relevance peer-reviewed studies.',
    practiceExercise:
      'Construct a search query to find all studies on "Adverse drug reactions of GLP-1 receptor agonists in obesity treatment published between 2020 and 2026".',
    quiz: [
      {
        question: 'Which Boolean operator should be used to combine synonyms of the same concept?',
        options: ['AND', 'OR', 'NOT', 'XOR'],
        correctIndex: 1,
        rationale: 'OR connects synonyms or alternative terms to ensure you do not miss relevant papers that used a different synonym.',
      },
      {
        question: 'What is the primary function of Medical Subject Headings (MeSH) in PubMed?',
        options: [
          'To generate automatic citations',
          'To provide a standardized controlled vocabulary grouping synonyms under hierarchical terms',
          'To check for plagiarism',
          'To compute journal impact factor',
        ],
        correctIndex: 1,
        rationale: 'MeSH terms standardize terminology across decades of indexed literature regardless of author word choices.',
      },
    ],
    checklist: [
      'Identified core search concepts and synonyms.',
      'Mapped MeSH descriptors using the PubMed MeSH database.',
      'Combined terms with appropriate Boolean nesting (AND, OR).',
      'Applied date and publication type filters transparently.',
    ],
  },
  {
    id: 'skill-stats-anova',
    title: 'Biostatistics: Selecting t-Tests vs ANOVA and Post-Hoc Analysis',
    category: 'Design & Statistics',
    level: 'Intermediate',
    summary: 'Understand statistical distributions, avoid Type I errors, and select the correct parametric or non-parametric test.',
    estimatedMinutes: 30,
    learnContent:
      'Choosing the wrong statistical test invalidates research conclusions.\n\nDecision Flowchart:\n1. Check Normality: Run Shapiro-Wilk test (p > 0.05 indicates normal distribution).\n2. Comparing 2 Independent Groups:\n   - Normal: Unpaired Student\'s t-test.\n   - Non-normal: Mann-Whitney U test.\n3. Comparing >=3 Groups with 1 Independent Variable:\n   - Normal: One-Way ANOVA.\n   - Non-normal: Kruskal-Wallis test.\n4. Comparing >=3 Groups across 2 Factors (e.g., Dose and Time):\n   - Two-Way ANOVA.\n\nPost-Hoc Tests:\n- Tukey\'s HSD: Compares all pairs of groups.\n- Dunnett\'s: Compares all treatment groups specifically against a single Control group.\n- Bonferroni: Conservative adjustment for pre-planned comparisons.',
    realWorldExample:
      'A student tested 5 formulation batches against a control by running 5 individual Student\'s t-tests. This inflated the cumulative Type I error rate to 1 - (0.95)⁵ = 22.6%. Switching to One-Way ANOVA with Dunnett\'s post-hoc maintained the overall alpha error strictly at 5% (p < 0.05).',
    practiceExercise:
      'You are comparing the cell viability (%) of MCF-7 cells treated with 4 different drug concentrations against an untreated control across n=4 biological replicates. What is the correct statistical test and post-hoc method?',
    quiz: [
      {
        question: 'Why is it improper to perform multiple independent Student\'s t-tests across 4 treatment groups?',
        options: [
          'It takes too much computation time',
          'It severely inflates the Type I error rate (false positive probability)',
          'It converts parametric data into non-parametric data',
          'It is only allowed in clinical trials',
        ],
        correctIndex: 1,
        rationale: 'Each additional t-test compounds the probability of a false positive. ANOVA controls the family-wise error rate.',
      },
      {
        question: 'Which post-hoc test is best suited when your primary goal is comparing all treatment groups against a single Vehicle Control group?',
        options: ['Tukey\'s HSD test', 'Dunnett\'s test', 'Student\'s t-test', 'Pearson correlation'],
        correctIndex: 1,
        rationale: 'Dunnett\'s test is specifically optimized for multiple comparisons versus a single designated control.',
      },
    ],
    checklist: [
      'Checked normality distribution via Shapiro-Wilk or Kolmogorov-Smirnov test.',
      'Verified homogeneity of variance via Brown-Forsythe or Bartlett\'s test.',
      'Applied appropriate post-hoc correction (Tukey or Dunnett).',
      'Reported exact p-values, sample size (n), and degrees of freedom.',
    ],
  },
  {
    id: 'skill-ethics-plagiarism',
    title: 'Research Ethics, Authorship & Plagiarism Avoidance',
    category: 'Scientific Writing & Ethics',
    level: 'Beginner',
    summary: 'Understand ICMJE authorship criteria, avoid text recycling and self-plagiarism, and uphold research integrity.',
    estimatedMinutes: 20,
    learnContent:
      'Research integrity is the foundation of science.\n\nICMJE Criteria for Authorship (All 4 must be met):\n1. Substantial contributions to conception, design, or acquisition/analysis of data.\n2. Drafting or revising the intellectual content critically.\n3. Final approval of the version to be published.\n4. Agreement to be accountable for all aspects of the work.\n*Note: Providing funding or lab space alone does NOT qualify for authorship; acknowledge in Acknowledgments.*\n\nPlagiarism Definitions:\n- Direct Plagiarism: Copying text verbatim without quotation marks and attribution.\n- Mosaic/Patchwriting: Changing a few words while copying the original structure.\n- Paraphrasing Plagiarism: Summarizing ideas without citation.\n- Self-Plagiarism / Text Recycling: Reusing your own previous published text without disclosure.',
    realWorldExample:
      'A PhD student copied 3 paragraphs of the methodology from their previous paper. The journal flagged the paper with a 24% similarity index on CrossCheck/iThenticate and rejected the submission for text recycling. The student should have summarized and cited the original method paper.',
    practiceExercise:
      'Rewrite the following sentence using proper paraphrasing and citation: "Liposomes are spherical vesicles consisting of one or more phospholipid bilayers enclosing an aqueous core (Torchilin, 2005)."',
    quiz: [
      {
        question: 'According to ICMJE guidelines, does providing lab equipment and research funding alone justify authorship?',
        options: [
          'Yes, financial support is the main criteria',
          'No, acquisition of funding alone without intellectual contribution does not qualify for authorship',
          'Yes, if the amount exceeds $10,000',
          'Only if the department chair requests it',
        ],
        correctIndex: 1,
        rationale: 'ICMJE mandates intellectual contribution to design, data, drafting, and accountability. Financial support should be listed in Acknowledgments.',
      },
    ],
    checklist: [
      'Verified all co-authors meet all 4 ICMJE authorship requirements.',
      'Paraphrased in own words and cited original primary sources.',
      'Documented all institutional grant funding and equipment sponsors in the Acknowledgments.',
    ],
  },
];

export const RESEARCH_SKILLS_TUTORIALS = RESEARCH_SKILL_TUTORIALS;

export const RESEARCH_ETHICS_MODULES: ResearchEthicsSection[] = [
  {
    id: 'ethics-human',
    title: 'Human-Subject Clinical Research & GCP',
    subtitle: 'Declaration of Helsinki, Institutional Ethics Committee (IEC/IRB), and Informed Consent',
    keyPrinciples: [
      'Autonomy & Voluntary Informed Consent: Participants must understand risks and may withdraw at any time without penalty.',
      'Beneficence & Non-Maleficence: Potential clinical benefits must outweigh anticipated physical, psychological, or privacy risks.',
      'Justice: Equitable distribution of research burdens and benefits across diverse populations.',
      'Data Privacy & Confidentiality (HIPAA / GDPR / national data protection regulations).',
    ],
    regulatoryFrameworks: [
      'Declaration of Helsinki (World Medical Association)',
      'ICH E6(R2) Good Clinical Practice (GCP) Guidelines',
      'National Bioethics Guidelines / CDSCO Ethical Guidelines for Biomedical Research',
    ],
    practicalChecklist: [
      'Protocol approved by an independent Institutional Ethics Committee (IEC) or Institutional Review Board (IRB) before patient enrollment.',
      'Informed Consent Forms (ICF) translated into local participant languages at appropriate reading levels (grade 6-8).',
      'Clinical trial registered on a public registry (ClinicalTrials.gov or CTRI) before first patient dosing.',
      'Adverse Event reporting procedures established with 24-hour expedited reporting protocols for Serious Adverse Events (SAEs).',
    ],
    caseScenario: {
      situation: 'A clinical pharmacy researcher wants to interview hospitalized pediatric asthma patients about their adherence without parental presence to encourage honest answers.',
      ethicalDilemma: 'Pediatric patients cannot legally give independent informed consent, and conducting interviews without legal guardian assent breaches ethics codes.',
      properAction: 'The researcher must obtain written Informed Consent from parents/legal guardians and age-appropriate Assent from the child, with IEC-approved procedures ensuring guardian comfort and child safety.',
    },
  },
  {
    id: 'ethics-animal',
    title: 'Animal Research Ethics & The 3Rs Principle',
    subtitle: 'IAEC Approval, ARRIVE Guidelines, and Humane Endpoints',
    keyPrinciples: [
      'Replacement: Substitute sentient animals with non-sentient alternatives (cell cultures, computational models, organ-on-a-chip) whenever scientifically feasible.',
      'Reduction: Minimize the number of animals used to the absolute statistical minimum required for statistical power (e.g., using proper DoE sample size calculations).',
      'Refinement: Enhance housing, handling, anesthesia, and analgesia to eliminate or minimize pain and distress.',
    ],
    regulatoryFrameworks: [
      'ARRIVE Guidelines 2.0 (Animal Research: Reporting of In Vivo Experiments)',
      'Guide for the Care and Use of Laboratory Animals (National Research Council)',
      'CPCSEA / Institutional Animal Ethics Committee (IAEC) Guidelines',
    ],
    practicalChecklist: [
      'Written IAEC / IACUC approval number documented with approved animal counts and strains.',
      'Humane endpoints pre-defined (e.g., >20% body weight loss, inability to feed) for early termination.',
      'Veterinary monitoring and certified animal house environmental controls (temperature, 12h light/dark cycle).',
    ],
    caseScenario: {
      situation: 'An investigator wants to test an acute anti-inflammatory formulation in mice using 20 animals per group because "more animals make the p-value lower".',
      ethicalDilemma: 'Using excessive animals without formal statistical power justification violates the Reduction principle of the 3Rs.',
      properAction: 'Perform a formal sample size power calculation (alpha = 0.05, power = 80%, anticipated effect size d = 1.2), showing that n = 6 animals per group is statistically sufficient.',
    },
  },
  {
    id: 'ethics-integrity',
    title: 'Scientific Integrity, Falsification & Fabrication',
    subtitle: 'Preventing Data Fabrication, Image Manipulation, and Predatory Publishing',
    keyPrinciples: [
      'Honesty: Factual, unvarnished reporting of all empirical observations, including negative or contradictory results.',
      'Transparency: Open sharing of raw data, full chromatography integration reports, and chemical spectra.',
      'Zero Tolerance for Fabrication (making up data) and Falsification (altering or manipulating images/data to fit a desired hypothesis).',
    ],
    regulatoryFrameworks: [
      'COPE (Committee on Publication Ethics) Guidelines',
      'ORI (Office of Research Integrity) Federal Guidelines',
      'ICMJE Recommendations for Scientific Publishing',
    ],
    practicalChecklist: [
      'Retain original raw unprocessed Western blot scans, chromatography CDF files, and spectrometer ASCII files.',
      'Never crop, splice, or selectively adjust brightness/contrast in gel or microscopy images.',
      'Disclose all sources of commercial funding, consultancies, or potential conflicts of interest.',
    ],
    caseScenario: {
      situation: 'During an HPLC forced degradation assay, a small unexpected peak appears near the API retention time. The technician increases the baseline integration threshold to erase the peak from the report.',
      ethicalDilemma: 'Altering integration parameters to hide real chemical degradation constitutes scientific falsification.',
      properAction: 'Retain the peak, document its area %, evaluate resolution, and objectively investigate whether it represents an unknown degradant or solvent artifact.',
    },
  },
];
