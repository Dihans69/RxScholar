import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { getApps, getApp, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import firebaseAppletConfig from '../../firebase-applet-config.json';
import {
  INTEGRATION_CATEGORIES,
  type IntegrationCategory,
  type IntegrationConfigDoc,
  type IntegrationConnectionStatus,
  type IntegrationPublicConfig,
  type IntegrationTestResult,
  type IntegrationTestResultCode,
} from '../types/firebasePhase1';

type SecretField = 'apiKey' | 'secretKey' | 'webhookSecret';

interface EncryptedFieldPayload {
  iv: string;
  tag: string;
  ciphertext: string;
}

interface SecretVaultRecord {
  integrationId: string;
  encryptedFields: Partial<Record<SecretField, EncryptedFieldPayload>>;
  maskedSecrets: Partial<Record<SecretField, string>>;
  updatedBy: string;
  updatedAt: string;
}

interface PersistedVaultState {
  configs: Record<string, IntegrationConfigDoc>;
  secrets: Record<string, SecretVaultRecord>;
}

const SECRET_LIKE_KEYS = new Set([
  'apikey',
  'api_key',
  'secret',
  'secretkey',
  'secret_key',
  'keysecret',
  'key_secret',
  'webhooksecret',
  'webhook_secret',
  'privatekey',
  'private_key',
  'password',
  'token',
  'accesstoken',
  'refreshtoken',
  'bearer',
  'authorization',
  'credentials',
  'smtppassword',
]);

const VAULT_FILE = path.join(process.cwd(), '.data', 'integrations-vault.enc.json');
const CACHE_TTL_MS = 60_000;

export function maskSecret(value?: string | null): string | undefined {
  if (!value || typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.length <= 4) return '••••••••';
  return `••••••••${trimmed.slice(-4)}`;
}

export function sanitizePublicConfig(input: unknown): IntegrationPublicConfig {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    if (SECRET_LIKE_KEYS.has(key.toLowerCase())) continue;
    if (val === undefined) continue;
    if (val === null || typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      clean[key] = typeof val === 'string' ? val.trim() : val;
    } else if (key === 'other' && typeof val === 'object' && !Array.isArray(val)) {
      const otherClean: Record<string, string> = {};
      for (const [ok, ov] of Object.entries(val as Record<string, unknown>)) {
        if (SECRET_LIKE_KEYS.has(ok.toLowerCase())) continue;
        if (ov !== undefined && ov !== null) {
          otherClean[ok] = String(ov).trim();
        }
      }
      clean.other = otherClean;
    }
  }
  return clean as IntegrationPublicConfig;
}

export function validateHttpsUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid endpoint URL format.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS endpoints are permitted for external integrations.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Endpoint URL must not embed credentials.');
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    throw new Error('Internal or loopback hostnames are not permitted.');
  }
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      throw new Error('Private, loopback, or metadata IP addresses are not permitted.');
    }
  }
  if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) {
    throw new Error('Private IPv6 addresses are not permitted.');
  }
  return parsed;
}

function getMasterKeyBuffer(): Buffer {
  const seed =
    process.env.INTEGRATION_MASTER_KEY ||
    process.env.ADMIN_BOOTSTRAP_SECRET ||
    process.env.FIREBASE_PROJECT_ID ||
    firebaseAppletConfig.projectId ||
    'rxscholar-integration-vault-v1';
  return createHash('sha256').update(`rxscholar-vault:${seed}`).digest();
}

function encryptSecret(plaintext: string): EncryptedFieldPayload {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getMasterKeyBuffer(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return {
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
}

function decryptSecret(payload: EncryptedFieldPayload): string {
  const decipher = createDecipheriv(
    'aes-256-gcm',
    getMasterKeyBuffer(),
    Buffer.from(payload.iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(payload.tag, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(payload.ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}

function slugifyId(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
}

interface CatalogSeed {
  integrationId: string;
  name: string;
  provider: string;
  category: IntegrationCategory;
  description: string;
  publicConfig: IntegrationPublicConfig;
  requiredFields: string[];
  secretFields: SecretField[];
  documentationUrl: string;
  setupInstructions: string;
}

const INITIAL_CATALOG: CatalogSeed[] = [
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
    setupInstructions: 'Store your Gemini API key via Update Secrets and pick the default Gemini model (e.g. gemini-4-hydrogen or gemini-2.5-flash).',
  },
  {
    integrationId: 'firebase',
    name: 'Firebase Core & Auth',
    provider: 'firebase',
    category: 'Authentication Services',
    description: 'Firebase Authentication, Cloud Firestore database, and App Check configuration.',
    publicConfig: {
      projectId: firebaseAppletConfig.projectId,
      applicationId: firebaseAppletConfig.appId,
      other: {
        firestoreDatabaseId: firebaseAppletConfig.firestoreDatabaseId || '(default)',
      },
    },
    requiredFields: ['projectId', 'applicationId'],
    secretFields: [],
    documentationUrl: 'https://firebase.google.com/docs',
    setupInstructions: 'Ensure Project ID, Web Application ID, and Firestore Database ID match your Firebase Console project.',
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
    setupInstructions: 'Configure NCBI tool name & email. Adding an optional NCBI API key raises rate limits from 3 to 10 req/sec.',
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
    setupInstructions: 'Provide a contact email for polite-pool priority. Add an optional OpenAlex API key if provisioned.',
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
    setupInstructions: 'Public REST endpoint requires no API key; verify connectivity with Test Connection.',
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
    setupInstructions: 'Public PUG REST service requires no API key.',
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
    integrationId: 'clinicaltrials',
    name: 'ClinicalTrials.gov v2 API',
    provider: 'clinicaltrials',
    category: 'Research Databases',
    description: 'Live clinical study protocols, trial phases, interventions, and recruitment status.',
    publicConfig: {
      endpoint: 'https://clinicaltrials.gov/api/v2/studies',
    },
    requiredFields: ['endpoint'],
    secretFields: [],
    documentationUrl: 'https://clinicaltrials.gov/data-api/api',
    setupInstructions: 'Public ClinicalTrials.gov v2 REST endpoint requires no API key.',
  },
  {
    integrationId: 'semantic_scholar',
    name: 'Semantic Scholar Graph API',
    provider: 'semantic_scholar',
    category: 'Research Databases',
    description: 'Academic paper graph, TLDRs, and citation counts with optional partner API key.',
    publicConfig: {
      endpoint: 'https://api.semanticscholar.org/graph/v1',
    },
    requiredFields: ['endpoint'],
    secretFields: ['apiKey'],
    documentationUrl: 'https://api.semanticscholar.org/',
    setupInstructions: 'Works with public shared limits; add an optional Semantic Scholar API key via Update Secrets for higher throughput.',
  },
  {
    integrationId: 'openfda',
    name: 'OpenFDA Drug & Adverse Events API',
    provider: 'openfda',
    category: 'Pharmaceutical Databases',
    description: 'FDA approved drug labels, boxed warnings, adverse events, and pharmacovigilance signals.',
    publicConfig: {
      endpoint: 'https://api.fda.gov/drug',
    },
    requiredFields: ['endpoint'],
    secretFields: ['apiKey'],
    documentationUrl: 'https://open.fda.gov/apis/drug/',
    setupInstructions: 'Works without a key for standard queries; add an optional OpenFDA API key via Update Secrets for higher daily limits.',
  },
  {
    integrationId: 'dailymed',
    name: 'NIH DailyMed SPL API',
    provider: 'dailymed',
    category: 'Pharmaceutical Databases',
    description: 'Official FDA Structured Product Labeling (SPL) monographs and clinical pharmacology sections.',
    publicConfig: {
      endpoint: 'https://dailymed.nlm.nih.gov/dailymed/services/v2',
    },
    requiredFields: ['endpoint'],
    secretFields: [],
    documentationUrl: 'https://dailymed.nlm.nih.gov/dailymed/app-support-web-services.cfm',
    setupInstructions: 'Public NIH DailyMed REST endpoint requires no API key.',
  },
  {
    integrationId: 'docking_engine',
    name: 'Molecular Docking Worker (AutoDock Vina / GNINA)',
    provider: 'docking_engine',
    category: 'Other External APIs',
    description: 'External HTTPS worker service running AutoDock Vina / Smina / GNINA for 3D protein-ligand docking.',
    publicConfig: {
      endpoint: '',
    },
    requiredFields: ['endpoint'],
    secretFields: ['apiKey'],
    documentationUrl: 'https://autodock-vina.readthedocs.io/',
    setupInstructions: 'Deploy an AutoDock Vina / GNINA worker container with an HTTPS POST /dock endpoint, configure its URL here, and optionally store its Bearer API key.',
  },
  {
    integrationId: 'admet_engine',
    name: 'Computational ADMET Predictor Service',
    provider: 'admet_engine',
    category: 'Other External APIs',
    description: 'External HTTPS microservice running ADMETlab / DeepChem / RDKit-trained models for computational pharmacokinetics and toxicity.',
    publicConfig: {
      endpoint: '',
    },
    requiredFields: ['endpoint'],
    secretFields: ['apiKey'],
    documentationUrl: 'https://admetmesh.scbdd.com/',
    setupInstructions: 'Connect a Python/FastAPI RDKit + DeepChem ADMET microservice over HTTPS POST /predict, configure its URL here, and store its API key if required.',
  },
  {
    integrationId: 'structure_prediction_engine',
    name: 'Protein Structure Prediction Worker (OpenFold / Chai-1 / ESMFold)',
    provider: 'structure_prediction_engine',
    category: 'Other External APIs',
    description: 'External GPU worker running OpenFold, Chai-1, AlphaFold implementation, or ESMFold for de novo structure prediction.',
    publicConfig: { endpoint: '' },
    requiredFields: ['endpoint'],
    secretFields: ['apiKey'],
    documentationUrl: 'https://github.com/aqlaboratory/openfold',
    setupInstructions: 'Deploy a GPU-backed HTTPS worker exposing POST /predict-structure and configure the endpoint URL and Bearer key.',
  },
  {
    integrationId: 'pocket_detection_engine',
    name: 'Binding Pocket Detection Worker (fpocket / P2Rank)',
    provider: 'pocket_detection_engine',
    category: 'Other External APIs',
    description: 'External worker running fpocket or P2Rank to detect and score druggable protein binding cavities.',
    publicConfig: { endpoint: '' },
    requiredFields: ['endpoint'],
    secretFields: ['apiKey'],
    documentationUrl: 'https://github.com/Discngine/fpocket',
    setupInstructions: 'Deploy an fpocket or P2Rank container exposing HTTPS POST /detect-pockets and enter its endpoint URL.',
  },
  {
    integrationId: 'virtual_screening_engine',
    name: 'Virtual Screening Queue Worker',
    provider: 'virtual_screening_engine',
    category: 'Other External APIs',
    description: 'Async batch compute worker running high-throughput docking/scoring across compound libraries.',
    publicConfig: { endpoint: '' },
    requiredFields: ['endpoint'],
    secretFields: ['apiKey'],
    documentationUrl: 'https://autodock-vina.readthedocs.io/',
    setupInstructions: 'Deploy an async Cloud Run / Docker batch queue exposing HTTPS POST /screen and configure the endpoint URL.',
  },
  {
    integrationId: 'md_engine',
    name: 'Molecular Dynamics Worker (GROMACS / OpenMM / MDTraj)',
    provider: 'md_engine',
    category: 'Other External APIs',
    description: 'External GPU compute service running GROMACS, OpenMM, and MDTraj simulations and trajectory analyses.',
    publicConfig: { endpoint: '' },
    requiredFields: ['endpoint'],
    secretFields: ['apiKey'],
    documentationUrl: 'https://openmm.org/',
    setupInstructions: 'Deploy a GPU-enabled GROMACS or OpenMM worker exposing HTTPS POST /simulate and configure its endpoint URL.',
  },
  {
    integrationId: 'lead_optimization_engine',
    name: 'Lead Optimization & RDKit Validation Worker',
    provider: 'lead_optimization_engine',
    category: 'Other External APIs',
    description: 'External RDKit + medicinal chemistry worker for chemical validation, Morgan fingerprints, and analogue generation.',
    publicConfig: { endpoint: '' },
    requiredFields: ['endpoint'],
    secretFields: ['apiKey'],
    documentationUrl: 'https://www.rdkit.org/docs/',
    setupInstructions: 'Deploy a Python FastAPI RDKit worker exposing HTTPS POST /optimize and configure its endpoint URL.',
  },
  {
    integrationId: 'blast_engine',
    name: 'Sequence Similarity Search Worker (BLAST+)',
    provider: 'blast_engine',
    category: 'Other External APIs',
    description: 'External NCBI BLAST+ / MMseqs2 sequence homology worker for FASTA similarity searches.',
    publicConfig: { endpoint: '' },
    requiredFields: ['endpoint'],
    secretFields: ['apiKey'],
    documentationUrl: 'https://blast.ncbi.nlm.nih.gov/',
    setupInstructions: 'Deploy a BLAST+ / MMseqs2 HTTPS endpoint or configure your institutional proxy URL.',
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
    setupInstructions: 'Store Razorpay Key ID (API Key), Key Secret (Secret Key), and Webhook Secret securely via Update Secrets.',
  },
  {
    integrationId: 'email',
    name: 'Email & Notification Provider',
    provider: 'email',
    category: 'Email and Notification Services',
    description: 'Transactional notifications, admin alerts, and user lifecycle email dispatch.',
    publicConfig: {
      endpoint: 'https://api.resend.com',
      senderId: 'noreply@rxscholar.edu',
      other: { providerFlavor: 'resend' },
    },
    requiredFields: ['apiKey', 'senderId'],
    secretFields: ['apiKey'],
    documentationUrl: 'https://resend.com/docs/api-reference/introduction',
    setupInstructions: 'Configure your verified sender email/ID and provider HTTPS endpoint, then store your API key via Update Secrets.',
  },
  {
    integrationId: 'cloud_storage',
    name: 'Firebase Cloud Storage',
    provider: 'cloud_storage',
    category: 'Cloud Services',
    description: 'Bucket storage for educational attachments, generated diagrams, and monograph exports.',
    publicConfig: {
      projectId: firebaseAppletConfig.projectId,
      bucketName: firebaseAppletConfig.storageBucket,
    },
    requiredFields: ['bucketName'],
    secretFields: [],
    documentationUrl: 'https://firebase.google.com/docs/storage',
    setupInstructions: 'Verify the Cloud Storage bucket name and ensure storage.rules are deployed.',
  },
];

function computeIsConfigured(
  requiredFields: string[],
  publicConfig: IntegrationPublicConfig,
  maskedSecrets: IntegrationConfigDoc['maskedSecrets']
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

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

class IntegrationConfigServiceClass {
  private configs = new Map<string, IntegrationConfigDoc>();
  private secrets = new Map<string, SecretVaultRecord>();
  private runtimeCache = new Map<
    string,
    { version: number; expiresAt: number; secrets: Partial<Record<SecretField, string>> }
  >();
  private cachedGeminiClient: { version: number; apiKey: string; client: GoogleGenAI } | null = null;
  private adminAppInstance: App | null = null;
  private adminFirestoreUnavailable = false;
  private firestoreHydrated = false;

  constructor() {
    this.loadFromDisk();
    this.ensureCatalogSeeded();
  }

  private getAdminApp(): App | null {
    if (this.adminAppInstance) return this.adminAppInstance;
    try {
      this.adminAppInstance =
        getApps().length === 0
          ? initializeApp({ projectId: firebaseAppletConfig.projectId })
          : getApp();
      return this.adminAppInstance;
    } catch {
      return null;
    }
  }

  public getAdminFirestore(): Firestore | null {
    if (this.adminFirestoreUnavailable) return null;
    const app = this.getAdminApp();
    if (!app) return null;
    try {
      const dbId = firebaseAppletConfig.firestoreDatabaseId;
      return dbId && dbId !== '(default)' ? getFirestore(app, dbId) : getFirestore(app);
    } catch {
      this.adminFirestoreUnavailable = true;
      return null;
    }
  }

  public async verifyFirebaseIdToken(idToken: string): Promise<{
    uid: string;
    email: string;
    admin: boolean;
    superAdmin: boolean;
    manageIntegrations: boolean;
    manageIntegrationSecrets: boolean;
    manageResearch: boolean;
    permissions: Record<string, boolean>;
  } | null> {
    const app = this.getAdminApp();
    if (!app) return null;
    try {
      const decoded = await getAuth(app).verifyIdToken(idToken);
      const isSuperAdmin = decoded.superAdmin === true;
      const isAdminClaim = decoded.admin === true || isSuperAdmin;
      if (!isAdminClaim) return null;

      const defaultPerms: Record<string, boolean> = {
        manageUsers: isSuperAdmin,
        manageContent: isSuperAdmin || isAdminClaim,
        manageEquipment: isSuperAdmin || isAdminClaim,
        manageResearch: isSuperAdmin || isAdminClaim,
        manageMemberships: isSuperAdmin,
        manageSystemSettings: isSuperAdmin,
        viewAuditLogs: isSuperAdmin,
        manageIntegrations: isSuperAdmin,
        manageIntegrationSecrets: isSuperAdmin,
        manageAIModels: isSuperAdmin,
        manageAIPrompts: isSuperAdmin,
        manageAIConfigurations: isSuperAdmin,
        manageAIUsage: isSuperAdmin,
        manageResearchAnalysis: isSuperAdmin || isAdminClaim,
        manageGeneratedContent: isSuperAdmin || isAdminClaim,
        approveAIContent: isSuperAdmin,
        publishAIContent: isSuperAdmin,
        manageWritingStudio: isSuperAdmin,
        manageDocumentTypes: isSuperAdmin,
        manageTemplates: isSuperAdmin,
        manageWritingPrompts: isSuperAdmin,
        manageAIWritingSettings: isSuperAdmin,
        manageWritingMembership: isSuperAdmin,
        viewWritingAnalytics: isSuperAdmin,
        manageWritingContent: isSuperAdmin,
        managePharmacyNotes: isSuperAdmin,
        managePharmacyCatalogue: isSuperAdmin,
        managePharmacyTemplates: isSuperAdmin,
        managePharmacyPrompts: isSuperAdmin,
        managePharmacyAISettings: isSuperAdmin,
        managePharmacySources: isSuperAdmin,
        managePharmacyMembership: isSuperAdmin,
        viewPharmacyAnalytics: isSuperAdmin,
        publishPharmacyNotes: isSuperAdmin,
        manageAcademyContent: isSuperAdmin,
        manageAcademySettings: isSuperAdmin,
        viewAcademyAnalytics: isSuperAdmin,
        manageResearchLab: isSuperAdmin || isAdminClaim,
        manageDrugLab: isSuperAdmin || isAdminClaim,
        manageDrugDataSources: isSuperAdmin,
        manageComputationalServices: isSuperAdmin,
        manageResearchContent: isSuperAdmin || isAdminClaim,
        manageResearchSettings: isSuperAdmin,
        managePVReports: isSuperAdmin || isAdminClaim,
        managePVReviewer: isSuperAdmin || isAdminClaim,
        managePVMedicalReview: isSuperAdmin,
        managePVSafetyAlerts: isSuperAdmin,
        managePVTerminology: isSuperAdmin,
        managePVSettings: isSuperAdmin,
        viewPVAuditLogs: isSuperAdmin,
        exportPVPatientData: isSuperAdmin,
        manageIndustrialContent: isSuperAdmin || isAdminClaim,
        manageIndustrialEquipment: isSuperAdmin || isAdminClaim,
        manageIndustrialSettings: isSuperAdmin,
        viewIndustrialAnalytics: isSuperAdmin || isAdminClaim,
        approveIndustrialContent: isSuperAdmin,
        managePharmaLabContent: isSuperAdmin || isAdminClaim,
        managePharmaLabSettings: isSuperAdmin,
        manageSSTMethods: isSuperAdmin || isAdminClaim,
        approveSSTCriteria: isSuperAdmin,
        reviewSSTAnalyses: isSuperAdmin || isAdminClaim,
        manageSSTSettings: isSuperAdmin,
        manageChromatogramContent: isSuperAdmin || isAdminClaim,
        reviewChromatogramAnalyses: isSuperAdmin || isAdminClaim,
        transferChromatogramToSST: isSuperAdmin || isAdminClaim,
        manageChromatogramSettings: isSuperAdmin,
        manageGCMethods: isSuperAdmin || isAdminClaim,
        approveGCCriteria: isSuperAdmin,
        reviewGCAnalyses: isSuperAdmin || isAdminClaim,
        manageHPTLCMethods: isSuperAdmin || isAdminClaim,
        approveHPTLCCriteria: isSuperAdmin,
        reviewHPTLCAnalyses: isSuperAdmin || isAdminClaim,
        managePhase4Settings: isSuperAdmin,
        manageDissolutionMethods: isSuperAdmin,
        approveDissolutionCriteria: isSuperAdmin,
        reviewDissolutionAnalyses: isSuperAdmin,
        manageDissolutionSettings: isSuperAdmin,
        managePharmaSuiteContent: isSuperAdmin || isAdminClaim,
        reviewPharmaSuiteRecords: isSuperAdmin || isAdminClaim,
        approvePharmaSuiteRecords: isSuperAdmin,
        managePharmaSuiteSettings: isSuperAdmin,
        managePharmaNews: isSuperAdmin || isAdminClaim,
        approvePharmaNews: isSuperAdmin,
        managePharmaNewsSettings: isSuperAdmin,
        manageLiteratureProviders: isSuperAdmin,
        manageLiteratureSettings: isSuperAdmin,
        reviewLiteratureDuplicates: isSuperAdmin || isAdminClaim,
        manageDiscoveryAI: isSuperAdmin || isAdminClaim,
        manageDiscoveryProviders: isSuperAdmin,
        manageDataIntegrity: isSuperAdmin,
        reviewDuplicateRecords: isSuperAdmin || isAdminClaim,
      };

      const fsDb = this.getAdminFirestore();
      if (fsDb) {
        try {
          const profileSnap = await fsDb.collection('adminProfiles').doc(decoded.uid).get();
          if (profileSnap.exists) {
            const p = profileSnap.data() as {
              status?: string;
              adminRole?: string;
              permissions?: Record<string, boolean>;
            };
            if (p.status !== 'active') return null;
            if (p.adminRole === 'super_admin' && isSuperAdmin) {
              for (const k of Object.keys(defaultPerms)) {
                defaultPerms[k] = true;
              }
            } else if (p.permissions) {
              for (const k of Object.keys(defaultPerms)) {
                defaultPerms[k] = p.permissions[k] === true;
              }
            }
          }
        } catch {
          // Preview IAM may forbid Admin SDK Firestore read; rely on verified ID token claims
        }
      }

      return {
        uid: decoded.uid,
        email: decoded.email || 'admin@rxscholar.edu',
        admin: isAdminClaim,
        superAdmin: isSuperAdmin,
        manageIntegrations: defaultPerms.manageIntegrations,
        manageIntegrationSecrets: defaultPerms.manageIntegrationSecrets,
        manageResearch: defaultPerms.manageResearch,
        permissions: defaultPerms,
      };
    } catch {
      return null;
    }
  }

  public async verifyFirebaseUserToken(idToken: string): Promise<{
    uid: string;
    email?: string;
    admin: boolean;
    superAdmin: boolean;
  } | null> {
    const app = this.getAdminApp();
    if (!app) return null;
    try {
      const decoded = await getAuth(app).verifyIdToken(idToken);
      return {
        uid: decoded.uid,
        email: decoded.email || undefined,
        admin: decoded.admin === true || decoded.superAdmin === true,
        superAdmin: decoded.superAdmin === true,
      };
    } catch {
      return null;
    }
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(VAULT_FILE)) return;
      const raw = fs.readFileSync(VAULT_FILE, 'utf8');
      const parsed = JSON.parse(raw) as PersistedVaultState;
      if (parsed?.configs) {
        for (const [id, cfg] of Object.entries(parsed.configs)) {
          this.configs.set(id, cfg);
        }
      }
      if (parsed?.secrets) {
        for (const [id, sec] of Object.entries(parsed.secrets)) {
          this.secrets.set(id, sec);
        }
      }
    } catch {
      // Safe fallback to in-memory + catalog seed
    }
  }

  private persistToDisk(): void {
    try {
      const dir = path.dirname(VAULT_FILE);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const state: PersistedVaultState = {
        configs: Object.fromEntries(this.configs.entries()),
        secrets: Object.fromEntries(this.secrets.entries()),
      };
      fs.writeFileSync(VAULT_FILE, JSON.stringify(state, null, 2), { mode: 0o600 });
    } catch {
      // Read-only filesystem safe fallback
    }
  }

  private async syncConfigToFirestore(doc: IntegrationConfigDoc): Promise<void> {
    const fsDb = this.getAdminFirestore();
    if (!fsDb) return;
    try {
      await fsDb.collection('integrationConfigs').doc(doc.integrationId).set(doc, { merge: true });
    } catch {
      this.adminFirestoreUnavailable = true;
    }
  }

  private async syncSecretToFirestore(record: SecretVaultRecord): Promise<void> {
    const fsDb = this.getAdminFirestore();
    if (!fsDb) return;
    try {
      await fsDb.collection('integrationSecrets').doc(record.integrationId).set(record, { merge: true });
    } catch {
      this.adminFirestoreUnavailable = true;
    }
  }

  private async hydrateFromFirestoreOnce(): Promise<void> {
    if (this.firestoreHydrated || this.adminFirestoreUnavailable) return;
    const fsDb = this.getAdminFirestore();
    if (!fsDb) return;
    this.firestoreHydrated = true;
    try {
      const snap = await fsDb.collection('integrationConfigs').get();
      for (const docSnap of snap.docs) {
        const remote = docSnap.data() as IntegrationConfigDoc;
        const local = this.configs.get(docSnap.id);
        if (!local || (remote.version || 0) >= (local.version || 0)) {
          this.configs.set(docSnap.id, remote);
        }
      }
      const secSnap = await fsDb.collection('integrationSecrets').get();
      for (const secDoc of secSnap.docs) {
        const remoteSec = secDoc.data() as SecretVaultRecord;
        this.secrets.set(secDoc.id, remoteSec);
      }
      this.runtimeCache.clear();
    } catch {
      this.adminFirestoreUnavailable = true;
    }
  }

  private getEnvSecretFallback(integrationId: string): Partial<Record<SecretField, string>> {
    const out: Partial<Record<SecretField, string>> = {};
    if (integrationId === 'gemini') {
      const k = (process.env.GEMINI_API_KEY || '').trim();
      if (k && k !== 'MY_GEMINI_API_KEY') out.apiKey = k;
    } else if (integrationId === 'pubmed') {
      const k = (process.env.NCBI_API_KEY || '').trim();
      if (k) out.apiKey = k;
    } else if (integrationId === 'openalex') {
      const k = (process.env.OPENALEX_API_KEY || '').trim();
      if (k) out.apiKey = k;
    } else if (integrationId === 'razorpay') {
      if (process.env.RAZORPAY_KEY_ID) out.apiKey = process.env.RAZORPAY_KEY_ID.trim();
      if (process.env.RAZORPAY_KEY_SECRET) out.secretKey = process.env.RAZORPAY_KEY_SECRET.trim();
      if (process.env.RAZORPAY_WEBHOOK_SECRET) out.webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET.trim();
    } else if (integrationId === 'email') {
      if (process.env.EMAIL_PROVIDER_API_KEY) out.apiKey = process.env.EMAIL_PROVIDER_API_KEY.trim();
    }
    return out;
  }

  private getEffectiveMaskedSecrets(integrationId: string): IntegrationConfigDoc['maskedSecrets'] {
    const masks: IntegrationConfigDoc['maskedSecrets'] = {};
    const envFallback = this.getEnvSecretFallback(integrationId);
    for (const field of ['apiKey', 'secretKey', 'webhookSecret'] as SecretField[]) {
      if (envFallback[field]) masks[field] = maskSecret(envFallback[field]);
    }
    const vaultRec = this.secrets.get(integrationId);
    if (vaultRec?.maskedSecrets) {
      for (const field of ['apiKey', 'secretKey', 'webhookSecret'] as SecretField[]) {
        if (vaultRec.maskedSecrets[field]) masks[field] = vaultRec.maskedSecrets[field];
      }
    }
    return masks;
  }

  private ensureCatalogSeeded(): void {
    const now = new Date().toISOString();
    let changed = false;
    for (const tpl of INITIAL_CATALOG) {
      if (this.configs.has(tpl.integrationId)) continue;
      const maskedSecrets = this.getEffectiveMaskedSecrets(tpl.integrationId);
      const isConfigured = computeIsConfigured(tpl.requiredFields, tpl.publicConfig, maskedSecrets);
      const doc: IntegrationConfigDoc = {
        integrationId: tpl.integrationId,
        name: tpl.name,
        provider: tpl.provider,
        category: tpl.category,
        description: tpl.description,
        isEnabled: true,
        isConfigured,
        isCustom: false,
        publicConfig: tpl.publicConfig,
        secretReferences: {
          ...(tpl.secretFields.includes('apiKey') ? { apiKeySecretName: `vault:${tpl.integrationId}:apiKey` } : {}),
          ...(tpl.secretFields.includes('secretKey') ? { secretKeySecretName: `vault:${tpl.integrationId}:secretKey` } : {}),
          ...(tpl.secretFields.includes('webhookSecret') ? { webhookSecretName: `vault:${tpl.integrationId}:webhookSecret` } : {}),
        },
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
        createdBy: 'system',
        updatedBy: 'system',
        createdAt: now,
        updatedAt: now,
      };
      this.configs.set(tpl.integrationId, doc);
      changed = true;
    }
    if (changed) this.persistToDisk();
  }

  private sanitizeForResponse(doc: IntegrationConfigDoc): IntegrationConfigDoc {
    const publicConfig = sanitizePublicConfig(doc.publicConfig);
    const maskedSecrets = this.getEffectiveMaskedSecrets(doc.integrationId);
    const isConfigured = computeIsConfigured(doc.requiredFields || [], publicConfig, maskedSecrets);
    return {
      ...doc,
      publicConfig,
      maskedSecrets,
      isConfigured,
    };
  }

  public invalidateCache(integrationId?: string): void {
    if (integrationId) {
      this.runtimeCache.delete(integrationId);
      if (integrationId === 'gemini') {
        this.cachedGeminiClient = null;
      }
    } else {
      this.runtimeCache.clear();
      this.cachedGeminiClient = null;
    }
  }

  public async listIntegrations(filters?: { category?: string; search?: string }): Promise<IntegrationConfigDoc[]> {
    await this.hydrateFromFirestoreOnce();
    this.ensureCatalogSeeded();

    let items = Array.from(this.configs.values())
      .map((d) => this.sanitizeForResponse(d))
      .sort((a, b) => a.name.localeCompare(b.name));

    if (filters?.category && filters.category !== 'All') {
      items = items.filter((item) => item.category === filters.category);
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      items = items.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.provider.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.description || '').toLowerCase().includes(q)
      );
    }
    return items;
  }

  public async getIntegrationStatus(integrationId: string): Promise<IntegrationConfigDoc | null> {
    await this.hydrateFromFirestoreOnce();
    const doc = this.configs.get(integrationId);
    return doc ? this.sanitizeForResponse(doc) : null;
  }

  public async createIntegration(
    input: {
      integrationId?: string;
      name: string;
      provider?: string;
      category: IntegrationCategory;
      description?: string;
      publicConfig?: IntegrationPublicConfig;
      requiredFields?: string[];
      secretFields?: SecretField[];
      secrets?: Partial<Record<SecretField, string>>;
      isEnabled?: boolean;
      documentationUrl?: string;
      setupInstructions?: string;
    },
    actorUid: string,
    canManageSecrets: boolean
  ): Promise<IntegrationConfigDoc> {
    await this.hydrateFromFirestoreOnce();
    if (!input.name?.trim()) throw new Error('Integration name is required.');
    if (!INTEGRATION_CATEGORIES.includes(input.category)) {
      throw new Error(`Invalid integration category: ${input.category}`);
    }

    const provider = slugifyId(input.provider || input.name) || 'custom';
    const integrationId = input.integrationId?.trim()
      ? slugifyId(input.integrationId.trim())
      : `${provider}_${Date.now().toString(36)}`;
    if (!integrationId) throw new Error('Unable to generate integrationId.');
    if (this.configs.has(integrationId)) {
      throw new Error(`Integration '${integrationId}' already exists.`);
    }

    const publicConfig = sanitizePublicConfig(input.publicConfig || {});
    if (publicConfig.endpoint) {
      validateHttpsUrl(publicConfig.endpoint);
    }

    const requiredFields = Array.isArray(input.requiredFields) ? input.requiredFields.slice(0, 15) : [];
    const secretFields = Array.isArray(input.secretFields)
      ? input.secretFields.filter((f): f is SecretField => f === 'apiKey' || f === 'secretKey' || f === 'webhookSecret')
      : [];

    if (input.secrets && Object.values(input.secrets).some((v) => typeof v === 'string' && v.trim() !== '')) {
      if (!canManageSecrets) {
        throw new Error('Only Super Administrators or authorized secret managers can set integration secrets.');
      }
      await this.writeSecretsInternal(integrationId, input.secrets, actorUid);
    }

    const maskedSecrets = this.getEffectiveMaskedSecrets(integrationId);
    const isEnabled = input.isEnabled !== false;
    const isConfigured = computeIsConfigured(requiredFields, publicConfig, maskedSecrets);
    const now = new Date().toISOString();

    const doc: IntegrationConfigDoc = {
      integrationId,
      name: input.name.trim().slice(0, 120),
      provider,
      category: input.category,
      description: (input.description || '').trim().slice(0, 500),
      isEnabled,
      isConfigured,
      isCustom: true,
      publicConfig,
      secretReferences: {
        ...(maskedSecrets.apiKey ? { apiKeySecretName: `vault:${integrationId}:apiKey` } : {}),
        ...(maskedSecrets.secretKey ? { secretKeySecretName: `vault:${integrationId}:secretKey` } : {}),
        ...(maskedSecrets.webhookSecret ? { webhookSecretName: `vault:${integrationId}:webhookSecret` } : {}),
      },
      maskedSecrets,
      requiredFields,
      secretFields,
      documentationUrl: input.documentationUrl?.trim(),
      setupInstructions: input.setupInstructions?.trim(),
      connectionStatus: !isEnabled ? 'disabled' : isConfigured ? 'disconnected' : 'not_configured',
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

    this.configs.set(integrationId, doc);
    this.persistToDisk();
    await this.syncConfigToFirestore(doc);
    return this.sanitizeForResponse(doc);
  }

  public async updateIntegration(
    integrationId: string,
    updates: {
      name?: string;
      description?: string;
      category?: IntegrationCategory;
      publicConfig?: IntegrationPublicConfig;
      requiredFields?: string[];
      documentationUrl?: string;
      setupInstructions?: string;
    },
    actorUid: string
  ): Promise<IntegrationConfigDoc> {
    await this.hydrateFromFirestoreOnce();
    const existing = this.configs.get(integrationId);
    if (!existing) throw new Error(`Integration '${integrationId}' not found.`);

    const nextPublicConfig = updates.publicConfig
      ? sanitizePublicConfig(updates.publicConfig)
      : existing.publicConfig;
    if (nextPublicConfig.endpoint) {
      validateHttpsUrl(nextPublicConfig.endpoint);
    }
    if (updates.category && !INTEGRATION_CATEGORIES.includes(updates.category)) {
      throw new Error(`Invalid category '${updates.category}'.`);
    }

    const nextRequired = Array.isArray(updates.requiredFields)
      ? updates.requiredFields.slice(0, 15)
      : existing.requiredFields;
    const maskedSecrets = this.getEffectiveMaskedSecrets(integrationId);
    const isConfigured = computeIsConfigured(nextRequired, nextPublicConfig, maskedSecrets);
    const now = new Date().toISOString();

    const next: IntegrationConfigDoc = {
      ...existing,
      name: updates.name?.trim() ? updates.name.trim().slice(0, 120) : existing.name,
      description: updates.description !== undefined ? updates.description.trim().slice(0, 500) : existing.description,
      category: updates.category || existing.category,
      publicConfig: nextPublicConfig,
      requiredFields: nextRequired,
      documentationUrl:
        updates.documentationUrl !== undefined ? updates.documentationUrl.trim() : existing.documentationUrl,
      setupInstructions:
        updates.setupInstructions !== undefined ? updates.setupInstructions.trim() : existing.setupInstructions,
      maskedSecrets,
      isConfigured,
      connectionStatus: !existing.isEnabled
        ? 'disabled'
        : isConfigured
        ? existing.connectionStatus === 'not_configured'
          ? 'disconnected'
          : existing.connectionStatus
        : 'not_configured',
      version: (existing.version || 1) + 1,
      updatedBy: actorUid,
      updatedAt: now,
    };

    this.configs.set(integrationId, next);
    this.invalidateCache(integrationId);
    this.persistToDisk();
    await this.syncConfigToFirestore(next);
    return this.sanitizeForResponse(next);
  }

  private async writeSecretsInternal(
    integrationId: string,
    incoming: Partial<Record<SecretField, string>>,
    actorUid: string
  ): Promise<SecretVaultRecord> {
    const existing = this.secrets.get(integrationId) || {
      integrationId,
      encryptedFields: {},
      maskedSecrets: {},
      updatedBy: actorUid,
      updatedAt: new Date().toISOString(),
    };

    const nextEncrypted = { ...existing.encryptedFields };
    const nextMasked = { ...existing.maskedSecrets };
    const fields: SecretField[] = ['apiKey', 'secretKey', 'webhookSecret'];

    for (const field of fields) {
      const val = incoming[field];
      if (val === undefined) continue;
      const trimmed = val.trim();
      if (trimmed === '') {
        delete nextEncrypted[field];
        delete nextMasked[field];
      } else {
        nextEncrypted[field] = encryptSecret(trimmed);
        nextMasked[field] = maskSecret(trimmed);
      }
    }

    const nextRecord: SecretVaultRecord = {
      integrationId,
      encryptedFields: nextEncrypted,
      maskedSecrets: nextMasked,
      updatedBy: actorUid,
      updatedAt: new Date().toISOString(),
    };

    this.secrets.set(integrationId, nextRecord);
    await this.syncSecretToFirestore(nextRecord);
    return nextRecord;
  }

  public async updateIntegrationSecrets(
    integrationId: string,
    incoming: Partial<Record<SecretField, string>>,
    actorUid: string
  ): Promise<IntegrationConfigDoc> {
    await this.hydrateFromFirestoreOnce();
    const existing = this.configs.get(integrationId);
    if (!existing) throw new Error(`Integration '${integrationId}' not found.`);

    const hasAnyField =
      typeof incoming.apiKey === 'string' ||
      typeof incoming.secretKey === 'string' ||
      typeof incoming.webhookSecret === 'string';
    if (!hasAnyField) {
      throw new Error('Provide at least one secret field to update.');
    }

    await this.writeSecretsInternal(integrationId, incoming, actorUid);
    const maskedSecrets = this.getEffectiveMaskedSecrets(integrationId);
    const isConfigured = computeIsConfigured(existing.requiredFields || [], existing.publicConfig || {}, maskedSecrets);
    const now = new Date().toISOString();

    const next: IntegrationConfigDoc = {
      ...existing,
      secretReferences: {
        apiKeySecretName: maskedSecrets.apiKey ? `vault:${integrationId}:apiKey` : undefined,
        secretKeySecretName: maskedSecrets.secretKey ? `vault:${integrationId}:secretKey` : undefined,
        webhookSecretName: maskedSecrets.webhookSecret ? `vault:${integrationId}:webhookSecret` : undefined,
      },
      maskedSecrets,
      isConfigured,
      connectionStatus: !existing.isEnabled ? 'disabled' : isConfigured ? 'disconnected' : 'not_configured',
      version: (existing.version || 1) + 1,
      updatedBy: actorUid,
      updatedAt: now,
    };

    this.configs.set(integrationId, next);
    this.invalidateCache(integrationId);
    this.persistToDisk();
    await this.syncConfigToFirestore(next);
    return this.sanitizeForResponse(next);
  }

  public async toggleIntegration(
    integrationId: string,
    isEnabled: boolean,
    actorUid: string
  ): Promise<IntegrationConfigDoc> {
    await this.hydrateFromFirestoreOnce();
    const existing = this.configs.get(integrationId);
    if (!existing) throw new Error(`Integration '${integrationId}' not found.`);

    const maskedSecrets = this.getEffectiveMaskedSecrets(integrationId);
    const isConfigured = computeIsConfigured(existing.requiredFields || [], existing.publicConfig || {}, maskedSecrets);
    const next: IntegrationConfigDoc = {
      ...existing,
      isEnabled,
      connectionStatus: !isEnabled ? 'disabled' : isConfigured ? 'disconnected' : 'not_configured',
      version: (existing.version || 1) + 1,
      updatedBy: actorUid,
      updatedAt: new Date().toISOString(),
    };

    this.configs.set(integrationId, next);
    this.invalidateCache(integrationId);
    this.persistToDisk();
    await this.syncConfigToFirestore(next);
    return this.sanitizeForResponse(next);
  }

  public async deleteIntegration(integrationId: string): Promise<void> {
    await this.hydrateFromFirestoreOnce();
    if (!this.configs.has(integrationId)) {
      throw new Error(`Integration '${integrationId}' not found.`);
    }
    this.configs.delete(integrationId);
    this.secrets.delete(integrationId);
    this.invalidateCache(integrationId);
    this.persistToDisk();

    const fsDb = this.getAdminFirestore();
    if (fsDb) {
      try {
        await fsDb.collection('integrationConfigs').doc(integrationId).delete();
        await fsDb.collection('integrationSecrets').doc(integrationId).delete();
      } catch {
        // Ignore preview IAM failure
      }
    }
  }

  private resolveSecrets(integrationId: string, version: number): Partial<Record<SecretField, string>> {
    const cached = this.runtimeCache.get(integrationId);
    if (cached && cached.version === version && cached.expiresAt > Date.now()) {
      return cached.secrets;
    }

    const resolved: Partial<Record<SecretField, string>> = {
      ...this.getEnvSecretFallback(integrationId),
    };

    const vaultRec = this.secrets.get(integrationId);
    if (vaultRec?.encryptedFields) {
      for (const field of ['apiKey', 'secretKey', 'webhookSecret'] as SecretField[]) {
        const enc = vaultRec.encryptedFields[field];
        if (!enc) continue;
        try {
          const dec = decryptSecret(enc);
          if (dec) resolved[field] = dec;
        } catch {
          // Ignore corrupted field
        }
      }
    }

    this.runtimeCache.set(integrationId, {
      version,
      expiresAt: Date.now() + CACHE_TTL_MS,
      secrets: resolved,
    });
    return resolved;
  }

  public async testIntegrationConnection(integrationId: string, actorUid: string): Promise<IntegrationTestResult & { integration: IntegrationConfigDoc }> {
    await this.hydrateFromFirestoreOnce();
    const existing = this.configs.get(integrationId);
    if (!existing) throw new Error(`Integration '${integrationId}' not found.`);

    const secrets = this.resolveSecrets(integrationId, existing.version || 1);
    const probe = await this.runProviderProbe(existing, secrets);
    const now = new Date().toISOString();

    const nextStatus: IntegrationConnectionStatus = probe.success
      ? 'connected'
      : probe.code === 'missing_configuration'
      ? existing.isEnabled
        ? 'not_configured'
        : 'disabled'
      : 'error';

    const next: IntegrationConfigDoc = {
      ...existing,
      connectionStatus: nextStatus,
      lastTestedAt: now,
      lastSuccessfulConnection: probe.success ? now : existing.lastSuccessfulConnection,
      lastFailedConnection: probe.success ? existing.lastFailedConnection : now,
      lastErrorCode: probe.code,
      lastTestMessage: probe.message,
      updatedBy: actorUid,
      updatedAt: now,
    };

    this.configs.set(integrationId, next);
    this.persistToDisk();
    await this.syncConfigToFirestore(next);

    return {
      integrationId,
      success: probe.success,
      code: probe.code,
      message: probe.message,
      latencyMs: probe.latencyMs,
      testedAt: now,
      integration: this.sanitizeForResponse(next),
    };
  }

  private async runProviderProbe(
    config: IntegrationConfigDoc,
    secrets: Partial<Record<SecretField, string>>
  ): Promise<{ success: boolean; code: IntegrationTestResultCode; message: string; latencyMs: number }> {
    const started = Date.now();
    const provider = (config.provider || config.integrationId).toLowerCase();
    const pub = config.publicConfig || {};

    if (!config.isEnabled) {
      return {
        success: false,
        code: 'missing_configuration',
        message: 'Integration is disabled. Enable it before testing.',
        latencyMs: Date.now() - started,
      };
    }

    try {
      if (provider === 'gemini') {
        if (!secrets.apiKey) {
          return { success: false, code: 'missing_configuration', message: 'Gemini API key is not configured.', latencyMs: Date.now() - started };
        }
        const model = pub.modelName || 'gemini-2.5-flash';
        const base = (pub.endpoint || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
        validateHttpsUrl(base);
        const probeModel = model === 'gemini-4-hydrogen' ? 'gemini-2.5-flash' : model;
        const res = await fetchWithTimeout(`${base}/v1beta/models/${encodeURIComponent(probeModel)}`, {
          headers: { 'x-goog-api-key': secrets.apiKey },
        });
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          return { success: false, code: 'invalid_api_key', message: `Gemini rejected credentials (${res.status}).`, latencyMs: Date.now() - started };
        }
        if (res.status === 429) {
          return { success: false, code: 'rate_limit_exceeded', message: 'Gemini API rate limit exceeded.', latencyMs: Date.now() - started };
        }
        if (!res.ok) {
          return { success: false, code: 'service_unavailable', message: `Gemini API HTTP ${res.status}.`, latencyMs: Date.now() - started };
        }
        return { success: true, code: 'connection_successful', message: `Connected to Gemini (${model}).`, latencyMs: Date.now() - started };
      }

      if (provider === 'firebase') {
        if (!pub.projectId || !pub.applicationId) {
          return { success: false, code: 'missing_configuration', message: 'Firebase Project ID and Application ID are required.', latencyMs: Date.now() - started };
        }
        return { success: true, code: 'connection_successful', message: `Firebase configuration valid for project ${pub.projectId}.`, latencyMs: Date.now() - started };
      }

      if (provider === 'cloud_storage') {
        if (!pub.bucketName) {
          return { success: false, code: 'missing_configuration', message: 'Cloud Storage bucket name is missing.', latencyMs: Date.now() - started };
        }
        return { success: true, code: 'connection_successful', message: `Bucket '${pub.bucketName}' configured.`, latencyMs: Date.now() - started };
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
          return { success: false, code: 'invalid_api_key', message: `NCBI rejected API key (${res.status}).`, latencyMs: Date.now() - started };
        }
        if (res.status === 429) {
          return { success: false, code: 'rate_limit_exceeded', message: 'NCBI rate limit exceeded.', latencyMs: Date.now() - started };
        }
        if (!res.ok) {
          return { success: false, code: 'service_unavailable', message: `NCBI HTTP ${res.status}.`, latencyMs: Date.now() - started };
        }
        return { success: true, code: 'connection_successful', message: 'PubMed E-Utilities connected.', latencyMs: Date.now() - started };
      }

      if (provider === 'crossref') {
        const base = (pub.endpoint || 'https://api.crossref.org/works').replace(/\/+$/, '');
        validateHttpsUrl(base);
        const res = await fetchWithTimeout(`${base}?rows=1`, {
          headers: { 'User-Agent': `${pub.toolName || 'RxScholar/2.0'} (mailto:${pub.email || 'research@rxscholar.edu'})` },
        });
        if (res.status === 429) return { success: false, code: 'rate_limit_exceeded', message: 'Crossref rate limit exceeded.', latencyMs: Date.now() - started };
        if (!res.ok) return { success: false, code: 'service_unavailable', message: `Crossref HTTP ${res.status}.`, latencyMs: Date.now() - started };
        return { success: true, code: 'connection_successful', message: 'Crossref Metadata API reachable.', latencyMs: Date.now() - started };
      }

      if (provider === 'openalex') {
        const base = (pub.endpoint || 'https://api.openalex.org/works').replace(/\/+$/, '');
        validateHttpsUrl(base);
        const params = new URLSearchParams({ 'per-page': '1' });
        if (pub.email) params.set('mailto', pub.email);
        if (secrets.apiKey) params.set('api_key', secrets.apiKey);
        const res = await fetchWithTimeout(`${base}?${params.toString()}`);
        if (res.status === 401 || res.status === 403) return { success: false, code: 'invalid_api_key', message: 'OpenAlex rejected credentials.', latencyMs: Date.now() - started };
        if (res.status === 429) return { success: false, code: 'rate_limit_exceeded', message: 'OpenAlex rate limit exceeded.', latencyMs: Date.now() - started };
        if (!res.ok) return { success: false, code: 'service_unavailable', message: `OpenAlex HTTP ${res.status}.`, latencyMs: Date.now() - started };
        return { success: true, code: 'connection_successful', message: 'OpenAlex API reachable.', latencyMs: Date.now() - started };
      }

      if (provider === 'europe_pmc') {
        const base = (pub.endpoint || 'https://www.ebi.ac.uk/europepmc/webservices/rest').replace(/\/+$/, '');
        validateHttpsUrl(base);
        const res = await fetchWithTimeout(`${base}/search?query=aspirin&format=json&pageSize=1`);
        if (!res.ok) return { success: false, code: 'service_unavailable', message: `Europe PMC HTTP ${res.status}.`, latencyMs: Date.now() - started };
        return { success: true, code: 'connection_successful', message: 'Europe PMC REST API reachable.', latencyMs: Date.now() - started };
      }

      if (provider === 'pubchem') {
        const base = (pub.endpoint || 'https://pubchem.ncbi.nlm.nih.gov/rest/pug').replace(/\/+$/, '');
        validateHttpsUrl(base);
        const res = await fetchWithTimeout(`${base}/compound/name/aspirin/property/MolecularFormula/JSON`);
        if (!res.ok) return { success: false, code: 'service_unavailable', message: `PubChem HTTP ${res.status}.`, latencyMs: Date.now() - started };
        return { success: true, code: 'connection_successful', message: 'PubChem PUG REST API reachable.', latencyMs: Date.now() - started };
      }

      if (provider === 'uniprot') {
        const base = (pub.endpoint || 'https://rest.uniprot.org').replace(/\/+$/, '');
        validateHttpsUrl(base);
        const res = await fetchWithTimeout(`${base}/uniprotkb/search?query=insulin&size=1&format=json`);
        if (!res.ok) return { success: false, code: 'service_unavailable', message: `UniProt HTTP ${res.status}.`, latencyMs: Date.now() - started };
        return { success: true, code: 'connection_successful', message: 'UniProt REST API reachable.', latencyMs: Date.now() - started };
      }

      if (provider === 'pdb') {
        const base = (pub.endpoint || 'https://data.rcsb.org/rest/v1').replace(/\/+$/, '');
        validateHttpsUrl(base);
        const res = await fetchWithTimeout(`${base}/core/entry/4HHB`);
        if (!res.ok) return { success: false, code: 'service_unavailable', message: `RCSB PDB HTTP ${res.status}.`, latencyMs: Date.now() - started };
        return { success: true, code: 'connection_successful', message: 'RCSB Protein Data Bank API reachable.', latencyMs: Date.now() - started };
      }

      if (provider === 'chembl') {
        const base = (pub.endpoint || 'https://www.ebi.ac.uk/chembl/api/data').replace(/\/+$/, '');
        validateHttpsUrl(base);
        const res = await fetchWithTimeout(`${base}/molecule/CHEMBL25.json`);
        if (!res.ok) return { success: false, code: 'service_unavailable', message: `ChEMBL HTTP ${res.status}.`, latencyMs: Date.now() - started };
        return { success: true, code: 'connection_successful', message: 'ChEMBL API reachable.', latencyMs: Date.now() - started };
      }

      if (provider === 'clinicaltrials') {
        const base = (pub.endpoint || 'https://clinicaltrials.gov/api/v2/studies').replace(/\/+$/, '');
        validateHttpsUrl(base);
        const res = await fetchWithTimeout(`${base}?pageSize=1`);
        if (!res.ok) return { success: false, code: 'service_unavailable', message: `ClinicalTrials.gov HTTP ${res.status}.`, latencyMs: Date.now() - started };
        return { success: true, code: 'connection_successful', message: 'ClinicalTrials.gov v2 API reachable.', latencyMs: Date.now() - started };
      }

      if (provider === 'openfda') {
        const base = (pub.endpoint || 'https://api.fda.gov/drug').replace(/\/+$/, '');
        validateHttpsUrl(base);
        const keyQ = secrets.apiKey ? `&api_key=${encodeURIComponent(secrets.apiKey)}` : '';
        const res = await fetchWithTimeout(`${base}/label.json?limit=1${keyQ}`);
        if (!res.ok) return { success: false, code: 'service_unavailable', message: `OpenFDA HTTP ${res.status}.`, latencyMs: Date.now() - started };
        return { success: true, code: 'connection_successful', message: 'OpenFDA Drug API reachable.', latencyMs: Date.now() - started };
      }

      if (provider === 'dailymed') {
        const base = (pub.endpoint || 'https://dailymed.nlm.nih.gov/dailymed/services/v2').replace(/\/+$/, '');
        validateHttpsUrl(base);
        const res = await fetchWithTimeout(`${base}/spls.json?pagesize=1`);
        if (!res.ok) return { success: false, code: 'service_unavailable', message: `DailyMed HTTP ${res.status}.`, latencyMs: Date.now() - started };
        return { success: true, code: 'connection_successful', message: 'NIH DailyMed API reachable.', latencyMs: Date.now() - started };
      }

      if (provider === 'razorpay') {
        if (!secrets.apiKey || !secrets.secretKey) {
          return { success: false, code: 'missing_configuration', message: 'Razorpay Key ID and Key Secret are required.', latencyMs: Date.now() - started };
        }
        const base = (pub.endpoint || 'https://api.razorpay.com/v1').replace(/\/+$/, '');
        validateHttpsUrl(base);
        const basic = Buffer.from(`${secrets.apiKey}:${secrets.secretKey}`).toString('base64');
        const res = await fetchWithTimeout(`${base}/orders?count=1`, { headers: { Authorization: `Basic ${basic}` } });
        if (res.status === 401 || res.status === 403) {
          return { success: false, code: 'authentication_failed', message: 'Razorpay rejected Key ID / Key Secret credentials.', latencyMs: Date.now() - started };
        }
        if (res.status === 429) return { success: false, code: 'rate_limit_exceeded', message: 'Razorpay rate limit exceeded.', latencyMs: Date.now() - started };
        if (!res.ok) return { success: false, code: 'service_unavailable', message: `Razorpay HTTP ${res.status}.`, latencyMs: Date.now() - started };
        return { success: true, code: 'connection_successful', message: `Razorpay (${pub.environment || 'test'}) verified.`, latencyMs: Date.now() - started };
      }

      if (provider === 'email') {
        if (!secrets.apiKey || !pub.senderId) {
          return { success: false, code: 'missing_configuration', message: 'Email API key and Sender ID are required.', latencyMs: Date.now() - started };
        }
        const base = (pub.endpoint || 'https://api.resend.com').replace(/\/+$/, '');
        validateHttpsUrl(base);
        const probePath = base.includes('sendgrid.com') ? `${base}/v3/user/profile` : `${base}/domains`;
        const res = await fetchWithTimeout(probePath, { headers: { Authorization: `Bearer ${secrets.apiKey}` } });
        if (res.status === 401 || res.status === 403) return { success: false, code: 'invalid_api_key', message: 'Email provider rejected the API key.', latencyMs: Date.now() - started };
        if (res.status === 429) return { success: false, code: 'rate_limit_exceeded', message: 'Email provider rate limit exceeded.', latencyMs: Date.now() - started };
        if (!res.ok) return { success: false, code: 'service_unavailable', message: `Email provider HTTP ${res.status}.`, latencyMs: Date.now() - started };
        return { success: true, code: 'connection_successful', message: `Email provider verified for ${pub.senderId}.`, latencyMs: Date.now() - started };
      }

      if (!pub.endpoint) {
        return { success: false, code: 'not_supported', message: 'No HTTPS endpoint configured to test.', latencyMs: Date.now() - started };
      }
      const url = validateHttpsUrl(pub.endpoint);
      const headers: Record<string, string> = {};
      if (secrets.apiKey) headers.Authorization = `Bearer ${secrets.apiKey}`;
      const res = await fetchWithTimeout(url.toString(), { method: 'GET', headers });
      if (res.status === 401 || res.status === 403) return { success: false, code: 'authentication_failed', message: `Endpoint returned HTTP ${res.status}.`, latencyMs: Date.now() - started };
      if (res.status === 429) return { success: false, code: 'rate_limit_exceeded', message: 'Endpoint rate limit exceeded.', latencyMs: Date.now() - started };
      if (!res.ok) return { success: false, code: 'service_unavailable', message: `Endpoint returned HTTP ${res.status}.`, latencyMs: Date.now() - started };
      return { success: true, code: 'connection_successful', message: `Connected to ${url.hostname}.`, latencyMs: Date.now() - started };
    } catch (err: any) {
      return {
        success: false,
        code: 'service_unavailable',
        message: err?.name === 'AbortError' ? 'Connection timed out.' : 'Service unavailable.',
        latencyMs: Date.now() - started,
      };
    }
  }

  // ====================================================
  // DYNAMIC BACKEND RUNTIME GETTERS
  // ====================================================

  public getRuntimeConfig(integrationId: string): {
    isEnabled: boolean;
    version: number;
    publicConfig: IntegrationPublicConfig;
    secrets: Partial<Record<SecretField, string>>;
  } {
    const doc = this.configs.get(integrationId);
    const version = doc?.version || 1;
    const secrets = this.resolveSecrets(integrationId, version);
    return {
      isEnabled: doc ? doc.isEnabled !== false : true,
      version,
      publicConfig: doc?.publicConfig || {},
      secrets,
    };
  }

  public getGeminiRuntimeConfig(): {
    isEnabled: boolean;
    apiKey: string;
    modelName: string;
    endpoint: string;
    version: number;
  } {
    const rt = this.getRuntimeConfig('gemini');
    return {
      isEnabled: rt.isEnabled,
      apiKey: (rt.secrets.apiKey || '').trim(),
      modelName: rt.publicConfig.modelName || 'gemini-4-hydrogen',
      endpoint: rt.publicConfig.endpoint || 'https://generativelanguage.googleapis.com',
      version: rt.version,
    };
  }

  public isGeminiAvailable(): boolean {
    const cfg = this.getGeminiRuntimeConfig();
    return Boolean(cfg.isEnabled && cfg.apiKey && cfg.apiKey !== 'MY_GEMINI_API_KEY');
  }

  public getGeminiClient(): GoogleGenAI {
    const cfg = this.getGeminiRuntimeConfig();
    if (!cfg.isEnabled) {
      throw new Error('Google Gemini integration is currently disabled in Admin Settings → API & Integrations.');
    }
    if (!cfg.apiKey || cfg.apiKey === 'MY_GEMINI_API_KEY') {
      throw new Error('GEMINI_API_KEY is not configured in Admin Settings → API & Integrations or server environment.');
    }
    if (
      this.cachedGeminiClient &&
      this.cachedGeminiClient.version === cfg.version &&
      this.cachedGeminiClient.apiKey === cfg.apiKey
    ) {
      return this.cachedGeminiClient.client;
    }
    const client = new GoogleGenAI({
      apiKey: cfg.apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    this.cachedGeminiClient = { version: cfg.version, apiKey: cfg.apiKey, client };
    return client;
  }

  public getPubMedRuntimeConfig() {
    const rt = this.getRuntimeConfig('pubmed');
    const apiKey = rt.secrets.apiKey?.trim() || undefined;
    const configuredRps = Number(rt.publicConfig.other?.requestsPerSecond || (apiKey ? 10 : 3));
    const maxAllowedRps = apiKey ? 10 : 3;
    return {
      isEnabled: rt.isEnabled,
      endpoint: (rt.publicConfig.endpoint || 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils').replace(/\/+$/, ''),
      apiKey,
      email: rt.publicConfig.email || process.env.CROSSREF_MAILTO || 'research@rxscholar.edu',
      toolName: rt.publicConfig.toolName || 'RxScholar',
      requestsPerSecond: Math.max(1, Math.min(maxAllowedRps, Number.isFinite(configuredRps) ? configuredRps : maxAllowedRps)),
      defaultRetmax: Math.max(5, Math.min(100, Number(rt.publicConfig.other?.defaultRetmax || 20) || 20)),
      overlapHours: Math.max(1, Math.min(168, Number(rt.publicConfig.other?.overlapHours || 24) || 24)),
    };
  }

  public getCrossrefRuntimeConfig() {
    const rt = this.getRuntimeConfig('crossref');
    return {
      isEnabled: rt.isEnabled,
      endpoint: (rt.publicConfig.endpoint || 'https://api.crossref.org/works').replace(/\/+$/, ''),
      email: rt.publicConfig.email || process.env.CROSSREF_MAILTO || 'research@rxscholar.edu',
      toolName: rt.publicConfig.toolName || 'RxScholar/2.0',
    };
  }

  public getOpenAlexRuntimeConfig() {
    const rt = this.getRuntimeConfig('openalex');
    return {
      isEnabled: rt.isEnabled,
      endpoint: (rt.publicConfig.endpoint || 'https://api.openalex.org/works').replace(/\/+$/, ''),
      email: rt.publicConfig.email || process.env.CROSSREF_MAILTO || 'research@rxscholar.edu',
      apiKey: rt.secrets.apiKey,
    };
  }

  public getRazorpayRuntimeConfig() {
    const rt = this.getRuntimeConfig('razorpay');
    return {
      isEnabled: rt.isEnabled,
      environment: (rt.publicConfig.environment === 'live' ? 'live' : 'test') as 'test' | 'live',
      keyId: rt.secrets.apiKey || '',
      keySecret: rt.secrets.secretKey || '',
      webhookSecret: rt.secrets.webhookSecret || '',
      endpoint: (rt.publicConfig.endpoint || 'https://api.razorpay.com/v1').replace(/\/+$/, ''),
    };
  }

  public getEmailRuntimeConfig() {
    const rt = this.getRuntimeConfig('email');
    return {
      isEnabled: rt.isEnabled,
      endpoint: (rt.publicConfig.endpoint || 'https://api.resend.com').replace(/\/+$/, ''),
      senderId: rt.publicConfig.senderId || 'noreply@rxscholar.edu',
      apiKey: rt.secrets.apiKey || '',
    };
  }
}

export const IntegrationConfigService = new IntegrationConfigServiceClass();
