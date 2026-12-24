import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  DocumentSnapshot,
  QueryConstraint,
  getCountFromServer,
} from 'firebase/firestore';
import { db } from './config';
import { handleFirestoreError, OperationType } from './firestoreService';
import type {
  FirestoreUserDoc,
  AdminProfileDoc,
  EducationalContentDoc,
  ResearchPaperDoc,
  ResearchTopicDoc,
  ResearchUpdateDoc,
  SourceRegistryDoc,
  ResearchJobDoc,
  ContentReviewDoc,
  ContentVersionDoc,
  AdminAuditLogDoc,
  AppSettingsDoc,
  MembershipPlanDoc,
  TimestampLike,
} from '../types/firebasePhase1';

export const COLLECTION_NAMES = {
  USERS: 'users',
  ADMIN_PROFILES: 'adminProfiles',
  EDUCATIONAL_CONTENT: 'educationalContent',
  RESEARCH_PAPERS: 'researchPapers',
  RESEARCH_TOPICS: 'researchTopics',
  RESEARCH_UPDATES: 'researchUpdates',
  SOURCE_REGISTRY: 'sourceRegistry',
  RESEARCH_JOBS: 'researchJobs',
  CONTENT_REVIEWS: 'contentReviews',
  CONTENT_VERSIONS: 'contentVersions',
  ADMIN_AUDIT_LOGS: 'adminAuditLogs',
  APP_SETTINGS: 'appSettings',
  MEMBERSHIP_PLANS: 'membershipPlans',
  WRITING_DOCUMENTS: 'writingDocuments',
  WRITING_REFERENCES: 'writingReferences',
  WRITING_SHARE_LINKS: 'writingShareLinks',
  WRITING_DOCUMENT_TYPES: 'writingDocumentTypes',
  WRITING_TEMPLATES: 'writingTemplates',
  WRITING_PROMPTS: 'writingPromptTemplates',
  WRITING_SETTINGS: 'writingSettings',
  WRITING_USAGE_LOGS: 'writingUsageLogs',
  PRESENTATIONS: 'presentations',
  PRESENTATION_SLIDES: 'presentationSlides',
  PRESENTATION_TEMPLATES: 'presentationTemplates',
  PRESENTATION_VERSIONS: 'presentationVersions',
  PRESENTATION_ASSETS: 'presentationAssets',
  PRESENTATION_JOBS: 'presentationJobs',
  PRESENTATION_EXPORTS: 'presentationExports',
  PRESENTATION_ANIMATIONS: 'presentationAnimations',
  PRESENTATION_3D_MODELS: 'presentation3DModels',
  PRESENTATION_USAGE_LOGS: 'presentationUsageLogs',
  PRESENTATION_SETTINGS: 'presentationSettings',
  PRESENTATION_AUDIT_LOGS: 'presentationAuditLogs',
  EQUIPMENT_CATEGORIES: 'equipmentCategories',
  EQUIPMENT_MODELS: 'equipmentModels',
  EQUIPMENT_COMPONENTS: 'equipmentComponents',
  EQUIPMENT_MATERIALS: 'equipmentMaterials',
  EQUIPMENT_ANIMATIONS: 'equipmentAnimations',
  EQUIPMENT_LEARNING_MODULES: 'equipmentLearningModules',
  EQUIPMENT_PRACTICAL_LESSONS: 'equipmentPracticalLessons',
  EQUIPMENT_QUIZZES: 'equipmentQuizzes',
  EQUIPMENT_REFERENCES: 'equipmentReferences',
  EQUIPMENT_PROGRESS: 'equipmentProgress',
  EQUIPMENT_FAVORITES: 'equipmentFavorites',
  EQUIPMENT_USAGE_LOGS: 'equipmentUsageLogs',
  EQUIPMENT_SETTINGS: 'equipmentSettings',
  EQUIPMENT_AUDIT_LOGS: 'equipmentAuditLogs',
  ACADEMY_CATEGORIES: 'academyCategories',
  ACADEMY_COURSES: 'academyCourses',
  ACADEMY_MODULES: 'academyModules',
  ACADEMY_LESSONS: 'academyLessons',
  ACADEMY_RESOURCES: 'academyResources',
  ACADEMY_ROADMAPS: 'academyRoadmaps',
  ACADEMY_ROADMAP_STEPS: 'academyRoadmapSteps',
  ACADEMY_ASSIGNMENTS: 'academyAssignments',
  ACADEMY_ASSESSMENTS: 'academyAssessments',
  ACADEMY_QUESTIONS: 'academyQuestions',
  ACADEMY_ENROLLMENTS: 'academyEnrollments',
  ACADEMY_PROGRESS: 'academyProgress',
  ACADEMY_BOOKMARKS: 'academyBookmarks',
  ACADEMY_NOTES: 'academyNotes',
  ACADEMY_PROJECTS: 'academyProjects',
  ACADEMY_CERTIFICATES: 'academyCertificates',
  ACADEMY_CERTIFICATE_VERIFICATIONS: 'academyCertificateVerifications',
  ACADEMY_AI_JOBS: 'academyAIJobs',
  ACADEMY_AI_CONVERSATIONS: 'academyAIConversations',
  ACADEMY_AI_USAGE_LOGS: 'academyAIUsageLogs',
  ACADEMY_SETTINGS: 'academySettings',
  ACADEMY_AUDIT_LOGS: 'academyAuditLogs',
  RESEARCH_PROJECTS_LAB: 'researchProjects',
  RESEARCH_LITERATURE_COLLECTIONS: 'researchLiteratureCollections',
  RESEARCH_QUESTIONS: 'researchQuestions',
  RESEARCH_EXPERIMENTAL_DESIGNS: 'researchExperimentalDesigns',
  RESEARCH_FORMULATIONS: 'researchFormulations',
  RESEARCH_ANALYTICAL_METHODS: 'researchAnalyticalMethods',
  RESEARCH_DATASETS: 'researchDatasets',
  RESEARCH_NOTEBOOK_ENTRIES: 'researchNotebookEntries',
  RESEARCH_EXPORTS: 'researchExports',
  DRUG_PROFILES: 'drugProfiles',
  DRUG_COMPOUNDS: 'drugCompounds',
  DRUG_TARGETS: 'drugTargets',
  DRUG_DISCOVERY_PROJECTS: 'drugDiscoveryProjects',
  DRUG_DOCKING_JOBS: 'drugDockingJobs',
  DRUG_ADMET_JOBS: 'drugAdmetJobs',
  DRUG_INTERACTION_ANALYSES: 'drugInteractionAnalyses',
  DRUG_PKPD_SIMULATIONS: 'drugPkpdSimulations',
  DRUG_SAVED_COMPOUNDS: 'drugSavedCompounds',
  RESEARCH_AI_CONVERSATIONS: 'researchAIConversations',
  RESEARCH_AI_USAGE_LOGS: 'researchAIUsageLogs',
  COMPUTATIONAL_JOBS: 'computationalJobs',
  RESEARCH_DATA_SOURCES: 'researchDataSources',
  RESEARCH_LAB_SETTINGS: 'researchLabSettings',
  RESEARCH_AUDIT_LOGS: 'researchAuditLogs',
  PV_REPORTS: 'pvReports',
  PV_REPORT_PRODUCTS: 'pvReportProducts',
  PV_REPORT_REACTIONS: 'pvReportReactions',
  PV_REPORT_MEDICAL_HISTORY: 'pvReportMedicalHistory',
  PV_REPORT_CONCOMITANT_MEDICINES: 'pvReportConcomitantMedicines',
  PV_REPORT_ATTACHMENTS: 'pvReportAttachments',
  PV_REPORT_FOLLOW_UPS: 'pvReportFollowUps',
  PV_REPORT_RECEIPTS: 'pvReportReceipts',
  PV_CASES: 'pvCases',
  PV_CASE_VERSIONS: 'pvCaseVersions',
  PV_CASE_ASSIGNMENTS: 'pvCaseAssignments',
  PV_CASE_REVIEWS: 'pvCaseReviews',
  PV_CASE_VALIDATIONS: 'pvCaseValidations',
  PV_CASE_DUPLICATES: 'pvCaseDuplicates',
  PV_CASE_NARRATIVES: 'pvCaseNarratives',
  PV_CASE_CODING: 'pvCaseCoding',
  PV_CASE_ASSESSMENTS: 'pvCaseAssessments',
  PV_CASE_AUDIT_LOGS: 'pvCaseAuditLogs',
  PV_DRUG_SAFETY_PROFILES: 'pvDrugSafetyProfiles',
  PV_DRUG_EVENT_RECORDS: 'pvDrugEventRecords',
  PV_SAFETY_SIGNALS: 'pvSafetySignals',
  PV_SIGNAL_REVIEWS: 'pvSignalReviews',
  PV_SAFETY_ALERTS: 'pvSafetyAlerts',
  PV_LITERATURE_REVIEWS: 'pvLiteratureReviews',
  PV_RISK_ASSESSMENTS: 'pvRiskAssessments',
  PV_TERMINOLOGY_CONFIGS: 'pvTerminologyConfigs',
  PV_DATA_SOURCE_CONFIGS: 'pvDataSourceConfigs',
  PV_WORKFLOW_CONFIGS: 'pvWorkflowConfigs',
  PV_REPORTING_TEMPLATES: 'pvReportingTemplates',
  PV_AI_JOBS: 'pvAIJobs',
  PV_AI_USAGE_LOGS: 'pvAIUsageLogs',
  PV_NOTIFICATIONS: 'pvNotifications',
  PV_SETTINGS: 'pvSettings',
  PV_ADMIN_AUDIT_LOGS: 'pvAdminAuditLogs',
  INDUSTRIAL_CATEGORIES: 'industrialCategories',
  INDUSTRIAL_TOPICS: 'industrialTopics',
  INDUSTRIAL_LEARNING_MODULES: 'industrialLearningModules',
  INDUSTRIAL_SYLLABI: 'industrialSyllabi',
  INDUSTRIAL_PROCESSES: 'industrialProcesses',
  INDUSTRIAL_PROCESS_STEPS: 'industrialProcessSteps',
  INDUSTRIAL_EQUIPMENT: 'industrialEquipment',
  INDUSTRIAL_EQUIPMENT_COMPONENTS: 'industrialEquipmentComponents',
  INDUSTRIAL_EQUIPMENT_MODELS: 'industrialEquipmentModels',
  INDUSTRIAL_FORMULATIONS: 'industrialFormulations',
  INDUSTRIAL_FORMULATION_VERSIONS: 'industrialFormulationVersions',
  INDUSTRIAL_BATCH_CALCULATIONS: 'industrialBatchCalculations',
  INDUSTRIAL_CASE_STUDIES: 'industrialCaseStudies',
  INDUSTRIAL_CALCULATORS: 'industrialCalculators',
  INDUSTRIAL_CALCULATOR_HISTORY: 'industrialCalculatorHistory',
  INDUSTRIAL_GMP_RESOURCES: 'industrialGMPResources',
  INDUSTRIAL_QA_RECORDS: 'industrialQARecords',
  INDUSTRIAL_QC_METHODS: 'industrialQCMethods',
  INDUSTRIAL_VALIDATION_TEMPLATES: 'industrialValidationTemplates',
  INDUSTRIAL_PACKAGING_RESOURCES: 'industrialPackagingResources',
  INDUSTRIAL_RESEARCH_RESOURCES: 'industrialResearchResources',
  INDUSTRIAL_ASSESSMENTS: 'industrialAssessments',
  INDUSTRIAL_USER_PROGRESS: 'industrialUserProgress',
  INDUSTRIAL_BOOKMARKS: 'industrialBookmarks',
  INDUSTRIAL_AI_JOBS: 'industrialAIJobs',
  INDUSTRIAL_SETTINGS: 'industrialSettings',
  INDUSTRIAL_ADMIN_AUDIT_LOGS: 'industrialAdminAuditLogs',
  PHARMA_LAB_CATEGORIES: 'pharmaLabCategories',
  PHARMA_LAB_TOPICS: 'pharmaLabTopics',
  PHARMA_LAB_INSTRUMENTS: 'pharmaLabInstruments',
  PHARMA_LAB_CALCULATORS: 'pharmaLabCalculators',
  PHARMA_LAB_CALCULATION_HISTORY: 'pharmaLabCalculationHistory',
  PHARMA_LAB_NOTEBOOK: 'pharmaLabNotebook',
  PHARMA_LAB_USER_PROGRESS: 'pharmaLabUserProgress',
  PHARMA_LAB_SETTINGS: 'pharmaLabSettings',
  SST_METHODS: 'sstMethods',
  SST_METHOD_VERSIONS: 'sstMethodVersions',
  SST_METHOD_CRITERIA: 'sstMethodCriteria',
  SST_CRITERIA_VERSIONS: 'sstCriteriaVersions',
  SST_ANALYSES: 'sstAnalyses',
  SST_INJECTION_SEQUENCES: 'sstInjectionSequences',
  SST_INJECTION_RESULTS: 'sstInjectionResults',
  SST_CALCULATION_RESULTS: 'sstCalculationResults',
  SST_EVALUATIONS: 'sstEvaluations',
  SST_REVIEWS: 'sstReviews',
  SST_REPORTS: 'sstReports',
  SST_AUDIT_LOGS: 'sstAuditLogs',
  SST_SETTINGS: 'sstSettings',
  CHROMATOGRAM_ANALYSES: 'chromatogramAnalyses',
  CHROMATOGRAM_ORIGINAL_FILES: 'chromatogramOriginalFiles',
  CHROMATOGRAM_RAW_DATA: 'chromatogramRawData',
  CHROMATOGRAM_PROCESSED_DATA: 'chromatogramProcessedData',
  CHROMATOGRAM_PROCESSING_VERSIONS: 'chromatogramProcessingVersions',
  CHROMATOGRAM_PEAK_RESULTS: 'chromatogramPeakResults',
  CHROMATOGRAM_INTEGRATION_RESULTS: 'chromatogramIntegrationResults',
  CHROMATOGRAM_PEAK_EDITS: 'chromatogramPeakEdits',
  CHROMATOGRAM_BASELINE_CONFIGS: 'chromatogramBaselineConfigs',
  CHROMATOGRAM_DETECTION_CONFIGS: 'chromatogramDetectionConfigs',
  CHROMATOGRAM_COMPARISONS: 'chromatogramComparisons',
  CHROMATOGRAM_PEAK_IDENTIFICATIONS: 'chromatogramPeakIdentifications',
  CHROMATOGRAM_SST_TRANSFERS: 'chromatogramSSTTransfers',
  CHROMATOGRAM_REPORTS: 'chromatogramReports',
  CHROMATOGRAM_AI_JOBS: 'chromatogramAIJobs',
  CHROMATOGRAM_AUDIT_LOGS: 'chromatogramAuditLogs',
  CHROMATOGRAM_SETTINGS: 'chromatogramSettings',
  // Phase 4: GC (16 collections)
  GC_METHODS: 'gcMethods',
  GC_METHOD_VERSIONS: 'gcMethodVersions',
  GC_INJECTIONS: 'gcInjections',
  GC_INJECTION_SEQUENCES: 'gcInjectionSequences',
  GC_CHROMATOGRAMS: 'gcChromatograms',
  GC_RAW_DATA_REFERENCES: 'gcRawDataReferences',
  GC_PEAK_RESULTS: 'gcPeakResults',
  GC_INTEGRATION_VERSIONS: 'gcIntegrationVersions',
  GC_CALIBRATION_CURVES: 'gcCalibrationCurves',
  GC_CALIBRATION_POINTS: 'gcCalibrationPoints',
  GC_SST_ANALYSES: 'gcSSTAnalyses',
  GC_SST_CRITERIA: 'gcSSTCriteria',
  GC_SST_RESULTS: 'gcSSTResults',
  GC_REVIEWS: 'gcReviews',
  GC_REPORTS: 'gcReports',
  GC_AUDIT_LOGS: 'gcAuditLogs',
  // Phase 4: HPTLC (18 collections)
  HPTLC_METHODS: 'hptlcMethods',
  HPTLC_METHOD_VERSIONS: 'hptlcMethodVersions',
  HPTLC_PLATES: 'hptlcPlates',
  HPTLC_PLATE_IMAGES: 'hptlcPlateImages',
  HPTLC_TRACKS: 'hptlcTracks',
  HPTLC_SPOTS: 'hptlcSpots',
  HPTLC_RF_RESULTS: 'hptlcRfResults',
  HPTLC_DENSITOGRAMS: 'hptlcDensitograms',
  HPTLC_RAW_DATA_REFERENCES: 'hptlcRawDataReferences',
  HPTLC_PEAK_RESULTS: 'hptlcPeakResults',
  HPTLC_CALIBRATION_CURVES: 'hptlcCalibrationCurves',
  HPTLC_CALIBRATION_POINTS: 'hptlcCalibrationPoints',
  HPTLC_SST_ANALYSES: 'hptlcSSTAnalyses',
  HPTLC_SST_CRITERIA: 'hptlcSSTCriteria',
  HPTLC_SST_RESULTS: 'hptlcSSTResults',
  HPTLC_REVIEWS: 'hptlcReviews',
  HPTLC_REPORTS: 'hptlcReports',
  HPTLC_AUDIT_LOGS: 'hptlcAuditLogs',
  // Phase 5: Dissolution Testing & Drug Release Profile Analyzer (25 collections)
  DISSOLUTION_EXPERIMENTS: 'dissolutionExperiments',
  DISSOLUTION_METHODS: 'dissolutionMethods',
  DISSOLUTION_METHOD_VERSIONS: 'dissolutionMethodVersions',
  DISSOLUTION_APPARATUS_CONFIGS: 'dissolutionApparatusConfigs',
  DISSOLUTION_MEDIA_CONFIGS: 'dissolutionMediaConfigs',
  DISSOLUTION_SAMPLING_SCHEDULES: 'dissolutionSamplingSchedules',
  DISSOLUTION_SAMPLING_RECORDS: 'dissolutionSamplingRecords',
  DISSOLUTION_RAW_DATA: 'dissolutionRawData',
  DISSOLUTION_PROCESSED_DATA: 'dissolutionProcessedData',
  DISSOLUTION_CALIBRATION_DATA: 'dissolutionCalibrationData',
  DISSOLUTION_CALCULATIONS: 'dissolutionCalculations',
  DISSOLUTION_VESSEL_RESULTS: 'dissolutionVesselResults',
  DISSOLUTION_PROFILES: 'dissolutionProfiles',
  DISSOLUTION_PROFILE_COMPARISONS: 'dissolutionProfileComparisons',
  DISSOLUTION_SIMILARITY_RESULTS: 'dissolutionSimilarityResults',
  DISSOLUTION_ACCEPTANCE_CRITERIA: 'dissolutionAcceptanceCriteria',
  DISSOLUTION_EVALUATIONS: 'dissolutionEvaluations',
  DISSOLUTION_REVIEWS: 'dissolutionReviews',
  DISSOLUTION_KINETIC_ANALYSES: 'dissolutionKineticAnalyses',
  DISSOLUTION_IVRT_STUDIES: 'dissolutionIVRTStudies',
  DISSOLUTION_IVPT_STUDIES: 'dissolutionIVPTStudies',
  DISSOLUTION_REPORTS: 'dissolutionReports',
  DISSOLUTION_AI_JOBS: 'dissolutionAIJobs',
  DISSOLUTION_SETTINGS: 'dissolutionSettings',
  DISSOLUTION_AUDIT_LOGS: 'dissolutionAuditLogs',
  // Phases 6–15: Advanced Pharma Lab Suite (46 collections)
  FORMULATION_PROJECTS: 'formulationProjects',
  FORMULATION_BATCHES: 'formulationBatches',
  FORMULATION_INGREDIENTS: 'formulationIngredients',
  FORMULATION_EXPERIMENTS: 'formulationExperiments',
  FORMULATION_COMPATIBILITY: 'formulationCompatibility',
  FORMULATION_QBD_PROFILES: 'formulationQbDProfiles',
  FORMULATION_DOE_STUDIES: 'formulationDoEStudies',
  PREFORMULATION_STUDIES: 'preformulationStudies',
  DRUG_CHARACTERIZATION_RESULTS: 'drugCharacterizationResults',
  STABILITY_STUDIES: 'stabilityStudies',
  STABILITY_PROTOCOLS: 'stabilityProtocols',
  STABILITY_RESULTS: 'stabilityResults',
  STABILITY_REPORTS: 'stabilityReports',
  ANALYTICAL_METHODS: 'analyticalMethods',
  ANALYTICAL_METHOD_VERSIONS: 'analyticalMethodVersions',
  ANALYTICAL_VALIDATION_STUDIES: 'analyticalValidationStudies',
  ANALYTICAL_VALIDATION_RESULTS: 'analyticalValidationResults',
  QC_PROJECTS: 'qcProjects',
  QC_SPECIFICATIONS: 'qcSpecifications',
  QC_TEST_RESULTS: 'qcTestResults',
  QC_INVESTIGATIONS: 'qcInvestigations',
  QA_DOCUMENTS: 'qaDocuments',
  QA_DEVIATIONS: 'qaDeviations',
  QA_CAPA_RECORDS: 'qaCAPARecords',
  QA_CHANGE_CONTROLS: 'qaChangeControls',
  QA_AUDIT_RECORDS: 'qaAuditRecords',
  MANUFACTURING_PROJECTS: 'manufacturingProjects',
  MANUFACTURING_BATCHES: 'manufacturingBatches',
  MANUFACTURING_SIMULATIONS: 'manufacturingSimulations',
  MANUFACTURING_SCALE_UP_STUDIES: 'manufacturingScaleUpStudies',
  NANOTECHNOLOGY_PROJECTS: 'nanotechnologyProjects',
  NANO_FORMULATIONS: 'nanoFormulations',
  NANO_CHARACTERIZATION_RESULTS: 'nanoCharacterizationResults',
  NANO_RELEASE_STUDIES: 'nanoReleaseStudies',
  PHARMACOKINETIC_STUDIES: 'pharmacokineticStudies',
  PHARMACOKINETIC_DATA: 'pharmacokineticData',
  PHARMACOKINETIC_RESULTS: 'pharmacokineticResults',
  BIOEQUIVALENCE_STUDIES: 'bioequivalenceStudies',
  IVIVC_STUDIES: 'ivivcStudies',
  PBPK_MODELS: 'pbpkModels',
  PHARMA_RESEARCH_PROJECTS: 'pharmaResearchProjects',
  PHARMA_RESEARCH_EXPERIMENTS: 'pharmaResearchExperiments',
  PHARMA_RESEARCH_DATASETS: 'pharmaResearchDatasets',
  PHARMA_RESEARCH_REPORTS: 'pharmaResearchReports',
  PHARMA_LAB_SUITE_SETTINGS: 'pharmaLabSettings',
  PHARMA_LAB_SUITE_AUDIT_LOGS: 'pharmaLabAuditLogs',
  CLINICAL_CASE_ATTEMPTS: 'clinicalCaseAttempts',
  CLINICAL_CASE_BOOKMARKS: 'clinicalCaseBookmarks',
  PHARMA_NEWS: 'pharmaNews',
  PHARMA_NEWS_SOURCES: 'pharmaNewsSources',
  PHARMA_NEWS_CATEGORIES: 'pharmaNewsCategories',
  PHARMA_NEWS_INGESTION_JOBS: 'pharmaNewsIngestionJobs',
  PHARMA_NEWS_PROCESSING_LOGS: 'pharmaNewsProcessingLogs',
  PHARMA_NEWS_VERSIONS: 'pharmaNewsVersions',
  PHARMA_NEWS_REVIEWS: 'pharmaNewsReviews',
  PHARMA_NEWS_DUPLICATES: 'pharmaNewsDuplicates',
  PHARMA_NEWS_CORRECTIONS: 'pharmaNewsCorrections',
  PHARMA_SAFETY_ALERTS: 'pharmaSafetyAlerts',
  PHARMA_REGULATORY_UPDATES: 'pharmaRegulatoryUpdates',
  PHARMA_CLINICAL_TRIAL_UPDATES: 'pharmaClinicalTrialUpdates',
  PHARMA_RESEARCH_UPDATES: 'pharmaResearchUpdates',
  PHARMA_NEWS_BOOKMARKS: 'pharmaNewsBookmarks',
  PHARMA_NEWS_SUBSCRIPTIONS: 'pharmaNewsSubscriptions',
  PHARMA_NEWS_NOTIFICATIONS: 'pharmaNewsNotifications',
  PHARMA_NEWS_DIGEST_JOBS: 'pharmaNewsDigestJobs',
  PHARMA_NEWS_SETTINGS: 'pharmaNewsSettings',
  PHARMA_NEWS_AUDIT_LOGS: 'pharmaNewsAuditLogs',
  LITERATURE_PAPERS: 'literaturePapers',
  LITERATURE_FULL_TEXT_LOCATIONS: 'literatureFullTextLocations',
  LITERATURE_PROVIDER_CONFIGS: 'literatureProviderConfigs',
  LITERATURE_DUPLICATE_REVIEWS: 'literatureDuplicateReviews',
  USER_PAPER_LIBRARIES: 'userPaperLibraries',
  USER_PAPER_COLLECTIONS: 'userPaperCollections',
  USER_PAPER_ANNOTATIONS: 'userPaperAnnotations',
  USER_READING_PROGRESS: 'userReadingProgress',
  LITERATURE_SEARCH_HISTORY: 'literatureSearchHistory',
  LITERATURE_AI_ANALYSES: 'literatureAIAnalyses',
  LITERATURE_REVIEW_PROJECTS: 'literatureReviewProjects',
  LITERATURE_ALERTS: 'literatureAlerts',
  LITERATURE_NOTIFICATIONS: 'literatureNotifications',
  LITERATURE_SETTINGS: 'literatureSettings',
  LITERATURE_AUDIT_LOGS: 'literatureAuditLogs',
} as const;

export function timestampToIso(value: TimestampLike | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return new Date(value).toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object' && typeof (value as any).toDate === 'function') {
    return (value as any).toDate().toISOString();
  }
  if (typeof value === 'object' && typeof (value as any).seconds === 'number') {
    return new Date((value as any).seconds * 1000).toISOString();
  }
  return null;
}

export interface PaginatedResult<T> {
  items: T[];
  lastDoc: DocumentSnapshot | null;
  hasMore: boolean;
}

export async function fetchUserProfileDoc(uid: string): Promise<FirestoreUserDoc | null> {
  const path = `${COLLECTION_NAMES.USERS}/${uid}`;
  try {
    const snap = await getDoc(doc(db, COLLECTION_NAMES.USERS, uid));
    return snap.exists() ? ({ uid: snap.id, ...snap.data() } as FirestoreUserDoc) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAdminProfileDoc(uid: string): Promise<AdminProfileDoc | null> {
  const path = `${COLLECTION_NAMES.ADMIN_PROFILES}/${uid}`;
  try {
    const snap = await getDoc(doc(db, COLLECTION_NAMES.ADMIN_PROFILES, uid));
    return snap.exists() ? ({ uid: snap.id, ...snap.data() } as AdminProfileDoc) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchPublishedEducationalContentPage(options?: {
  category?: string;
  pageSize?: number;
  cursor?: DocumentSnapshot | null;
}): Promise<PaginatedResult<EducationalContentDoc>> {
  const path = COLLECTION_NAMES.EDUCATIONAL_CONTENT;
  const pageSize = Math.min(50, Math.max(1, options?.pageSize || 20));
  try {
    const constraints: QueryConstraint[] = [where('status', '==', 'published')];
    if (options?.category) {
      constraints.push(where('category', '==', options.category));
    }
    constraints.push(orderBy('publishedAt', 'desc'));
    if (options?.cursor) {
      constraints.push(startAfter(options.cursor));
    }
    constraints.push(limit(pageSize + 1));

    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const slicedDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      items: slicedDocs.map((d) => ({ id: d.id, ...d.data() } as EducationalContentDoc)),
      lastDoc: slicedDocs.length > 0 ? slicedDocs[slicedDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchActiveMembershipPlans(): Promise<MembershipPlanDoc[]> {
  const path = COLLECTION_NAMES.MEMBERSHIP_PLANS;
  try {
    const q = query(
      collection(db, path),
      where('isActive', '==', true),
      orderBy('price', 'asc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as MembershipPlanDoc));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPublicAppSettings(): Promise<AppSettingsDoc | null> {
  const path = `${COLLECTION_NAMES.APP_SETTINGS}/global`;
  try {
    const snap = await getDoc(doc(db, COLLECTION_NAMES.APP_SETTINGS, 'global'));
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as AppSettingsDoc) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchCollectionCount(collectionName: string, statusField?: string, statusValue?: unknown): Promise<number> {
  try {
    const colRef = collection(db, collectionName);
    const targetQuery = statusField ? query(colRef, where(statusField, '==', statusValue)) : colRef;
    const agg = await getCountFromServer(targetQuery);
    return agg.data().count;
  } catch {
    return 0;
  }
}

export type AnyPhase1CollectionDoc =
  | FirestoreUserDoc
  | AdminProfileDoc
  | EducationalContentDoc
  | ResearchPaperDoc
  | ResearchTopicDoc
  | ResearchUpdateDoc
  | SourceRegistryDoc
  | ResearchJobDoc
  | ContentReviewDoc
  | ContentVersionDoc
  | AdminAuditLogDoc
  | AppSettingsDoc
  | MembershipPlanDoc;
