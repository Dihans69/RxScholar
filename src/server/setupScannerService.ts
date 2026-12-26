/**
 * RxScholar Universal Setup Scanner & Smart Guide Generator.
 * Inspects the REAL project files, environment presence (booleans only — never returns secrets),
 * Firebase config, rules, indexes, Cloud Functions, integrations vault, payment engine,
 * and Master Admin published configuration to generate an honest, project-specific 14-stage setup checklist.
 */

import fs from 'node:fs';
import path from 'node:path';
import type {
  DetectedArchitecture,
  DiagnosticTestResult,
  PersistedSetupState,
  SetupCheckItem,
  SetupHealthTile,
  SetupItemStatus,
  SetupScanReport,
  SetupStageSummary,
} from '../types/setupWizard';
import { IntegrationConfigService } from './integrationConfigService';
import { MasterAdminRepository } from './masterAdminRepository';
import { ServerPaymentEngine } from './paymentEngine';

const ROOT = process.cwd();

function readJsonSafe<T = any>(relPath: string): T | null {
  try {
    const full = path.resolve(ROOT, relPath);
    if (!full.startsWith(path.resolve(ROOT) + path.sep) || !fs.existsSync(full)) return null;
    return JSON.parse(fs.readFileSync(full, 'utf8')) as T;
  } catch {
    return null;
  }
}

function readTextSafe(relPath: string): string {
  try {
    const full = path.resolve(ROOT, relPath);
    if (!full.startsWith(path.resolve(ROOT) + path.sep) || !fs.existsSync(full)) return '';
    return fs.readFileSync(full, 'utf8');
  } catch {
    return '';
  }
}

function fileExists(relPath: string): boolean {
  const full = path.resolve(ROOT, relPath);
  return full.startsWith(path.resolve(ROOT) + path.sep) && fs.existsSync(full);
}

function isEnvSet(name: string): boolean {
  const raw = process.env[name];
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed === 'MY_GEMINI_API_KEY' || trimmed === 'MY_APP_URL' || trimmed.startsWith('REPLACE_')) {
    return false;
  }
  return true;
}

function detectEnvironment(): 'development' | 'staging' | 'production' {
  const saved = MasterAdminRepository.getSetupState().activeEnvironment;
  if (saved) return saved;
  const nodeEnv = (process.env.NODE_ENV || '').toLowerCase();
  if (nodeEnv === 'production') return 'production';
  if (nodeEnv === 'staging') return 'staging';
  return 'development';
}

function parseFirestoreRulesSummary(rulesText: string): { matchCount: number; hasDefaultDeny: boolean } {
  if (!rulesText) return { matchCount: 0, hasDefaultDeny: false };
  const matches = rulesText.match(/match\s+\/[^{\n]+/g) || [];
  const hasDefaultDeny = /allow\s+read\s*,\s*write\s*:\s*if\s+false\s*;/.test(rulesText);
  return { matchCount: matches.length, hasDefaultDeny };
}

function parseStorageRulesSummary(rulesText: string): { pathCount: number; hasDefaultDeny: boolean; hasSizeChecks: boolean } {
  if (!rulesText) return { pathCount: 0, hasDefaultDeny: false, hasSizeChecks: false };
  const matches = rulesText.match(/match\s+\/[^{\n]+/g) || [];
  const hasDefaultDeny = /allow\s+read\s*,\s*write\s*:\s*if\s+false\s*;/.test(rulesText);
  const hasSizeChecks = /isValidFileSize|request\.resource\.size/.test(rulesText);
  return { pathCount: matches.length, hasDefaultDeny, hasSizeChecks };
}

function parseCloudFunctionsExports(indexText: string): string[] {
  if (!indexText) return [];
  const names = new Set<string>();
  const constRe = /export\s+const\s+([a-zA-Z0-9_]+)\s*=/g;
  let m: RegExpExecArray | null;
  while ((m = constRe.exec(indexText)) !== null) {
    names.add(m[1]);
  }
  const blockRe = /export\s*\{([^}]+)\}/g;
  while ((m = blockRe.exec(indexText)) !== null) {
    const parts = m[1].split(',');
    for (const part of parts) {
      const clean = part.trim().split(/\s+as\s+/i)[0]?.trim();
      if (clean && /^[a-zA-Z0-9_]+$/.test(clean)) names.add(clean);
    }
  }
  return Array.from(names);
}

function maskUrl(raw: string): string {
  if (!raw) return 'Not set';
  try {
    const parsed = new URL(raw);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return raw.slice(0, 40);
  }
}

function isDoneStatus(status: SetupItemStatus): boolean {
  return status === 'verified' || status === 'configured' || status === 'not_applicable';
}

function computeStageStatus(checks: SetupCheckItem[], applicable: boolean): SetupItemStatus {
  if (!applicable || checks.length === 0) return 'not_applicable';
  const required = checks.filter((c) => c.priority === 'required');
  const pool = required.length > 0 ? required : checks;
  if (pool.every((c) => c.status === 'verified' || c.status === 'not_applicable')) return 'verified';
  if (pool.some((c) => c.status === 'needs_attention')) return 'needs_attention';
  if (pool.every((c) => isDoneStatus(c.status))) return 'configured';
  if (pool.some((c) => c.status === 'needs_credential')) return 'needs_credential';
  if (pool.some((c) => c.status === 'deployment_required')) return 'deployment_required';
  if (pool.some((c) => c.status === 'build_required')) return 'build_required';
  if (pool.some((c) => c.status === 'external_action_required')) return 'external_action_required';
  return 'optional';
}

function computePct(checks: SetupCheckItem[]): number {
  const relevant = checks.filter((c) => c.status !== 'not_applicable' && c.priority !== 'optional');
  const pool = relevant.length > 0 ? relevant : checks.filter((c) => c.status !== 'not_applicable');
  if (pool.length === 0) return 100;
  let score = 0;
  for (const c of pool) {
    if (c.status === 'verified') score += 1;
    else if (c.status === 'configured') score += 0.85;
    else if (c.status === 'deployment_required' || c.status === 'external_action_required') score += 0.35;
    else if (c.status === 'build_required') score += 0.2;
  }
  return Math.round((score / pool.length) * 100);
}

class SetupScannerServiceImpl {
  public async detectArchitecture(): Promise<DetectedArchitecture> {
    const pkg = readJsonSafe<any>('package.json') || {};
    const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
    const metadata = readJsonSafe<any>('metadata.json') || {};
    const fbConfig = readJsonSafe<any>('firebase-applet-config.json');
    const firebaseJson = readJsonSafe<any>('firebase.json');
    const indexesJson = readJsonSafe<any>('firestore.indexes.json');
    const firestoreRulesText = readTextSafe('firestore.rules');
    const storageRulesText = readTextSafe('storage.rules');
    const functionsIndexText = readTextSafe('functions/src/index.ts');

    const rulesSummary = parseFirestoreRulesSummary(firestoreRulesText);
    const storageSummary = parseStorageRulesSummary(storageRulesText);
    const fnExports = parseCloudFunctionsExports(functionsIndexText);

    const stackTags: string[] = [];
    if (deps.react) stackTags.push(`React ${String(deps.react).replace(/^[\^~]/, '')}`);
    if (deps.vite) stackTags.push(`Vite ${String(deps.vite).replace(/^[\^~]/, '')}`);
    if (deps.express) stackTags.push('Express API Server');
    if (deps.typescript) stackTags.push('TypeScript');
    if (deps.tailwindcss || deps['@tailwindcss/vite']) stackTags.push('Tailwind CSS');
    if (deps.firebase) stackTags.push('Firebase Web SDK');
    if (deps['firebase-admin']) stackTags.push('Firebase Admin SDK');
    if (deps['@google/genai']) stackTags.push('Gemini AI SDK');
    if (deps.three || deps['3dmol']) stackTags.push('3D WebGL / Molecular Lab');
    if (deps['@tiptap/core']) stackTags.push('TipTap Writing Studio');
    if (deps.recharts || deps.d3) stackTags.push('Recharts / D3 Analytics');

    const appUrl =
      (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL' ? process.env.APP_URL : '') ||
      MasterAdminRepository.getAdminState().published.appIdentity.websiteUrl ||
      'http://localhost:3000';
    const isHttps = appUrl.toLowerCase().startsWith('https://');

    const hostingProvider = appUrl.includes('.run.app')
      ? 'Google Cloud Run / AI Studio Hosting'
      : appUrl.includes('firebaseapp.com') || appUrl.includes('web.app')
      ? 'Firebase Hosting'
      : appUrl.includes('localhost') || appUrl.includes('127.0.0.1')
      ? 'Local Development Runtime'
      : 'Custom Web Host';

    const envKeys = [
      'GEMINI_API_KEY',
      'APP_URL',
      'RAZORPAY_KEY_ID',
      'RAZORPAY_KEY_SECRET',
      'RAZORPAY_WEBHOOK_SECRET',
      'RAZORPAY_ENVIRONMENT',
      'STRIPE_SECRET_KEY',
      'STRIPE_PUBLIC_KEY',
      'OPENALEX_API_KEY',
      'GOOGLE_SEARCH_GROUNDING_KEY',
      'NCBI_API_KEY',
      'ADMIN_BOOTSTRAP_SECRET',
      'ADMIN_BOOTSTRAP_EMAIL',
      'ADMIN_INITIAL_PASSWORD',
      'INTEGRATION_MASTER_KEY',
      'EMAIL_PROVIDER_API_KEY',
      'VITE_FIREBASE_APP_CHECK_SITE_KEY',
      'ENFORCE_APP_CHECK',
    ];
    const envPresence: Record<string, boolean> = {};
    for (const k of envKeys) {
      envPresence[k] = isEnvSet(k);
    }

    let integrationsList: any[] = [];
    try {
      integrationsList = await IntegrationConfigService.listIntegrations();
    } catch {
      integrationsList = [];
    }
    const configuredIntegrations = integrationsList.filter(
      (i) => i.hasApiKey || i.hasSecretKey || i.publicConfig?.endpoint || i.provider === 'pubmed' || i.provider === 'crossref' || i.provider === 'openalex' || i.provider === 'pubchem'
    );
    const connectedIntegrations = integrationsList.filter(
      (i) => i.connectionStatus === 'connected' || i.lastTestStatus === 'ok'
    );
    const needsCredIntegrations = integrationsList.filter(
      (i) => i.isEnabled && i.requiresApiKey && !i.hasApiKey && i.connectionStatus !== 'connected'
    );

    const paymentCfg = ServerPaymentEngine.getPublicConfig();
    const paymentMaster = ServerPaymentEngine.getMasterAdminConfig();

    const masterPub = MasterAdminRepository.getAdminState().published;

    return {
      projectName: masterPub.appIdentity.appDisplayName || metadata.name || pkg.name || 'RxScholar',
      projectType: fileExists('android') ? 'Web Application + Native Android App' : 'Full-Stack Web Application (React + Express + Firebase)',
      version: pkg.version && pkg.version !== '0.0.0' ? pkg.version : '2.0.0',
      environment: detectEnvironment(),
      appUrl,
      isHttps,
      hostingProvider,
      backendProvider: deps.express ? 'Node.js + Express Server (server.ts) + Firebase Cloud Functions v2' : 'Static SPA',
      databaseProvider: fbConfig?.firestoreDatabaseId
        ? `Cloud Firestore (Named DB: ${fbConfig.firestoreDatabaseId})`
        : 'Local JSON Persistence',
      secondaryStore: 'Atomic Server Store (.data/master-admin-state.json + Encrypted Integrations Vault)',
      authProvider: fbConfig?.authDomain ? 'Firebase Authentication + Express Admin Console Auth' : 'Express Admin Auth',
      storageProvider: fbConfig?.storageBucket ? `Firebase Cloud Storage (${fbConfig.storageBucket})` : 'Local File Storage',
      stackTags,
      detectedIntegrations: integrationsList.slice(0, 30).map((i) => i.displayName || i.integrationName || i.id),
      hasAndroidProject: fileExists('android'),
      hasFirebaseConfig: Boolean(fbConfig?.projectId),
      hasFirebaseFunctions: Boolean(firebaseJson?.functions && fileExists('functions/src/index.ts')),
      hasFirestoreRules: fileExists('firestore.rules'),
      hasFirestoreIndexes: Boolean(indexesJson?.indexes?.length),
      hasStorageRules: fileExists('storage.rules'),
      hasBlueprint: fileExists('firebase-blueprint.json'),
      firebaseSummary: {
        projectId: fbConfig?.projectId || '',
        appId: fbConfig?.appId || '',
        authDomain: fbConfig?.authDomain || '',
        firestoreDatabaseId: fbConfig?.firestoreDatabaseId || '',
        storageBucket: fbConfig?.storageBucket || '',
        messagingSenderId: fbConfig?.messagingSenderId || '',
        hasMeasurementId: Boolean(fbConfig?.measurementId),
        hasOAuthClientId: Boolean(fbConfig?.oAuthClientId),
        hasRecaptchaSiteKey: Boolean(fbConfig?.recaptchaSiteKey || isEnvSet('VITE_FIREBASE_APP_CHECK_SITE_KEY')),
        firestoreIndexCount: Array.isArray(indexesJson?.indexes) ? indexesJson.indexes.length : 0,
        firestoreRulesCount: rulesSummary.matchCount,
        storageRulesPathCount: storageSummary.pathCount,
        cloudFunctionsCount: fnExports.length,
        cloudFunctionExports: fnExports.slice(0, 40),
      },
      envPresence,
      paymentSummary: {
        applicable: Boolean(paymentMaster || deps.express),
        provider: 'Razorpay / Stripe Adapter',
        environment: paymentCfg.environment === 'live' ? 'live' : 'test',
        hasPublicKey: Boolean(paymentCfg.keyId) || envPresence.RAZORPAY_KEY_ID || envPresence.STRIPE_PUBLIC_KEY,
        hasSecretKey: envPresence.RAZORPAY_KEY_SECRET || envPresence.STRIPE_SECRET_KEY,
        hasWebhookSecret: envPresence.RAZORPAY_WEBHOOK_SECRET,
      },
      integrationsSummary: {
        total: integrationsList.length,
        enabled: integrationsList.filter((i) => i.isEnabled).length,
        configured: configuredIntegrations.length,
        connected: connectedIntegrations.length,
        needsCredentials: needsCredIntegrations.length,
      },
    };
  }

  public async runFullScan(): Promise<SetupScanReport> {
    const arch = await this.detectArchitecture();
    const setupState: PersistedSetupState = MasterAdminRepository.getSetupState();
    const adminState = MasterAdminRepository.getAdminState();
    const pub = adminState.published;
    const diag = setupState.diagnosticResults || {};

    let integrationsList: any[] = [];
    try {
      integrationsList = await IntegrationConfigService.listIntegrations();
    } catch {
      integrationsList = [];
    }

    const withDiag = (item: SetupCheckItem): SetupCheckItem => {
      if (item.testKey && diag[item.testKey]) {
        const d = diag[item.testKey];
        return {
          ...item,
          lastTestedAt: d.testedAt,
          lastTestMessage: d.message,
          verified: d.status === 'pass' ? true : item.verified,
          status:
            d.status === 'pass' && (item.status === 'configured' || item.status === 'needs_attention')
              ? 'verified'
              : d.status === 'fail'
              ? 'needs_attention'
              : item.status,
        };
      }
      return item;
    };

    const geminiOk = IntegrationConfigService.isGeminiAvailable();
    const rulesInfo = parseFirestoreRulesSummary(readTextSafe('firestore.rules'));
    const storageInfo = parseStorageRulesSummary(readTextSafe('storage.rules'));

    const privacyPublished = pub.contentBlocks.some((c) => c.key === 'privacy' && c.status === 'published' && c.body.trim().length > 20);
    const termsPublished = pub.contentBlocks.some((c) => c.key === 'terms' && c.status === 'published' && c.body.trim().length > 20);
    const disclaimerPublished = pub.contentBlocks.some((c) => c.key === 'disclaimer' && c.status === 'published' && c.body.trim().length > 20);

    // STAGE 1: Project Information
    const stage1Checks: SetupCheckItem[] = [
      withDiag({
        id: 'proj_identity',
        stageNumber: 1,
        stageKey: 'project_info',
        title: 'Application & Website Identity',
        category: 'Identity',
        priority: 'required',
        status: pub.appIdentity.appDisplayName && pub.appIdentity.websiteName ? 'verified' : 'needs_attention',
        configured: Boolean(pub.appIdentity.appDisplayName && pub.appIdentity.websiteName),
        verified: Boolean(pub.appIdentity.appDisplayName && pub.appIdentity.websiteName),
        summary: `${pub.appIdentity.appDisplayName} / ${pub.appIdentity.websiteName}`,
        currentValueMasked: pub.appIdentity.supportEmail || 'Support email not set',
        missingItems: [
          ...(!pub.appIdentity.supportEmail ? ['Support email'] : []),
          ...(!pub.appIdentity.organizationName ? ['Organization name'] : []),
        ],
        testable: false,
        masterSectionTarget: 'master-identity',
        guide: {
          whatNeedsConfig: 'Display names, organization name, support email, website URL, and legal links.',
          whyNeeded: 'Shown dynamically across browser titles, headers, footers, emails, and user-facing legal notices.',
          dependentFeatures: ['Header Branding', 'Footer Links', 'Maintenance Page', 'Public Config API'],
          requiredFields: ['appDisplayName', 'websiteName', 'supportEmail', 'websiteUrl'],
          whereToObtain: 'Owned by your organization / project owner.',
          whereToEnter: 'Master Admin → Identity & Theme Designer (or directly in Stage 1 below).',
          howToConfigure: [
            'Review the auto-detected app and website names.',
            'Confirm your official support email and organization name.',
            'Save to draft and click Publish Changes to propagate live.',
          ],
          howToTest: 'Refresh the public website and verify the browser tab title and footer match.',
          expectedOutcome: 'All pages display your configured identity without editing source code.',
          buildOrDeployRequired: 'none',
        },
      }),
      withDiag({
        id: 'proj_env',
        stageNumber: 1,
        stageKey: 'project_info',
        title: 'Active Environment & Legal URLs',
        category: 'Environment',
        priority: 'recommended',
        status: pub.appIdentity.websiteUrl && pub.appIdentity.supportEmail ? 'configured' : 'needs_attention',
        configured: Boolean(pub.appIdentity.websiteUrl),
        verified: false,
        summary: `Environment: ${arch.environment} · URL: ${maskUrl(arch.appUrl)}`,
        missingItems: [
          ...(!pub.appIdentity.supportEmail ? ['Support email'] : []),
          ...(!privacyPublished ? ['Published privacy policy'] : []),
          ...(!termsPublished ? ['Published terms of service'] : []),
        ],
        testable: false,
        masterSectionTarget: 'master-pages',
        guide: {
          whatNeedsConfig: 'Environment label (development/staging/production), official URL, privacy and terms links.',
          whyNeeded: 'Prevents accidental development config changes from being confused with production.',
          dependentFeatures: ['Safe Publishing', 'OAuth Callbacks', 'Footer Legal Links'],
          requiredFields: ['activeEnvironment', 'websiteUrl', 'privacy', 'terms'],
          whereToObtain: 'Hosting provider dashboard & legal documentation.',
          whereToEnter: 'Stage 1 below or Master Admin → Visual Page Builder & CMS.',
          howToConfigure: ['Set the active environment.', 'Verify official URL and publish legal content blocks.'],
          howToTest: 'Open Privacy and Terms pages from the footer.',
          expectedOutcome: 'Environment indicator and legal links are visible and current.',
          buildOrDeployRequired: 'none',
        },
      }),
    ];

    // STAGE 2: Backend Connection
    const stage2Checks: SetupCheckItem[] = [
      withDiag({
        id: 'backend_express',
        stageNumber: 2,
        stageKey: 'backend',
        title: 'Express API Server & Master Config Store',
        category: 'Backend',
        provider: 'Node.js / Express',
        priority: 'required',
        status: 'configured',
        configured: true,
        verified: false,
        summary: `Running Node ${process.version} with persisted config v${adminState.versionNumber}.`,
        missingItems: [],
        testable: true,
        testKey: 'backend_api',
        masterSectionTarget: 'master-monitoring',
        guide: {
          whatNeedsConfig: 'Server runtime health, memory, and atomic `.data/master-admin-state.json` persistence.',
          whyNeeded: 'Serves `/api/platform/config`, feature gating middleware, AI proxy routes, and admin APIs.',
          dependentFeatures: ['All API Routes', 'Feature Gating', 'Master Admin Publishing', 'Integrations Vault'],
          requiredFields: ['APP_URL'],
          whereToObtain: 'Automatically managed by the platform runtime.',
          whereToEnter: 'No manual edit needed; run Test Connection to verify live health.',
          howToConfigure: ['Click Test Connection to confirm Express server and config storage respond cleanly.'],
          howToTest: 'Click Test Connection or inspect Live Monitoring & Audit.',
          expectedOutcome: 'Server returns healthy status, uptime, and config version.',
          buildOrDeployRequired: 'none',
        },
      }),
      withDiag({
        id: 'backend_vault_key',
        stageNumber: 2,
        stageKey: 'backend',
        title: 'Integrations Encryption Key (INTEGRATION_MASTER_KEY)',
        category: 'Security',
        provider: 'AES-256-GCM Secret Vault',
        priority: 'recommended',
        status: arch.envPresence.INTEGRATION_MASTER_KEY ? 'configured' : 'needs_credential',
        configured: arch.envPresence.INTEGRATION_MASTER_KEY,
        verified: false,
        summary: arch.envPresence.INTEGRATION_MASTER_KEY
          ? 'Custom encryption master key is set in server environment.'
          : 'Using derived fallback key; set INTEGRATION_MASTER_KEY in server secrets for persistent production vault encryption.',
        missingItems: arch.envPresence.INTEGRATION_MASTER_KEY ? [] : ['INTEGRATION_MASTER_KEY environment secret'],
        testable: false,
        adminTabTarget: 'api-integrations',
        guide: {
          whatNeedsConfig: 'Server-side `INTEGRATION_MASTER_KEY` environment variable (32+ random characters).',
          whyNeeded: 'Guarantees encrypted API credentials in `.data/integrations-vault.enc.json` remain decryptable across restarts and deployments.',
          dependentFeatures: ['API Credentials Vault', 'External AI/Email/SMS Integrations'],
          requiredFields: ['INTEGRATION_MASTER_KEY'],
          whereToObtain: 'Generate locally using `openssl rand -hex 32` or a password manager.',
          whereToEnter: 'AI Studio Settings → Secrets (or Cloud Run / server environment variables).',
          howToConfigure: ['Add `INTEGRATION_MASTER_KEY` as a server-only secret.', 'Restart the server runtime.'],
          howToTest: 'Refresh Setup Health and confirm this check switches to Configured.',
          expectedOutcome: 'Vault secrets remain encrypted with your dedicated production key.',
          buildOrDeployRequired: 'redeploy_app',
        },
      }),
    ];

    // STAGE 3: Firebase & Google Services
    const fb = arch.firebaseSummary;
    const stage3Checks: SetupCheckItem[] = arch.hasFirebaseConfig
      ? [
          withDiag({
            id: 'fb_project',
            stageNumber: 3,
            stageKey: 'firebase',
            title: 'Firebase Project Web Configuration',
            category: 'Firebase Core',
            provider: 'Firebase',
            priority: 'required',
            status: fb.projectId && fb.appId && fb.authDomain ? 'configured' : 'needs_attention',
            configured: Boolean(fb.projectId && fb.appId),
            verified: false,
            summary: `Project: ${fb.projectId} · Auth Domain: ${fb.authDomain}`,
            missingItems: [
              ...(!fb.projectId ? ['projectId'] : []),
              ...(!fb.appId ? ['appId'] : []),
              ...(!fb.authDomain ? ['authDomain'] : []),
            ],
            testable: true,
            testKey: 'firebase_config',
            guide: {
              whatNeedsConfig: 'Valid `firebase-applet-config.json` linking project ID, app ID, auth domain, and named database.',
              whyNeeded: 'Connects frontend Firebase Auth, Firestore, and Storage SDKs to your real Firebase project.',
              dependentFeatures: ['User Sign-In', 'Firestore Sync', 'Storage Uploads', 'Cloud Functions'],
              requiredFields: ['projectId', 'appId', 'authDomain', 'firestoreDatabaseId'],
              whereToObtain: 'Firebase Console → Project Settings → Your Web App.',
              whereToEnter: 'Managed via AI Studio Firebase Setup (`firebase-applet-config.json`).',
              howToConfigure: ['Ensure `firebase-applet-config.json` points to your intended Firebase project.'],
              howToTest: 'Click Test Connection to validate required fields and structure.',
              expectedOutcome: 'All core Firebase identifiers are present and valid.',
              buildOrDeployRequired: 'none',
              docsUrl: 'https://console.firebase.google.com/',
            },
          }),
          withDiag({
            id: 'fb_auth',
            stageNumber: 3,
            stageKey: 'firebase',
            title: 'Firebase Authentication & OAuth',
            category: 'Firebase Auth',
            provider: 'Firebase Auth',
            priority: 'required',
            status: fb.authDomain && fb.hasOAuthClientId ? 'configured' : 'external_action_required',
            configured: Boolean(fb.authDomain),
            verified: false,
            summary: fb.hasOAuthClientId
              ? `Auth domain & Google OAuth client ID detected (${fb.authDomain}).`
              : `Auth domain present (${fb.authDomain}); verify Google/Email providers in Firebase Console.`,
            missingItems: fb.hasOAuthClientId ? [] : ['Google OAuth Client ID'],
            testable: true,
            testKey: 'firebase_auth',
            guide: {
              whatNeedsConfig: 'Enable Google Sign-In and Email/Password providers; allowlist your production domain.',
              whyNeeded: 'Required for user accounts, saved cloud data, and Firebase Admin Firestore writes.',
              dependentFeatures: ['User Profiles', 'Cloud Saves', 'Admin Firestore Resets', 'Subscriptions'],
              requiredFields: ['Authorized Domains', 'Google Sign-In Provider', 'Email/Password Provider (optional)'],
              whereToObtain: 'Firebase Console → Authentication → Sign-in method & Settings → Authorized domains.',
              whereToEnter: 'Firebase Console (external).',
              howToConfigure: [
                'Open Firebase Console → Authentication → Sign-in method.',
                'Enable Google and Email/Password if used.',
                `Add your live hostname (${new URL(arch.appUrl.startsWith('http') ? arch.appUrl : 'http://localhost:3000').hostname}) under Authorized domains.`,
              ],
              howToTest: 'Sign in with Google or email via the app Sign In modal.',
              expectedOutcome: 'Users sign in cleanly without unauthorized-domain errors.',
              buildOrDeployRequired: 'none',
              docsUrl: 'https://console.firebase.google.com/',
            },
          }),
          withDiag({
            id: 'fb_firestore',
            stageNumber: 3,
            stageKey: 'firebase',
            title: 'Cloud Firestore Named Database',
            category: 'Database',
            provider: 'Cloud Firestore',
            priority: 'required',
            status: fb.firestoreDatabaseId ? 'configured' : 'needs_attention',
            configured: Boolean(fb.firestoreDatabaseId),
            verified: false,
            summary: `Named DB: ${fb.firestoreDatabaseId} · ${fb.firestoreIndexCount} composite indexes declared.`,
            missingItems: fb.firestoreDatabaseId ? [] : ['firestoreDatabaseId'],
            testable: true,
            testKey: 'firestore_config',
            adminTabTarget: 'system-controls',
            guide: {
              whatNeedsConfig: 'Named Firestore database instance (never default) plus rules and composite indexes.',
              whyNeeded: 'Primary cloud database for users, adminProfiles, research projects, content, and subscriptions.',
              dependentFeatures: ['Cloud Sync', 'Database Reset Center', 'User Data', 'Research Projects'],
              requiredFields: ['firestoreDatabaseId', 'firestore.rules', 'firestore.indexes.json'],
              whereToObtain: 'Firebase Console → Firestore Database.',
              whereToEnter: 'Already bound in `firebase-applet-config.json` and `firebase.json`.',
              howToConfigure: [
                'Confirm database exists in Firebase Console.',
                'Run `firebase deploy --only firestore:rules,firestore:indexes` when updating rules/indexes.',
              ],
              howToTest: 'Click Test Connection (config check) and sign in with a Firebase Admin account in Re-Seed DB.',
              expectedOutcome: 'Firestore reads/writes respect security rules and succeed for authorized users.',
              buildOrDeployRequired: 'redeploy_rules',
              docsUrl: 'https://console.firebase.google.com/',
            },
          }),
          withDiag({
            id: 'fb_functions',
            stageNumber: 3,
            stageKey: 'firebase',
            title: 'Firebase Cloud Functions v2 (Serverless)',
            category: 'Cloud Functions',
            provider: 'Firebase Functions v2',
            priority: 'recommended',
            status: arch.hasFirebaseFunctions ? 'deployment_required' : 'not_applicable',
            configured: arch.hasFirebaseFunctions,
            verified: false,
            summary: arch.hasFirebaseFunctions
              ? `${fb.cloudFunctionsCount} Cloud Functions found in source (bootstrapInitialAdmin, createAdmin, schedulers, AI engines). Deployment to Firebase cannot be verified from this browser runtime.`
              : 'No Cloud Functions directory detected.',
            missingItems: [
              ...(!arch.envPresence.ADMIN_BOOTSTRAP_SECRET ? ['ADMIN_BOOTSTRAP_SECRET (Firebase Secret Manager)'] : []),
              'Confirm Cloud Functions deployed via `firebase deploy --only functions`',
            ],
            testable: true,
            testKey: 'cloud_functions',
            guide: {
              whatNeedsConfig: 'Deploy Cloud Functions v2 and configure secrets in Firebase Secret Manager.',
              whyNeeded: 'Powers one-time `bootstrapInitialAdmin`, `createAdmin` custom claims, and scheduled PubMed/AI jobs.',
              dependentFeatures: ['Firebase Admin Bootstrap', 'Custom Admin Claims', 'Scheduled Research Jobs'],
              requiredFields: ['ADMIN_BOOTSTRAP_SECRET', 'GEMINI_API_KEY', 'NCBI_API_KEY (optional)'],
              whereToObtain: 'Google Cloud / Firebase Secret Manager via Firebase CLI.',
              whereToEnter: 'Run `firebase functions:secrets:set ADMIN_BOOTSTRAP_SECRET` then deploy.',
              howToConfigure: [
                'Install & login: `npm i -g firebase-tools && firebase login`.',
                'Set secret: `firebase functions:secrets:set ADMIN_BOOTSTRAP_SECRET`.',
                'Deploy: `cd functions && npm install && npm run build && firebase deploy --only functions`.',
              ],
              howToTest: 'Test the First-Time Setup bootstrap inside the Firebase Admin login tab.',
              expectedOutcome: 'Callables respond without "function not deployed" errors.',
              buildOrDeployRequired: 'redeploy_functions',
              docsUrl: 'https://firebase.google.com/docs/functions/get-started',
            },
          }),
          withDiag({
            id: 'fb_storage',
            stageNumber: 3,
            stageKey: 'firebase',
            title: 'Firebase Cloud Storage',
            category: 'Storage',
            provider: 'Firebase Storage',
            priority: 'recommended',
            status: fb.storageBucket && arch.hasStorageRules ? 'configured' : 'external_action_required',
            configured: Boolean(fb.storageBucket && arch.hasStorageRules),
            verified: false,
            summary: `Bucket: ${fb.storageBucket} · ${fb.storageRulesPathCount} secured path blocks.`,
            missingItems: arch.hasStorageRules ? [] : ['storage.rules'],
            testable: true,
            testKey: 'storage_rules',
            guide: {
              whatNeedsConfig: 'Storage bucket activation and hardened `storage.rules` deployment.',
              whyNeeded: 'Hosts user uploads, 3D equipment models, presentation assets, and PV attachments.',
              dependentFeatures: ['3D Lab Assets', 'Writing Studio Uploads', 'PV Attachments', 'Avatars'],
              requiredFields: ['storageBucket', 'storage.rules'],
              whereToObtain: 'Firebase Console → Storage.',
              whereToEnter: 'Deploy `storage.rules` via `firebase deploy --only storage`.',
              howToConfigure: ['Enable Cloud Storage in Firebase Console.', 'Deploy the existing hardened `storage.rules`.'],
              howToTest: 'Click Test Connection to inspect bucket and rule guards.',
              expectedOutcome: 'Uploads validate MIME types and size limits with default-deny fallback.',
              buildOrDeployRequired: 'redeploy_rules',
              docsUrl: 'https://firebase.google.com/docs/storage/security',
            },
          }),
          withDiag({
            id: 'fb_app_check',
            stageNumber: 3,
            stageKey: 'firebase',
            title: 'Firebase App Check (Optional Hardening)',
            category: 'Security',
            provider: 'reCAPTCHA v3 / App Check',
            priority: 'optional',
            status: fb.hasRecaptchaSiteKey ? 'configured' : 'optional',
            configured: fb.hasRecaptchaSiteKey,
            verified: false,
            summary: fb.hasRecaptchaSiteKey
              ? 'reCAPTCHA site key detected.'
              : 'Not configured (optional). Enable before broad public production launch.',
            missingItems: fb.hasRecaptchaSiteKey ? [] : ['VITE_FIREBASE_APP_CHECK_SITE_KEY'],
            testable: false,
            guide: {
              whatNeedsConfig: 'reCAPTCHA v3 site key for Firebase App Check attestation.',
              whyNeeded: 'Reduces automated abuse against Auth, Firestore, and Cloud Functions.',
              dependentFeatures: ['Bot & Quota Protection'],
              requiredFields: ['VITE_FIREBASE_APP_CHECK_SITE_KEY', 'ENFORCE_APP_CHECK'],
              whereToObtain: 'Firebase Console → App Check → Register Web App with reCAPTCHA v3.',
              whereToEnter: 'Environment variable `VITE_FIREBASE_APP_CHECK_SITE_KEY`.',
              howToConfigure: ['Register your app in App Check.', 'Add the site key and rebuild the web app.'],
              howToTest: 'Check App Check metrics in Firebase Console.',
              expectedOutcome: 'Verified requests pass attestation; unverified traffic can be enforced.',
              buildOrDeployRequired: 'redeploy_app',
              docsUrl: 'https://firebase.google.com/docs/app-check',
            },
          }),
          withDiag({
            id: 'fb_fcm_rc',
            stageNumber: 3,
            stageKey: 'firebase',
            title: 'Analytics / Push Messaging (FCM)',
            category: 'Engagement',
            provider: 'Firebase Analytics / FCM',
            priority: 'optional',
            status: fb.hasMeasurementId ? 'configured' : 'optional',
            configured: fb.hasMeasurementId,
            verified: false,
            summary: fb.hasMeasurementId
              ? 'Firebase Analytics measurementId is set.'
              : 'Optional: measurementId empty. Push notifications require VAPID key / Android FCM build.',
            missingItems: fb.hasMeasurementId ? [] : ['measurementId (Analytics)'],
            testable: false,
            guide: {
              whatNeedsConfig: 'Optional Google Analytics measurement ID and FCM web push VAPID credentials.',
              whyNeeded: 'Enables event tracking and browser/mobile push alerts.',
              dependentFeatures: ['Push Notifications', 'Usage Analytics'],
              requiredFields: ['measurementId', 'FCM VAPID Key'],
              whereToObtain: 'Firebase Console → Project Settings → Cloud Messaging / Analytics.',
              whereToEnter: 'Firebase config / Notification settings.',
              howToConfigure: ['Enable Analytics in Firebase Console if desired.', 'Configure FCM when deploying mobile/PWA push.'],
              howToTest: 'Confirm live events in Firebase Analytics DebugView.',
              expectedOutcome: 'Optional telemetry and push delivery become active.',
              buildOrDeployRequired: 'redeploy_app',
              docsUrl: 'https://firebase.google.com/docs/cloud-messaging',
            },
          }),
        ]
      : [
          {
            id: 'fb_not_detected',
            stageNumber: 3,
            stageKey: 'firebase',
            title: 'Firebase Project Connection',
            category: 'Firebase Core',
            priority: 'optional',
            status: 'not_applicable',
            configured: false,
            verified: false,
            summary: 'No Firebase configuration detected in this project.',
            missingItems: [],
            testable: false,
            guide: {
              whatNeedsConfig: 'Firebase configuration (only needed if this project uses Firebase).',
              whyNeeded: 'Skipped automatically for non-Firebase backends.',
              dependentFeatures: [],
              requiredFields: [],
              whereToObtain: 'N/A',
              whereToEnter: 'N/A',
              howToConfigure: ['No action required unless migrating to Firebase.'],
              howToTest: 'N/A',
              expectedOutcome: 'Project continues using its detected backend.',
              buildOrDeployRequired: 'none',
            },
          },
        ];

    // STAGE 4: Database & Security Rules
    const stage4Checks: SetupCheckItem[] = [
      withDiag({
        id: 'db_rules',
        stageNumber: 4,
        stageKey: 'database_rules',
        title: 'Firestore Security Rules (Default-Deny Audit)',
        category: 'Database Security',
        provider: 'firestore.rules',
        priority: 'required',
        status: arch.hasFirestoreRules && rulesInfo.hasDefaultDeny ? 'configured' : 'needs_attention',
        configured: arch.hasFirestoreRules,
        verified: false,
        summary: arch.hasFirestoreRules
          ? `${rulesInfo.matchCount} match blocks detected · Default-deny fallback: ${rulesInfo.hasDefaultDeny ? 'YES' : 'MISSING'}.`
          : 'firestore.rules file missing.',
        missingItems: rulesInfo.hasDefaultDeny ? [] : ['Default-deny catch-all rule (`allow read, write: if false;`)'],
        testable: true,
        testKey: 'firestore_config',
        guide: {
          whatNeedsConfig: 'Hardened `firestore.rules` with RBAC admin claims and default-deny fallback.',
          whyNeeded: 'Prevents unauthorized users from reading private profiles or writing admin/payment collections.',
          dependentFeatures: ['All Firestore Collections', 'Admin RBAC', 'Payment Records', 'Audit Logs'],
          requiredFields: ['firestore.rules'],
          whereToObtain: 'Project root `/firestore.rules`.',
          whereToEnter: 'Review with preview before deploying via Firebase CLI or AI Studio deploy tools.',
          howToConfigure: [
            'Run `npm run lint:rules` to verify zero rule warnings.',
            'Review impacted collections before approving any rules update.',
            'Deploy only after confirming a recoverable backup.',
          ],
          howToTest: 'Click Test Connection and run `npm run test:rules` in development.',
          expectedOutcome: 'Unauthorized access is denied while valid user/admin operations succeed.',
          buildOrDeployRequired: 'redeploy_rules',
          docsUrl: 'https://firebase.google.com/docs/firestore/security/get-started',
        },
      }),
      withDiag({
        id: 'db_indexes_blueprint',
        stageNumber: 4,
        stageKey: 'database_rules',
        title: 'Firestore Composite Indexes & Schema Blueprint',
        category: 'Database Schema',
        provider: 'firestore.indexes.json / firebase-blueprint.json',
        priority: 'recommended',
        status: arch.hasFirestoreIndexes && arch.hasBlueprint ? 'configured' : 'needs_attention',
        configured: arch.hasFirestoreIndexes && arch.hasBlueprint,
        verified: false,
        summary: `${fb.firestoreIndexCount} indexes defined · Schema blueprint: ${arch.hasBlueprint ? 'Present' : 'Missing'}.`,
        missingItems: [
          ...(!arch.hasFirestoreIndexes ? ['firestore.indexes.json'] : []),
          ...(!arch.hasBlueprint ? ['firebase-blueprint.json'] : []),
        ],
        testable: false,
        adminTabTarget: 'system-controls',
        guide: {
          whatNeedsConfig: 'Composite index definitions and synchronized `firebase-blueprint.json` schema.',
          whyNeeded: 'Ensures sorted/filtered queries across users, research papers, and audit logs succeed without index errors.',
          dependentFeatures: ['Research Feed', 'Admin Audit Trail', 'Pharmacy Notes', 'Discovery AI'],
          requiredFields: ['firestore.indexes.json', 'firebase-blueprint.json'],
          whereToObtain: 'Maintained in repository root.',
          whereToEnter: 'Deploy indexes via `firebase deploy --only firestore:indexes`.',
          howToConfigure: ['Keep indexes synchronized with new Firestore queries.', 'Deploy additively without deleting existing indexes.'],
          howToTest: 'Run filtered list views inside Admin Content and Audit Logs.',
          expectedOutcome: 'Queries return cleanly without missing-index errors.',
          buildOrDeployRequired: 'redeploy_rules',
        },
      }),
      withDiag({
        id: 'db_backups',
        stageNumber: 4,
        stageKey: 'database_rules',
        title: 'Configuration Backup & Section Reset Readiness',
        category: 'Recovery',
        provider: 'SHA-256 JSON Snapshots',
        priority: 'recommended',
        status: adminState.backupsCount > 0 ? 'verified' : 'needs_attention',
        configured: adminState.backupsCount > 0,
        verified: adminState.backupsCount > 0,
        summary: `${adminState.backupsCount} master config backup snapshot(s) · ${adminState.versionsCount} version snapshots saved.`,
        missingItems: adminState.backupsCount > 0 ? [] : ['Create at least one manual SHA-256 baseline backup'],
        testable: false,
        masterSectionTarget: 'master-backups',
        guide: {
          whatNeedsConfig: 'Baseline recoverable backup before publishing major changes or database resets.',
          whyNeeded: 'Allows instant rollback if a setting or dataset reset causes unintended effects.',
          dependentFeatures: ['Disaster Recovery', 'Version Rollback', 'Database Reset Center'],
          requiredFields: ['Backup Label'],
          whereToObtain: 'Generated directly by the Master Admin Backup Center.',
          whereToEnter: 'Master Admin → Backup & Recovery.',
          howToConfigure: ['Click Create Backup and enter a label like "Pre-Launch Baseline".', 'Optionally download a copy offline.'],
          howToTest: 'Verify the new backup displays a valid SHA-256 checksum and file size.',
          expectedOutcome: 'Recoverable snapshot is stored and ready for one-click restore.',
          buildOrDeployRequired: 'none',
        },
      }),
    ];

    // STAGE 5: Authentication & Admin Owner Setup
    const protectedOwner = pub.adminRoles.some((r) => r.id === 'master_admin' && r.isSystemProtected);
    const stage5Checks: SetupCheckItem[] = [
      withDiag({
        id: 'auth_owner_role',
        stageNumber: 5,
        stageKey: 'auth_owner',
        title: 'Protected Master Admin / Owner Role',
        category: 'RBAC',
        provider: 'Master Admin Role Guard',
        priority: 'required',
        status: protectedOwner ? 'verified' : 'needs_attention',
        configured: protectedOwner,
        verified: protectedOwner,
        summary: protectedOwner
          ? `Master Admin role is locked & protected (${pub.adminRoles.length} total roles configured).`
          : 'Protected Master Admin role missing!',
        missingItems: protectedOwner ? [] : ['Restore protected master_admin role'],
        testable: false,
        masterSectionTarget: 'master-roles',
        guide: {
          whatNeedsConfig: 'System-protected Master Admin / Owner role and existing admin accounts.',
          whyNeeded: 'Prevents ordinary admins from deleting the owner role or escalating their own privileges.',
          dependentFeatures: ['Admin Panel Security', 'Custom Roles', 'Master Publishing'],
          requiredFields: ['master_admin protected flag'],
          whereToObtain: 'Built into RxScholar security architecture.',
          whereToEnter: 'Master Admin → Custom Admin Roles.',
          howToConfigure: ['Verify existing admins retain their permissions.', 'Create scoped roles (Finance, Content, Support) as needed.'],
          howToTest: 'Attempt to remove master_admin in draft — system blocks it automatically.',
          expectedOutcome: 'Owner privileges remain protected server-side.',
          buildOrDeployRequired: 'none',
        },
      }),
      withDiag({
        id: 'auth_bootstrap_secret',
        stageNumber: 5,
        stageKey: 'auth_owner',
        title: 'Firebase Admin Bootstrap & Secret Override',
        category: 'Owner Credentials',
        provider: 'Admin Auth Engine',
        priority: 'recommended',
        status: arch.envPresence.ADMIN_BOOTSTRAP_SECRET || arch.envPresence.ADMIN_INITIAL_PASSWORD ? 'configured' : 'needs_credential',
        configured: arch.envPresence.ADMIN_BOOTSTRAP_SECRET || arch.envPresence.ADMIN_INITIAL_PASSWORD,
        verified: false,
        summary: arch.envPresence.ADMIN_BOOTSTRAP_SECRET
          ? 'ADMIN_BOOTSTRAP_SECRET is configured for one-time Firebase Super Admin claim setup.'
          : 'Express Admin Console is active; set ADMIN_BOOTSTRAP_SECRET in Firebase Secret Manager to promote a Firebase Super Admin for direct Firestore writes.',
        missingItems: [
          ...(!arch.envPresence.ADMIN_BOOTSTRAP_SECRET ? ['ADMIN_BOOTSTRAP_SECRET'] : []),
          ...(!arch.envPresence.ADMIN_INITIAL_PASSWORD ? ['ADMIN_INITIAL_PASSWORD (recommended production override)'] : []),
        ],
        testable: false,
        adminTabTarget: 'accounts',
        guide: {
          whatNeedsConfig: 'Production admin secret overrides & one-time Firebase Super Admin bootstrap.',
          whyNeeded: 'Required to sign in as a Firebase Admin and push resets/edits directly to Firestore under security rules.',
          dependentFeatures: ['Direct Firestore Admin Writes', 'Firebase Admin Accounts', '2FA / MFA'],
          requiredFields: ['ADMIN_BOOTSTRAP_SECRET', 'ADMIN_BOOTSTRAP_EMAIL (optional)'],
          whereToObtain: 'Generate a strong random passphrase; store in Secret Manager.',
          whereToEnter: 'Firebase Secret Manager + Admin Login → Firebase Admin tab → First-Time Setup.',
          howToConfigure: [
            'Keep existing Express Console credentials working.',
            'Deploy Cloud Functions with `ADMIN_BOOTSTRAP_SECRET`.',
            'Run one-time bootstrap with your owner Firebase email.',
          ],
          howToTest: 'Sign in via Firebase Admin tab and check for green Cloud Sync Active banner in Database Reset Center.',
          expectedOutcome: 'Owner has verified Firebase Admin claims and locked bootstrap.',
          buildOrDeployRequired: 'redeploy_functions',
        },
      }),
    ];

    // STAGE 6: API Credentials & Integrations
    const stage6Checks: SetupCheckItem[] = [
      withDiag({
        id: 'api_gemini',
        stageNumber: 6,
        stageKey: 'integrations',
        title: 'Gemini AI Provider (Primary AI Engine)',
        category: 'AI Providers',
        provider: 'Google Gemini (@google/genai)',
        priority: 'required',
        status: geminiOk ? 'configured' : 'needs_credential',
        configured: geminiOk,
        verified: false,
        summary: geminiOk
          ? `Active server-side key detected · Default model: ${pub.aiConfig.defaultModel}.`
          : 'GEMINI_API_KEY missing in runtime environment and integrations vault.',
        missingItems: geminiOk ? [] : ['GEMINI_API_KEY'],
        testable: true,
        testKey: 'gemini_ai',
        masterSectionTarget: 'master-ai-prompts',
        adminTabTarget: 'ai-control-center',
        guide: {
          whatNeedsConfig: 'Server-side `GEMINI_API_KEY` (never exposed to browser client).',
          whyNeeded: 'Powers AI Drug Discovery Agent, Pharmacy Notes AI, Writing Studio, AI Detector, and Literature synthesis.',
          dependentFeatures: ['Discovery AI', 'AI Content Generator', 'Writing Studio AI', 'Presentation AI'],
          requiredFields: ['GEMINI_API_KEY'],
          whereToObtain: 'Google AI Studio API Keys or AI Studio Secrets panel.',
          whereToEnter: 'AI Studio Settings → Secrets OR Admin → API Vault (Gemini).',
          howToConfigure: ['Store the key in server-side Secrets.', 'Pick your default & backup model in AI Models & Prompts.'],
          howToTest: 'Click Test Connection to confirm server-side availability.',
          expectedOutcome: 'AI studios respond with live model outputs and enforce configured quotas.',
          buildOrDeployRequired: 'none',
          docsUrl: 'https://aistudio.google.com/app/apikey',
        },
      }),
      withDiag({
        id: 'api_scientific',
        stageNumber: 6,
        stageKey: 'integrations',
        title: 'Scientific Data APIs (PubMed, Crossref, OpenAlex, PubChem)',
        category: 'External Data APIs',
        provider: 'NCBI / Crossref / OpenAlex / PubChem',
        priority: 'recommended',
        status: 'configured',
        configured: true,
        verified: false,
        summary: `Public scientific APIs work out of the box. Optional rate-limit keys: NCBI=${arch.envPresence.NCBI_API_KEY ? 'set' : 'public'}, OpenAlex=${arch.envPresence.OPENALEX_API_KEY ? 'set' : 'public'}.`,
        missingItems: [],
        testable: true,
        testKey: 'scientific_apis',
        adminTabTarget: 'api-integrations',
        guide: {
          whatNeedsConfig: 'Optional NCBI_API_KEY and OPENALEX_API_KEY for higher rate limits.',
          whyNeeded: 'Accelerates live literature search, DOI verification, and compound property lookup.',
          dependentFeatures: ['PubMed Research', 'Literature Center', 'Compound Intelligence', 'Discovery AI'],
          requiredFields: ['NCBI_API_KEY (optional)', 'OPENALEX_API_KEY (optional)'],
          whereToObtain: 'NCBI Account Settings / OpenAlex API Portal.',
          whereToEnter: 'Admin → API Vault or server environment secrets.',
          howToConfigure: ['Public rate limits work immediately; add keys only when scaling volume.'],
          howToTest: 'Click Test Connection to verify live reachability of PubMed & Crossref.',
          expectedOutcome: 'Live HTTPS ping returns HTTP 200.',
          buildOrDeployRequired: 'none',
        },
      }),
      ...integrationsList
        .filter((i) => i.isEnabled && i.requiresApiKey && !i.hasApiKey && i.connectionStatus !== 'connected')
        .slice(0, 6)
        .map((integ: any): SetupCheckItem => ({
          id: `integ_${integ.id}`,
          stageNumber: 6,
          stageKey: 'integrations',
          title: `${integ.displayName || integ.integrationName || integ.id}`,
          category: String(integ.category || 'Integration'),
          provider: integ.provider || integ.id,
          priority: 'optional',
          status: 'needs_credential',
          configured: false,
          verified: false,
          summary: `Enabled integration missing API credential in encrypted vault.`,
          missingItems: ['API key / secret credential'],
          testable: true,
          testKey: `integration:${integ.id}`,
          adminTabTarget: 'api-integrations',
          guide: {
            whatNeedsConfig: `Credentials for ${integ.displayName || integ.id}.`,
            whyNeeded: integ.description || 'Enables this configured third-party provider.',
            dependentFeatures: [String(integ.category || 'External Integrations')],
            requiredFields: ['API Key / Secret (stored encrypted server-side)'],
            whereToObtain: `${integ.provider || integ.displayName} developer dashboard.`,
            whereToEnter: 'Admin → API Vault.',
            howToConfigure: ['Open API Vault.', 'Enter masked secret fields.', 'Click Test Connection.'],
            howToTest: 'Use the Test button inside API Vault.',
            expectedOutcome: 'Status turns Connected and masked secret displays only last 4 chars.',
            buildOrDeployRequired: 'none',
          },
        })),
    ];

    // STAGE 7: Payment Configuration
    const pm = arch.paymentSummary;
    const stage7Checks: SetupCheckItem[] = [
      withDiag({
        id: 'pay_gateway',
        stageNumber: 7,
        stageKey: 'payments',
        title: 'Payment Gateway & Webhook Verification',
        category: 'Payments',
        provider: pm.provider,
        priority: 'recommended',
        status: pm.hasPublicKey && pm.hasSecretKey && pm.hasWebhookSecret
          ? 'configured'
          : pm.hasPublicKey || pm.hasSecretKey
          ? 'needs_attention'
          : 'needs_credential',
        configured: Boolean(pm.hasPublicKey && pm.hasSecretKey),
        verified: false,
        summary: `Mode: ${pm.environment.toUpperCase()} · Key ID: ${pm.hasPublicKey ? 'set' : 'missing'} · Secret: ${pm.hasSecretKey ? 'set' : 'missing'} · Webhook Secret: ${pm.hasWebhookSecret ? 'set' : 'missing'}.`,
        missingItems: [
          ...(!pm.hasPublicKey ? ['RAZORPAY_KEY_ID / STRIPE_PUBLIC_KEY'] : []),
          ...(!pm.hasSecretKey ? ['RAZORPAY_KEY_SECRET / STRIPE_SECRET_KEY'] : []),
          ...(!pm.hasWebhookSecret ? ['RAZORPAY_WEBHOOK_SECRET'] : []),
        ],
        testable: true,
        testKey: 'payments',
        adminTabTarget: 'payments',
        guide: {
          whatNeedsConfig: 'Merchant Key ID, server-side Key Secret, and Webhook Secret for server-verified entitlements.',
          whyNeeded: 'Ensures premium access is granted ONLY after HMAC-verified server payment confirmation (never frontend-only).',
          dependentFeatures: ['Subscriptions', 'Paid Studios', 'Invoice Ledger', 'Refund Controls'],
          requiredFields: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET', 'RAZORPAY_ENVIRONMENT'],
          whereToObtain: 'Razorpay Dashboard → Settings → API Keys & Webhooks (use rzp_test_ first).',
          whereToEnter: 'Server Secrets panel & Admin → Payments.',
          howToConfigure: [
            'Start in test mode (`RAZORPAY_ENVIRONMENT=test`).',
            'Configure webhook pointing to `<APP_URL>/api/payments/webhook`.',
            'Run a test payment and verify webhook signature + duplicate prevention.',
          ],
          howToTest: 'Click Test Connection and place a Razorpay test-mode order.',
          expectedOutcome: 'Server records verified transaction and grants entitlement cleanly.',
          buildOrDeployRequired: 'none',
          docsUrl: 'https://razorpay.com/docs/webhooks/',
        },
      }),
    ];

    // STAGE 8: Website & Domain Configuration
    const stage8Checks: SetupCheckItem[] = [
      withDiag({
        id: 'web_domain',
        stageNumber: 8,
        stageKey: 'website_domain',
        title: 'Production URL, HTTPS & OAuth Callback Domains',
        category: 'Website & Domain',
        provider: arch.hostingProvider,
        priority: 'required',
        status: arch.isHttps ? 'configured' : 'external_action_required',
        configured: Boolean(arch.appUrl),
        verified: false,
        summary: `${arch.hostingProvider} · ${maskUrl(arch.appUrl)} (${arch.isHttps ? 'HTTPS active' : 'HTTP dev only'}).`,
        missingItems: arch.isHttps ? [] : ['HTTPS production domain (APP_URL)'],
        testable: true,
        testKey: 'domain_https',
        guide: {
          whatNeedsConfig: 'Production HTTPS domain, DNS records, Firebase Authorized Domains, and OAuth callback URLs.',
          whyNeeded: 'HTTPS is mandatory for secure cookies, OAuth popups, payment webhooks, and PWA features.',
          dependentFeatures: ['Google Sign-In', 'Payment Webhooks', 'SSL Security', 'Deep Links'],
          requiredFields: ['APP_URL', 'Custom Domain DNS (if applicable)', 'Firebase Authorized Domain'],
          whereToObtain: 'Your hosting/Cloud Run console and DNS registrar.',
          whereToEnter: 'Hosting dashboard + Firebase Console → Authentication → Authorized Domains.',
          howToConfigure: [
            'Verify `APP_URL` uses `https://` in production.',
            'Add the exact hostname to Firebase Authorized Domains.',
            'Update webhook callback URLs to the production HTTPS domain.',
          ],
          howToTest: 'Click Test Connection to check APP_URL scheme and hostname format.',
          expectedOutcome: 'HTTPS endpoint reachable without mixed-content or OAuth redirect errors.',
          buildOrDeployRequired: 'external_dns',
        },
      }),
    ];

    // STAGE 9: Android Application Configuration
    const stage9Checks: SetupCheckItem[] = arch.hasAndroidProject
      ? [
          {
            id: 'android_native_detected',
            stageNumber: 9,
            stageKey: 'android',
            title: 'Native Android Project Detected',
            category: 'Android App',
            priority: 'recommended',
            status: 'build_required',
            configured: false,
            verified: false,
            summary: 'Native Android directory found — verify package ID, signing, google-services.json, and FCM before release build.',
            missingItems: ['Release signing verification', 'FCM / App Links check'],
            testable: false,
            masterSectionTarget: 'master-capabilities',
            guide: {
              whatNeedsConfig: 'Android applicationId, `google-services.json`, SHA-1/SHA-256 fingerprints, and release keystore.',
              whyNeeded: 'Native permissions, icons, and compiled code require an Android build (cannot be changed remotely).',
              dependentFeatures: ['Android Sign-In', 'Push Notifications', 'Deep Links'],
              requiredFields: ['packageName', 'SHA-1', 'SHA-256', 'google-services.json'],
              whereToObtain: 'Firebase Console → Project Settings → Android App & Android Studio.',
              whereToEnter: 'Native project files (`android/app/`) — tracked in Capability Tracker.',
              howToConfigure: ['Add fingerprints in Firebase Console.', 'Rebuild APK/AAB for native manifest edits.'],
              howToTest: 'Install release build on a device and verify config fetch.',
              expectedOutcome: 'Android client syncs remote config and reports heartbeats to Sync Monitor.',
              buildOrDeployRequired: 'new_android_build',
            },
          },
        ]
      : [
          {
            id: 'android_not_present',
            stageNumber: 9,
            stageKey: 'android',
            title: 'Native Android App (Not Present in This Repo)',
            category: 'Android App',
            priority: 'optional',
            status: 'not_applicable',
            configured: false,
            verified: false,
            summary: 'This project is currently a responsive Web/Mobile-Web app. No native `android/` project was detected.',
            missingItems: [],
            testable: false,
            masterSectionTarget: 'master-capabilities',
            guide: {
              whatNeedsConfig: 'Not required unless packaging RxScholar as a native Android APK/AAB (e.g., Capacitor or Kotlin/Compose).',
              whyNeeded: 'Setup Wizard skips native Android requirements automatically when no Android source exists.',
              dependentFeatures: ['Planned Native Android Companion'],
              requiredFields: ['Tracked in Master Admin → Capability Tracker'],
              whereToObtain: 'N/A until Android companion repo is added.',
              whereToEnter: 'Master Admin → Capability Tracker.',
              howToConfigure: ['Use responsive mobile web today.', 'When building native Android, call `/api/platform/config` and `/api/platform/sync-ack`.'],
              howToTest: 'N/A',
              expectedOutcome: 'Zero unnecessary Android setup blockers.',
              buildOrDeployRequired: 'none',
            },
          },
        ];

    // STAGE 10: Email, SMS & Communication Services
    const enabledChannels = pub.notifications.channels.filter((c) => c.enabled);
    const hasEmailProvider = arch.envPresence.EMAIL_PROVIDER_API_KEY;
    const stage10Checks: SetupCheckItem[] = [
      withDiag({
        id: 'comms_in_app',
        stageNumber: 10,
        stageKey: 'communications',
        title: 'In-App Notifications & Broadcast Banners',
        category: 'Communications',
        provider: 'RxScholar Built-In',
        priority: 'required',
        status: 'verified',
        configured: true,
        verified: true,
        summary: `${enabledChannels.length} channel(s) enabled · ${pub.notifications.templates.length} editable templates ready.`,
        missingItems: [],
        testable: false,
        masterSectionTarget: 'master-safety',
        guide: {
          whatNeedsConfig: 'Sender name/email, notification templates, and broadcast announcement banners.',
          whyNeeded: 'In-app alerts and maintenance banners work immediately without external SMS/WhatsApp costs.',
          dependentFeatures: ['Broadcast Banner', 'Workflow Notifications', 'Safety Alerts'],
          requiredFields: ['senderName', 'senderEmail', 'templates'],
          whereToObtain: 'Built-in.',
          whereToEnter: 'Master Admin → Safety & Comms Services.',
          howToConfigure: ['Customize notification templates.', 'Enable external Email/SMS/WhatsApp providers only when credentials are ready.'],
          howToTest: 'Enable a test broadcast banner and verify it renders immediately.',
          expectedOutcome: 'Active users see styled announcements instantly.',
          buildOrDeployRequired: 'none',
        },
      }),
      withDiag({
        id: 'comms_email_sms',
        stageNumber: 10,
        stageKey: 'communications',
        title: 'External Email / SMS / WhatsApp Providers',
        category: 'Communications',
        provider: 'Transactional Email / Twilio / WhatsApp Cloud',
        priority: 'optional',
        status: hasEmailProvider ? 'configured' : 'needs_credential',
        configured: hasEmailProvider,
        verified: false,
        summary: hasEmailProvider
          ? 'EMAIL_PROVIDER_API_KEY detected. Verify SPF/DKIM/DMARC records in your DNS provider.'
          : 'Optional: External email/SMS/WhatsApp credentials not configured (templates saved locally; no fake messages sent).',
        missingItems: hasEmailProvider ? [] : ['EMAIL_PROVIDER_API_KEY'],
        testable: false,
        masterSectionTarget: 'master-safety',
        adminTabTarget: 'api-integrations',
        guide: {
          whatNeedsConfig: 'Provider API key, verified sender domain, and SPF/DKIM/DMARC DNS records.',
          whyNeeded: 'Required to send real emails, SMS OTPs, or WhatsApp safety alerts outside the browser.',
          dependentFeatures: ['Transactional Emails', 'SMS Alerts', 'WhatsApp Dispatch'],
          requiredFields: ['EMAIL_PROVIDER_API_KEY', 'Verified Sender Email', 'SPF/DKIM/DMARC DNS'],
          whereToObtain: 'Resend / SendGrid / Brevo / Twilio / Meta WhatsApp Business dashboard.',
          whereToEnter: 'Server Secrets (`EMAIL_PROVIDER_API_KEY`) & API Vault.',
          howToConfigure: ['Add your verified domain.', 'Publish SPF, DKIM, and DMARC TXT records.', 'Test ONLY to your own admin address.'],
          howToTest: 'Send a controlled test delivery to the admin account only.',
          expectedOutcome: 'External provider accepts delivery with passing domain authentication.',
          buildOrDeployRequired: 'external_action_required' as any,
        },
      }),
    ];

    // STAGE 11: Storage & File Management
    const stage11Checks: SetupCheckItem[] = [
      withDiag({
        id: 'storage_config',
        stageNumber: 11,
        stageKey: 'storage',
        title: 'Cloud Storage Bucket & File Restrictions',
        category: 'Storage',
        provider: arch.storageProvider,
        priority: 'recommended',
        status: arch.hasStorageRules && storageInfo.hasDefaultDeny && storageInfo.hasSizeChecks ? 'configured' : 'needs_attention',
        configured: Boolean(arch.hasStorageRules && fb.storageBucket),
        verified: false,
        summary: `${storageInfo.pathCount} path policies · File size guards: ${storageInfo.hasSizeChecks ? 'Active' : 'Missing'} · Default-deny: ${storageInfo.hasDefaultDeny ? 'Active' : 'Missing'}.`,
        missingItems: [
          ...(!storageInfo.hasSizeChecks ? ['File size limit rules'] : []),
          ...(!storageInfo.hasDefaultDeny ? ['Default-deny catch-all rule'] : []),
        ],
        testable: true,
        testKey: 'storage_rules',
        guide: {
          whatNeedsConfig: 'Storage bucket activation, MIME allowlists, and max MB size restrictions.',
          whyNeeded: 'Protects storage quotas and prevents unsafe file uploads.',
          dependentFeatures: ['Avatars', 'Writing Studio', '3D Equipment Models', 'PV Attachments'],
          requiredFields: ['storageBucket', 'storage.rules'],
          whereToObtain: 'Firebase Console → Storage.',
          whereToEnter: 'Project file `/storage.rules`.',
          howToConfigure: ['Confirm Cloud Storage is enabled in Firebase Console.', 'Deploy hardened `storage.rules`.'],
          howToTest: 'Click Test Connection to audit rule syntax & default-deny protection.',
          expectedOutcome: 'Authorized uploads work within size & MIME limits.',
          buildOrDeployRequired: 'redeploy_rules',
        },
      }),
    ];

    // STAGE 12: Analytics & Monitoring
    const stage12Checks: SetupCheckItem[] = [
      withDiag({
        id: 'monitor_runtime',
        stageNumber: 12,
        stageKey: 'monitoring',
        title: 'Live Runtime Telemetry, Sync Monitor & Audit Logs',
        category: 'Monitoring',
        provider: 'RxScholar Master Admin',
        priority: 'required',
        status: 'verified',
        configured: true,
        verified: true,
        summary: `Audit logs: ${adminState.versionsCount} config version(s) · Active memory monitoring & client sync heartbeat endpoint live.`,
        missingItems: [],
        testable: true,
        testKey: 'backend_api',
        masterSectionTarget: 'master-monitoring',
        guide: {
          whatNeedsConfig: 'Built-in runtime telemetry, config sync tracking, and optional GA4 measurement ID.',
          whyNeeded: 'Shows backend uptime, memory, config versions, and client synchronization health in real time.',
          dependentFeatures: ['Live Monitoring', 'Propagation Sync Monitor', 'Audit Trail'],
          requiredFields: ['None (built-in)'],
          whereToObtain: 'Included in Master Admin Control Center.',
          whereToEnter: 'Master Admin → Live Monitoring & Audit / Propagation & Sync Monitor.',
          howToConfigure: ['Visit Live Monitoring regularly to inspect memory, integrations, and errors.'],
          howToTest: 'Click Test Connection to record a fresh latency measurement.',
          expectedOutcome: 'Telemetry updates live with zero console errors.',
          buildOrDeployRequired: 'none',
        },
      }),
    ];

    // STAGE 13: Privacy, Security & Legal
    const stage13Checks: SetupCheckItem[] = [
      withDiag({
        id: 'legal_docs',
        stageNumber: 13,
        stageKey: 'security_legal',
        title: 'Privacy Policy, Terms & Medical/Research Disclaimer',
        category: 'Legal & Privacy',
        provider: 'Visual Page Builder & CMS',
        priority: 'recommended',
        status: privacyPublished && termsPublished && disclaimerPublished ? 'configured' : 'needs_attention',
        configured: privacyPublished && termsPublished && disclaimerPublished,
        verified: false,
        summary: `Privacy: ${privacyPublished ? 'Published' : 'Missing'} · Terms: ${termsPublished ? 'Published' : 'Missing'} · Disclaimer: ${disclaimerPublished ? 'Published' : 'Missing'}.`,
        missingItems: [
          ...(!privacyPublished ? ['Publish Privacy Policy content block'] : []),
          ...(!termsPublished ? ['Publish Terms & Conditions content block'] : []),
          ...(!disclaimerPublished ? ['Publish Disclaimer content block'] : []),
        ],
        testable: true,
        testKey: 'privacy_legal',
        masterSectionTarget: 'master-pages',
        guide: {
          whatNeedsConfig: 'Published legal/privacy policies, data retention text, and contact email.',
          whyNeeded: 'Informs users clearly about educational/research scope, data handling, and deletion requests.',
          dependentFeatures: ['Footer Legal Links', 'User Trust', 'Payment Gateway Compliance'],
          requiredFields: ['privacy', 'terms', 'disclaimer'],
          whereToObtain: 'Reviewed by your organization or legal advisor.',
          whereToEnter: 'Master Admin → Visual Page Builder & CMS → Legal & Info Content Blocks.',
          howToConfigure: ['Review each content block.', 'Set status to Published.', 'Click Publish Changes.'],
          howToTest: 'Click Test Connection and open each legal page from the footer.',
          expectedOutcome: 'Note: filling in forms does not constitute legal compliance certification — review with counsel before public launch.',
          buildOrDeployRequired: 'none',
        },
      }),
      withDiag({
        id: 'sec_audit_baseline',
        stageNumber: 13,
        stageKey: 'security_legal',
        title: 'Security Baseline (Masked Secrets, RBAC, Rules, Audit)',
        category: 'Security',
        provider: 'RxScholar Security Engine',
        priority: 'required',
        status: protectedOwner && arch.hasFirestoreRules && rulesInfo.hasDefaultDeny ? 'verified' : 'needs_attention',
        configured: protectedOwner && arch.hasFirestoreRules,
        verified: protectedOwner && arch.hasFirestoreRules && rulesInfo.hasDefaultDeny,
        summary: 'Server-side permission middleware, credential masking, default-deny rules, and protected Master Admin role active.',
        missingItems: [],
        testable: true,
        testKey: 'security_audit',
        adminTabTarget: 'security-logs',
        guide: {
          whatNeedsConfig: 'Verify admin MFA, rate limiting, secret rotation, and regular security log review.',
          whyNeeded: 'Prevents credential leaks and unauthorized configuration publishing.',
          dependentFeatures: ['All Admin Routes', 'Secrets Vault', 'Audit Logs'],
          requiredFields: ['Admin MFA (recommended)', 'Secret Rotation Schedule'],
          whereToObtain: 'Admin → Security Logs & Admin Accounts.',
          whereToEnter: 'Admin → Admin Accounts & 2FA.',
          howToConfigure: ['Enable 2FA on admin accounts.', 'Rotate any secret exposed in development before launch.'],
          howToTest: 'Click Test Connection to run the live security baseline audit.',
          expectedOutcome: 'All automated security baseline checks pass.',
          buildOrDeployRequired: 'none',
        },
      }),
    ];

    // Normalize comms_email_sms guide buildOrDeployRequired type
    const emailCheck = stage10Checks.find((c) => c.id === 'comms_email_sms');
    if (emailCheck) {
      emailCheck.guide.buildOrDeployRequired = 'external_dns';
    }

    const stagesRaw: Array<{
      stageNumber: number;
      key: string;
      title: string;
      shortTitle: string;
      description: string;
      applicable: boolean;
      checks: SetupCheckItem[];
    }> = [
      { stageNumber: 1, key: 'project_info', title: 'Project Information', shortTitle: 'Project Info', description: 'App/website identity, environment, support contact, and legal URLs.', applicable: true, checks: stage1Checks },
      { stageNumber: 2, key: 'backend', title: 'Backend Connection', shortTitle: 'Backend', description: 'Express API runtime, persisted config store, and vault encryption key.', applicable: true, checks: stage2Checks },
      { stageNumber: 3, key: 'firebase', title: 'Firebase & Google Services', shortTitle: 'Firebase', description: 'Project config, Auth, named Firestore DB, Functions v2, Storage, App Check, FCM.', applicable: arch.hasFirebaseConfig, checks: stage3Checks },
      { stageNumber: 4, key: 'database_rules', title: 'Database & Security Rules', shortTitle: 'DB & Rules', description: 'Firestore rules audit, composite indexes, schema blueprint, and backups.', applicable: true, checks: stage4Checks },
      { stageNumber: 5, key: 'auth_owner', title: 'Authentication & Admin Owner', shortTitle: 'Admin Auth', description: 'Protected owner role, Firebase Admin bootstrap, and admin access security.', applicable: true, checks: stage5Checks },
      { stageNumber: 6, key: 'integrations', title: 'API Credentials & Integrations', shortTitle: 'APIs', description: 'AI providers, scientific databases, and encrypted third-party API vault.', applicable: true, checks: stage6Checks },
      { stageNumber: 7, key: 'payments', title: 'Payment Configuration', shortTitle: 'Payments', description: 'Gateway keys, test/live mode, webhook secret, and server-side verification.', applicable: arch.paymentSummary.applicable, checks: stage7Checks },
      { stageNumber: 8, key: 'website_domain', title: 'Website & Domain Configuration', shortTitle: 'Domain', description: 'HTTPS URL, hosting provider, OAuth authorized domains, and webhook callbacks.', applicable: true, checks: stage8Checks },
      { stageNumber: 9, key: 'android', title: 'Android Application Configuration', shortTitle: 'Android', description: 'Native Android detection, signing, FCM, and build requirement separation.', applicable: arch.hasAndroidProject, checks: stage9Checks },
      { stageNumber: 10, key: 'communications', title: 'Email, SMS & Communications', shortTitle: 'Comms', description: 'In-app alerts, broadcast banners, email/SMS/WhatsApp credentials, SPF/DKIM/DMARC.', applicable: true, checks: stage10Checks },
      { stageNumber: 11, key: 'storage', title: 'Storage & File Management', shortTitle: 'Storage', description: 'Cloud bucket, MIME allowlists, size limits, and default-deny policies.', applicable: true, checks: stage11Checks },
      { stageNumber: 12, key: 'monitoring', title: 'Analytics & Monitoring', shortTitle: 'Monitoring', description: 'Runtime health, sync monitor heartbeats, audit logs, and optional GA4.', applicable: true, checks: stage12Checks },
      { stageNumber: 13, key: 'security_legal', title: 'Privacy, Security & Legal', shortTitle: 'Security & Legal', description: 'Privacy policy, terms, disclaimer, RBAC baseline, and credential masking.', applicable: true, checks: stage13Checks },
    ];

    const stages: SetupStageSummary[] = stagesRaw.map((s) => {
      const reqChecks = s.checks.filter((c) => c.priority === 'required' && c.status !== 'not_applicable');
      return {
        ...s,
        status: computeStageStatus(s.checks, s.applicable),
        completionPct: computePct(s.checks),
        requiredCount: reqChecks.length,
        requiredDoneCount: reqChecks.filter((c) => isDoneStatus(c.status)).length,
        totalChecks: s.checks.length,
        doneChecks: s.checks.filter((c) => isDoneStatus(c.status)).length,
      };
    });

    // Stage 14: Final Review Meta-Stage
    const allChecks = stages.flatMap((s) => s.checks);
    const requiredChecks = allChecks.filter((c) => c.priority === 'required' && c.status !== 'not_applicable');
    const recommendedChecks = allChecks.filter((c) => c.priority === 'recommended' && c.status !== 'not_applicable');
    const optionalChecks = allChecks.filter((c) => c.priority === 'optional' && c.status !== 'not_applicable');

    const blockers = requiredChecks
      .filter((c) => !isDoneStatus(c.status))
      .map((c) => `${c.title} (Stage ${c.stageNumber}): ${c.missingItems[0] || c.status.replace(/_/g, ' ')}`);

    const warnings = recommendedChecks
      .filter((c) => !isDoneStatus(c.status))
      .map((c) => `${c.title} (Stage ${c.stageNumber}): ${c.missingItems[0] || c.status.replace(/_/g, ' ')}`);

    stages.push({
      stageNumber: 14,
      key: 'final_review',
      title: 'Final Setup Review & Activation',
      shortTitle: 'Final Review',
      description: 'Preview all configurations, run live tests, validate blockers, and complete initial setup.',
      applicable: true,
      status: blockers.length === 0 ? (setupState.initialSetupCompleted ? 'verified' : 'configured') : 'needs_attention',
      completionPct: blockers.length === 0 ? 100 : Math.max(0, Math.round((requiredChecks.filter((c) => isDoneStatus(c.status)).length / Math.max(1, requiredChecks.length)) * 100)),
      requiredCount: requiredChecks.length,
      requiredDoneCount: requiredChecks.filter((c) => isDoneStatus(c.status)).length,
      totalChecks: allChecks.length,
      doneChecks: allChecks.filter((c) => isDoneStatus(c.status)).length,
      checks: [],
    });

    const overallCompletionPct = computePct(allChecks);

    const pickStatus = (id: string): SetupItemStatus =>
      allChecks.find((c) => c.id === id)?.status || 'optional';

    const healthTiles: SetupHealthTile[] = [
      { key: 'backend', label: 'Backend', status: pickStatus('backend_express'), detail: 'Express + Master Store', stageNumber: 2, testKey: 'backend_api', masterSectionTarget: 'master-monitoring' },
      { key: 'auth', label: 'Authentication', status: pickStatus('fb_auth'), detail: arch.hasFirebaseConfig ? 'Firebase Auth + Console' : 'Express Console', stageNumber: 3, testKey: 'firebase_auth', adminTabTarget: 'accounts' },
      { key: 'database', label: 'Database', status: pickStatus('fb_firestore'), detail: arch.hasFirebaseConfig ? 'Named Firestore DB' : 'Local Store', stageNumber: 4, testKey: 'firestore_config', adminTabTarget: 'system-controls' },
      { key: 'storage', label: 'Storage', status: pickStatus('storage_config'), detail: arch.hasStorageRules ? 'Storage Rules Present' : 'Local', stageNumber: 11, testKey: 'storage_rules' },
      { key: 'payments', label: 'Payments', status: pickStatus('pay_gateway'), detail: `Razorpay (${arch.paymentSummary.environment})`, stageNumber: 7, testKey: 'payments', adminTabTarget: 'payments' },
      { key: 'comms', label: 'Email / Alerts', status: pickStatus('comms_email_sms'), detail: arch.envPresence.EMAIL_PROVIDER_API_KEY ? 'Provider Set' : 'In-App Ready', stageNumber: 10, masterSectionTarget: 'master-safety' },
      { key: 'ai', label: 'Gemini AI', status: pickStatus('api_gemini'), detail: geminiOk ? 'Server Key Set' : 'Missing Key', stageNumber: 6, testKey: 'gemini_ai', masterSectionTarget: 'master-ai-prompts' },
      { key: 'domain', label: 'Website Domain', status: pickStatus('web_domain'), detail: arch.isHttps ? 'HTTPS Active' : 'HTTP Local', stageNumber: 8, testKey: 'domain_https' },
      { key: 'functions', label: 'Cloud Functions', status: pickStatus('fb_functions'), detail: `${fb.cloudFunctionsCount} exported`, stageNumber: 3, testKey: 'cloud_functions' },
      { key: 'android', label: 'Android App', status: arch.hasAndroidProject ? 'build_required' : 'not_applicable', detail: arch.hasAndroidProject ? 'Build Required' : 'Web / Mobile Web', stageNumber: 9, masterSectionTarget: 'master-capabilities' },
    ];

    MasterAdminRepository.recordSetupScanTimestamp();

    return {
      scannedAt: new Date().toISOString(),
      architecture: arch,
      overallCompletionPct,
      requiredTotal: requiredChecks.length,
      requiredCompleted: requiredChecks.filter((c) => isDoneStatus(c.status)).length,
      recommendedTotal: recommendedChecks.length,
      recommendedCompleted: recommendedChecks.filter((c) => isDoneStatus(c.status)).length,
      optionalTotal: optionalChecks.length,
      externalActionCount: allChecks.filter((c) => c.status === 'external_action_required').length,
      buildRequiredCount: allChecks.filter((c) => c.status === 'build_required').length,
      deploymentRequiredCount: allChecks.filter((c) => c.status === 'deployment_required').length,
      needsCredentialCount: allChecks.filter((c) => c.status === 'needs_credential').length,
      healthTiles,
      stages,
      initialSetupState: setupState,
      readinessChecks: {
        canCompleteInitialSetup: blockers.length === 0,
        blockers,
        warnings,
      },
    };
  }

  /**
   * Executes a real, safe, non-destructive diagnostic check for a given testKey.
   * Uses fixed allowlisted scientific URLs only (zero user-supplied URL fetching).
   */
  public async runDiagnosticTest(testKey: string, actor: string): Promise<DiagnosticTestResult> {
    const start = Date.now();
    const testedAt = new Date().toISOString();
    let result: Omit<DiagnosticTestResult, 'testKey' | 'latencyMs' | 'testedAt'>;

    try {
      switch (testKey) {
        case 'backend_api': {
          const stats = MasterAdminRepository.getMonitoringStats();
          result = {
            status: 'pass',
            message: `Express API healthy · Node ${stats.nodeVersion} · Config v${stats.versionNumber} · Heap ${stats.memoryHeapUsedMb} MB · Uptime ${stats.uptimeSeconds}s.`,
            details: {
              configVersion: stats.versionNumber,
              heapUsedMb: stats.memoryHeapUsedMb,
              enabledFeatures: stats.enabledFeatures,
              totalFeatures: stats.totalFeatures,
            },
          };
          break;
        }
        case 'firebase_config': {
          const fb = readJsonSafe<any>('firebase-applet-config.json');
          if (!fb) {
            result = { status: 'unconfigured', message: 'firebase-applet-config.json not found in project root.' };
          } else {
            const missing = ['projectId', 'appId', 'apiKey', 'authDomain', 'firestoreDatabaseId'].filter((k) => !fb[k]);
            result =
              missing.length === 0
                ? {
                    status: 'pass',
                    message: `Firebase config valid for project "${fb.projectId}" (DB: ${fb.firestoreDatabaseId}).`,
                    details: { projectId: fb.projectId, databaseId: fb.firestoreDatabaseId },
                  }
                : { status: 'fail', message: `Missing Firebase config fields: ${missing.join(', ')}.` };
          }
          break;
        }
        case 'firebase_auth': {
          const fb = readJsonSafe<any>('firebase-applet-config.json');
          if (!fb?.authDomain) {
            result = { status: 'unconfigured', message: 'Firebase authDomain is not configured.' };
          } else if (!fb.oAuthClientId) {
            result = {
              status: 'warn',
              message: `authDomain "${fb.authDomain}" is set, but Google oAuthClientId is blank. Enable Google Sign-In in Firebase Console.`,
            };
          } else {
            result = {
              status: 'pass',
              message: `Firebase Auth configured (${fb.authDomain}) with OAuth client ID present. Verify live sign-in domains in Firebase Console.`,
            };
          }
          break;
        }
        case 'firestore_config': {
          const fb = readJsonSafe<any>('firebase-applet-config.json');
          const rulesText = readTextSafe('firestore.rules');
          const idx = readJsonSafe<any>('firestore.indexes.json');
          const rulesInfo = parseFirestoreRulesSummary(rulesText);
          if (!fb?.firestoreDatabaseId) {
            result = { status: 'fail', message: 'Named firestoreDatabaseId missing in firebase-applet-config.json.' };
          } else if (!rulesText) {
            result = { status: 'fail', message: 'firestore.rules file missing.' };
          } else if (!rulesInfo.hasDefaultDeny) {
            result = { status: 'warn', message: 'firestore.rules exists but default-deny catch-all rule was not detected.' };
          } else {
            result = {
              status: 'pass',
              message: `DB "${fb.firestoreDatabaseId}" · ${rulesInfo.matchCount} rule blocks (default-deny verified) · ${idx?.indexes?.length || 0} indexes valid JSON.`,
              details: {
                rulesMatches: rulesInfo.matchCount,
                indexesCount: idx?.indexes?.length || 0,
              },
            };
          }
          break;
        }
        case 'storage_rules': {
          const fb = readJsonSafe<any>('firebase-applet-config.json');
          const text = readTextSafe('storage.rules');
          const info = parseStorageRulesSummary(text);
          if (!fb?.storageBucket) {
            result = { status: 'unconfigured', message: 'storageBucket is not configured.' };
          } else if (!text) {
            result = { status: 'fail', message: 'storage.rules file missing.' };
          } else {
            result = {
              status: info.hasDefaultDeny && info.hasSizeChecks ? 'pass' : 'warn',
              message: `Bucket "${fb.storageBucket}" · ${info.pathCount} storage rules · size limits: ${info.hasSizeChecks ? 'yes' : 'no'} · default-deny: ${info.hasDefaultDeny ? 'yes' : 'no'}.`,
            };
          }
          break;
        }
        case 'cloud_functions': {
          const exportsList = parseCloudFunctionsExports(readTextSafe('functions/src/index.ts'));
          if (exportsList.length === 0) {
            result = { status: 'unconfigured', message: 'No Cloud Functions exports found in functions/src/index.ts.' };
          } else {
            result = {
              status: 'external',
              message: `${exportsList.length} Cloud Functions ready in source. Confirm deployment in Firebase Console or via \`firebase deploy --only functions\`.`,
              details: { exportedCount: exportsList.length, hasBootstrap: exportsList.includes('bootstrapInitialAdmin') },
            };
          }
          break;
        }
        case 'gemini_ai': {
          const ok = IntegrationConfigService.isGeminiAvailable();
          const model = MasterAdminRepository.getAdminState().published.aiConfig.defaultModel;
          result = ok
            ? {
                status: 'pass',
                message: `Server-side GEMINI_API_KEY is available · Configured default model: ${model}.`,
                details: { defaultModel: model },
              }
            : {
                status: 'unconfigured',
                message: 'GEMINI_API_KEY is not configured in environment secrets or the Integrations Vault.',
              };
          break;
        }
        case 'scientific_apis': {
          // Fixed allowlisted HTTPS endpoints only — zero user URL input
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 5000);
          try {
            const [pmRes, crRes] = await Promise.all([
              fetch('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/einfo.fcgi?retmode=json', { signal: controller.signal }),
              fetch('https://api.crossref.org/works?rows=1&mailto=research@rxscholar.edu', { signal: controller.signal }),
            ]);
            clearTimeout(timer);
            const ok = pmRes.ok && crRes.ok;
            result = {
              status: ok ? 'pass' : 'warn',
              message: `PubMed HTTP ${pmRes.status} · Crossref HTTP ${crRes.status}.`,
              details: { pubmedStatus: pmRes.status, crossrefStatus: crRes.status },
            };
          } catch (err: any) {
            clearTimeout(timer);
            result = { status: 'warn', message: `External scientific ping timed out or blocked: ${err?.message || 'network error'}.` };
          }
          break;
        }
        case 'payments': {
          const cfg = ServerPaymentEngine.getPublicConfig();
          const hasPub = Boolean(cfg.keyId) || isEnvSet('RAZORPAY_KEY_ID');
          const hasSec = isEnvSet('RAZORPAY_KEY_SECRET');
          const hasHook = isEnvSet('RAZORPAY_WEBHOOK_SECRET');
          if (!hasPub && !hasSec) {
            result = { status: 'unconfigured', message: 'Razorpay API credentials are not configured yet.' };
          } else if (!hasSec || !hasHook) {
            result = {
              status: 'warn',
              message: `Partial setup (${cfg.environment} mode): Key ID=${hasPub ? 'set' : 'missing'}, Secret=${hasSec ? 'set' : 'missing'}, Webhook Secret=${hasHook ? 'set' : 'missing'}.`,
            };
          } else {
            result = {
              status: 'pass',
              message: `Razorpay credentials & webhook secret present in server env (${cfg.environment} mode). Run a test order to complete live verification.`,
            };
          }
          break;
        }
        case 'domain_https': {
          const url = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL' ? process.env.APP_URL : 'http://localhost:3000';
          try {
            const parsed = new URL(url);
            result =
              parsed.protocol === 'https:'
                ? { status: 'pass', message: `HTTPS active on ${parsed.host}. Ensure ${parsed.hostname} is allowlisted in Firebase Authorized Domains.` }
                : { status: 'warn', message: `Running on ${parsed.protocol}//${parsed.host} (non-HTTPS local preview). Configure HTTPS before production webhooks/OAuth.` };
          } catch {
            result = { status: 'fail', message: 'APP_URL is not a valid URL.' };
          }
          break;
        }
        case 'privacy_legal': {
          const pub = MasterAdminRepository.getAdminState().published;
          const missing = (['privacy', 'terms', 'disclaimer'] as const).filter(
            (k) => !pub.contentBlocks.some((c) => c.key === k && c.status === 'published' && c.body.trim().length > 20)
          );
          result =
            missing.length === 0
              ? { status: 'pass', message: 'Privacy, Terms, and Disclaimer content blocks are published.' }
              : { status: 'warn', message: `Unpublished or short legal blocks: ${missing.join(', ')}.` };
          break;
        }
        case 'security_audit': {
          const pub = MasterAdminRepository.getAdminState().published;
          const rulesInfo = parseFirestoreRulesSummary(readTextSafe('firestore.rules'));
          const ownerProtected = pub.adminRoles.some((r) => r.id === 'master_admin' && r.isSystemProtected);
          const issues: string[] = [];
          if (!ownerProtected) issues.push('master_admin role unprotected');
          if (!rulesInfo.hasDefaultDeny) issues.push('firestore.rules missing default-deny');
          if (!isEnvSet('INTEGRATION_MASTER_KEY')) issues.push('INTEGRATION_MASTER_KEY not set (using derived fallback)');
          result =
            issues.length === 0
              ? { status: 'pass', message: 'All automated security baseline checks passed (RBAC lock, default-deny rules, dedicated vault key).' }
              : { status: 'warn', message: `Baseline notes: ${issues.join(' · ')}.` };
          break;
        }
        default: {
          if (testKey.startsWith('integration:')) {
            const id = testKey.replace('integration:', '');
            result = {
              status: 'external',
              message: `Open Admin → API Vault to configure and run the live provider test for "${id}".`,
            };
          } else {
            result = { status: 'unconfigured', message: `Unknown diagnostic test key: ${testKey}` };
          }
        }
      }
    } catch (err: any) {
      result = { status: 'fail', message: err?.message || 'Diagnostic check encountered an unexpected error.' };
    }

    const fullResult: DiagnosticTestResult = {
      testKey,
      ...result,
      latencyMs: Date.now() - start,
      testedAt,
    };

    MasterAdminRepository.recordDiagnosticResult(testKey, {
      status: fullResult.status,
      message: fullResult.message,
      testedAt: fullResult.testedAt,
      latencyMs: fullResult.latencyMs,
    }, actor);

    return fullResult;
  }
}

export const SetupScannerService = new SetupScannerServiceImpl();
