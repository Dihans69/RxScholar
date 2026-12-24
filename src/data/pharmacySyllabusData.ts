import {
  PharmacyCourseProgram,
  UniversityBoard,
  SyllabusRegulation,
  SyllabusSemester,
  SyllabusSubject,
  SyllabusUnit,
  GeneratedPharmacyNote,
  PharmacyNoteTemplateConfig,
  PharmacyAIPromptConfig,
  PharmacyAISettingsConfig,
  PharmacyTrustedSourceConfig,
  PharmacyMembershipTierLimit,
} from '../types/pharmacyNotesTypes';

// ====================================================
// 1. COURSES & EDUCATION LEVEL CATALOG
// ====================================================

export const INITIAL_COURSES: PharmacyCourseProgram[] = [
  {
    id: 'course-bpharm',
    name: 'Bachelor of Pharmacy (B.Pharm)',
    shortCode: 'B.Pharm',
    level: 'undergraduate',
    durationYears: 4,
    description:
      'Standard 4-year undergraduate degree in pharmaceutical sciences governed by the Pharmacy Council of India (PCI) CBCS curriculum.',
    category: 'Pharmaceutical Sciences',
  },
  {
    id: 'course-dpharm',
    name: 'Diploma in Pharmacy (D.Pharm)',
    shortCode: 'D.Pharm',
    level: 'diploma',
    durationYears: 2,
    description:
      'Foundational 2-year diploma focused on community pharmacy, dispensing, hospital practice, and basic pharmaceutical chemistry (PCI ER-2020).',
    category: 'Pharmacy Practice',
  },
  {
    id: 'course-pharmd',
    name: 'Doctor of Pharmacy (Pharm.D)',
    shortCode: 'Pharm.D',
    level: 'undergraduate',
    durationYears: 6,
    description:
      'Comprehensive 6-year clinical professional doctorate emphasizing clinical pharmacokinetics, pharmacotherapeutics, ward rounds, and patient care.',
    category: 'Clinical',
  },
  {
    id: 'course-mpharm',
    name: 'Master of Pharmacy (M.Pharm)',
    shortCode: 'M.Pharm',
    level: 'postgraduate',
    durationYears: 2,
    description:
      'Advanced 2-year postgraduate program covering specialized translational research, formulation design, molecular pharmacology, or analytical validation.',
    category: 'Pharmaceutical Sciences',
    specializations: [
      { id: 'spec-pceutics', name: 'Pharmaceutics', code: 'MPH-PCEUT', description: 'Novel drug delivery systems, nanomedicine & industrial scale-up.' },
      { id: 'spec-pcol', name: 'Pharmacology', code: 'MPH-PCOL', description: 'Cellular/molecular pharmacology, toxicology & clinical research.' },
      { id: 'spec-pchem', name: 'Pharmaceutical Chemistry', code: 'MPH-PCHEM', description: 'Drug design, QSAR, molecular docking & synthetic pathways.' },
      { id: 'spec-panalysis', name: 'Pharmaceutical Analysis', code: 'MPH-PANAL', description: 'Advanced chromatographic, spectral & hyphenated methods (LC-MS/NMR).' },
      { id: 'spec-pcognosy', name: 'Pharmacognosy & Phytochemistry', code: 'MPH-PCOG', description: 'Phytopharmaceuticals, standardization & natural product isolation.' },
      { id: 'spec-biotech', name: 'Pharmaceutical Biotechnology', code: 'MPH-BIOT', description: 'Biologics, monoclonal antibodies, biosimilars & bioprocess engineering.' },
      { id: 'spec-practice', name: 'Pharmacy Practice & Clinical Pharmacy', code: 'MPH-PRAC', description: 'Hospital pharmacy, therapeutic drug monitoring & pharmacovigilance.' },
      { id: 'spec-regaffairs', name: 'Regulatory Affairs & Quality Assurance', code: 'MPH-REG', description: 'Global dossiers (CTD/eCTD), IND/NDA submissions & cGMP audits.' },
    ],
  },
  {
    id: 'course-phd',
    name: 'PhD in Pharmaceutical Sciences',
    shortCode: 'Ph.D Pharma',
    level: 'doctoral',
    durationYears: 3,
    description:
      'Doctoral research degree dedicated to original discoveries in drug delivery, targeted therapeutics, translational pharmacology, and chemical biology.',
    category: 'Pharmaceutical Sciences',
    specializations: [
      { id: 'spec-phd-ndds', name: 'Targeted Nano-Drug Delivery & Bioavailability', code: 'PHD-NDDS' },
      { id: 'spec-phd-molpcol', name: 'Translational Molecular Pharmacology & Oncology', code: 'PHD-ONC' },
      { id: 'spec-phd-cadd', name: 'Structure-Based Drug Design & AI Cheminformatics', code: 'PHD-CADD' },
      { id: 'spec-phd-biopharm', name: 'Advanced Pharmacokinetics & PBPK Modeling', code: 'PHD-PBPK' },
    ],
  },
  {
    id: 'course-gpat',
    name: 'GPAT (Graduate Pharmacy Aptitude Test)',
    shortCode: 'GPAT Prep',
    level: 'competitive',
    durationYears: 1,
    description:
      'National-level competitive entrance examination syllabus covering high-yield B.Pharm core subjects, calculations, SARs, and classification pearls.',
    category: 'Competitive / Licensure',
  },
  {
    id: 'course-niper',
    name: 'NIPER JEE Master & PhD Entrance',
    shortCode: 'NIPER JEE',
    level: 'competitive',
    durationYears: 1,
    description:
      'Premier postgraduate research entrance curriculum focusing on spectroscopy, bioorganic chemistry, stereochemistry, screening assays & bioprocesses.',
    category: 'Competitive / Licensure',
  },
  {
    id: 'course-drug-inspector',
    name: 'Drug Inspector & Govt Analyst Examination',
    shortCode: 'Drug Inspector',
    level: 'competitive',
    durationYears: 1,
    description:
      'Statutory licensure preparation covering Drugs & Cosmetics Act 1940, Schedule M/Y/U, Forensic Pharmacy, Quality Control & Pharmacopoeial Assays.',
    category: 'Competitive / Licensure',
  },
  {
    id: 'course-general-pharmacy',
    name: 'General Pharmacy & Interdisciplinary Learning',
    shortCode: 'General',
    level: 'general',
    durationYears: 1,
    description:
      'Flexible topic-focused learning track across therapeutics, pharmaceutical sciences, formulation, and regulatory concepts outside a single degree scheme.',
    category: 'General Learning',
  },
  {
    id: 'course-custom-program',
    name: 'Custom University / Self-Paced Syllabus',
    shortCode: 'Custom',
    level: 'custom',
    durationYears: 1,
    description:
      'Build or upload your institution-specific syllabus, session scheme, or custom study module.',
    category: 'Custom',
    isCustom: true,
  },
];

// ====================================================
// 2. UNIVERSITIES & REGULATORY BOARDS CATALOG
// ====================================================

export const INITIAL_BOARDS: UniversityBoard[] = [
  {
    id: 'board-pci',
    name: 'Pharmacy Council of India (PCI)',
    shortCode: 'PCI (National Statutory)',
    country: 'India',
    isOfficialRegulatoryBody: true,
    website: 'https://pci.nic.in',
  },
  {
    id: 'board-niper',
    name: 'National Institute of Pharmaceutical Education and Research (NIPER)',
    shortCode: 'NIPER Apex',
    country: 'India',
    isOfficialRegulatoryBody: true,
    website: 'https://niper.gov.in',
  },
  {
    id: 'board-rguhs',
    name: 'Rajiv Gandhi University of Health Sciences (RGUHS)',
    shortCode: 'RGUHS',
    country: 'India',
    state: 'Karnataka',
    isOfficialRegulatoryBody: false,
    website: 'https://rguhs.ac.in',
  },
  {
    id: 'board-aktu',
    name: 'Dr. A.P.J. Abdul Kalam Technical University (AKTU)',
    shortCode: 'AKTU / UPTU',
    country: 'India',
    state: 'Uttar Pradesh',
    isOfficialRegulatoryBody: false,
    website: 'https://aktu.ac.in',
  },
  {
    id: 'board-gtu',
    name: 'Gujarat Technological University (GTU)',
    shortCode: 'GTU',
    country: 'India',
    state: 'Gujarat',
    isOfficialRegulatoryBody: false,
    website: 'https://gtu.ac.in',
  },
  {
    id: 'board-muhs',
    name: 'Maharashtra University of Health Sciences (MUHS)',
    shortCode: 'MUHS',
    country: 'India',
    state: 'Maharashtra',
    isOfficialRegulatoryBody: false,
    website: 'https://muhs.ac.in',
  },
  {
    id: 'board-wbuhs',
    name: 'West Bengal University of Health Sciences (WBUHS)',
    shortCode: 'WBUHS',
    country: 'India',
    state: 'West Bengal',
    isOfficialRegulatoryBody: false,
    website: 'https://wbuhs.ac.in',
  },
];

// ====================================================
// 3. SYLLABUS REGULATIONS & SCHEMES (VERSION CONTROL)
// ====================================================

export const INITIAL_REGULATIONS: SyllabusRegulation[] = [
  {
    id: 'reg-pci-bpharm-2024',
    courseId: 'course-bpharm',
    universityBoardId: 'board-pci',
    regulationName: 'PCI Uniform B.Pharm Regulation 2024',
    academicYear: '2024-2025',
    version: '2024.1 (Latest Official)',
    effectiveYear: 2024,
    verificationStatus: 'official',
    officialDocUrl: 'https://pci.nic.in/pdf/B_Pharm_Uniform_Syllabus.pdf',
    sourceDocTitle: 'PCI Statutory Uniform Curriculum for B.Pharm 8-Semester Scheme',
    lastVerifiedDate: '2026-08-15',
    verifiedBy: 'RxScholar Academic Audit Panel & PCI Council Bulletin',
    notes: 'Official nationwide benchmark for all recognized Pharmacy institutions in India.',
  },
  {
    id: 'reg-pci-bpharm-2026',
    courseId: 'course-bpharm',
    universityBoardId: 'board-pci',
    regulationName: 'PCI B.Pharm NEP-Aligned Scheme 2026',
    academicYear: '2026-2027',
    version: '2026-NEP Draft/Verified',
    effectiveYear: 2026,
    verificationStatus: 'verified-source',
    officialDocUrl: 'https://pci.nic.in/drafts/NEP_BPharm_2026.pdf',
    sourceDocTitle: 'National Education Policy Aligned 4-Year B.Pharm Framework',
    lastVerifiedDate: '2026-08-20',
    verifiedBy: 'AICTE / PCI Taskforce',
    notes: 'Next-generation framework featuring enhanced AI in drug discovery, clinical AI, and translational modules.',
  },
  {
    id: 'reg-pci-dpharm-er2020',
    courseId: 'course-dpharm',
    universityBoardId: 'board-pci',
    regulationName: 'PCI D.Pharm Education Regulations ER-2020 / 2024',
    academicYear: '2024-2025',
    version: 'ER-2020.2',
    effectiveYear: 2020,
    verificationStatus: 'official',
    officialDocUrl: 'https://pci.nic.in/pdf/D_Pharm_ER_2020.pdf',
    sourceDocTitle: 'PCI Education Regulations 2020 for Diploma in Pharmacy',
    lastVerifiedDate: '2026-07-10',
    verifiedBy: 'PCI Executive Committee',
  },
  {
    id: 'reg-pci-pharmd-scheme',
    courseId: 'course-pharmd',
    universityBoardId: 'board-pci',
    regulationName: 'PCI Pharm.D 6-Year Clinical Regulations',
    academicYear: '2024-2025',
    version: 'PharmD-Rev4',
    effectiveYear: 2018,
    verificationStatus: 'official',
    officialDocUrl: 'https://pci.nic.in/pdf/PharmD_Syllabus.pdf',
    sourceDocTitle: 'Pharmacy Council of India Pharm.D Regulations & Hospital Internship Log',
    lastVerifiedDate: '2026-08-01',
  },
  {
    id: 'reg-pci-mpharm-scheme',
    courseId: 'course-mpharm',
    universityBoardId: 'board-pci',
    regulationName: 'PCI M.Pharm Uniform Curriculum Framework',
    academicYear: '2024-2025',
    version: 'M.Pharm-PCI-V3',
    effectiveYear: 2022,
    verificationStatus: 'official',
    officialDocUrl: 'https://pci.nic.in/pdf/M_Pharm_Syllabus.pdf',
    sourceDocTitle: 'Master of Pharmacy Specialized Course Structure & Research Regulations',
    lastVerifiedDate: '2026-07-28',
  },
  {
    id: 'reg-niper-jee-scheme',
    courseId: 'course-niper',
    universityBoardId: 'board-niper',
    regulationName: 'NIPER Apex PG & PhD Entrance Matrix 2026',
    academicYear: '2025-2026',
    version: 'NIPER-2026',
    effectiveYear: 2025,
    verificationStatus: 'verified-source',
    officialDocUrl: 'https://niper.gov.in/admissions/jee_syllabus.pdf',
    sourceDocTitle: 'NIPER Joint Entrance Examination Information Bulletin & Syllabus Guide',
    lastVerifiedDate: '2026-08-10',
  },
  {
    id: 'reg-gpat-official-scheme',
    courseId: 'course-gpat',
    universityBoardId: 'board-pci',
    regulationName: 'GPAT National Competitive Examination Matrix',
    academicYear: '2025-2026',
    version: 'GPAT-2026-Standard',
    effectiveYear: 2024,
    verificationStatus: 'official',
    sourceDocTitle: 'National Testing Agency / PCI Official GPAT Subject Weightage Guide',
    lastVerifiedDate: '2026-08-25',
  },
];

// ====================================================
// 4. SEMESTERS CATALOG
// ====================================================

export const INITIAL_SEMESTERS: SyllabusSemester[] = [
  // B.Pharm Semesters (PCI)
  { id: 'sem-bp-1', regulationId: 'reg-pci-bpharm-2024', semesterNumber: 1, semesterName: 'Semester 1' },
  { id: 'sem-bp-2', regulationId: 'reg-pci-bpharm-2024', semesterNumber: 2, semesterName: 'Semester 2' },
  { id: 'sem-bp-3', regulationId: 'reg-pci-bpharm-2024', semesterNumber: 3, semesterName: 'Semester 3' },
  { id: 'sem-bp-4', regulationId: 'reg-pci-bpharm-2024', semesterNumber: 4, semesterName: 'Semester 4' },
  { id: 'sem-bp-5', regulationId: 'reg-pci-bpharm-2024', semesterNumber: 5, semesterName: 'Semester 5' },
  { id: 'sem-bp-6', regulationId: 'reg-pci-bpharm-2024', semesterNumber: 6, semesterName: 'Semester 6' },
  { id: 'sem-bp-7', regulationId: 'reg-pci-bpharm-2024', semesterNumber: 7, semesterName: 'Semester 7' },
  { id: 'sem-bp-8', regulationId: 'reg-pci-bpharm-2024', semesterNumber: 8, semesterName: 'Semester 8' },

  // D.Pharm Years (ER-2020)
  { id: 'sem-dp-1', regulationId: 'reg-pci-dpharm-er2020', semesterNumber: 1, semesterName: 'Year 1 (Diploma)' },
  { id: 'sem-dp-2', regulationId: 'reg-pci-dpharm-er2020', semesterNumber: 2, semesterName: 'Year 2 (Diploma)' },

  // M.Pharm Semesters
  { id: 'sem-mp-1', regulationId: 'reg-pci-mpharm-scheme', semesterNumber: 1, semesterName: 'Semester 1 (Advanced Core)' },
  { id: 'sem-mp-2', regulationId: 'reg-pci-mpharm-scheme', semesterNumber: 2, semesterName: 'Semester 2 (Specialized Core)' },
  { id: 'sem-mp-3', regulationId: 'reg-pci-mpharm-scheme', semesterNumber: 3, semesterName: 'Semester 3 (Research Project & Journal Club)' },
  { id: 'sem-mp-4', regulationId: 'reg-pci-mpharm-scheme', semesterNumber: 4, semesterName: 'Semester 4 (Dissertation & Defense)' },

  // GPAT / Competitive / PhD / General
  { id: 'sem-gpat-core', regulationId: 'reg-gpat-official-scheme', semesterNumber: 1, semesterName: 'GPAT High-Yield Subject Modules' },
  { id: 'sem-niper-core', regulationId: 'reg-niper-jee-scheme', semesterNumber: 1, semesterName: 'NIPER JEE Advanced Modules' },
  { id: 'sem-phd-core', regulationId: 'reg-pci-mpharm-scheme', semesterNumber: 1, semesterName: 'Ph.D Research Methodology & Drug Delivery' },
  { id: 'sem-gen-core', regulationId: 'reg-pci-bpharm-2024', semesterNumber: 1, semesterName: 'General Pharmacy Core Modules' },
];

// ====================================================
// 5. SUBJECTS CATALOG
// ====================================================

export const INITIAL_SUBJECTS: SyllabusSubject[] = [
  // B.Pharm Semester 4
  {
    id: 'subj-bp404t',
    semesterId: 'sem-bp-4',
    subjectName: 'Pharmacology I',
    subjectCode: 'BP404T',
    theoryHours: 45,
    credits: 4,
    subjectCategory: 'pharmacology',
    description: 'Fundamental principles of pharmacodynamics, pharmacokinetics, and pharmacology of drugs acting on the peripheral nervous system (ANS, somatic) and autacoids.',
  },
  {
    id: 'subj-bp402t',
    semesterId: 'sem-bp-4',
    subjectName: 'Medicinal Chemistry I',
    subjectCode: 'BP402T',
    theoryHours: 45,
    credits: 4,
    subjectCategory: 'medicinal-chemistry',
    description: 'Structure-activity relationships (SAR), chemical synthesis, physicochemical properties, and biochemical mechanisms of autonomic and central active agents.',
  },
  {
    id: 'subj-bp403t',
    semesterId: 'sem-bp-4',
    subjectName: 'Physical Pharmaceutics II',
    subjectCode: 'BP403T',
    theoryHours: 45,
    credits: 4,
    subjectCategory: 'pharmaceutics',
    description: 'Colloidal dispersions, rheology, micromeritics, coarse dispersions (suspensions/emulsions), and drug stability kinetics.',
  },
  {
    id: 'subj-bp401t',
    semesterId: 'sem-bp-4',
    subjectName: 'Pharmaceutical Organic Chemistry III',
    subjectCode: 'BP401T',
    theoryHours: 45,
    credits: 4,
    subjectCategory: 'pharmaceutical-chemistry',
    description: 'Stereochemistry (optical/geometrical isomerism), heterocyclic compounds (synthesis & reactions), and medicinal significance.',
  },
  {
    id: 'subj-bp405t',
    semesterId: 'sem-bp-4',
    subjectName: 'Pharmacognosy & Phytochemistry I',
    subjectCode: 'BP405T',
    theoryHours: 45,
    credits: 4,
    subjectCategory: 'pharmacognosy',
    description: 'Plant tissue culture, secondary metabolites, classification of crude drugs, and evaluation techniques.',
  },

  // B.Pharm Semester 5
  {
    id: 'subj-bp501t',
    semesterId: 'sem-bp-5',
    subjectName: 'Medicinal Chemistry II',
    subjectCode: 'BP501T',
    theoryHours: 45,
    credits: 4,
    subjectCategory: 'medicinal-chemistry',
    description: 'SAR, mechanisms & synthesis of antihistamines, antineoplastic drugs, cardiovascular agents, diuretics, and endocrine drugs.',
  },
  {
    id: 'subj-bp502t',
    semesterId: 'sem-bp-5',
    subjectName: 'Industrial Pharmacy I',
    subjectCode: 'BP502T',
    theoryHours: 45,
    credits: 4,
    subjectCategory: 'industrial-pharmacy',
    description: 'Formulation, manufacturing, equipment, and quality control of tablets, capsules, parenterals, ophthalmic, and cosmetics.',
  },
  {
    id: 'subj-bp503t',
    semesterId: 'sem-bp-5',
    subjectName: 'Pharmacology II',
    subjectCode: 'BP503T',
    theoryHours: 45,
    credits: 4,
    subjectCategory: 'pharmacology',
    description: 'Pharmacology of drugs acting on cardiovascular system, renal system, autacoids, and endocrine system.',
  },

  // B.Pharm Semester 6
  {
    id: 'subj-bp604t',
    semesterId: 'sem-bp-6',
    subjectName: 'Biopharmaceutics & Pharmacokinetics',
    subjectCode: 'BP604T',
    theoryHours: 45,
    credits: 4,
    subjectCategory: 'pharmaceutics',
    description: 'Drug absorption mechanisms, bioavailability, bioequivalence (BA/BE), one & multi-compartment pharmacokinetic models, non-linear pharmacokinetics.',
  },
  {
    id: 'subj-bp605t',
    semesterId: 'sem-bp-6',
    subjectName: 'Pharmaceutical Biotechnology',
    subjectCode: 'BP605T',
    theoryHours: 45,
    credits: 4,
    subjectCategory: 'biotechnology',
    description: 'Recombinant DNA technology, monoclonal antibodies, vaccine design, enzyme immobilization, and protein therapeutics.',
  },

  // D.Pharm Year 2
  {
    id: 'subj-dp201',
    semesterId: 'sem-dp-2',
    subjectName: 'Pharmacology (D.Pharm)',
    subjectCode: 'ER20-21T',
    theoryHours: 75,
    credits: 3,
    subjectCategory: 'pharmacology',
    description: 'General pharmacology principles, routes of administration, classifications of major therapeutic drugs, and adverse reactions.',
  },
  {
    id: 'subj-dp202',
    semesterId: 'sem-dp-2',
    subjectName: 'Community Pharmacy & Management',
    subjectCode: 'ER20-22T',
    theoryHours: 75,
    credits: 3,
    subjectCategory: 'hospital-pharmacy',
    description: 'Patient counseling, prescription handling, inventory management, good pharmacy practice (GPP), and health screening services.',
  },

  // M.Pharm Pharmacology
  {
    id: 'subj-mph-pcol101',
    semesterId: 'sem-mp-1',
    subjectName: 'Advanced Pharmacology I',
    subjectCode: 'MPL101T',
    theoryHours: 60,
    credits: 4,
    subjectCategory: 'pharmacology',
    description: 'Receptor pharmacology, second messenger pathways, molecular mechanisms of neurotransmission, chronopharmacology, and pharmacogenomics.',
  },
  {
    id: 'subj-mph-pceut101',
    semesterId: 'sem-mp-1',
    subjectName: 'Modern Pharmaceutics',
    subjectCode: 'MPH101T',
    theoryHours: 60,
    credits: 4,
    subjectCategory: 'pharmaceutics',
    description: 'Preformulation testing, compaction physics, diffusion models, polymer science, and validated manufacturing technologies.',
  },

  // D.Pharm Year 1 (ER-2020)
  {
    id: 'subj-dp101',
    semesterId: 'sem-dp-1',
    subjectName: 'Pharmaceutics (D.Pharm)',
    subjectCode: 'ER20-11T',
    theoryHours: 75,
    credits: 3,
    subjectCategory: 'pharmaceutics',
    description: 'Packaging materials, pharmaceutical aids, unit operations, dosage forms, and Quality Control.',
  },
  {
    id: 'subj-dp102',
    semesterId: 'sem-dp-1',
    subjectName: 'Pharmaceutical Chemistry (D.Pharm)',
    subjectCode: 'ER20-12T',
    theoryHours: 75,
    credits: 3,
    subjectCategory: 'pharmaceutical-chemistry',
    description: 'Volumetric & limit tests, inorganic pharmaceuticals, heterocyclic chemistry, and medicinally active agents.',
  },
  {
    id: 'subj-dp103',
    semesterId: 'sem-dp-1',
    subjectName: 'Pharmacognosy (D.Pharm)',
    subjectCode: 'ER20-13T',
    theoryHours: 75,
    credits: 3,
    subjectCategory: 'pharmacognosy',
    description: 'Crude drug classification, phytochemical screening, alkaloids, glycosides, terpenoids, and herbal formulations.',
  },
  {
    id: 'subj-dp104',
    semesterId: 'sem-dp-1',
    subjectName: 'Human Anatomy & Physiology (D.Pharm)',
    subjectCode: 'ER20-14T',
    theoryHours: 75,
    credits: 3,
    subjectCategory: 'pharmacology',
    description: 'Body tissues, cardiovascular, nervous, respiratory, endocrine, renal, and digestive physiology.',
  },
  {
    id: 'subj-dp105',
    semesterId: 'sem-dp-1',
    subjectName: 'Social Pharmacy (D.Pharm)',
    subjectCode: 'ER20-15T',
    theoryHours: 75,
    credits: 3,
    subjectCategory: 'clinical-pharmacy',
    description: 'Preventive healthcare, national health programs, nutrition, pharmacoeconomics, and public health.',
  },
  // D.Pharm Year 2 additions
  {
    id: 'subj-dp203',
    semesterId: 'sem-dp-2',
    subjectName: 'Biochemistry & Clinical Pathology',
    subjectCode: 'ER20-23T',
    theoryHours: 75,
    credits: 3,
    subjectCategory: 'biochemistry',
    description: 'Carbohydrates, lipids, proteins, enzymes, organ function tests, and clinical pathology biomarkers.',
  },
  {
    id: 'subj-dp204',
    semesterId: 'sem-dp-2',
    subjectName: 'Pharmacotherapeutics',
    subjectCode: 'ER20-24T',
    theoryHours: 75,
    credits: 3,
    subjectCategory: 'clinical-pharmacy',
    description: 'Evidence-based drug therapy management of cardiovascular, endocrine, CNS, infectious, and renal disorders.',
  },
  {
    id: 'subj-dp205',
    semesterId: 'sem-dp-2',
    subjectName: 'Hospital & Clinical Pharmacy',
    subjectCode: 'ER20-25T',
    theoryHours: 75,
    credits: 3,
    subjectCategory: 'hospital-pharmacy',
    description: 'Hospital formulary, PTC, drug distribution, drug interactions, ADR monitoring, and therapeutic drug monitoring.',
  },
  {
    id: 'subj-dp206',
    semesterId: 'sem-dp-2',
    subjectName: 'Pharmacy Law & Ethics',
    subjectCode: 'ER20-26T',
    theoryHours: 75,
    credits: 3,
    subjectCategory: 'regulatory-affairs',
    description: 'Pharmacy Act 1948, Drugs & Cosmetics Act 1940 & Rules 1945, NDPS Act, DPCO, and pharmaceutical ethics.',
  },
  // M.Pharm Pharmaceutics Specializations (Sem 1 & Sem 2)
  {
    id: 'subj-mph-ndds102',
    semesterId: 'sem-mp-1',
    specializationId: 'spec-pceutics',
    subjectName: 'Drug Delivery Systems (NDDS)',
    subjectCode: 'MPH102T',
    theoryHours: 60,
    credits: 4,
    subjectCategory: 'pharmaceutics',
    description: 'Sustained/controlled release systems, liposomes, SLNs, NLCs, microspheres, gastroretentive & transdermal drug delivery.',
  },
  {
    id: 'subj-mph-reg104',
    semesterId: 'sem-mp-1',
    specializationId: 'spec-pceutics',
    subjectName: 'Pharmaceutical Regulatory Affairs',
    subjectCode: 'MPH104T',
    theoryHours: 60,
    credits: 4,
    subjectCategory: 'regulatory-affairs',
    description: 'ICH Q8/Q9/Q10 Quality by Design (QbD), CTD/eCTD dossiers, IND/NDA/ANDA filings, CDSCO, FDA & EMA regulations.',
  },
  {
    id: 'subj-mph-panal101',
    semesterId: 'sem-mp-1',
    specializationId: 'spec-panalysis',
    subjectName: 'Modern Pharmaceutical Analytical Techniques',
    subjectCode: 'MPA101T',
    theoryHours: 60,
    credits: 4,
    subjectCategory: 'pharmaceutical-analysis',
    description: 'UV-Vis, FT-IR, 1H/13C NMR, Mass Spectrometry (LC-MS/MS), HPLC/UPLC method development & ICH Q2(R2) validation.',
  },
  // GPAT High-Yield
  {
    id: 'subj-gpat-pcol',
    semesterId: 'sem-gpat-core',
    subjectName: 'GPAT High-Yield Pharmacology & Clinical Pearls',
    subjectCode: 'GPAT-PCOL',
    theoryHours: 50,
    credits: 5,
    subjectCategory: 'pharmacology',
    description: 'Receptor subtypes, drug of choice (DOC) tables, specific antidotes, adverse reaction syndromes, and clinical classification tricks.',
  },
];

// ====================================================
// 6. UNITS AND TOPICS CATALOG
// ====================================================

export const INITIAL_UNITS: SyllabusUnit[] = [
  // Units for BP404T Pharmacology I
  {
    id: 'unit-bp404t-u1',
    subjectId: 'subj-bp404t',
    unitNumber: 1,
    unitTitle: 'General Pharmacology & Pharmacodynamics',
    hours: 10,
    description: 'Introduction to pharmacology, routes of drug administration, drug absorption, distribution, metabolism, elimination, and molecular mechanisms of drug action.',
    topics: [
      {
        id: 'top-bp404t-u1-t1',
        unitId: 'unit-bp404t-u1',
        topicName: 'General Principles of Pharmacology & Routes of Drug Administration',
        subtopics: ['Definitions & branches of pharmacology', 'Enteral vs Parenteral routes', 'First-pass metabolism', 'Bioavailability comparison'],
        learningObjectives: ['Classify routes of administration with pros/cons', 'Understand therapeutic index and safety margin'],
        gpatWeightage: 'High',
        estimatedStudyMinutes: 45,
      },
      {
        id: 'top-bp404t-u1-t2',
        unitId: 'unit-bp404t-u1',
        topicName: 'Pharmacokinetics: Drug Absorption, Distribution, Metabolism & Excretion (ADME)',
        subtopics: ['Membrane transport mechanisms', 'Apparent Volume of Distribution (Vd)', 'Phase I & Phase II metabolic pathways (CYP450)', 'Renal clearance & half-life (t1/2)'],
        learningObjectives: ['Master Phase I functionalization vs Phase II conjugation', 'Calculate clearance, Vd, and elimination rate constant'],
        keyMolecules: ['Paracetamol', 'Phenytoin', 'Warfarin', 'Aspirin'],
        gpatWeightage: 'High',
        estimatedStudyMinutes: 60,
      },
      {
        id: 'top-bp404t-u1-t3',
        unitId: 'unit-bp404t-u1',
        topicName: 'Pharmacodynamics: Receptor Mechanisms & Signal Transduction',
        subtopics: ['G-Protein Coupled Receptors (GPCRs)', 'Ligand-Gated Ion Channels', 'Enzyme-Linked Receptors (RTKs)', 'Nuclear Receptors', 'Dose-Response Relationships (Agonists, Antagonists, Partial Agonists)'],
        learningObjectives: ['Understand second messengers (cAMP, IP3/DAG, cGMP)', 'Differentiate competitive vs non-competitive antagonism'],
        gpatWeightage: 'High',
        estimatedStudyMinutes: 50,
      },
    ],
  },
  {
    id: 'unit-bp404t-u2',
    subjectId: 'subj-bp404t',
    unitNumber: 2,
    unitTitle: 'Pharmacology of Drugs Acting on Peripheral Nervous System (PNS)',
    hours: 10,
    description: 'Organization of the Autonomic Nervous System (ANS), neurohumoral transmission, cholinergic neurotransmission, cholinergic agonists, anticholinesterases, and antimuscarinics.',
    topics: [
      {
        id: 'top-bp404t-u2-t1',
        unitId: 'unit-bp404t-u2',
        topicName: 'Organization of ANS & Neurohumoral Transmission',
        subtopics: ['Sympathetic vs Parasympathetic division', 'Synthesis, storage, release & termination of Acetylcholine & Noradrenaline', 'Cotransmission'],
        learningObjectives: ['Explain steps of cholinergic and adrenergic neurohumoral transmission'],
        gpatWeightage: 'Medium',
        estimatedStudyMinutes: 40,
      },
      {
        id: 'top-bp404t-u2-t2',
        unitId: 'unit-bp404t-u2',
        topicName: 'Cholinergic Agonists (Parasympathomimetics) & Anticholinesterases',
        subtopics: [
          'Direct-acting esters & alkaloids (Acetylcholine, Bethanechol, Pilocarpine)',
          'Reversible anticholinesterases (Neostigmine, Physostigmine, Pyridostigmine, Donepezil)',
          'Irreversible organophosphates & Oximes (Pralidoxime) in poisoning management',
          'Myasthenia Gravis & Glaucoma pharmacotherapy',
        ],
        learningObjectives: [
          'Detail muscarinic receptor subtypes (M1, M2, M3) distribution & effects',
          'Describe mechanism of acetylcholinesterase inhibition and aging of enzyme',
          'Explain management of Organophosphate poisoning',
        ],
        keyMolecules: ['Pilocarpine', 'Neostigmine', 'Physostigmine', 'Pralidoxime'],
        clinicalRelevance: 'Critical for acute glaucoma crisis, postoperative ileus, and myasthenia gravis treatment.',
        gpatWeightage: 'High',
        estimatedStudyMinutes: 55,
      },
      {
        id: 'top-bp404t-u2-t3',
        unitId: 'unit-bp404t-u2',
        topicName: 'Cholinergic Antagonists (Anticholinergics / Parasympatholytics)',
        subtopics: [
          'Natural belladonna alkaloids (Atropine, Scopolamine/Hyoscine)',
          'Synthetic & Semisynthetic antimuscarinics (Ipratropium, Tiotropium, Tropicamide, Dicyclomine, Oxybutynin)',
          'Atropine toxicity (Atropine flush, delirium) & Physostigmine antidote',
        ],
        learningObjectives: ['Compare quaternary vs tertiary antimuscarinics in COPD, motion sickness, and mydriasis'],
        keyMolecules: ['Atropine', 'Ipratropium Bromide', 'Tropicamide', 'Scopolamine'],
        gpatWeightage: 'High',
        estimatedStudyMinutes: 45,
      },
      {
        id: 'top-bp404t-u2-t4',
        unitId: 'unit-bp404t-u2',
        topicName: 'Adrenergic Agonists (Sympathomimetics) & Alpha/Beta Blockers',
        subtopics: [
          'Adrenoceptor subtypes (Alpha-1, Alpha-2, Beta-1, Beta-2, Beta-3)',
          'Catecholamines (Adrenaline, Noradrenaline, Isoprenaline, Dopamine, Dobutamine)',
          'Non-catecholamines (Salbutamol, Terbutaline, Clonidine, Phenylephrine)',
          'Alpha-blockers (Prazosin, Phenoxybenzamine) & Beta-blockers (Propranolol, Atenolol, Metoprolol, Carvedilol)',
        ],
        learningObjectives: ['Master cardiovascular actions of adrenaline vs noradrenaline', 'Classify cardioselective vs non-selective beta blockers'],
        keyMolecules: ['Adrenaline', 'Salbutamol', 'Propranolol', 'Prazosin'],
        gpatWeightage: 'High',
        estimatedStudyMinutes: 60,
      },
    ],
  },

  // Units for BP502T Industrial Pharmacy I
  {
    id: 'unit-bp502t-u1',
    subjectId: 'subj-bp502t',
    unitNumber: 1,
    unitTitle: 'Solid Dosage Forms: Tablets & Tablet Coating',
    hours: 10,
    description: 'Preformulation, tablet excipients, granulations (wet/dry/direct), tableting tooling, coating technologies, and IP/USP tablet evaluation tests.',
    topics: [
      {
        id: 'top-bp502t-u1-t1',
        unitId: 'unit-bp502t-u1',
        topicName: 'Tablet Excipients & Granulation Technologies',
        subtopics: ['Diluents, Binders, Disintegrants (superdisintegrants), Glidants, Lubricants', 'Wet granulation, Dry granulation, Direct compression'],
        learningObjectives: ['Select appropriate excipients for moisture-sensitive vs directly compressible APIs'],
        gpatWeightage: 'High',
        estimatedStudyMinutes: 50,
      },
      {
        id: 'top-bp502t-u1-t2',
        unitId: 'unit-bp502t-u1',
        topicName: 'Tableting Machine Tooling & Manufacturing Defects',
        subtopics: ['Rotary tablet presses, punch & die tooling (B tooling vs D tooling)', 'Capping, Lamination, Chipping, Cracking, Sticking, Picking, Mottling, Weight variation causes and remedies'],
        learningObjectives: ['Diagnose root causes of compression defects and formulate engineering solutions'],
        gpatWeightage: 'High',
        estimatedStudyMinutes: 45,
      },
      {
        id: 'top-bp502t-u1-t3',
        unitId: 'unit-bp502t-u1',
        topicName: 'Tablet Coating (Sugar, Film, Enteric) & Quality Control Assays',
        subtopics: [
          'Film forming polymers (HPMC, Ethylcellulose, Eudragit L100/S100, CAP)',
          'Fluidized bed coating & Perforated pan coaters (Accela-Cota)',
          'Evaluation: Hardness (Monsanto/Pfizer), Friability (Roche Friabilator), Disintegration (USP Apparatus), Dissolution testing (Apparatus 1 Basket & Apparatus 2 Paddle)',
        ],
        learningObjectives: ['Master USP/IP acceptance limits for weight variation, friability (<1.0%), and dissolution tolerances'],
        gpatWeightage: 'High',
        estimatedStudyMinutes: 60,
      },
    ],
  },

  // Units for BP604T Biopharmaceutics
  {
    id: 'unit-bp604t-u1',
    subjectId: 'subj-bp604t',
    unitNumber: 1,
    unitTitle: 'Drug Absorption & Biopharmaceutical Classification System (BCS)',
    hours: 10,
    description: 'Mechanisms of drug absorption, physicochemical and biological factors affecting absorption, and BCS classification.',
    topics: [
      {
        id: 'top-bp604t-u1-t1',
        unitId: 'unit-bp604t-u1',
        topicName: 'Biopharmaceutics Classification System (BCS) & Biowaiver Principles',
        subtopics: ['BCS Class I (High Sol/High Perm), Class II (Low Sol/High Perm), Class III, Class IV', 'Solubility & Permeability definitions (FDA/WHO guidelines)', 'In vitro-In vivo Correlation (IVIVC Level A, B, C)'],
        learningObjectives: ['Determine formulation enhancement strategies based on BCS quadrant', 'Apply criteria for BCS Class I & III biowaivers'],
        keyMolecules: ['Metoprolol', 'Ketoconazole', 'Cimetidine', 'Taxol'],
        gpatWeightage: 'High',
        estimatedStudyMinutes: 50,
      },
    ],
  },

  // Units for M.Pharm MPH102T Drug Delivery Systems (NDDS)
  {
    id: 'unit-mph-ndds-u1',
    subjectId: 'subj-mph-ndds102',
    unitNumber: 1,
    unitTitle: 'Lipid & Polymeric Nanocarriers (Liposomes, SLNs, NLCs, Microspheres)',
    hours: 12,
    description: 'Design, formulation excipients, preparation methods, characterization (PDI, zeta potential, EE%), stability, and ICH Q8 QbD optimization.',
    topics: [
      {
        id: 'top-mph-ndds-u1-t1',
        unitId: 'unit-mph-ndds-u1',
        topicName: 'Liposomes & Niosomes: Composition, Preparation & Characterization',
        subtopics: ['Phospholipids (PC, DSPC) & cholesterol role', 'Thin-film hydration, ethanol injection, reverse-phase evaporation', 'Entrapment efficiency, vesicle size (DLS), zeta potential, TEM', 'Stealth (PEGylated) liposomes & Doxil clinical applications'],
        learningObjectives: ['Design liposomal bilayers based on transition temperature (Tm)', 'Compare conventional vs stealth liposomes in tumor EPR targeting'],
        gpatWeightage: 'High',
        estimatedStudyMinutes: 65,
      },
      {
        id: 'top-mph-ndds-u1-t2',
        unitId: 'unit-mph-ndds-u1',
        topicName: 'Solid Lipid Nanoparticles (SLNs) & Nanostructured Lipid Carriers (NLCs)',
        subtopics: ['Solid lipids vs liquid lipids', 'High-pressure homogenization & microemulsion methods', 'Polymorphic transitions (alpha, beta-prime, beta) & drug expulsion prevention in NLCs'],
        learningObjectives: ['Explain why NLCs provide higher drug loading and stability over first-generation SLNs'],
        gpatWeightage: 'High',
        estimatedStudyMinutes: 60,
      },
      {
        id: 'top-mph-ndds-u1-t3',
        unitId: 'unit-mph-ndds-u1',
        topicName: 'Quality by Design (QbD) & Process Analytical Technology (PAT) in Formulation Development',
        subtopics: ['QTPP, CQA, CMA, CPP definitions (ICH Q8)', 'Design of Experiments (Box-Behnken, Central Composite Design)', 'Risk assessment (FMEA, Ishikawa) & PAT tools (NIR, Raman)'],
        learningObjectives: ['Construct Design Space & Control Strategy for pharmaceutical formulations'],
        gpatWeightage: 'High',
        estimatedStudyMinutes: 60,
      },
    ],
  },

  // Units for M.Pharm MPA101T Analytical Techniques
  {
    id: 'unit-mph-panal-u1',
    subjectId: 'subj-mph-panal101',
    unitNumber: 1,
    unitTitle: 'Chromatographic & Hyphenated Analytical Instrumentation',
    hours: 12,
    description: 'Principle, instrumentation components, stationary/mobile phases, detectors, troubleshooting, and ICH Q2(R2) method validation.',
    topics: [
      {
        id: 'top-mph-panal-u1-t1',
        unitId: 'unit-mph-panal-u1',
        topicName: 'High-Performance Liquid Chromatography (HPLC & UPLC) Instrumentation & Validation',
        subtopics: ['Reciprocating pumps, injectors, C18 reversed-phase columns', 'UV-PDA, fluorescence, RI, and MS detectors', 'System suitability (theoretical plates, tailing factor, resolution) & ICH Q2(R2) linearity, precision, accuracy, LOD/LOQ'],
        learningObjectives: ['Select stationary/mobile phase and detector by analyte polarity and chromophore', 'Diagnose peak tailing, fronting, and retention drift'],
        gpatWeightage: 'High',
        estimatedStudyMinutes: 65,
      },
    ],
  },

  // Units for D.Pharm ER20-11T Pharmaceutics
  {
    id: 'unit-dp101-u1',
    subjectId: 'subj-dp101',
    unitNumber: 1,
    unitTitle: 'Introduction to Dosage Forms & Pharmacopoeias',
    hours: 12,
    description: 'Indian Pharmacopoeia (IP), packaging materials (glass, plastic, metals, rubber), and classification of dosage forms.',
    topics: [
      {
        id: 'top-dp101-u1-t1',
        unitId: 'unit-dp101-u1',
        topicName: 'Classification of Dosage Forms & Indian Pharmacopoeia (IP) Overview',
        subtopics: ['Solid, liquid, semisolid, and gaseous dosage forms', 'Role of IP, BP, USP monographs', 'Types of pharmaceutical glass (Type I, II, III, NP)'],
        learningObjectives: ['Identify dosage form routes and appropriate primary containers'],
        gpatWeightage: 'Medium',
        estimatedStudyMinutes: 40,
      },
    ],
  },
];

// ====================================================
// 7. SAMPLE HIGH-YIELD READY-TO-READ GENERATED NOTES
// ====================================================

export const SAMPLE_GENERATED_PHARMACY_NOTE: GeneratedPharmacyNote = {
  id: 'note-gen-cholinergic-001',
  ownerId: 'system-admin',
  userId: 'system-admin',
  originType: 'admin-published',
  publicationStatus: 'published',
  noteType: 'complete-detailed',
  explanationLevel: 'standard-academic',
  adaptiveProfile: 'pharmacology',
  title: 'Comprehensive Study Notes: Cholinergic Agonists & Anticholinesterases',
  courseId: 'course-bpharm',
  courseName: 'Bachelor of Pharmacy (B.Pharm)',
  academicLevel: 'undergraduate',
  universityBoardId: 'board-pci',
  universityBoardName: 'Pharmacy Council of India (PCI)',
  regulationId: 'reg-pci-bpharm-2024',
  regulationName: 'PCI Uniform B.Pharm Regulation 2024',
  semesterName: 'Semester 4',
  subjectName: 'Pharmacology I',
  subjectCode: 'BP404T',
  unitNumber: 2,
  unitTitle: 'Pharmacology of Drugs Acting on Peripheral Nervous System (PNS)',
  topicName: 'Cholinergic Agonists (Parasympathomimetics) & Anticholinesterases',
  selectedTopics: ['Cholinergic Agonists & Anticholinesterases'],
  scope: 'topic',
  detailLevel: 'detailed-notes',
  englishLevel: 'standard',
  includedSections: [
    'definition',
    'introduction',
    'classification',
    'principle',
    'mechanism',
    'detailed-explanation',
    'examples',
    'advantages',
    'disadvantages',
    'applications',
    'diagrams',
    'tables',
    'flowcharts',
    'important-points',
    'exam-questions',
    'mcqs',
    'summary',
    'references',
  ],
  visualOptions: ['diagrams', 'flowcharts', 'tables', 'scientific-structures', 'visual-explanation'],
  wordCount: 2150,
  estimatedReadingMinutes: 11,
  userPersonalNotes: 'Key focus for GPAT: Physostigmine passes BBB (tertiary amine) used in Atropine poisoning, while Neostigmine (quaternary amine) does NOT pass BBB and is used in Myasthenia Gravis.',
  createdAt: '2026-08-28T14:30:00.000Z',
  updatedAt: '2026-08-28T14:30:00.000Z',
  scientificStructures: [
    {
      name: 'Pilocarpine',
      smiles: 'CCC1C(=O)OCC1CC2=CN=CN2C',
      formula: 'C11H16N2O2',
      mechanismRole: 'Direct Muscarinic M3 Agonist (Ciliary muscle contraction → Opens Trabecular Meshwork in Open-Angle Glaucoma)',
      pubchemCid: '5910',
      drugClass: 'Natural Imidazole Alkaloid / Cholinomimetic',
    },
    {
      name: 'Neostigmine',
      smiles: 'CN(C)C(=O)OC1=CC=CC(=C1)[N+](C)(C)C',
      formula: 'C12H19N2O2+',
      mechanismRole: 'Reversible Anticholinesterase (Carbamylation of AChE Esteratic Site) + Direct NMJ Nicotinic Agonist',
      pubchemCid: '4456',
      drugClass: 'Quaternary Ammonium Carbamate',
    },
    {
      name: 'Pralidoxime (2-PAM)',
      smiles: 'C[N+]1=CC=CC=C1/C=N/O',
      formula: 'C7H9N2O+',
      mechanismRole: 'Cholinesterase Reactivator (Nucleophilic attack on phosphorylated AChE before aging)',
      pubchemCid: '4940',
      drugClass: 'Pyridinium Oxime Antidote',
    },
  ],
  sections: [
    {
      id: 'sec-1',
      type: 'definition',
      title: '1. Definition & Terminology',
      content: `**Cholinergic Drugs (Cholinomimetics / Parasympathomimetics)** are therapeutic agents that mimic the biological actions of **Acetylcholine (ACh)** either by directly binding to and activating cholinergic receptors (Muscarinic $M_1-M_5$ and Nicotinic $N_M, N_N$) or indirectly by inhibiting the catabolic enzyme **Acetylcholinesterase (AChE)**, thereby prolonging endogenous acetylcholine residence in the synaptic cleft.`,
      isAiGenerated: true,
    },
    {
      id: 'sec-2',
      type: 'classification',
      title: '2. Comprehensive Pharmacological Classification',
      content: `### Class I: Direct-Acting Cholinergic Agonists
1. **Choline Esters**:
   - *Acetylcholine* (Endogenous neurotransmitter, rapidly hydrolyzed by pseudocholinesterase)
   - *Bethanechol* (Pure muscarinic agonist, resistant to AChE; selective for GI & Urinary bladder motility)
   - *Carbachol* (Mixed muscarinic and nicotinic agonist; used for intraocular miosis)
   - *Methacholine* (Predominantly muscarinic; diagnostic bronchial provocation test)

2. **Cholinomimetic Natural & Synthetic Alkaloids**:
   - *Pilocarpine* (Tertiary amine from *Pilocarpus jaborandi*; potent $M_3$ stimulator of salivary/lacrimal glands and ciliary muscle)
   - *Muscarine* (Mushroom toxin from *Amanita muscaria*; prototype pure muscarinic agent)
   - *Nicotine & Lobeline* (Selective nicotinic agonists)
   - *Cevimeline* (Selective $M_1/M_3$ agonist for Sjögren's syndrome)

---

### Class II: Indirect-Acting Anticholinesterases (AChE Inhibitors)
1. **Reversible Inhibitors**:
   - **Carbamates (Tertiary Amines - Lipophilic, Crosses BBB)**:
     - *Physostigmine (Eserine)*: Natural alkaloid from Calabar bean (*Physostigma venenosum*). Specific antidote for Atropine toxicity.
     - *Donepezil, Rivastigmine, Galantamine*: Centrally acting for Alzheimer's disease.
   - **Carbamates (Quaternary Ammonium - Polar, Do NOT cross BBB)**:
     - *Neostigmine*: Synthetic carbamate; DOC for Myasthenia Gravis and reversal of curare neuromuscular blockade.
     - *Pyridostigmine*: Longer duration of action than neostigmine; chronic maintenance in Myasthenia.
   - **Non-Carbamates / Alcohols**:
     - *Edrophonium (Tensilon)*: Ultra short-acting (5–15 min) electrostatic inhibitor; classic *Tensilon Test* for differentiating Myasthenic vs Cholinergic Crisis.

2. **Irreversible Inhibitors (Organophosphates - Covalent Phosphorylation)**:
   - *Echothiophate* (Ophthalmic miotic)
   - *Malathion, Parathion, Diazinon* (Agricultural Insecticides)
   - *Sarin, Soman, Tabun, VX* (Chemical warfare nerve gases)`,
      isAiGenerated: true,
    },
    {
      id: 'sec-3',
      type: 'mechanism',
      title: '3. Biochemical Mechanism of Action & Receptor Signaling',
      content: `### 1. Direct Receptor Transduction Cascades
- **$M_1, M_3, M_5$ Receptors**: Coupled to **$G_q$ Protein** $\\rightarrow$ Activates Phospholipase C (PLC) $\\rightarrow$ Hydrolyzes $PIP_2$ to Inositol 1,4,5-trisphosphate ($IP_3$) and Diacylglycerol ($DAG$).
  - $IP_3$ releases intracellular $Ca^{2+}$ from endoplasmic reticulum $\\rightarrow$ Smooth muscle contraction (GI, Bronchi, Bladder detrusor) and glandular secretion (saliva, sweat, lacrimal).
  - Vascular Endothelium ($M_3$): Triggers $Ca^{2+}$-dependent **Endothelial Nitric Oxide Synthase (eNOS)** $\\rightarrow$ Generates Nitric Oxide ($NO$) $\\rightarrow$ Diffuses to vascular smooth muscle $\\rightarrow$ Stimulates Soluble Guanylyl Cyclase $\\rightarrow$ $\\uparrow cGMP$ $\\rightarrow$ **Vasodilation & transient hypotension**.

- **$M_2, M_4$ Receptors**: Coupled to **$G_i/G_o$ Protein** $\\rightarrow$ Inhibits Adenylyl Cyclase $\\rightarrow$ $\\downarrow cAMP$ and opens inward-rectifying Potassium channels ($K_{Ach}$).
  - SA Node / AV Node ($M_2$): Hyperpolarization $\\rightarrow$ **Negative chronotropy ($\\downarrow$ Heart Rate)** and **Negative dromotropy ($\\downarrow$ AV conduction velocity)**.

---

### 2. Anticholinesterase Catalytic Cycle & Inhibition Kinetics
- **Normal ACh Hydrolysis**: ACh binds to AChE at the *Anionic Site* (attracts quaternary nitrogen) and *Esteratic Site* (Serine-200 hydroxyl). Acetylation of serine occurs, followed by instantaneous hydrolysis (microseconds). Turnover number: $3 \\times 10^5$ molecules/min.
- **Carbamylation (Neostigmine/Physostigmine)**: Transfers a carbamoyl group to Serine-200. Carbamoylated enzyme hydrolyzes very slowly (half-life of carbamylated AChE = 30 minutes to 6 hours), reversibly occupying the enzyme.
- **Organophosphate Phosphorylation**: Organophosphates transfer a dialkyl phosphate moiety to Serine-200 forming an extremely stable covalent P-O-Ser bond.
- **Enzyme Aging**: Over hours, one alkyl group spontaneously cleaves leaving a monoalkylphosphorylated enzyme with a negative charge. Once aged, **oximes CANNOT reactivate** the enzyme; de novo synthesis of AChE is required.`,
      isAiGenerated: true,
    },
    {
      id: 'sec-4',
      type: 'diagrams',
      title: '4. Structural Diagrams & Process Flowcharts',
      content: `\`\`\`mermaid
flowchart TD
    A[Action Potential Reaches Cholinergic Terminal] --> B[Voltage-Gated Ca2+ Influx]
    B --> C[Synaptotagmin Triggers SNARE Vesicle Fusion]
    C --> D[Acetylcholine Released into Synaptic Cleft]
    D --> E{Receptor Binding}
    E -->|M1 / M3 / M5| F[Gq Protein -> PLC -> IP3/DAG -> Ca2+ Rise]
    E -->|M2 / M4| G[Gi Protein -> Adenylyl Cyclase Inhibition & K+ Channel Activation]
    E -->|NM / NN| H[Ligand-Gated Na+ Channel Opening -> Rapid Depolarization]
    D --> I[AChE Hydrolysis to Acetate + Choline]
    I --> J[Choline High-Affinity Reuptake via CHT1]
    
    subgraph Therapeutic Modulation
        K[Neostigmine / Physostigmine] -.->|Inhibits| I
        L[Organophosphates Covalent Block] -.->|Irreversibly Halts| I
        M[Pralidoxime 2-PAM] -.->|Reactivates Unaged| I
    end
\`\`\``,
      isAiGenerated: true,
    },
    {
      id: 'sec-5',
      type: 'tables',
      title: '5. Comparative Pharmacology Table: Tertiary vs Quaternary Anticholinesterases',
      content: `| Parameter | Physostigmine (Eserine) | Neostigmine | Pyridostigmine | Edrophonium |
| :--- | :--- | :--- | :--- | :--- |
| **Chemical Class** | Tertiary Amine | Quaternary Ammonium | Quaternary Ammonium | Quaternary Amine Alcohol |
| **Origin** | Natural Alkaloid (*P. venenosum*) | Synthetic | Synthetic | Synthetic |
| **Blood-Brain Barrier (BBB)** | **Crosses freely (Lipophilic)** | **Does NOT cross (Polar)** | Does NOT cross | Does NOT cross |
| **Direct Nicotinic Action on NMJ** | Negligible | **Strong Direct Stimulant** | Moderate | Weak |
| **Duration of Action** | 2 – 4 hours | 2 – 4 hours | 4 – 6 hours (Longer) | 5 – 15 minutes (Ultra-short) |
| **Primary Clinical Indication** | **Atropine & Anticholinergic Poisoning** | **Myasthenia Gravis, Curare Reversal** | Chronic Myasthenia Maintenance | **Tensilon Diagnostic Test** |
| **Ophthalmic Use** | 0.25% solution for Glaucoma | Not typically used | No | No |`,
      isAiGenerated: true,
    },
    {
      id: 'sec-6',
      type: 'applications',
      title: '6. Therapeutic Indications & Clinical Applications',
      content: `1. **Ophthalmology (Glaucoma & Miosis)**:
   - *Pilocarpine (0.5%–4%)*: Lowers intraocular pressure (IOP) in primary open-angle glaucoma by contracting the ciliary muscle, pulling the scleral spur, and stretching the trabecular meshwork.
   - *Carbachol & Acetylcholine*: Instilled directly into the anterior chamber during cataract surgery for rapid intraoperative miosis.

2. **Neuromuscular Disorders (Myasthenia Gravis)**:
   - Autoimmune destruction of nicotinic $N_M$ receptors at the motor end plate.
   - *Neostigmine (0.5–2.5 mg SC/IM)* and *Pyridostigmine (60–180 mg PO q4h)* increase synaptic ACh concentration to overcome receptor deficit.
   - *Edrophonium Test (Tensilon 2 mg IV + 8 mg IV)*: Immediate transient improvement in muscle strength confirms Myasthenia Gravis.

3. **Gastrointestinal & Urinary Atony**:
   - *Bethanechol (10–50 mg PO)*: Non-obstructive postoperative urinary retention, neurogenic bladder, and postoperative paralytic ileus.

4. **Xerostomia & Sjögren's Syndrome**:
   - *Pilocarpine (5 mg PO TID)* and *Cevimeline (30 mg PO TID)* stimulate salivation and tear production.

5. **Toxicology & Poisoning Management**:
   - *Physostigmine (1–2 mg IV slow)*: Reversal of central and peripheral anticholinergic syndrome caused by Atropine, Belladonna, Datura, or tricyclic antidepressants (TCAs).
   - *Pralidoxime (1–2 g IV infusion in saline)*: Combined with high-dose Atropine for organophosphate insecticide poisoning.`,
      isAiGenerated: true,
    },
    {
      id: 'sec-7',
      type: 'important-points',
      title: '7. High-Yield GPAT & Exam Pearls',
      content: `* **DUMBBELSS Mnemonic for Cholinergic Crisis**: **D**iarrhea, **U**rination, **M**iosis, **B**radycardia, **B**ronchospasm, **E**mesis, **L**acrimation, **S**alivation, **S**weating.
* **Aging of AChE**: Cleavage of the second alkoxy group in phosphorylated AChE; once aged, oximes are ineffective. Must administer Pralidoxime within 24–36 hours!
* **Donepezil vs Tacrine**: Donepezil is selective for brain AChE with once-daily dosing and no hepatotoxicity, replacing older Tacrine.
* **Atropine Paradox**: Atropine in organophosphate poisoning blocks muscarinic manifestations, but does NOT reverse nicotinic skeletal muscle paralysis (ventilatory failure requires mechanical support and Pralidoxime).`,
      isAiGenerated: true,
    },
    {
      id: 'sec-8',
      type: 'exam-questions',
      title: '8. University & Exam Practice Questions',
      content: `### 10-Mark Long Essay Questions:
1. Classify anticholinesterases with chemical structures of representative drugs. Explain the catalytic mechanism of acetylcholinesterase, difference between reversible and irreversible inhibition, and management of acute organophosphate poisoning with rationale for Atropine and Pralidoxime.
2. Describe the pharmacology of Pilocarpine and Neostigmine under the headings of classification, mechanism of action, pharmacological effects, therapeutic uses, and adverse effects.

### 5-Mark Short Notes:
1. Compare Physostigmine and Neostigmine with respect to chemistry, BBB penetration, and therapeutic indications.
2. Outline the pharmacological rationale and procedure for the Tensilon Test in differentiating myasthenic crisis from cholinergic crisis.`,
      isAiGenerated: true,
    },
    {
      id: 'sec-9',
      type: 'mcqs',
      title: '9. Practice MCQs with Explanations',
      content: `**Q1. Which of the following anticholinesterases is preferred in the treatment of Atropine toxicity due to its ability to cross the blood-brain barrier?**
- A) Neostigmine
- B) Physostigmine [CORRECT]
- C) Pyridostigmine
- D) Edrophonium
*Rationale: Physostigmine is a tertiary amine alkaloid with lipophilic properties allowing rapid penetration through the blood-brain barrier to reverse both central (delirium, hallucinations) and peripheral manifestations of atropine toxicity. Neostigmine and pyridostigmine are quaternary ammonium compounds.*

**Q2. Pralidoxime reactivates acetylcholinesterase inhibited by organophosphates by:**
- A) Allosteric binding to the anionic site
- B) Nucleophilic attack on the phosphorus atom bound to serine hydroxyl [CORRECT]
- C) Competitive displacement of acetylcholine from muscarinic receptors
- D) Direct stimulation of nicotinic receptors
*Rationale: Pralidoxime contains an oxime group (=N-OH) with high nucleophilic affinity for the electrophilic phosphorus atom attached to the active serine-200 residue of phosphorylated AChE, regenerating the free active enzyme.*`,
      isAiGenerated: true,
    },
    {
      id: 'sec-10',
      type: 'summary',
      title: '10. Summary & Key Takeaways',
      content: `* Cholinergic agonists directly stimulate muscarinic and nicotinic receptors; anticholinesterases prevent acetylcholine degradation.
* $M_1/M_3/M_5$ act via $G_q-IP_3/DAG-Ca^{2+}$ causing contraction/secretion; $M_2$ acts via $G_i-\\downarrow cAMP-K^+$ channel opening causing cardiac slowing.
* Physostigmine (tertiary amine) treats Atropine poisoning; Neostigmine & Pyridostigmine (quaternary amines) treat Myasthenia Gravis.
* Organophosphate toxicity causes cholinergic crisis treated with Atropine (muscarinic blocker) and Pralidoxime (enzyme reactivator before aging occurs).`,
      isAiGenerated: true,
    },
    {
      id: 'sec-11',
      type: 'references',
      title: '11. Sources & References (Verified Real Citations)',
      content: `The following authoritative biomedical reference textbooks and official pharmacopoeial compendia were utilized to formulate these notes:

1. **Brunton, L. L., Hilal-Dandan, R., & Knollmann, B. C.** (2023). *Goodman & Gilman's: The Pharmacological Basis of Therapeutics* (14th ed., Chapters 8-10, "Neurotransmission: The Autonomic and Somatic Motor Nervous Systems"). McGraw Hill Medical.
2. **Tripathi, K. D.** (2021). *Essentials of Medical Pharmacology* (8th ed., Section 2, "Drugs Acting on Autonomic Nervous System", pp. 105-128). Jaypee Brothers Medical Publishers.
3. **Ritter, J. M., Flower, R., Henderson, G., Loke, Y. K., MacEwan, D., & Rang, H. P.** (2020). *Rang & Dale's Pharmacology* (9th ed., Chapter 14, "Cholinergic transmission"). Elsevier.
4. **Pharmacy Council of India (PCI)**. *Uniform B.Pharm Course Regulations & Syllabus for BP404T Pharmacology I*. Official PCI Statutory Curriculum Document, New Delhi.
5. **PubChem National Library of Medicine (NIH)**. *Compound Summary for CID 5910 (Pilocarpine) & CID 4456 (Neostigmine)*. https://pubchem.ncbi.nlm.nih.gov/`,
      isAiGenerated: true,
    },
  ],
  rawMarkdown: '',
  verifiedSources: [
    {
      id: 'src-1',
      title: "Goodman & Gilman's The Pharmacological Basis of Therapeutics (14th Edition)",
      authorOrOrg: 'Brunton, Hilal-Dandan & Knollmann / McGraw-Hill',
      publicationOrDb: 'McGraw-Hill Medical Textbook',
      yearOrDate: '2023',
      sectionOrIdentifier: 'Chapters 8, 9, 10: Autonomic & Somatic Neurotransmission',
      url: 'https://accesspharmacy.mhmedical.com/book.aspx?bookid=3191',
      sourceType: 'authoritative-textbook',
      verified: true,
      citationBadge: 'Official Textbook Reference',
      usedInSections: ['Mechanism', 'Classification', 'Pharmacology'],
    },
    {
      id: 'src-2',
      title: 'Essentials of Medical Pharmacology (8th Edition)',
      authorOrOrg: 'K.D. Tripathi, MD',
      publicationOrDb: 'Jaypee Brothers Medical Publishers',
      yearOrDate: '2021',
      sectionOrIdentifier: 'Section 2: Cholinergic Drugs & Anticholinesterases, pp. 105-128',
      url: 'https://www.jaypeedigital.com/book/9789352704996',
      sourceType: 'authoritative-textbook',
      verified: true,
      citationBadge: 'Core Indian Pharmacy Reference',
      usedInSections: ['Classification', 'Indications', 'GPAT Pearls'],
    },
    {
      id: 'src-3',
      title: 'PCI Statutory Uniform Syllabus for B.Pharm 4th Semester (BP404T)',
      authorOrOrg: 'Pharmacy Council of India (PCI)',
      publicationOrDb: 'PCI Official Gazette Regulations',
      yearOrDate: '2024',
      sectionOrIdentifier: 'Unit II: Drugs Acting on ANS',
      url: 'https://pci.nic.in/pdf/B_Pharm_Uniform_Syllabus.pdf',
      sourceType: 'official-regulatory',
      verified: true,
      citationBadge: 'Statutory Syllabus Standard',
      usedInSections: ['Syllabus Alignment', 'Learning Objectives'],
    },
    {
      id: 'src-4',
      title: 'PubChem Open Chemistry Database (Pilocarpine & Neostigmine Monographs)',
      authorOrOrg: 'National Center for Biotechnology Information (NCBI / NLM)',
      publicationOrDb: 'PubChem Chemical Knowledge Base',
      yearOrDate: '2026',
      sectionOrIdentifier: 'CID 5910 & CID 4456 2D/3D Structures & Pharmacology',
      url: 'https://pubchem.ncbi.nlm.nih.gov/compound/5910',
      sourceType: 'scientific-database',
      verified: true,
      citationBadge: 'Verified Chemical Structure Data',
      usedInSections: ['Chemical Structures', 'SMILES'],
    },
  ],
  informationSourcesAudit: [
    {
      claim: 'Physostigmine is a tertiary amine alkaloid that crosses the blood-brain barrier, making it the DOC for central anticholinergic toxicity.',
      sourceTitle: "Goodman & Gilman's 14th Ed. / K.D. Tripathi 8th Ed.",
      sourceUrl: 'https://accesspharmacy.mhmedical.com/book.aspx?bookid=3191',
      confidence: 0.99,
      verificationLevel: 'high',
    },
    {
      claim: 'M3 receptor stimulation triggers endothelial eNOS generating NO and relaxing vascular smooth muscle via cGMP elevation.',
      sourceTitle: "Rang & Dale's Pharmacology 9th Ed.",
      sourceUrl: 'https://www.sciencedirect.com/book/9780702074486/rang-and-dales-pharmacology',
      confidence: 0.98,
      verificationLevel: 'high',
    },
    {
      claim: 'Pralidoxime reactivates unaged AChE via nucleophilic oxime attack on phosphorylated active serine-200.',
      sourceTitle: "Goodman & Gilman's 14th Ed. Ch. 9",
      sourceUrl: 'https://accesspharmacy.mhmedical.com/book.aspx?bookid=3191',
      confidence: 0.99,
      verificationLevel: 'high',
    },
  ],
  qualityAudit: {
    hasMissingSections: false,
    repetitiveScore: 4,
    complexityFit: 'Perfect alignment with B.Pharm 4th Semester PCI Standards',
    unsupportedClaimsCount: 0,
    passedChecks: true,
    auditNotes: [
      'All 11 chosen format sections are populated with authentic pharmacological depth.',
      'Includes verified chemical SMILES and molecular representations for 3 key compounds.',
      'Includes authentic non-hallucinated textbook citations (Goodman & Gilman, K.D. Tripathi, Rang & Dale, PCI).',
      'Quality check passed with zero unsupported claims detected.',
    ],
  },
  relatedSyllabus: {
    previousTopic: { id: 'top-bp404t-u1-t3', name: 'Pharmacodynamics: Receptor Mechanisms & Signal Transduction' },
    nextTopic: { id: 'top-bp404t-u2-t3', name: 'Cholinergic Antagonists (Anticholinergics / Parasympatholytics)' },
    relatedTopics: [
      { id: 'top-bp404t-u2-t4', name: 'Adrenergic Agonists & Sympathomimetics', unitTitle: 'Unit 2 - Peripheral Nervous System' },
      { id: 'top-bp404t-u1-t2', name: 'Pharmacokinetics: ADME & CYP450', unitTitle: 'Unit 1 - General Principles' },
      { id: 'top-bp501t-u1-t1', name: 'Medicinal Chemistry of Cholinergic Agonists (SAR)', unitTitle: 'B.Pharm Sem 5 - Med Chem II' },
    ],
    recommendedNotes: [
      { id: 'note-gen-anticholinergic-002', title: 'Cholinergic Antagonists & Atropine Poisoning Management' },
      { id: 'note-gen-adrenoceptors-003', title: 'Adrenergic Neurotransmission & Beta-Blocker Classifications' },
    ],
    relatedResearchTopics: [
      'Novel Reversible Dual-Site AChE Inhibitors for Neurodegenerative Pathologies',
      'Targeted M3-Antagonist Nanocarriers in Severe Refractory COPD',
    ],
    relatedCompoundNames: ['Pilocarpine', 'Neostigmine', 'Physostigmine', 'Pralidoxime', 'Atropine', 'Acetylcholine'],
  },
  pricingBreakdown: {
    baseINR: 12,
    visualsINR: 10,
    academicLevelMultiplier: 1.0,
    discountINR: 0,
    totalINR: 22,
    paidViaCredits: true,
  },
};

// ====================================================
// 8. ADMIN-CONFIGURABLE DEFAULTS (TEMPLATES, PROMPTS, MODELS, SOURCES, TIERS)
// ====================================================

export const DEFAULT_PHARMACY_NOTE_TEMPLATES: PharmacyNoteTemplateConfig[] = [
  {
    id: 'tpl-complete-detailed',
    name: 'Complete Detailed Academic Note',
    description: 'Full textbook-grade structured note with definitions, classifications, mechanisms, diagrams, tables, examples, and exam review.',
    noteType: 'complete-detailed',
    adaptiveProfile: 'general-pharmacy',
    applicableLevels: ['diploma', 'undergraduate', 'postgraduate', 'doctoral', 'competitive', 'general', 'custom'],
    applicableSubjects: ['All'],
    defaultSections: [
      { type: 'definition', title: '1. Definition & Core Foundations', description: 'Concise scientific definition & context', required: true },
      { type: 'classification', title: '2. Classification & Taxonomy', description: 'Structured classes with prototype examples', required: true },
      { type: 'mechanism', title: '3. Principle & Mechanism', description: 'Molecular/physicochemical pathway', required: true },
      { type: 'detailed-explanation', title: '4. Detailed Technical Breakdown', description: 'Core parameters, formulations, and kinetics', required: true },
      { type: 'applications', title: '5. Practical & Clinical Applications', description: 'Therapeutic/industrial uses', required: true },
      { type: 'important-points', title: '6. High-Yield Key Points', description: 'Exam & competitive takeaways', required: true },
      { type: 'summary', title: '7. Concise Summary', description: 'Quick synthesis recap', required: true },
    ],
    defaultLengthWords: 1600,
    defaultExplanationLevel: 'standard-academic',
    formattingInstructions: 'Use clear hierarchical headings, bulleted takeaways, and non-fabricated verified references.',
    enabled: true,
    isDefault: true,
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'tpl-short-notes',
    name: 'Short Notes (5-Mark University Format)',
    description: 'Concise 500–750 word format tailored for 5-mark university short essay answers.',
    noteType: 'short-notes',
    adaptiveProfile: 'general-pharmacy',
    applicableLevels: ['diploma', 'undergraduate', 'postgraduate', 'general'],
    applicableSubjects: ['All'],
    defaultSections: [
      { type: 'definition', title: '1. Definition', description: 'Crisp 2-3 sentence definition', required: true },
      { type: 'principle', title: '2. Core Principle / Mechanism', description: 'Key scientific rationale', required: true },
      { type: 'important-points', title: '3. Salient Features & Applications', description: 'Bulleted exam-ready points', required: true },
      { type: 'summary', title: '4. Quick Recap', description: '2-3 line summary', required: true },
    ],
    defaultLengthWords: 650,
    defaultExplanationLevel: 'standard-academic',
    formattingInstructions: 'Keep paragraphs compact, highlight keywords in bold, and emphasize scoring bullet points.',
    enabled: true,
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'tpl-exam-oriented',
    name: 'Exam-Oriented University & Competitive Notes',
    description: 'Structured for university 10-mark/5-mark essays plus GPAT/NIPER high-yield pearls, mnemonics, and practice questions.',
    noteType: 'exam-oriented',
    adaptiveProfile: 'general-pharmacy',
    applicableLevels: ['diploma', 'undergraduate', 'competitive'],
    applicableSubjects: ['All'],
    defaultSections: [
      { type: 'definition', title: '1. Exam Definition & Scope', description: 'Scoring opening paragraph', required: true },
      { type: 'classification', title: '2. Memory-Friendly Classification', description: 'Structured classes + mnemonics', required: true },
      { type: 'mechanism', title: '3. Stepwise Mechanism / Flowchart', description: 'Exam-friendly causal cascade', required: true },
      { type: 'advantages', title: '4. Advantages, Limitations & Contraindications', description: 'Comparative bullet matrix', required: true },
      { type: 'important-points', title: '5. GPAT / NIPER High-Yield Pearls', description: 'Repeated exam differentiators', required: true },
      { type: 'exam-questions', title: '6. Practice Essay & Short Questions', description: 'Practice prompts (AI-generated practice only)', required: true },
    ],
    defaultLengthWords: 1400,
    defaultExplanationLevel: 'standard-academic',
    formattingInstructions: 'Explicitly tag AI-generated practice questions as AI practice material, never as real past-year papers.',
    enabled: true,
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'tpl-quick-revision',
    name: 'Quick Revision Cheat Sheet',
    description: 'Rapid last-day revision sheet with ultra-dense bullet points, mnemonics, key numbers, and comparison summary.',
    noteType: 'quick-revision',
    applicableLevels: ['diploma', 'undergraduate', 'postgraduate', 'competitive'],
    applicableSubjects: ['All'],
    defaultSections: [
      { type: 'important-points', title: '1. One-Glance Key Facts', description: 'High-yield bullet facts', required: true },
      { type: 'classification', title: '2. Snapshot Classification', description: 'Tree overview', required: true },
      { type: 'summary', title: '3. Memory Hooks & Exam Traps', description: 'Mnemonics and common mistakes', required: true },
    ],
    defaultLengthWords: 500,
    defaultExplanationLevel: 'easy-english',
    formattingInstructions: 'Maximum signal-to-noise ratio using concise bullets and comparison tables.',
    enabled: true,
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'tpl-conceptual',
    name: 'Conceptual Understanding (Beginner Friendly)',
    description: 'Builds intuition from scratch using everyday analogies before introducing scientific terminology.',
    noteType: 'conceptual-understanding',
    applicableLevels: ['diploma', 'undergraduate', 'general'],
    applicableSubjects: ['All'],
    defaultSections: [
      { type: 'introduction', title: '1. Intuition & Why It Matters', description: 'Accessible overview', required: true },
      { type: 'definition', title: '2. Core Concept Explained Simply', description: 'Plain language breakdown', required: true },
      { type: 'mechanism', title: '3. How It Works Step by Step', description: 'Sequential explanation', required: true },
      { type: 'examples', title: '4. Practical Examples & Analogies', description: 'Memorable pharmacy examples', required: true },
    ],
    defaultLengthWords: 1100,
    defaultExplanationLevel: 'beginner',
    formattingInstructions: 'Define every technical term when first introduced.',
    enabled: true,
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'tpl-advanced-research',
    name: 'Advanced Research & M.Pharm / PhD Notes',
    description: 'Postgraduate/doctoral depth covering molecular pathways, experimental characterization, QbD/PAT, limitations, and research gaps.',
    noteType: 'advanced-research',
    adaptiveProfile: 'pharmaceutics-research',
    applicableLevels: ['postgraduate', 'doctoral'],
    applicableSubjects: ['All'],
    defaultSections: [
      { type: 'introduction', title: '1. Research Context & Rationale', description: 'Current scientific landscape', required: true },
      { type: 'mechanism', title: '2. Molecular / Physicochemical Architecture', description: 'Deep mechanistic analysis', required: true },
      { type: 'detailed-explanation', title: '3. Formulation, Characterization & Analytical Methods', description: 'CQAs, particle sizing, assays, stability', required: true },
      { type: 'advantages', title: '4. Strengths, Scale-Up Barriers & Translational Gaps', description: 'Critical research appraisal', required: true },
      { type: 'references', title: '5. Evidence-Grounded Literature & Further Reading', description: 'Real PubMed/Crossref/PubChem citations', required: true },
    ],
    defaultLengthWords: 2000,
    defaultExplanationLevel: 'advanced-research',
    formattingInstructions: 'Separate established principles from recent study evidence; never fabricate experimental values or DOIs.',
    enabled: true,
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'tpl-practical-lab',
    name: 'Practical / Laboratory Manual Notes',
    description: 'Step-by-step laboratory procedure, principle, apparatus, reagents, calculations, observations, precautions, and viva Q&A.',
    noteType: 'practical-lab',
    applicableLevels: ['diploma', 'undergraduate', 'postgraduate'],
    applicableSubjects: ['All'],
    defaultSections: [
      { type: 'principle', title: '1. Aim & Scientific Principle', description: 'Objective and assay reaction/theory', required: true },
      { type: 'detailed-explanation', title: '2. Requirements & Stepwise Procedure', description: 'Apparatus, chemicals, and SOP steps', required: true },
      { type: 'applications', title: '3. Calculations, Precautions & Viva Insights', description: 'Formulas and troubleshooting', required: true },
    ],
    defaultLengthWords: 1000,
    defaultExplanationLevel: 'standard-academic',
    formattingInstructions: 'Include laboratory safety notes and realistic formula structure without fabricating measured readings.',
    enabled: true,
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'tpl-numerical-problem',
    name: 'Numerical & Pharmaceutical Calculation Notes',
    description: 'Formula derivations, variable definitions, unit conversions, and worked step-by-step calculation examples.',
    noteType: 'numerical-problem',
    applicableLevels: ['diploma', 'undergraduate', 'postgraduate', 'competitive'],
    applicableSubjects: ['All'],
    defaultSections: [
      { type: 'principle', title: '1. Governing Equations & Units', description: 'Formulas and SI/pharmaceutical units', required: true },
      { type: 'examples', title: '2. Worked Step-by-Step Numerical Problems', description: 'Clear unit-checked solutions', required: true },
      { type: 'important-points', title: '3. Common Calculation Pitfalls', description: 'Unit mismatch & log base traps', required: true },
    ],
    defaultLengthWords: 950,
    defaultExplanationLevel: 'standard-academic',
    formattingInstructions: 'Explicitly state units at every step of each worked calculation.',
    enabled: true,
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'tpl-qa-notes',
    name: 'Question & Answer (Q&A) Study Format',
    description: 'Structured question-and-model-answer guide covering probable conceptual, viva, and descriptive questions.',
    noteType: 'qa-notes',
    applicableLevels: ['diploma', 'undergraduate', 'postgraduate', 'competitive'],
    applicableSubjects: ['All'],
    defaultSections: [
      { type: 'exam-questions', title: '1. Structured Questions & Model Answers', description: 'Progressive Q&A walkthrough', required: true },
      { type: 'summary', title: '2. Quick Revision Checklist', description: 'Key takeaway check', required: true },
    ],
    defaultLengthWords: 1100,
    defaultExplanationLevel: 'standard-academic',
    formattingInstructions: 'Format clearly as numbered Q & A blocks with concise mark-worthy explanations.',
    enabled: true,
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'tpl-comparison-notes',
    name: 'Comparison & Differentiation Notes',
    description: 'Side-by-side comparison tables, mechanistic contrasts, and clinical/formulation selection guides.',
    noteType: 'comparison-notes',
    applicableLevels: ['diploma', 'undergraduate', 'postgraduate', 'competitive', 'general'],
    applicableSubjects: ['All'],
    defaultSections: [
      { type: 'introduction', title: '1. Comparative Scope', description: 'Items compared and clinical/formulation context', required: true },
      { type: 'tables', title: '2. Side-by-Side Comparison Matrix', description: 'Structured multi-parameter comparison', required: true },
      { type: 'important-points', title: '3. Selection Criteria & Key Contrasts', description: 'When to pick each option', required: true },
    ],
    defaultLengthWords: 900,
    defaultExplanationLevel: 'standard-academic',
    formattingInstructions: 'Include clean Markdown/structured comparison tables without ungrounded numerical claims.',
    enabled: true,
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'tpl-topic-summary',
    name: 'Topic Summary Capsule',
    description: 'Focused 1-page capsule highlighting definitions, core mechanism, applications, and key takeaways.',
    noteType: 'topic-summary',
    applicableLevels: ['diploma', 'undergraduate', 'postgraduate', 'general'],
    applicableSubjects: ['All'],
    defaultSections: [
      { type: 'definition', title: '1. Core Summary', description: 'Overview of topic', required: true },
      { type: 'important-points', title: '2. Key Takeaways & Clinical Significance', description: 'Must-know bullets', required: true },
    ],
    defaultLengthWords: 550,
    defaultExplanationLevel: 'standard-academic',
    formattingInstructions: 'Keep concise and scannable.',
    enabled: true,
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  // Adaptive Topic-Specific Profile Templates
  {
    id: 'tpl-adaptive-tablet',
    name: 'Adaptive Profile: Tablet Formulation & Manufacturing',
    description: 'Specialized section blueprint for tablet excipients, granulation, compression tooling, defects & IP/USP QC tests.',
    noteType: 'custom',
    adaptiveProfile: 'tablet-formulation',
    applicableLevels: ['diploma', 'undergraduate', 'postgraduate', 'competitive'],
    applicableSubjects: ['pharmaceutics', 'industrial-pharmacy'],
    defaultSections: [
      { type: 'definition', title: '1. Dosage Form Definition & Types of Tablets', description: 'Conventional, chewable, effervescent, coated, MR', required: true },
      { type: 'detailed-explanation', title: '2. Formulation Ingredients & Excipient Roles', description: 'Diluents, binders, disintegrants, glidants, lubricants', required: true },
      { type: 'flowcharts', title: '3. Manufacturing Methods (Wet, Dry, Direct Compression)', description: 'Process steps & rotary compression tooling', required: true },
      { type: 'advantages', title: '4. Processing Problems & Remedies', description: 'Capping, lamination, mottling, sticking, weight variation', required: true },
      { type: 'applications', title: '5. Quality Control & Pharmacopoeial Evaluation', description: 'Hardness, friability, weight variation, disintegration, dissolution', required: true },
    ],
    defaultLengthWords: 1700,
    defaultExplanationLevel: 'standard-academic',
    formattingInstructions: 'Adapt sections specifically to solid dosage manufacturing and compendial QC.',
    enabled: true,
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'tpl-adaptive-instrument',
    name: 'Adaptive Profile: Analytical Instrument (HPLC / UV / IR / NMR)',
    description: 'Tailored structure for analytical instruments: principle, instrumentation components, block diagram, applications & troubleshooting.',
    noteType: 'custom',
    adaptiveProfile: 'analytical-instrument',
    applicableLevels: ['undergraduate', 'postgraduate', 'doctoral', 'competitive'],
    applicableSubjects: ['pharmaceutical-analysis'],
    defaultSections: [
      { type: 'definition', title: '1. Analytical Introduction & Theoretical Principle', description: 'Physical/chemical law governing detection', required: true },
      { type: 'diagrams', title: '2. Instrumentation & Component Block Architecture', description: 'Source/pump, injector, column/sample cell, detector', required: true },
      { type: 'detailed-explanation', title: '3. Working Steps & Method Parameters', description: 'Mobile/stationary phases, wavelengths, calibration', required: true },
      { type: 'applications', title: '4. Pharmaceutical Applications, Advantages & Limitations', description: 'Assays, impurity profiling, ICH Q2(R2) parameters', required: true },
      { type: 'important-points', title: '5. Calibration, System Suitability & Troubleshooting', description: 'Common artifacts & remedies', required: true },
    ],
    defaultLengthWords: 1650,
    defaultExplanationLevel: 'detailed-scientific',
    formattingInstructions: 'Include a valid instrumentation block diagram specification and system suitability checklist.',
    enabled: true,
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
];

export const DEFAULT_PHARMACY_AI_PROMPTS: PharmacyAIPromptConfig[] = [
  {
    id: 'prompt-note-generation',
    name: 'Primary Syllabus-Aligned Pharmacy Note Section Generator',
    featureKey: 'note_generation',
    description: 'Generates an individual syllabus-aligned study note section calibrated to academic level, note type, explanation depth, and verified sources.',
    systemInstruction:
      'You are an authoritative academic pharmacist and pharmacy educator. Follow strict scientific accuracy. Never invent PMIDs, DOIs, clinical trial numbers, pharmacopoeial specification values, or past-year exam claims. Separate established consensus from cited study findings and illustrative AI examples.',
    userPromptTemplate:
      'Generate the section "{{sectionTitle}}" (type: {{sectionType}}) for the pharmacy study note on "{{topicName}}".\nCourse: {{courseName}} ({{academicLevel}}) | Subject: {{subjectName}} ({{subjectCode}}) | Regulation: {{regulationName}}\nNote Type: {{noteType}} | Explanation Level: {{explanationLevel}} | Topic Profile: {{adaptiveProfile}}\nTarget Section Depth: {{targetWords}} words.\nAdditional instructions: {{customPromptNotes}}\n\nRetrieved Real Sources Context:\n{{sourcesContext}}\n\nSyllabus Context:\n{{syllabusContext}}\n\nReturn structured JSON: { "title": "...", "markdown": "...", "claimAudit": [{ "claim": "...", "classification": "Established Scientific Knowledge | Supported by Cited Study | Educational Explanation | Theoretical or Proposed Hypothesis | AI-Generated Illustrative Example | Unverified — Needs Confirmation", "sourceTitle": "..." }] }',
    variables: [
      'sectionTitle',
      'sectionType',
      'topicName',
      'courseName',
      'academicLevel',
      'subjectName',
      'subjectCode',
      'regulationName',
      'noteType',
      'explanationLevel',
      'adaptiveProfile',
      'targetWords',
      'customPromptNotes',
      'sourcesContext',
      'syllabusContext',
    ],
    enabled: true,
    isDefaultForFeature: true,
    currentVersion: 1,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'prompt-inline-explanation',
    name: 'Interactive Selection & Concept Explanation Prompt',
    featureKey: 'inline_explanation',
    description: 'Handles Explain This, Beginner, Deep, Step-by-Step, Example, Compare, Why & How, and Context-Aware Ask AI inside notes.',
    systemInstruction:
      'You are a patient, scientifically rigorous pharmacy tutor. Explain concepts clearly without fabricating experimental measurements or fake citations.',
    userPromptTemplate:
      'Action: {{action}} | Target Level: {{academicLevel}}\nNote Topic: {{topicName}} ({{subjectName}})\nSelected Concept / Text:\n{{selectedText}}\nQuestion / Comparison Target: {{question}}\nNote Context:\n{{noteContext}}\n\nProvide a clear, well-structured markdown explanation.',
    variables: ['action', 'academicLevel', 'topicName', 'subjectName', 'selectedText', 'question', 'noteContext'],
    enabled: true,
    isDefaultForFeature: true,
    currentVersion: 1,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'prompt-diagram-generation',
    name: 'Pharmacy Scientific Diagram & Flowchart Generator',
    featureKey: 'diagram_generation',
    description: 'Produces clean Mermaid flowchart/block/pathway specifications plus node-edge JSON for interactive SVG rendering.',
    systemInstruction:
      'Generate clear conceptual diagrams for pharmaceutical sciences. Always flag whether a diagram is a conceptual illustration.',
    userPromptTemplate:
      'Create a {{diagramType}} diagram for "{{topicName}}" ({{subjectName}}, {{academicLevel}}).\nContext: {{context}}\nReturn ONLY valid JSON: { "title": "...", "caption": "...", "mermaidSyntax": "flowchart TD\\n  A[...] --> B[...]", "nodes": [{ "id": "A", "label": "...", "sublabel": "...", "group": "..." }], "edges": [{ "from": "A", "to": "B", "label": "..." }], "isConceptualIllustration": true }',
    variables: ['diagramType', 'topicName', 'subjectName', 'academicLevel', 'context'],
    enabled: true,
    isDefaultForFeature: true,
    currentVersion: 1,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'prompt-table-generation',
    name: 'Academic Comparison & Reference Table Generator',
    featureKey: 'table_generation',
    description: 'Generates structured academic comparison tables with explicit verification/illustrative notes.',
    systemInstruction:
      'Create accurate, well-organized pharmaceutical tables. Never fabricate numerical experimental data or clinical trial percentages; mark qualitative comparisons clearly.',
    userPromptTemplate:
      'Generate a comparative academic table for "{{topicName}}" focusing on: {{focus}} ({{academicLevel}}).\nContext: {{context}}\nReturn ONLY valid JSON: { "title": "...", "caption": "...", "headers": ["..."], "rows": [["..."]], "sourceNote": "...", "isIllustrativeOrEstimated": false }',
    variables: ['topicName', 'focus', 'academicLevel', 'context'],
    enabled: true,
    isDefaultForFeature: true,
    currentVersion: 1,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'prompt-exam-questions',
    name: 'Exam Prep Question Generator (All 9 Formats)',
    featureKey: 'mcq_question_generation',
    description: 'Generates MCQs, Very Short, Short, Long, Fill-in-Blank, True/False, Match, Case-Based, and Numerical questions.',
    systemInstruction:
      'Generate original educational practice questions only. NEVER claim any AI-generated question is a real previous-year university or GPAT/NIPER question.',
    userPromptTemplate:
      'Generate {{count}} practice questions of format(s) [{{formats}}] at difficulty "{{difficulty}}" for topic "{{topicName}}" ({{subjectName}}, {{academicLevel}}).\nSource Material:\n{{context}}\nReturn ONLY valid JSON: { "questions": [{ "format": "mcq|very-short|short|long|fill-blank|true-false|match-following|case-based|numerical", "question": "...", "options": [{"id":"a","text":"..."}], "matchPairs": [{"left":"...","right":"..."}], "correctAnswer": "...", "explanation": "...", "stepByStepSolution": "...", "units": "...", "difficulty": "Easy|Medium|Hard", "topic": "...", "subtopic": "..." }] }',
    variables: ['count', 'formats', 'difficulty', 'topicName', 'subjectName', 'academicLevel', 'context'],
    enabled: true,
    isDefaultForFeature: true,
    currentVersion: 1,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'prompt-flashcards',
    name: 'Active-Recall Flashcards Generator',
    featureKey: 'flashcard_generation',
    description: 'Generates active-recall flashcards with concise fronts, scientific backs, and memory hooks.',
    systemInstruction: 'Create high-yield active-recall pharmacy flashcards.',
    userPromptTemplate:
      'Create {{count}} flashcards for "{{topicName}}" ({{subjectName}}).\nNotes:\n{{context}}\nReturn ONLY valid JSON: { "flashcards": [{ "front": "...", "back": "...", "memoryHook": "...", "difficulty": "Easy|Medium|Hard", "subtopic": "..." }] }',
    variables: ['count', 'topicName', 'subjectName', 'context'],
    enabled: true,
    isDefaultForFeature: true,
    currentVersion: 1,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'prompt-study-tools',
    name: '10 AI Study Tools Prompt',
    featureKey: 'summary_study_tools',
    description: 'Supports Summarizer, Important Points, Mnemonics, Concept Map, Glossary, Formula Assistant, Numerical Solver, Topic Comparison, and Learning Path.',
    systemInstruction: 'You are an expert pharmacy study coach. Provide structured, accurate study aids.',
    userPromptTemplate:
      'Run study tool "{{toolType}}" on "{{topicName}}" ({{subjectName}}, {{academicLevel}}).\nInput / Comparison Target: {{inputQuery}}\nNote Context:\n{{context}}\nReturn ONLY valid JSON with keys: "title", "markdown", "items" (array of structured objects matching the tool).',
    variables: ['toolType', 'topicName', 'subjectName', 'academicLevel', 'inputQuery', 'context'],
    enabled: true,
    isDefaultForFeature: true,
    currentVersion: 1,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'prompt-syllabus-extraction',
    name: 'Syllabus Parser & Structuring Prompt',
    featureKey: 'syllabus_extraction',
    description: 'Extracts structured Subjects -> Units -> Topics/Subtopics from uploaded syllabus text or image.',
    systemInstruction: 'Extract ONLY topics and subjects genuinely present in the supplied syllabus content. Never invent curriculum units.',
    userPromptTemplate:
      'Extract Subjects, Units, and Topics/Subtopics from this pharmacy syllabus document ({{courseName}}, {{academicLevel}}):\n\n{{rawText}}\n\nReturn ONLY valid JSON: { "subjects": [{ "subjectCode": "...", "subjectName": "...", "semesterOrYear": "...", "units": [{ "unitNumber": 1, "unitTitle": "...", "hours": 10, "topics": [{ "topicName": "...", "subtopics": ["..."] }] }] }] }',
    variables: ['courseName', 'academicLevel', 'rawText'],
    enabled: true,
    isDefaultForFeature: true,
    currentVersion: 1,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'prompt-quality-audit',
    name: 'Scientific Quality & Claim Audit Prompt',
    featureKey: 'quality_audit',
    description: 'Checks relevance, academic level, organization, terminology, unit consistency, repetition, and unsupported claims.',
    systemInstruction: 'Audit pharmaceutical study notes rigorously for scientific accuracy and unsupported claims.',
    userPromptTemplate:
      'Audit these study notes for {{academicLevel}} level ({{topicName}}):\n{{context}}\nSources attached: {{sourcesCount}}\nReturn JSON: { "relevanceScore": 0-100, "organizationScore": 0-100, "terminologyScore": 0-100, "repetitiveScore": 0-100, "internalConsistencyPassed": true, "unitConsistencyPassed": true, "missingConcepts": ["..."], "unsupportedClaimsCount": 0, "auditNotes": ["..."] }',
    variables: ['academicLevel', 'topicName', 'context', 'sourcesCount'],
    enabled: true,
    isDefaultForFeature: true,
    currentVersion: 1,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  },
];

export const DEFAULT_PHARMACY_AI_SETTINGS: PharmacyAISettingsConfig = {
  id: 'global',
  featureEnabled: true,
  activeModel: 'gemini-4-hydrogen',
  fallbackModel: 'gemini-3.1-flash-lite',
  models: [
    {
      modelId: 'gemini-4-hydrogen',
      displayName: 'Gemini 4 Hydrogen (Balanced)',
      role: 'default',
      enabled: true,
      supportsThinkingLevel: true,
      maxOutputTokensCap: 8192,
      description: 'Primary high-speed academic note & structured JSON generator.',
    },
    {
      modelId: 'gemini-4-neon',
      displayName: 'Gemini 4 Neon (Deep Research)',
      role: 'reasoning',
      enabled: true,
      supportsThinkingLevel: true,
      maxOutputTokensCap: 16384,
      description: 'Deep mechanistic pharmacology, M.Pharm/PhD synthesis, and scientific auditing.',
    },
    {
      modelId: 'gemini-3.1-flash-lite',
      displayName: 'Gemini 3.1 Flash Lite (Fast Fallback)',
      role: 'fast',
      enabled: true,
      supportsThinkingLevel: false,
      maxOutputTokensCap: 8192,
      description: 'Ultra-fast flashcards, quick summaries, and fallback resiliency.',
    },
  ],
  featureModels: {
    note_generation: 'gemini-4-hydrogen',
    topic_specific: 'gemini-4-hydrogen',
    inline_explanation: 'gemini-4-hydrogen',
    simple_language: 'gemini-3.1-flash-lite',
    advanced_explanation: 'gemini-4-neon',
    diagram_generation: 'gemini-4-hydrogen',
    table_generation: 'gemini-4-hydrogen',
    mcq_question_generation: 'gemini-4-hydrogen',
    flashcard_generation: 'gemini-3.1-flash-lite',
    summary_study_tools: 'gemini-4-hydrogen',
    numerical_solver: 'gemini-4-neon',
    syllabus_extraction: 'gemini-4-hydrogen',
    quality_audit: 'gemini-4-neon',
  },
  temperature: 0.25,
  topP: 0.92,
  maxOutputTokens: 4096,
  requestTimeoutMs: 45000,
  maxRetries: 2,
  dailyGlobalRequestLimit: 2500,
  errorBehavior: 'retry_then_fallback',
  spacedRepetition: {
    defaultEaseFactor: 2.5,
    minEaseFactor: 1.3,
    firstIntervalDays: 1,
    secondIntervalDays: 3,
    easyBonusMultiplier: 1.3,
    hardIntervalMultiplier: 1.2,
  },
  updatedAt: '2026-09-01T00:00:00.000Z',
};

export const DEFAULT_PHARMACY_TRUSTED_SOURCES: PharmacyTrustedSourceConfig[] = [
  {
    id: 'psrc-pubmed',
    name: 'PubMed / NCBI Entrez',
    category: 'biomedical-literature',
    baseUrl: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils',
    priority: 1,
    updateFrequency: 'real-time',
    enabled: true,
    requiresApiKey: false,
    notes: 'Peer-reviewed biomedical & pharmacology abstracts and PMIDs.',
  },
  {
    id: 'psrc-pmc',
    name: 'PubMed Central (PMC)',
    category: 'biomedical-literature',
    baseUrl: 'https://pmc.ncbi.nlm.nih.gov',
    priority: 2,
    updateFrequency: 'real-time',
    enabled: true,
    requiresApiKey: false,
    notes: 'Open-access full-text biomedical journal archive.',
  },
  {
    id: 'psrc-europepmc',
    name: 'Europe PMC',
    category: 'biomedical-literature',
    baseUrl: 'https://www.ebi.ac.uk/europepmc/webservices/rest',
    priority: 3,
    updateFrequency: 'real-time',
    enabled: true,
    requiresApiKey: false,
    notes: 'Open biomedical research metadata and full-text links.',
  },
  {
    id: 'psrc-crossref',
    name: 'Crossref Metadata API',
    category: 'academic-index',
    baseUrl: 'https://api.crossref.org/works',
    priority: 4,
    updateFrequency: 'real-time',
    enabled: true,
    requiresApiKey: false,
    notes: 'Authoritative DOI registration and bibliographic verification.',
  },
  {
    id: 'psrc-openalex',
    name: 'OpenAlex Scholarly Graph',
    category: 'academic-index',
    baseUrl: 'https://api.openalex.org/works',
    priority: 5,
    updateFrequency: 'real-time',
    enabled: true,
    requiresApiKey: false,
    notes: 'Open scholarly citation graph and open-access URL resolution.',
  },
  {
    id: 'psrc-pubchem',
    name: 'PubChem PUG REST (NIH)',
    category: 'chemical-structural',
    baseUrl: 'https://pubchem.ncbi.nlm.nih.gov/rest/pug',
    priority: 6,
    updateFrequency: 'real-time',
    enabled: true,
    requiresApiKey: false,
    notes: 'Validated chemical CIDs, IUPAC names, Molecular Formulas, and Canonical SMILES.',
  },
  {
    id: 'psrc-uniprot',
    name: 'UniProt Protein Knowledgebase',
    category: 'chemical-structural',
    baseUrl: 'https://rest.uniprot.org',
    priority: 7,
    updateFrequency: 'weekly',
    enabled: true,
    requiresApiKey: false,
    notes: 'Receptor targets, enzymes, and molecular protein sequences.',
  },
  {
    id: 'psrc-pdb',
    name: 'RCSB Protein Data Bank (PDB)',
    category: 'chemical-structural',
    baseUrl: 'https://data.rcsb.org',
    priority: 8,
    updateFrequency: 'weekly',
    enabled: true,
    requiresApiKey: false,
    notes: '3D macromolecular structural records.',
  },
  {
    id: 'psrc-who',
    name: 'World Health Organization (WHO)',
    category: 'regulatory-guideline',
    baseUrl: 'https://www.who.int',
    priority: 9,
    updateFrequency: 'weekly',
    enabled: true,
    requiresApiKey: false,
    notes: 'WHO Essential Medicines, INN, and GMP pharmacopoeial standards.',
  },
  {
    id: 'psrc-cdsco',
    name: 'CDSCO India',
    category: 'regulatory-guideline',
    baseUrl: 'https://cdsco.gov.in',
    priority: 10,
    updateFrequency: 'weekly',
    enabled: true,
    requiresApiKey: false,
    notes: 'Central Drugs Standard Control Organisation guidelines and New Drugs rules.',
  },
  {
    id: 'psrc-fda',
    name: 'U.S. FDA / openFDA',
    category: 'regulatory-guideline',
    baseUrl: 'https://api.fda.gov',
    priority: 11,
    updateFrequency: 'real-time',
    enabled: true,
    requiresApiKey: false,
    notes: 'FDA drug labeling, safety communications, and BCS/BA-BE guidances.',
  },
  {
    id: 'psrc-ema',
    name: 'European Medicines Agency (EMA)',
    category: 'regulatory-guideline',
    baseUrl: 'https://www.ema.europa.eu',
    priority: 12,
    updateFrequency: 'weekly',
    enabled: true,
    requiresApiKey: false,
    notes: 'EMA scientific guidelines and EPARs.',
  },
  {
    id: 'psrc-ich',
    name: 'ICH Quality & Clinical Guidelines',
    category: 'regulatory-guideline',
    baseUrl: 'https://www.ich.org',
    priority: 13,
    updateFrequency: 'monthly',
    enabled: true,
    requiresApiKey: false,
    notes: 'ICH Q1-Q14 Quality (QbD, Validation, Stability), E6 GCP, and M4 CTD.',
  },
];

export const DEFAULT_PHARMACY_MEMBERSHIP_LIMITS: PharmacyMembershipTierLimit[] = [
  {
    planId: 'free',
    planName: 'Free Scholar',
    enabled: true,
    dailyNoteGenerations: 5,
    monthlyNoteGenerations: 60,
    dailyToolActions: 20,
    maxSavedNotes: 50,
    maxUserSyllabi: 3,
    allowAdvancedResearchNotes: true,
    allowAIExplanations: true,
    allowDiagramsAndStructures: true,
    allowExamPrepGenerator: true,
    allowFlashcardsSpacedRepetition: true,
    allowSyllabusExtraction: true,
    allowPdfDocxExport: true,
    notes: 'Starter tier for students.',
  },
  {
    planId: 'premium',
    planName: 'Scholar Premium',
    enabled: true,
    dailyNoteGenerations: 30,
    monthlyNoteGenerations: 400,
    dailyToolActions: 150,
    maxSavedNotes: 500,
    maxUserSyllabi: 20,
    allowAdvancedResearchNotes: true,
    allowAIExplanations: true,
    allowDiagramsAndStructures: true,
    allowExamPrepGenerator: true,
    allowFlashcardsSpacedRepetition: true,
    allowSyllabusExtraction: true,
    allowPdfDocxExport: true,
    notes: 'Expanded daily capacity and syllabus tracking.',
  },
  {
    planId: 'professional',
    planName: 'Research Pro / Faculty',
    enabled: true,
    dailyNoteGenerations: 150,
    monthlyNoteGenerations: 2500,
    dailyToolActions: 1000,
    maxSavedNotes: 5000,
    maxUserSyllabi: 100,
    allowAdvancedResearchNotes: true,
    allowAIExplanations: true,
    allowDiagramsAndStructures: true,
    allowExamPrepGenerator: true,
    allowFlashcardsSpacedRepetition: true,
    allowSyllabusExtraction: true,
    allowPdfDocxExport: true,
    notes: 'High-volume generation, M.Pharm/PhD research notes, and institutional syllabi.',
  },
];

export const EDUCATIONAL_DISCLAIMER_TEXT =
  'Educational Notice: These study notes and practice materials are generated to assist pharmacy education and exam preparation. Pharmacopoeial monographs (IP, BP, USP, Ph.Eur.), regulatory guidances, and clinical dosing decisions must always be verified against current official compendia and approved prescribing information before clinical or laboratory application.';


