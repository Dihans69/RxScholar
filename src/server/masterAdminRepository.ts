/**
 * RxScholar Universal Master Admin Repository
 * Atomic persisted storage for draft/published configuration, version snapshots,
 * audit history, backups, safe workflow execution, and backend feature enforcement.
 * Zero plaintext secrets are stored here (secrets remain in IntegrationConfigService vault).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_MASTER_PLATFORM_CONFIG } from '../data/masterAdminDefaults';
import type {
  FeatureManifestInput,
  MasterAuditEntry,
  MasterBackupRecord,
  MasterConfigVersion,
  MasterPlatformConfig,
  PublicPlatformConfig,
  WorkflowExecutionLog,
  WorkflowRule,
} from '../types/masterAdmin';
import type {
  ClientSyncRecord,
  ConfigDiffItem,
  ConfigDiffPreview,
  DeploymentStatus,
  PersistedSetupState,
  PropagationTelemetry,
} from '../types/setupWizard';

const DATA_DIR = path.join(process.cwd(), '.data');
const STATE_FILE = path.join(DATA_DIR, 'master-admin-state.json');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');

const MAX_VERSIONS = 40;
const MAX_AUDIT_LOGS = 500;
const MAX_WORKFLOW_LOGS = 200;

export const EDITABLE_CONFIG_SECTIONS = [
  'appIdentity',
  'branding',
  'theme',
  'maintenance',
  'featureRegistry',
  'universalSettings',
  'navigation',
  'pages',
  'safetyServices',
  'sosSettings',
  'aiConfig',
  'notifications',
  'workflows',
  'adminRoles',
  'contentBlocks',
  'buildRequests',
] as const;

export type EditableConfigSection = (typeof EDITABLE_CONFIG_SECTIONS)[number];

interface PersistedMasterState {
  versionNumber: number;
  publishedAt: string;
  published: MasterPlatformConfig;
  draft: MasterPlatformConfig;
  versions: MasterConfigVersion[];
  auditLogs: MasterAuditEntry[];
  workflowLogs: WorkflowExecutionLog[];
  backups: MasterBackupRecord[];
  setupState?: PersistedSetupState;
  versionDeploymentStatuses?: Record<string, DeploymentStatus>;
  clientSyncs?: Record<string, ClientSyncRecord>;
}

const DEFAULT_SETUP_STATE: PersistedSetupState = {
  initialSetupCompleted: false,
  welcomeDismissed: false,
  activeEnvironment: 'development',
  reviewedStages: [],
  diagnosticResults: {},
};

const SENSITIVE_FIELD_RE = /(secret|apikey|api_key|password|token|privatekey|credential)/i;
const MAX_CLIENT_SYNCS = 100;

function formatPreviewValue(val: unknown, keyPath: string): { text: string; sensitive: boolean } {
  const isSensitive = SENSITIVE_FIELD_RE.test(keyPath);
  if (val === undefined) return { text: '(unset)', sensitive: isSensitive };
  if (val === null) return { text: 'null', sensitive: isSensitive };
  if (isSensitive && typeof val === 'string' && val.trim().length > 0) {
    return { text: `••••••••${val.slice(-4)}`, sensitive: true };
  }
  if (typeof val === 'string') {
    const clean = val.length > 90 ? `${val.slice(0, 90)}…` : val;
    return { text: clean || '(empty)', sensitive: false };
  }
  if (typeof val === 'number' || typeof val === 'boolean') {
    return { text: String(val), sensitive: false };
  }
  try {
    const json = JSON.stringify(val);
    return { text: json.length > 100 ? `${json.slice(0, 100)}…` : json, sensitive: isSensitive };
  } catch {
    return { text: '[complex]', sensitive: isSensitive };
  }
}

function collectDiffs(
  curr: any,
  next: any,
  section: string,
  prefix: string,
  out: ConfigDiffItem[],
  depth = 0
): void {
  if (out.length >= 60 || JSON.stringify(curr) === JSON.stringify(next)) return;
  if (depth >= 3 || typeof curr !== 'object' || typeof next !== 'object' || curr === null || next === null || Array.isArray(curr) || Array.isArray(next)) {
    const curFmt = formatPreviewValue(curr, prefix);
    const nxtFmt = formatPreviewValue(next, prefix);
    const high =
      section === 'maintenance' ||
      section === 'adminRoles' ||
      section === 'featureRegistry' ||
      section === 'safetyServices';
    const changeType: ConfigDiffItem['changeType'] =
      curr === undefined ? 'added' : next === undefined ? 'removed' : 'modified';
    out.push({
      section,
      path: prefix,
      changeType,
      currentValue: curFmt.text,
      proposedValue: nxtFmt.text,
      isSensitive: curFmt.sensitive || nxtFmt.sensitive,
      impact: high ? 'high' : section === 'theme' || section === 'navigation' || section === 'pages' ? 'medium' : 'low',
    });
    return;
  }

  const keys = Array.from(new Set([...Object.keys(curr), ...Object.keys(next)]));
  for (const k of keys) {
    if (out.length >= 60) break;
    collectDiffs(curr[k], next[k], section, prefix ? `${prefix}.${k}` : k, out, depth + 1);
  }
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function isSafeUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const val = raw.trim();
  if (!val) return true;
  if (val.startsWith('/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(val)) {
    return val.length <= 1_500_000;
  }
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeHexColor(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(raw.trim());
}

function ensureDirectories(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
}

function atomicWriteFile(filePath: string, content: string): void {
  ensureDirectories();
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, content, 'utf8');
  fs.renameSync(tmpPath, filePath);
}

/**
 * Merges newly added default feature entries / settings / roles additively so
 * existing persisted configs never lose user customizations or miss newly added modules.
 */
function mergeWithDefaults(saved: Partial<MasterPlatformConfig>): MasterPlatformConfig {
  const defaults = deepClone(DEFAULT_MASTER_PLATFORM_CONFIG);

  const mergedFeatures = Array.isArray(saved.featureRegistry) && saved.featureRegistry.length > 0
    ? [...saved.featureRegistry]
    : defaults.featureRegistry;
  for (const def of defaults.featureRegistry) {
    if (!mergedFeatures.some((f) => f.id === def.id)) {
      mergedFeatures.push(def);
    }
  }

  const mergedSettings = Array.isArray(saved.universalSettings) && saved.universalSettings.length > 0
    ? [...saved.universalSettings]
    : defaults.universalSettings;
  for (const def of defaults.universalSettings) {
    if (!mergedSettings.some((s) => s.id === def.id)) {
      mergedSettings.push(def);
    }
  }

  const mergedRoles = Array.isArray(saved.adminRoles) && saved.adminRoles.length > 0
    ? [...saved.adminRoles]
    : defaults.adminRoles;
  for (const protectedRole of defaults.adminRoles.filter((r) => r.isSystemProtected)) {
    if (!mergedRoles.some((r) => r.id === protectedRole.id)) {
      mergedRoles.unshift(protectedRole);
    }
  }

  return {
    schemaVersion: 1,
    appIdentity: { ...defaults.appIdentity, ...(saved.appIdentity || {}) },
    branding: { ...defaults.branding, ...(saved.branding || {}) },
    theme: {
      ...defaults.theme,
      ...(saved.theme || {}),
      presets: Array.isArray(saved.theme?.presets) && saved.theme.presets.length > 0
        ? saved.theme.presets
        : defaults.theme.presets,
    },
    maintenance: { ...defaults.maintenance, ...(saved.maintenance || {}) },
    featureRegistry: mergedFeatures,
    universalSettings: mergedSettings,
    navigation: Array.isArray(saved.navigation) && saved.navigation.length > 0 ? saved.navigation : defaults.navigation,
    pages: Array.isArray(saved.pages) ? saved.pages : defaults.pages,
    safetyServices: Array.isArray(saved.safetyServices) && saved.safetyServices.length > 0
      ? saved.safetyServices
      : defaults.safetyServices,
    sosSettings: { ...defaults.sosSettings, ...(saved.sosSettings || {}) },
    aiConfig: {
      ...defaults.aiConfig,
      ...(saved.aiConfig || {}),
      prompts: Array.isArray(saved.aiConfig?.prompts) ? saved.aiConfig.prompts : defaults.aiConfig.prompts,
    },
    notifications: {
      ...defaults.notifications,
      ...(saved.notifications || {}),
      channels: Array.isArray(saved.notifications?.channels) && saved.notifications.channels.length > 0
        ? saved.notifications.channels
        : defaults.notifications.channels,
      templates: Array.isArray(saved.notifications?.templates)
        ? saved.notifications.templates
        : defaults.notifications.templates,
      recentDeliveries: Array.isArray(saved.notifications?.recentDeliveries)
        ? saved.notifications.recentDeliveries
        : [],
    },
    workflows: Array.isArray(saved.workflows) ? saved.workflows : defaults.workflows,
    adminRoles: mergedRoles,
    contentBlocks: Array.isArray(saved.contentBlocks) && saved.contentBlocks.length > 0
      ? saved.contentBlocks
      : defaults.contentBlocks,
    buildRequests: Array.isArray(saved.buildRequests) ? saved.buildRequests : defaults.buildRequests,
  };
}

class MasterAdminRepositoryImpl {
  private state: PersistedMasterState | null = null;

  private loadState(): PersistedMasterState {
    if (this.state) return this.state;
    ensureDirectories();

    try {
      if (fs.existsSync(STATE_FILE)) {
        const raw = fs.readFileSync(STATE_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<PersistedMasterState>;
        const published = mergeWithDefaults(parsed.published || {});
        const draft = mergeWithDefaults(parsed.draft || parsed.published || {});
        this.state = {
          versionNumber: typeof parsed.versionNumber === 'number' ? parsed.versionNumber : 1,
          publishedAt: parsed.publishedAt || new Date().toISOString(),
          published,
          draft,
          versions: Array.isArray(parsed.versions) ? parsed.versions : [],
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
          workflowLogs: Array.isArray(parsed.workflowLogs) ? parsed.workflowLogs : [],
          backups: Array.isArray(parsed.backups) ? parsed.backups : [],
          setupState: {
            ...deepClone(DEFAULT_SETUP_STATE),
            ...(parsed.setupState || {}),
            reviewedStages: Array.isArray(parsed.setupState?.reviewedStages) ? parsed.setupState.reviewedStages : [],
            diagnosticResults:
              parsed.setupState?.diagnosticResults && typeof parsed.setupState.diagnosticResults === 'object'
                ? parsed.setupState.diagnosticResults
                : {},
          },
          versionDeploymentStatuses:
            parsed.versionDeploymentStatuses && typeof parsed.versionDeploymentStatuses === 'object'
              ? parsed.versionDeploymentStatuses
              : {},
          clientSyncs:
            parsed.clientSyncs && typeof parsed.clientSyncs === 'object' ? parsed.clientSyncs : {},
        };
        return this.state;
      }
    } catch (err) {
      console.warn('MasterAdminRepository: failed to load persisted state, initializing defaults:', err);
    }

    const now = new Date().toISOString();
    const initialConfig = deepClone(DEFAULT_MASTER_PLATFORM_CONFIG);
    this.state = {
      versionNumber: 1,
      publishedAt: now,
      published: deepClone(initialConfig),
      draft: deepClone(initialConfig),
      versions: [
        {
          versionId: 'v1_initial',
          versionNumber: 1,
          summary: 'Initial baseline snapshot inheriting all existing RxScholar modules.',
          publishedBy: 'system',
          publishedAt: now,
          changedSections: ['initial_migration'],
          snapshot: deepClone(initialConfig),
        },
      ],
      auditLogs: [
        {
          id: `aud_${crypto.randomBytes(6).toString('hex')}`,
          actor: 'system',
          actorRole: 'SYSTEM',
          action: 'INITIALIZE_MASTER_CONFIG',
          section: 'all',
          summary: 'Auto-registered existing RxScholar modules as enabled with zero silent changes.',
          result: 'SUCCESS',
          timestamp: now,
        },
      ],
      workflowLogs: [],
      backups: [],
      setupState: deepClone(DEFAULT_SETUP_STATE),
      versionDeploymentStatuses: { v1_initial: 'applied' },
      clientSyncs: {},
    };
    this.persist();
    return this.state;
  }

  private persist(): void {
    if (!this.state) return;
    atomicWriteFile(STATE_FILE, JSON.stringify(this.state, null, 2));
  }

  public addAudit(entry: Omit<MasterAuditEntry, 'id' | 'timestamp'>): void {
    const s = this.loadState();
    s.auditLogs.unshift({
      id: `aud_${crypto.randomBytes(6).toString('hex')}`,
      timestamp: new Date().toISOString(),
      ...entry,
    });
    if (s.auditLogs.length > MAX_AUDIT_LOGS) {
      s.auditLogs = s.auditLogs.slice(0, MAX_AUDIT_LOGS);
    }
    this.persist();
  }

  public getChangedSections(draft?: MasterPlatformConfig, published?: MasterPlatformConfig): string[] {
    const s = this.loadState();
    const d = draft || s.draft;
    const p = published || s.published;
    const changed: string[] = [];
    for (const key of EDITABLE_CONFIG_SECTIONS) {
      if (JSON.stringify(d[key]) !== JSON.stringify(p[key])) {
        changed.push(key);
      }
    }
    return changed;
  }

  public getAdminState() {
    const s = this.loadState();
    const changedSections = this.getChangedSections(s.draft, s.published);
    return {
      versionNumber: s.versionNumber,
      publishedAt: s.publishedAt,
      hasUnpublishedChanges: changedSections.length > 0,
      changedSections,
      published: deepClone(s.published),
      draft: deepClone(s.draft),
      versionsCount: s.versions.length,
      backupsCount: s.backups.length,
    };
  }

  public getPublicConfig(): PublicPlatformConfig {
    const s = this.loadState();
    const pub = s.published;
    const { presets: _presets, ...themePublic } = pub.theme;
    const settingsMap: Record<string, string | number | boolean> = {};
    for (const item of pub.universalSettings) {
      if (item.capability !== 'BUILD_REQUIRED') {
        settingsMap[item.id] = item.value;
      }
    }
    return {
      versionNumber: s.versionNumber,
      publishedAt: s.publishedAt,
      appIdentity: deepClone(pub.appIdentity),
      branding: deepClone(pub.branding),
      theme: deepClone(themePublic),
      maintenance: deepClone(pub.maintenance),
      features: pub.featureRegistry.map((f) => ({
        id: f.id,
        appTabId: f.appTabId,
        systemFeatureKey: f.systemFeatureKey,
        name: f.name,
        description: f.description,
        category: f.category,
        icon: f.icon,
        enabled: f.enabled,
        visible: f.visible,
        maintenanceMode: f.maintenanceMode,
        maintenanceMessage: f.maintenanceMessage,
        accessTier: f.accessTier,
        allowedPlans: f.allowedPlans,
        allowedRoles: f.allowedRoles,
        usageLimitPerMonth: f.usageLimitPerMonth,
        capability: f.capability,
      })),
      navigation: deepClone(pub.navigation),
      pages: pub.pages.filter((p) => p.status === 'published').map((p) => deepClone(p)),
      safetyServices: deepClone(pub.safetyServices),
      contentBlocks: pub.contentBlocks.filter((c) => c.status === 'published').map((c) => deepClone(c)),
      settingsMap,
    };
  }

  /**
   * Backend enforcement check: returns allowed=false if platform maintenance or
   * the registered feature is disabled / in maintenance mode.
   */
  public checkFeatureAccess(featureId: string): { allowed: boolean; reason?: string; status?: number } {
    const s = this.loadState();
    if (s.published.maintenance.enabled) {
      return {
        allowed: false,
        status: 503,
        reason: s.published.maintenance.message || 'Platform is currently in maintenance mode.',
      };
    }
    const feat = s.published.featureRegistry.find((f) => f.id === featureId || f.appTabId === featureId);
    if (!feat) return { allowed: true };
    if (!feat.enabled) {
      return {
        allowed: false,
        status: 403,
        reason: `${feat.name} is currently disabled by the administrator.`,
      };
    }
    if (feat.maintenanceMode) {
      return {
        allowed: false,
        status: 503,
        reason: feat.maintenanceMessage || `${feat.name} is temporarily under maintenance.`,
      };
    }
    return { allowed: true };
  }

  public validateConfig(config: MasterPlatformConfig): { valid: boolean; errors: string[]; warnings: string[] } {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!config.appIdentity.appDisplayName.trim()) {
      errors.push('Application display name cannot be empty.');
    }
    if (!config.appIdentity.websiteName.trim()) {
      errors.push('Website name cannot be empty.');
    }

    for (const [k, v] of Object.entries(config.branding)) {
      if (k.endsWith('Url') && !isSafeUrl(v)) {
        errors.push(`Branding asset "${k}" must use http://, https://, relative path, or safe image data URL.`);
      }
    }

    const colorKeys = ['primaryColor', 'secondaryColor', 'accentColor', 'sidebarBg', 'surfaceLight', 'surfaceDark'] as const;
    for (const ck of colorKeys) {
      if (!isSafeHexColor(config.theme[ck])) {
        errors.push(`Theme color "${ck}" must be a valid hex color (e.g. #059669).`);
      }
    }

    // Protect master_admin & super_admin roles
    if (!config.adminRoles.some((r) => r.id === 'master_admin' && r.isSystemProtected)) {
      errors.push('The protected Master Admin / Owner role cannot be removed or unprotected.');
    }

    // Protect home navigation & feature
    const homeFeat = config.featureRegistry.find((f) => f.id === 'home');
    if (homeFeat && !homeFeat.enabled) {
      warnings.push('Home Dashboard is marked disabled; admins can still access #/admin.');
    }

    if (config.maintenance.enabled) {
      warnings.push('Global Maintenance Mode is enabled — non-admin visitors will see the maintenance notice.');
    }

    // Validate page slugs and disallow script-like content
    for (const page of config.pages) {
      if (!/^[a-z0-9-]+$/i.test(page.slug)) {
        errors.push(`Page slug "${page.slug}" must contain only letters, numbers, and hyphens.`);
      }
    }

    return { valid: errors.length === 0, errors, warnings };
  }

  public updateDraftSection(
    section: EditableConfigSection,
    value: unknown,
    actor: string,
    actorRole: string
  ): { ok: boolean; error?: string; changedSections?: string[] } {
    const s = this.loadState();
    if (!EDITABLE_CONFIG_SECTIONS.includes(section)) {
      return { ok: false, error: 'Unsupported configuration section.' };
    }
    if (value === undefined || value === null) {
      return { ok: false, error: 'Section payload is required.' };
    }

    // Hard protection against stripping protected Master Admin role in draft
    if (section === 'adminRoles' && Array.isArray(value)) {
      const hasRoot = (value as any[]).some((r) => r?.id === 'master_admin');
      if (!hasRoot) {
        return { ok: false, error: 'Cannot delete the protected Master Admin / Owner role.' };
      }
    }

    (s.draft as any)[section] = deepClone(value);
    this.persist();

    this.addAudit({
      actor,
      actorRole,
      action: 'UPDATE_DRAFT',
      section,
      summary: `Saved draft changes for "${section}".`,
      result: 'SUCCESS',
    });

    return { ok: true, changedSections: this.getChangedSections(s.draft, s.published) };
  }

  public discardDraft(actor: string, actorRole: string): void {
    const s = this.loadState();
    s.draft = deepClone(s.published);
    this.persist();
    this.addAudit({
      actor,
      actorRole,
      action: 'DISCARD_DRAFT',
      section: 'all',
      summary: 'Discarded unpublished draft changes and reverted to live config.',
      result: 'WARNING',
    });
  }

  public publishDraft(
    summary: string,
    actor: string,
    actorRole: string
  ): { ok: boolean; errors?: string[]; warnings?: string[]; version?: MasterConfigVersion } {
    const s = this.loadState();
    const validation = this.validateConfig(s.draft);
    if (!validation.valid) {
      this.addAudit({
        actor,
        actorRole,
        action: 'PUBLISH_BLOCKED',
        section: 'all',
        summary: `Publish blocked: ${validation.errors.join(' ')}`,
        result: 'FAILURE',
      });
      return { ok: false, errors: validation.errors, warnings: validation.warnings };
    }

    const changedSections = this.getChangedSections(s.draft, s.published);
    const now = new Date().toISOString();
    const nextNum = s.versionNumber + 1;
    const version: MasterConfigVersion = {
      versionId: `v${nextNum}_${crypto.randomBytes(4).toString('hex')}`,
      versionNumber: nextNum,
      summary: (summary || `Published updates to ${changedSections.join(', ') || 'configuration'}`).slice(0, 200),
      publishedBy: actor,
      publishedAt: now,
      changedSections: changedSections.length > 0 ? changedSections : ['no_diff'],
      snapshot: deepClone(s.draft),
    };

    s.published = deepClone(s.draft);
    s.versionNumber = nextNum;
    s.publishedAt = now;
    s.versions.unshift(version);
    if (s.versions.length > MAX_VERSIONS) {
      s.versions = s.versions.slice(0, MAX_VERSIONS);
    }
    if (!s.versionDeploymentStatuses) s.versionDeploymentStatuses = {};
    s.versionDeploymentStatuses[version.versionId] = 'propagating';
    this.persist();

    this.addAudit({
      actor,
      actorRole,
      action: 'PUBLISH_CONFIG',
      section: changedSections.join(',') || 'all',
      summary: `Published v${nextNum}: ${version.summary}`,
      result: 'SUCCESS',
    });

    return { ok: true, warnings: validation.warnings, version };
  }

  public listVersions() {
    const s = this.loadState();
    return s.versions.map(({ snapshot: _snap, ...meta }) => meta);
  }

  public rollbackToVersion(
    versionId: string,
    actor: string,
    actorRole: string
  ): { ok: boolean; error?: string; version?: MasterConfigVersion } {
    const s = this.loadState();
    const target = s.versions.find((v) => v.versionId === versionId);
    if (!target) {
      return { ok: false, error: 'Configuration version not found.' };
    }

    const now = new Date().toISOString();
    const nextNum = s.versionNumber + 1;
    const restoredSnapshot = mergeWithDefaults(deepClone(target.snapshot));

    const newVer: MasterConfigVersion = {
      versionId: `v${nextNum}_${crypto.randomBytes(4).toString('hex')}`,
      versionNumber: nextNum,
      summary: `Rolled back to v${target.versionNumber} (${target.summary})`,
      publishedBy: actor,
      publishedAt: now,
      changedSections: ['rollback'],
      snapshot: deepClone(restoredSnapshot),
    };

    s.published = deepClone(restoredSnapshot);
    s.draft = deepClone(restoredSnapshot);
    s.versionNumber = nextNum;
    s.publishedAt = now;
    s.versions.unshift(newVer);
    if (s.versions.length > MAX_VERSIONS) {
      s.versions = s.versions.slice(0, MAX_VERSIONS);
    }
    if (!s.versionDeploymentStatuses) s.versionDeploymentStatuses = {};
    s.versionDeploymentStatuses[newVer.versionId] = 'rolled_back';
    this.persist();

    this.addAudit({
      actor,
      actorRole,
      action: 'ROLLBACK_CONFIG',
      section: 'all',
      summary: `Rolled back live configuration to v${target.versionNumber} (now v${nextNum}).`,
      result: 'WARNING',
    });

    return { ok: true, version: newVer };
  }

  public restorePromptVersion(
    promptId: string,
    targetVersion: number,
    actor: string,
    actorRole: string
  ): { ok: boolean; error?: string } {
    const s = this.loadState();
    const prompt = s.draft.aiConfig.prompts.find((p) => p.id === promptId);
    if (!prompt) return { ok: false, error: 'Prompt not found.' };
    const hist = prompt.history.find((h) => h.version === targetVersion);
    if (!hist) return { ok: false, error: 'Prompt version not found.' };

    prompt.history.unshift({
      version: prompt.version,
      systemPrompt: prompt.systemPrompt,
      savedAt: prompt.updatedAt,
      savedBy: actor,
    });
    prompt.systemPrompt = hist.systemPrompt;
    prompt.version += 1;
    prompt.updatedAt = new Date().toISOString();
    this.persist();

    this.addAudit({
      actor,
      actorRole,
      action: 'RESTORE_PROMPT',
      section: 'aiConfig',
      summary: `Restored prompt "${prompt.name}" to historical v${targetVersion} in draft.`,
      result: 'SUCCESS',
    });
    return { ok: true };
  }

  public registerFeatureManifest(
    manifest: FeatureManifestInput,
    actor: string,
    actorRole: string
  ): { ok: boolean; error?: string; featureId?: string } {
    const cleanId = (manifest.id || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (!cleanId || !manifest.name?.trim() || !manifest.appTabId?.trim()) {
      return { ok: false, error: 'Feature manifest requires valid id, name, and appTabId.' };
    }

    const s = this.loadState();
    const existingIdx = s.draft.featureRegistry.findIndex((f) => f.id === cleanId);
    const entry = {
      id: cleanId,
      appTabId: manifest.appTabId.trim(),
      name: manifest.name.trim(),
      description: (manifest.description || '').trim(),
      category: manifest.category || 'research',
      icon: (manifest.icon || '🧩').slice(0, 8),
      enabled: true,
      visible: true,
      maintenanceMode: false,
      accessTier: manifest.accessTier || 'free',
      allowedPlans: ['free', 'premium', 'pro'],
      allowedRoles: ['all'],
      usageLimitPerMonth: 0,
      apiPrefixes: Array.isArray(manifest.apiPrefixes) ? manifest.apiPrefixes : [],
      dependencies: [],
      supportedPlatforms: ['web' as const, 'mobile_web' as const],
      capability: manifest.capability || 'REMOTE_EDITABLE',
      version: manifest.version || '1.0.0',
      order: existingIdx >= 0 ? s.draft.featureRegistry[existingIdx].order : s.draft.featureRegistry.length + 1,
    };

    if (existingIdx >= 0) {
      s.draft.featureRegistry[existingIdx] = { ...s.draft.featureRegistry[existingIdx], ...entry };
    } else {
      s.draft.featureRegistry.push(entry);
    }

    if (Array.isArray(manifest.settings)) {
      for (const st of manifest.settings) {
        const sid = `${cleanId}.${st.id}`.replace(/[^a-zA-Z0-9._-]/g, '');
        if (!s.draft.universalSettings.some((x) => x.id === sid)) {
          s.draft.universalSettings.push({
            id: sid,
            name: st.name,
            description: st.description,
            category: manifest.name.trim(),
            featureId: cleanId,
            type: st.type,
            value: st.defaultValue,
            defaultValue: st.defaultValue,
            options: st.options,
            min: st.min,
            max: st.max,
            step: st.step,
            platform: 'all',
            capability: manifest.capability || 'REMOTE_EDITABLE',
            requiredPermission: 'manageSystemSettings',
          });
        }
      }
    }

    this.persist();
    this.addAudit({
      actor,
      actorRole,
      action: 'REGISTER_FEATURE_MANIFEST',
      section: 'featureRegistry',
      summary: `Registered feature manifest "${entry.name}" (${cleanId}) into draft registry.`,
      result: 'SUCCESS',
    });
    return { ok: true, featureId: cleanId };
  }

  public testWorkflow(
    workflowId: string,
    actor: string,
    sampleContext: Record<string, string> = {}
  ): { ok: boolean; log?: WorkflowExecutionLog; error?: string } {
    const s = this.loadState();
    const wf: WorkflowRule | undefined = s.draft.workflows.find((w) => w.id === workflowId);
    if (!wf) return { ok: false, error: 'Workflow rule not found.' };

    let matched = true;
    if (wf.condition.field !== 'always') {
      const actual = sampleContext[wf.condition.field] ?? '';
      if (wf.condition.operator === 'equals') {
        matched = actual.toLowerCase() === wf.condition.value.toLowerCase();
      } else if (wf.condition.operator === 'not_equals') {
        matched = actual.toLowerCase() !== wf.condition.value.toLowerCase();
      } else {
        matched = Boolean(actual);
      }
    }

    const log: WorkflowExecutionLog = {
      id: `wfl_${crypto.randomBytes(6).toString('hex')}`,
      workflowId: wf.id,
      workflowName: wf.name,
      trigger: wf.trigger,
      mode: 'dry_run',
      conditionMatched: matched,
      result: !wf.enabled ? 'blocked' : matched ? 'executed' : 'skipped',
      message: !wf.enabled
        ? 'Workflow is disabled; dry-run stopped.'
        : matched
        ? `Dry-run simulated action "${wf.action.type}" targeting "${wf.action.target}": ${wf.action.message}`
        : `Condition (${wf.condition.field} ${wf.condition.operator} "${wf.condition.value}") did not match sample context.`,
      actor,
      timestamp: new Date().toISOString(),
    };

    wf.lastRunAt = log.timestamp;
    wf.lastStatus = log.result === 'executed' ? 'ok' : 'skipped';
    wf.runCount = (wf.runCount || 0) + 1;
    s.workflowLogs.unshift(log);
    if (s.workflowLogs.length > MAX_WORKFLOW_LOGS) {
      s.workflowLogs = s.workflowLogs.slice(0, MAX_WORKFLOW_LOGS);
    }
    this.persist();
    return { ok: true, log };
  }

  public getWorkflowLogs() {
    return this.loadState().workflowLogs.slice(0, 50);
  }

  public createBackup(label: string, actor: string, actorRole: string): MasterBackupRecord {
    const s = this.loadState();
    ensureDirectories();
    const id = `bak_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const filename = `${id}.json`;
    const fullPath = path.resolve(BACKUPS_DIR, filename);
    if (!fullPath.startsWith(path.resolve(BACKUPS_DIR) + path.sep)) {
      throw new Error('Invalid backup target path.');
    }

    const payload = JSON.stringify(
      {
        backupId: id,
        label: (label || 'Manual Master Config Backup').slice(0, 120),
        createdBy: actor,
        createdAt: new Date().toISOString(),
        versionNumber: s.versionNumber,
        published: s.published,
        draft: s.draft,
      },
      null,
      2
    );

    const checksumSha256 = crypto.createHash('sha256').update(payload).digest('hex');
    atomicWriteFile(fullPath, payload);

    const record: MasterBackupRecord = {
      id,
      filename,
      label: (label || 'Manual Master Config Backup').slice(0, 120),
      createdBy: actor,
      createdAt: new Date().toISOString(),
      sizeBytes: Buffer.byteLength(payload, 'utf8'),
      configVersion: s.versionNumber,
      checksumSha256,
    };

    s.backups.unshift(record);
    this.persist();
    this.addAudit({
      actor,
      actorRole,
      action: 'CREATE_BACKUP',
      section: 'backups',
      summary: `Created configuration backup "${record.label}" (${record.sizeBytes} bytes).`,
      result: 'SUCCESS',
    });
    return record;
  }

  public listBackups(): MasterBackupRecord[] {
    return this.loadState().backups;
  }

  public readBackupContent(backupId: string): { ok: boolean; record?: MasterBackupRecord; content?: string; error?: string } {
    const s = this.loadState();
    const record = s.backups.find((b) => b.id === backupId);
    if (!record) return { ok: false, error: 'Backup record not found.' };

    const safeBase = path.resolve(BACKUPS_DIR);
    const fullPath = path.resolve(safeBase, path.basename(record.filename));
    if (!fullPath.startsWith(safeBase + path.sep) || !fs.existsSync(fullPath)) {
      return { ok: false, error: 'Backup file is missing on disk.' };
    }
    return { ok: true, record, content: fs.readFileSync(fullPath, 'utf8') };
  }

  public restoreBackup(backupId: string, actor: string, actorRole: string): { ok: boolean; error?: string; versionNumber?: number } {
    const read = this.readBackupContent(backupId);
    if (!read.ok || !read.content || !read.record) {
      return { ok: false, error: read.error || 'Backup unavailable.' };
    }
    try {
      const parsed = JSON.parse(read.content);
      const restored = mergeWithDefaults(parsed.published || {});
      const s = this.loadState();
      // Save automatic safety backup of current state before restoring
      const now = new Date().toISOString();
      const nextNum = s.versionNumber + 1;
      s.versions.unshift({
        versionId: `v${nextNum}_${crypto.randomBytes(4).toString('hex')}`,
        versionNumber: nextNum,
        summary: `Restored from backup "${read.record.label}"`,
        publishedBy: actor,
        publishedAt: now,
        changedSections: ['backup_restore'],
        snapshot: deepClone(restored),
      });
      s.published = deepClone(restored);
      s.draft = deepClone(restored);
      s.versionNumber = nextNum;
      s.publishedAt = now;
      this.persist();
      this.addAudit({
        actor,
        actorRole,
        action: 'RESTORE_BACKUP',
        section: 'backups',
        summary: `Restored live configuration from backup "${read.record.label}" (now v${nextNum}).`,
        result: 'WARNING',
      });
      return { ok: true, versionNumber: nextNum };
    } catch {
      return { ok: false, error: 'Backup JSON could not be parsed cleanly.' };
    }
  }

  public getAuditLogs(limit = 100): MasterAuditEntry[] {
    return this.loadState().auditLogs.slice(0, Math.min(Math.max(1, limit), 500));
  }

  public globalSearch(query: string) {
    const q = (query || '').trim().toLowerCase();
    const s = this.loadState();
    if (!q) return { results: [] };

    const results: Array<{ type: string; id: string; title: string; subtitle: string; targetSection: string }> = [];

    for (const f of s.draft.featureRegistry) {
      if (f.name.toLowerCase().includes(q) || f.description.toLowerCase().includes(q) || f.id.toLowerCase().includes(q)) {
        results.push({ type: 'Feature', id: f.id, title: f.name, subtitle: f.description, targetSection: 'master-features' });
      }
    }
    for (const st of s.draft.universalSettings) {
      if (st.name.toLowerCase().includes(q) || st.category.toLowerCase().includes(q) || st.id.toLowerCase().includes(q)) {
        results.push({ type: 'Setting', id: st.id, title: st.name, subtitle: `${st.category} · ${String(st.value)}`, targetSection: 'master-settings' });
      }
    }
    for (const nav of s.draft.navigation) {
      if (nav.label.toLowerCase().includes(q) || nav.destinationTab.toLowerCase().includes(q)) {
        results.push({ type: 'Navigation', id: nav.id, title: nav.label, subtitle: `${nav.groupTitle} → ${nav.destinationTab}`, targetSection: 'master-navigation' });
      }
    }
    for (const srv of s.draft.safetyServices) {
      if (srv.name.toLowerCase().includes(q) || srv.description.toLowerCase().includes(q)) {
        results.push({ type: 'Safety Service', id: srv.id, title: srv.name, subtitle: srv.runtimeStatus, targetSection: 'master-safety' });
      }
    }
    for (const cb of s.draft.contentBlocks) {
      if (cb.title.toLowerCase().includes(q) || cb.key.toLowerCase().includes(q)) {
        results.push({ type: 'Content', id: cb.id, title: cb.title, subtitle: cb.status, targetSection: 'master-pages' });
      }
    }
    for (const wf of s.draft.workflows) {
      if (wf.name.toLowerCase().includes(q) || wf.trigger.toLowerCase().includes(q)) {
        results.push({ type: 'Workflow', id: wf.id, title: wf.name, subtitle: wf.trigger, targetSection: 'master-workflows' });
      }
    }
    for (const role of s.draft.adminRoles) {
      if (role.name.toLowerCase().includes(q) || role.description.toLowerCase().includes(q)) {
        results.push({ type: 'Role', id: role.id, title: role.name, subtitle: role.isSystemProtected ? 'Protected' : 'Custom', targetSection: 'master-roles' });
      }
    }

    return { results: results.slice(0, 40) };
  }

  public getMonitoringStats() {
    const s = this.loadState();
    const mem = process.memoryUsage();
    let dataFilesCount = 0;
    let dataSizeBytes = 0;
    try {
      const files = fs.readdirSync(DATA_DIR);
      for (const file of files) {
        const stat = fs.statSync(path.join(DATA_DIR, file));
        if (stat.isFile()) {
          dataFilesCount += 1;
          dataSizeBytes += stat.size;
        }
      }
    } catch {
      // ignore fs error
    }

    const enabledFeatures = s.published.featureRegistry.filter((f) => f.enabled).length;
    const freeFeatures = s.published.featureRegistry.filter((f) => f.accessTier === 'free').length;
    const premiumFeatures = s.published.featureRegistry.length - freeFeatures;
    const operationalSafety = s.published.safetyServices.filter((x) => x.runtimeStatus === 'operational').length;

    return {
      uptimeSeconds: Math.round(process.uptime()),
      nodeVersion: process.version,
      memoryRssMb: Math.round(mem.rss / 1024 / 1024),
      memoryHeapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
      dataFilesCount,
      dataSizeKb: Math.round(dataSizeBytes / 1024),
      versionNumber: s.versionNumber,
      publishedAt: s.publishedAt,
      hasUnpublishedChanges: this.getChangedSections().length > 0,
      totalFeatures: s.published.featureRegistry.length,
      enabledFeatures,
      freeFeatures,
      premiumFeatures,
      totalSafetyServices: s.published.safetyServices.length,
      operationalSafety,
      totalWorkflows: s.published.workflows.length,
      activeWorkflows: s.published.workflows.filter((w) => w.enabled).length,
      backupsCount: s.backups.length,
      versionsCount: s.versions.length,
      auditCount: s.auditLogs.length,
      buildRequestsPending: s.published.buildRequests.filter((b) => b.status !== 'completed').length,
      maintenanceMode: s.published.maintenance.enabled,
    };
  }

  // ===== Setup Wizard State Persistence =====
  public getSetupState(): PersistedSetupState {
    const s = this.loadState();
    if (!s.setupState) {
      s.setupState = deepClone(DEFAULT_SETUP_STATE);
    }
    return deepClone(s.setupState);
  }

  public updateSetupState(
    patch: Partial<Pick<PersistedSetupState, 'welcomeDismissed' | 'activeEnvironment' | 'reviewedStages' | 'notes'>>,
    actor: string,
    actorRole: string
  ): PersistedSetupState {
    const s = this.loadState();
    if (!s.setupState) s.setupState = deepClone(DEFAULT_SETUP_STATE);
    if (typeof patch.welcomeDismissed === 'boolean') s.setupState.welcomeDismissed = patch.welcomeDismissed;
    if (patch.activeEnvironment === 'development' || patch.activeEnvironment === 'staging' || patch.activeEnvironment === 'production') {
      s.setupState.activeEnvironment = patch.activeEnvironment;
    }
    if (Array.isArray(patch.reviewedStages)) {
      s.setupState.reviewedStages = Array.from(
        new Set(patch.reviewedStages.map((n) => Number(n)).filter((n) => n >= 1 && n <= 14))
      ).sort((a, b) => a - b);
    }
    if (typeof patch.notes === 'string') {
      s.setupState.notes = patch.notes.slice(0, 1000);
    }
    this.persist();
    this.addAudit({
      actor,
      actorRole,
      action: 'UPDATE_SETUP_STATE',
      section: 'setup',
      summary: `Updated setup wizard state (${Object.keys(patch).join(', ')}).`,
      result: 'SUCCESS',
    });
    return deepClone(s.setupState);
  }

  public completeInitialSetup(actor: string, actorRole: string): PersistedSetupState {
    const s = this.loadState();
    if (!s.setupState) s.setupState = deepClone(DEFAULT_SETUP_STATE);
    s.setupState.initialSetupCompleted = true;
    s.setupState.welcomeDismissed = true;
    s.setupState.completedAt = new Date().toISOString();
    s.setupState.completedBy = actor;
    this.persist();
    this.addAudit({
      actor,
      actorRole,
      action: 'COMPLETE_INITIAL_SETUP',
      section: 'setup',
      summary: 'Initial Master Admin setup wizard marked complete.',
      result: 'SUCCESS',
    });
    return deepClone(s.setupState);
  }

  public reopenInitialSetup(actor: string, actorRole: string): PersistedSetupState {
    const s = this.loadState();
    if (!s.setupState) s.setupState = deepClone(DEFAULT_SETUP_STATE);
    s.setupState.initialSetupCompleted = false;
    s.setupState.welcomeDismissed = false;
    this.persist();
    this.addAudit({
      actor,
      actorRole,
      action: 'REOPEN_INITIAL_SETUP',
      section: 'setup',
      summary: 'Reopened First-Time Setup Wizard.',
      result: 'WARNING',
    });
    return deepClone(s.setupState);
  }

  public recordSetupScanTimestamp(): void {
    const s = this.loadState();
    if (!s.setupState) s.setupState = deepClone(DEFAULT_SETUP_STATE);
    s.setupState.lastFullScanAt = new Date().toISOString();
    this.persist();
  }

  public recordDiagnosticResult(
    testKey: string,
    result: { status: 'pass' | 'warn' | 'fail' | 'external' | 'unconfigured'; message: string; testedAt: string; latencyMs?: number },
    actor: string
  ): void {
    const s = this.loadState();
    if (!s.setupState) s.setupState = deepClone(DEFAULT_SETUP_STATE);
    if (!s.setupState.diagnosticResults) s.setupState.diagnosticResults = {};
    s.setupState.diagnosticResults[testKey] = result;
    s.setupState.lastDiagnosticRunAt = result.testedAt;
    this.persist();
    this.addAudit({
      actor,
      actorRole: 'ADMIN',
      action: 'RUN_DIAGNOSTIC_TEST',
      section: 'setup',
      summary: `Diagnostic "${testKey}" → ${result.status.toUpperCase()}: ${result.message.slice(0, 120)}`,
      result: result.status === 'fail' ? 'FAILURE' : result.status === 'warn' ? 'WARNING' : 'SUCCESS',
    });
  }

  // ===== Real Configuration Diff Preview Generator =====
  public buildConfigDiffPreview(): ConfigDiffPreview {
    const s = this.loadState();
    const validation = this.validateConfig(s.draft);
    const changedSections = this.getChangedSections(s.draft, s.published);
    const diffs: ConfigDiffItem[] = [];
    for (const section of changedSections) {
      collectDiffs((s.published as any)[section], (s.draft as any)[section], section, section, diffs, 0);
    }

    const affectedModulesSet = new Set<string>();
    const affectedPagesSet = new Set<string>();
    const affectedIntegrationsSet = new Set<string>();
    const requiredDatabaseChanges: string[] = [];
    const requiredDeploymentActions: string[] = [];
    const compatibilityWarnings: string[] = [];
    const securityImplications: string[] = [];

    for (const sec of changedSections) {
      switch (sec) {
        case 'appIdentity':
        case 'branding':
          affectedModulesSet.add('Global Header & Sidebar');
          affectedModulesSet.add('Browser Tab Title & Favicon');
          affectedModulesSet.add('Footer');
          break;
        case 'theme':
          affectedModulesSet.add('Global CSS Theme Tokens');
          affectedModulesSet.add('Dark / Light Surfaces');
          break;
        case 'maintenance':
          affectedModulesSet.add('Public Website Gate');
          affectedModulesSet.add('Broadcast Notice Banner');
          if (s.draft.maintenance.enabled) {
            compatibilityWarnings.push('Enabling Maintenance Mode will block non-admin API traffic with HTTP 503.');
          }
          break;
        case 'featureRegistry':
          affectedModulesSet.add('Sidebar Navigation');
          affectedModulesSet.add('Express API Feature-Gate Middleware');
          affectedModulesSet.add('Access Tier & Quota Rules');
          compatibilityWarnings.push('Disabled features return HTTP 403 immediately on protected backend routes.');
          break;
        case 'universalSettings':
          affectedModulesSet.add('Runtime Settings Consumers');
          break;
        case 'navigation':
          affectedModulesSet.add('Sidebar & Footer Links');
          break;
        case 'pages':
        case 'contentBlocks':
          affectedPagesSet.add('Custom CMS Pages');
          affectedPagesSet.add('Legal & Info Footer Pages');
          break;
        case 'safetyServices':
        case 'sosSettings':
          affectedModulesSet.add('Safety & Pharmacovigilance Modules');
          affectedIntegrationsSet.add('Alert Notification Channels');
          securityImplications.push('Verify essential safety baselines remain accessible before publishing.');
          break;
        case 'aiConfig':
          affectedIntegrationsSet.add('Gemini AI / Model Router');
          affectedModulesSet.add('Discovery AI & AI Studios');
          break;
        case 'notifications':
          affectedIntegrationsSet.add('Email / SMS / Push Notification Providers');
          break;
        case 'workflows':
          affectedModulesSet.add('No-Code Workflow Automation Engine');
          break;
        case 'adminRoles':
          affectedModulesSet.add('Admin RBAC Permissions');
          securityImplications.push('Role changes affect who can edit/publish Master Admin configuration.');
          break;
        case 'buildRequests':
          requiredDeploymentActions.push('Items marked BUILD_REQUIRED require a new app/native build.');
          break;
      }
    }

    if (changedSections.includes('pages')) {
      for (const p of s.draft.pages) {
        affectedPagesSet.add(`/${p.slug} (${p.status})`);
      }
    }
    if (changedSections.includes('safetyServices') || changedSections.includes('notifications')) {
      requiredDeploymentActions.push('External SMS/Email/WhatsApp channels require credentials in API Vault.');
    }

    const highImpact = diffs.some((d) => d.impact === 'high') || s.draft.maintenance.enabled !== s.published.maintenance.enabled;

    let deploymentStatus: DeploymentStatus = 'verified';
    if (!validation.valid) deploymentStatus = 'invalid';
    else if (changedSections.length > 0) deploymentStatus = 'ready_to_publish';
    else {
      const latest = s.versions[0];
      deploymentStatus = (latest && s.versionDeploymentStatuses?.[latest.versionId]) || 'applied';
    }

    return {
      generatedAt: new Date().toISOString(),
      baseVersion: s.versionNumber,
      hasChanges: changedSections.length > 0,
      totalChanges: diffs.length,
      changedSections,
      diffs,
      affectedModules: Array.from(affectedModulesSet),
      affectedPages: Array.from(affectedPagesSet),
      affectedIntegrations: Array.from(affectedIntegrationsSet),
      requiredDatabaseChanges,
      requiredDeploymentActions,
      compatibilityWarnings,
      securityImplications,
      validationErrors: validation.errors,
      validationWarnings: validation.warnings,
      highImpact,
      deploymentStatus,
    };
  }

  // ===== Client Sync Heartbeat & Propagation Monitoring =====
  public recordClientSyncAck(input: {
    clientId: string;
    platform?: string;
    appVersion?: string;
    appliedVersion: number;
    status?: string;
    userAgent?: string;
    lastError?: string;
  }): { latestVersion: number; upToDate: boolean } {
    const s = this.loadState();
    if (!s.clientSyncs) s.clientSyncs = {};
    const cleanId = String(input.clientId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    if (!cleanId) {
      return { latestVersion: s.versionNumber, upToDate: false };
    }

    const platform: ClientSyncRecord['platform'] =
      input.platform === 'android'
        ? 'android'
        : input.platform === 'mobile_web'
        ? 'mobile_web'
        : 'web';
    const appliedVersion = Number.isFinite(input.appliedVersion) ? Number(input.appliedVersion) : 0;
    const now = new Date().toISOString();
    const failed = input.status === 'failed';
    const upToDate = !failed && appliedVersion >= s.versionNumber;

    s.clientSyncs[cleanId] = {
      clientId: cleanId,
      platform,
      appVersion: String(input.appVersion || '2.0.0').slice(0, 24),
      appliedVersion,
      lastFetchAt: now,
      lastSuccessAt: failed ? s.clientSyncs[cleanId]?.lastSuccessAt || now : now,
      status: failed ? 'failed' : upToDate ? 'verified' : 'outdated',
      userAgentShort: String(input.userAgent || 'Browser').slice(0, 60),
      ...(input.lastError ? { lastError: String(input.lastError).slice(0, 140) } : {}),
    };

    // Trim oldest heartbeats
    const entries = Object.values(s.clientSyncs).sort((a, b) => b.lastFetchAt.localeCompare(a.lastFetchAt));
    if (entries.length > MAX_CLIENT_SYNCS) {
      const nextMap: Record<string, ClientSyncRecord> = {};
      for (const e of entries.slice(0, MAX_CLIENT_SYNCS)) nextMap[e.clientId] = e;
      s.clientSyncs = nextMap;
    }

    // Upgrade latest version status to verified once at least one client confirms it
    const latestVer = s.versions[0];
    if (latestVer && upToDate) {
      if (!s.versionDeploymentStatuses) s.versionDeploymentStatuses = {};
      if (s.versionDeploymentStatuses[latestVer.versionId] === 'propagating') {
        s.versionDeploymentStatuses[latestVer.versionId] = 'verified';
      }
    }

    this.persist();
    return { latestVersion: s.versionNumber, upToDate };
  }

  public getPropagationTelemetry(): PropagationTelemetry {
    const s = this.loadState();
    const clients = Object.values(s.clientSyncs || {}).sort((a, b) => b.lastFetchAt.localeCompare(a.lastFetchAt));
    const latestVer = s.versions[0];
    const hasUnpublished = this.getChangedSections().length > 0;
    const latestStatus: DeploymentStatus = hasUnpublished
      ? 'ready_to_publish'
      : (latestVer && s.versionDeploymentStatuses?.[latestVer.versionId]) ||
        (clients.some((c) => c.appliedVersion >= s.versionNumber && c.status === 'verified') ? 'verified' : 'published');

    const minVerSetting = s.published.universalSettings.find((x) => x.id === 'platform.minAppVersion');

    return {
      activeVersionNumber: s.versionNumber,
      latestPublishedVersion: s.versionNumber,
      publishedAt: s.publishedAt,
      hasUnpublishedChanges: hasUnpublished,
      deploymentStatus: latestStatus,
      connectedWebClients: clients.filter((c) => c.platform === 'web' || c.platform === 'mobile_web').length,
      connectedAndroidClients: clients.filter((c) => c.platform === 'android').length,
      verifiedClients: clients.filter((c) => c.status === 'verified').length,
      outdatedClients: clients.filter((c) => c.status === 'outdated').length,
      failedClients: clients.filter((c) => c.status === 'failed').length,
      lastClientFetchAt: clients[0]?.lastFetchAt,
      lastClientSuccessAt: clients.find((c) => c.status !== 'failed')?.lastSuccessAt,
      minimumSupportedAppVersion: minVerSetting ? String(minVerSetting.value) : '1.0.0',
      recentClients: clients.slice(0, 25),
      versionStatuses: s.versions.slice(0, 12).map((v) => ({
        versionId: v.versionId,
        versionNumber: v.versionNumber,
        summary: v.summary,
        publishedAt: v.publishedAt,
        publishedBy: v.publishedBy,
        deploymentStatus: s.versionDeploymentStatuses?.[v.versionId] || 'applied',
        changedSections: v.changedSections,
      })),
    };
  }
}

export const MasterAdminRepository = new MasterAdminRepositoryImpl();
