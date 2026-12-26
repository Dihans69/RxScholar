/**
 * RxScholar Universal No-Code Master Admin Control Center — Shared Types
 * Single authoritative schema for dynamic configuration, publishing, rollback,
 * feature registry, UI theming, page building, safety services, workflows, and RBAC.
 */

import type { AdminPermissionKey } from './firebasePhase1';

export type CapabilityClass =
  | 'REMOTE_EDITABLE'
  | 'EXTERNAL_SETUP_REQUIRED'
  | 'BUILD_REQUIRED';

export type ServiceAccessTier =
  | 'free'
  | 'premium'
  | 'subscription_required'
  | 'usage_based'
  | 'temporarily_free'
  | 'promotional';

export type PlatformTarget = 'web' | 'mobile_web' | 'android_planned';

export type SettingDataType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'boolean'
  | 'select'
  | 'color'
  | 'url'
  | 'slider';

export interface AppIdentityConfig {
  appDisplayName: string;
  websiteName: string;
  shortName: string;
  tagline: string;
  description: string;
  organizationName: string;
  supportEmail: string;
  supportContact: string;
  websiteUrl: string;
  copyrightText: string;
  socialLinks: {
    twitter: string;
    linkedin: string;
    youtube: string;
    github: string;
  };
  disclaimerText: string;
}

export interface BrandingConfig {
  logoText: string;
  logoLightUrl: string;
  logoDarkUrl: string;
  secondaryLogoUrl: string;
  faviconUrl: string;
  loginLogoUrl: string;
  bannerImageUrl: string;
  defaultAvatarUrl: string;
  backgroundImageUrl: string;
}

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  sidebarBg: string;
  surfaceLight: string;
  surfaceDark: string;
  borderRadiusPx: number;
  fontFamily: string;
  defaultMode: 'light' | 'dark';
}

export interface ThemeConfig {
  activePresetId: string;
  defaultMode: 'light' | 'dark';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  sidebarBg: string;
  surfaceLight: string;
  surfaceDark: string;
  cardBgLight: string;
  cardBgDark: string;
  textPrimaryLight: string;
  textPrimaryDark: string;
  borderColorLight: string;
  borderColorDark: string;
  fontFamily: string;
  baseFontSizePx: number;
  headingScale: number;
  lineHeight: number;
  borderRadiusPx: number;
  compactDensity: boolean;
  animationsEnabled: boolean;
  shadowsEnabled: boolean;
  effects3DEnabled: boolean;
  presets: ThemePreset[];
}

export interface FeatureRegistryEntry {
  id: string;
  appTabId: string;
  systemFeatureKey?: string;
  name: string;
  description: string;
  category: 'learning' | 'discovery' | 'research' | 'ai' | 'safety' | 'career' | 'workspace';
  icon: string;
  enabled: boolean;
  visible: boolean;
  maintenanceMode: boolean;
  maintenanceMessage?: string;
  accessTier: ServiceAccessTier;
  allowedPlans: string[];
  allowedRoles: string[];
  usageLimitPerMonth: number; // 0 = unlimited
  apiPrefixes: string[];
  dependencies: string[];
  supportedPlatforms: PlatformTarget[];
  capability: CapabilityClass;
  version: string;
  order: number;
  isCoreProtected?: boolean;
  adminTabLink?: string;
  customSettings?: Record<string, string | number | boolean>;
}

export interface UniversalSettingDefinition {
  id: string;
  name: string;
  description: string;
  category: string;
  featureId?: string;
  type: SettingDataType;
  value: string | number | boolean;
  defaultValue: string | number | boolean;
  options?: Array<{ label: string; value: string }>;
  min?: number;
  max?: number;
  step?: number;
  required?: boolean;
  platform: 'all' | 'web' | 'mobile_web';
  capability: CapabilityClass;
  requiredPermission: string;
}

export type NavigationLocation = 'sidebar' | 'header' | 'footer' | 'mobile_bottom';

export interface NavigationItemConfig {
  id: string;
  location: NavigationLocation;
  groupTitle: string;
  label: string;
  destinationTab: string;
  icon: string;
  badge?: string;
  enabled: boolean;
  visible: boolean;
  order: number;
  featureId?: string;
  accessTier: ServiceAccessTier;
  allowedRoles: string[];
  isCoreProtected?: boolean;
}

export type PageSectionType =
  | 'heading'
  | 'text'
  | 'banner'
  | 'card_grid'
  | 'announcement'
  | 'button_cta'
  | 'accordion'
  | 'stats'
  | 'divider';

export interface PageSectionConfig {
  id: string;
  type: PageSectionType;
  title: string;
  subtitle?: string;
  body?: string;
  ctaLabel?: string;
  ctaTargetTab?: string;
  tone?: 'emerald' | 'blue' | 'amber' | 'rose' | 'slate';
  items?: Array<{ title: string; description: string; value?: string; targetTab?: string }>;
  visible: boolean;
  order: number;
}

export interface CustomPageConfig {
  id: string;
  slug: string;
  title: string;
  description: string;
  status: 'draft' | 'published';
  showInFooter: boolean;
  sections: PageSectionConfig[];
  updatedAt: string;
}

export interface SafetyServiceEntry {
  id: string;
  name: string;
  description: string;
  group: 'rxscholar_safety' | 'communication_channel' | 'native_emergency';
  icon: string;
  enabled: boolean;
  visible: boolean;
  order: number;
  accessTier: ServiceAccessTier;
  allowedPlans: string[];
  usageLimitPerMonth: number;
  providerName: string;
  integrationId?: string;
  fallbackServiceId?: string;
  requiredPermissions: string[];
  supportedPlatforms: PlatformTarget[];
  capability: CapabilityClass;
  runtimeStatus: 'operational' | 'external_setup_required' | 'build_required' | 'disabled';
  statusNote: string;
  essentialBaseline: boolean;
  linkedTab?: string;
}

export interface SosGlobalSettings {
  safetyTimerEnabled: boolean;
  defaultTimerMinutes: number;
  maxTimerMinutes: number;
  reminderIntervalMinutes: number;
  trustedContactsMax: number;
  locationUpdateIntervalSeconds: number;
  evidenceAutoCaptureEnabled: boolean;
  evidencePhotoIntervalSeconds: number;
  evidenceMaxPhotos: number;
  evidenceRetentionDays: number;
  duplicateDispatchGuardSeconds: number;
  primaryAlertChannel: 'in_app' | 'email' | 'sms' | 'whatsapp' | 'push';
  fallbackAlertChannel: 'in_app' | 'email' | 'sms' | 'whatsapp' | 'none';
}

export interface ManagedPromptEntry {
  id: string;
  featureId: string;
  name: string;
  description: string;
  systemPrompt: string;
  modelOverride?: string;
  temperature: number;
  maxOutputTokens: number;
  version: number;
  history: Array<{ version: number; systemPrompt: string; savedAt: string; savedBy: string }>;
  updatedAt: string;
}

export interface MasterAiConfig {
  defaultProvider: 'gemini' | 'openai' | 'anthropic' | 'custom_server';
  defaultModel: string;
  backupModel: string;
  temperature: number;
  maxOutputTokens: number;
  timeoutMs: number;
  maxRetries: number;
  dailyQuotaPerUser: number;
  monthlyCostLimitUsd: number;
  prompts: ManagedPromptEntry[];
}

export interface NotificationTemplate {
  id: string;
  channel: 'in_app' | 'email' | 'sms' | 'whatsapp' | 'push';
  eventKey: string;
  name: string;
  subject: string;
  body: string;
  enabled: boolean;
  updatedAt: string;
}

export interface NotificationConfig {
  channels: Array<{
    id: 'in_app' | 'email' | 'sms' | 'whatsapp' | 'push';
    name: string;
    enabled: boolean;
    provider: string;
    integrationId?: string;
    capability: CapabilityClass;
    status: 'operational' | 'external_setup_required' | 'build_required';
    statusNote: string;
  }>;
  senderName: string;
  senderEmail: string;
  templates: NotificationTemplate[];
  recentDeliveries: Array<{
    id: string;
    channel: string;
    templateId: string;
    status: 'simulated_local' | 'sent' | 'failed' | 'unconfigured';
    detail: string;
    timestamp: string;
  }>;
}

export type WorkflowTriggerType =
  | 'user_registered'
  | 'user_login'
  | 'pv_alert_created'
  | 'subscription_purchased'
  | 'subscription_expired'
  | 'payment_verified'
  | 'feature_toggled'
  | 'config_published'
  | 'scheduled_digest'
  | 'safety_timer_expired';

export type WorkflowConditionField =
  | 'user_role'
  | 'subscription_plan'
  | 'payment_status'
  | 'feature_enabled'
  | 'service_available'
  | 'always';

export type WorkflowActionType =
  | 'send_in_app_notification'
  | 'create_admin_alert'
  | 'toggle_feature_flag'
  | 'queue_email_template'
  | 'record_audit_note';

export interface WorkflowRule {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  isSafetyCritical: boolean;
  trigger: WorkflowTriggerType;
  condition: {
    field: WorkflowConditionField;
    operator: 'equals' | 'not_equals' | 'exists';
    value: string;
  };
  action: {
    type: WorkflowActionType;
    target: string;
    message: string;
  };
  lastRunAt?: string;
  runCount: number;
  lastStatus?: 'ok' | 'skipped' | 'error';
  createdAt: string;
}

export interface WorkflowExecutionLog {
  id: string;
  workflowId: string;
  workflowName: string;
  trigger: WorkflowTriggerType;
  mode: 'dry_run' | 'live';
  conditionMatched: boolean;
  result: 'executed' | 'skipped' | 'blocked';
  message: string;
  actor: string;
  timestamp: string;
}

export interface AdminRoleDefinition {
  id: string;
  name: string;
  description: string;
  isSystemProtected: boolean;
  canEditMasterConfig: boolean;
  canPublishMasterConfig: boolean;
  canManageBackups: boolean;
  canManageRoles: boolean;
  permissions: Partial<Record<AdminPermissionKey, boolean>>;
  createdAt: string;
}

export interface ContentBlockEntry {
  id: string;
  key: 'about' | 'contact' | 'privacy' | 'terms' | 'disclaimer' | 'faq' | 'help' | 'release_notes' | 'announcement';
  title: string;
  summary: string;
  body: string;
  status: 'draft' | 'published';
  version: number;
  updatedAt: string;
  updatedBy: string;
}

export interface BuildRequirementItem {
  id: string;
  title: string;
  category: string;
  capability: CapabilityClass;
  reason: string;
  requiredSteps: string;
  status: 'pending_review' | 'planned' | 'external_action_required' | 'completed';
  createdAt: string;
}

export interface MaintenanceConfig {
  enabled: boolean;
  message: string;
  allowAdminAccess: boolean;
  readOnlyMode: boolean;
  bannerActive: boolean;
  bannerLevel: 'info' | 'success' | 'warning' | 'critical';
  bannerMessage: string;
  bannerDismissible: boolean;
}

export interface MasterPlatformConfig {
  schemaVersion: number;
  appIdentity: AppIdentityConfig;
  branding: BrandingConfig;
  theme: ThemeConfig;
  maintenance: MaintenanceConfig;
  featureRegistry: FeatureRegistryEntry[];
  universalSettings: UniversalSettingDefinition[];
  navigation: NavigationItemConfig[];
  pages: CustomPageConfig[];
  safetyServices: SafetyServiceEntry[];
  sosSettings: SosGlobalSettings;
  aiConfig: MasterAiConfig;
  notifications: NotificationConfig;
  workflows: WorkflowRule[];
  adminRoles: AdminRoleDefinition[];
  contentBlocks: ContentBlockEntry[];
  buildRequests: BuildRequirementItem[];
}

export interface MasterConfigVersion {
  versionId: string;
  versionNumber: number;
  summary: string;
  publishedBy: string;
  publishedAt: string;
  changedSections: string[];
  snapshot: MasterPlatformConfig;
}

export interface MasterAuditEntry {
  id: string;
  actor: string;
  actorRole: string;
  action: string;
  section: string;
  summary: string;
  result: 'SUCCESS' | 'FAILURE' | 'WARNING';
  timestamp: string;
}

export interface MasterBackupRecord {
  id: string;
  filename: string;
  label: string;
  createdBy: string;
  createdAt: string;
  sizeBytes: number;
  configVersion: number;
  checksumSha256: string;
}

/**
 * Public non-secret subset returned to web clients at GET /api/platform/config.
 * Never includes private credentials, admin role internals, or unpublished drafts.
 */
export interface PublicPlatformConfig {
  versionNumber: number;
  publishedAt: string;
  appIdentity: AppIdentityConfig;
  branding: BrandingConfig;
  theme: Omit<ThemeConfig, 'presets'>;
  maintenance: MaintenanceConfig;
  features: Array<{
    id: string;
    appTabId: string;
    systemFeatureKey?: string;
    name: string;
    description: string;
    category: FeatureRegistryEntry['category'];
    icon: string;
    enabled: boolean;
    visible: boolean;
    maintenanceMode: boolean;
    maintenanceMessage?: string;
    accessTier: ServiceAccessTier;
    allowedPlans: string[];
    allowedRoles: string[];
    usageLimitPerMonth: number;
    capability: CapabilityClass;
  }>;
  navigation: NavigationItemConfig[];
  pages: CustomPageConfig[];
  safetyServices: SafetyServiceEntry[];
  contentBlocks: ContentBlockEntry[];
  settingsMap: Record<string, string | number | boolean>;
}

export interface FeatureManifestInput {
  id: string;
  appTabId: string;
  name: string;
  description: string;
  category: FeatureRegistryEntry['category'];
  icon?: string;
  accessTier?: ServiceAccessTier;
  apiPrefixes?: string[];
  capability?: CapabilityClass;
  version?: string;
  settings?: Array<{
    id: string;
    name: string;
    description: string;
    type: SettingDataType;
    defaultValue: string | number | boolean;
    options?: Array<{ label: string; value: string }>;
    min?: number;
    max?: number;
    step?: number;
  }>;
}
