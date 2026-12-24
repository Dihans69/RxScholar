import { adminDb, FieldValue } from './firebaseAdmin';
import type { AuditResult } from './types';

const SENSITIVE_KEYS = new Set([
  'password',
  'initialpassword',
  'newpassword',
  'oldpassword',
  'currentpassword',
  'token',
  'idtoken',
  'refreshtoken',
  'accesstoken',
  'secret',
  'bootstrapsecret',
  'apikey',
  'secretkey',
  'webhooksecret',
  'integrationkey',
  'secretvalue',
  'authkey',
  'bearer',
  'smtp',
  'smtppassword',
  'privatekey',
  'credential',
  'credentials',
  'authorization',
  'ciphertext',
  'keysecret',
]);

export function sanitizeAuditDetails(input: unknown, depth = 0): Record<string, unknown> {
  if (depth > 4 || !input || typeof input !== 'object') {
    return {};
  }
  if (Array.isArray(input)) {
    return { items: input.slice(0, 25) };
  }
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      clean[key] = '[REDACTED]';
      continue;
    }
    if (val === undefined) continue;
    if (val === null || typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      clean[key] = typeof val === 'string' && val.length > 400 ? `${val.slice(0, 400)}...` : val;
    } else if (Array.isArray(val)) {
      clean[key] = val.slice(0, 25);
    } else if (typeof val === 'object') {
      clean[key] = sanitizeAuditDetails(val, depth + 1);
    }
  }
  return clean;
}

export interface WriteAuditLogInput {
  actorUid: string;
  actorEmail: string;
  action: string;
  targetCollection: string;
  targetId: string;
  details?: Record<string, unknown>;
  result: AuditResult;
}

export async function writeAuditLog(entry: WriteAuditLogInput): Promise<string> {
  const docRef = adminDb.collection('adminAuditLogs').doc();
  await docRef.set({
    actorUid: entry.actorUid || 'system',
    actorEmail: entry.actorEmail || 'system@rxscholar.local',
    action: entry.action,
    targetCollection: entry.targetCollection,
    targetId: entry.targetId || 'unknown',
    details: sanitizeAuditDetails(entry.details || {}),
    result: entry.result,
    timestamp: FieldValue.serverTimestamp(),
  });
  return docRef.id;
}
