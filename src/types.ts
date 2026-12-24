export type UserRole = 'student' | 'pharmacist' | 'contributor' | 'faculty' | 'sub-admin' | 'admin' | 'super_admin';

export type UserStatus = 'active' | 'suspended' | 'banned';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  avatarUrl?: string;
  institution?: string;
  specialization?: string;
  yearOfStudy?: string;
  bio?: string;
  savedItemIds: string[];
  createdAt: string;
  lastActiveAt?: string;
  mcqsCompletedCount: number;
  mcqsCorrectCount: number;
  reputationPoints: number;
  studyStreak?: number;
  isSuspended?: boolean;
  status?: UserStatus;
  accountStatus?: 'active' | 'suspended' | 'disabled' | 'deletion_requested';
  photoURL?: string;
  membership?: {
    planId: string;
    planName: string;
    status: 'active' | 'expired' | 'cancelled';
    expiresAt?: unknown;
  };
  contributionsCount?: number;
}

export type SubjectId =
  | 'pharmaceutics'
  | 'pharmacology'
  | 'pharmaceutical-chemistry'
  | 'medicinal-chemistry'
  | 'pharmacognosy'
  | 'pharmaceutical-analysis'
  | 'biochemistry'
  | 'microbiology'
  | 'clinical-pharmacy'
  | 'hospital-pharmacy'
  | 'regulatory-affairs'
  | 'biotechnology'
  | 'quality-assurance'
  | 'industrial-pharmacy';

export type CourseType = 'B.Pharm' | 'M.Pharm' | 'Pharm.D' | 'D.Pharm';

export type SemesterType =
  | 'Semester 1'
  | 'Semester 2'
  | 'Semester 3'
  | 'Semester 4'
  | 'Semester 5'
  | 'Semester 6'
  | 'Semester 7'
  | 'Semester 8'
  | 'Year 1'
  | 'Year 2'
  | 'Year 3'
  | 'Year 4'
  | 'Year 5'
  | 'Year 6';

export interface SubjectCategory {
  id: SubjectId;
  name: string;
  shortName: string;
  iconName: string;
  description: string;
  color: string;
  notesCount: number;
  mcqCount: number;
  topics?: string[];
}

export interface NoteItem {
  id: string;
  title: string;
  shortDescription?: string;
  summary: string;
  subjectId: SubjectId;
  topic: string;
  course?: CourseType;
  semester?: SemesterType;
  level: 'Undergraduate' | 'Postgraduate' | 'PharmD' | 'Diploma';
  content: string; // Structured Markdown / Clinical HTML
  author: {
    uid?: string;
    name: string;
    role: string;
    institution?: string;
  };
  coverImage?: string;
  pdfUrl?: string;
  downloadUrl?: string;
  keyTakeaways: string[];
  tags: string[];
  readingTimeMinutes: number;
  upvotes: number;
  views: number;
  bookmarkCount?: number;
  createdAt: string;
  publicationDate?: string;
  isFeatured?: boolean;
  isPublished?: boolean;
}

export interface MCQOption {
  id: string; // 'a' | 'b' | 'c' | 'd'
  text: string;
}

export interface MCQItem {
  id: string;
  question: string;
  options: MCQOption[];
  correctOptionId: string; // 'a' | 'b' | 'c' | 'd'
  explanation: string;
  subjectId: SubjectId;
  topic: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  isPYQ?: boolean; // Previous Year Question
  pyqExamYear?: string; // e.g. "GPAT 2024", "NAPLEX 2023", "NIPER 2024"
  reference?: string; // Standard reference textbook
  tags: string[];
  createdAt: string;
  isFeatured?: boolean;
  isDaily?: boolean;
  isPublished?: boolean;
  attemptsCount?: number;
  correctAttemptsCount?: number;
}

export interface MCQAttempt {
  id: string;
  userId: string;
  userEmail?: string;
  userName?: string;
  subjectId: string;
  subjectName: string;
  topic?: string;
  difficulty?: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  score: number;
  percentage: number;
  timeTakenSeconds: number;
  answers: Record<string, string>; // mcqId -> selectedOptionId
  mcqIds: string[];
  completedAt: string;
}

export interface AnswerItem {
  id: string;
  questionId: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  authorAvatar?: string;
  authorInstitution?: string;
  content: string;
  upvotes: number;
  isAccepted: boolean;
  isVerified?: boolean; // Verified by faculty/admin
  verifiedBy?: string;
  verifiedAt?: string;
  references?: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface QuestionItem {
  id: string;
  title: string;
  body: string;
  subjectId: SubjectId;
  topic?: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  authorAvatar?: string;
  tags: string[];
  upvotes: number;
  answersCount: number;
  isAnswered: boolean;
  isSolved?: boolean;
  isPYQ?: boolean;
  pyqExamYear?: string;
  views: number;
  createdAt: string;
  updatedAt?: string;
}

export type ReportReason =
  | 'incorrect_info'
  | 'spam'
  | 'copyright'
  | 'misleading'
  | 'offensive'
  | 'duplicate'
  | 'other';

export type ReportStatus = 'pending' | 'reviewing' | 'resolved' | 'rejected' | 'dismissed';

export interface ReportItem {
  id: string;
  reporterId: string;
  reporterEmail?: string;
  reporterName?: string;
  targetType: 'question' | 'answer' | 'note' | 'mcq' | 'news' | 'research' | 'drug' | 'compound' | 'medicine';
  targetId: string;
  targetTitle?: string;
  targetAuthorId?: string;
  targetAuthorName?: string;
  reason: ReportReason;
  reasonDetails?: string;
  status: ReportStatus;
  createdAt: string;
  moderatorNotes?: string;
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface TagItem {
  id: string;
  name: string;
  category: SubjectId | string;
  count: number;
}

// ----------------------------------------------------
// PHARMA NEWS (12 Categories)
// ----------------------------------------------------
export type PharmaNewsCategory =
  | 'Pharmaceutical Industry'
  | 'Drug Approvals'
  | 'Regulatory Updates'
  | 'Clinical Trials'
  | 'Research'
  | 'Biotechnology'
  | 'Medical Devices'
  | 'Pharmacy Education'
  | 'Careers'
  | 'Pharmacovigilance'
  | 'Government Updates'
  | 'Global Pharma';

export interface PharmaNewsItem {
  id: string;
  title: string; // Headline
  summary: string; // Short summary
  content: string; // Full article (Markdown)
  imageUrl?: string; // Featured image
  category: PharmaNewsCategory;
  tags: string[];
  author?: string;
  publishedAt: string; // Publication date
  source: string; // e.g. "FDA Newsroom", "EMA", "Reuters Health", "Nature Pharma"
  sourceUrl?: string; // Original source link
  relatedArticleIds?: string[];
  isFeatured?: boolean;
  isTrending?: boolean;
  views?: number;
  isOriginalRxScholar?: boolean; // False = external news with clear attribution; True = original RxScholar editorial
  isPublished?: boolean;
}

// ----------------------------------------------------
// PHARMA RESEARCH (16 Core Disciplines & Hub Schema)
// ----------------------------------------------------
export type ResearchCategory =
  | 'Pharmaceutics'
  | 'Pharmacology'
  | 'Pharmaceutical Chemistry'
  | 'Medicinal Chemistry'
  | 'Pharmacognosy'
  | 'Pharmaceutical Analysis'
  | 'Clinical Pharmacy'
  | 'Drug Discovery'
  | 'Drug Delivery'
  | 'Nanotechnology'
  | 'Biotechnology'
  | 'Pharmacovigilance'
  | 'Clinical Research'
  | 'AI in Pharmacy'
  | 'Pharmaceutical Biotechnology'
  | 'Regulatory Science';

// Backward compatibility alias
export type ResearchTopic = ResearchCategory | string;

export type ResearchStudyType =
  | 'Original Research'
  | 'Systematic Review'
  | 'Meta-Analysis'
  | 'Clinical Trial'
  | 'Narrative Review'
  | 'Short Communication'
  | 'Case Study';

export interface AIResearchSummary {
  simpleExplanation: string;
  keyFindings: string[];
  importantPoints: string[];
  limitations: string[];
  practicalSignificance: string;
  model?: string;
  generatedAt?: string;
}

export interface ResearchItem {
  id: string;
  title: string;
  authors: string[];
  authorAffiliations?: string[];
  abstract: string; // Peer-reviewed / publisher abstract
  researchSummary?: string; // RxScholar pedagogical summary
  objective?: string; // Primary research objective / hypothesis
  methodology?: string; // Study design, materials & experimental methods
  keyFindings: string[]; // Bulleted key discoveries & numerical outcomes
  results?: string; // Detailed statistical & experimental results
  conclusion?: string; // Authors' conclusions & therapeutic takeaways
  whyItMatters: string; // Clinical / translational / industrial significance
  clinicalSignificance?: string; // Backward compatibility alias
  category: ResearchCategory;
  subjectId?: SubjectId;
  researchType?: ResearchStudyType;
  publicationDate: string; // ISO string e.g. "2026-07-28"
  publicationYear?: number;
  journal: string; // Source / Journal name (e.g. "Nature Nanotechnology")
  volumeIssue?: string; // e.g. "Vol. 21, Issue 4, pp. 312-325"
  doi?: string; // e.g. "10.1038/s41565-026-01892-x"
  pmid?: string; // PubMed ID
  pmcId?: string; // PubMed Central ID (verifiable open-access full text)
  fullTextAvailability?: 'available' | 'restricted' | 'unknown';
  fullTextUrl?: string; // Verified PMC full-text URL when available
  meshTerms?: string[]; // MeSH descriptors from PubMed XML
  sourceUrl?: string; // Original publisher / DOI / PubMed URL
  references?: string[]; // Cited bibliographic references
  tags: string[]; // Keywords
  citationCount?: number;
  impactFactor?: string;
  isOriginalRxScholar?: boolean; // False = external paper summary with attribution; True = original RxScholar study
  isVerified?: boolean; // Verified peer-reviewed metadata badge
  verifiedBy?: string;
  verifiedAt?: string;
  isFeatured?: boolean;
  views?: number;
  bookmarkCount?: number;
  isPublished?: boolean;
  aiSummary?: AIResearchSummary;
}

// ----------------------------------------------------
// CHEMICAL & PHARMACEUTICAL COMPOUND DATABASE
// ----------------------------------------------------
export interface CompoundReference {
  source: string; // e.g. "PubChem", "ChEMBL", "USP-NF", "IUPAC Gold Book", "Nature Chem"
  citation: string;
  url?: string;
}

export type ExcipientOrApiStatus = 'API' | 'Excipient' | 'Both' | 'Intermediate';

export interface ChemicalCompound {
  id: string;
  preferredName: string;
  synonyms: string[];
  iupacName: string;
  casNumber: string;
  molecularFormula: string;
  molecularWeight: number; // g/mol
  exactMass?: number;
  monoisotopicMass?: number;
  chemicalClass: string; // e.g. "Statin / HMG-CoA Reductase Inhibitor", "Fluoroquinolone", "Dihydropyridine"
  subclass?: string; // e.g. "Pyrrole Carboxamide", "Quinolone Carboxylic Acid"
  smiles: string; // Canonical SMILES
  canonicalSmiles?: string;
  isomericSmiles?: string;
  inchi: string;
  inchiKey: string;
  pubChemCID?: number;
  chemblId?: string;
  drugBankId?: string;
  structureSvg2D?: string;
  
  // Physicochemical Properties
  physicalState: string; // e.g. "White to off-white crystalline solid powder"
  meltingPoint?: string; // e.g. "176 - 178 °C"
  boilingPoint?: string; // e.g. "722.2 °C at 760 mmHg"
  solubility: string; // e.g. "Practically insoluble in water (<0.1 mg/mL); freely soluble in methanol; soluble in ethanol"
  logP: number; // Octanol-water partition coefficient (e.g. 5.7 or 0.46)
  pKa?: string; // e.g. "4.46 (carboxylic acid)" or "9.8 (amine)"
  hBondDonorCount: number; // e.g. 4
  hBondAcceptorCount: number; // e.g. 7
  rotatableBondCount: number; // e.g. 12
  tpsa: number; // Topological Polar Surface Area in Å² (e.g. 111.8)
  molecularVolume?: string; // e.g. "485.4 Å³"
  density?: string; // e.g. "1.28 g/cm³"
  refractiveIndex?: string;

  // Pharmacological Information
  pharmacologicalClass: string;
  therapeuticClass: string;
  biologicalTarget: string; // e.g. "HMG-CoA Reductase (Target ID: P04035)", "Bacterial DNA Gyrase (topoisomerase II)"
  mechanismOfAction: string;
  receptorInteractions?: string;
  biologicalActivity?: string;
  therapeuticRelevance: string;

  // Pharmaceutical Science & Formulation Information
  pharmaceuticalApplications: string[]; // e.g. ["Lipid-lowering Active Pharmaceutical Ingredient", "Oral immediate & modified release tablet core"]
  associatedMedicineIds: string[]; // Links to Medicine database items
  associatedMedicineNames: string[];
  dosageFormRelevance: string[]; // e.g. ["Film-Coated Tablets", "Capsules", "Injectable Emulsion"]
  formulationRelevance: string; // Polymorphism, salt form stability, micronization, lipid solubility considerations
  excipientOrApiStatus: ExcipientOrApiStatus;
  pharmaceuticalUse: string;

  // Safety, Handling & GHS Classification
  toxicity: string; // LD50, toxicological considerations
  safetyWarnings: string[];
  ghsHazardCodes?: string[]; // e.g. ["H315: Causes skin irritation", "H319: Causes serious eye irritation"]
  ghsPictograms?: string[]; // e.g. ["Exclamation Mark", "Health Hazard"]
  handlingStorage: string;
  storageConditions: string;

  // Metadata & Quality Assurance
  references: CompoundReference[];
  lastVerifiedDate: string;
  dataStatus: 'Verified' | 'Curated' | 'Peer-Reviewed' | 'Provisional';
  isPublished?: boolean;
  isFeatured?: boolean;
  views?: number;
}

// ----------------------------------------------------
// MEDICINE DATABASE
// ----------------------------------------------------
export interface MedicineActiveIngredient {
  compoundId?: string; // Connected ID in Compound database
  compoundName: string;
  strength: string; // e.g. "10 mg", "500 mg", "5 mg/5mL"
  molarRatio?: string;
  role?: 'Primary Active' | 'Co-Active' | 'Adjuvant' | 'Enzyme Inhibitor' | string;
}

export interface MedicineDosageFormDetail {
  form: string; // "Film-Coated Tablet", "Oral Suspension", "IV Infusion", "Inhaler DPI"
  strengths: string[]; // ["10 mg", "20 mg", "40 mg", "80 mg"]
  routes: string[]; // ["Oral", "Intravenous", "Subcutaneous"]
  image?: string;
  specialInstructions?: string;
}

export interface MedicinePharmacokineticsDetailed {
  absorption: string;
  bioavailability: string;
  distribution: string;
  proteinBinding: string;
  volumeOfDistribution?: string;
  metabolism: string;
  cypEnzymes: string[]; // e.g. ["CYP3A4", "CYP2C9"]
  elimination: string;
  halfLife: string;
  clearance?: string;
}

export interface MedicineDrugInteractionItem {
  drugName: string;
  severity: 'Contraindicated' | 'Major' | 'Moderate' | 'Minor' | string;
  effect: string;
  clinicalManagement: string;
}

export type PharmacopoeiaAuthority = 'USP' | 'BP' | 'IP' | 'Ph. Eur.' | 'JP' | 'WHO-IP';

export interface PharmacopoeiaStandardEntry {
  authority: PharmacopoeiaAuthority;
  monographTitle: string;
  edition: string; // e.g. "USP 47-NF 42", "BP 2026", "IP 2026 9th Ed."
  status: 'Official / Compliant' | 'Formulated Preparation' | 'Reference Standard Validated' | 'In Development';
  assayRequirement: string; // e.g. "Contains not less than 98.0% and not more than 102.0% calculated on anhydrous basis"
  identificationTests: string[]; // e.g. ["Infrared Absorption <197K>", "HPLC retention time match <621>"]
  dissolutionTest?: string; // e.g. "Q = 80% in 30 min (0.1N HCl, USP Apparatus 2 at 50 rpm)"
  impuritiesLimit?: string; // e.g. "Total related substances ≤ 0.50%, individual unspecified ≤ 0.10%"
  lossOnDryingOrWater?: string; // e.g. "Water content ≤ 0.5% (USP <921>)"
  referenceStandardCatalogNo?: string; // e.g. "USP RS #1044510"
}

export interface DrugChemicalComposition {
  molecularFormula: string;
  molecularWeight: number;
  casNumber?: string;
  smiles?: string;
  iupacName?: string;
  inchiKey?: string;
  purityAssay?: string; // e.g. "99.2% (HPLC)"
  saltForm?: string; // e.g. "Calcium Trihydrate", "Dihydrate", "Hydrochloride"
  pharmacopoeiaStandards?: PharmacopoeiaStandardEntry[];
}

export interface MedicineProduct {
  id: string;
  genericName: string;
  chemicalComposition?: DrugChemicalComposition;
  brandNames: string[]; // e.g. ["Lipitor", "Atorva", "Torvast", "Storvas"]
  activeIngredients: MedicineActiveIngredient[]; // Multi-ingredient connection support
  drugClass: string; // e.g. "HMG-CoA Reductase Inhibitors (Statins)"
  therapeuticClass: string; // e.g. "Cardiovascular / Dyslipidemia & Atherosclerosis"
  atcCode?: string; // Anatomical Therapeutic Chemical code, e.g. "C10AA05"
  prescriptionStatus: 'Rx Only' | 'OTC' | 'Controlled Substance' | 'Behind-the-Counter';
  manufacturers: string[]; // Authoritative manufacturers e.g. ["Pfizer", "Viatris", "Sun Pharma"]
  approvalAgency?: string; // e.g. "US FDA, EMA, WHO Prequalified"
  initialApprovalYear?: number;

  // Formulations & Strengths
  dosageForms: MedicineDosageFormDetail[];
  availableStrengths: string[];
  routesOfAdministration: string[];

  // Pharmacology
  mechanismOfAction: string;
  pharmacodynamics: string;
  pharmacokinetics: MedicinePharmacokineticsDetailed;

  // Clinical Information
  approvedIndications: string[];
  offLabelUses?: string[];
  contraindications: string[];
  blackBoxWarning?: string;
  warningsAndPrecautions: string[];
  adverseEffects: {
    common: string[];
    serious: string[];
    postMarketing?: string[];
  };
  drugInteractions: MedicineDrugInteractionItem[];
  foodInteractions?: string[];
  monitoringParameters?: string[]; // e.g. ["Baseline liver transaminases (ALT/AST)", "Lipid panel at 4-12 weeks", "CPK if muscle pain occurs"]

  // Dosing (Educational Reference Information)
  adultDosing?: string;
  pediatricDosing?: string;
  geriatricConsiderations?: string;
  renalImpairment?: string;
  hepaticImpairment?: string;
  pregnancyLactation?: string; // e.g. "Contraindicated in pregnancy (former FDA Category X); excreted in human breast milk"
  dosingDisclaimer?: string;

  // Storage & Stability
  storageConditions?: string;
  temperatureRequirements?: string; // e.g. "20°C to 25°C (68°F to 77°F); excursions permitted between 15°C and 30°C"
  lightMoistureSensitivity?: string;
  reconstitutionInstructions?: string;
  specialHandling?: string;

  // Connected RxScholar Content Links
  associatedCompoundIds?: string[];
  relatedMedicineIds?: string[];
  relatedNoteIds?: string[];
  relatedMcqIds?: string[];
  relatedResearchIds?: string[];
  relatedNewsIds?: string[];

  // Quality & Authority
  references?: CompoundReference[];
  lastVerifiedDate?: string;
  dataStatus?: 'Verified' | 'Curated' | 'Peer-Reviewed' | 'Provisional';
  isPublished?: boolean;
  isFeatured?: boolean;
  views?: number;
}

// ----------------------------------------------------
// DRUG MONOGRAPH (Legacy alias & compatibility)
// ----------------------------------------------------
export interface DrugPharmacokinetics {
  absorption: string;
  distribution: string;
  metabolism: string;
  elimination: string;
  halfLife: string;
  bioavailability?: string;
  proteinBinding?: string;
}

export interface DrugMonograph {
  id: string;
  genericName: string;
  brandNames: string[];
  drugClass?: string;
  therapeuticClass: string;
  pharmacologicalClass: string;
  mechanismOfAction: string;
  indications: string[];
  dosageForms?: string[]; // e.g. ['Oral Tablets', 'Extended-Release Capsules', 'IV Infusion']
  dosageAndAdministration: string;
  adverseEffects: string[];
  contraindications: string[];
  drugInteractions: string[];
  storageInformation?: string; // Storage conditions (temperatures, moisture, light)
  references?: string[]; // Authoritative references (USP-NF, Goodman & Gilman, FDA)
  pregnancyCategory: 'A' | 'B' | 'C' | 'D' | 'X' | 'N/A';
  blackBoxWarning?: string;
  pharmacokinetics: DrugPharmacokinetics;
  counselingPoints: string[];
  isFeatured?: boolean;
  isPublished?: boolean;
  views?: number;
}

export interface DrugCategory {
  id: string;
  name: string;
  description: string;
  iconName: string;
  drugCount?: number;
}

// ----------------------------------------------------
// BOOKMARKS, NOTIFICATIONS & SUBMISSIONS
// ----------------------------------------------------
export interface BookmarkItem {
  id: string;
  userId: string;
  itemType: 'note' | 'mcq' | 'question' | 'drug' | 'news' | 'research' | 'compound' | 'medicine';
  itemId: string;
  itemTitle: string;
  itemSubject?: SubjectId | string;
  savedAt: string;
  order?: number;
}

export type NotificationType =
  | 'announcement'
  | 'new_note'
  | 'new_mcq'
  | 'mcq_challenge'
  | 'pharma_news'
  | 'new_research'
  | 'qa_reply'
  | 'system'
  | 'moderation';

export interface AppNotification {
  id: string;
  userId?: string; // empty means broadcast to all
  targetAudience?: 'all' | 'students' | 'pharmacists' | 'faculty' | 'contributors' | 'admins' | string;
  targetSubject?: SubjectId | string;
  targetRole?: UserRole | 'all';
  title: string;
  message: string;
  type: NotificationType;
  link?: string;
  isRead: boolean;
  createdAt: string;
  readAt?: string;
}

export type SubmissionStatus =
  | 'submitted'
  | 'pending'
  | 'reviewing'
  | 'approved'
  | 'rejected'
  | 'published'
  | 'correction_requested';

export interface ContentSubmission {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  userRole?: UserRole;
  contentType: 'note' | 'mcq' | 'question' | 'article' | 'news' | 'research' | 'drug' | 'compound' | 'medicine';
  subjectId: SubjectId;
  topic?: string;
  title: string;
  content: string;
  summary?: string;
  referenceOrSource?: string;
  difficulty?: 'Easy' | 'Medium' | 'Hard';
  tags?: string[];
  options?: MCQOption[];
  correctOptionId?: string;
  explanation?: string;
  status: SubmissionStatus;
  submittedAt: string;
  adminNotes?: string;
  moderatorNotes?: string;
  correctionNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  publishedItemId?: string;
  // Research submission specific fields
  researchCategory?: ResearchCategory;
  researchType?: ResearchStudyType;
  authors?: string[];
  journal?: string;
  doi?: string;
  sourceUrl?: string;
  objective?: string;
  methodology?: string;
  keyFindings?: string[];
  results?: string;
  conclusion?: string;
  whyItMatters?: string;
}

// ----------------------------------------------------
// HOMEPAGE CONFIGURATION
// ----------------------------------------------------
export interface HomepageAnnouncement {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success' | 'alert';
  active: boolean;
  link?: string;
  createdAt: string;
}

export interface HomepageSectionConfig {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  order: number;
}

export interface HomepageConfig {
  id: string;
  featuredNoteIds: string[];
  featuredMcqIds: string[];
  featuredNewsIds: string[];
  featuredResearchIds: string[];
  featuredDrugId?: string;
  announcements: HomepageAnnouncement[];
  sections: HomepageSectionConfig[];
  updatedAt: string;
  updatedBy?: string;
}

// ----------------------------------------------------
// FLASHCARDS & ACTIVE RECALL (Spaced Repetition)
// ----------------------------------------------------
export type FlashcardConfidence = 'again' | 'hard' | 'good' | 'easy';

export interface FlashcardItem {
  id: string;
  front: string; // Question, clinical pearl prompt, structure/MOA
  back: string; // Answer, explanation, clinical pearls, key values
  hint?: string;
  subjectId: SubjectId;
  topic: string;
  sourceNoteId?: string;
  sourceDrugId?: string;
  tags: string[];
  difficulty: 'Easy' | 'Medium' | 'Hard';
  masteryLevel: number; // 0 to 100
  lastReviewedAt?: string;
  nextReviewDate?: string;
  intervalDays?: number; // Days until next review (Spaced Repetition SM-2)
  easeFactor?: number; // SM-2 Ease Factor multiplier (default 2.5)
  repetitions?: number; // Consecutive successful recall streaks
  reviewCount: number;
  correctCount: number;
  authorName?: string;
  createdAt: string;
}

export interface FlashcardDeck {
  id: string;
  title: string;
  description: string;
  subjectId: SubjectId;
  topic?: string;
  cardsCount: number;
  masteredCount: number;
  sourceNoteId?: string;
  cardIds?: string[];
  color?: string;
}

// ----------------------------------------------------
// LOCAL STUDY REMINDERS & STUDY INTERVALS
// ----------------------------------------------------
export interface StudyReminder {
  id: string;
  userId?: string;
  title: string;
  description?: string;
  subjectId?: SubjectId | string;
  targetType?: 'note' | 'drug' | 'mcq' | 'flashcard' | 'general';
  targetId?: string;
  targetTitle?: string;
  timeString: string; // e.g. "20:00" or interval timestamp
  intervalMinutes?: number; // e.g. 25 min pomodoro, 60 min review
  daysOfWeek: number[]; // [0,1,2,3,4,5,6]
  isActive: boolean;
  lastTriggeredAt?: string;
  createdAt: string;
}

// ----------------------------------------------------
// DRUG-DRUG INTERACTION (DDI) ANALYSIS ENGINE
// ----------------------------------------------------
export type DDIInteractionSeverity = 'Contraindicated' | 'Major' | 'Moderate' | 'Minor' | 'None';

export type DDIInteractionCategory =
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

export type DDIOrganSystem =
  | 'Cardiovascular & QT'
  | 'Hepatic & CYP Enzymes'
  | 'Renal & Electrolytes'
  | 'Hematologic & Bleeding'
  | 'Central Nervous System'
  | 'Gastrointestinal & Ulceration'
  | 'Endocrine & Metabolic';

export interface DDIMedicineSummary {
  id: string;
  name: string;
  brandNames: string[];
  drugClass: string;
  therapeuticClass: string;
  cypEnzymes?: string[];
  activeIngredients?: string[];
}

export interface DDIInteractionPair {
  id: string;
  medicineA: DDIMedicineSummary;
  medicineB: DDIMedicineSummary;
  severity: DDIInteractionSeverity;
  category: DDIInteractionCategory;
  organSystems: DDIOrganSystem[];
  mechanism: string;
  clinicalConsequence: string;
  managementRecommendation: string;
  onset: 'Rapid (< 24h)' | 'Delayed (Days to Weeks)' | 'Variable / Cumulative';
  evidenceLevel: 'Level 1: Controlled Clinical Trials & FDA Label' | 'Level 2: Cohort Studies & Case Reports' | 'Level 3: Pharmacokinetic Extrapolation';
  cypInvolved?: string[];
  contraindicatedReason?: string;
}

export interface DDISystemImpact {
  system: DDIOrganSystem;
  maxSeverity: DDIInteractionSeverity;
  alertCount: number;
  involvedMedicines: string[];
  clinicalSummary: string;
}

export interface DDICypMatrixItem {
  enzyme: string; // e.g. "CYP3A4", "CYP2C9", "CYP2D6", "CYP2C19"
  inhibitors: string[];
  inducers: string[];
  substrates: string[];
  riskSummary: string;
}

export interface DDIAnalysisResult {
  analyzedMedicineIds: string[];
  analyzedMedicines: DDIMedicineSummary[];
  totalMedicines: number;
  totalInteractions: number;
  contraindicatedCount: number;
  majorCount: number;
  moderateCount: number;
  minorCount: number;
  polypharmacyRiskScore: number; // 0 to 100
  polypharmacyRiskLevel: 'Low' | 'Moderate' | 'High' | 'Critical';
  riskInterpretation: string;
  interactions: DDIInteractionPair[];
  systemImpacts: DDISystemImpact[];
  cypMatrix: DDICypMatrixItem[];
  cached: boolean;
  cacheHit?: boolean;
  cacheKey: string;
  analysisTimeMs: number;
  serverTimestamp: string;
}

export interface DDIPresetScenario {
  id: string;
  title: string;
  subtitle: string;
  category: 'Cardiovascular' | 'Infectious Disease' | 'Psychiatry & Pain' | 'Endocrine & Metabolic' | 'Geriatric Polypharmacy' | 'Critical Care';
  description: string;
  medicineIds: string[];
  expectedHighRiskAlerts: string;
}

// ----------------------------------------------------
// AI COMPOUND INTELLIGENCE, SAR & 3D VISUALIZATION
// ----------------------------------------------------
export type AICompoundAnalysisMode =
  | 'comprehensive'
  | 'predict_compound'
  | 'sar_analysis'
  | 'mechanism_prediction'
  | 'admet_toxicology';

export interface AIPharmacophoreFeature {
  id: string;
  type: 'H-Bond Donor' | 'H-Bond Acceptor' | 'Aromatic Ring' | 'Hydrophobic Center' | 'Positive Ionizable' | 'Negative Ionizable' | 'Halogen Bond';
  description: string;
  chemicalGroup: string;
  importance: 'Essential' | 'Potency-Enhancing' | 'Selectivity-Determining' | 'Modifiable';
  color: string;
}

export interface AISARInsight {
  id: string;
  structuralRegion: string;
  functionalRole: string;
  modificationEffect: string;
  effectOnPotency: 'Increases Potency' | 'Crucial for Potency' | 'Neutral' | 'Decreases Potency';
  effectOnSelectivity: string;
  leadOptimizationTip: string;
}

export interface AIBioisostereSuggestion {
  originalGroup: string;
  bioisostericReplacement: string;
  predictedAdvantage: string;
  syntheticFeasibility: 'High' | 'Moderate' | 'Complex';
}

export interface AIBiologicalTarget {
  name: string;
  uniprotId?: string;
  affinity: string;
  effect: 'Inhibitor' | 'Agonist' | 'Antagonist' | 'Allosteric Modulator' | 'Substrate';
  therapeuticImpact: string;
}

export interface AIADMETPrediction {
  lipinskiRuleOf5: {
    molecularWeight: number;
    logP: number;
    hBondDonors: number;
    hBondAcceptors: number;
    rotatableBonds: number;
    tpsa: number;
    isCompliant: boolean;
    violationsCount: number;
    violations: string[];
    assessment: string;
  };
  absorptionAndBioavailability: {
    oralBioavailabilityScore: string;
    caco2Permeability: string;
    bloodBrainBarrier: {
      permeability: 'High' | 'Moderate' | 'Low / Excluded';
      rationale: string;
    };
    pgpSubstrate: boolean;
  };
  metabolismAndClearance: {
    primaryCypEnzymes: string[];
    cypInhibitorOf: string[];
    cypInducerOf: string[];
    clearanceRoute: string;
    predictedHalfLife: string;
  };
  toxicologyGauges: {
    hergCardiotoxicity: {
      riskLevel: 'Low' | 'Moderate' | 'High';
      score: number;
      notes: string;
    };
    amesMutagenicity: {
      riskLevel: 'Negative (Low)' | 'Equivocal' | 'Positive (High)';
      score: number;
      notes: string;
    };
    hepatotoxicityRisk: {
      riskLevel: 'Low' | 'Moderate' | 'High';
      score: number;
      notes: string;
    };
    skinSensitization: string;
  };
}

export interface AI3DConformerPoint {
  element: string;
  x: number;
  y: number;
  z: number;
  charge?: number;
  symbol: string;
}

export interface AICompoundIntelligenceResult {
  query: string;
  detectedName: string;
  iupacName: string;
  canonicalSmiles: string;
  molecularFormula: string;
  molecularWeight: number;
  chemicalClass: string;
  pharmacologicalClass: string;
  summaryDescription: string;
  mechanismOfAction: string;
  cascadeDiagramDescription?: string;
  biologicalTargets: AIBiologicalTarget[];
  therapeuticIndications: string[];
  investigationalUses: string[];
  pharmacophoreFeatures: AIPharmacophoreFeature[];
  sarInsights: AISARInsight[];
  bioisostereSuggestions: AIBioisostereSuggestion[];
  admetPrediction: AIADMETPrediction;
  conformer3D?: {
    atoms: AI3DConformerPoint[];
    bonds?: Array<{ from: number; to: number; order: number }>;
    pdbData?: string;
    sdfData?: string;
  };
  recommendedAnalogues: Array<{
    name: string;
    smiles?: string;
    rationale: string;
  }>;
  safetySummary: string;
  sourcesAndMonographs: string[];
  cached?: boolean;
  modelUsed: string;
  timestamp: string;
}

// ====================================================
// RXSCHOLAR RESEARCH & DRUG DEVELOPMENT LAB TYPES
// ====================================================

export type DrugDiscoveryStage =
  | 'disease'
  | 'target'
  | 'target-validation'
  | 'compound-search'
  | 'lead-identification'
  | 'lead-optimization'
  | 'adme-tox'
  | 'preclinical'
  | 'clinical';

export type ProjectStage =
  | 'discovery'
  | 'hit-identification'
  | 'lead-optimization'
  | 'preclinical'
  | 'clinical'
  | 'regulatory';

export type ResearchRole = 'owner' | 'researcher' | 'contributor' | 'viewer';

export type EvidenceClassification =
  | 'Educational Information'
  | 'Published Evidence'
  | 'Computational Prediction'
  | 'Research Hypothesis'
  | 'Experimental Result'
  | 'Unverified Information';

export interface ProjectCollaborator {
  userId: string;
  name: string;
  email: string;
  role: ResearchRole;
  avatarUrl?: string;
  institution?: string;
  addedAt: string;
}

export interface ResearchTask {
  id: string;
  title: string;
  description?: string;
  stage: ProjectStage;
  status: 'todo' | 'in_progress' | 'review' | 'done';
  priority: 'low' | 'medium' | 'high' | 'critical';
  assignedTo?: string;
  assignedName?: string;
  dueDate?: string;
  completedAt?: string;
  tags: string[];
}

export interface ResearchResultRecord {
  id: string;
  title: string;
  category: 'in_silico' | 'in_vitro' | 'in_vivo' | 'formulation' | 'analytical' | 'clinical';
  evidenceType: EvidenceClassification;
  summary: string;
  metrics: Record<string, string | number>;
  date: string;
  notes?: string;
  attachments?: string[];
}

export interface ProjectAttachment {
  id: string;
  name: string;
  type: 'pdf' | 'csv' | 'pdb' | 'mol' | 'sdf' | 'image' | 'doc' | 'other';
  sizeBytes?: number;
  url?: string;
  uploadedBy: string;
  uploadedAt: string;
  description?: string;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  stage: ProjectStage;
  targetDate: string;
  completedDate?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'delayed';
  deliverables: string[];
}

export interface ResearchProject {
  id: string;
  name: string;
  title?: string;
  objective: string;
  researchQuestion: string;
  therapeuticArea: string;
  targetId?: string;
  targetName: string;
  candidateCompoundIds: string[];
  candidateCompounds: Array<{
    id: string;
    name: string;
    smiles?: string;
    formula?: string;
    role: 'Lead' | 'Backup' | 'Reference Standard' | 'Comparator';
  }>;
  hypothesis: string;
  references: Array<{
    title: string;
    authors: string;
    journal: string;
    year: number;
    doi?: string;
    url?: string;
  }>;
  notes: string;
  tasks: ResearchTask[];
  results: ResearchResultRecord[];
  files: ProjectAttachment[];
  timeline: ProjectMilestone[];
  stage: ProjectStage;
  status: 'active' | 'in-review' | 'completed' | 'archived';
  collaborators: ProjectCollaborator[];
  ownerId: string;
  ownerName: string;
  ownerInstitution?: string;
  createdAt: string;
  updatedAt: string;
  tags: string[];
  isPublic?: boolean;
  researchType?: string;
  molecules?: DesignedMolecule[];
}

// ----------------------------------------------------
// BIOLOGICAL TARGET TYPES
// ----------------------------------------------------
export type BiologicalTargetType =
  | 'Enzyme'
  | 'GPCR'
  | 'Ion Channel'
  | 'Kinase'
  | 'Nuclear Receptor'
  | 'Transporter'
  | 'Structural Protein'
  | 'Viral Target'
  | 'Other';

export interface TargetLigand {
  name: string;
  smiles?: string;
  activityType: 'IC50' | 'Ki' | 'Kd' | 'EC50';
  value: string;
  unit: string;
  mechanism: 'Agonist' | 'Antagonist' | 'Competitive Inhibitor' | 'Allosteric Modulator' | 'Covalent Inhibitor';
  reference?: string;
}

export interface PDBStructureRef {
  pdbId: string;
  title: string;
  resolution: string;
  method: 'X-ray Diffraction' | 'Cryo-EM' | 'NMR' | 'AlphaFold Prediction';
  organism: string;
  chains?: string[];
  ligandBound?: string;
  bindingSites?: string[];
  url: string;
}

export interface ProteinDomain {
  name: string;
  start: number;
  end: number;
  description: string;
}

export interface BiologicalTarget {
  id: string;
  name: string;
  geneName: string;
  uniprotId: string;
  targetType: BiologicalTargetType;
  organism: string;
  cellularLocalization: string;
  biologicalFunction: string;
  sequence?: string;
  sequenceLength?: number;
  molecularWeightKDa?: number;
  isoelectricPoint?: number;
  domains?: ProteinDomain[];
  activeSiteResidues?: string[];
  secondaryStructure?: {
    alphaHelixPercent: number;
    betaSheetPercent: number;
    loopPercent: number;
  };
  pathways: string[];
  diseaseAssociations: string[];
  knownLigands: TargetLigand[];
  knownDrugs: Array<{
    name: string;
    status: 'Approved' | 'Investigational' | 'Phase III' | 'Phase II' | 'Withdrawn';
    indication: string;
  }>;
  pdbStructures: PDBStructureRef[];
  scientificLiterature: Array<{
    title: string;
    authors: string;
    journal: string;
    year: number;
    doi: string;
    pmid?: string;
  }>;
  druggabilityScore: number; // 0-100
  validationLevel: 'High (Clinically Validated)' | 'Moderate (In Vivo Evidence)' | 'Emerging (In Vitro Preclinical)';
}

// ----------------------------------------------------
// VIRTUAL SCREENING & COMPUTATIONAL DOCKING TYPES
// ----------------------------------------------------
export interface KeyContactResidue {
  residue: string;
  chain: string;
  interactionType: 'Hydrogen Bond' | 'Hydrophobic' | 'Pi-Pi Stacking' | 'Salt Bridge' | 'Cation-Pi' | 'Halogen Bond';
  distanceAngstrom: number;
  energyContributionKcal?: number;
}

export interface VirtualScreeningCandidate {
  id: string;
  name: string;
  smiles: string;
  formula: string;
  mw: number;
  logP: number;
  dockingScore: number; // binding energy in kcal/mol (e.g. -9.4)
  predictedKiNm: number;
  ligandEfficiency: number;
  keyContacts: KeyContactResidue[];
  lipinskiPass: boolean;
  violationsCount: number;
  admetSummary: {
    oralBioavailability: 'High' | 'Moderate' | 'Low';
    bloodBrainBarrier: 'Permeable' | 'Non-permeable';
    cyp3A4Substrate: boolean;
    hergCardiotoxRisk: 'Low' | 'Moderate' | 'High';
    amesGenotoxicity: 'Negative' | 'Positive';
  };
  dockingPoseUrl?: string;
  status: 'Top Lead' | 'Candidate' | 'Low Affinity' | 'Flagged Toxicity';
}

export interface DockingSimulationJob {
  id: string;
  targetId: string;
  targetName: string;
  pdbId: string;
  gridCenter: { x: number; y: number; z: number };
  gridDimensions: { sizeX: number; sizeY: number; sizeZ: number };
  algorithm: 'AutoDock Vina Emulation' | 'Grid-Based Rigid Docking' | 'Flexible Residue Scoring';
  compoundsTestedCount: number;
  topCandidates: VirtualScreeningCandidate[];
  createdAt: string;
  notes: string;
}

// ----------------------------------------------------
// MOLECULAR DESIGN & CANDIDATE INVESTIGATION TYPES
// ----------------------------------------------------
export interface DesignedMolecule {
  id: string;
  name: string;
  iupacName?: string;
  smiles: string;
  formula: string;
  mw: number;
  logP: number;
  hbd: number;
  hba: number;
  tpsa: number;
  rotatableBonds: number;
  lipinskiViolations: string[];
  isLipinskiCompliant: boolean;
  veberCompliant: boolean;
  syntheticAccessibilityScore: number;
  qedDrugLikeness: number;
  structuralAlerts: string[];
  pharmacophoreFeatures: string[];
  bioisostericModifications: string[];
  investigatorNotes: string;
  projectId?: string;
  createdAt: string;
  targetName?: string;
  targetMechanism?: string;
}

// ----------------------------------------------------
// AI DE NOVO MOLECULE GENERATION & DRUG DISCOVERY
// ----------------------------------------------------
export interface BindingPocketInteraction {
  residue: string;
  interactionType: 'Hydrogen Bond' | 'Salt Bridge' | 'Pi-Pi Stacking' | 'Halogen Bond' | 'Hydrophobic Contact' | 'Covalent Linkage';
  description: string;
}

export interface ProposedRetrosynthesisStep {
  stepNumber: number;
  reactionType: string;
  reagents: string;
  yieldEstimate?: string;
  description: string;
  solvent?: string;
  reactionConditions?: string;
  temperature?: string;
  duration?: string;
  atmosphere?: string;
  catalyst?: string;
  safetyPrecautions?: string[];
  hazardLevel?: 'Low' | 'Moderate' | 'High' | 'Pyrophoric/Cryogenic';
  intermediateName?: string;
  mechanismSummary?: string;
  workupAndPurification?: string;
}

export interface ChemicalSynthesisRoute {
  compoundName: string;
  iupacName?: string;
  formula?: string;
  smiles?: string;
  estimatedDifficulty: string;
  overallYield?: string;
  startingMaterials: string[];
  syntheticSteps: ProposedRetrosynthesisStep[];
  generalLabSafety?: string[];
  sourceType?: 'compendial-reference' | 'ai-generated';
}

export interface GeneratedCandidateMolecule extends DesignedMolecule {
  targetName: string;
  targetMechanism: string;
  bindingPocketInteractions: BindingPocketInteraction[];
  proposedRetrosynthesis: {
    startingMaterials: string[];
    syntheticSteps: ProposedRetrosynthesisStep[];
    estimatedDifficulty: 'Accessible (1-3 steps)' | 'Moderate (4-6 steps)' | 'Complex Multi-step (>6 steps)';
  };
  admetProfile: {
    oralBioavailability: 'High (>70%)' | 'Moderate (30-70%)' | 'Low (<30%)';
    bbbPenetration: 'Permeable (CNS Active)' | 'Restricted (Peripheral Only)';
    hergCardiotoxicityRisk: 'Low Risk' | 'Moderate Risk' | 'Elevated Alert';
    cypInteractions: string;
    plasmaProteinBinding: string;
    estimatedHalfLife: string;
    clearanceRoute: string;
  };
  designRationale: string;
  advantagesOverStandardOfCare: string[];
  comparativeStandardOfCare: string;
}

export interface AIMoleculeGenerationRequest {
  targetDisease?: string;
  biologicalTarget?: string;
  designModality?: 'de-novo' | 'lead-optimization' | 'fragment-growing' | 'protac-degrader' | 'prodrug-engineering';
  optimizationGoals?: {
    lipinskiStrict?: boolean;
    veberStrict?: boolean;
    cnsPenetration?: boolean;
    peripheralRestricted?: boolean;
    lowHergRisk?: boolean;
    syntheticAccessibilityHigh?: boolean;
    covalentInhibitor?: boolean;
  };
  referenceCompoundName?: string;
  referenceSmiles?: string;
  customPrompt?: string;
  numberOfCandidates?: number;
}

export interface AIMoleculeGenerationResponse {
  queryContext: {
    targetDisease: string;
    biologicalTarget: string;
    designModality: string;
  };
  executiveSummary: string;
  targetPocketOverview: string;
  generatedCandidates: GeneratedCandidateMolecule[];
  computationalMethodology: string;
  safetyAndIntegrityDisclaimer: string;
  modelUsed: string;
  timestamp: string;
}

// ----------------------------------------------------
// SCIENTIFIC LITERATURE RESEARCH TYPES
// ----------------------------------------------------
export interface LiteratureQuotation {
  id: string;
  text: string;
  pageNumber?: string;
  section?: string;
  context?: string;
  addedAt: string;
}

export interface LiteratureNoteRecord {
  personalNotes?: string;
  keyFindings?: string;
  importantMethods?: string;
  limitations?: string;
  researchGaps?: string;
  quotations?: LiteratureQuotation[];
  ideasForFutureResearch?: string;
  lastUpdated?: string;
}

export type CitationStyle = 'vancouver' | 'apa' | 'harvard' | 'chicago' | 'mla';

export interface LiteraturePaper {
  id: string;
  title: string;
  authors: string[];
  journal: string;
  year: number;
  publicationDate?: string;
  publisher?: string;
  subjectArea?:
    | 'Pharmaceutics'
    | 'Drug Delivery'
    | 'Pharmacology'
    | 'Nanotechnology'
    | 'Drug Discovery'
    | 'Dissertation'
    | 'Review Article'
    | 'Biopharmaceutics'
    | 'Medicinal Chemistry'
    | 'Clinical Pharmacology'
    | string;
  volumeIssue?: string;
  pages?: string;
  doi: string;
  pmid?: string;
  abstract: string;
  keywords: string[];
  compoundAssociations?: string[];
  targetAssociations?: string[];
  diseaseAssociations?: string[];
  evidenceLevel:
    | 'Published Evidence'
    | 'Meta-Analysis'
    | 'Randomized Controlled Trial'
    | 'Preclinical Study'
    | 'In Silico Hypothesis'
    | 'Review Article';
  citationCount: number;
  openAccess: boolean;
  pdfUrl?: string;
  originalSourceUrl: string;
  isSaved?: boolean;
  savedCollections?: string[];
  projectIds?: string[];
  personalNotes?: string;
  notesRecord?: LiteratureNoteRecord;
  tags: string[];
  // Literature Matrix Fields
  objective?: string;
  methodSummary?: string;
  sampleModel?: string;
  mainFindings?: string;
  limitationsSummary?: string;
  researchGapSummary?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LiteratureCollection {
  id: string;
  name: string;
  description: string;
  category?: string;
  color?: string;
  icon?: string;
  paperIds: string[];
  projectId?: string;
  isPreset?: boolean;
  createdAt: string;
  updatedAt: string;
}

// ----------------------------------------------------
// FORMULATION DEVELOPMENT LAB TYPES
// ----------------------------------------------------
export type DosageFormType =
  | 'Tablets'
  | 'Capsules'
  | 'Suspensions'
  | 'Emulsions'
  | 'Creams'
  | 'Gels'
  | 'Ointments'
  | 'Powders'
  | 'Injections'
  | 'Controlled-release formulations'
  | 'Nanoparticles'
  | 'Liposomes'
  | 'Other drug-delivery systems';

export interface PreformulationData {
  apiProperties?: string;
  molecularWeight?: number;
  solubilityProfiles?: Array<{
    medium: string;
    solubilityMgMl: number;
    classification: 'Very Soluble' | 'Freely Soluble' | 'Soluble' | 'Sparingly Soluble' | 'Slightly Soluble' | 'Very Slightly Soluble' | 'Practically Insoluble';
  }>;
  pKa?: {
    acidic?: number[];
    basic?: number[];
    notes?: string;
  };
  logP?: number;
  meltingPointC?: number;
  particleSize?: {
    d10Um: number;
    d50Um: number;
    d90Um: number;
    span: number;
  };
  flowProperties?: {
    bulkDensityGml: number;
    tappedDensityGml: number;
    carrsIndexPercent: number;
    hausnerRatio: number;
    angleOfReposeDeg: number;
    flowabilityClassification: 'Excellent' | 'Good' | 'Fair' | 'Passable' | 'Poor' | 'Very Poor';
  };
  drugExcipientCompatibility?: Array<{
    excipient: string;
    ratio: string;
    condition: string;
    compatibility: 'Compatible' | 'Incompatible' | 'Caution / Minor Peak Shift';
    observation: string;
  }>;
  ftirDscObservations?: string;
}

export interface FormulationExcipient {
  name: string;
  role:
    | 'Binder'
    | 'Disintegrant'
    | 'Lubricant'
    | 'Surfactant'
    | 'Lipid'
    | 'Polymer'
    | 'Preservative'
    | 'Co-solvent'
    | 'Buffering Agent'
    | 'Glidant'
    | 'Filler / Diluent'
    | 'Plasticizer'
    | 'Coating Agent'
    | 'Suspending Agent'
    | 'Emulsifying Agent'
    | 'Antioxidant'
    | 'Tonicity Adjuster';
  percentageWw: number;
  amountMgPerUnit: number;
  gradeSpec: string;
  functionNotes: string;
}

export interface FormulationBatch {
  batchNumber: string;
  date: string;
  batchSizeGrams: number;
  yieldPercentage: number;
  appearance: string;
  manufacturingNotes: string;
  criticalProcessParameters: Record<string, string>;
}

export interface StabilityStudyRecord {
  condition:
    | '25°C / 60% RH (Real-time Long Term)'
    | '40°C / 75% RH (Accelerated Stress)'
    | '30°C / 65% RH (Intermediate)'
    | '4°C (Refrigerated)'
    | 'Photostability (ICH Q1B)';
  timePointMonths: number;
  assayRemainingPercent: number;
  appearanceObservation: string;
  impurityLevelPercent: number;
  dissolutionStatus: string;
}

export interface DissolutionDataPoint {
  timeMinutes: number;
  percentReleased: number;
  stdDevPercent?: number;
}

export interface DissolutionBatchSeries {
  batchId: string;
  batchName: string;
  isReference?: boolean;
  profile: DissolutionDataPoint[];
}

export interface DissolutionKineticsFit {
  zeroOrder: { k0: number; r2: number; equation: string };
  firstOrder: { k1: number; r2: number; equation: string };
  higuchi: { kh: number; r2: number; equation: string };
  korsmeyerPeppas: { kkp: number; n: number; r2: number; mechanism: string; equation: string };
  bestFitModel: string;
}

export interface FormulationEvaluationRecord {
  weightVariationMg?: number;
  weightVariationStdDev?: number;
  hardnessN?: number;
  friabilityPercent?: number;
  disintegrationTimeMin?: number;
  dropletSizeNm?: number;
  particleSizeD50Um?: number;
  polydispersityIndexPDI?: number;
  zetaPotentialMv?: number;
  encapsulationEfficiencyPercent?: number;
  assayPercent?: number;
  contentUniformityAV?: number;
  pHValue?: number;
  viscosityCps?: number;
  dissolution15MinPercent?: number;
  dissolution45MinPercent?: number;
  stabilityObservations?: string;
}

export interface FormulationNotebookEntry {
  id: string;
  title: string;
  date: string;
  author: string;
  observations: string;
  calculations: string;
  notes: string;
  references: string[];
  attachments?: string[];
  version: number;
  history?: Array<{ version: number; date: string; editedBy: string; changes: string }>;
}

export interface FormulationProject {
  id: string;
  name?: string;
  title: string;
  compoundName?: string;
  dosageForm: DosageFormType;
  apiName: string;
  apiDoseMg: number;
  researchObjective?: string;
  formulationStrategy?: string;
  targetReleaseProfile?:
    | 'Immediate Release'
    | 'Sustained / Extended Release'
    | 'Delayed / Enteric Coated'
    | 'Targeted Nano-Delivery'
    | 'Pulsatile'
    | 'Topical / Transdermal'
    | 'Controlled Release';
  batchNumber?: string;
  manufacturingMethod?:
    | 'Direct Compression'
    | 'Wet Granulation (High Shear)'
    | 'Fluidized Bed Granulation'
    | 'Hot Melt Extrusion (HME)'
    | 'High-Pressure Homogenization'
    | 'Thin-Film Hydration (Liposomes)'
    | 'Emulsification-Solvent Evaporation'
    | 'Aseptic Filling'
    | 'Freeze Drying (Lyophilization)'
    | 'Molding / Fusion Method'
    | 'Ultrasonic Nano-Emulsification'
    | string;
  manufacturingNotes?: string;
  processParameters?: Record<string, string>;
  excipients: FormulationExcipient[];
  preformulation?: PreformulationData;
  batches?: FormulationBatch[];
  evaluationParameters: FormulationEvaluationRecord;
  evaluationResultsSummary?: string;
  stabilityStudies?: StabilityStudyRecord[];
  dissolutionProfile?: DissolutionDataPoint[];
  dissolutionBatches?: DissolutionBatchSeries[];
  kineticsAnalysis?: DissolutionKineticsFit;
  kineticModel?: 'Zero-Order' | 'First-Order' | 'Higuchi' | 'Korsmeyer-Peppas' | 'Hixson-Crowell' | string;
  kineticR2?: number;
  notebook?: FormulationNotebookEntry[];
  references?: string[];
  safetyDisclaimer?: string;
  notes?: string;
  projectId?: string;
  createdAt: string;
  updatedAt: string;
}

// ----------------------------------------------------
// ELECTRONIC LAB NOTEBOOK (ELN) / EXPERIMENT TYPES
// ----------------------------------------------------
export interface ELNMaterial {
  item: string;
  casOrCatalogNumber?: string;
  supplier: string;
  lotNumber: string;
  purityGrade: string;
  quantityUsed: string;
}

export interface ELNMeasurement {
  parameter: string;
  value: string;
  unit: string;
  instrument?: string;
  tolerance?: string;
}

export interface ELNVersionRecord {
  version: number;
  editedAt: string;
  editorName: string;
  summaryOfChanges: string;
}

export interface LabNotebookEntry {
  id: string;
  experimentId: string;
  projectId?: string;
  projectName?: string;
  title: string;
  date: string;
  objective: string;
  materials: ELNMaterial[];
  methodReferenceSOP: string;
  procedureSteps: string[];
  observations: string;
  measurements: ELNMeasurement[];
  calculations: string;
  rawDataTable?: Array<Record<string, string | number>>;
  conclusions: string;
  researcherNotes: string;
  status: 'Draft' | 'In Progress' | 'Completed' | 'Peer-Reviewed' | 'Signed & Locked';
  author: string;
  authorEmail?: string;
  witnessName?: string;
  witnessDate?: string;
  version: number;
  history: ELNVersionRecord[];
  createdAt: string;
  updatedAt: string;
}

// ----------------------------------------------------
// DATA ANALYSIS & STATISTICAL TOOLS TYPES
// ----------------------------------------------------
export interface DescriptiveStatsResult {
  n: number;
  mean: number;
  stdDev: number;
  sem: number;
  variance: number;
  median: number;
  min: number;
  max: number;
  iqr: number;
  coefVariationPercent: number;
}

export interface DoseResponseFitResult {
  logEC50: number;
  ec50: number;
  top: number;
  bottom: number;
  hillSlope: number;
  rSquared: number;
  curvePoints: Array<{ logConc: number; response: number }>;
}

export interface DissolutionF2Result {
  f1DifferenceFactor: number;
  f2SimilarityFactor: number;
  isSimilar: boolean;
  timePointsCompared: number;
}

export interface StabilityShelfLifeResult {
  rateConstantK: number;
  reactionOrder: 'Zero Order' | 'First Order';
  predictedT90Months: number;
  predictedT95Months: number;
  arrheniusEaKcalMol?: number;
}

export type StatisticalTestType =
  | 't-test'
  | 'paired-t-test'
  | 'anova'
  | 'chi-square'
  | 'correlation'
  | 'linear-regression'
  | 'mann-whitney';

export interface StatisticalEffectSize {
  metric: string; // e.g. "Cohen's d", "Eta-squared (η²)", "Pearson r", "Cramér's V"
  value: number;
  interpretation: 'Negligible' | 'Small' | 'Medium' | 'Large' | 'Very Large';
}

export interface StatisticalTestResult {
  testType: StatisticalTestType;
  testName: string;
  statisticSymbol: string; // "t", "F", "χ²", "r", "U", "z"
  testStatistic: number;
  degreesOfFreedom?: number | string;
  pValue: number;
  isSignificant: boolean; // p < 0.05
  alphaLevel: number;
  confidenceInterval?: [number, number]; // e.g. 95% CI
  effectSize?: StatisticalEffectSize;
  groupStats?: Array<{
    group: string;
    n: number;
    mean: number;
    stdDev: number;
    sem: number;
    median: number;
  }>;
  summarySentence: string;
  interpretation: string;
  assumptionsNotes: string;
}

export interface DatasetVariable {
  id: string;
  name: string;
  type?: 'numeric' | 'categorical';
  dataType?: 'Numeric' | 'Categorical' | 'Text';
  unit?: string;
  role: 'Independent Variable' | 'Dependent Variable' | 'Grouping Factor' | 'Timepoint' | 'Observation' | string;
  description?: string;
}

export interface DataAnalysisDataset {
  id: string;
  name?: string;
  datasetName?: string;
  title: string;
  description?: string;
  analysisType?: 'descriptive' | 'inferential-tests' | 'dose-response' | 'dissolution-f2' | 'stability-arrhenius' | 'custom-table' | string;
  category?: 'Dissolution' | 'Bioavailability & PK' | 'Assay & QC' | 'Dose-Response (In Vitro)' | 'Stability' | 'Formulation Comparison' | 'General Statistics' | string;
  variables?: DatasetVariable[];
  groups?: string[];
  experimentalConditions?: string[];
  sampleSize?: number;
  curveModelType?: string;
  goodnessOfFitR2?: number;
  rawCsvData?: string;
  rows?: Array<Record<string, any>>;
  inputDataPoints?: Array<Record<string, number | string>>;
  tableRows?: Array<Record<string, number | string>>;
  results?: {
    stats?: DescriptiveStatsResult;
    doseResponse?: DoseResponseFitResult;
    dissolutionF2?: DissolutionF2Result;
    stabilityShelfLife?: StabilityShelfLifeResult;
    statisticalTests?: StatisticalTestResult[];
  };
  interpretation?: string;
  assumptionsAndDisclaimer?: string;
  createdAt?: string;
}

// ----------------------------------------------------
// STRUCTURED RESEARCH REPORT GENERATOR TYPES
// ----------------------------------------------------
export interface ResearchReport {
  id: string;
  projectId?: string;
  title: string;
  authors: string[];
  institution: string;
  date: string;
  abstract: string;
  introduction: string;
  literatureReview: string;
  researchObjective: string;
  hypothesis: string;
  methodology: string;
  resultsSection: string;
  discussion: string;
  conclusion: string;
  limitations: string;
  references: string[];
  evidenceBreakdown: {
    publishedEvidenceCount: number;
    computationalPredictionCount: number;
    hypothesisCount: number;
    experimentalResultCount: number;
  };
  generatedWithAI: boolean;
  createdAt: string;
  updatedAt: string;
}

// ----------------------------------------------------
// REAL-TIME RESEARCH ACTIVITY FEED TYPES
// ----------------------------------------------------
export type ActivityType =
  | 'project_created'
  | 'project_updated'
  | 'task_completed'
  | 'file_uploaded'
  | 'literature_saved'
  | 'literature_note_added'
  | 'analysis_completed'
  | 'dataset_created'
  | 'eln_signed'
  | 'eln_entry_created'
  | 'formulation_created'
  | 'docking_completed'
  | 'molecule_designed';

export interface ResearchActivityItem {
  id: string;
  type: ActivityType;
  title: string;
  description: string;
  timestamp: string; // ISO 8601 string
  projectId?: string;
  projectName?: string;
  targetId?: string;
  targetName?: string;
  itemId?: string;
  itemType?: 'project' | 'paper' | 'dataset' | 'eln' | 'formulation' | 'target' | 'molecule' | 'file';
  subTab?:
    | 'projects'
    | 'workflow'
    | 'targets'
    | 'docking'
    | 'molecule-design'
    | 'literature'
    | 'formulation'
    | 'eln'
    | 'data-analysis'
    | 'reports';
  user?: {
    name: string;
    role?: string;
    avatar?: string;
  };
  metadata?: Record<string, any>;
}

// Convenience Type Aliases for Research Lab Sub-Modules
export type ResearchAnalysisDataset = DataAnalysisDataset;
export type ResearchProjectTask = ResearchTask;
export type ResearchProjectResult = ResearchResultRecord;
export type FormulationStabilityStudy = StabilityStudyRecord;

// ----------------------------------------------------
// DRUG INTERACTION DATABASE TYPES
// ----------------------------------------------------
export type InteractionTargetType = 'drug' | 'food' | 'disease' | 'supplement';

export type DrugInteractionCategory =
  | 'Pharmacokinetic (Absorption)'
  | 'Pharmacokinetic (Distribution)'
  | 'Pharmacokinetic (Metabolism - CYP450)'
  | 'Pharmacokinetic (Metabolism - Phase II)'
  | 'Pharmacokinetic (Renal Elimination)'
  | 'Pharmacokinetic (Transporter - P-gp/BCRP/OATP)'
  | 'Pharmacodynamic (Synergy / Additive Toxicity)'
  | 'Pharmacodynamic (Antagonism)'
  | 'Pharmacodynamic (QT Prolongation)'
  | 'Pharmacodynamic (Bleeding Risk)'
  | 'Pharmacodynamic (Electrolyte Imbalance)'
  | 'Pharmacodynamic (CNS / Respiratory Depression)'
  | 'Pharmacodynamic (Serotonergic Toxicity)';

export interface DrugInteractionReference {
  title: string;
  source: string;
  citationUrl?: string;
  pmidOrDoi?: string;
}

export interface DrugInteractionEntry {
  id: string;
  primaryDrug: string;
  primaryDrugClass?: string;
  targetType: InteractionTargetType;
  interactingEntity: string;
  interactingEntityClass?: string;
  severity: 'Contraindicated' | 'Major' | 'Moderate' | 'Minor' | 'Beneficial / Synergistic';
  category: DrugInteractionCategory;
  mechanism: string;
  expectedEffect: string;
  clinicalSignificance: 'High' | 'Moderate' | 'Low';
  managementRecommendation: string;
  evidenceLevel:
    | 'Level 1: Controlled Trials & Label'
    | 'Level 2: Well-documented Cohorts & Case Series'
    | 'Level 3: Pharmacokinetic & Mechanistic Extrapolation';
  references: DrugInteractionReference[];
  tags: string[];
  cypEnzymes?: string[];
  transporters?: string[];
  onset?: 'Rapid (< 24h)' | 'Delayed (Days to Weeks)' | 'Variable / Cumulative';
}

// ----------------------------------------------------
// PHARMACOVIGILANCE CENTER TYPES
// ----------------------------------------------------
export type MedDraSoc =
  | 'Blood and lymphatic system disorders'
  | 'Cardiac disorders'
  | 'Congenital, familial and genetic disorders'
  | 'Ear and labyrinth disorders'
  | 'Endocrine disorders'
  | 'Eye disorders'
  | 'Gastrointestinal disorders'
  | 'General disorders and administration site conditions'
  | 'Hepatobiliary disorders'
  | 'Immune system disorders'
  | 'Infections and infestations'
  | 'Injury, poisoning and procedural complications'
  | 'Investigations'
  | 'Metabolism and nutrition disorders'
  | 'Musculoskeletal and connective tissue disorders'
  | 'Neoplasms benign, malignant and unspecified'
  | 'Nervous system disorders'
  | 'Pregnancy, puerperium and perinatal conditions'
  | 'Psychiatric disorders'
  | 'Renal and urinary disorders'
  | 'Reproductive system and breast disorders'
  | 'Respiratory, thoracic and mediastinal disorders'
  | 'Skin and subcutaneous tissue disorders'
  | 'Vascular disorders';

export interface ADRPharmacogenomicBiomarker {
  gene: string;
  allele: string;
  riskDescription: string;
  testingRecommendation: string;
}

export interface ADRRegulatoryWarning {
  agency: 'FDA' | 'EMA' | 'WHO' | 'CDSCO' | 'MHRA';
  warningType: 'Boxed Warning' | 'DHPC' | 'Safety Alert' | 'REMS' | 'Recall';
  date: string;
  summary: string;
  url?: string;
}

export type RawlinsThompsonClassification =
  | 'Type A (Augmented)'
  | 'Type B (Bizarre/Idiosyncratic)'
  | 'Type C (Chronic)'
  | 'Type D (Delayed)'
  | 'Type E (End-of-use)'
  | 'Type F (Failure)';

export interface ADREntry {
  id: string;
  drugGenericName: string;
  drugBrandNames?: string[];
  drugClass: string;
  reactionName: string;
  medDraSoc: MedDraSoc;
  medDraPt: string;
  severity: 'Mild' | 'Moderate' | 'Severe' | 'Life-Threatening / Fatal';
  frequency:
    | 'Very Common (≥10%)'
    | 'Common (1-10%)'
    | 'Uncommon (0.1-1%)'
    | 'Rare (0.01-0.1%)'
    | 'Very Rare (<0.01%)';
  rawlsThompsonType: RawlinsThompsonClassification;
  onsetTiming:
    | 'Immediate / Acute (<1h)'
    | 'Subacute (1-24h)'
    | 'Delayed (Days to Weeks)'
    | 'Latent (Months to Years)';
  riskFactors: string[];
  pharmacogenomicBiomarkers?: ADRPharmacogenomicBiomarker[];
  clinicalManifestations: string;
  preventionAndMitigation: string;
  treatmentAndAntidotes: string;
  regulatoryWarnings?: ADRRegulatoryWarning[];
  references: DrugInteractionReference[];
  tags: string[];
}

export interface AnonymizedPatientData {
  ageGroup: 'Pediatric (0-17)' | 'Adult (18-64)' | 'Geriatric (65+)';
  sex: 'Male' | 'Female' | 'Undisclosed';
  medicalHistory: string[];
  concurrentMedications: Array<{ drug: string; dose: string; indication: string }>;
}

export interface ADRCaseStudy {
  id: string;
  caseTitle: string;
  anonymizedPatient: AnonymizedPatientData;
  suspectedDrug: {
    name: string;
    dose: string;
    route: string;
    startDate: string;
    stopDate?: string;
    indication: string;
    lotBatchNumber?: string;
  };
  adverseEvent: {
    reaction: string;
    medDraSoc: MedDraSoc;
    onsetDate: string;
    dechallengeOutcome:
      | 'Positive (Resolved on stopping)'
      | 'Negative (No change)'
      | 'Not Done / Not Applicable'
      | 'Dose Reduced (Improved)';
    rechallengeOutcome:
      | 'Positive (Reappeared on re-exposure)'
      | 'Negative (Did not recur)'
      | 'Not Done';
    seriousnessCriteria: string[];
    laboratoryFindings: string;
  };
  naranjoAssessment: {
    answers: Record<number, number>; // 10 questions score sum
    totalScore: number;
    probability: 'Definite (≥9)' | 'Probable (5-8)' | 'Possible (1-4)' | 'Doubtful (≤0)';
  };
  whoUmcAssessment: {
    causality:
      | 'Certain'
      | 'Probable/Likely'
      | 'Possible'
      | 'Unlikely'
      | 'Conditional/Unclassified'
      | 'Unassessable/Unclassifiable';
    rationale: string;
  };
  hartwigSeverity: {
    level: number; // 1 to 7
    category: 'Mild (Levels 1-2)' | 'Moderate (Levels 3-4)' | 'Severe (Levels 5-7)';
  };
  schumockPreventability: {
    classification: 'Definitely Preventable' | 'Probably Preventable' | 'Not Preventable';
    rationale: string;
  };
  status: 'Draft' | 'Assessed' | 'Documented' | 'Simulated Reported';
  createdDate: string;
}

export interface SignalDetectionMetric {
  id: string;
  drugName: string;
  adverseEvent: string;
  a: number; // Drug + Event
  b: number; // Drug + Other Events
  c: number; // Other Drugs + Event
  d: number; // Other Drugs + Other Events
  prr: number; // (a/(a+b)) / (c/(c+d))
  prrCiLower: number;
  prrCiUpper: number;
  ror: number; // (a*d) / (b*c)
  rorCiLower: number;
  rorCiUpper: number;
  chiSquare: number;
  ic: number; // Information Component
  signalStatus: 'Strong Signal (PRR≥2, Chi2≥4, N≥3)' | 'Potential Signal' | 'No Disproportionality';
  surveillanceAgency: string;
  investigationStatus: 'Active Investigation' | 'Confirmed Signal' | 'Refuted Signal' | 'Under Review';
}

// ----------------------------------------------------
// INDUSTRIAL PHARMACY HUB TYPES
// ----------------------------------------------------
export type IndustrialTopicId =
  | 'manufacturing'
  | 'gmp'
  | 'glp'
  | 'gdp'
  | 'qa'
  | 'qc'
  | 'validation'
  | 'qualification'
  | 'production'
  | 'packaging'
  | 'documentation'
  | 'stability-testing'
  | 'sops'
  | 'process-development'
  | 'technology-transfer';

export interface IndustrialTopicProfile {
  id: IndustrialTopicId;
  title: string;
  category:
    | 'Manufacturing & Production'
    | 'Quality & Compliance'
    | 'Validation & Qualification'
    | 'Development & Tech Transfer';
  summary: string;
  definition: string;
  scientificPrinciple: string;
  processFlow: Array<{
    stepNumber: number;
    title: string;
    description: string;
    criticalParameters?: string[];
  }>;
  equipmentAndMachinery: Array<{
    name: string;
    type: string;
    purpose: string;
    operatingPrinciple: string;
  }>;
  applications: string[];
  importantParameters: Array<{
    parameter: string;
    targetRangeOrLimit: string;
    significance: string;
  }>;
  commonProblemsAndTroubleshooting: Array<{
    problem: string;
    rootCause: string;
    correctiveAction: string;
    preventiveAction: string;
  }>;
  regulatoryReferences: Array<{
    organization: 'FDA' | 'EMA' | 'WHO' | 'ICH' | 'PIC/S' | 'ISO' | 'ISPE';
    documentCode: string;
    title: string;
    url?: string;
  }>;
  relatedNoteTopics?: string[];
  interactiveToolId?: 'cleanroom-calc' | 'tablet-defects' | 'maco-calc' | 'arrhenius-calc' | 'bmr-checklist';
}

export interface IndustrialSOP {
  id: string;
  sopNumber: string;
  title: string;
  department: 'Production' | 'Quality Assurance' | 'Quality Control' | 'Warehouse & GDP' | 'Validation';
  effectiveDate: string;
  reviewCycle: string;
  objective: string;
  scope: string;
  responsibilities: string[];
  procedureSteps: Array<{
    step: string;
    instruction: string;
    safetyNote?: string;
  }>;
  formsAndRecords: string[];
}

// ----------------------------------------------------
// PHARMACEUTICAL LABORATORY KNOWLEDGE BASE TYPES
// ----------------------------------------------------
export type LabInstrumentId =
  | 'hplc'
  | 'hptlc'
  | 'tlc'
  | 'uv-vis'
  | 'ftir'
  | 'nmr'
  | 'gc'
  | 'dissolution'
  | 'disintegration'
  | 'friability'
  | 'hardness'
  | 'ph-meter'
  | 'stability-chamber'
  | 'karl-fischer'
  | 'dsc-tga';

export interface LabInstrumentProfile {
  id: LabInstrumentId;
  name: string;
  abbreviation: string;
  category:
    | 'Chromatography'
    | 'Spectroscopy'
    | 'Physical & Compendial Testing'
    | 'Thermal & Physical Characterization'
    | 'General Analytical';
  principle: string;
  workingConcept: string;
  instrumentComponents: Array<{
    name: string;
    function: string;
    keySpecifications?: string;
  }>;
  applications: string[];
  importantParametersAndSST: Array<{
    parameter: string;
    compendialStandardOrLimit: string;
    formulaOrCriteria?: string;
    clinicalSignificance: string;
  }>;
  sampleConsiderations: {
    preparation: string;
    solvents: string[];
    filtration: string;
    handlingPrecautions: string[];
  };
  resultInterpretation: {
    metrics: string[];
    typicalOutputDescription: string;
    quantitationMethods: string[];
  };
  commonErrorsAndTroubleshooting: Array<{
    symptom: string;
    probableCause: string;
    correctiveAction: string;
  }>;
  maintenanceBasics: string[];
  references: Array<{
    pharmacopoeiaOrGuideline: string;
    chapterNumber: string;
    title: string;
  }>;
  safetyNotes: string[];
}

// ----------------------------------------------------
// EXAM PREPARATION CENTER TYPES
// ----------------------------------------------------
export type ExamCategory =
  | 'B.Pharm'
  | 'M.Pharm'
  | 'Pharm.D'
  | 'GPAT'
  | 'NIPER'
  | 'Pharmacist Exam'
  | 'Drug Inspector'
  | 'University Exams';

export interface ExamQuestion {
  id: string;
  question: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
  subject: SubjectId | string;
  topic: string;
  subTopic?: string;
  pyqYear?: number;
  examSource?: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  clinicalOrIndustrialContext?: string;
  references?: string[];
}

export interface ExamPaper {
  id: string;
  title: string;
  category: ExamCategory;
  description: string;
  durationMinutes: number;
  totalQuestions: number;
  passingMarks: number;
  marksPerQuestion: number;
  negativeMarkingRatio: number; // e.g. 0.25 for 1/4th negative marking
  year?: number;
  subject?: SubjectId | 'All Subjects';
  difficulty: 'Easy' | 'Medium' | 'Hard' | 'Comprehensive';
  instructions: string[];
  tags: string[];
  attemptsCount: number;
  averageScore?: number;
  questions: ExamQuestion[];
}

export interface ExamAttempt {
  id: string;
  examId: string;
  examTitle: string;
  category: ExamCategory;
  userId?: string;
  startedAt: string;
  completedAt: string;
  timeSpentSeconds: number;
  userAnswers: Record<number, number>; // questionIndex -> selectedOptionIndex
  markedForReview: number[];
  score: number;
  totalMarks: number;
  percentage: number;
  accuracy: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  subjectBreakdown: Record<string, { total: number; correct: number; incorrect: number }>;
  weakTopics: string[];
  strengths: string[];
  recommendations: string[];
}

// ----------------------------------------------------
// PHARMA CAREER CENTER TYPES
// ----------------------------------------------------
export type CareerOpportunityCategory =
  | 'Job'
  | 'Internship'
  | 'Research Opportunity'
  | 'Fellowship'
  | 'M.Pharm Opportunity'
  | 'PhD Opportunity'
  | 'Government Vacancy'
  | 'Industry Career'
  | 'Academic Career';

export type CareerRoleTrack =
  | 'Production'
  | 'QA'
  | 'QC'
  | 'R&D'
  | 'Regulatory Affairs'
  | 'Pharmacovigilance'
  | 'Clinical Research'
  | 'Hospital Pharmacy'
  | 'Community Pharmacy'
  | 'Academia';

export interface CareerOpportunity {
  id: string;
  title: string;
  organization: string;
  organizationLogo?: string;
  category: CareerOpportunityCategory;
  roleType: CareerRoleTrack;
  eligibility: string[];
  location: string;
  isRemote?: boolean;
  experienceLevel: 'Fresher / Entry-Level' | '1-3 Years' | '3-5 Years' | '5+ Years' | 'Postgraduate / PhD';
  applicationDeadline: string;
  officialLink: string;
  description: string;
  keyResponsibilities: string[];
  stipendOrSalary?: string;
  verified: boolean;
  postedDate: string;
  bookmarked?: boolean;
}

export interface CareerGuideTrack {
  id: string;
  track: CareerRoleTrack;
  title: string;
  description: string;
  entryRequirements: string[];
  typicalDay: string[];
  coreSkills: string[];
  certifications: string[];
  careerLadder: string[];
  averageSalaryRange: string;
  keyEmployers: string[];
}

// ----------------------------------------------------
// PHARMACEUTICAL COMPANY DATABASE TYPES
// ----------------------------------------------------
export type CompanyType =
  | 'Innovative Biopharma'
  | 'Generic MNC'
  | 'Specialty Pharma'
  | 'CDMO / CRO'
  | 'Biotech'
  | 'API Manufacturer';

export interface PharmaCompany {
  id: string;
  name: string;
  logoUrl?: string;
  headquarters: {
    city: string;
    country: string;
    region: 'North America' | 'Europe' | 'Asia-Pacific' | 'India' | 'Global';
  };
  companyType: CompanyType;
  therapeuticAreas: string[];
  products: Array<{
    name: string;
    genericName: string;
    therapeuticClass: string;
    approvalYear?: number;
    isBlockbuster?: boolean;
  }>;
  researchAreas: string[];
  manufacturingFacilities: Array<{
    location: string;
    facilityType: string;
    regulatoryCertifications: string[];
  }>;
  careersUrl: string;
  websiteUrl: string;
  verifiedStatus: 'Verified Official' | 'Peer Reviewed' | 'Under Review';
  employeeCount?: string;
  foundedYear?: number;
  rAndDBudget?: string;
  stockTicker?: string;
  overview: string;
}

// ----------------------------------------------------
// PHARMA EVENTS TYPES
// ----------------------------------------------------
export type EventCategory =
  | 'Conference'
  | 'Webinar'
  | 'Workshop'
  | 'Seminar'
  | 'Research Conference'
  | 'Pharmacy Event'
  | 'Competition'
  | 'Career Fair';

export interface PharmaEvent {
  id: string;
  name: string;
  category: EventCategory;
  date: string;
  time: string;
  endDate?: string;
  format: 'Online / Virtual' | 'In-Person' | 'Hybrid';
  location: string;
  organizer: string;
  organizerLogo?: string;
  description: string;
  registrationInfo: {
    fee: string;
    deadline: string;
    link: string;
    cpdCredits?: string;
  };
  officialSource: string;
  targetAudience: string[];
  speakers?: Array<{
    name: string;
    designation: string;
    affiliation: string;
  }>;
  bookmarked?: boolean;
  isVerified: boolean;
  topics: string[];
}

// ----------------------------------------------------
// DRUG STRUCTURE LEARNING TYPES
// ----------------------------------------------------
export interface DrugStructureProfile {
  id: string;
  genericName: string;
  brandNames: string[];
  smiles: string;
  structureSvgPath?: string;
  formula: string;
  molecularWeight: number;
  chemicalClass: string;
  therapeuticCategory: string;
  primaryTarget: string;
  mechanismOfAction: string;
  functionalGroups: Array<{
    name: string;
    formula: string;
    roleInActivity: string;
    pKaOrPolarity?: string;
    colorAccent?: string;
  }>;
  pharmacophoreFeatures: Array<{
    feature:
      | 'Hydrogen Bond Donor'
      | 'Hydrogen Bond Acceptor'
      | 'Aromatic Center'
      | 'Hydrophobic Region'
      | 'Positive Ionizable'
      | 'Negative Ionizable';
    description: string;
  }>;
  sarInsights: Array<{
    modification: string;
    effectOnPotencyOrSelectivity: string;
    clinicalRelevance: string;
  }>;
  relatedAnalogs: Array<{
    name: string;
    relation: string;
    structuralDifference: string;
  }>;
  bioisosteresExploration?: Array<{
    originalGroup: string;
    replacementGroup: string;
    impactOnMetabolismAndBinding: string;
  }>;
}

// ----------------------------------------------------
// PHARMA GLOSSARY TYPES
// ----------------------------------------------------
export interface GlossaryTerm {
  id: string;
  term: string;
  phonetic?: string;
  subjectCategory:
    | SubjectId
    | 'pharmacovigilance'
    | 'industrial-pharmacy'
    | 'regulatory-affairs'
    | 'biotechnology'
    | 'general-pharmacy'
    | 'clinical-pharmacy';
  simpleDefinition: string;
  detailedExplanation: string;
  example: string;
  relatedTermIds: string[];
  relatedMedicineOrCompound?: string;
  references?: string[];
  verified: boolean;
}

// ----------------------------------------------------
// PHARMA FEED & PERSONALIZED DASHBOARD TYPES
// ----------------------------------------------------
export type FeedItemType =
  | 'note'
  | 'mcq'
  | 'question'
  | 'news'
  | 'paper'
  | 'medicine'
  | 'compound'
  | 'event'
  | 'career'
  | 'regulatory-alert';

export interface FeedItem {
  id: string;
  type: FeedItemType;
  title: string;
  summary: string;
  subjectId?: string;
  timestamp: string;
  authorOrSource: string;
  tags: string[];
  likes: number;
  views: number;
  targetId: string;
  targetTab: string;
  isTrending?: boolean;
  isUrgentAlert?: boolean;
}

export interface UserFeedPreferences {
  selectedSubjects: string[];
  followedTopics: string[];
  savedItemIds: string[];
  hiddenItemIds: string[];
  notifyOnNewPapers: boolean;
  notifyOnRegulatoryAlerts: boolean;
  notifyOnEvents: boolean;
  notifyOnJobs: boolean;
  profilePrivacy: 'public' | 'institutional' | 'private';
}

// ----------------------------------------------------
// RXSCHOLAR RESEARCH ACADEMY TYPES
// ----------------------------------------------------

export type ResearchStageId =
  | 'idea'
  | 'problem'
  | 'question'
  | 'literature'
  | 'gap'
  | 'hypothesis'
  | 'objectives'
  | 'study-design'
  | 'methodology'
  | 'materials-data'
  | 'experiment-computational'
  | 'data-collection'
  | 'data-analysis'
  | 'results'
  | 'discussion'
  | 'conclusion'
  | 'limitations'
  | 'future-work'
  | 'manuscript'
  | 'journal-selection'
  | 'submission'
  | 'revision'
  | 'publication';

export type ResearchPhaseCategory =
  | 'Conceptualization'
  | 'Design & Methodology'
  | 'Execution & Data'
  | 'Synthesis & Discussion'
  | 'Publication & Dissemination';

export interface ResearchStageTutorial {
  id: ResearchStageId;
  stageNumber: number;
  name: string;
  phase: ResearchPhaseCategory;
  shortDesc: string;
  whatIsThis: string;
  whyImportant: string;
  actionPlan: string[];
  whatToPrepare: string[];
  howPerformed: string;
  exampleProjectStory: {
    projectTitle: string;
    discipline: string;
    stageApplication: string;
  };
  commonMistakes: Array<{
    mistake: string;
    prevention: string;
  }>;
  qualityChecklist: Array<{
    id: string;
    item: string;
    mandatory?: boolean;
  }>;
  references: Array<{
    citation: string;
    type: 'Compendial Guidance' | 'Peer-Reviewed Literature' | 'Reporting Guideline' | 'Regulatory Standard';
    doiOrUrl?: string;
  }>;
  difficultyLevel: 'Beginner' | 'Intermediate' | 'Advanced';
  estimatedHours?: string;
}

export interface AcademyProjectFields {
  title: string;
  discipline: string;
  background: string;
  problemStatement: string;
  researchQuestion: string;
  hypothesis: string;
  aim: string;
  objectives: string[];
  literatureNotes: string;
  researchGap: string;
  studyDesign: string;
  methodology: string;
  materials: string[];
  experimentalDesign: string;
  dataCollectionNotes: string;
  dataAnalysisMethod: string;
  results: string;
  discussion: string;
  conclusion: string;
  limitations: string;
  futureWork: string;
  targetJournals: string[];
  references: string[];
}

export interface AcademyProject {
  id: string;
  title: string;
  discipline: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  currentStage: ResearchStageId;
  completedStages: ResearchStageId[];
  stageChecklistProgress: Record<string, boolean>; // key: `${stageId}-${checkId}`
  fields: AcademyProjectFields;
  createdAt: string;
  updatedAt: string;
  isTemplate?: boolean;
}

export type AcademicDiscipline =
  | 'Pharmaceutics & Drug Delivery'
  | 'Pharmacology & Toxicology'
  | 'Pharmaceutical & Organic Chemistry'
  | 'Medicinal Chemistry & Drug Discovery'
  | 'Pharmacognosy & Phytochemistry'
  | 'Pharmaceutical Analysis & Quality Control'
  | 'Clinical Pharmacy & Pharmacovigilance'
  | 'Bioinformatics & Computational Biology'
  | string;

export interface ResearchDisciplineRoadmap {
  id: string;
  discipline: string;
  title?: string;
  icon: string;
  color: string;
  description: string;
  keySubTracks: string[];
  subTracks?: string[];
  standardWorkflow: string[];
  steps?: Array<{
    stepNumber?: number;
    name?: string;
    title?: string;
    description?: string;
    tools?: string[];
  }>;
  suggestedRxScholarTools?: string[];
  recommendedTopics: Array<{
    title: string;
    level: 'Beginner' | 'Intermediate' | 'Advanced';
    rationale: string;
    description?: string;
    methodologyKeyword?: string;
    suggestedTools: string[];
  }>;
}

export interface ResearchCaseStudy {
  id: string;
  title: string;
  discipline: string;
  academicLevel?: string;
  authorsAndContext: string;
  isPublishedRealStudy: boolean;
  citationOrContext: string;
  publishedCitation?: string;
  abstractSummary?: string;
  problem: string;
  literatureBackground: string;
  researchGap: string;
  objectiveAndAim: string;
  methodologyAndDesign: string;
  experimentExecution: string;
  dataCollected: string;
  analysisAndStats: string;
  resultsSummary: string;
  discussionAndMechanisms: string;
  conclusion: string;
  limitationsIdentified: string;
  futureResearchDirections: string;
  publicationCommunication: string;
  keyLessons?: string[];
  journey?: Record<
    string,
    {
      summary?: string;
      details?: string;
      outcome?: string;
      rationale?: string;
      [key: string]: any;
    }
  >;
}

export interface PaperDeconstructedComponent {
  componentName: string;
  order: number;
  extractedContent: string;
  analysisInsight: string;
  [key: string]: any;
}

export interface DeconstructedResearchPaper {
  id: string;
  paperTitle: string;
  title?: string;
  journalAndYear: string;
  journal?: string;
  year?: number;
  authors?: string;
  doi?: string;
  discipline: string;
  abstract: string;
  components: PaperDeconstructedComponent[];
  timelineSteps: Array<{
    stepNumber: number;
    title: string;
    action: string;
    timeframe: string;
  }>;
  chronologicalTimeline?: Array<{
    stepNumber: number;
    title: string;
    action: string;
    timeframe: string;
  }>;
}

export interface MethodologyPlannerState {
  researchType: 'Formulation / Pharmaceutics' | 'In-Vitro Pharmacology' | 'In-Vivo Animal Model' | 'Analytical Chemistry' | 'Medicinal Chemistry Synthesis' | 'Molecular Docking / In-Silico' | 'Clinical / Observational Study' | 'Phytochemical Isolation';
  studyDesign: string;
  independentVariables: string[];
  dependentVariables: string[];
  controlledVariables: string[];
  sampleSizeOrBatchSize: string;
  experimentalGroups: string[];
  controls: {
    positiveControl?: string;
    negativeControl?: string;
    vehicleControl?: string;
    blankOrMatrix?: string;
  };
  outcomeMeasures: string[];
  instrumentsAndEquipments: string[];
  statisticalAnalysisMethods: string[];
  ethicalConsiderations: string;
}

export interface ResearchGapMatrixItem {
  id: string;
  paperTitle: string;
  authors: string;
  year: number;
  objective: string;
  method: string;
  sampleOrModel: string;
  variables: string;
  results: string;
  limitations: string;
  recommendations: string;
}

export interface ResearchSkillTutorial {
  id: string;
  title: string;
  category: 'Literature & Appraisal' | 'Design & Statistics' | 'Scientific Writing & Ethics' | 'Dissemination & Presentation';
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  summary: string;
  estimatedMinutes: number;
  learnContent: string;
  realWorldExample: string;
  example?: string;
  practiceExercise: string;
  quiz: Array<{
    question: string;
    options: string[];
    correctIndex: number;
    correctAnswer?: number;
    rationale: string;
    explanation?: string;
  }>;
  checklist: string[];
  keyChecklist?: string[];
}

export interface ResearchEthicsSection {
  id: string;
  title: string;
  subtitle: string;
  keyPrinciples: string[];
  regulatoryFrameworks: string[];
  practicalChecklist: string[];
  caseScenario: {
    situation: string;
    ethicalDilemma: string;
    properAction: string;
  };
}

export interface AcademyCertificateRecord {
  id: string;
  userName: string;
  moduleTitle: string;
  discipline: string;
  completedDate: string;
  verificationCode: string;
  skillsCertified: string[];
}

export type AchievementRarity = 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond';
export type AchievementCategory = 'mcq' | 'drugs' | 'research' | 'notes' | 'lab' | 'streak' | 'clinical';

export interface ScholarBadge {
  id: string;
  title: string;
  category: AchievementCategory;
  description: string;
  iconName: string;
  rarity: AchievementRarity;
  xpReward: number;
  requirementDescription: string;
  targetCount: number;
  currentCount?: number;
  isUnlocked: boolean;
  unlockedAt?: string;
  syllabusArea?: string;
}

export interface OfflineCacheStats {
  notesCount: number;
  mcqsCount: number;
  drugsCount: number;
  compoundsCount: number;
  newsCount: number;
  lastCachedAt?: string;
  totalSizeEstimatedKb: number;
}

// ----------------------------------------------------
// SECURE ADMINISTRATOR AUTHENTICATION & AUDIT TYPES
// ----------------------------------------------------
export interface AdminAccount {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'MODERATOR';
  passwordHash: string;
  passwordSalt: string;
  isActive: boolean;
  is2FAEnabled: boolean;
  twoFactorSecret?: string;
  recoveryCodes?: string[];
  createdAt: string;
  lastLoginAt?: string;
}

export interface AdminSession {
  token: string;
  adminId: string;
  firebaseUid?: string;
  email?: string;
  username: string;
  displayName: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'MODERATOR' | 'SUB_ADMIN';
  authProvider?: 'firebase' | 'express';
  permissions?: {
    manageUsers: boolean;
    manageContent: boolean;
    manageEquipment: boolean;
    manageResearch: boolean;
    manageMemberships: boolean;
    manageSystemSettings: boolean;
    viewAuditLogs: boolean;
    manageIntegrations?: boolean;
    manageIntegrationSecrets?: boolean;
    manageAIConfigurations?: boolean;
    manageAIModels?: boolean;
    manageAIPrompts?: boolean;
    manageGeneratedContent?: boolean;
    approveAIContent?: boolean;
    publishAIContent?: boolean;
    manageAIUsage?: boolean;
    manageWritingStudio?: boolean;
    manageDocumentTypes?: boolean;
    manageTemplates?: boolean;
    manageWritingPrompts?: boolean;
    manageAIWritingSettings?: boolean;
    manageWritingMembership?: boolean;
    viewWritingAnalytics?: boolean;
    manageWritingContent?: boolean;
    managePharmacyNotes?: boolean;
    managePharmacyCatalogue?: boolean;
    managePharmacyTemplates?: boolean;
    managePharmacyPrompts?: boolean;
    managePharmacyAISettings?: boolean;
    managePharmacySources?: boolean;
    managePharmacyMembership?: boolean;
    viewPharmacyAnalytics?: boolean;
    publishPharmacyNotes?: boolean;
    manageAcademyContent?: boolean;
    manageAcademySettings?: boolean;
    viewAcademyAnalytics?: boolean;
    manageResearchLab?: boolean;
    manageDrugLab?: boolean;
    manageDrugDataSources?: boolean;
    manageComputationalServices?: boolean;
    manageResearchContent?: boolean;
    manageResearchSettings?: boolean;
    managePVReports?: boolean;
    managePVReviewer?: boolean;
    managePVMedicalReview?: boolean;
    managePVSafetyAlerts?: boolean;
    managePVTerminology?: boolean;
    managePVSettings?: boolean;
    viewPVAuditLogs?: boolean;
    exportPVPatientData?: boolean;
    manageIndustrialContent?: boolean;
    manageIndustrialEquipment?: boolean;
    manageIndustrialSettings?: boolean;
    viewIndustrialAnalytics?: boolean;
    approveIndustrialContent?: boolean;
    managePharmaLabContent?: boolean;
    managePharmaLabSettings?: boolean;
    manageSSTMethods?: boolean;
    approveSSTCriteria?: boolean;
    reviewSSTAnalyses?: boolean;
    manageSSTSettings?: boolean;
    manageChromatogramContent?: boolean;
    reviewChromatogramAnalyses?: boolean;
    transferChromatogramToSST?: boolean;
    manageChromatogramSettings?: boolean;
    manageGCMethods?: boolean;
    approveGCCriteria?: boolean;
    reviewGCAnalyses?: boolean;
    manageHPTLCMethods?: boolean;
    approveHPTLCCriteria?: boolean;
    reviewHPTLCAnalyses?: boolean;
    managePhase4Settings?: boolean;
    manageDissolutionMethods?: boolean;
    approveDissolutionCriteria?: boolean;
    reviewDissolutionAnalyses?: boolean;
    manageDissolutionSettings?: boolean;
    managePharmaSuiteContent?: boolean;
    reviewPharmaSuiteRecords?: boolean;
    approvePharmaSuiteRecords?: boolean;
    managePharmaSuiteSettings?: boolean;
    managePharmaNews?: boolean;
    approvePharmaNews?: boolean;
    managePharmaNewsSettings?: boolean;
    manageLiteratureProviders?: boolean;
    manageLiteratureSettings?: boolean;
    reviewLiteratureDuplicates?: boolean;
  };
  is2FAEnabled: boolean;
  expiresAt: string;
  issuedAt: string;
  assignedPermissions?: string[];
  limitations?: string[];
}

export interface SubAdminTaskItem {
  id: string;
  title: string;
  description: string;
  assignedToSubAdminId: string;
  assignedToUsername: string;
  createdBy: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'in_progress' | 'completed' | 'verified';
  dueDate: string;
  category: string;
  completionNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubAdminAccountItem {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: 'SUB_ADMIN';
  department: string;
  assignedPermissions: string[];
  limitations: string[];
  isActive: boolean;
  tasksCount?: number;
  createdAt: string;
  lastActiveAt?: string;
}

export interface AdminActivityLog {
  id: string;
  timestamp: string;
  actionType: string;
  adminAccount: string;
  adminRole?: string;
  result: 'SUCCESS' | 'FAILURE' | 'WARNING';
  ipAddress: string;
  details?: string;
}

// ----------------------------------------------------
// RXSCHOLAR KNOWLEDGE EXPANSION & RESEARCH INTELLIGENCE
// ----------------------------------------------------
export type ContentDepthLevel = 'basic' | 'detailed' | 'advanced';

export interface ContentAuditSubjectMetric {
  subjectId: string;
  subjectName: string;
  discipline: string;
  totalTopics: number;
  completedTopics: number;
  incompleteTopics: number;
  emptyTopics: number;
  missingReferences: number;
  outdatedEntries: number;
  duplicateEntries: number;
  completenessScore: number; // 0 to 100
  lastAuditedAt: string;
}

export interface ContentAuditOverview {
  totalKnowledgeTopics: number;
  totalMedicines: number;
  totalCompounds: number;
  totalEquipment: number;
  totalResearchPapers: number;
  totalEducationalNotes: number;
  totalReferences: number;
  totalContentUpdates: number;
  topicsNeedingExpansion: number;
  topicsMissingSources: number;
  outdatedTopics: number;
  pendingReviewCount: number;
  failedJobsCount: number;
  averageCompleteness: number;
  researchUpdatesThisWeek: number;
  researchUpdatesThisMonth: number;
  subjects: ContentAuditSubjectMetric[];
}

export interface VerifiedReferenceItem {
  id: string;
  title: string;
  authors: string[];
  journalOrOrg: string;
  publicationYear: number;
  doi?: string;
  pmid?: string;
  pmcid?: string;
  officialUrl: string;
  sourceType: 'peer_reviewed' | 'pharmacopoeia' | 'regulatory_guidance' | 'clinical_trial' | 'academic_textbook';
  verificationStatus: 'verified' | 'unverified' | 'failed_crossref';
  verifiedDate?: string;
}

export interface KnowledgeEquation {
  name: string;
  formula: string;
  variables: { symbol: string; explanation: string }[];
  pharmaceuticalSignificance: string;
}

export interface KnowledgeTable {
  title: string;
  headers: string[];
  rows: string[][];
  footnote?: string;
}

export interface KnowledgeDiagram {
  title: string;
  description: string;
  caption: string;
  componentParts: { part: string; function: string }[];
}

export interface KnowledgeExpansionTopic {
  id: string;
  title: string;
  subjectId: string;
  course?: string;
  semester?: string;
  currentDepth: ContentDepthLevel;
  depthVersions: {
    basic: {
      definition: string;
      simpleExplanation: string;
      keyTerms: string[];
      basicExamples: string[];
      summary: string;
    };
    detailed: {
      scientificFundamentals: string;
      mechanismOfAction: string;
      classification: string[];
      importantParameters: string[];
      applications: string[];
      advantagesAndLimitations: { advantages: string[]; limitations: string[] };
      practicalExamples: string[];
    };
    advanced: {
      molecularMechanisms: string;
      quantitativeFormulations: KnowledgeEquation[];
      experimentalConsiderations: string[];
      emergingTechnologies: string[];
      researchGaps: string[];
      criticalAnalysis: string;
    };
  };
  tables: KnowledgeTable[];
  diagrams: KnowledgeDiagram[];
  frequentlyAskedQuestions: { question: string; answer: string; examImportance?: string }[];
  examinationQuestions: {
    mcqs: { question: string; options: string[]; correctIndex: number; explanation: string }[];
    shortAnswer: string[];
    longAnswer: string[];
  };
  practicalCaseStudies: { title: string; scenario: string; resolution: string }[];
  references: VerifiedReferenceItem[];
  qualityStatus: 'draft' | 'needs_review' | 'verified' | 'published' | 'outdated' | 'rejected';
  version: number;
  lastUpdated: string;
}

export interface ResearchIngestionJob {
  id: string;
  source: 'pubmed' | 'crossref' | 'openalex' | 'pubchem' | 'fda' | 'who';
  query: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  itemsFound: number;
  itemsIndexed: number;
  duplicateCount: number;
  error?: string;
  createdAt: string;
  finishedAt?: string;
}

export interface ContentVersionRecord {
  id: string;
  topicId: string;
  topicTitle: string;
  versionNumber: number;
  changeReason: string;
  previousSummary: string;
  newSummary: string;
  sourceUrl?: string;
  sourceDoi?: string;
  evidenceLevel: 'consensus' | 'meta_analysis' | 'clinical_trial' | 'preclinical' | 'preliminary';
  status: 'approved' | 'pending_review' | 'rejected';
  authorOrReviewer: string;
  timestamp: string;
}

export interface AdminKnowledgeControlConfig {
  autoDiscoveryEnabled: boolean;
  autoGenerationEnabled: boolean;
  autoPublishingEnabled: boolean;
  reviewRequirement: 'all' | 'clinical_only' | 'none';
  updateFrequency: 'daily' | 'weekly' | 'monthly';
  defaultDepth: ContentDepthLevel;
  modelName: string;
  tokenBudgetPerMonth: number;
  tokensConsumedThisMonth: number;
  maxBatchSize: number;
  prioritySources: string[];
  excludedSources: string[];
}

export interface AutomatedResearchReport {
  id: string;
  reportType: 'daily' | 'weekly' | 'monthly';
  title: string;
  periodStart: string;
  periodEnd: string;
  newPublicationsCount: number;
  keyBreakthroughs: string[];
  regulatoryUpdates: string[];
  expandedTopicsCount: number;
  pendingReviewCount: number;
  generatedAt: string;
}

export interface ContentDepthEvaluation {
  topicTitle?: string;
  evaluatedDepth: ContentDepthLevel;
  overallScore: number; // 0 to 100
  levelBreakdown: {
    basic: { score: number; passed: boolean; criteria: { name: string; met: boolean; details: string }[] };
    detailed: { score: number; passed: boolean; criteria: { name: string; met: boolean; details: string }[] };
    advanced: { score: number; passed: boolean; criteria: { name: string; met: boolean; details: string }[] };
  };
  keyStrengths: string[];
  gapsIdentified: string[];
  recommendedAction: string;
}

export interface SubsectionDescriptor {
  sectionKey: string;
  sectionName: string;
  category: 'fundamentals' | 'mechanism' | 'formulation' | 'analytical' | 'clinical' | 'regulatory' | 'pedagogy';
  description: string;
  priority: 'critical' | 'high' | 'medium';
  isPresent: boolean;
  previewSummary?: string;
  expansionWorkflow: string;
}

export interface TopicSubsectionAuditResult {
  topicTitle: string;
  subject: string;
  totalStandardSections: number;
  presentCount: number;
  missingCount: number;
  completenessPercentage: number;
  sections: SubsectionDescriptor[];
  evaluatedDepth: ContentDepthLevel;
  expansionRecommendation: string;
}

export interface ExpandedSubsectionResult {
  topicTitle: string;
  subject: string;
  sectionKey: string;
  sectionName: string;
  targetDepth: ContentDepthLevel;
  content: string;
  equations?: KnowledgeEquation[];
  tables?: KnowledgeTable[];
  references?: VerifiedReferenceItem[];
  generatedAt: string;
  source: string;
}

export * from './types/researchIntelligence';
export * from './types/ads';
export * from './types/firebasePhase1';
export * from './types/researchDrugLab';



