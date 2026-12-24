import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { adminApp, adminDb } from './firebaseAdmin';

export type IntegrationSecretField = 'apiKey' | 'secretKey' | 'webhookSecret';

export interface SecretVaultPayload {
  apiKey?: string;
  secretKey?: string;
  webhookSecret?: string;
}

export interface SecretStorageResult {
  secretRefs: Partial<Record<IntegrationSecretField, string>>;
  maskedSecrets: Partial<Record<IntegrationSecretField, string>>;
  storageMode: 'secret_manager' | 'encrypted_vault';
}

const SECRET_CACHE_TTL_MS = 60_000;
const secretCache = new Map<string, { expiresAt: number; version: number; payload: SecretVaultPayload }>();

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

export function maskSecret(value?: string | null): string | undefined {
  if (!value || typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.length <= 4) return '••••••••';
  return `••••••••${trimmed.slice(-4)}`;
}

export function sanitizePublicConfig(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }
  const output: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    if (SECRET_LIKE_KEYS.has(key.toLowerCase())) continue;
    if (val === undefined) continue;
    if (val === null || typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      output[key] = typeof val === 'string' ? val.trim() : val;
    } else if (Array.isArray(val)) {
      output[key] = val.slice(0, 50).map((item) => (typeof item === 'string' ? item.trim() : item));
    } else if (typeof val === 'object') {
      output[key] = sanitizePublicConfig(val);
    }
  }
  return output;
}

/**
 * SSRF guard for custom/configurable external API URLs.
 * Allows HTTPS public URLs only; rejects localhost, link-local metadata IPs, RFC1918 subnets, and internal hosts.
 */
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
  // Check IPv4 private/reserved blocks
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
  // Check IPv6 unique-local / link-local
  if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) {
    throw new Error('Private IPv6 addresses are not permitted.');
  }
  return parsed;
}

function getMasterKeyBuffer(): Buffer {
  const configured =
    process.env.INTEGRATION_MASTER_KEY ||
    process.env.ADMIN_BOOTSTRAP_SECRET ||
    process.env.GCLOUD_PROJECT ||
    process.env.FIREBASE_PROJECT_ID ||
    'rxscholar-integration-vault-fallback-v1';
  return createHash('sha256').update(`rxscholar-vault:${configured}`).digest();
}

function encryptSecretValue(plaintext: string): { iv: string; tag: string; ciphertext: string } {
  const key = getMasterKeyBuffer();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
}

function decryptSecretValue(record: { iv: string; tag: string; ciphertext: string }): string {
  const key = getMasterKeyBuffer();
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(record.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(record.tag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(record.ciphertext, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

function resolveGcpProjectId(): string | null {
  const projectId =
    process.env.GCLOUD_PROJECT ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    process.env.FIREBASE_PROJECT_ID ||
    'gen-lang-client-0960618204';
  return projectId || null;
}

async function getGcpAccessToken(): Promise<string | null> {
  if (process.env.FUNCTIONS_EMULATOR === 'true') return null;
  try {
    const credential = adminApp.options.credential;
    if (!credential || typeof credential.getAccessToken !== 'function') {
      return null;
    }
    const tokenRes = await credential.getAccessToken();
    return tokenRes?.access_token || null;
  } catch {
    return null;
  }
}

async function tryStoreSecretManagerVersion(
  integrationId: string,
  field: IntegrationSecretField,
  plaintext: string
): Promise<string | null> {
  const projectId = resolveGcpProjectId();
  const accessToken = await getGcpAccessToken();
  if (!projectId || !accessToken) return null;

  const secretName = `rxscholar_int_${integrationId.replace(/[^a-zA-Z0-9_-]/g, '_')}_${field}`;
  const baseUrl = `https://secretmanager.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/secrets`;

  try {
    // Ensure secret container exists
    const getRes = await fetch(`${baseUrl}/${encodeURIComponent(secretName)}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (getRes.status === 404) {
      const createRes = await fetch(`${baseUrl}?secretId=${encodeURIComponent(secretName)}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ replication: { automatic: {} } }),
      });
      if (!createRes.ok && createRes.status !== 409) {
        return null;
      }
    } else if (!getRes.ok) {
      return null;
    }

    const addVerRes = await fetch(`${baseUrl}/${encodeURIComponent(secretName)}:addVersion`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        payload: { data: Buffer.from(plaintext, 'utf8').toString('base64') },
      }),
    });
    if (!addVerRes.ok) return null;
    const versionJson = (await addVerRes.json()) as { name?: string };
    return versionJson.name || `projects/${projectId}/secrets/${secretName}/versions/latest`;
  } catch {
    return null;
  }
}

async function tryAccessSecretManagerVersion(resourceName: string): Promise<string | null> {
  if (!resourceName.startsWith('projects/')) return null;
  const accessToken = await getGcpAccessToken();
  if (!accessToken) return null;
  try {
    const res = await fetch(`https://secretmanager.googleapis.com/v1/${resourceName}:access`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { payload?: { data?: string } };
    if (!json?.payload?.data) return null;
    return Buffer.from(json.payload.data, 'base64').toString('utf8');
  } catch {
    return null;
  }
}

export function invalidateIntegrationCache(integrationId?: string): void {
  if (integrationId) {
    secretCache.delete(integrationId);
  } else {
    secretCache.clear();
  }
}

export async function storeIntegrationSecrets(
  integrationId: string,
  incoming: SecretVaultPayload,
  actorUid: string
): Promise<SecretStorageResult> {
  const existingDoc = await adminDb.collection('integrationSecrets').doc(integrationId).get();
  const existingData = (existingDoc.exists ? existingDoc.data() : {}) as Record<string, unknown>;
  const existingFields = ((existingData.encryptedFields || {}) as Record<
    string,
    { iv: string; tag: string; ciphertext: string }
  >);
  const existingRefs = ((existingData.secretRefs || {}) as Partial<Record<IntegrationSecretField, string>>);
  const existingMasks = ((existingData.maskedSecrets || {}) as Partial<Record<IntegrationSecretField, string>>);

  const nextFields: Record<string, { iv: string; tag: string; ciphertext: string }> = { ...existingFields };
  const nextRefs: Partial<Record<IntegrationSecretField, string>> = { ...existingRefs };
  const nextMasks: Partial<Record<IntegrationSecretField, string>> = { ...existingMasks };

  let usedSecretManager = false;
  const fields: IntegrationSecretField[] = ['apiKey', 'secretKey', 'webhookSecret'];

  for (const field of fields) {
    const raw = incoming[field];
    if (raw === undefined) continue;
    const trimmed = raw.trim();
    if (trimmed === '') {
      // Explicit clear
      delete nextFields[field];
      delete nextRefs[field];
      delete nextMasks[field];
      continue;
    }

    nextMasks[field] = maskSecret(trimmed);
    const smRef = await tryStoreSecretManagerVersion(integrationId, field, trimmed);
    if (smRef) {
      usedSecretManager = true;
      nextRefs[field] = smRef;
      // Still keep AES-256-GCM fallback encrypted payload in case Secret Manager IAM changes
      nextFields[field] = encryptSecretValue(trimmed);
    } else {
      nextRefs[field] = `vault://integrationSecrets/${integrationId}/${field}`;
      nextFields[field] = encryptSecretValue(trimmed);
    }
  }

  await adminDb.collection('integrationSecrets').doc(integrationId).set({
    integrationId,
    storageMode: usedSecretManager ? 'secret_manager' : 'encrypted_vault',
    encryptedFields: nextFields,
    secretRefs: nextRefs,
    maskedSecrets: nextMasks,
    updatedBy: actorUid,
    updatedAt: new Date().toISOString(),
  });

  invalidateIntegrationCache(integrationId);

  return {
    secretRefs: nextRefs,
    maskedSecrets: nextMasks,
    storageMode: usedSecretManager ? 'secret_manager' : 'encrypted_vault',
  };
}

export async function deleteIntegrationSecrets(integrationId: string): Promise<void> {
  await adminDb.collection('integrationSecrets').doc(integrationId).delete().catch(() => {});
  invalidateIntegrationCache(integrationId);
}

export async function readIntegrationSecrets(
  integrationId: string,
  version = 1
): Promise<SecretVaultPayload> {
  const cached = secretCache.get(integrationId);
  if (cached && cached.expiresAt > Date.now() && cached.version === version) {
    return cached.payload;
  }

  const snap = await adminDb.collection('integrationSecrets').doc(integrationId).get();
  const payload: SecretVaultPayload = {};
  if (snap.exists) {
    const data = snap.data() as {
      secretRefs?: Partial<Record<IntegrationSecretField, string>>;
      encryptedFields?: Record<string, { iv: string; tag: string; ciphertext: string }>;
    };
    const fields: IntegrationSecretField[] = ['apiKey', 'secretKey', 'webhookSecret'];
    for (const field of fields) {
      const ref = data.secretRefs?.[field];
      let resolved: string | null = null;
      if (ref && ref.startsWith('projects/')) {
        resolved = await tryAccessSecretManagerVersion(ref);
      }
      if (!resolved && data.encryptedFields?.[field]) {
        try {
          resolved = decryptSecretValue(data.encryptedFields[field]);
        } catch {
          resolved = null;
        }
      }
      if (resolved) {
        payload[field] = resolved;
      }
    }
  }

  // Fallback to Firebase Functions Secrets / process.env when vault does not override
  if (integrationId === 'gemini' && !payload.apiKey && process.env.GEMINI_API_KEY) {
    payload.apiKey = process.env.GEMINI_API_KEY;
  } else if (integrationId === 'pubmed' && !payload.apiKey && process.env.NCBI_API_KEY) {
    payload.apiKey = process.env.NCBI_API_KEY;
  } else if (integrationId === 'openalex' && !payload.apiKey && process.env.OPENALEX_API_KEY) {
    payload.apiKey = process.env.OPENALEX_API_KEY;
  } else if (integrationId === 'razorpay') {
    if (!payload.apiKey && process.env.RAZORPAY_KEY_ID) payload.apiKey = process.env.RAZORPAY_KEY_ID;
    if (!payload.secretKey && process.env.RAZORPAY_KEY_SECRET) payload.secretKey = process.env.RAZORPAY_KEY_SECRET;
    if (!payload.webhookSecret && process.env.RAZORPAY_WEBHOOK_SECRET) {
      payload.webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    }
  } else if (integrationId === 'email' && !payload.apiKey && process.env.EMAIL_PROVIDER_API_KEY) {
    payload.apiKey = process.env.EMAIL_PROVIDER_API_KEY;
  }

  secretCache.set(integrationId, {
    expiresAt: Date.now() + SECRET_CACHE_TTL_MS,
    version,
    payload,
  });

  return payload;
}

export function getEnvMaskedSecrets(integrationId: string): Partial<Record<IntegrationSecretField, string>> {
  const masks: Partial<Record<IntegrationSecretField, string>> = {};
  if (integrationId === 'gemini' && process.env.GEMINI_API_KEY) {
    masks.apiKey = maskSecret(process.env.GEMINI_API_KEY);
  } else if (integrationId === 'pubmed' && process.env.NCBI_API_KEY) {
    masks.apiKey = maskSecret(process.env.NCBI_API_KEY);
  } else if (integrationId === 'openalex' && process.env.OPENALEX_API_KEY) {
    masks.apiKey = maskSecret(process.env.OPENALEX_API_KEY);
  } else if (integrationId === 'razorpay') {
    if (process.env.RAZORPAY_KEY_ID) masks.apiKey = maskSecret(process.env.RAZORPAY_KEY_ID);
    if (process.env.RAZORPAY_KEY_SECRET) masks.secretKey = maskSecret(process.env.RAZORPAY_KEY_SECRET);
    if (process.env.RAZORPAY_WEBHOOK_SECRET) masks.webhookSecret = maskSecret(process.env.RAZORPAY_WEBHOOK_SECRET);
  } else if (integrationId === 'email' && process.env.EMAIL_PROVIDER_API_KEY) {
    masks.apiKey = maskSecret(process.env.EMAIL_PROVIDER_API_KEY);
  }
  return masks;
}
