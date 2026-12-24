import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { COLLECTION_NAMES } from '../firebase/collections';
import { firebaseCloudFunctions } from '../firebase/cloudFunctionsClient';
import type {
  DocumentQualityReviewResult,
  NaturalWritingMode,
  RxDocument,
  WritingComment,
  WritingDocumentTypeDefinition,
  WritingPromptConfig,
  WritingReference,
  WritingSettingsDoc,
  WritingTemplateDefinition,
  WritingVersionSnapshot,
} from '../types/writingStudioTypes';
import {
  DEFAULT_WRITING_SETTINGS,
  DEFAULT_WRITING_TEMPLATES,
  WRITING_DOCUMENT_TYPE_CATALOG,
} from '../data/writingStudioCatalog';
import { StudioService } from './studioService';

const OFFLINE_QUEUE_KEY = 'rxscholar_ws_offline_pending_saves_v1';
const ADMIN_SESSION_STORAGE_KEY = 'rxscholar_admin_session';

async function buildAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const user = auth.currentUser;
    if (user) {
      const idToken = await user.getIdToken();
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
        return headers;
      }
    }
  } catch {
    // Ignore Firebase token error
  }
  try {
    const adminRaw = sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY) || localStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (adminRaw) {
      const parsed = JSON.parse(adminRaw);
      if (parsed?.token) {
        headers.Authorization = `Bearer ${parsed.token}`;
      }
    }
  } catch {
    // Ignore storage read error
  }
  return headers;
}

export interface OfflinePendingSave {
  docId: string;
  updates: Partial<RxDocument>;
  expectedRevision?: number;
  queuedAt: string;
}

function sanitizeForFirestore<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

export class WritingStudioClientService {
  // ---------------- Offline Queue Helpers ----------------
  public static getOfflineQueue(): Record<string, OfflinePendingSave> {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  public static queueOfflineSave(item: OfflinePendingSave): void {
    try {
      const q = this.getOfflineQueue();
      q[item.docId] = item;
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(q));
    } catch {
      // Ignore storage quota failure
    }
  }

  public static clearOfflineSave(docId: string): void {
    try {
      const q = this.getOfflineQueue();
      delete q[docId];
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(q));
    } catch {
      // Ignore
    }
  }

  public static async flushOfflineQueue(): Promise<{ synced: string[]; conflicts: string[] }> {
    const q = this.getOfflineQueue();
    const synced: string[] = [];
    const conflicts: string[] = [];
    for (const item of Object.values(q)) {
      try {
        await this.saveDocument(item.docId, item.updates, {
          expectedRevision: item.expectedRevision,
          createSnapshot: true,
          snapshotType: 'auto',
          changeSummary: 'Synced offline draft changes',
        });
        this.clearOfflineSave(item.docId);
        synced.push(item.docId);
      } catch (err: any) {
        if (err?.code === 'REVISION_CONFLICT' || String(err?.message).includes('Revision conflict')) {
          conflicts.push(item.docId);
        }
      }
    }
    return { synced, conflicts };
  }

  // ---------------- Bootstrap ----------------
  public static async bootstrap(): Promise<{
    settings: WritingSettingsDoc;
    docTypes: WritingDocumentTypeDefinition[];
    templates: WritingTemplateDefinition[];
    documents: RxDocument[];
    references: WritingReference[];
  }> {
    const headers = await buildAuthHeaders();
    let apiData: any = null;
    try {
      const res = await fetch('/api/writing-studio/bootstrap', { headers });
      if (res.ok) apiData = await res.json();
    } catch {
      // Network offline fallback handled below
    }

    let docs: RxDocument[] = apiData?.documents || StudioService.getDocuments();
    // If Firebase user is logged in, also merge their Firestore writingDocuments cleanly
    const uid = auth.currentUser?.uid;
    if (uid) {
      try {
        const snap = await getDocs(
          query(
            collection(db, COLLECTION_NAMES.WRITING_DOCUMENTS),
            where('ownerId', '==', uid),
            orderBy('updatedAt', 'desc'),
            limit(50)
          )
        );
        const fsDocs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as RxDocument));
        const byId = new Map<string, RxDocument>();
        docs.forEach((d) => byId.set(d.id, d));
        fsDocs.forEach((d) => {
          const prev = byId.get(d.id);
          if (!prev || new Date(d.updatedAt).getTime() >= new Date(prev.updatedAt).getTime()) {
            byId.set(d.id, d);
          }
        });
        docs = Array.from(byId.values()).sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
      } catch {
        // Fallback silently if rules/network block Firestore during initial session
      }
    }

    StudioService.saveDocuments(docs);
    return {
      settings: apiData?.settings || DEFAULT_WRITING_SETTINGS,
      docTypes: apiData?.docTypes || WRITING_DOCUMENT_TYPE_CATALOG,
      templates: apiData?.templates || DEFAULT_WRITING_TEMPLATES,
      documents: docs,
      references: apiData?.references || [],
    };
  }

  // ---------------- Document CRUD + Strict Save Verification ----------------
  public static async createDocument(payload: Partial<RxDocument>): Promise<RxDocument> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/writing-studio/documents', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data?.document) {
      throw new Error(data?.error || 'Failed to create document on server.');
    }
    const created = data.document as RxDocument;
    StudioService.upsertDocument(created);

    // Sync to Firestore if Firebase authenticated
    if (auth.currentUser) {
      try {
        await setDoc(doc(db, COLLECTION_NAMES.WRITING_DOCUMENTS, created.id), sanitizeForFirestore({
          ...created,
          ownerId: auth.currentUser.uid,
          userId: auth.currentUser.uid,
        }));
      } catch {
        // Express backend remains source of truth if Firestore write fails
      }
    }
    return created;
  }

  public static async saveDocument(
    docId: string,
    updates: Partial<RxDocument>,
    options?: {
      expectedRevision?: number;
      createSnapshot?: boolean;
      snapshotLabel?: string;
      snapshotType?: WritingVersionSnapshot['snapshotType'];
      changeSummary?: string;
    }
  ): Promise<{ document: RxDocument; revisionNumber: number }> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.queueOfflineSave({
        docId,
        updates,
        expectedRevision: options?.expectedRevision,
        queuedAt: new Date().toISOString(),
      });
      throw new Error('Offline: changes queued locally and not yet synced to server.');
    }

    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/writing-studio/documents/${encodeURIComponent(docId)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        updates,
        expectedRevision: options?.expectedRevision,
        createSnapshot: options?.createSnapshot,
        snapshotLabel: options?.snapshotLabel,
        snapshotType: options?.snapshotType,
        changeSummary: options?.changeSummary,
      }),
    });
    const data = await res.json();
    if (res.status === 409 || data?.code === 'REVISION_CONFLICT') {
      const conflictErr: any = new Error(data?.error || 'Revision conflict detected.');
      conflictErr.code = 'REVISION_CONFLICT';
      conflictErr.currentRevision = data?.currentRevision;
      throw conflictErr;
    }
    if (!res.ok || !data?.document) {
      throw new Error(data?.error || 'Save verification failed on server.');
    }

    const saved = data.document as RxDocument;
    StudioService.upsertDocument(saved);
    this.clearOfflineSave(docId);

    if (auth.currentUser) {
      try {
        await setDoc(
          doc(db, COLLECTION_NAMES.WRITING_DOCUMENTS, saved.id),
          sanitizeForFirestore({
            ...saved,
            ownerId: saved.ownerId || auth.currentUser.uid,
            userId: saved.userId || auth.currentUser.uid,
          }),
          { merge: true }
        );
      } catch {
        // Non-blocking Firestore mirror
      }
    }
    return { document: saved, revisionNumber: saved.revisionNumber || 1 };
  }

  public static async deleteDocument(docId: string, permanent = false): Promise<void> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/writing-studio/documents/${encodeURIComponent(docId)}?permanent=${permanent}`, {
      method: 'DELETE',
      headers,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Delete failed');
    if (permanent) {
      StudioService.deleteDocument(docId);
    } else {
      const existing = StudioService.getDocumentById(docId);
      if (existing) StudioService.upsertDocument({ ...existing, isDeleted: true, deletedAt: new Date().toISOString() });
    }
  }

  public static async restoreDocument(docId: string): Promise<RxDocument> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/writing-studio/documents/${encodeURIComponent(docId)}/restore`, {
      method: 'POST',
      headers,
    });
    const data = await res.json();
    if (!res.ok || !data?.document) throw new Error(data?.error || 'Restore failed');
    StudioService.upsertDocument(data.document);
    return data.document;
  }

  // ---------------- Versions ----------------
  public static async listVersions(docId: string): Promise<WritingVersionSnapshot[]> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/writing-studio/documents/${encodeURIComponent(docId)}/versions`, { headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Failed to load version history');
    return data.versions || [];
  }

  public static async restoreVersion(docId: string, versionId: string): Promise<RxDocument> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/writing-studio/documents/${encodeURIComponent(docId)}/versions/restore`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ versionId }),
    });
    const data = await res.json();
    if (!res.ok || !data?.document) throw new Error(data?.error || 'Failed to restore version');
    StudioService.upsertDocument(data.document);
    return data.document;
  }

  // ---------------- Comments & Share Links ----------------
  public static async listComments(docId: string): Promise<WritingComment[]> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/writing-studio/documents/${encodeURIComponent(docId)}/comments`, { headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Failed to load comments');
    return data.comments || [];
  }

  public static async addComment(
    docId: string,
    payload: { sectionId?: string; sectionTitle?: string; body: string; quotedText?: string; authorName?: string }
  ): Promise<WritingComment> {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/writing-studio/documents/${encodeURIComponent(docId)}/comments`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data?.comment) throw new Error(data?.error || 'Failed to add comment');
    return data.comment;
  }

  public static async resolveComment(docId: string, commentId: string, status: 'open' | 'resolved'): Promise<WritingComment> {
    const headers = await buildAuthHeaders();
    const res = await fetch(
      `/api/writing-studio/documents/${encodeURIComponent(docId)}/comments/${encodeURIComponent(commentId)}`,
      {
        method: 'PUT',
        headers,
        body: JSON.stringify({ status }),
      }
    );
    const data = await res.json();
    if (!res.ok || !data?.comment) throw new Error(data?.error || 'Failed to update comment');
    return data.comment;
  }

  public static async updateSharePermission(docId: string, permission: 'private' | 'view' | 'comment' | 'edit') {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/writing-studio/documents/${encodeURIComponent(docId)}/share`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ permission }),
    });
    const data = await res.json();
    if (!res.ok || !data?.shareSettings) throw new Error(data?.error || 'Failed to update share permissions');
    if (auth.currentUser) {
      firebaseCloudFunctions.manageWritingShareLink(docId, permission).catch(() => {});
    }
    return data.shareSettings as { isEnabled: boolean; permission: string; shareToken: string; updatedAt: string };
  }

  public static async resolveShareToken(token: string) {
    const res = await fetch(`/api/writing-studio/share/${encodeURIComponent(token)}`);
    const data = await res.json();
    if (res.ok && data?.document) return data as { permission: 'view' | 'comment' | 'edit'; document: RxDocument };
    const cf = await firebaseCloudFunctions.resolveWritingShareToken(token);
    return cf as unknown as { permission: 'view' | 'comment' | 'edit'; document: RxDocument };
  }

  // ---------------- References & Academic Databases ----------------
  public static async listReferences(documentId?: string): Promise<WritingReference[]> {
    const headers = await buildAuthHeaders();
    const qs = documentId ? `?documentId=${encodeURIComponent(documentId)}` : '';
    const res = await fetch(`/api/writing-studio/references${qs}`, { headers });
    const data = await res.json();
    return data?.references || [];
  }

  public static async saveReference(ref: Partial<WritingReference>): Promise<WritingReference> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/writing-studio/references', {
      method: 'POST',
      headers,
      body: JSON.stringify(ref),
    });
    const data = await res.json();
    if (!res.ok || !data?.reference) throw new Error(data?.error || 'Failed to save reference');
    return data.reference;
  }

  public static async lookupReference(input: { doi?: string; pmid?: string; url?: string }): Promise<WritingReference> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/writing-studio/references/lookup', {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
    });
    const data = await res.json();
    if (!res.ok || !data?.reference) throw new Error(data?.error || 'Identifier lookup failed');
    return data.reference;
  }

  public static async deleteReference(refId: string): Promise<void> {
    const headers = await buildAuthHeaders();
    await fetch(`/api/writing-studio/references/${encodeURIComponent(refId)}`, {
      method: 'DELETE',
      headers,
    });
  }

  public static async searchDatabases(queryText: string, sources?: Array<'pubmed' | 'openalex' | 'europepmc' | 'crossref'>) {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/writing-studio/sources/search', {
      method: 'POST',
      headers,
      body: JSON.stringify({ query: queryText, sources }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Database search failed');
    return data as {
      results: Array<{
        externalId: string;
        source: 'pubmed' | 'openalex' | 'europepmc' | 'crossref';
        title: string;
        authors: string[];
        journal: string;
        year?: number | string;
        doi?: string;
        pmid?: string;
        pmcid?: string;
        abstract?: string;
        url?: string;
        citationCount?: number;
      }>;
      warnings: string[];
    };
  }

  // ---------------- Gemini AI Writing & Quality Review ----------------
  public static async runAIAction(payload: {
    action:
      | 'auto-write'
      | 'continue'
      | 'outline'
      | 'abstract'
      | 'conclusion'
      | 'natural-writing'
      | 'paraphrase'
      | 'grammar'
      | 'expand'
      | 'shorten'
      | 'quality-review'
      | 'document-qa'
      | 'table-assist'
      | 'flowchart-spec';
    documentId?: string;
    documentType?: string;
    title?: string;
    sectionTitle?: string;
    text?: string;
    question?: string;
    mode?: NaturalWritingMode;
    languageLevel?: string;
    sources?: Array<{ title: string; pmid?: string; doi?: string; abstract?: string }>;
    sections?: Array<{ id: string; title: string; content: string }>;
    referencesCount?: number;
  }) {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/writing-studio/ai', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      throw new Error(data?.error || 'AI writing action failed');
    }
    return data as {
      success: boolean;
      modelUsed: string;
      fallbackUsed: boolean;
      inputTokens: number;
      outputTokens: number;
      estimatedCostUsd: number;
      result: Record<string, any>;
    };
  }

  public static async runQualityCheck(document: RxDocument): Promise<DocumentQualityReviewResult> {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/writing-studio/quality-check', {
      method: 'POST',
      headers,
      body: JSON.stringify({ document }),
    });
    const data = await res.json();
    if (!res.ok || !data?.review) throw new Error(data?.error || 'Quality check failed');
    return data.review;
  }

  // ---------------- Import & Export ----------------
  public static async importFile(input: { fileName: string; mimeType?: string; contentBase64?: string; textContent?: string }) {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/writing-studio/import', {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
    });
    const data = await res.json();
    if (!res.ok || !data?.imported) throw new Error(data?.error || 'Import failed');
    return data.imported as {
      title: string;
      rawText: string;
      htmlContent?: string;
      sections: RxDocument['sections'];
      references: WritingReference[];
      detectedFormat: string;
      warnings: string[];
    };
  }

  public static async exportFile(document: RxDocument, format: 'docx' | 'txt' | 'md' | 'html' | 'ris' | 'bibtex') {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/writing-studio/export', {
      method: 'POST',
      headers,
      body: JSON.stringify({ document, format }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Export failed');
    return data as { fileName: string; mimeType: string; contentBase64?: string; textContent?: string };
  }

  // ---------------- Admin Controls ----------------
  public static async adminGetOverview() {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/admin/writing-studio/overview', { headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Failed to load Writing Studio admin overview');
    return data as {
      settings: WritingSettingsDoc;
      documentTypes: WritingDocumentTypeDefinition[];
      templates: WritingTemplateDefinition[];
      prompts: WritingPromptConfig[];
      analytics: Record<string, any>;
    };
  }

  public static async adminSaveSettings(updates: Partial<WritingSettingsDoc>) {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/admin/writing-studio/settings', {
      method: 'PUT',
      headers,
      body: JSON.stringify(updates),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Failed to save settings');
    return data.settings as WritingSettingsDoc;
  }

  public static async adminSaveDocType(docType: Partial<WritingDocumentTypeDefinition> & { id: string; label: string }) {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/admin/writing-studio/document-types', {
      method: 'POST',
      headers,
      body: JSON.stringify(docType),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Failed to save document type');
    return data.documentType as WritingDocumentTypeDefinition;
  }

  public static async adminSaveTemplate(tpl: Partial<WritingTemplateDefinition> & { name: string }) {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/admin/writing-studio/templates', {
      method: 'POST',
      headers,
      body: JSON.stringify(tpl),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Failed to save template');
    return data.template as WritingTemplateDefinition;
  }

  public static async adminDeleteTemplate(id: string) {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/admin/writing-studio/templates/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Failed to delete template');
  }

  public static async adminSavePrompt(prompt: Partial<WritingPromptConfig> & { id: string; changeNote?: string }) {
    const headers = await buildAuthHeaders();
    const res = await fetch('/api/admin/writing-studio/prompts', {
      method: 'POST',
      headers,
      body: JSON.stringify(prompt),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Failed to save prompt');
    return data.prompt as WritingPromptConfig;
  }

  public static async adminGetPromptVersions(promptId: string) {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/admin/writing-studio/prompts/${encodeURIComponent(promptId)}/versions`, { headers });
    const data = await res.json();
    return (data?.versions || []) as Array<Record<string, any>>;
  }

  public static async adminRollbackPrompt(promptId: string, version: number) {
    const headers = await buildAuthHeaders();
    const res = await fetch(`/api/admin/writing-studio/prompts/${encodeURIComponent(promptId)}/rollback`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ version }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || 'Rollback failed');
    return data.prompt as WritingPromptConfig;
  }
}
