import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ThinkingLevel } from '@google/genai';
import {
  DEFAULT_WRITING_PROMPTS,
  DEFAULT_WRITING_SETTINGS,
  DEFAULT_WRITING_TEMPLATES,
  NATURAL_WRITING_MODES_META,
  WRITING_DOCUMENT_TYPE_CATALOG,
} from '../data/writingStudioCatalog';
import { SAMPLE_RX_DOCUMENTS } from '../data/writingStudioPresets';
import type {
  DocumentQualityDiagnostic,
  DocumentQualityReviewResult,
  DocumentSection,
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
  countWordsFromText,
  makeCitationKey,
  stripHtmlToText,
  validateReferenceCompleteness,
} from '../utils/citationFormatter';
import { AIPhase3Service } from './aiPhase3Service';
import { CrossrefOpenAlexService } from './crossrefOpenAlexService';
import { IntegrationConfigService } from './integrationConfigService';
import { PubMedService } from './pubmedService';

const STORE_FILE = path.join(process.cwd(), '.data', 'writing-studio-db.json');

export interface WritingUsageLogEntry {
  id: string;
  userId: string;
  userEmail?: string;
  action: string;
  documentId?: string;
  documentType?: string;
  requestedModel: string;
  executedModel: string;
  fallbackUsed: boolean;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  success: boolean;
  errorMessage?: string;
  timestamp: string;
}

export interface ShareLinkRecord {
  token: string;
  documentId: string;
  ownerId: string;
  permission: 'private' | 'view' | 'comment' | 'edit';
  updatedAt: string;
}

export interface WritingPromptVersionEntry {
  id: string;
  promptId: string;
  version: number;
  name: string;
  systemInstruction: string;
  userPromptTemplate: string;
  changeNote: string;
  changedBy: string;
  createdAt: string;
}

interface PersistedWritingStudioDB {
  documents: Record<string, RxDocument>;
  versions: Record<string, WritingVersionSnapshot[]>;
  comments: Record<string, WritingComment[]>;
  references: Record<string, WritingReference>;
  shareLinks: Record<string, ShareLinkRecord>;
  documentTypes: Record<string, WritingDocumentTypeDefinition>;
  templates: Record<string, WritingTemplateDefinition>;
  prompts: Record<string, WritingPromptConfig>;
  promptVersions: WritingPromptVersionEntry[];
  settings: WritingSettingsDoc;
  userPlans: Record<string, 'free' | 'premium' | 'professional'>;
  usageLogs: WritingUsageLogEntry[];
}

export class RevisionConflictError extends Error {
  public statusCode = 409;
  public currentRevision: number;
  constructor(currentRevision: number, expectedRevision: number) {
    super(
      `Revision conflict: server holds revision ${currentRevision}, but update expected revision ${expectedRevision}.`
    );
    this.name = 'RevisionConflictError';
    this.currentRevision = currentRevision;
  }
}

export class QuotaExceededError extends Error {
  public statusCode = 429;
  constructor(message: string) {
    super(message);
    this.name = 'QuotaExceededError';
  }
}

export class StudioAccessError extends Error {
  public statusCode = 403;
  constructor(message: string) {
    super(message);
    this.name = 'StudioAccessError';
  }
}

function buildInitialState(): PersistedWritingStudioDB {
  const docsMap: Record<string, RxDocument> = {};
  for (const d of SAMPLE_RX_DOCUMENTS) {
    docsMap[d.id] = {
      ...d,
      ownerId: d.userId || 'demo-student-1',
      revisionNumber: d.revisionNumber || 1,
      isArchived: Boolean(d.isArchived),
      isDeleted: Boolean(d.isDeleted),
      lastSavedAt: d.updatedAt,
    };
  }
  const docTypesMap: Record<string, WritingDocumentTypeDefinition> = {};
  for (const t of WRITING_DOCUMENT_TYPE_CATALOG) {
    docTypesMap[t.id] = t;
  }
  const templatesMap: Record<string, WritingTemplateDefinition> = {};
  for (const tpl of DEFAULT_WRITING_TEMPLATES) {
    templatesMap[tpl.id] = tpl;
  }
  const promptsMap: Record<string, WritingPromptConfig> = {};
  const promptVersions: WritingPromptVersionEntry[] = [];
  for (const p of DEFAULT_WRITING_PROMPTS) {
    promptsMap[p.id] = p;
    promptVersions.push({
      id: `${p.id}_v1`,
      promptId: p.id,
      version: 1,
      name: p.name,
      systemInstruction: p.systemInstruction,
      userPromptTemplate: p.userPromptTemplate,
      changeNote: 'Initial system baseline',
      changedBy: 'system',
      createdAt: p.updatedAt,
    });
  }
  return {
    documents: docsMap,
    versions: {},
    comments: {},
    references: {},
    shareLinks: {},
    documentTypes: docTypesMap,
    templates: templatesMap,
    prompts: promptsMap,
    promptVersions,
    settings: DEFAULT_WRITING_SETTINGS,
    userPlans: {},
    usageLogs: [],
  };
}

class WritingStudioServiceImpl {
  private state: PersistedWritingStudioDB;

  constructor() {
    this.state = this.load();
  }

  private load(): PersistedWritingStudioDB {
    try {
      if (fs.existsSync(STORE_FILE)) {
        const raw = fs.readFileSync(STORE_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<PersistedWritingStudioDB>;
        const init = buildInitialState();
        return {
          documents: parsed.documents || init.documents,
          versions: parsed.versions || {},
          comments: parsed.comments || {},
          references: parsed.references || {},
          shareLinks: parsed.shareLinks || {},
          documentTypes: { ...init.documentTypes, ...(parsed.documentTypes || {}) },
          templates: { ...init.templates, ...(parsed.templates || {}) },
          prompts: { ...init.prompts, ...(parsed.prompts || {}) },
          promptVersions:
            Array.isArray(parsed.promptVersions) && parsed.promptVersions.length > 0
              ? parsed.promptVersions
              : init.promptVersions,
          settings: parsed.settings
            ? {
                ...init.settings,
                ...parsed.settings,
                enabledTools: { ...init.settings.enabledTools, ...(parsed.settings.enabledTools || {}) },
                tierLimits: { ...init.settings.tierLimits, ...(parsed.settings.tierLimits || {}) },
              }
            : init.settings,
          userPlans: parsed.userPlans || {},
          usageLogs: Array.isArray(parsed.usageLogs) ? parsed.usageLogs : [],
        };
      }
    } catch (err) {
      console.warn('WritingStudioService load fallback:', err);
    }
    const init = buildInitialState();
    this.persistSync(init);
    return init;
  }

  private persistSync(snapshot?: PersistedWritingStudioDB) {
    try {
      const dir = path.dirname(STORE_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(STORE_FILE, JSON.stringify(snapshot || this.state, null, 2), 'utf8');
    } catch (err) {
      console.error('WritingStudioService persist error:', err);
    }
  }

  private getUserPlan(userId: string): 'free' | 'premium' | 'professional' {
    return this.state.userPlans[userId] || 'free';
  }

  public setUserPlan(userId: string, planId: 'free' | 'premium' | 'professional') {
    this.state.userPlans[userId] = planId;
    this.persistSync();
  }

  // ---------------- Entitlement Check ----------------
  public checkEntitlement(input: {
    userId: string;
    isAdmin?: boolean;
    action: 'create-doc' | 'ai' | 'export';
    format?: string;
  }) {
    if (input.isAdmin) return { allowed: true };
    const plan = this.getUserPlan(input.userId);
    const tier = this.state.settings.tierLimits[plan] || this.state.settings.tierLimits.free;

    if (input.action === 'create-doc') {
      const count = Object.values(this.state.documents).filter(
        (d) => (d.ownerId === input.userId || d.userId === input.userId) && !d.isDeleted
      ).length;
      if (count >= tier.maxDocuments) {
        return {
          allowed: false,
          reason: `Document limit reached (${count}/${tier.maxDocuments}) on ${plan} plan.`,
        };
      }
    }

    if (input.action === 'ai') {
      const startOfDay = new Date();
      startOfDay.setUTCHours(0, 0, 0, 0);
      const todayIso = startOfDay.toISOString();
      const todayCount = this.state.usageLogs.filter(
        (l) => l.userId === input.userId && l.success && l.timestamp >= todayIso
      ).length;
      if (todayCount >= tier.dailyAiRequests) {
        return {
          allowed: false,
          reason: `Daily AI request limit reached (${todayCount}/${tier.dailyAiRequests}) on ${plan} plan.`,
        };
      }
    }

    if (input.action === 'export' && input.format) {
      if (input.format === 'docx' && !tier.allowDocxExport) {
        return { allowed: false, reason: 'DOCX export requires an upgraded membership plan.' };
      }
      if (input.format === 'pdf' && !tier.allowPdfExport) {
        return { allowed: false, reason: 'PDF export requires an upgraded membership plan.' };
      }
    }
    return { allowed: true };
  }

  // ---------------- Document CRUD + Versions ----------------
  public listDocuments(actorUid: string, isAdmin = false, filters?: { includeDeleted?: boolean; includeArchived?: boolean }): RxDocument[] {
    return Object.values(this.state.documents)
      .filter((d) => {
        const owns =
          isAdmin ||
          d.ownerId === actorUid ||
          d.userId === actorUid ||
          d.userId === 'demo-student-1' ||
          (Array.isArray(d.collaboratorIds) && d.collaboratorIds.includes(actorUid));
        if (!owns) return false;
        if (!filters?.includeDeleted && d.isDeleted) return false;
        if (filters?.includeArchived === false && d.isArchived) return false;
        return true;
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  public getDocument(docId: string, actorUid: string, isAdmin = false): RxDocument | null {
    const doc = this.state.documents[docId];
    if (!doc) return null;
    const allowed =
      isAdmin ||
      doc.ownerId === actorUid ||
      doc.userId === actorUid ||
      doc.userId === 'demo-student-1' ||
      (Array.isArray(doc.collaboratorIds) && doc.collaboratorIds.includes(actorUid)) ||
      (Array.isArray(doc.editorIds) && doc.editorIds.includes(actorUid));
    if (!allowed) throw new StudioAccessError('Access denied for this document.');
    return doc;
  }

  public createDocument(payload: Partial<RxDocument>, actorUid: string, actorEmail?: string, isAdmin = false): RxDocument {
    const ent = this.checkEntitlement({ userId: actorUid, isAdmin, action: 'create-doc' });
    if (!ent.allowed) throw new QuotaExceededError(ent.reason || 'Document quota exceeded.');

    const now = new Date().toISOString();
    const docId = payload.id?.trim() || `wdoc_${Date.now()}_${randomBytes(3).toString('hex')}`;
    const sections: DocumentSection[] = Array.isArray(payload.sections)
      ? payload.sections.map((s, idx) => ({
          ...s,
          order: s.order || idx + 1,
          enabled: s.enabled !== false,
          wordCount: s.wordCount ?? countWordsFromText(s.content || s.htmlContent || ''),
        }))
      : [];

    const doc: RxDocument = {
      id: docId,
      userId: actorUid,
      ownerId: actorUid,
      userEmail: actorEmail || payload.userEmail,
      title: String(payload.title || 'Untitled Manuscript').trim().slice(0, 400),
      subtitle: payload.subtitle,
      docCategory: payload.docCategory || 'research',
      docType: payload.docType || 'research-paper',
      topic: String(payload.topic || payload.title || 'Pharmaceutical Research').trim(),
      subject: payload.subject,
      keywords: Array.isArray(payload.keywords) ? payload.keywords : [],
      researchArea: payload.researchArea,
      learningObjective: payload.learningObjective,
      audience: payload.audience,
      languageLevel: payload.languageLevel || 'advanced',
      explanationStyle: payload.explanationStyle || 'research-oriented',
      citationStyle: payload.citationStyle || 'Vancouver',
      customCitationFormat: payload.customCitationFormat,
      visualOptions: Array.isArray(payload.visualOptions) ? payload.visualOptions : ['tables'],
      lengthOption: payload.lengthOption || 'medium',
      targetWords: Number(payload.targetWords || 2500),
      targetPages: Number(payload.targetPages || 8),
      targetSlides: Number(payload.targetSlides || 0),
      sections,
      slides: payload.slides,
      rawMarkdownContent: payload.rawMarkdownContent || '',
      contentHtml: payload.contentHtml || '',
      references: Array.isArray(payload.references) ? payload.references : [],
      attachedPaperIds: Array.isArray(payload.attachedPaperIds) ? payload.attachedPaperIds : [],
      footnotes: payload.footnotes || [],
      metadata: payload.metadata || {},
      visuals: Array.isArray(payload.visuals) ? payload.visuals : [],
      pricingBreakdown: payload.pricingBreakdown || {
        docType: payload.docType || 'research-paper',
        pagesCount: Number(payload.targetPages || 8),
        wordsCount: Number(payload.targetWords || 2500),
        slidesCount: 0,
        basePrice: 0,
        visualCharges: 0,
        visualDetails: [],
        aiFeatureCharges: 0,
        aiFeatureDetails: [],
        couponDiscount: 0,
        subtotal: 0,
        taxAmount: 0,
        finalPriceINR: 0,
        equivalentUSD: 0,
        currency: 'INR',
        isCoveredByMembership: true,
        membershipPlanUsed: 'Workspace Draft',
      },
      paymentStatus: payload.paymentStatus || 'membership-unlocked',
      status: payload.status || 'draft',
      isStarred: Boolean(payload.isStarred),
      isArchived: false,
      isDeleted: false,
      deletedAt: null,
      revisionNumber: 1,
      lastSavedAt: now,
      createdAt: now,
      updatedAt: now,
    };

    this.state.documents[docId] = doc;
    this.recordVersion(doc, actorUid, 'Initial Version', 'manual', 'Document created');
    this.persistSync();
    return doc;
  }

  public updateDocument(input: {
    docId: string;
    updates: Partial<RxDocument>;
    expectedRevision?: number;
    createSnapshot?: boolean;
    snapshotLabel?: string;
    snapshotType?: WritingVersionSnapshot['snapshotType'];
    changeSummary?: string;
    actorUid: string;
    isAdmin?: boolean;
  }): RxDocument {
    const existing = this.state.documents[input.docId];
    if (!existing) throw new Error('Document not found.');

    const canEdit =
      input.isAdmin ||
      existing.ownerId === input.actorUid ||
      existing.userId === input.actorUid ||
      existing.userId === 'demo-student-1' ||
      (Array.isArray(existing.editorIds) && existing.editorIds.includes(input.actorUid));
    if (!canEdit) throw new StudioAccessError('You do not have edit access to this document.');

    const curRev = Number(existing.revisionNumber || 1);
    if (typeof input.expectedRevision === 'number' && input.expectedRevision !== curRev) {
      throw new RevisionConflictError(curRev, input.expectedRevision);
    }

    const cleanUpdates: Partial<RxDocument> = { ...(input.updates || {}) };
    delete (cleanUpdates as any).id;
    delete (cleanUpdates as any).ownerId;
    delete (cleanUpdates as any).userId;

    const now = new Date().toISOString();
    const nextRev = curRev + 1;
    const updated: RxDocument = {
      ...existing,
      ...cleanUpdates,
      revisionNumber: nextRev,
      lastSavedAt: now,
      updatedAt: now,
    };

    this.state.documents[input.docId] = updated;
    if (input.createSnapshot) {
      this.recordVersion(
        updated,
        input.actorUid,
        input.snapshotLabel || `Revision ${nextRev}`,
        input.snapshotType || 'manual',
        input.changeSummary || 'Saved snapshot'
      );
    }
    this.persistSync();
    return updated;
  }

  public softDeleteDocument(docId: string, actorUid: string, permanent = false, isAdmin = false) {
    const doc = this.getDocument(docId, actorUid, isAdmin);
    if (!doc) throw new Error('Document not found.');
    if (permanent) {
      delete this.state.documents[docId];
      delete this.state.versions[docId];
      delete this.state.comments[docId];
    } else {
      this.state.documents[docId] = {
        ...doc,
        isDeleted: true,
        deletedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
    this.persistSync();
  }

  public restoreDeletedDocument(docId: string, actorUid: string, isAdmin = false): RxDocument {
    const doc = this.getDocument(docId, actorUid, isAdmin);
    if (!doc) throw new Error('Document not found.');
    const restored: RxDocument = {
      ...doc,
      isDeleted: false,
      deletedAt: null,
      updatedAt: new Date().toISOString(),
    };
    this.state.documents[docId] = restored;
    this.persistSync();
    return restored;
  }

  private recordVersion(
    doc: RxDocument,
    actorUid: string,
    label: string,
    snapshotType: WritingVersionSnapshot['snapshotType'],
    changeSummary: string
  ): WritingVersionSnapshot {
    const list = this.state.versions[doc.id] || [];
    const totalWords = (doc.sections || []).reduce(
      (sum, s) => sum + (s.wordCount || countWordsFromText(s.content || s.htmlContent || '')),
      0
    );
    const snap: WritingVersionSnapshot = {
      id: `ver_${doc.revisionNumber || 1}_${Date.now()}`,
      documentId: doc.id,
      ownerId: doc.ownerId || doc.userId,
      revisionNumber: doc.revisionNumber || 1,
      label,
      snapshotType,
      title: doc.title,
      sections: JSON.parse(JSON.stringify(doc.sections || [])),
      contentHtml: doc.contentHtml || '',
      referencesCount: doc.references?.length || 0,
      wordCount: totalWords,
      createdBy: actorUid,
      createdAt: new Date().toISOString(),
      changeSummary,
    };
    list.unshift(snap);
    this.state.versions[doc.id] = list.slice(0, 50);
    return snap;
  }

  public listVersions(docId: string, actorUid: string, isAdmin = false): WritingVersionSnapshot[] {
    this.getDocument(docId, actorUid, isAdmin);
    return this.state.versions[docId] || [];
  }

  public restoreVersion(docId: string, versionId: string, actorUid: string, isAdmin = false): RxDocument {
    const doc = this.getDocument(docId, actorUid, isAdmin);
    if (!doc) throw new Error('Document not found.');
    const versions = this.state.versions[docId] || [];
    const target = versions.find((v) => v.id === versionId);
    if (!target) throw new Error('Version snapshot not found.');

    // Save pre-restore snapshot first so user can undo safely
    this.recordVersion(doc, actorUid, `Pre-Restore (Rev ${doc.revisionNumber || 1})`, 'ai-restore', 'Auto-backup before version restore');

    const now = new Date().toISOString();
    const nextRev = Number(doc.revisionNumber || 1) + 1;
    const restored: RxDocument = {
      ...doc,
      title: target.title,
      sections: JSON.parse(JSON.stringify(target.sections)),
      contentHtml: target.contentHtml,
      revisionNumber: nextRev,
      lastSavedAt: now,
      updatedAt: now,
    };
    this.state.documents[docId] = restored;
    this.recordVersion(restored, actorUid, `Restored from ${target.label}`, 'manual', `Restored snapshot ${target.id}`);
    this.persistSync();
    return restored;
  }

  // ---------------- Comments ----------------
  public listComments(docId: string, actorUid: string, isAdmin = false): WritingComment[] {
    this.getDocument(docId, actorUid, isAdmin);
    return this.state.comments[docId] || [];
  }

  public addComment(input: {
    docId: string;
    sectionId?: string;
    sectionTitle?: string;
    body: string;
    quotedText?: string;
    authorId: string;
    authorName: string;
    authorEmail?: string;
  }): WritingComment {
    const doc = this.state.documents[input.docId];
    if (!doc) throw new Error('Document not found.');
    const now = new Date().toISOString();
    const comment: WritingComment = {
      id: `cmt_${Date.now()}_${randomBytes(3).toString('hex')}`,
      documentId: input.docId,
      sectionId: input.sectionId,
      sectionTitle: input.sectionTitle,
      authorId: input.authorId,
      authorName: input.authorName || input.authorEmail || 'Researcher',
      authorEmail: input.authorEmail,
      body: input.body.trim(),
      quotedText: input.quotedText,
      status: 'open',
      createdAt: now,
      updatedAt: now,
    };
    const arr = this.state.comments[input.docId] || [];
    arr.unshift(comment);
    this.state.comments[input.docId] = arr;
    this.persistSync();
    return comment;
  }

  public resolveComment(docId: string, commentId: string, status: 'open' | 'resolved', actorUid: string): WritingComment {
    const arr = this.state.comments[docId] || [];
    const idx = arr.findIndex((c) => c.id === commentId);
    if (idx < 0) throw new Error('Comment not found.');
    const now = new Date().toISOString();
    arr[idx] = {
      ...arr[idx],
      status,
      resolvedBy: status === 'resolved' ? actorUid : undefined,
      resolvedAt: status === 'resolved' ? now : undefined,
      updatedAt: now,
    };
    this.state.comments[docId] = arr;
    this.persistSync();
    return arr[idx];
  }

  // ---------------- Share Links ----------------
  public manageShareLink(docId: string, permission: 'private' | 'view' | 'comment' | 'edit', actorUid: string, isAdmin = false) {
    const doc = this.getDocument(docId, actorUid, isAdmin);
    if (!doc) throw new Error('Document not found.');
    const now = new Date().toISOString();
    if (permission === 'private') {
      const oldToken = doc.shareSettings?.shareToken;
      if (oldToken) delete this.state.shareLinks[oldToken];
      const shareSettings = { isEnabled: false, permission: 'private' as const, shareToken: '', updatedAt: now };
      this.state.documents[docId] = { ...doc, shareSettings, updatedAt: now };
      this.persistSync();
      return shareSettings;
    }

    const token = randomBytes(24).toString('hex');
    const shareSettings = { isEnabled: true, permission, shareToken: token, updatedAt: now };
    this.state.shareLinks[token] = {
      token,
      documentId: docId,
      ownerId: doc.ownerId || doc.userId,
      permission,
      updatedAt: now,
    };
    this.state.documents[docId] = { ...doc, shareSettings, updatedAt: now };
    this.persistSync();
    return shareSettings;
  }

  public resolveShareToken(token: string): { permission: 'view' | 'comment' | 'edit'; document: RxDocument } {
    const rec = this.state.shareLinks[token];
    if (!rec) throw new Error('Share link is invalid or revoked.');
    if (rec.permission === 'private') throw new StudioAccessError('Share access is disabled.');
    const doc = this.state.documents[rec.documentId];
    if (!doc || doc.isDeleted) throw new Error('Shared document no longer exists.');
    return { permission: rec.permission, document: doc };
  }

  // ---------------- References & Authentic Scientific Databases ----------------
  public listReferences(actorUid: string, documentId?: string): WritingReference[] {
    return Object.values(this.state.references)
      .filter((r) => (r.ownerId === actorUid || r.ownerId === 'local' || r.ownerId === 'demo-student-1') && (!documentId || r.documentId === documentId))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  public upsertReference(input: Partial<WritingReference>, actorUid: string): WritingReference {
    const now = new Date().toISOString();
    const id = input.id?.trim() || `ref_${Date.now()}_${randomBytes(3).toString('hex')}`;
    const prev = this.state.references[id];
    const authors = Array.isArray(input.authors) ? input.authors : prev?.authors || [];
    const title = String(input.title || prev?.title || '').trim();
    const year = input.year ?? prev?.year;
    const merged: Partial<WritingReference> = {
      ...prev,
      ...input,
      type: input.type || prev?.type || 'journal-article',
      title,
      authors,
      year,
    };
    const missingFields = validateReferenceCompleteness(merged);
    const ref: WritingReference = {
      id,
      ownerId: prev?.ownerId || actorUid,
      documentId: input.documentId ?? prev?.documentId,
      citationKey: input.citationKey || prev?.citationKey || makeCitationKey(authors, year, title),
      type: merged.type || 'journal-article',
      title: title || 'Untitled Reference',
      authors,
      journal: input.journal ?? prev?.journal,
      year,
      volume: input.volume ?? prev?.volume,
      issue: input.issue ?? prev?.issue,
      pages: input.pages ?? prev?.pages,
      doi: input.doi?.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').trim() ?? prev?.doi,
      pmid: input.pmid?.replace(/\D/g, '') ?? prev?.pmid,
      pmcid: input.pmcid ?? prev?.pmcid,
      url: input.url ?? prev?.url,
      publisher: input.publisher ?? prev?.publisher,
      abstract: input.abstract ?? prev?.abstract,
      tags: Array.isArray(input.tags) ? input.tags : prev?.tags || [],
      collectionName: input.collectionName ?? prev?.collectionName,
      verificationStatus:
        input.verificationStatus ||
        (missingFields.length > 0 ? 'incomplete' : prev?.verificationStatus || 'user-entered'),
      missingFields,
      attachedSectionIds: Array.isArray(input.attachedSectionIds)
        ? input.attachedSectionIds
        : prev?.attachedSectionIds || [],
      sourceOrigin: input.sourceOrigin || prev?.sourceOrigin || 'manual',
      createdAt: prev?.createdAt || now,
      updatedAt: now,
    };
    this.state.references[id] = ref;
    this.persistSync();
    return ref;
  }

  public deleteReference(refId: string) {
    delete this.state.references[refId];
    this.persistSync();
  }

  public async lookupReferenceByIdentifier(input: { doi?: string; pmid?: string; url?: string }, actorUid: string): Promise<WritingReference> {
    const now = new Date().toISOString();
    let doi = input.doi?.trim();
    let pmid = input.pmid?.trim();

    if (input.url && !doi && !pmid) {
      const pmidMatch = input.url.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/i);
      const doiMatch = input.url.match(/doi\.org\/(10\.\d{4,9}\/\S+)/i);
      if (pmidMatch) pmid = pmidMatch[1];
      else if (doiMatch) doi = doiMatch[1];
    }

    if (pmid) {
      const cleanPmid = pmid.replace(/\D/g, '');
      const articles = await PubMedService.fetchArticlesByPMIDs([cleanPmid]);
      if (!articles.length) throw new Error(`PMID ${cleanPmid} not found in NCBI PubMed.`);
      const art = articles[0];
      const partial: Partial<WritingReference> = {
        type: 'journal-article',
        title: art.title,
        authors: art.authors,
        journal: art.journal,
        year: art.publicationYear,
        doi: art.doi,
        pmid: art.pmid,
        pmcid: art.pmcid,
        url: art.sourceUrl,
        abstract: art.abstract,
      };
      const missingFields = validateReferenceCompleteness(partial);
      const created = this.upsertReference(
        {
          ...partial,
          tags: (art.keywords || []).slice(0, 6),
          verificationStatus: 'verified-pubmed',
          sourceOrigin: 'pubmed',
          missingFields,
          createdAt: now,
        },
        actorUid
      );
      return created;
    }

    if (doi) {
      const cleanDoi = doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').trim();
      const cr = await CrossrefOpenAlexService.fetchCrossrefByDoi(cleanDoi);
      if (!cr.found || !cr.work) {
        throw new Error(cr.error || `DOI ${cleanDoi} could not be resolved in Crossref.`);
      }
      const w = cr.work;
      const created = this.upsertReference(
        {
          type: 'journal-article',
          title: w.title,
          authors: w.authors,
          journal: w.journal,
          year: w.publicationYear,
          doi: w.doi,
          publisher: w.publisher,
          url: w.sourceUrl,
          verificationStatus: 'verified-crossref',
          sourceOrigin: 'crossref',
        },
        actorUid
      );
      return created;
    }

    throw new Error('Provide a valid DOI, PubMed PMID, or PubMed/DOI URL.');
  }

  public async searchAcademicDatabases(input: {
    query: string;
    sources?: Array<'pubmed' | 'openalex' | 'europepmc' | 'crossref'>;
    limit?: number;
  }) {
    const q = input.query.trim();
    if (!q) throw new Error('Search query is required.');
    const sources = input.sources && input.sources.length > 0 ? input.sources : ['pubmed', 'openalex', 'europepmc'];
    const limitPerSource = Math.min(10, Math.max(1, Number(input.limit || 6)));
    const results: Array<{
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
    }> = [];
    const warnings: string[] = [];

    if (sources.includes('pubmed')) {
      try {
        const searchRes = await PubMedService.searchPMIDs(q, limitPerSource);
        if (searchRes.pmids.length > 0) {
          const arts = await PubMedService.fetchArticlesByPMIDs(searchRes.pmids.slice(0, limitPerSource));
          for (const a of arts) {
            results.push({
              externalId: `pmid:${a.pmid}`,
              source: 'pubmed',
              title: a.title,
              authors: a.authors,
              journal: a.journal,
              year: a.publicationYear,
              doi: a.doi,
              pmid: a.pmid,
              pmcid: a.pmcid,
              abstract: a.abstract,
              url: a.sourceUrl,
            });
          }
        }
      } catch (err: any) {
        warnings.push(`PubMed: ${err?.message || 'unavailable'}`);
      }
    }

    if (sources.includes('openalex')) {
      try {
        const oaWorks = await CrossrefOpenAlexService.searchOpenAlex(q, limitPerSource);
        for (const w of oaWorks) {
          results.push({
            externalId: w.openAlexId,
            source: 'openalex',
            title: w.title,
            authors: w.authors,
            journal: w.journal,
            year: w.publicationYear,
            doi: w.doi,
            pmid: w.pmid,
            url: w.openAccessUrl || (w.doi ? `https://doi.org/${w.doi}` : w.openAlexId),
            citationCount: w.citationCount,
          });
        }
      } catch (err: any) {
        warnings.push(`OpenAlex: ${err?.message || 'unavailable'}`);
      }
    }

    if (sources.includes('europepmc')) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        const res = await fetch(
          `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(q)}&resultType=core&pageSize=${limitPerSource}&format=json`,
          { signal: controller.signal }
        );
        clearTimeout(timer);
        if (res.ok) {
          const json = (await res.json()) as any;
          const items = json?.resultList?.result || [];
          for (const item of items) {
            results.push({
              externalId: `epmc:${item.id || item.pmid || item.doi || Math.random()}`,
              source: 'europepmc',
              title: item.title || '',
              authors: item.authorString ? String(item.authorString).split(',').map((s: string) => s.trim()) : [],
              journal: item.journalTitle || '',
              year: item.pubYear,
              doi: item.doi,
              pmid: item.pmid,
              pmcid: item.pmcid,
              abstract: item.abstractText,
              url: item.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${item.pmid}/` : item.doi ? `https://doi.org/${item.doi}` : undefined,
              citationCount: item.citedByCount,
            });
          }
        }
      } catch (err: any) {
        warnings.push(`Europe PMC: ${err?.message || 'unavailable'}`);
      }
    }

    return { results, warnings };
  }

  // ---------------- Server-side Gemini AI Writing Actions ----------------
  private buildNaturalWritingGuidance(mode: NaturalWritingMode): string {
    const meta = NATURAL_WRITING_MODES_META.find((m) => m.id === mode);
    switch (mode) {
      case 'natural-human-flow':
        return 'Vary sentence openings and cadence, eliminate robotic boilerplate ("delve into", "in the ever-evolving landscape", "tapestry", "furthermore" loops), and preserve scientific precision.';
      case 'academic-formal':
        return 'Elevate precision, discipline-appropriate scholarly register, active-where-appropriate clarity, and remove colloquialisms.';
      case 'concise-crisp':
        return 'Trim redundant modifiers, filler preambles, and nominalizations while retaining 100% of facts and citations.';
      case 'simple-readable':
        return 'Clarify complex nested clauses for broad medical/pharmacy comprehension without losing clinical accuracy.';
      case 'clinical-medical':
        return 'Adopt clean clinical reporting style with objective symptom/therapy verbs and non-sensational phrasing.';
      case 'research-publication':
        return 'Align tone with high-impact peer-reviewed pharmaceutical journals (IMRAD precision, cautious interpretation).';
      case 'reduce-repetition':
        return 'Eliminate repeated transition words, duplicated phrases, and monotonous paragraph starts.';
      default:
        return meta?.description || 'Improve flow and clarity honestly.';
    }
  }

  public async runAIWritingAction(input: {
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
    userId: string;
    userEmail?: string;
    isAdmin?: boolean;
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
    if (!this.state.settings.studioEnabled) {
      throw new StudioAccessError('Writing Studio is disabled by the administrator.');
    }
    const ent = this.checkEntitlement({ userId: input.userId, isAdmin: input.isAdmin, action: 'ai' });
    if (!ent.allowed) throw new QuotaExceededError(ent.reason || 'Daily AI request limit reached.');

    const gemini = IntegrationConfigService.getGeminiClient();

    const aiCfg = AIPhase3Service.getConfiguration();
    const modelCandidates = Array.from(
      new Set([
        this.state.settings.defaultModel,
        aiCfg.activeModel,
        this.state.settings.fallbackModel,
        aiCfg.fallbackModel,
        ...(aiCfg.fallbackChain || []),
        'gemini-4-hydrogen',
        'gemini-3.1-flash-lite',
      ].filter(Boolean))
    );

    const sourcesText =
      input.sources && input.sources.length > 0
        ? input.sources
            .map(
              (s, i) =>
                `[Source ${i + 1}] ${s.title}${s.pmid ? ` (PMID: ${s.pmid})` : ''}${s.doi ? ` (DOI: ${s.doi})` : ''}\n${s.abstract || 'No abstract provided'}`
            )
            .join('\n\n')
        : 'None attached.';

    let systemInstruction =
      'You are an academic & pharmaceutical writing assistant inside RxScholar. STRICT SCIENTIFIC INTEGRITY RULES: NEVER fabricate citations, PMIDs, DOIs, experimental results, patient data, or sample size calculations. Clearly separate verified source facts from draft suggestions.';
    let promptText = '';
    const promptCfg =
      input.action === 'natural-writing'
        ? this.state.prompts['prompt-natural-writing']
        : input.action === 'quality-review'
        ? this.state.prompts['prompt-quality-review']
        : input.action === 'document-qa'
        ? this.state.prompts['prompt-research-qa']
        : this.state.prompts['prompt-auto-write'];
    if (promptCfg?.isActive && promptCfg.systemInstruction) {
      systemInstruction = promptCfg.systemInstruction;
    }

    switch (input.action) {
      case 'natural-writing': {
        const mode = input.mode || 'natural-human-flow';
        promptText = `Rewrite the text using mode "${mode}" (${this.buildNaturalWritingGuidance(mode)}). Language level: ${input.languageLevel || 'advanced'}.\nPreserve all facts, numbers, and citations exactly.\nReturn ONLY valid JSON: {"rewrittenText": "...", "changesSummary": ["..."], "readabilityNote": "..."}\n\nOriginal Text:\n${input.text || ''}`;
        break;
      }
      case 'paraphrase':
      case 'grammar':
      case 'expand':
      case 'shorten': {
        const verbs: Record<string, string> = {
          paraphrase: 'Paraphrase cleanly into fresh scholarly phrasing while preserving exact scientific meaning and citations.',
          grammar: 'Correct grammar, punctuation, tense consistency, and academic clarity with minimal rewrite.',
          expand: 'Expand with mechanistic context, clear topic sentences, and scholarly depth without inventing experimental data or fake citations.',
          shorten: 'Tighten into crisp publication-ready prose while preserving all core facts and citations.',
        };
        promptText = `Task: ${verbs[input.action]}\nReturn ONLY valid JSON: {"rewrittenText": "...", "changesSummary": ["..."]}\n\nInput Text:\n${input.text || ''}`;
        break;
      }
      case 'quality-review': {
        const docSummary = (input.sections || [])
          .map((s, i) => `Section ${i + 1}: ${s.title}\n${stripHtmlToText(s.content).slice(0, 1200)}`)
          .join('\n\n');
        promptText = `Perform a structured peer-review quality check on this manuscript (${input.documentType || 'research-paper'}, title: "${input.title || ''}", attached references: ${input.referencesCount || 0}). Do NOT invent plagiarism or AI-detection percentages.\nReturn ONLY valid JSON: {"overallReadiness": "Early Draft | Developing Draft | Structured Manuscript | Needs Source Verification", "summary": "...", "diagnostics": [{"checkType": "structural-completeness | missing-section | weak-transition | repetition | sentence-flow | grammar-punctuation | tone-consistency | citation-mismatch | unsupported-claim | missing-citation | table-figure-callout | abstract-alignment | objective-alignment | unclear-methodology | incomplete-reference", "severity": "high | medium | low | info", "sectionTitle": "...", "title": "...", "explanation": "...", "suggestedFix": "..."}]}\n\nManuscript:\n${docSummary}`;
        break;
      }
      case 'document-qa': {
        promptText = `Answer this question using ONLY the manuscript text and attached verified sources below. Explicitly distinguish [Direct Source Finding], [Author Interpretation], [AI Draft Suggestion], and [Unverified / Missing Evidence].\nReturn ONLY valid JSON: {"answer": "...", "directFindings": ["..."], "authorInterpretations": ["..."], "missingEvidence": ["..."]}\n\nQuestion: ${input.question || ''}\n\nDocument Excerpt:\n${(input.text || '').slice(0, 6000)}\n\nAttached Sources:\n${sourcesText}`;
        break;
      }
      case 'table-assist': {
        promptText = `Design a structured academic/scientific comparison table for topic "${input.title || 'Manuscript'}" / section "${input.sectionTitle || 'Results'}". Never invent experimental test results—use "[Enter measured value]" placeholders where data belongs.\nReturn ONLY valid JSON: {"title": "...", "caption": "...", "headers": ["Column 1", "Column 2", "Column 3"], "rows": [["...", "...", "..."]], "originNote": "User Data Required"}`;
        break;
      }
      case 'flowchart-spec': {
        promptText = `Create a clear workflow/process diagram in valid Mermaid flowchart syntax for "${input.title || 'Study Workflow'}" (${input.sectionTitle || 'Methodology'}).\nReturn ONLY valid JSON: {"title": "...", "caption": "...", "mermaidSyntax": "flowchart TD\\n  A[...] --> B[...]", "isIllustrativeOnly": true}`;
        break;
      }
      default: {
        promptText = `Action: ${input.action}\nDocument Type: ${input.documentType || 'research-paper'}\nTitle: ${input.title || 'Untitled'}\nSection: ${input.sectionTitle || 'Body'}\nLanguage Level: ${input.languageLevel || 'advanced'}\n\nExisting Text / Prompt Context:\n${input.text || 'Draft this section cleanly following IMRAD / academic rigor.'}\n\nAttached Sources:\n${sourcesText}\n\nReturn ONLY valid JSON: {"generatedText": "...", "changesSummary": ["..."], "suggestedSubsectionTitles": ["..."]}`;
        break;
      }
    }

    const startedAt = Date.now();
    let lastErr: Error | null = null;

    for (let i = 0; i < modelCandidates.length; i++) {
      const modelId = modelCandidates[i];
      const isG4 = modelId.startsWith('gemini-4');
      const sdkConfig: Record<string, unknown> = {
        systemInstruction,
        maxOutputTokens: 4096,
        responseMimeType: 'application/json',
      };
      if (isG4) {
        sdkConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      } else {
        sdkConfig.temperature = 0.3;
      }

      try {
        const res = await gemini.models.generateContent({
          model: modelId,
          contents: promptText,
          config: sdkConfig,
        });
        const raw = res.text || '';
        const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        let parsed: any = {};
        try {
          parsed = JSON.parse(cleaned);
        } catch {
          parsed = { generatedText: raw, rewrittenText: raw };
        }
        const inputTokens = Number(res.usageMetadata?.promptTokenCount || 0);
        const outputTokens = Number(res.usageMetadata?.candidatesTokenCount || 0);
        const totalTokens = Number(res.usageMetadata?.totalTokenCount || inputTokens + outputTokens);
        const estCost = Number((((inputTokens / 1e6) * 0.15) + ((outputTokens / 1e6) * 0.6)).toFixed(6));

        this.state.usageLogs.unshift({
          id: `wlog_${Date.now()}_${randomBytes(2).toString('hex')}`,
          userId: input.userId,
          userEmail: input.userEmail,
          action: input.action,
          documentId: input.documentId,
          documentType: input.documentType,
          requestedModel: modelCandidates[0],
          executedModel: modelId,
          fallbackUsed: i > 0,
          inputTokens,
          outputTokens,
          totalTokens,
          estimatedCostUsd: estCost,
          latencyMs: Date.now() - startedAt,
          success: true,
          timestamp: new Date().toISOString(),
        });
        this.state.usageLogs = this.state.usageLogs.slice(0, 1000);
        this.persistSync();

        return {
          success: true,
          modelUsed: modelId,
          fallbackUsed: i > 0,
          inputTokens,
          outputTokens,
          estimatedCostUsd: estCost,
          result: parsed,
        };
      } catch (err: any) {
        lastErr = err;
      }
    }

    this.state.usageLogs.unshift({
      id: `wlog_${Date.now()}`,
      userId: input.userId,
      userEmail: input.userEmail,
      action: input.action,
      documentId: input.documentId,
      documentType: input.documentType,
      requestedModel: modelCandidates[0],
      executedModel: modelCandidates[0],
      fallbackUsed: false,
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      estimatedCostUsd: 0,
      latencyMs: Date.now() - startedAt,
      success: false,
      errorMessage: lastErr?.message || 'Gemini generation failed',
      timestamp: new Date().toISOString(),
    });
    this.persistSync();
    throw new Error(lastErr?.message || 'All configured Gemini models failed.');
  }

  // Deterministic local + optional server structural audit (zero fake percentages)
  public runDeterministicQualityCheck(doc: RxDocument): DocumentQualityReviewResult {
    const diagnostics: DocumentQualityDiagnostic[] = [];
    const sections = (doc.sections || []).filter((s) => s.enabled !== false);
    const totalWords = sections.reduce((sum, s) => sum + countWordsFromText(s.content || s.htmlContent || ''), 0);
    const refs = doc.references || [];

    sections.forEach((sec) => {
      const plain = stripHtmlToText(sec.content || sec.htmlContent || '');
      const wc = countWordsFromText(plain);
      if (wc === 0) {
        diagnostics.push({
          id: `qd_empty_${sec.id}`,
          checkType: 'missing-section',
          severity: 'high',
          sectionId: sec.id,
          sectionTitle: sec.title,
          title: 'Empty active section',
          explanation: `Section "${sec.title}" currently has 0 words.`,
          suggestedFix: 'Draft content for this section or toggle it off if not required for this manuscript.',
        });
      } else if (wc < 35 && !/title|keyword|abstract/i.test(sec.title)) {
        diagnostics.push({
          id: `qd_short_${sec.id}`,
          checkType: 'structural-completeness',
          severity: 'medium',
          sectionId: sec.id,
          sectionTitle: sec.title,
          title: 'Underdeveloped section depth',
          explanation: `Section "${sec.title}" has only ${wc} words, which may be insufficient for peer review.`,
          suggestedFix: 'Consider expanding with mechanistic rationale, protocol specifics, or literature synthesis.',
        });
      }

      if (/(significantly|proven|demonstrated|previous studies|literature reports|studies show)/i.test(plain) && !/(\[\d+\]|\([A-Z][a-z]+.*?\d{4}\))/.test(plain)) {
        diagnostics.push({
          id: `qd_nocit_${sec.id}`,
          checkType: 'missing-citation',
          severity: 'high',
          sectionId: sec.id,
          sectionTitle: sec.title,
          title: 'Scientific claim lacks inline citation',
          explanation: 'Phrases referencing prior literature or significant effects appear without an inline citation marker.',
          suggestedFix: 'Insert a verified citation from the Reference Manager supporting this assertion.',
        });
      }

      if (/\b(moreover|furthermore|additionally|in addition)\b/gi.test(plain)) {
        const matches = plain.match(/\b(moreover|furthermore|additionally|in addition)\b/gi) || [];
        if (matches.length >= 3) {
          diagnostics.push({
            id: `qd_rep_${sec.id}`,
            checkType: 'repetition',
            severity: 'low',
            sectionId: sec.id,
            sectionTitle: sec.title,
            title: 'Repetitive transition vocabulary',
            explanation: `Detected ${matches.length} repeated formal connectors (${Array.from(new Set(matches)).join(', ')}).`,
            suggestedFix: 'Use Natural Writing → Reduce Repetition to vary transition phrasing.',
          });
        }
      }

      if (/(Table \d+|Figure \d+|Fig\. \d+)/i.test(plain) && (!sec.visuals || sec.visuals.length === 0)) {
        diagnostics.push({
          id: `qd_vis_${sec.id}`,
          checkType: 'table-figure-callout',
          severity: 'medium',
          sectionId: sec.id,
          sectionTitle: sec.title,
          title: 'Unlinked Table/Figure reference',
          explanation: 'Text refers to a Figure or Table, but no visual item is attached to this section yet.',
          suggestedFix: 'Attach or create the matching table/figure via the Visuals & Charts assistant.',
        });
      }
    });

    if (refs.length === 0) {
      diagnostics.push({
        id: 'qd_refs_empty',
        checkType: 'citation-mismatch',
        severity: 'high',
        sectionTitle: 'References',
        title: 'No verified references attached',
        explanation: 'This manuscript has 0 entries in the Reference Manager.',
        suggestedFix: 'Import or search verified sources via DOI, PMID, PubMed, Crossref, OpenAlex, RIS, or BibTeX.',
      });
    } else {
      refs.forEach((r) => {
        if (r.missingFields?.length > 0) {
          diagnostics.push({
            id: `qd_refinc_${r.id}`,
            checkType: 'incomplete-reference',
            severity: 'medium',
            sectionTitle: 'References',
            title: `Incomplete reference metadata: ${r.citationKey}`,
            explanation: `Missing fields: ${r.missingFields.join(', ')}`,
            suggestedFix: 'Complete metadata in Reference Manager or lookup by DOI/PMID.',
          });
        }
      });
    }

    const highCount = diagnostics.filter((d) => d.severity === 'high').length;
    return {
      checkedAt: new Date().toISOString(),
      wordCount: totalWords,
      sectionCount: sections.length,
      overallReadiness:
        highCount >= 3
          ? 'Early Draft'
          : highCount >= 1
          ? 'Needs Source Verification'
          : totalWords >= 1200
          ? 'Structured Manuscript'
          : 'Developing Draft',
      summary: `Audited ${sections.length} active sections (${totalWords} words) and ${refs.length} references. Found ${diagnostics.length} actionable structural/citation items.`,
      diagnostics,
      integrityNotice:
        'Structural & citation verification only. RxScholar does not fabricate plagiarism percentages or AI-detector scores.',
    };
  }

  // ---------------- Admin Controls ----------------
  public getSettings(): WritingSettingsDoc {
    return this.state.settings;
  }

  public updateSettings(updates: Partial<WritingSettingsDoc>, actorUid: string): WritingSettingsDoc {
    this.state.settings = {
      ...this.state.settings,
      ...updates,
      enabledTools: { ...this.state.settings.enabledTools, ...(updates.enabledTools || {}) },
      tierLimits: { ...this.state.settings.tierLimits, ...(updates.tierLimits || {}) },
      updatedBy: actorUid,
      updatedAt: new Date().toISOString(),
    };
    this.persistSync();
    return this.state.settings;
  }

  public listDocumentTypes(includeDisabled = false): WritingDocumentTypeDefinition[] {
    return Object.values(this.state.documentTypes)
      .filter((t) => includeDisabled || t.isEnabled)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  public upsertDocumentType(input: Partial<WritingDocumentTypeDefinition> & { id: string; label: string }): WritingDocumentTypeDefinition {
    const prev = this.state.documentTypes[input.id];
    const docType: WritingDocumentTypeDefinition = {
      id: input.id.trim(),
      label: input.label.trim(),
      category: input.category || prev?.category || 'custom',
      legacyCategory: input.legacyCategory || prev?.legacyCategory || 'research',
      icon: input.icon || prev?.icon || '📄',
      description: input.description ?? prev?.description ?? '',
      defaultPages: Number(input.defaultPages ?? prev?.defaultPages ?? 5),
      defaultWords: Number(input.defaultWords ?? prev?.defaultWords ?? 2000),
      defaultSlides: Number(input.defaultSlides ?? prev?.defaultSlides ?? 0),
      recommendedCitationStyle: input.recommendedCitationStyle || prev?.recommendedCitationStyle || 'Vancouver',
      defaultSections: Array.isArray(input.defaultSections) ? input.defaultSections : prev?.defaultSections || [],
      dynamicFields: Array.isArray(input.dynamicFields) ? input.dynamicFields : prev?.dynamicFields || [],
      requiresDeidentificationBanner: input.requiresDeidentificationBanner ?? prev?.requiresDeidentificationBanner,
      requiresDraftRegulatoryBanner: input.requiresDraftRegulatoryBanner ?? prev?.requiresDraftRegulatoryBanner,
      isCustom: input.isCustom ?? prev?.isCustom ?? true,
      isEnabled: input.isEnabled ?? prev?.isEnabled ?? true,
      sortOrder: Number(input.sortOrder ?? prev?.sortOrder ?? 900),
    };
    this.state.documentTypes[docType.id] = docType;
    this.persistSync();
    return docType;
  }

  public listTemplates(includeInactive = false): WritingTemplateDefinition[] {
    return Object.values(this.state.templates).filter((t) => includeInactive || t.isActive);
  }

  public upsertTemplate(input: Partial<WritingTemplateDefinition> & { name: string }, actorUid: string): WritingTemplateDefinition {
    const id = input.id?.trim() || `tpl_ws_${Date.now()}`;
    const prev = this.state.templates[id];
    const tpl: WritingTemplateDefinition = {
      id,
      name: input.name.trim(),
      description: input.description ?? prev?.description ?? '',
      category: input.category || prev?.category || 'academic',
      documentType: input.documentType || prev?.documentType || 'research-paper',
      formatKind: input.formatKind || prev?.formatKind || 'general',
      institutionOrJournal: input.institutionOrJournal || prev?.institutionOrJournal || 'Institutional Template',
      citationStyle: input.citationStyle || prev?.citationStyle || 'Vancouver',
      pageLayout: input.pageLayout || prev?.pageLayout || {
        fontFamily: 'Times New Roman',
        fontSize: '12pt',
        lineSpacing: '1.5',
        margins: '1 inch',
        showToc: true,
        showPageNumbers: true,
      },
      sections: Array.isArray(input.sections) ? input.sections : prev?.sections || [],
      isActive: input.isActive ?? prev?.isActive ?? true,
      isDefault: input.isDefault ?? prev?.isDefault ?? false,
      updatedBy: actorUid,
      updatedAt: new Date().toISOString(),
    };
    this.state.templates[id] = tpl;
    this.persistSync();
    return tpl;
  }

  public deleteTemplate(id: string) {
    delete this.state.templates[id];
    this.persistSync();
  }

  public listPrompts(): WritingPromptConfig[] {
    return Object.values(this.state.prompts);
  }

  public listPromptVersions(promptId: string): WritingPromptVersionEntry[] {
    return this.state.promptVersions.filter((v) => v.promptId === promptId);
  }

  public upsertPrompt(input: Partial<WritingPromptConfig> & { id: string; changeNote?: string }, actorUid: string): WritingPromptConfig {
    const prev = this.state.prompts[input.id];
    const nextVer = (prev?.currentVersion || 0) + 1;
    const now = new Date().toISOString();
    const prompt: WritingPromptConfig = {
      id: input.id.trim(),
      toolKey: input.toolKey || prev?.toolKey || 'custom',
      documentType: input.documentType ?? prev?.documentType,
      name: input.name || prev?.name || input.id,
      description: input.description ?? prev?.description ?? '',
      systemInstruction: input.systemInstruction ?? prev?.systemInstruction ?? '',
      userPromptTemplate: input.userPromptTemplate ?? prev?.userPromptTemplate ?? '',
      variables: Array.isArray(input.variables) ? input.variables : prev?.variables || [],
      outputFormat: input.outputFormat || prev?.outputFormat || 'structured_json',
      isActive: input.isActive ?? prev?.isActive ?? true,
      currentVersion: nextVer,
      updatedBy: actorUid,
      updatedAt: now,
    };
    this.state.prompts[prompt.id] = prompt;
    this.state.promptVersions.unshift({
      id: `${prompt.id}_v${nextVer}`,
      promptId: prompt.id,
      version: nextVer,
      name: prompt.name,
      systemInstruction: prompt.systemInstruction,
      userPromptTemplate: prompt.userPromptTemplate,
      changeNote: input.changeNote || `Updated to v${nextVer}`,
      changedBy: actorUid,
      createdAt: now,
    });
    this.persistSync();
    return prompt;
  }

  public rollbackPrompt(promptId: string, version: number, actorUid: string): WritingPromptConfig {
    const ver = this.state.promptVersions.find((v) => v.promptId === promptId && v.version === version);
    if (!ver) throw new Error(`Prompt version v${version} not found.`);
    return this.upsertPrompt(
      {
        id: promptId,
        name: ver.name,
        systemInstruction: ver.systemInstruction,
        userPromptTemplate: ver.userPromptTemplate,
        changeNote: `Rolled back to v${version}`,
      },
      actorUid
    );
  }

  public getAnalytics() {
    const docs = Object.values(this.state.documents);
    const activeDocs = docs.filter((d) => !d.isDeleted);
    const deletedDocs = docs.filter((d) => d.isDeleted);
    const refs = Object.values(this.state.references);
    const logs = this.state.usageLogs;
    const totalAiRequests = logs.length;
    const successfulAiRequests = logs.filter((l) => l.success).length;
    const totalTokens = logs.reduce((s, l) => s + (l.totalTokens || 0), 0);
    const totalEstimatedCostUsd = Number(logs.reduce((s, l) => s + (l.estimatedCostUsd || 0), 0).toFixed(6));

    const byAction: Record<string, { requests: number; tokens: number; costUsd: number }> = {};
    const byDocType: Record<string, number> = {};
    for (const d of activeDocs) {
      byDocType[d.docType] = (byDocType[d.docType] || 0) + 1;
    }
    for (const l of logs) {
      if (!byAction[l.action]) byAction[l.action] = { requests: 0, tokens: 0, costUsd: 0 };
      byAction[l.action].requests += 1;
      byAction[l.action].tokens += l.totalTokens || 0;
      byAction[l.action].costUsd = Number((byAction[l.action].costUsd + (l.estimatedCostUsd || 0)).toFixed(6));
    }

    return {
      totalDocuments: activeDocs.length,
      deletedDocuments: deletedDocs.length,
      totalReferences: refs.length,
      totalAiRequests,
      successfulAiRequests,
      totalTokens,
      totalEstimatedCostUsd,
      byAction,
      byDocType,
      recentLogs: logs.slice(0, 30),
    };
  }
}

export const WritingStudioService = new WritingStudioServiceImpl();
