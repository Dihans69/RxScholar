import { auth } from '../firebase/config';
import type { DuplicateCheckResult, FileRegistryRecord } from '../types/discoveryAi';

export async function computeFileSha256(file: File | Blob): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const user = auth.currentUser;
  if (user) {
    try {
      headers.Authorization = `Bearer ${await user.getIdToken()}`;
    } catch {
      // Unauthenticated requests fail cleanly at server
    }
  }
  return headers;
}

export const DuplicateDetectionClient = {
  checkFile: async (file: File): Promise<{ sha256: string; result: DuplicateCheckResult }> => {
    const sha256 = await computeFileSha256(file);
    const res = await fetch('/api/duplicates/check-file', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ sha256, filename: file.name, sizeBytes: file.size }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Duplicate check failed.');
    return {
      sha256,
      result: {
        isDuplicate: Boolean(data.isDuplicate),
        matchType: data.matchType,
        relationship: data.relationship,
        existingId: data.existingId,
        existingTitle: data.existingTitle,
        existingLocation: data.existingLocation,
        existingCreatedAt: data.existingCreatedAt,
        message: data.message || '',
        similarityScore: data.similarityScore,
      },
    };
  },

  registerFile: async (params: {
    sha256: string;
    originalFilename: string;
    sizeBytes: number;
    mimeType: string;
    sourceModule: string;
    allowNewVersion?: boolean;
    note?: string;
  }): Promise<{ ok: boolean; status: number; duplicate?: DuplicateCheckResult; record?: FileRegistryRecord }> => {
    const res = await fetch('/api/duplicates/register-file', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ ...params, storagePath: params.sourceModule }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 409) {
      return { ok: false, status: 409, duplicate: data.duplicate };
    }
    if (!res.ok) throw new Error(data?.error || 'File registration failed.');
    return { ok: true, status: res.status, duplicate: data.duplicate, record: data.record };
  },

  listMyFiles: async (): Promise<FileRegistryRecord[]> => {
    const res = await fetch('/api/duplicates/my-files', { headers: await authHeaders() });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return [];
    return Array.isArray(data.files) ? data.files : [];
  },
};
