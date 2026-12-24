import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  CURATED_3D_MODELS_CATALOG,
  DEFAULT_PRESENTATION_ADMIN_SETTINGS,
  DEFAULT_PRESENTATION_TEMPLATES as PRESENTATION_TEMPLATES,
} from '../data/presentationPresets';
import type {
  Presentation3DModelItem,
  PresentationAdminSettings,
  PresentationAuditLog,
  PresentationDocument,
  PresentationExportRecord,
  PresentationJobRecord,
  PresentationTemplateConfig,
  PresentationUsageLog,
  PresentationVersionSnapshot,
} from '../types/presentationTypes';
import { IntegrationConfigService } from './integrationConfigService';

export interface PresentationActor {
  uid: string;
  email?: string;
  isAdmin?: boolean;
  tier?: 'free' | 'premium' | 'professional';
}

export class PresentationAccessError extends Error {
  statusCode = 403;
  constructor(message: string) {
    super(message);
    this.name = 'PresentationAccessError';
  }
}

export class PresentationNotFoundError extends Error {
  statusCode = 404;
  constructor(message: string) {
    super(message);
    this.name = 'PresentationNotFoundError';
  }
}

export class PresentationQuotaError extends Error {
  statusCode = 429;
  constructor(message: string) {
    super(message);
    this.name = 'PresentationQuotaError';
  }
}

export class PresentationValidationError extends Error {
  statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'PresentationValidationError';
  }
}

interface PersistedPresentationsDb {
  presentations: Record<string, PresentationDocument>;
  versions: Record<string, PresentationVersionSnapshot[]>;
  templates: Record<string, PresentationTemplateConfig>;
  models3D: Record<string, Presentation3DModelItem>;
  jobs: Record<string, PresentationJobRecord>;
  exports: PresentationExportRecord[];
  usageLogs: PresentationUsageLog[];
  auditLogs: PresentationAuditLog[];
  settings: PresentationAdminSettings;
}

const DB_FILE = path.join(process.cwd(), '.data', 'presentations-db.json');
const MODEL_UPLOAD_DIR = path.join(process.cwd(), '.data', 'presentation-3d-uploads');
const rateBuckets = new Map<string, number[]>();

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function createInitialDb(): PersistedPresentationsDb {
  const templates: Record<string, PresentationTemplateConfig> = {};
  for (const tpl of PRESENTATION_TEMPLATES) {
    templates[tpl.id] = { ...tpl };
  }
  const models3D: Record<string, Presentation3DModelItem> = {};
  for (const m of CURATED_3D_MODELS_CATALOG) {
    models3D[m.id] = { ...m };
  }
  return {
    presentations: {},
    versions: {},
    templates,
    models3D,
    jobs: {},
    exports: [],
    usageLogs: [],
    auditLogs: [],
    settings: { ...DEFAULT_PRESENTATION_ADMIN_SETTINGS },
  };
}

let inMemoryDb: PersistedPresentationsDb | null = null;

function loadDb(): PersistedPresentationsDb {
  if (inMemoryDb) return inMemoryDb;
  ensureDir(path.dirname(DB_FILE));
  if (fs.existsSync(DB_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8')) as PersistedPresentationsDb;
      inMemoryDb = {
        presentations: parsed.presentations || {},
        versions: parsed.versions || {},
        templates:
          parsed.templates && Object.keys(parsed.templates).length > 0
            ? parsed.templates
            : createInitialDb().templates,
        models3D:
          parsed.models3D && Object.keys(parsed.models3D).length > 0
            ? parsed.models3D
            : createInitialDb().models3D,
        jobs: parsed.jobs || {},
        exports: parsed.exports || [],
        usageLogs: parsed.usageLogs || [],
        auditLogs: parsed.auditLogs || [],
        settings: {
          ...DEFAULT_PRESENTATION_ADMIN_SETTINGS,
          ...(parsed.settings || {}),
          membershipTiers: {
            ...DEFAULT_PRESENTATION_ADMIN_SETTINGS.membershipTiers,
            ...(parsed.settings?.membershipTiers || {}),
          },
        },
      };
      return inMemoryDb;
    } catch {
      inMemoryDb = createInitialDb();
      return inMemoryDb;
    }
  }
  inMemoryDb = createInitialDb();
  saveDb(inMemoryDb);
  return inMemoryDb;
}

function saveDb(db: PersistedPresentationsDb) {
  inMemoryDb = db;
  ensureDir(path.dirname(DB_FILE));
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

function sanitizeDocId(raw: string): string {
  const cleaned = String(raw || '').trim();
  if (!cleaned || cleaned.length > 128 || !/^[a-zA-Z0-9_.:-]+$/.test(cleaned)) {
    throw new PresentationValidationError('Invalid presentation identifier.');
  }
  return cleaned;
}

export class PresentationRepository {
  static _resetForTests() {
    inMemoryDb = createInitialDb();
    rateBuckets.clear();
    saveDb(inMemoryDb);
  }

  static getSettings(): PresentationAdminSettings {
    return loadDb().settings;
  }

  static updateSettings(
    patch: Partial<PresentationAdminSettings>,
    actor: PresentationActor
  ): PresentationAdminSettings {
    if (!actor.isAdmin) {
      throw new PresentationAccessError('Administrator privileges required to modify Presentation Studio settings.');
    }
    const db = loadDb();
    const now = new Date().toISOString();
    const next: PresentationAdminSettings = {
      ...db.settings,
      ...patch,
      membershipTiers: patch.membershipTiers
        ? {
            free: { ...db.settings.membershipTiers.free, ...(patch.membershipTiers.free || {}) },
            premium: { ...db.settings.membershipTiers.premium, ...(patch.membershipTiers.premium || {}) },
            professional: {
              ...db.settings.membershipTiers.professional,
              ...(patch.membershipTiers.professional || {}),
            },
          }
        : db.settings.membershipTiers,
      updatedAt: now,
      updatedBy: actor.email || actor.uid,
    };
    db.settings = next;
    this.appendAudit(db, actor, 'UPDATE_SETTINGS', 'presentationSettings', 'global', {
      featureEnabled: next.featureEnabled,
      defaultModel: next.defaultModel,
    });
    saveDb(db);
    return next;
  }

  static listTemplates(includeInactive = false): PresentationTemplateConfig[] {
    const db = loadDb();
    const items = Object.values(db.templates);
    return includeInactive ? items : items.filter((t) => t.isActive);
  }

  static upsertTemplate(
    tpl: Partial<PresentationTemplateConfig>,
    actor: PresentationActor
  ): PresentationTemplateConfig {
    if (!actor.isAdmin) {
      throw new PresentationAccessError('Only admins can manage presentation templates.');
    }
    const name = String(tpl.name || '').trim();
    if (!name) {
      throw new PresentationValidationError('Template name is required.');
    }
    const db = loadDb();
    const now = new Date().toISOString();
    const id = tpl.id ? sanitizeDocId(tpl.id) : `tpl_${randomUUID().slice(0, 8)}`;
    const existing = db.templates[id];
    const saved: PresentationTemplateConfig = {
      id,
      name,
      description: String(tpl.description || existing?.description || 'Academic presentation template'),
      purpose: tpl.purpose || existing?.purpose || 'academic-lecture',
      visualMode: tpl.visualMode || existing?.visualMode || 'scientific-visual',
      themeId: tpl.themeId || existing?.themeId || 'clinical-teal',
      accentColor: tpl.accentColor || existing?.accentColor || '#0D9488',
      recommendedSlideCount: Math.max(4, Math.min(30, Number(tpl.recommendedSlideCount || 10))),
      sectionFlow:
        Array.isArray(tpl.sectionFlow) && tpl.sectionFlow.length > 0
          ? tpl.sectionFlow
          : existing?.sectionFlow || ['Title', 'Background', 'Methods', 'Key Data', 'Conclusion', 'References'],
      isActive: tpl.isActive !== undefined ? Boolean(tpl.isActive) : true,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    db.templates[id] = saved;
    this.appendAudit(db, actor, 'UPSERT_TEMPLATE', 'presentationTemplates', id, { name: saved.name });
    saveDb(db);
    return saved;
  }

  static deleteTemplate(templateId: string, actor: PresentationActor) {
    if (!actor.isAdmin) {
      throw new PresentationAccessError('Only admins can delete presentation templates.');
    }
    const id = sanitizeDocId(templateId);
    const db = loadDb();
    if (!db.templates[id]) {
      throw new PresentationNotFoundError('Template not found.');
    }
    delete db.templates[id];
    this.appendAudit(db, actor, 'DELETE_TEMPLATE', 'presentationTemplates', id);
    saveDb(db);
  }

  static getUserUsageSummary(actor: PresentationActor) {
    const db = loadDb();
    const tier = actor.isAdmin ? 'professional' : actor.tier || 'free';
    const tierCfg = db.settings.membershipTiers[tier] || db.settings.membershipTiers.free;
    const monthPrefix = new Date().toISOString().slice(0, 7);
    const ownedDecks = Object.values(db.presentations).filter(
      (p) => p.ownerId === actor.uid && !p.isDeleted
    );
    const decksThisMonth = Object.values(db.presentations).filter(
      (p) => p.ownerId === actor.uid && (p.createdAt || '').startsWith(monthPrefix)
    ).length;

    return {
      tier,
      tierLabel: tierCfg.label,
      decksThisMonth,
      maxDecksPerMonth: tierCfg.maxDecksPerMonth,
      maxSlidesPerDeck: tierCfg.maxSlidesPerDeck,
      totalDecksOwned: ownedDecks.length,
      allow3DStudio: db.settings.allow3DMode && tierCfg.allow3DStudio,
      allowAnimationStudio: db.settings.allowAnimatedMode && tierCfg.allowAnimationStudio,
      allowPptxExport: tierCfg.allowPptxExport,
      allowVideoExport: db.settings.allowVideoRecording && tierCfg.allowVideoExport,
    };
  }

  static checkRateLimitAndQuota(actor: PresentationActor, requestedSlides = 8) {
    const db = loadDb();
    if (!db.settings.featureEnabled && !actor.isAdmin) {
      throw new PresentationAccessError('PPT & Slide Maker Studio is currently disabled by administrator.');
    }
    const tier = actor.isAdmin ? 'professional' : actor.tier || 'free';
    const tierCfg = db.settings.membershipTiers[tier] || db.settings.membershipTiers.free;

    if (!actor.isAdmin && requestedSlides > tierCfg.maxSlidesPerDeck) {
      throw new PresentationQuotaError(
        `Your "${tierCfg.label}" plan supports up to ${tierCfg.maxSlidesPerDeck} slides per deck (requested ${requestedSlides}).`
      );
    }
    if (requestedSlides > db.settings.maxSlidesHardLimit) {
      throw new PresentationQuotaError(
        `Maximum platform slide limit is ${db.settings.maxSlidesHardLimit} slides per deck.`
      );
    }

    const usage = this.getUserUsageSummary(actor);
    if (!actor.isAdmin && usage.decksThisMonth >= tierCfg.maxDecksPerMonth) {
      throw new PresentationQuotaError(
        `Monthly presentation limit (${tierCfg.maxDecksPerMonth}) reached for "${tierCfg.label}" tier.`
      );
    }

    const nowMs = Date.now();
    const recent = (rateBuckets.get(actor.uid) || []).filter((t) => nowMs - t < 60_000);
    if (recent.length >= db.settings.rateLimitPerMinute && !actor.isAdmin) {
      throw new PresentationQuotaError(
        `Rate limit exceeded (${db.settings.rateLimitPerMinute} AI actions per minute). Please wait briefly.`
      );
    }
    recent.push(nowMs);
    rateBuckets.set(actor.uid, recent);
  }

  static listUserPresentations(
    actor: PresentationActor,
    options?: {
      includeDeleted?: boolean;
      search?: string;
      purpose?: string;
      sortBy?: 'updatedAt' | 'title' | 'createdAt';
    }
  ): PresentationDocument[] {
    const db = loadDb();
    let list = Object.values(db.presentations).filter((p) => p.ownerId === actor.uid);
    if (!options?.includeDeleted) {
      list = list.filter((p) => !p.isDeleted);
    }
    if (options?.purpose && options.purpose !== 'all') {
      list = list.filter((p) => p.purpose === options.purpose);
    }
    if (options?.search?.trim()) {
      const q = options.search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.topic.toLowerCase().includes(q) ||
          (p.subtitle || '').toLowerCase().includes(q) ||
          p.purpose.toLowerCase().includes(q)
      );
    }
    const sortBy = options?.sortBy || 'updatedAt';
    list.sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'createdAt') return (b.createdAt || '').localeCompare(a.createdAt || '');
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
    return list;
  }

  static getPresentation(id: string, actor: PresentationActor): PresentationDocument {
    const cleanId = sanitizeDocId(id);
    const db = loadDb();
    const deck = db.presentations[cleanId];
    if (!deck) {
      throw new PresentationNotFoundError('Presentation not found.');
    }
    if (deck.ownerId !== actor.uid && !actor.isAdmin) {
      throw new PresentationAccessError('You do not have permission to view this private presentation.');
    }
    return deck;
  }

  static getSharedPresentationByToken(token: string): PresentationDocument {
    const clean = String(token || '').trim();
    if (!clean) {
      throw new PresentationValidationError('Share token is required.');
    }
    const db = loadDb();
    const match = Object.values(db.presentations).find(
      (p) => !p.isDeleted && p.visibility === 'shared' && p.shareToken === clean
    );
    if (!match) {
      throw new PresentationNotFoundError('Shared presentation link is invalid or revoked.');
    }
    return match;
  }

  static createOrSavePresentation(
    payload: Partial<PresentationDocument>,
    actor: PresentationActor,
    versionLabel = 'Saved revision'
  ): PresentationDocument {
    const db = loadDb();
    const now = new Date().toISOString();
    const isUpdate = Boolean(payload.id && db.presentations[payload.id]);
    const deckId = payload.id ? sanitizeDocId(payload.id) : `ppt_${randomUUID().replace(/-/g, '').slice(0, 14)}`;

    if (isUpdate) {
      const existing = db.presentations[deckId];
      if (existing.ownerId !== actor.uid && !actor.isAdmin) {
        throw new PresentationAccessError('You do not have permission to edit another user’s presentation.');
      }
      const nextVersion = (existing.versionNumber || 1) + 1;
      const updated: PresentationDocument = {
        ...existing,
        ...payload,
        id: deckId,
        ownerId: existing.ownerId,
        ownerEmail: existing.ownerEmail || actor.email,
        title: String(payload.title ?? existing.title).trim() || existing.title,
        slides: Array.isArray(payload.slides) ? payload.slides : existing.slides,
        references: Array.isArray(payload.references) ? payload.references : existing.references,
        versionNumber: nextVersion,
        updatedAt: now,
      };
      db.presentations[deckId] = updated;
      this.pushVersionSnapshot(db, updated, versionLabel, actor);
      saveDb(db);
      return updated;
    }

    const title = String(payload.title || payload.topic || 'Untitled Presentation').trim();
    const created: PresentationDocument = {
      id: deckId,
      ownerId: actor.uid,
      ownerEmail: actor.email,
      title,
      subtitle: String(payload.subtitle || ''),
      topic: String(payload.topic || title),
      purpose: payload.purpose || 'academic-lecture',
      inputMode: payload.inputMode || 'topic',
      visualMode: payload.visualMode || 'scientific-visual',
      academicLevel: payload.academicLevel || 'M.Pharm / Postgraduate',
      targetAudience: payload.targetAudience || 'Academic & Pharmaceutical Researchers',
      tone: payload.tone || 'Scholarly & Clear',
      language: payload.language || 'English',
      durationMinutes: Number(payload.durationMinutes || 15),
      aspectRatio: payload.aspectRatio === '4:3' ? '4:3' : '16:9',
      themeId: payload.themeId || 'clinical-teal',
      accentColor: payload.accentColor || '#0D9488',
      fontChoice: payload.fontChoice || 'sans',
      presenterName: payload.presenterName || actor.email?.split('@')[0] || 'RxScholar Presenter',
      institutionName: payload.institutionName || 'Department of Pharmaceutical Sciences',
      visibility: 'private',
      status: payload.status || 'ready',
      slides: Array.isArray(payload.slides) ? payload.slides : [],
      references: Array.isArray(payload.references) ? payload.references : [],
      sourceSummary: payload.sourceSummary,
      sourceDocIds: payload.sourceDocIds || [],
      versionNumber: 1,
      qualitySummary: payload.qualitySummary,
      isDeleted: false,
      deletedAt: null,
      modelUsed: payload.modelUsed,
      createdAt: now,
      updatedAt: now,
    };
    db.presentations[deckId] = created;
    this.pushVersionSnapshot(db, created, versionLabel, actor);
    saveDb(db);
    return created;
  }

  static duplicatePresentation(id: string, actor: PresentationActor): PresentationDocument {
    const source = this.getPresentation(id, actor);
    const clonedSlides = JSON.parse(JSON.stringify(source.slides || []));
    return this.createOrSavePresentation(
      {
        ...source,
        id: undefined,
        title: `${source.title} (Copy)`,
        visibility: 'private',
        shareToken: undefined,
        slides: clonedSlides,
        isDeleted: false,
        deletedAt: null,
      },
      actor,
      `Duplicated from "${source.title}"`
    );
  }

  static softDeletePresentation(id: string, actor: PresentationActor, permanent = false) {
    const cleanId = sanitizeDocId(id);
    const db = loadDb();
    const existing = db.presentations[cleanId];
    if (!existing) throw new PresentationNotFoundError('Presentation not found.');
    if (existing.ownerId !== actor.uid && !actor.isAdmin) {
      throw new PresentationAccessError('Cannot delete another user’s presentation.');
    }
    if (permanent) {
      delete db.presentations[cleanId];
      delete db.versions[cleanId];
    } else {
      existing.isDeleted = true;
      existing.deletedAt = new Date().toISOString();
      existing.visibility = 'private';
      existing.shareToken = undefined;
    }
    saveDb(db);
  }

  static restoreDeletedPresentation(id: string, actor: PresentationActor): PresentationDocument {
    const cleanId = sanitizeDocId(id);
    const db = loadDb();
    const existing = db.presentations[cleanId];
    if (!existing) throw new PresentationNotFoundError('Presentation not found in recycle bin.');
    if (existing.ownerId !== actor.uid && !actor.isAdmin) {
      throw new PresentationAccessError('Cannot restore another user’s presentation.');
    }
    existing.isDeleted = false;
    existing.deletedAt = null;
    existing.updatedAt = new Date().toISOString();
    saveDb(db);
    return existing;
  }

  static updateShareSettings(
    id: string,
    visibility: 'private' | 'shared',
    actor: PresentationActor
  ): PresentationDocument {
    const existing = this.getPresentation(id, actor);
    const db = loadDb();
    const deck: PresentationDocument = {
      ...existing,
      visibility,
      shareToken:
        visibility === 'shared'
          ? existing.shareToken || randomUUID().replace(/-/g, '').slice(0, 20)
          : undefined,
      updatedAt: new Date().toISOString(),
    };
    db.presentations[deck.id] = deck;
    saveDb(db);
    return { ...deck };
  }

  static listVersions(id: string, actor: PresentationActor): PresentationVersionSnapshot[] {
    this.getPresentation(id, actor);
    const db = loadDb();
    return db.versions[id] || [];
  }

  static restoreVersion(id: string, versionId: string, actor: PresentationActor): PresentationDocument {
    const current = this.getPresentation(id, actor);
    const db = loadDb();
    const versions = db.versions[id] || [];
    const target = versions.find((v) => v.id === versionId);
    if (!target) {
      throw new PresentationNotFoundError('Requested version snapshot not found.');
    }
    const restoredSlides = JSON.parse(JSON.stringify(target.snapshot.slides || []));
    return this.createOrSavePresentation(
      {
        ...target.snapshot,
        id: current.id,
        ownerId: current.ownerId,
        slides: restoredSlides,
        isDeleted: false,
      },
      actor,
      `Restored v${target.versionNumber}`
    );
  }

  private static pushVersionSnapshot(
    db: PersistedPresentationsDb,
    deck: PresentationDocument,
    label: string,
    actor: PresentationActor
  ) {
    const list = db.versions[deck.id] || [];
    const snap: PresentationVersionSnapshot = {
      id: `ver_${randomUUID().slice(0, 10)}`,
      presentationId: deck.id,
      ownerId: deck.ownerId,
      versionNumber: deck.versionNumber,
      label,
      createdBy: actor.email || actor.uid,
      createdAt: new Date().toISOString(),
      snapshot: JSON.parse(JSON.stringify(deck)),
    };
    list.unshift(snap);
    db.versions[deck.id] = list.slice(0, 20);
  }

  // -------------------------------------------------------
  // 3D Model Library Management & Binary Validation
  // -------------------------------------------------------
  static list3DModels(actor: PresentationActor, includeUnapproved = false): Presentation3DModelItem[] {
    const db = loadDb();
    const all = Object.values(db.models3D);
    if (actor.isAdmin && includeUnapproved) return all;
    return all.filter(
      (m) => m.isEnabled && (m.isApproved || m.uploadedBy === actor.uid || m.sourceType !== 'user-uploaded')
    );
  }

  static validateAndRegister3DModel(
    input: {
      name: string;
      category?: Presentation3DModelItem['category'];
      format: 'glb' | 'gltf' | 'obj' | 'stl';
      fileName: string;
      base64Content: string;
      description?: string;
    },
    actor: PresentationActor
  ): Presentation3DModelItem {
    const db = loadDb();
    if (!db.settings.allow3DMode || (!db.settings.allowCustom3DUploads && !actor.isAdmin)) {
      throw new PresentationAccessError('Custom 3D model uploads are currently disabled by administrator.');
    }

    const fmt = String(input.format || '').toLowerCase() as 'glb' | 'gltf' | 'obj' | 'stl';
    if (!db.settings.allowed3DFormats.includes(fmt)) {
      throw new PresentationValidationError(
        `3D format ".${fmt}" is not permitted. Allowed formats: ${db.settings.allowed3DFormats.join(', ')}.`
      );
    }

    const cleanFileName = path.basename(String(input.fileName || 'model')).replace(/[^a-zA-Z0-9._-]/g, '_');
    if (cleanFileName.includes('..')) {
      throw new PresentationValidationError('Invalid filename path.');
    }

    const cleanBase64 = String(input.base64Content || '').replace(/^data:[^;]+;base64,/, '');
    if (!cleanBase64) {
      throw new PresentationValidationError('Empty 3D model file content.');
    }
    const buf = Buffer.from(cleanBase64, 'base64');
    const maxBytes = db.settings.maxUploadFileSizeMb * 1024 * 1024;
    if (buf.byteLength === 0 || buf.byteLength > maxBytes) {
      throw new PresentationValidationError(
        `3D file size must be between 1 byte and ${db.settings.maxUploadFileSizeMb} MB.`
      );
    }

    // Check binary signatures / safe ASCII headers to block disguised scripts or executables
    if (fmt === 'glb') {
      if (buf.byteLength < 12 || buf.subarray(0, 4).toString('ascii') !== 'glTF') {
        throw new PresentationValidationError(
          'Invalid .glb binary: missing glTF magic header.'
        );
      }
    } else if (fmt === 'gltf') {
      try {
        const parsed = JSON.parse(buf.toString('utf-8'));
        if (!parsed || typeof parsed !== 'object' || !parsed.asset?.version) {
          throw new Error('Missing glTF asset.version');
        }
      } catch {
        throw new PresentationValidationError('Invalid .gltf JSON structure.');
      }
    } else if (fmt === 'obj') {
      const sample = buf.subarray(0, 2048).toString('utf-8');
      if (/<script/i.test(sample) || sample.startsWith('MZ') || sample.startsWith('\x7fELF')) {
        throw new PresentationValidationError('Rejected suspicious .obj payload.');
      }
    } else if (fmt === 'stl') {
      if (buf.byteLength < 84) {
        throw new PresentationValidationError('Invalid .stl file: too small.');
      }
      const head = buf.subarray(0, 64).toString('utf-8');
      if (/<script/i.test(head) || head.startsWith('MZ') || head.startsWith('\x7fELF')) {
        throw new PresentationValidationError('Rejected disguised executable payload.');
      }
    }

    ensureDir(MODEL_UPLOAD_DIR);
    const id = `mdl_${randomUUID().slice(0, 12)}`;
    const storedName = `${id}_${cleanFileName}`;
    fs.writeFileSync(path.join(MODEL_UPLOAD_DIR, storedName), buf);

    const modelItem: Presentation3DModelItem = {
      id,
      name: String(input.name || cleanFileName).trim(),
      category: input.category || 'custom',
      format: fmt,
      sourceType: 'user-uploaded',
      authenticityLabel: 'conceptual-educational',
      description: String(
        input.description || `User-uploaded ${fmt.toUpperCase()} 3D model (${Math.round(buf.byteLength / 1024)} KB)`
      ),
      licenseNote: 'User-Uploaded 3D Asset (Private to uploader until admin-approved)',
      components: [
        {
          id: 'uploaded-mesh-root',
          name: 'Primary 3D Geometry',
          material: 'Uploaded Mesh',
          description: `Imported from ${cleanFileName}`,
          roleInMechanism: 'Custom interactive visual asset',
        },
      ],
      defaultCamera: [3.6, 2.2, 4.2],
      fileUrl: `/api/presentations/3d-models/file/${id}`,
      storagePath: storedName,
      fileSizeBytes: buf.byteLength,
      isApproved: Boolean(actor.isAdmin),
      isEnabled: true,
      uploadedBy: actor.uid,
      createdAt: new Date().toISOString(),
    };

    db.models3D[id] = modelItem;
    saveDb(db);
    return modelItem;
  }

  static get3DModelFileBuffer(
    modelId: string,
    actor: PresentationActor
  ): { buffer: Buffer; mimeType: string; fileName: string } {
    const id = sanitizeDocId(modelId);
    const db = loadDb();
    const item = db.models3D[id];
    if (!item || !item.storagePath) {
      throw new PresentationNotFoundError('Uploaded 3D file not found.');
    }
    if (!item.isApproved && item.uploadedBy !== actor.uid && !actor.isAdmin) {
      throw new PresentationAccessError('Not authorized to download unapproved 3D model.');
    }
    const filePath = path.join(MODEL_UPLOAD_DIR, path.basename(item.storagePath));
    if (!fs.existsSync(filePath)) {
      throw new PresentationNotFoundError('3D file binary missing from storage.');
    }
    const mimeMap: Record<string, string> = {
      glb: 'model/gltf-binary',
      gltf: 'model/gltf+json',
      obj: 'text/plain; charset=utf-8',
      stl: 'application/octet-stream',
    };
    return {
      buffer: fs.readFileSync(filePath),
      mimeType: mimeMap[item.format] || 'application/octet-stream',
      fileName: item.storagePath,
    };
  }

  static update3DModelAdmin(
    modelId: string,
    patch: Partial<Presentation3DModelItem>,
    actor: PresentationActor
  ): Presentation3DModelItem {
    if (!actor.isAdmin) {
      throw new PresentationAccessError('Admin privileges required to curate 3D models.');
    }
    const id = sanitizeDocId(modelId);
    const db = loadDb();
    const existing = db.models3D[id];
    if (!existing) {
      throw new PresentationNotFoundError('3D model catalog entry not found.');
    }
    const updated: Presentation3DModelItem = {
      ...existing,
      ...patch,
      id,
    };
    db.models3D[id] = updated;
    this.appendAudit(db, actor, 'UPDATE_3D_MODEL', 'presentation3DModels', id, {
      isApproved: updated.isApproved,
      isEnabled: updated.isEnabled,
    });
    saveDb(db);
    return updated;
  }

  // -------------------------------------------------------
  // Jobs, Exports & Real Analytics
  // -------------------------------------------------------
  static createJob(job: Omit<PresentationJobRecord, 'id' | 'createdAt'>): PresentationJobRecord {
    const db = loadDb();
    const rec: PresentationJobRecord = {
      ...job,
      id: `job_${randomUUID().slice(0, 12)}`,
      createdAt: new Date().toISOString(),
    };
    db.jobs[rec.id] = rec;
    saveDb(db);
    return rec;
  }

  static updateJob(jobId: string, patch: Partial<PresentationJobRecord>) {
    const db = loadDb();
    if (!db.jobs[jobId]) return;
    db.jobs[jobId] = { ...db.jobs[jobId], ...patch };
    saveDb(db);
  }

  static recordUsage(log: Omit<PresentationUsageLog, 'id' | 'timestamp'>) {
    const db = loadDb();
    db.usageLogs.unshift({
      ...log,
      id: `pusg_${randomUUID().slice(0, 10)}`,
      timestamp: new Date().toISOString(),
    });
    db.usageLogs = db.usageLogs.slice(0, 500);
    saveDb(db);
  }

  static recordExport(recInput: Omit<PresentationExportRecord, 'id' | 'exportedAt'>): PresentationExportRecord {
    const db = loadDb();
    const rec: PresentationExportRecord = {
      ...recInput,
      id: `pexp_${randomUUID().slice(0, 10)}`,
      exportedAt: new Date().toISOString(),
    };
    db.exports.unshift(rec);
    db.exports = db.exports.slice(0, 500);
    saveDb(db);
    return rec;
  }

  static async getAdminOverviewAnalytics() {
    const db = loadDb();
    const allDecks = Object.values(db.presentations);
    const activeDecks = allDecks.filter((d) => !d.isDeleted);
    const totalSlides = activeDecks.reduce((acc, d) => acc + (d.slides?.length || 0), 0);
    const totalExports = db.exports.length;

    const byPurpose: Record<string, number> = {};
    const byVisualMode: Record<string, number> = {};
    for (const d of activeDecks) {
      byPurpose[d.purpose] = (byPurpose[d.purpose] || 0) + 1;
      byVisualMode[d.visualMode] = (byVisualMode[d.visualMode] || 0) + 1;
    }

    const byExportFormat: Record<string, number> = {};
    for (const e of db.exports) {
      byExportFormat[e.format] = (byExportFormat[e.format] || 0) + 1;
    }

    const totalTokens = db.usageLogs.reduce((acc, u) => acc + (u.totalTokens || 0), 0);
    const failedJobs = Object.values(db.jobs).filter((j) => j.status === 'failed').length;

    let geminiConfigured = false;
    try {
      const integrations = await IntegrationConfigService.listIntegrations();
      geminiConfigured = integrations.some(
        (i) => (i.integrationId === 'gemini' || i.category === 'AI Services') && i.isEnabled
      );
    } catch {
      geminiConfigured = Boolean(process.env.GEMINI_API_KEY);
    }

    return {
      totalDecks: activeDecks.length,
      deletedDecks: allDecks.length - activeDecks.length,
      totalSlides,
      totalExports,
      totalTokensUsed: totalTokens,
      failedJobs,
      total3DModels: Object.keys(db.models3D).length,
      totalTemplates: Object.keys(db.templates).length,
      byPurpose,
      byVisualMode,
      byExportFormat,
      geminiConfigured,
      recentExports: db.exports.slice(0, 20),
      recentUsage: db.usageLogs.slice(0, 25),
      recentAuditLogs: db.auditLogs.slice(0, 30),
    };
  }

  private static appendAudit(
    db: PersistedPresentationsDb,
    actor: PresentationActor,
    action: string,
    targetType: string,
    targetId: string,
    details?: Record<string, unknown>
  ) {
    db.auditLogs.unshift({
      id: `paud_${randomUUID().slice(0, 10)}`,
      actorUid: actor.uid,
      actorEmail: actor.email,
      action,
      targetType,
      targetId,
      details,
      timestamp: new Date().toISOString(),
    });
    db.auditLogs = db.auditLogs.slice(0, 300);
  }
}
