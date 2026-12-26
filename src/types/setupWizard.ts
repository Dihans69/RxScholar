/**
 * RxScholar Universal Ultimate Master Admin System — Setup Wizard, Health,
 * Guide Generator, Configuration Diff Preview & Propagation Sync Types.
 */

export type SetupItemStatus =
  | 'verified'
  | 'configured'
  | 'needs_credential'
  | 'needs_attention'
  | 'external_action_required'
  | 'deployment_required'
  | 'build_required'
  | 'optional'
  | 'not_applicable';

export type SetupPriority = 'required' | 'recommended' | 'optional';

export type DeploymentStatus =
  | 'draft'
  | 'validation_pending'
  | 'invalid'
  | 'ready_to_publish'
  | 'publishing'
  | 'published'
  | 'applied'
  | 'propagating'
  | 'verified'
  | 'partially_applied'
  | 'failed'
  | 'requires_external_action'
  | 'requires_redeployment'
  | 'requires_build'
  | 'rolled_back';

export interface SetupGuideDetail {
  whatNeedsConfig: string;
  whyNeeded: string;
  dependentFeatures: string[];
  requiredFields: string[];
  whereToObtain: string;
  whereToEnter: string;
  howToConfigure: string[];
  howToTest: string;
  expectedOutcome: string;
  buildOrDeployRequired: 'none' | 'redeploy_functions' | 'redeploy_rules' | 'redeploy_app' | 'new_android_build' | 'external_dns';
  docsUrl?: string;
}

export interface SetupCheckItem {
  id: string;
  stageNumber: number;
  stageKey: string;
  title: string;
  category: string;
  provider?: string;
  priority: SetupPriority;
  status: SetupItemStatus;
  configured: boolean;
  verified: boolean;
  summary: string;
  currentValueMasked?: string;
  missingItems: string[];
  testable: boolean;
  testKey?: string;
  adminTabTarget?: string;
  masterSectionTarget?: string;
  lastTestedAt?: string;
  lastTestMessage?: string;
  guide: SetupGuideDetail;
}

export interface SetupStageSummary {
  stageNumber: number;
  key: string;
  title: string;
  shortTitle: string;
  description: string;
  applicable: boolean;
  status: SetupItemStatus;
  completionPct: number;
  requiredCount: number;
  requiredDoneCount: number;
  totalChecks: number;
  doneChecks: number;
  checks: SetupCheckItem[];
}

export interface DetectedArchitecture {
  projectName: string;
  projectType: string;
  version: string;
  environment: 'development' | 'staging' | 'production';
  appUrl: string;
  isHttps: boolean;
  hostingProvider: string;
  backendProvider: string;
  databaseProvider: string;
  secondaryStore: string;
  authProvider: string;
  storageProvider: string;
  stackTags: string[];
  detectedIntegrations: string[];
  hasAndroidProject: boolean;
  hasFirebaseConfig: boolean;
  hasFirebaseFunctions: boolean;
  hasFirestoreRules: boolean;
  hasFirestoreIndexes: boolean;
  hasStorageRules: boolean;
  hasBlueprint: boolean;
  firebaseSummary: {
    projectId: string;
    appId: string;
    authDomain: string;
    firestoreDatabaseId: string;
    storageBucket: string;
    messagingSenderId: string;
    hasMeasurementId: boolean;
    hasOAuthClientId: boolean;
    hasRecaptchaSiteKey: boolean;
    firestoreIndexCount: number;
    firestoreRulesCount: number;
    storageRulesPathCount: number;
    cloudFunctionsCount: number;
    cloudFunctionExports: string[];
  };
  envPresence: Record<string, boolean>;
  paymentSummary: {
    applicable: boolean;
    provider: string;
    environment: 'test' | 'live';
    hasPublicKey: boolean;
    hasSecretKey: boolean;
    hasWebhookSecret: boolean;
  };
  integrationsSummary: {
    total: number;
    enabled: number;
    configured: number;
    connected: number;
    needsCredentials: number;
  };
}

export interface SetupHealthTile {
  key: string;
  label: string;
  status: SetupItemStatus;
  detail: string;
  stageNumber: number;
  adminTabTarget?: string;
  masterSectionTarget?: string;
  testKey?: string;
}

export interface SetupScanReport {
  scannedAt: string;
  architecture: DetectedArchitecture;
  overallCompletionPct: number;
  requiredTotal: number;
  requiredCompleted: number;
  recommendedTotal: number;
  recommendedCompleted: number;
  optionalTotal: number;
  externalActionCount: number;
  buildRequiredCount: number;
  deploymentRequiredCount: number;
  needsCredentialCount: number;
  healthTiles: SetupHealthTile[];
  stages: SetupStageSummary[];
  initialSetupState: PersistedSetupState;
  readinessChecks: {
    canCompleteInitialSetup: boolean;
    blockers: string[];
    warnings: string[];
  };
}

export interface PersistedSetupState {
  initialSetupCompleted: boolean;
  completedAt?: string;
  completedBy?: string;
  welcomeDismissed: boolean;
  activeEnvironment: 'development' | 'staging' | 'production';
  reviewedStages: number[];
  lastFullScanAt?: string;
  lastDiagnosticRunAt?: string;
  diagnosticResults: Record<string, {
    status: 'pass' | 'warn' | 'fail' | 'external' | 'unconfigured';
    message: string;
    testedAt: string;
    latencyMs?: number;
  }>;
  notes?: string;
}

export interface DiagnosticTestResult {
  testKey: string;
  status: 'pass' | 'warn' | 'fail' | 'external' | 'unconfigured';
  message: string;
  details?: Record<string, string | number | boolean>;
  latencyMs: number;
  testedAt: string;
}

export interface ConfigDiffItem {
  section: string;
  path: string;
  changeType: 'added' | 'removed' | 'modified';
  currentValue: string;
  proposedValue: string;
  isSensitive: boolean;
  impact: 'low' | 'medium' | 'high';
}

export interface ConfigDiffPreview {
  generatedAt: string;
  baseVersion: number;
  hasChanges: boolean;
  totalChanges: number;
  changedSections: string[];
  diffs: ConfigDiffItem[];
  affectedModules: string[];
  affectedPages: string[];
  affectedIntegrations: string[];
  requiredDatabaseChanges: string[];
  requiredDeploymentActions: string[];
  compatibilityWarnings: string[];
  securityImplications: string[];
  validationErrors: string[];
  validationWarnings: string[];
  highImpact: boolean;
  deploymentStatus: DeploymentStatus;
}

export interface ClientSyncRecord {
  clientId: string;
  platform: 'web' | 'mobile_web' | 'android';
  appVersion: string;
  appliedVersion: number;
  lastFetchAt: string;
  lastSuccessAt: string;
  status: 'verified' | 'outdated' | 'failed';
  userAgentShort: string;
  lastError?: string;
}

export interface PropagationTelemetry {
  activeVersionNumber: number;
  latestPublishedVersion: number;
  publishedAt: string;
  hasUnpublishedChanges: boolean;
  deploymentStatus: DeploymentStatus;
  connectedWebClients: number;
  connectedAndroidClients: number;
  verifiedClients: number;
  outdatedClients: number;
  failedClients: number;
  lastClientFetchAt?: string;
  lastClientSuccessAt?: string;
  minimumSupportedAppVersion: string;
  recentClients: ClientSyncRecord[];
  versionStatuses: Array<{
    versionId: string;
    versionNumber: number;
    summary: string;
    publishedAt: string;
    publishedBy: string;
    deploymentStatus: DeploymentStatus;
    changedSections: string[];
  }>;
}
