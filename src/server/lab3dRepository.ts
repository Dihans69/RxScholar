import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { ALL_3D_EQUIPMENT, EQUIPMENT_CATEGORIES_META } from '../data/equipment3dData';
import { PHARMACEUTICAL_MATERIALS_DATABASE } from '../data/materialsDatabase';
import type {
  AccessTier,
  EquipmentItem3D,
  ExternalModelFormat,
  Lab3DAuditLog,
  Lab3DFavoriteRecord,
  Lab3DProgressRecord,
  Lab3DSettings,
  Lab3DUsageLog,
  MaterialRecord,
} from '../types/equipment3d';
import { IntegrationConfigService } from './integrationConfigService';

export interface Lab3DActor {
  uid: string;
  email?: string;
  isAdmin?: boolean;
  tier?: AccessTier;
}

export class Lab3DValidationError extends Error {
  statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'Lab3DValidationError';
  }
}

export class Lab3DAccessError extends Error {
  statusCode = 403;
  constructor(message: string) {
    super(message);
    this.name = 'Lab3DAccessError';
  }
}

export class Lab3DNotFoundError extends Error {
  statusCode = 404;
  constructor(message: string) {
    super(message);
    this.name = 'Lab3DNotFoundError';
  }
}

export class Lab3DQuotaError extends Error {
  statusCode = 429;
  constructor(message: string) {
    super(message);
    this.name = 'Lab3DQuotaError';
  }
}

interface StoredModelAssetMeta {
  assetId: string;
  fileName: string;
  format: ExternalModelFormat;
  mimeType: string;
  sizeBytes: number;
  equipmentId?: string;
  uploadedBy: string;
  uploadedAt: string;
}

interface PersistedLab3DDb {
  equipmentMap: Record<string, EquipmentItem3D>;
  deletedEquipmentIds: string[];
  materialsMap: Record<string, MaterialRecord>;
  progressMap: Record<string, Lab3DProgressRecord>;
  favoritesMap: Record<string, Lab3DFavoriteRecord[]>;
  assets: Record<string, StoredModelAssetMeta>;
  usageLogs: Lab3DUsageLog[];
  auditLogs: Lab3DAuditLog[];
  settings: Lab3DSettings;
}

const DB_FILE = path.join(process.cwd(), '.data', 'lab3d-db.json');
const MODELS_DIR = path.join(process.cwd(), '.data', 'lab3d-models');
const MAX_MODEL_BYTES = 50 * 1024 * 1024; // 50 MB

export const DEFAULT_LAB3D_SETTINGS: Lab3DSettings = {
  id: 'global',
  labEnabled: true,
  aiAssistantEnabled: true,
  defaultAcademicLevel: 'B.Pharm',
  tierAccessRules: {
    free: { maxDailyAiQueries: 12, allowExternalModels: true, allowComparison: true },
    premium: { maxDailyAiQueries: 60, allowExternalModels: true, allowComparison: true },
    research: { maxDailyAiQueries: 200, allowExternalModels: true, allowComparison: true },
  },
  allowStudentQuizSubmissions: true,
  showIllustrativeSimulationBadge: true,
  updatedAt: new Date().toISOString(),
  updatedBy: 'system',
};

let inMemoryDb: PersistedLab3DDb | null = null;
const inMemoryModelBuffers = new Map<string, Buffer>();

function safeEnsureDir(dir: string) {
  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  } catch {
    // Graceful read-only fallback
  }
}

function buildSeedState(): PersistedLab3DDb {
  const equipmentMap: Record<string, EquipmentItem3D> = {};
  for (const item of ALL_3D_EQUIPMENT) {
    equipmentMap[item.id] = {
      ...JSON.parse(JSON.stringify(item)),
      isEnabled: item.isEnabled !== false,
      isApproved: item.isApproved !== false,
    };
  }
  const materialsMap: Record<string, MaterialRecord> = {};
  for (const m of PHARMACEUTICAL_MATERIALS_DATABASE) {
    materialsMap[m.id] = JSON.parse(JSON.stringify(m));
  }
  return {
    equipmentMap,
    deletedEquipmentIds: [],
    materialsMap,
    progressMap: {},
    favoritesMap: {},
    assets: {},
    usageLogs: [],
    auditLogs: [],
    settings: { ...DEFAULT_LAB3D_SETTINGS },
  };
}

function loadDb(): PersistedLab3DDb {
  if (inMemoryDb) return inMemoryDb;
  const seed = buildSeedState();
  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8')) as Partial<PersistedLab3DDb>;
      const mergedEquipment: Record<string, EquipmentItem3D> = { ...seed.equipmentMap };
      const deletedSet = new Set(parsed.deletedEquipmentIds || []);
      for (const id of deletedSet) {
        delete mergedEquipment[id];
      }
      if (parsed.equipmentMap) {
        for (const [id, eq] of Object.entries(parsed.equipmentMap)) {
          if (!deletedSet.has(id)) {
            mergedEquipment[id] = eq;
          }
        }
      }
      const mergedMaterials: Record<string, MaterialRecord> = {
        ...seed.materialsMap,
        ...(parsed.materialsMap || {}),
      };
      inMemoryDb = {
        equipmentMap: mergedEquipment,
        deletedEquipmentIds: Array.from(deletedSet),
        materialsMap: mergedMaterials,
        progressMap: parsed.progressMap || {},
        favoritesMap: parsed.favoritesMap || {},
        assets: parsed.assets || {},
        usageLogs: parsed.usageLogs || [],
        auditLogs: parsed.auditLogs || [],
        settings: {
          ...DEFAULT_LAB3D_SETTINGS,
          ...(parsed.settings || {}),
          tierAccessRules: {
            ...DEFAULT_LAB3D_SETTINGS.tierAccessRules,
            ...(parsed.settings?.tierAccessRules || {}),
          },
        },
      };
      return inMemoryDb;
    }
  } catch {
    // Fallback to seed
  }
  inMemoryDb = seed;
  saveDb(inMemoryDb);
  return inMemoryDb;
}

function saveDb(db: PersistedLab3DDb) {
  inMemoryDb = db;
  try {
    safeEnsureDir(path.dirname(DB_FILE));
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch {
    // Keep operating cleanly in memory if filesystem is read-only
  }
}

function sanitizeId(raw: string, label = 'identifier'): string {
  const clean = String(raw || '').trim();
  if (!clean || clean.length > 128 || !/^[a-zA-Z0-9_.:-]+$/.test(clean)) {
    throw new Lab3DValidationError(`Invalid ${label}.`);
  }
  return clean;
}

function defaultProgress(userId: string): Lab3DProgressRecord {
  return {
    userId,
    viewedEquipmentIds: [],
    recentlyViewed: [],
    completedEquipmentIds: [],
    inspectedComponentKeys: [],
    assemblyPassedEquipmentIds: [],
    practicalRunsCount: 0,
    completedPracticalIds: [],
    quizScores: {},
    bookmarkedEquipmentIds: [],
    updatedAt: new Date().toISOString(),
  };
}

function appendAudit(
  db: PersistedLab3DDb,
  actor: Lab3DActor,
  action: string,
  targetType: Lab3DAuditLog['targetType'],
  targetId: string,
  summary: string
) {
  db.auditLogs.unshift({
    id: `lab_aud_${randomUUID().slice(0, 10)}`,
    actorUid: actor.uid,
    actorEmail: actor.email,
    action,
    targetType,
    targetId,
    summary,
    timestamp: new Date().toISOString(),
  });
  if (db.auditLogs.length > 300) {
    db.auditLogs = db.auditLogs.slice(0, 300);
  }
}

function appendUsage(
  db: PersistedLab3DDb,
  userId: string,
  action: Lab3DUsageLog['action'],
  payload: { equipmentId?: string; componentId?: string; detail?: string; success?: boolean }
) {
  db.usageLogs.unshift({
    id: `lab_use_${randomUUID().slice(0, 10)}`,
    userId,
    action,
    equipmentId: payload.equipmentId,
    componentId: payload.componentId,
    detail: payload.detail,
    success: payload.success !== false,
    timestamp: new Date().toISOString(),
  });
  if (db.usageLogs.length > 1000) {
    db.usageLogs = db.usageLogs.slice(0, 1000);
  }
}

async function mirrorFirestoreSafe(collectionName: string, docId: string, data: Record<string, unknown>) {
  try {
    const adminFs = IntegrationConfigService.getAdminFirestore();
    if (!adminFs) return;
    await adminFs.collection(collectionName).doc(docId).set(data, { merge: true });
  } catch {
    // Optional background Firestore sync
  }
}

export class Lab3DRepository {
  static getSettings(): Lab3DSettings {
    return loadDb().settings;
  }

  static updateSettings(patch: Partial<Lab3DSettings>, actor: Lab3DActor): Lab3DSettings {
    const db = loadDb();
    db.settings = {
      ...db.settings,
      ...patch,
      tierAccessRules: {
        ...db.settings.tierAccessRules,
        ...(patch.tierAccessRules || {}),
      },
      id: 'global',
      updatedAt: new Date().toISOString(),
      updatedBy: actor.email || actor.uid,
    };
    appendAudit(db, actor, 'update_settings', 'settings', 'global', 'Updated 3D Lab global configuration');
    saveDb(db);
    void mirrorFirestoreSafe('equipmentSettings', 'global', db.settings as unknown as Record<string, unknown>);
    return db.settings;
  }

  static listEquipment(options?: { includeDisabled?: boolean }): EquipmentItem3D[] {
    const db = loadDb();
    const list = Object.values(db.equipmentMap);
    if (options?.includeDisabled) return list;
    return list.filter((e) => e.isEnabled !== false);
  }

  static getEquipment(id: string): EquipmentItem3D {
    const db = loadDb();
    const cleanId = sanitizeId(id, 'equipmentId');
    const item = db.equipmentMap[cleanId];
    if (!item) {
      throw new Lab3DNotFoundError(`Equipment '${cleanId}' was not found.`);
    }
    return item;
  }

  static listCategories() {
    const list = this.listEquipment({ includeDisabled: false });
    return EQUIPMENT_CATEGORIES_META.map((cat) => ({
      ...cat,
      count: list.filter((e) => e.category === cat.id).length,
    }));
  }

  static listMaterials(): MaterialRecord[] {
    return Object.values(loadDb().materialsMap);
  }

  static upsertMaterial(material: MaterialRecord, actor: Lab3DActor): MaterialRecord {
    const db = loadDb();
    if (!material.id || !material.name) {
      throw new Lab3DValidationError('Material id and name are required.');
    }
    const cleanId = sanitizeId(material.id, 'materialId');
    const record: MaterialRecord = { ...material, id: cleanId };
    db.materialsMap[cleanId] = record;
    appendAudit(db, actor, 'upsert_material', 'material', cleanId, `Saved material profile "${record.name}"`);
    saveDb(db);
    void mirrorFirestoreSafe('equipmentMaterials', cleanId, record as unknown as Record<string, unknown>);
    return record;
  }

  static upsertEquipment(item: EquipmentItem3D, actor: Lab3DActor): EquipmentItem3D {
    const db = loadDb();
    if (!item.name || item.name.trim().length < 2) {
      throw new Lab3DValidationError('Equipment name is required (at least 2 characters).');
    }
    const cleanId = item.id?.trim() ? sanitizeId(item.id, 'equipmentId') : `eq-${Date.now().toString(36)}`;
    const now = new Date().toISOString();
    const saved: EquipmentItem3D = {
      ...item,
      id: cleanId,
      isEnabled: item.isEnabled !== false,
      isApproved: item.isApproved !== false,
      components: Array.isArray(item.components) ? item.components : [],
      updatedAt: now,
    };
    db.equipmentMap[cleanId] = saved;
    db.deletedEquipmentIds = db.deletedEquipmentIds.filter((d) => d !== cleanId);
    appendAudit(db, actor, 'upsert_equipment', 'equipment', cleanId, `Saved equipment "${saved.name}" (${saved.components.length} components)`);
    saveDb(db);
    void mirrorFirestoreSafe('equipmentModels', cleanId, saved as unknown as Record<string, unknown>);
    return saved;
  }

  static deleteEquipment(id: string, actor: Lab3DActor): void {
    const db = loadDb();
    const cleanId = sanitizeId(id, 'equipmentId');
    const existing = db.equipmentMap[cleanId];
    if (!existing) {
      throw new Lab3DNotFoundError(`Equipment '${cleanId}' does not exist.`);
    }
    delete db.equipmentMap[cleanId];
    if (!db.deletedEquipmentIds.includes(cleanId)) {
      db.deletedEquipmentIds.push(cleanId);
    }
    appendAudit(db, actor, 'delete_equipment', 'equipment', cleanId, `Removed equipment "${existing.name}"`);
    saveDb(db);
  }

  static uploadModelAsset(
    payload: {
      fileName: string;
      mimeType?: string;
      base64Content: string;
      equipmentId?: string;
    },
    actor: Lab3DActor
  ): {
    assetId: string;
    customModelUrl: string;
    modelFormat: ExternalModelFormat;
    sizeBytes: number;
    mimeType: string;
  } {
    const fileName = String(payload.fileName || '').trim();
    if (!fileName || !payload.base64Content) {
      throw new Lab3DValidationError('fileName and base64Content are required.');
    }
    const ext = path.extname(fileName).toLowerCase().replace('.', '');
    const allowed: ExternalModelFormat[] = ['glb', 'gltf', 'obj', 'stl', 'fbx'];
    if (!allowed.includes(ext as ExternalModelFormat)) {
      throw new Lab3DValidationError(`Unsupported 3D model format '.${ext}'. Allowed: .glb, .gltf, .obj, .stl, .fbx`);
    }
    const rawBase64 = String(payload.base64Content).replace(/^data:[^;]+;base64,/, '');
    const buf = Buffer.from(rawBase64, 'base64');
    if (buf.length === 0) {
      throw new Lab3DValidationError('Uploaded 3D model file is empty.');
    }
    if (buf.length > MAX_MODEL_BYTES) {
      throw new Lab3DValidationError('3D model exceeds the 50 MB upload size limit.');
    }

    // Security header checks
    if (buf.length >= 4 && buf[0] === 0x4d && buf[1] === 0x5a) {
      throw new Lab3DValidationError('Executable binaries (MZ/PE) are blocked.');
    }
    if (buf.length >= 4 && buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) {
      throw new Lab3DValidationError('Executable binaries (ELF) are blocked.');
    }

    if (ext === 'glb') {
      const magic = buf.subarray(0, 4).toString('ascii');
      if (magic !== 'glTF') {
        throw new Lab3DValidationError('Invalid GLB binary header: expected glTF magic signature.');
      }
    }

    if (ext === 'gltf' || ext === 'obj') {
      const headText = buf.subarray(0, Math.min(buf.length, 64_000)).toString('utf-8').toLowerCase();
      if (headText.includes('<script') || headText.includes('javascript:')) {
        throw new Lab3DValidationError('Potential script injection detected inside 3D model asset.');
      }
      if (ext === 'gltf') {
        try {
          const parsed = JSON.parse(buf.toString('utf-8'));
          if (!parsed || typeof parsed !== 'object' || !parsed.asset) {
            throw new Lab3DValidationError('Invalid glTF JSON structure: missing "asset" metadata.');
          }
        } catch (e: any) {
          if (e instanceof Lab3DValidationError) throw e;
          throw new Lab3DValidationError('Malformed glTF JSON file.');
        }
      }
    }

    const mimeMap: Record<string, string> = {
      glb: 'model/gltf-binary',
      gltf: 'model/gltf+json',
      obj: 'text/plain; charset=utf-8',
      stl: 'model/stl',
      fbx: 'application/octet-stream',
    };
    const assetId = `mdl_${randomUUID().slice(0, 12)}.${ext}`;
    const mimeType = mimeMap[ext] || 'application/octet-stream';

    inMemoryModelBuffers.set(assetId, buf);
    try {
      safeEnsureDir(MODELS_DIR);
      fs.writeFileSync(path.join(MODELS_DIR, assetId), buf);
    } catch {
      // Fallback to in-memory buffer
    }

    const db = loadDb();
    db.assets[assetId] = {
      assetId,
      fileName,
      format: ext as ExternalModelFormat,
      mimeType,
      sizeBytes: buf.length,
      equipmentId: payload.equipmentId,
      uploadedBy: actor.email || actor.uid,
      uploadedAt: new Date().toISOString(),
    };
    appendAudit(
      db,
      actor,
      'upload_3d_model',
      'model_asset',
      assetId,
      `Uploaded ${ext.toUpperCase()} model "${fileName}" (${(buf.length / 1024).toFixed(1)} KB)`
    );
    saveDb(db);

    return {
      assetId,
      customModelUrl: `/api/lab3d/models/${assetId}`,
      modelFormat: ext as ExternalModelFormat,
      sizeBytes: buf.length,
      mimeType,
    };
  }

  static getModelAsset(assetId: string): { buffer: Buffer; mimeType: string; fileName: string } {
    const cleanAssetId = sanitizeId(assetId, 'assetId');
    const db = loadDb();
    const meta = db.assets[cleanAssetId];
    const cached = inMemoryModelBuffers.get(cleanAssetId);
    if (cached) {
      return {
        buffer: cached,
        mimeType: meta?.mimeType || 'application/octet-stream',
        fileName: meta?.fileName || cleanAssetId,
      };
    }
    const filePath = path.join(MODELS_DIR, cleanAssetId);
    if (fs.existsSync(filePath)) {
      const buffer = fs.readFileSync(filePath);
      inMemoryModelBuffers.set(cleanAssetId, buffer);
      return {
        buffer,
        mimeType: meta?.mimeType || 'application/octet-stream',
        fileName: meta?.fileName || cleanAssetId,
      };
    }
    throw new Lab3DNotFoundError('3D model asset not found.');
  }

  static getUserProgress(userId: string): Lab3DProgressRecord {
    const db = loadDb();
    if (!db.progressMap[userId]) {
      db.progressMap[userId] = defaultProgress(userId);
    }
    return db.progressMap[userId];
  }

  static listUserFavorites(userId: string): Lab3DFavoriteRecord[] {
    const db = loadDb();
    return db.favoritesMap[userId] || [];
  }

  static recordEquipmentView(userId: string, equipmentId: string): Lab3DProgressRecord {
    const db = loadDb();
    const eq = this.getEquipment(equipmentId);
    const prog = this.getUserProgress(userId);
    if (!prog.viewedEquipmentIds.includes(eq.id)) {
      prog.viewedEquipmentIds.push(eq.id);
    }
    const existingRecent = (prog.recentlyViewed || []).filter((r) => r.equipmentId !== eq.id);
    prog.recentlyViewed = [
      {
        equipmentId: eq.id,
        name: eq.name,
        category: eq.category,
        viewedAt: new Date().toISOString(),
      },
      ...existingRecent,
    ].slice(0, 20);
    prog.lastStudiedEquipmentId = eq.id;
    prog.updatedAt = new Date().toISOString();
    appendUsage(db, userId, 'view_equipment', { equipmentId: eq.id, detail: eq.name });
    saveDb(db);
    void mirrorFirestoreSafe('equipmentProgress', userId, prog as unknown as Record<string, unknown>);
    return prog;
  }

  static recordComponentInspect(userId: string, equipmentId: string, componentId: string): Lab3DProgressRecord {
    const db = loadDb();
    const prog = this.getUserProgress(userId);
    const key = `${equipmentId}::${componentId}`;
    if (!prog.inspectedComponentKeys.includes(key)) {
      prog.inspectedComponentKeys.push(key);
    }
    const eq = db.equipmentMap[equipmentId];
    if (eq) {
      const inspectedForEq = prog.inspectedComponentKeys.filter((k) => k.startsWith(`${equipmentId}::`)).length;
      if (inspectedForEq >= Math.max(1, Math.min(3, eq.components.length)) && !prog.completedEquipmentIds.includes(equipmentId)) {
        prog.completedEquipmentIds.push(equipmentId);
      }
    }
    prog.updatedAt = new Date().toISOString();
    appendUsage(db, userId, 'inspect_component', { equipmentId, componentId });
    saveDb(db);
    void mirrorFirestoreSafe('equipmentProgress', userId, prog as unknown as Record<string, unknown>);
    return prog;
  }

  static recordPracticalRun(userId: string, practicalId: string, apparatusId?: string): Lab3DProgressRecord {
    const db = loadDb();
    const prog = this.getUserProgress(userId);
    prog.practicalRunsCount = (prog.practicalRunsCount || 0) + 1;
    prog.completedPracticalIds = prog.completedPracticalIds || [];
    if (practicalId && !prog.completedPracticalIds.includes(practicalId)) {
      prog.completedPracticalIds.push(practicalId);
    }
    prog.updatedAt = new Date().toISOString();
    appendUsage(db, userId, 'run_practical', { equipmentId: apparatusId, detail: practicalId });
    saveDb(db);
    void mirrorFirestoreSafe('equipmentProgress', userId, prog as unknown as Record<string, unknown>);
    return prog;
  }

  static recordQuizResult(userId: string, equipmentId: string, score: number, total: number): Lab3DProgressRecord {
    const db = loadDb();
    const prog = this.getUserProgress(userId);
    prog.quizScores[equipmentId] = {
      score: Math.max(0, Number(score) || 0),
      total: Math.max(1, Number(total) || 1),
      timestamp: new Date().toISOString(),
    };
    prog.updatedAt = new Date().toISOString();
    appendUsage(db, userId, 'submit_quiz', {
      equipmentId,
      detail: `${score}/${total}`,
    });
    saveDb(db);
    void mirrorFirestoreSafe('equipmentProgress', userId, prog as unknown as Record<string, unknown>);
    return prog;
  }

  static recordAssemblyComplete(userId: string, equipmentId: string): Lab3DProgressRecord {
    const db = loadDb();
    const prog = this.getUserProgress(userId);
    if (!prog.assemblyPassedEquipmentIds.includes(equipmentId)) {
      prog.assemblyPassedEquipmentIds.push(equipmentId);
    }
    prog.updatedAt = new Date().toISOString();
    saveDb(db);
    void mirrorFirestoreSafe('equipmentProgress', userId, prog as unknown as Record<string, unknown>);
    return prog;
  }

  static toggleFavorite(userId: string, equipmentId: string): {
    isBookmarked: boolean;
    bookmarkedEquipmentIds: string[];
    favorites: Lab3DFavoriteRecord[];
  } {
    const db = loadDb();
    const eq = this.getEquipment(equipmentId);
    const prog = this.getUserProgress(userId);
    const list = db.favoritesMap[userId] || [];
    const exists = prog.bookmarkedEquipmentIds.includes(eq.id);
    if (exists) {
      prog.bookmarkedEquipmentIds = prog.bookmarkedEquipmentIds.filter((id) => id !== eq.id);
      db.favoritesMap[userId] = list.filter((f) => f.equipmentId !== eq.id);
    } else {
      prog.bookmarkedEquipmentIds.push(eq.id);
      db.favoritesMap[userId] = [
        {
          id: `${userId}_${eq.id}`,
          userId,
          equipmentId: eq.id,
          equipmentName: eq.name,
          category: eq.category,
          createdAt: new Date().toISOString(),
        },
        ...list.filter((f) => f.equipmentId !== eq.id),
      ];
    }
    prog.updatedAt = new Date().toISOString();
    saveDb(db);
    return {
      isBookmarked: !exists,
      bookmarkedEquipmentIds: prog.bookmarkedEquipmentIds,
      favorites: db.favoritesMap[userId],
    };
  }

  static logModelLoadError(userId: string, equipmentId: string, detail: string) {
    const db = loadDb();
    appendUsage(db, userId, 'model_load_error', {
      equipmentId,
      detail: String(detail || 'Failed to load external 3D asset').slice(0, 400),
      success: false,
    });
    saveDb(db);
  }

  static checkAndLogAiQueryQuota(actor: Lab3DActor, equipmentId: string, question: string) {
    const db = loadDb();
    if (!db.settings.aiAssistantEnabled && !actor.isAdmin) {
      throw new Lab3DAccessError('3D Lab AI Assistant is currently disabled by administrator.');
    }
    const tier: AccessTier = actor.tier || 'free';
    const maxDaily = db.settings.tierAccessRules[tier]?.maxDailyAiQueries ?? 12;
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const todayQueries = db.usageLogs.filter(
      (u) => u.userId === actor.uid && u.action === 'ai_assistant' && u.timestamp.startsWith(todayPrefix)
    ).length;

    if (!actor.isAdmin && todayQueries >= maxDaily) {
      throw new Lab3DQuotaError(
        `Daily 3D Lab Assistant limit reached (${todayQueries}/${maxDaily} for ${tier} plan).`
      );
    }

    appendUsage(db, actor.uid, 'ai_assistant', {
      equipmentId,
      detail: question.slice(0, 140),
    });
    saveDb(db);
  }

  static getAdminAnalytics() {
    const db = loadDb();
    const totalViews = db.usageLogs.filter((u) => u.action === 'view_equipment').length;
    const totalInspections = db.usageLogs.filter((u) => u.action === 'inspect_component').length;
    const totalPracticalRuns = db.usageLogs.filter((u) => u.action === 'run_practical').length;
    const totalQuizSubmissions = db.usageLogs.filter((u) => u.action === 'submit_quiz').length;
    const totalAiQueries = db.usageLogs.filter((u) => u.action === 'ai_assistant').length;
    const modelLoadErrors = db.usageLogs.filter((u) => u.action === 'model_load_error');

    const viewCounts: Record<string, number> = {};
    for (const log of db.usageLogs) {
      if (log.action === 'view_equipment' && log.equipmentId) {
        viewCounts[log.equipmentId] = (viewCounts[log.equipmentId] || 0) + 1;
      }
    }
    const topEquipment = Object.entries(viewCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([id, views]) => ({
        equipmentId: id,
        name: db.equipmentMap[id]?.name || id,
        views,
      }));

    let scoreSum = 0;
    let scoreTotal = 0;
    for (const prog of Object.values(db.progressMap)) {
      for (const q of Object.values(prog.quizScores || {})) {
        scoreSum += q.score;
        scoreTotal += q.total;
      }
    }

    return {
      totalEquipment: Object.keys(db.equipmentMap).length,
      enabledEquipment: Object.values(db.equipmentMap).filter((e) => e.isEnabled !== false).length,
      uploadedAssetsCount: Object.keys(db.assets).length,
      activeLearnersCount: Object.keys(db.progressMap).length,
      totalViews,
      totalInspections,
      totalPracticalRuns,
      totalQuizSubmissions,
      totalAiQueries,
      avgQuizScorePercent: scoreTotal > 0 ? Math.round((scoreSum / scoreTotal) * 100) : 0,
      topEquipment,
      recentModelErrors: modelLoadErrors.slice(0, 15),
      recentAuditLogs: db.auditLogs.slice(0, 40),
    };
  }
}
