import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { adminDb, adminStorage, DEFAULT_FIRESTORE_DATABASE_ID } from './firebaseAdmin';
import { requireAdmin } from './authGuards';
import { writeAuditLog } from './auditLogger';
import { assertNonEmptyString, slugify } from './types';
import {
  deleteIntegrationSecrets,
  getEnvMaskedSecrets,
  invalidateIntegrationCache,
  readIntegrationSecrets,
  sanitizePublicConfig,
  storeIntegrationSecrets,
  validateHttpsUrl,
  type IntegrationSecretField,
  type SecretVaultPayload,
} from './integrationVault';

export type IntegrationCategory =
  | 'AI Services'
  | 'Research Databases'
  | 'Pharmaceutical Databases'
  | 'Authentication Services'
  | 'Cloud Services'
  | 'Payment Gateways'
  | 'Email and Notification Services'
  | 'Analytics Services'
  | 'Other External APIs';

export const INTEGRATION_CATEGORIES: IntegrationCategory[] = [
  'AI Services',
  'Research Databases',
  'Pharmaceutical Databases',
  'Authentication Services',
  'Cloud Services',
  'Payment Gateways',
  'Email and Notification Services',
  'Analytics Services',
  'Other External APIs',
];

export type IntegrationConnectionStatus =
  | 'connected'
  | 'disconnected'
  | 'error'
  | 'not_configured'
  | 'disabled';

export type IntegrationTestResultCode =
  | 'connection_successful'
  | 'authentication_failed'
  | 'invalid_api_key'
  | 'missing_configuration'
  | 'service_unavailable'
  | 'rate_limit_exceeded'
  | 'not_supported';

export interface IntegrationDocRecord {
  integrationId: string;
  name: string;
  provider: string;
  category: IntegrationCategory;
  description: string;
  isEnabled: boolean;
  isConfigured: boolean;
  isCustom?: boolean;
  publicConfig: {
    projectId?: string;
    applicationId?: string;
    modelName?: string;
    endpoint?: string;
    senderId?: string;
    bucketName?: string;
    email?: string;
    toolName?: string;
    environment?: string;
    other?: Record<string, string>;
  };
  secretReferences: {
    apiKeySecretName?: string;
    secretKeySecretName?: string;
    webhookSecretName?: string;
  };
  maskedSecrets: {
    apiKey?: string;
    secretKey?: string;
    webhookSecret?: string;
  };
  requiredFields: string[];
  secretFields: IntegrationSecretField[];
  documentationUrl?: string;
  setupInstructions?: string;
  connectionStatus: IntegrationConnectionStatus;
  lastTestedAt: string | null;
  lastSuccessfulConnection: string | null;
  lastFailedConnection: string | null;
  lastErrorCode: IntegrationTestResultCode | null;
  lastTestMessage: string | null;
  version: number;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

interface IntegrationTemplate {
  integrationId: string;
  name: string;
  provider: string;
  category: IntegrationCategory;
  description: string;
  publicConfig: IntegrationDocRecord['publicConfig'];
  requiredFields: string[];
  secretFields: IntegrationSecretField[];
  documentationUrl: string;
  setupInstructions: string;
}

export const INITIAL_INTEGRATION_CATALOG: IntegrationTemplate[] = [
  {
    integrationId: 'gemini',
    name: 'Google Gemini',
    provider: 'gemini',
    category: 'AI Services',
    description: 'Primary LLM powering synthesis, monographs, notes, PPT generation, and research classification.',
    publicConfig: {
      modelName: 'gemini-4-hydrogen',
      endpoint: 'https://generativelanguage.googleapis.com',
    },
    requiredFields: ['apiKey', 'modelName'],
    secretFields: ['apiKey'],
    documentationUrl: 'https://ai.google.dev/gemini-api/docs',
    setupInstructions: 'Obtain a Gemini API key from Google AI Studio, store it via Update Secrets, and select an active model (e.g., gemini-4-hydrogen).',
  },
  {
    integrationId: 'firebase',
    name: 'Firebase Core & Auth',
    provider: 'firebase',
    category: 'Authentication Services',
    description: 'Firebase Authentication, Cloud Firestore database, and App Check configuration.',
    publicConfig: {
      projectId: process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0960618204',
      applicationId: '1:667892171096:web:rxscholar',
      other: {
        firestoreDatabaseId: DEFAULT_FIRESTORE_DATABASE_ID,
      },
    },
    requiredFields: ['projectId'],
    secretFields: [],
    documentationUrl: 'https://firebase.google.com/docs',
    setupInstructions: 'Verify Firebase Project ID, Web Application ID, and Firestore Database ID match the active Firebase project.',
  },
  {
    integrationId: 'pubmed',
    name: 'PubMed / NCBI E-Utilities',
    provider: 'pubmed',
    category: 'Research Databases',
    description: 'Biomedical literature indexing, clinical trial retrieval, and citation discovery via NCBI E-Utilities.',
    publicConfig: {
      endpoint: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils',
      email: process.env.CROSSREF_MAILTO || 'research@rxscholar.edu',
      toolName: 'RxScholar',
      other: {
        requestsPerSecond: '3',
        defaultRetmax: '20',
        overlapHours: '24',
      },
    },
    requiredFields: ['endpoint', 'toolName'],
    secretFields: ['apiKey'],
    documentationUrl: 'https://www.ncbi.nlm.nih.gov/books/NBK25497/',
    setupInstructions: 'Configure your NCBI contact email and tool name. Add an optional NCBI API key to raise the rate limit from 3 to 10 requests/second.',
  },
  {
    integrationId: 'crossref',
    name: 'Crossref Metadata API',
    provider: 'crossref',
    category: 'Research Databases',
    description: 'DOI verification, bibliographic metadata enrichment, and publisher polite-pool access.',
    publicConfig: {
      endpoint: 'https://api.crossref.org/works',
      email: process.env.CROSSREF_MAILTO || 'research@rxscholar.edu',
      toolName: 'RxScholar/2.0',
    },
    requiredFields: ['endpoint', 'email'],
    secretFields: [],
    documentationUrl: 'https://api.crossref.org',
    setupInstructions: 'Provide a valid contact email in Public Config so Crossref routes requests to the faster Polite Pool.',
  },
  {
    integrationId: 'openalex',
    name: 'OpenAlex Scholarly Graph',
    provider: 'openalex',
    category: 'Research Databases',
    description: 'Open scholarly citation graph, author disambiguation, and impact metrics.',
    publicConfig: {
      endpoint: 'https://api.openalex.org/works',
      email: process.env.CROSSREF_MAILTO || 'research@rxscholar.edu',
    },
    requiredFields: ['endpoint'],
    secretFields: ['apiKey'],
    documentationUrl: 'https://docs.openalex.org/',
    setupInstructions: 'Set your contact email for polite-pool priority. Add an OpenAlex API key if using a premium tier.',
  },
  {
    integrationId: 'europe_pmc',
    name: 'Europe PMC',
    provider: 'europe_pmc',
    category: 'Research Databases',
    description: 'Open-access life sciences abstracts, preprints, and full-text biomedical articles.',
    publicConfig: {
      endpoint: 'https://www.ebi.ac.uk/europepmc/webservices/rest',
    },
    requiredFields: ['endpoint'],
    secretFields: [],
    documentationUrl: 'https://europepmc.org/RestfulWebService',
    setupInstructions: 'Public REST endpoint requires no API key; verify HTTPS connectivity via Test Connection.',
  },
  {
    integrationId: 'pubchem',
    name: 'PubChem PUG REST',
    provider: 'pubchem',
    category: 'Pharmaceutical Databases',
    description: 'Chemical compound structures, SMILES, molecular properties, and bioassay lookups.',
    publicConfig: {
      endpoint: 'https://pubchem.ncbi.nlm.nih.gov/rest/pug',
    },
    requiredFields: ['endpoint'],
    secretFields: [],
    documentationUrl: 'https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest',
    setupInstructions: 'Public PUG REST service requires no API key. Keep requests within NCBI fair-use thresholds.',
  },
  {
    integrationId: 'uniprot',
    name: 'UniProt Protein Knowledgebase',
    provider: 'uniprot',
    category: 'Pharmaceutical Databases',
    description: 'Protein target sequences, drug-target annotations, and functional pharmacology data.',
    publicConfig: {
      endpoint: 'https://rest.uniprot.org',
    },
    requiredFields: ['endpoint'],
    secretFields: [],
    documentationUrl: 'https://www.uniprot.org/help/api',
    setupInstructions: 'Public UniProt REST endpoint requires no API key.',
  },
  {
    integrationId: 'pdb',
    name: 'RCSB Protein Data Bank',
    provider: 'pdb',
    category: 'Pharmaceutical Databases',
    description: '3D macromolecular structural biology metadata and ligand binding complex lookups.',
    publicConfig: {
      endpoint: 'https://data.rcsb.org/rest/v1',
    },
    requiredFields: ['endpoint'],
    secretFields: [],
    documentationUrl: 'https://data.rcsb.org/',
    setupInstructions: 'Public RCSB Data API v1 endpoint requires no API key.',
  },
  {
    integrationId: 'chembl',
    name: 'EMBL-EBI ChEMBL',
    provider: 'chembl',
    category: 'Pharmaceutical Databases',
    description: 'Bioactive drug-like small molecules, IC50/Ki activity data, and mechanism of action records.',
    publicConfig: {
      endpoint: 'https://www.ebi.ac.uk/chembl/api/data',
    },
    requiredFields: ['endpoint'],
    secretFields: [],
    documentationUrl: 'https://chembl.gitbook.io/chembl-interface-documentation/web-services',
    setupInstructions: 'Public ChEMBL REST endpoint requires no API key.',
  },
  {
    integrationId: 'razorpay',
    name: 'Razorpay Payments',
    provider: 'razorpay',
    category: 'Payment Gateways',
    description: 'Subscription checkout, order verification, and signed webhook processing.',
    publicConfig: {
      environment: process.env.RAZORPAY_ENVIRONMENT === 'live' ? 'live' : 'test',
      endpoint: 'https://api.razorpay.com/v1',
    },
    requiredFields: ['apiKey', 'secretKey'],
    secretFields: ['apiKey', 'secretKey', 'webhookSecret'],
    documentationUrl: 'https://razorpay.com/docs/api/',
    setupInstructions: 'Store Razorpay Key ID (in API Key slot), Key Secret (Secret Key slot), and Webhook Secret via Update Secrets. Never expose Key Secret in frontend code.',
  },
  {
    integrationId: 'email',
    name: 'Email & Notification Provider',
    provider: 'email',
    category: 'Email and Notification Services',
    description: 'Transactional notifications, admin alerts, and user lifecycle email dispatch (Resend / SendGrid / Custom SMTP relay).',
    publicConfig: {
      endpoint: 'https://api.resend.com',
      senderId: 'noreply@rxscholar.edu',
      other: {
        providerFlavor: 'resend',
      },
    },
    requiredFields: ['apiKey', 'senderId'],
    secretFields: ['apiKey'],
    documentationUrl: 'https://resend.com/docs/api-reference/introduction',
    setupInstructions: 'Configure your verified sender email/ID and provider HTTPS endpoint, then store your Email API key in Update Secrets.',
  },
  {
    integrationId: 'cloud_storage',
    name: 'Firebase Cloud Storage',
    provider: 'cloud_storage',
    category: 'Cloud Services',
    description: 'Bucket storage for educational attachments, generated diagrams, and monograph exports.',
    publicConfig: {
      projectId: process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0960618204',
      bucketName:
        process.env.FIREBASE_STORAGE_BUCKET ||
        `${process.env.GCLOUD_PROJECT || 'gen-lang-client-0960618204'}.firebasestorage.app`,
    },
    requiredFields: ['bucketName'],
    secretFields: [],
    documentationUrl: 'https://firebase.google.com/docs/storage',
    setupInstructions: 'Verify the Cloud Storage bucket name and ensure storage.rules are deployed.',
  },
];

function computeIsConfigured(
  requiredFields: string[],
  publicConfig: IntegrationDocRecord['publicConfig'],
  maskedSecrets: IntegrationDocRecord['maskedSecrets']
): boolean {
  for (const field of requiredFields) {
    if (field === 'apiKey' || field === 'secretKey' || field === 'webhookSecret') {
      if (!maskedSecrets[field]) return false;
    } else {
      const val = (publicConfig as Record<string, unknown>)[field] ?? publicConfig.other?.[field];
      if (!val || String(val).trim() === '') return false;
    }
  }
  return true;
}

function mergeMaskedSecrets(
  integrationId: string,
  docMasks?: IntegrationDocRecord['maskedSecrets']
): IntegrationDocRecord['maskedSecrets'] {
  const envMasks = getEnvMaskedSecrets(integrationId);
  return {
    ...envMasks,
    ...(docMasks || {}),
  };
}

function sanitizeDocForFrontend(doc: IntegrationDocRecord): IntegrationDocRecord {
  const maskedSecrets = mergeMaskedSecrets(doc.integrationId, doc.maskedSecrets);
  const publicConfig = sanitizePublicConfig(doc.publicConfig) as IntegrationDocRecord['publicConfig'];
  const isConfigured = computeIsConfigured(doc.requiredFields || [], publicConfig, maskedSecrets);
  return {
    ...doc,
    publicConfig,
    maskedSecrets,
    isConfigured,
  };
}

async function seedMissingCatalogEntries(actorUid: string): Promise<void> {
  const col = adminDb.collection('integrationConfigs');
  const existingSnap = await col.get();
  const existingIds = new Set(existingSnap.docs.map((d) => d.id));
  const now = new Date().toISOString();

  const missing = INITIAL_INTEGRATION_CATALOG.filter((tpl) => !existingIds.has(tpl.integrationId));
  if (missing.length === 0) return;

  const batch = adminDb.batch();
  for (const tpl of missing) {
    const maskedSecrets = getEnvMaskedSecrets(tpl.integrationId);
    const isConfigured = computeIsConfigured(tpl.requiredFields, tpl.publicConfig, maskedSecrets);
    const secretReferences: IntegrationDocRecord['secretReferences'] = {};
    if (tpl.secretFields.includes('apiKey')) secretReferences.apiKeySecretName = `env_or_vault:${tpl.integrationId}:apiKey`;
    if (tpl.secretFields.includes('secretKey')) secretReferences.secretKeySecretName = `env_or_vault:${tpl.integrationId}:secretKey`;
    if (tpl.secretFields.includes('webhookSecret')) secretReferences.webhookSecretName = `env_or_vault:${tpl.integrationId}:webhookSecret`;

    const record: IntegrationDocRecord = {
      integrationId: tpl.integrationId,
      name: tpl.name,
      provider: tpl.provider,
      category: tpl.category,
      description: tpl.description,
      isEnabled: true,
      isConfigured,
      isCustom: false,
      publicConfig: tpl.publicConfig,
      secretReferences,
      maskedSecrets,
      requiredFields: tpl.requiredFields,
      secretFields: tpl.secretFields,
      documentationUrl: tpl.documentationUrl,
      setupInstructions: tpl.setupInstructions,
      connectionStatus: isConfigured ? 'disconnected' : 'not_configured',
      lastTestedAt: null,
      lastSuccessfulConnection: null,
      lastFailedConnection: null,
      lastErrorCode: null,
      lastTestMessage: null,
      version: 1,
      createdBy: actorUid,
      updatedBy: actorUid,
      createdAt: now,
      updatedAt: now,
    };
    batch.set(col.doc(tpl.integrationId), record);
  }
  await batch.commit();
}

function assertCategory(val: unknown): IntegrationCategory {
  if (typeof val !== 'string' || !INTEGRATION_CATEGORIES.includes(val as IntegrationCategory)) {
    throw new HttpsError('invalid-argument', `Invalid integration category '${String(val)}'.`);
  }
  return val as IntegrationCategory;
}

function assertSecretManagerRole(actor: { isSuperAdmin: boolean; permissions: Record<string, boolean> }): void {
  if (!actor.isSuperAdmin && actor.permissions?.manageIntegrationSecrets !== true) {
    throw new HttpsError(
      'permission-denied',
      'Only Super Administrators or administrators with manageIntegrationSecrets permission can modify or delete API secrets.'
    );
  }
}

function validateConfigEndpoints(publicConfig: IntegrationDocRecord['publicConfig']): void {
  if (publicConfig.endpoint) {
    try {
      validateHttpsUrl(publicConfig.endpoint);
    } catch (err: any) {
      throw new HttpsError('invalid-argument', err?.message || 'Invalid HTTPS endpoint URL.');
    }
  }
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function performRealConnectionTest(
  config: IntegrationDocRecord,
  secrets: SecretVaultPayload
): Promise<{
  success: boolean;
  code: IntegrationTestResultCode;
  message: string;
  latencyMs: number;
}> {
  const started = Date.now();
  const provider = (config.provider || config.integrationId).toLowerCase();
  const pub = config.publicConfig || {};

  if (!config.isEnabled) {
    return {
      success: false,
      code: 'missing_configuration',
      message: 'Integration is currently disabled. Enable it before testing.',
      latencyMs: Date.now() - started,
    };
  }

  try {
    if (provider === 'gemini') {
      if (!secrets.apiKey) {
        return {
          success: false,
          code: 'missing_configuration',
          message: 'Gemini API key is not configured.',
          latencyMs: Date.now() - started,
        };
      }
      const model = pub.modelName || 'gemini-2.5-flash';
      const base = (pub.endpoint || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
      validateHttpsUrl(base);
      const res = await fetchWithTimeout(`${base}/v1beta/models/${encodeURIComponent(model)}`, {
        headers: { 'x-goog-api-key': secrets.apiKey },
      });
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        return {
          success: false,
          code: 'invalid_api_key',
          message: `Gemini rejected credentials or model (${res.status}).`,
          latencyMs: Date.now() - started,
        };
      }
      if (res.status === 429) {
        return {
          success: false,
          code: 'rate_limit_exceeded',
          message: 'Gemini rate limit exceeded during verification.',
          latencyMs: Date.now() - started,
        };
      }
      if (!res.ok) {
        return {
          success: false,
          code: 'service_unavailable',
          message: `Gemini API responded with HTTP ${res.status}.`,
          latencyMs: Date.now() - started,
        };
      }
      return {
        success: true,
        code: 'connection_successful',
        message: `Connected to Gemini (${model}).`,
        latencyMs: Date.now() - started,
      };
    }

    if (provider === 'firebase') {
      if (!pub.projectId) {
        return {
          success: false,
          code: 'missing_configuration',
          message: 'Firebase Project ID is missing.',
          latencyMs: Date.now() - started,
        };
      }
      await adminDb.collection('appSettings').limit(1).get();
      return {
        success: true,
        code: 'connection_successful',
        message: `Verified Firestore connectivity for project ${pub.projectId}.`,
        latencyMs: Date.now() - started,
      };
    }

    if (provider === 'cloud_storage') {
      if (!pub.bucketName) {
        return {
          success: false,
          code: 'missing_configuration',
          message: 'Cloud Storage bucket name is missing.',
          latencyMs: Date.now() - started,
        };
      }
      const [exists] = await adminStorage.bucket(pub.bucketName).exists();
      if (!exists) {
        return {
          success: false,
          code: 'missing_configuration',
          message: `Bucket '${pub.bucketName}' does not exist or is unreachable.`,
          latencyMs: Date.now() - started,
        };
      }
      return {
        success: true,
        code: 'connection_successful',
        message: `Storage bucket '${pub.bucketName}' is accessible.`,
        latencyMs: Date.now() - started,
      };
    }

    if (provider === 'pubmed') {
      const base = (pub.endpoint || 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils').replace(/\/+$/, '');
      validateHttpsUrl(base);
      const params = new URLSearchParams({
        db: 'pubmed',
        term: 'aspirin',
        retmax: '1',
        retmode: 'json',
        tool: pub.toolName || 'RxScholar',
      });
      if (pub.email) params.set('email', pub.email);
      if (secrets.apiKey) params.set('api_key', secrets.apiKey);
      const res = await fetchWithTimeout(`${base}/esearch.fcgi?${params.toString()}`);
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        return {
          success: false,
          code: 'invalid_api_key',
          message: `NCBI rejected API key (${res.status}).`,
          latencyMs: Date.now() - started,
        };
      }
      if (res.status === 429) {
        return {
          success: false,
          code: 'rate_limit_exceeded',
          message: 'NCBI E-Utilities rate limit exceeded.',
          latencyMs: Date.now() - started,
        };
      }
      if (!res.ok) {
        return {
          success: false,
          code: 'service_unavailable',
          message: `NCBI E-Utilities responded with HTTP ${res.status}.`,
          latencyMs: Date.now() - started,
        };
      }
      return {
        success: true,
        code: 'connection_successful',
        message: secrets.apiKey ? 'Connected to PubMed with NCBI API key.' : 'Connected to PubMed (public rate limit).',
        latencyMs: Date.now() - started,
      };
    }

    if (provider === 'crossref') {
      const base = (pub.endpoint || 'https://api.crossref.org/works').replace(/\/+$/, '');
      validateHttpsUrl(base);
      const mailto = pub.email ? `?mailto=${encodeURIComponent(pub.email)}` : '';
      const res = await fetchWithTimeout(`${base}?rows=1${mailto ? `&mailto=${encodeURIComponent(pub.email || '')}` : ''}`, {
        headers: { 'User-Agent': `${pub.toolName || 'RxScholar/2.0'} (mailto:${pub.email || 'research@rxscholar.edu'})` },
      });
      if (res.status === 429) {
        return { success: false, code: 'rate_limit_exceeded', message: 'Crossref rate limit exceeded.', latencyMs: Date.now() - started };
      }
      if (!res.ok) {
        return { success: false, code: 'service_unavailable', message: `Crossref HTTP ${res.status}.`, latencyMs: Date.now() - started };
      }
      return { success: true, code: 'connection_successful', message: 'Crossref API reachable.', latencyMs: Date.now() - started };
    }

    if (provider === 'openalex') {
      const base = (pub.endpoint || 'https://api.openalex.org/works').replace(/\/+$/, '');
      validateHttpsUrl(base);
      const params = new URLSearchParams({ 'per-page': '1' });
      if (pub.email) params.set('mailto', pub.email);
      if (secrets.apiKey) params.set('api_key', secrets.apiKey);
      const res = await fetchWithTimeout(`${base}?${params.toString()}`);
      if (res.status === 401 || res.status === 403) {
        return { success: false, code: 'invalid_api_key', message: `OpenAlex rejected credentials (${res.status}).`, latencyMs: Date.now() - started };
      }
      if (res.status === 429) {
        return { success: false, code: 'rate_limit_exceeded', message: 'OpenAlex rate limit exceeded.', latencyMs: Date.now() - started };
      }
      if (!res.ok) {
        return { success: false, code: 'service_unavailable', message: `OpenAlex HTTP ${res.status}.`, latencyMs: Date.now() - started };
      }
      return { success: true, code: 'connection_successful', message: 'OpenAlex API reachable.', latencyMs: Date.now() - started };
    }

    if (provider === 'europe_pmc') {
      const base = (pub.endpoint || 'https://www.ebi.ac.uk/europepmc/webservices/rest').replace(/\/+$/, '');
      validateHttpsUrl(base);
      const res = await fetchWithTimeout(`${base}/search?query=aspirin&format=json&pageSize=1`);
      if (!res.ok) {
        return { success: false, code: 'service_unavailable', message: `Europe PMC HTTP ${res.status}.`, latencyMs: Date.now() - started };
      }
      return { success: true, code: 'connection_successful', message: 'Europe PMC REST API reachable.', latencyMs: Date.now() - started };
    }

    if (provider === 'pubchem') {
      const base = (pub.endpoint || 'https://pubchem.ncbi.nlm.nih.gov/rest/pug').replace(/\/+$/, '');
      validateHttpsUrl(base);
      const res = await fetchWithTimeout(`${base}/compound/name/aspirin/property/MolecularFormula/JSON`);
      if (!res.ok) {
        return { success: false, code: 'service_unavailable', message: `PubChem HTTP ${res.status}.`, latencyMs: Date.now() - started };
      }
      return { success: true, code: 'connection_successful', message: 'PubChem PUG REST API reachable.', latencyMs: Date.now() - started };
    }

    if (provider === 'uniprot') {
      const base = (pub.endpoint || 'https://rest.uniprot.org').replace(/\/+$/, '');
      validateHttpsUrl(base);
      const res = await fetchWithTimeout(`${base}/uniprotkb/search?query=insulin&size=1&format=json`);
      if (!res.ok) {
        return { success: false, code: 'service_unavailable', message: `UniProt HTTP ${res.status}.`, latencyMs: Date.now() - started };
      }
      return { success: true, code: 'connection_successful', message: 'UniProt REST API reachable.', latencyMs: Date.now() - started };
    }

    if (provider === 'pdb') {
      const base = (pub.endpoint || 'https://data.rcsb.org/rest/v1').replace(/\/+$/, '');
      validateHttpsUrl(base);
      const res = await fetchWithTimeout(`${base}/core/entry/4HHB`);
      if (!res.ok) {
        return { success: false, code: 'service_unavailable', message: `RCSB PDB HTTP ${res.status}.`, latencyMs: Date.now() - started };
      }
      return { success: true, code: 'connection_successful', message: 'RCSB Protein Data Bank API reachable.', latencyMs: Date.now() - started };
    }

    if (provider === 'chembl') {
      const base = (pub.endpoint || 'https://www.ebi.ac.uk/chembl/api/data').replace(/\/+$/, '');
      validateHttpsUrl(base);
      const res = await fetchWithTimeout(`${base}/molecule/CHEMBL25.json`);
      if (!res.ok) {
        return { success: false, code: 'service_unavailable', message: `ChEMBL HTTP ${res.status}.`, latencyMs: Date.now() - started };
      }
      return { success: true, code: 'connection_successful', message: 'ChEMBL API reachable.', latencyMs: Date.now() - started };
    }

    if (provider === 'razorpay') {
      if (!secrets.apiKey || !secrets.secretKey) {
        return {
          success: false,
          code: 'missing_configuration',
          message: 'Razorpay Key ID and Key Secret must both be configured.',
          latencyMs: Date.now() - started,
        };
      }
      const base = (pub.endpoint || 'https://api.razorpay.com/v1').replace(/\/+$/, '');
      validateHttpsUrl(base);
      const basic = Buffer.from(`${secrets.apiKey}:${secrets.secretKey}`).toString('base64');
      const res = await fetchWithTimeout(`${base}/orders?count=1`, {
        headers: { Authorization: `Basic ${basic}` },
      });
      if (res.status === 401 || res.status === 403) {
        return {
          success: false,
          code: 'authentication_failed',
          message: 'Razorpay rejected Key ID / Key Secret credentials.',
          latencyMs: Date.now() - started,
        };
      }
      if (res.status === 429) {
        return { success: false, code: 'rate_limit_exceeded', message: 'Razorpay rate limit exceeded.', latencyMs: Date.now() - started };
      }
      if (!res.ok) {
        return { success: false, code: 'service_unavailable', message: `Razorpay HTTP ${res.status}.`, latencyMs: Date.now() - started };
      }
      return {
        success: true,
        code: 'connection_successful',
        message: `Razorpay (${pub.environment || 'test'} mode) credentials verified.`,
        latencyMs: Date.now() - started,
      };
    }

    if (provider === 'email') {
      if (!secrets.apiKey || !pub.senderId) {
        return {
          success: false,
          code: 'missing_configuration',
          message: 'Email provider API key and Sender ID must be configured.',
          latencyMs: Date.now() - started,
        };
      }
      const base = (pub.endpoint || 'https://api.resend.com').replace(/\/+$/, '');
      validateHttpsUrl(base);
      const testPath = base.includes('sendgrid.com') ? `${base}/v3/user/profile` : `${base}/domains`;
      const res = await fetchWithTimeout(testPath, {
        headers: { Authorization: `Bearer ${secrets.apiKey}` },
      });
      if (res.status === 401 || res.status === 403) {
        return {
          success: false,
          code: 'invalid_api_key',
          message: 'Email provider rejected the configured API key.',
          latencyMs: Date.now() - started,
        };
      }
      if (res.status === 429) {
        return { success: false, code: 'rate_limit_exceeded', message: 'Email provider rate limit exceeded.', latencyMs: Date.now() - started };
      }
      if (!res.ok) {
        return { success: false, code: 'service_unavailable', message: `Email provider HTTP ${res.status}.`, latencyMs: Date.now() - started };
      }
      return {
        success: true,
        code: 'connection_successful',
        message: `Email provider verified for sender ${pub.senderId}.`,
        latencyMs: Date.now() - started,
      };
    }

    // Custom / generic HTTPS integration
    if (!pub.endpoint) {
      return {
        success: false,
        code: 'not_supported',
        message: 'No HTTPS endpoint is configured for live connection probing.',
        latencyMs: Date.now() - started,
      };
    }
    const url = validateHttpsUrl(pub.endpoint);
    const headers: Record<string, string> = {};
    if (secrets.apiKey) headers.Authorization = `Bearer ${secrets.apiKey}`;
    const res = await fetchWithTimeout(url.toString(), { method: 'GET', headers });
    if (res.status === 401 || res.status === 403) {
      return {
        success: false,
        code: 'authentication_failed',
        message: `Endpoint returned authentication failure (HTTP ${res.status}).`,
        latencyMs: Date.now() - started,
      };
    }
    if (res.status === 429) {
      return {
        success: false,
        code: 'rate_limit_exceeded',
        message: 'External endpoint rate limit exceeded.',
        latencyMs: Date.now() - started,
      };
    }
    if (!res.ok) {
      return {
        success: false,
        code: 'service_unavailable',
        message: `External endpoint returned HTTP ${res.status}.`,
        latencyMs: Date.now() - started,
      };
    }
    return {
      success: true,
      code: 'connection_successful',
      message: `Connected to ${url.hostname} (HTTP ${res.status}).`,
      latencyMs: Date.now() - started,
    };
  } catch (err: any) {
    const isAbort = err?.name === 'AbortError';
    return {
      success: false,
      code: 'service_unavailable',
      message: isAbort ? 'Connection timed out while contacting provider.' : 'External service could not be reached.',
      latencyMs: Date.now() - started,
    };
  }
}

export async function resolveIntegrationRuntimeConfig(integrationId: string): Promise<{
  isEnabled: boolean;
  publicConfig: IntegrationDocRecord['publicConfig'];
  secrets: SecretVaultPayload;
}> {
  const snap = await adminDb.collection('integrationConfigs').doc(integrationId).get();
  if (!snap.exists) {
    const template = INITIAL_INTEGRATION_CATALOG.find((t) => t.integrationId === integrationId);
    const secrets = await readIntegrationSecrets(integrationId, 1);
    return {
      isEnabled: true,
      publicConfig: template?.publicConfig || {},
      secrets,
    };
  }
  const doc = snap.data() as IntegrationDocRecord;
  const secrets = await readIntegrationSecrets(integrationId, doc.version || 1);
  return {
    isEnabled: doc.isEnabled !== false,
    publicConfig: doc.publicConfig || {},
    secrets,
  };
}

export const getIntegrationList = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageIntegrations');
  await seedMissingCatalogEntries(actor.uid);

  const categoryFilter = typeof request.data?.category === 'string' ? request.data.category.trim() : '';
  const search = typeof request.data?.search === 'string' ? request.data.search.trim().toLowerCase() : '';

  const snap = await adminDb.collection('integrationConfigs').get();
  let items = snap.docs
    .map((d) => sanitizeDocForFrontend(d.data() as IntegrationDocRecord))
    .sort((a, b) => a.name.localeCompare(b.name));

  if (categoryFilter && categoryFilter !== 'All') {
    items = items.filter((item) => item.category === categoryFilter);
  }
  if (search) {
    items = items.filter(
      (item) =>
        item.name.toLowerCase().includes(search) ||
        item.provider.toLowerCase().includes(search) ||
        item.category.toLowerCase().includes(search) ||
        (item.description || '').toLowerCase().includes(search)
    );
  }

  return {
    items,
    categories: INTEGRATION_CATEGORIES,
    canManageSecrets: actor.isSuperAdmin || actor.permissions?.manageIntegrationSecrets === true,
  };
});

export const createIntegration = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageIntegrations');
  const data = (request.data || {}) as Record<string, unknown>;

  const name = assertNonEmptyString(data.name, 'name', 120);
  const provider = assertNonEmptyString(data.provider || name, 'provider', 80).toLowerCase();
  const category = assertCategory(data.category);
  const description = typeof data.description === 'string' ? data.description.trim().slice(0, 500) : '';
  const rawId = typeof data.integrationId === 'string' && data.integrationId.trim()
    ? slugify(data.integrationId.trim())
    : slugify(`${provider}-${Date.now().toString(36)}`);
  if (!rawId) {
    throw new HttpsError('invalid-argument', 'Unable to derive a valid integrationId.');
  }

  const docRef = adminDb.collection('integrationConfigs').doc(rawId);
  const existing = await docRef.get();
  if (existing.exists) {
    throw new HttpsError('already-exists', `Integration '${rawId}' already exists.`);
  }

  const publicConfig = sanitizePublicConfig(data.publicConfig || {}) as IntegrationDocRecord['publicConfig'];
  validateConfigEndpoints(publicConfig);

  const requiredFields = Array.isArray(data.requiredFields)
    ? (data.requiredFields as unknown[]).filter((f): f is string => typeof f === 'string').slice(0, 15)
    : [];
  const secretFields = Array.isArray(data.secretFields)
    ? (data.secretFields as unknown[]).filter(
        (f): f is IntegrationSecretField => f === 'apiKey' || f === 'secretKey' || f === 'webhookSecret'
      )
    : [];

  const incomingSecrets: SecretVaultPayload = {};
  if (data.secrets && typeof data.secrets === 'object') {
    assertSecretManagerRole(actor);
    const rawSec = data.secrets as Record<string, unknown>;
    if (typeof rawSec.apiKey === 'string' && rawSec.apiKey.trim()) incomingSecrets.apiKey = rawSec.apiKey.trim();
    if (typeof rawSec.secretKey === 'string' && rawSec.secretKey.trim()) incomingSecrets.secretKey = rawSec.secretKey.trim();
    if (typeof rawSec.webhookSecret === 'string' && rawSec.webhookSecret.trim()) {
      incomingSecrets.webhookSecret = rawSec.webhookSecret.trim();
    }
  }

  let secretReferences: IntegrationDocRecord['secretReferences'] = {};
  let maskedSecrets: IntegrationDocRecord['maskedSecrets'] = {};
  if (Object.keys(incomingSecrets).length > 0) {
    const stored = await storeIntegrationSecrets(rawId, incomingSecrets, actor.uid);
    secretReferences = {
      apiKeySecretName: stored.secretRefs.apiKey,
      secretKeySecretName: stored.secretRefs.secretKey,
      webhookSecretName: stored.secretRefs.webhookSecret,
    };
    maskedSecrets = stored.maskedSecrets;
  }

  const isEnabled = data.isEnabled !== false;
  const isConfigured = computeIsConfigured(requiredFields, publicConfig, maskedSecrets);
  const now = new Date().toISOString();

  const record: IntegrationDocRecord = {
    integrationId: rawId,
    name,
    provider,
    category,
    description,
    isEnabled,
    isConfigured,
    isCustom: true,
    publicConfig,
    secretReferences,
    maskedSecrets,
    requiredFields,
    secretFields,
    documentationUrl: typeof data.documentationUrl === 'string' ? data.documentationUrl.trim().slice(0, 300) : undefined,
    setupInstructions: typeof data.setupInstructions === 'string' ? data.setupInstructions.trim().slice(0, 1000) : undefined,
    connectionStatus: !isEnabled ? 'disabled' : isConfigured ? 'disconnected' : 'not_configured',
    lastTestedAt: null,
    lastSuccessfulConnection: null,
    lastFailedConnection: null,
    lastErrorCode: null,
    lastTestMessage: null,
    version: 1,
    createdBy: actor.uid,
    updatedBy: actor.uid,
    createdAt: now,
    updatedAt: now,
  };

  await docRef.set(record);
  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'INTEGRATION_CREATED',
    targetCollection: 'integrationConfigs',
    targetId: rawId,
    details: { name, provider, category, hasSecrets: Object.keys(incomingSecrets).length > 0 },
    result: 'SUCCESS',
  });

  return { integration: sanitizeDocForFrontend(record) };
});

export const updateIntegration = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageIntegrations');
  const data = (request.data || {}) as Record<string, unknown>;
  const integrationId = assertNonEmptyString(data.integrationId, 'integrationId', 120);

  const docRef = adminDb.collection('integrationConfigs').doc(integrationId);
  const snap = await docRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', `Integration '${integrationId}' not found.`);
  }
  const existing = snap.data() as IntegrationDocRecord;

  const nextPublicConfig = data.publicConfig
    ? (sanitizePublicConfig(data.publicConfig) as IntegrationDocRecord['publicConfig'])
    : existing.publicConfig;
  validateConfigEndpoints(nextPublicConfig);

  const nextName = typeof data.name === 'string' && data.name.trim() ? data.name.trim().slice(0, 120) : existing.name;
  const nextDescription = typeof data.description === 'string' ? data.description.trim().slice(0, 500) : existing.description;
  const nextCategory = data.category ? assertCategory(data.category) : existing.category;
  const nextRequiredFields = Array.isArray(data.requiredFields)
    ? (data.requiredFields as unknown[]).filter((f): f is string => typeof f === 'string').slice(0, 15)
    : existing.requiredFields;

  const maskedSecrets = mergeMaskedSecrets(integrationId, existing.maskedSecrets);
  const isConfigured = computeIsConfigured(nextRequiredFields, nextPublicConfig, maskedSecrets);
  const now = new Date().toISOString();

  const updatePayload: Partial<IntegrationDocRecord> = {
    name: nextName,
    description: nextDescription,
    category: nextCategory,
    publicConfig: nextPublicConfig,
    requiredFields: nextRequiredFields,
    documentationUrl:
      typeof data.documentationUrl === 'string' ? data.documentationUrl.trim().slice(0, 300) : existing.documentationUrl,
    setupInstructions:
      typeof data.setupInstructions === 'string' ? data.setupInstructions.trim().slice(0, 1000) : existing.setupInstructions,
    isConfigured,
    connectionStatus: !existing.isEnabled
      ? 'disabled'
      : isConfigured
      ? existing.connectionStatus === 'not_configured'
        ? 'disconnected'
        : existing.connectionStatus
      : 'not_configured',
    version: (existing.version || 1) + 1,
    updatedBy: actor.uid,
    updatedAt: now,
  };

  await docRef.update(updatePayload);
  invalidateIntegrationCache(integrationId);

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'INTEGRATION_CONFIG_UPDATED',
    targetCollection: 'integrationConfigs',
    targetId: integrationId,
    details: { name: nextName, category: nextCategory, updatedKeys: Object.keys(nextPublicConfig) },
    result: 'SUCCESS',
  });

  const updatedSnap = await docRef.get();
  return { integration: sanitizeDocForFrontend(updatedSnap.data() as IntegrationDocRecord) };
});

export const updateIntegrationSecret = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageIntegrations');
  assertSecretManagerRole(actor);

  const data = (request.data || {}) as Record<string, unknown>;
  const integrationId = assertNonEmptyString(data.integrationId, 'integrationId', 120);
  const docRef = adminDb.collection('integrationConfigs').doc(integrationId);
  const snap = await docRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', `Integration '${integrationId}' not found.`);
  }
  const existing = snap.data() as IntegrationDocRecord;

  const incoming: SecretVaultPayload = {};
  if (typeof data.apiKey === 'string') incoming.apiKey = data.apiKey;
  if (typeof data.secretKey === 'string') incoming.secretKey = data.secretKey;
  if (typeof data.webhookSecret === 'string') incoming.webhookSecret = data.webhookSecret;

  const updatedFields = Object.keys(incoming) as IntegrationSecretField[];
  if (updatedFields.length === 0) {
    throw new HttpsError('invalid-argument', 'Provide at least one secret field to update.');
  }

  const stored = await storeIntegrationSecrets(integrationId, incoming, actor.uid);
  const maskedSecrets = mergeMaskedSecrets(integrationId, stored.maskedSecrets);
  const isConfigured = computeIsConfigured(existing.requiredFields || [], existing.publicConfig || {}, maskedSecrets);
  const now = new Date().toISOString();

  await docRef.update({
    secretReferences: {
      apiKeySecretName: stored.secretRefs.apiKey || null,
      secretKeySecretName: stored.secretRefs.secretKey || null,
      webhookSecretName: stored.secretRefs.webhookSecret || null,
    },
    maskedSecrets: stored.maskedSecrets,
    isConfigured,
    connectionStatus: !existing.isEnabled ? 'disabled' : isConfigured ? 'disconnected' : 'not_configured',
    version: (existing.version || 1) + 1,
    updatedBy: actor.uid,
    updatedAt: now,
  });

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'INTEGRATION_SECRET_ROTATED',
    targetCollection: 'integrationConfigs',
    targetId: integrationId,
    details: { fieldsUpdated: updatedFields, storageMode: stored.storageMode },
    result: 'SUCCESS',
  });

  const updatedSnap = await docRef.get();
  return {
    integration: sanitizeDocForFrontend(updatedSnap.data() as IntegrationDocRecord),
    storageMode: stored.storageMode,
  };
});

export const deleteIntegration = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageIntegrations');
  assertSecretManagerRole(actor);

  const integrationId = assertNonEmptyString(request.data?.integrationId, 'integrationId', 120);
  const docRef = adminDb.collection('integrationConfigs').doc(integrationId);
  const snap = await docRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', `Integration '${integrationId}' not found.`);
  }

  await deleteIntegrationSecrets(integrationId);
  await docRef.delete();

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'INTEGRATION_DELETED',
    targetCollection: 'integrationConfigs',
    targetId: integrationId,
    details: { integrationId },
    result: 'SUCCESS',
  });

  return { success: true, integrationId };
});

export const toggleIntegration = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageIntegrations');
  const integrationId = assertNonEmptyString(request.data?.integrationId, 'integrationId', 120);
  if (typeof request.data?.isEnabled !== 'boolean') {
    throw new HttpsError('invalid-argument', 'Field isEnabled must be a boolean.');
  }
  const isEnabled = request.data.isEnabled as boolean;

  const docRef = adminDb.collection('integrationConfigs').doc(integrationId);
  const snap = await docRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', `Integration '${integrationId}' not found.`);
  }
  const existing = snap.data() as IntegrationDocRecord;
  const maskedSecrets = mergeMaskedSecrets(integrationId, existing.maskedSecrets);
  const isConfigured = computeIsConfigured(existing.requiredFields || [], existing.publicConfig || {}, maskedSecrets);
  const now = new Date().toISOString();

  await docRef.update({
    isEnabled,
    connectionStatus: !isEnabled ? 'disabled' : isConfigured ? 'disconnected' : 'not_configured',
    version: (existing.version || 1) + 1,
    updatedBy: actor.uid,
    updatedAt: now,
  });
  invalidateIntegrationCache(integrationId);

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: isEnabled ? 'INTEGRATION_ENABLED' : 'INTEGRATION_DISABLED',
    targetCollection: 'integrationConfigs',
    targetId: integrationId,
    details: { isEnabled },
    result: 'SUCCESS',
  });

  const updatedSnap = await docRef.get();
  return { integration: sanitizeDocForFrontend(updatedSnap.data() as IntegrationDocRecord) };
});

export const testIntegrationConnection = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageIntegrations');
  const integrationId = assertNonEmptyString(request.data?.integrationId, 'integrationId', 120);

  const docRef = adminDb.collection('integrationConfigs').doc(integrationId);
  const snap = await docRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', `Integration '${integrationId}' not found.`);
  }
  const existing = snap.data() as IntegrationDocRecord;
  const secrets = await readIntegrationSecrets(integrationId, existing.version || 1);
  const testResult = await performRealConnectionTest(existing, secrets);
  const now = new Date().toISOString();

  const updateFields: Partial<IntegrationDocRecord> = {
    lastTestedAt: now,
    lastErrorCode: testResult.code,
    lastTestMessage: testResult.message,
    connectionStatus: testResult.success
      ? 'connected'
      : testResult.code === 'missing_configuration'
      ? existing.isEnabled
        ? 'not_configured'
        : 'disabled'
      : 'error',
    updatedAt: now,
  };
  if (testResult.success) {
    updateFields.lastSuccessfulConnection = now;
  } else {
    updateFields.lastFailedConnection = now;
  }

  await docRef.update(updateFields);
  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'INTEGRATION_CONNECTION_TESTED',
    targetCollection: 'integrationConfigs',
    targetId: integrationId,
    details: { code: testResult.code, success: testResult.success, latencyMs: testResult.latencyMs },
    result: testResult.success ? 'SUCCESS' : 'FAILURE',
  });

  const updatedSnap = await docRef.get();
  return {
    ...testResult,
    integrationId,
    testedAt: now,
    integration: sanitizeDocForFrontend(updatedSnap.data() as IntegrationDocRecord),
  };
});

export const getIntegrationStatus = onCall(async (request) => {
  await requireAdmin(request, 'manageIntegrations');
  const integrationId = assertNonEmptyString(request.data?.integrationId, 'integrationId', 120);

  const snap = await adminDb.collection('integrationConfigs').doc(integrationId).get();
  if (!snap.exists) {
    throw new HttpsError('not-found', `Integration '${integrationId}' not found.`);
  }
  const sanitized = sanitizeDocForFrontend(snap.data() as IntegrationDocRecord);
  return {
    integrationId: sanitized.integrationId,
    isEnabled: sanitized.isEnabled,
    isConfigured: sanitized.isConfigured,
    connectionStatus: sanitized.connectionStatus,
    lastTestedAt: sanitized.lastTestedAt,
    lastSuccessfulConnection: sanitized.lastSuccessfulConnection,
    lastFailedConnection: sanitized.lastFailedConnection,
    lastErrorCode: sanitized.lastErrorCode,
    lastTestMessage: sanitized.lastTestMessage,
    updatedAt: sanitized.updatedAt,
    maskedSecrets: sanitized.maskedSecrets,
  };
});
