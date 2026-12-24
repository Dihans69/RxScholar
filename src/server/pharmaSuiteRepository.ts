import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { DEFAULT_PHARMA_SUITE_SETTINGS } from '../data/pharmaSuiteSeedData';
import type {
  AnalyticalValidationRecord,
  FormulationProjectRecord,
  ManufacturingStudyRecord,
  NanoFormulationRecord,
  PharmaResearchProjectRecord,
  PharmaSuiteAuditLog,
  PharmaSuiteBootstrapPayload,
  PharmaSuiteSettings,
  PkStudyRecord,
  PreformulationStudyRecord,
  QaRecord,
  QcTestRecord,
  StabilityStudyRecord,
  SuiteApprovalStatus,
} from '../types/pharmaSuite';

export class SuiteError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

interface SuiteDB {
  formulationProjects: FormulationProjectRecord[];
  preformulationStudies: PreformulationStudyRecord[];
  stabilityStudies: StabilityStudyRecord[];
  validationStudies: AnalyticalValidationRecord[];
  qcTests: QcTestRecord[];
  qaRecords: QaRecord[];
  manufacturingStudies: ManufacturingStudyRecord[];
  nanoFormulations: NanoFormulationRecord[];
  pkStudies: PkStudyRecord[];
  researchProjects: PharmaResearchProjectRecord[];
  auditLogs: PharmaSuiteAuditLog[];
  settings: PharmaSuiteSettings;
  aiUsage: Record<string, Record<string, number>>; // date -> uid -> count
}

export type SuiteCollectionKey =
  | 'formulationProjects'
  | 'preformulationStudies'
  | 'stabilityStudies'
  | 'validationStudies'
  | 'qcTests'
  | 'qaRecords'
  | 'manufacturingStudies'
  | 'nanoFormulations'
  | 'pkStudies'
  | 'researchProjects';

const ALLOWED_KEYS = new Set<SuiteCollectionKey>([
  'formulationProjects',
  'preformulationStudies',
  'stabilityStudies',
  'validationStudies',
  'qcTests',
  'qaRecords',
  'manufacturingStudies',
  'nanoFormulations',
  'pkStudies',
  'researchProjects',
]);

const CODE_PREFIX: Record<SuiteCollectionKey, string> = {
  formulationProjects: 'FRM',
  preformulationStudies: 'PRF',
  stabilityStudies: 'STB',
  validationStudies: 'AMV',
  qcTests: 'QC',
  qaRecords: 'QA',
  manufacturingStudies: 'MFG',
  nanoFormulations: 'NANO',
  pkStudies: 'PK',
  researchProjects: 'RPR',
};

const DATA_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'pharma-suite-db.json');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function emptyDb(): SuiteDB {
  return {
    formulationProjects: [],
    preformulationStudies: [],
    stabilityStudies: [],
    validationStudies: [],
    qcTests: [],
    qaRecords: [],
    manufacturingStudies: [],
    nanoFormulations: [],
    pkStudies: [],
    researchProjects: [],
    auditLogs: [],
    settings: { ...DEFAULT_PHARMA_SUITE_SETTINGS },
    aiUsage: {},
  };
}

function readDb(): SuiteDB {
  ensureDir();
  if (!fs.existsSync(DB_FILE)) {
    const init = emptyDb();
    writeDb(init);
    return init;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    return {
      ...emptyDb(),
      ...parsed,
      settings: {
        ...DEFAULT_PHARMA_SUITE_SETTINGS,
        ...(parsed?.settings || {}),
        enabledPhases: {
          ...DEFAULT_PHARMA_SUITE_SETTINGS.enabledPhases,
          ...(parsed?.settings?.enabledPhases || {}),
        },
      },
    };
  } catch {
    return emptyDb();
  }
}

function writeDb(db: SuiteDB) {
  ensureDir();
  const tmp = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
}

function addAudit(db: SuiteDB, actorUid: string, actorEmail: string, phase: string, action: string, entityId: string, summary: string) {
  db.auditLogs.unshift({
    id: `aud_${crypto.randomBytes(6).toString('hex')}`,
    timestamp: new Date().toISOString(),
    actorUid,
    actorEmail,
    phase,
    action,
    entityId,
    summary,
  });
  if (db.auditLogs.length > 500) db.auditLogs.length = 500;
}

export const PharmaSuiteRepository = {
  isValidCollection(key: string): key is SuiteCollectionKey {
    return ALLOWED_KEYS.has(key as SuiteCollectionKey);
  },

  getSettings(): PharmaSuiteSettings {
    return readDb().settings;
  },

  getBootstrap(params: {
    userId?: string;
    isAuthenticated: boolean;
    canViewAll: boolean;
    canViewAuditLogs: boolean;
  }): PharmaSuiteBootstrapPayload {
    const db = readDb();
    const filter = <T extends { userId: string }>(arr: T[]): T[] => {
      if (!params.isAuthenticated || !params.userId) return [];
      if (params.canViewAll) return arr;
      return arr.filter((item) => item.userId === params.userId);
    };

    const formulationProjects = filter(db.formulationProjects);
    const preformulationStudies = filter(db.preformulationStudies);
    const stabilityStudies = filter(db.stabilityStudies);
    const validationStudies = filter(db.validationStudies);
    const qcTests = filter(db.qcTests);
    const qaRecords = filter(db.qaRecords);
    const manufacturingStudies = filter(db.manufacturingStudies);
    const nanoFormulations = filter(db.nanoFormulations);
    const pkStudies = filter(db.pkStudies);
    const researchProjects = filter(db.researchProjects);

    return {
      formulationProjects,
      preformulationStudies,
      stabilityStudies,
      validationStudies,
      qcTests,
      qaRecords,
      manufacturingStudies,
      nanoFormulations,
      pkStudies,
      researchProjects,
      auditLogs: params.canViewAuditLogs ? db.auditLogs.slice(0, 150) : [],
      settings: db.settings,
      counts: {
        formulationProjects: formulationProjects.length,
        preformulationStudies: preformulationStudies.length,
        stabilityStudies: stabilityStudies.length,
        validationStudies: validationStudies.length,
        qcTests: qcTests.length,
        qaRecords: qaRecords.length,
        manufacturingStudies: manufacturingStudies.length,
        nanoFormulations: nanoFormulations.length,
        pkStudies: pkStudies.length,
        researchProjects: researchProjects.length,
      },
    };
  },

  createRecord(
    col: SuiteCollectionKey,
    payload: Record<string, any>,
    actorUid: string,
    actorEmail: string
  ) {
    const db = readDb();
    const list = db[col] as any[];
    const now = new Date().toISOString();
    const id = `${CODE_PREFIX[col].toLowerCase()}_${crypto.randomBytes(6).toString('hex')}`;
    const code = `${CODE_PREFIX[col]}-${String(list.length + 1).padStart(4, '0')}`;

    const record: any = {
      ...payload,
      id,
      code,
      userId: actorUid,
      createdAt: now,
      updatedAt: now,
    };

    // Never allow non-approvers to create pre-approved records directly
    if ('approvalStatus' in record && record.approvalStatus === 'Approved') {
      record.approvalStatus = 'Pending Review';
    }
    // Phase 10 OOS data integrity: preserve original measured value on creation
    if (col === 'qcTests') {
      record.originalMeasuredValue = record.measuredValue ?? null;
    }

    list.unshift(record);
    addAudit(db, actorUid, actorEmail, col, 'CREATE', id, `Created ${code}`);
    writeDb(db);
    return record;
  },

  updateRecord(
    col: SuiteCollectionKey,
    id: string,
    patch: Record<string, any>,
    actorUid: string,
    actorEmail: string,
    canReviewOrAdmin: boolean
  ) {
    const db = readDb();
    const list = db[col] as any[];
    const idx = list.findIndex((r) => r.id === id);
    if (idx < 0) throw new SuiteError('Record not found.', 404);
    const existing = list[idx];
    if (existing.userId !== actorUid && !canReviewOrAdmin) {
      throw new SuiteError('You do not have permission to edit this record.', 403);
    }

    // Protect immutable fields (ownership, original QC value for OOS integrity, approval without endpoint)
    const safePatch = { ...patch };
    delete safePatch.id;
    delete safePatch.code;
    delete safePatch.userId;
    delete safePatch.createdAt;
    delete safePatch.approvalStatus;
    delete safePatch.approvedBy;
    delete safePatch.approvedAt;
    if (col === 'qcTests') {
      delete safePatch.originalMeasuredValue;
    }

    const updated = {
      ...existing,
      ...safePatch,
      updatedAt: new Date().toISOString(),
    };
    list[idx] = updated;
    addAudit(db, actorUid, actorEmail, col, 'UPDATE', id, `Updated ${existing.code || id}`);
    writeDb(db);
    return updated;
  },

  approveRecord(
    col: SuiteCollectionKey,
    id: string,
    status: SuiteApprovalStatus,
    actorUid: string,
    actorEmail: string
  ) {
    const db = readDb();
    const list = db[col] as any[];
    const idx = list.findIndex((r) => r.id === id);
    if (idx < 0) throw new SuiteError('Record not found.', 404);
    const now = new Date().toISOString();
    list[idx] = {
      ...list[idx],
      approvalStatus: status,
      approvedBy: actorEmail,
      approvedAt: now,
      updatedAt: now,
    };
    addAudit(db, actorUid, actorEmail, col, `APPROVAL_${status.toUpperCase()}`, id, `${list[idx].code || id} -> ${status}`);
    writeDb(db);
    return list[idx];
  },

  deleteRecord(
    col: SuiteCollectionKey,
    id: string,
    actorUid: string,
    actorEmail: string,
    isAdmin: boolean
  ) {
    const db = readDb();
    const list = db[col] as any[];
    const idx = list.findIndex((r) => r.id === id);
    if (idx < 0) throw new SuiteError('Record not found.', 404);
    if (list[idx].userId !== actorUid && !isAdmin) {
      throw new SuiteError('You do not have permission to delete this record.', 403);
    }
    const removed = list.splice(idx, 1)[0];
    addAudit(db, actorUid, actorEmail, col, 'DELETE', id, `Deleted ${removed.code || id}`);
    writeDb(db);
  },

  updateSettings(patch: Partial<PharmaSuiteSettings>, actorUid: string, actorEmail: string): PharmaSuiteSettings {
    const db = readDb();
    db.settings = {
      ...db.settings,
      ...patch,
      enabledPhases: {
        ...db.settings.enabledPhases,
        ...(patch.enabledPhases || {}),
      },
      updatedAt: new Date().toISOString(),
    };
    addAudit(db, actorUid, actorEmail, 'settings', 'UPDATE_SETTINGS', 'global', 'Updated Pharma Lab Suite settings');
    writeDb(db);
    return db.settings;
  },

  checkAndIncrementAIUsage(uid: string, isPro: boolean): { allowed: boolean; used: number; limit: number } {
    const db = readDb();
    const day = new Date().toISOString().slice(0, 10);
    const limit = isPro ? db.settings.aiDailyLimitPro : db.settings.aiDailyLimitFree;
    db.aiUsage[day] = db.aiUsage[day] || {};
    const current = db.aiUsage[day][uid] || 0;
    if (current >= limit) return { allowed: false, used: current, limit };
    db.aiUsage[day][uid] = current + 1;
    writeDb(db);
    return { allowed: true, used: current + 1, limit };
  },
};
