import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  DEFAULT_PHARMA_LAB_SETTINGS,
  PHARMA_LAB_CATEGORIES,
  PHARMA_LAB_INSTRUMENTS,
  PHARMA_LAB_TOPICS,
} from '../data/pharmaLabPhase1Data';
import { PHARMA_CALC_DEFINITIONS } from '../lib/pharmaCalcEngine';
import type {
  PharmaCalcHistoryEntry,
  PharmaLabBootstrapPayload,
  PharmaLabCategory,
  PharmaLabInstrumentRecord,
  PharmaLabSectionId,
  PharmaLabSettings,
  PharmaLabStatus,
  PharmaLabTopic,
  PharmaNotebookEntry,
  PharmaUserProgress,
} from '../types/pharmaLab';

interface PharmaLabDBShape {
  categories: PharmaLabCategory[];
  topics: PharmaLabTopic[];
  instruments: PharmaLabInstrumentRecord[];
  history: PharmaCalcHistoryEntry[];
  notebook: PharmaNotebookEntry[];
  progress: Record<string, PharmaUserProgress>;
  settings: PharmaLabSettings;
  aiUsageCount: Record<string, number>; // `${uid}:${yyyy-mm-dd}`
}

const DB_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DB_DIR, 'pharma-lab-db.json');

function defaultDb(): PharmaLabDBShape {
  return {
    categories: structuredClone(PHARMA_LAB_CATEGORIES),
    topics: structuredClone(PHARMA_LAB_TOPICS),
    instruments: structuredClone(PHARMA_LAB_INSTRUMENTS),
    history: [],
    notebook: [],
    progress: {},
    settings: structuredClone(DEFAULT_PHARMA_LAB_SETTINGS),
    aiUsageCount: {},
  };
}

function readDb(): PharmaLabDBShape {
  try {
    if (!fs.existsSync(DB_FILE)) return defaultDb();
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PharmaLabDBShape>;
    return {
      categories: Array.isArray(parsed.categories) && parsed.categories.length > 0 ? parsed.categories : structuredClone(PHARMA_LAB_CATEGORIES),
      topics: Array.isArray(parsed.topics) && parsed.topics.length > 0 ? parsed.topics : structuredClone(PHARMA_LAB_TOPICS),
      instruments: Array.isArray(parsed.instruments) && parsed.instruments.length > 0 ? parsed.instruments : structuredClone(PHARMA_LAB_INSTRUMENTS),
      history: Array.isArray(parsed.history) ? parsed.history : [],
      notebook: Array.isArray(parsed.notebook) ? parsed.notebook : [],
      progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
      settings: parsed.settings ? { ...DEFAULT_PHARMA_LAB_SETTINGS, ...parsed.settings } : structuredClone(DEFAULT_PHARMA_LAB_SETTINGS),
      aiUsageCount: parsed.aiUsageCount && typeof parsed.aiUsageCount === 'object' ? parsed.aiUsageCount : {},
    };
  } catch {
    return defaultDb();
  }
}

function writeDb(db: PharmaLabDBShape): void {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
}

function emptyProgress(userId: string): PharmaUserProgress {
  return {
    userId,
    completedTopicIds: [],
    bookmarkedTopicIds: [],
    bookmarkedInstrumentIds: [],
    recentlyAccessedTools: [],
    updatedAt: new Date().toISOString(),
  };
}

export const PharmaLabRepository = {
  getBootstrap(userId?: string, includeUnpublished = false): PharmaLabBootstrapPayload {
    const db = readDb();
    const disabledSet = new Set(db.settings.disabledCalculatorIds || []);
    const categories = includeUnpublished
      ? db.categories
      : db.categories.filter((c) => c.status === 'Published');
    const topics = includeUnpublished
      ? db.topics
      : db.topics.filter((t) => t.status === 'Published');
    const instruments = includeUnpublished
      ? db.instruments
      : db.instruments.filter((i) => i.status === 'Published');
    const calculators = PHARMA_CALC_DEFINITIONS.map((c) => ({
      ...c,
      enabled: !disabledSet.has(c.id),
    }));

    return {
      categories: [...categories].sort((a, b) => a.order - b.order),
      topics,
      instruments,
      calculators,
      settings: db.settings,
      history: userId ? db.history.filter((h) => h.userId === userId).slice(0, 100) : [],
      notebook: userId ? db.notebook.filter((n) => n.userId === userId) : [],
      progress: userId ? db.progress[userId] || emptyProgress(userId) : emptyProgress('guest'),
    };
  },

  searchAll(query: string) {
    const q = String(query || '').trim().toLowerCase();
    const db = readDb();
    const pubTopics = db.topics.filter((t) => t.status === 'Published');
    const pubInstruments = db.instruments.filter((i) => i.status === 'Published');
    const disabledSet = new Set(db.settings.disabledCalculatorIds || []);
    const enabledCalcs = PHARMA_CALC_DEFINITIONS.filter((c) => !disabledSet.has(c.id));

    if (!q) {
      return {
        topics: pubTopics.slice(0, 6),
        instruments: pubInstruments.slice(0, 6),
        calculators: enabledCalcs.slice(0, 6),
      };
    }

    return {
      topics: pubTopics.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.group.toLowerCase().includes(q) ||
          t.definition.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q))
      ),
      instruments: pubInstruments.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.abbreviation.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q) ||
          i.principle.toLowerCase().includes(q)
      ),
      calculators: enabledCalcs.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          c.shortDescription.toLowerCase().includes(q) ||
          c.formulaDisplay.toLowerCase().includes(q)
      ),
    };
  },

  // --- Calculation History (User-Scoped) ---
  listHistory(userId: string): PharmaCalcHistoryEntry[] {
    const db = readDb();
    return db.history.filter((h) => h.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  saveHistory(userId: string, entry: Omit<PharmaCalcHistoryEntry, 'id' | 'userId' | 'createdAt'>): PharmaCalcHistoryEntry {
    const db = readDb();
    const record: PharmaCalcHistoryEntry = {
      ...entry,
      id: `plcalc_${crypto.randomBytes(6).toString('hex')}`,
      userId,
      createdAt: new Date().toISOString(),
    };
    db.history.unshift(record);
    if (db.history.length > 500) db.history = db.history.slice(0, 500);
    writeDb(db);
    return record;
  },

  deleteHistory(userId: string, id: string): boolean {
    const db = readDb();
    const before = db.history.length;
    db.history = db.history.filter((h) => !(h.id === id && h.userId === userId));
    if (db.history.length === before) return false;
    writeDb(db);
    return true;
  },

  // --- Digital Laboratory Notebook (Immutable original snapshot + edit history) ---
  listNotebook(userId: string): PharmaNotebookEntry[] {
    const db = readDb();
    return db.notebook.filter((n) => n.userId === userId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  createNotebookEntry(
    userId: string,
    authorName: string,
    payload: {
      title: string;
      aim?: string;
      materials?: string[];
      procedure?: string;
      observations?: string;
      aiExplanation?: string;
      calculationsSummary?: string;
      linkedCalculationIds?: string[];
      attachments?: PharmaNotebookEntry['attachments'];
      conclusion?: string;
      status?: PharmaNotebookEntry['status'];
      tags?: string[];
    }
  ): PharmaNotebookEntry {
    const title = String(payload.title || '').trim();
    if (!title) throw new Error('Experiment title is required.');
    const db = readDb();
    const now = new Date().toISOString();
    const count = db.notebook.filter((n) => n.userId === userId).length + 1;
    const snapshot = {
      title,
      aim: String(payload.aim || '').trim(),
      materials: Array.isArray(payload.materials) ? payload.materials.map((m) => String(m).trim()).filter(Boolean) : [],
      procedure: String(payload.procedure || '').trim(),
      observations: String(payload.observations || '').trim(),
      calculationsSummary: String(payload.calculationsSummary || '').trim(),
      conclusion: String(payload.conclusion || '').trim(),
      status: (payload.status === 'Completed' || payload.status === 'Reviewed' ? payload.status : 'Draft') as PharmaNotebookEntry['status'],
    };

    const entry: PharmaNotebookEntry = {
      id: `plnb_${crypto.randomBytes(6).toString('hex')}`,
      userId,
      authorName: authorName || 'Researcher',
      experimentCode: `ELN-${new Date().getFullYear()}-${String(count).padStart(3, '0')}`,
      ...snapshot,
      aiExplanation: payload.aiExplanation ? String(payload.aiExplanation).trim() : undefined,
      linkedCalculationIds: Array.isArray(payload.linkedCalculationIds) ? payload.linkedCalculationIds : [],
      attachments: Array.isArray(payload.attachments) ? payload.attachments : [],
      createdAt: now,
      updatedAt: now,
      originalRecordSnapshot: structuredClone(snapshot),
      editHistory: [
        {
          version: 1,
          editedAt: now,
          editedBy: authorName || 'Researcher',
          changeSummary: 'Initial record created',
          snapshot: structuredClone(snapshot),
        },
      ],
      tags: Array.isArray(payload.tags) ? payload.tags.map((t) => String(t).trim()).filter(Boolean) : [],
    };
    db.notebook.unshift(entry);
    writeDb(db);
    return entry;
  },

  updateNotebookEntry(
    userId: string,
    authorName: string,
    id: string,
    payload: Partial<Omit<PharmaNotebookEntry, 'id' | 'userId' | 'createdAt' | 'originalRecordSnapshot' | 'editHistory'>> & {
      changeSummary?: string;
    }
  ): PharmaNotebookEntry {
    const db = readDb();
    const idx = db.notebook.findIndex((n) => n.id === id && n.userId === userId);
    if (idx === -1) throw new Error('Notebook entry not found.');
    const existing = db.notebook[idx];
    const now = new Date().toISOString();

    const updatedSnapshot = {
      title: payload.title !== undefined ? String(payload.title).trim() || existing.title : existing.title,
      aim: payload.aim !== undefined ? String(payload.aim) : existing.aim,
      materials: Array.isArray(payload.materials) ? payload.materials.map((m) => String(m).trim()).filter(Boolean) : existing.materials,
      procedure: payload.procedure !== undefined ? String(payload.procedure) : existing.procedure,
      observations: payload.observations !== undefined ? String(payload.observations) : existing.observations,
      calculationsSummary: payload.calculationsSummary !== undefined ? String(payload.calculationsSummary) : existing.calculationsSummary,
      conclusion: payload.conclusion !== undefined ? String(payload.conclusion) : existing.conclusion,
      status:
        payload.status === 'Draft' || payload.status === 'Completed' || payload.status === 'Reviewed'
          ? payload.status
          : existing.status,
    };

    const nextVersion = (existing.editHistory?.length || 0) + 1;
    const updated: PharmaNotebookEntry = {
      ...existing,
      ...updatedSnapshot,
      aiExplanation: payload.aiExplanation !== undefined ? String(payload.aiExplanation) : existing.aiExplanation,
      linkedCalculationIds: Array.isArray(payload.linkedCalculationIds) ? payload.linkedCalculationIds : existing.linkedCalculationIds,
      attachments: Array.isArray(payload.attachments) ? payload.attachments : existing.attachments,
      tags: Array.isArray(payload.tags) ? payload.tags : existing.tags,
      updatedAt: now,
      // Strictly preserve immutable originalRecordSnapshot
      originalRecordSnapshot: existing.originalRecordSnapshot,
      editHistory: [
        ...(existing.editHistory || []),
        {
          version: nextVersion,
          editedAt: now,
          editedBy: authorName || 'Researcher',
          changeSummary: String(payload.changeSummary || `Updated record (v${nextVersion})`),
          snapshot: structuredClone(updatedSnapshot),
        },
      ],
    };

    db.notebook[idx] = updated;
    writeDb(db);
    return updated;
  },

  deleteNotebookEntry(userId: string, id: string): boolean {
    const db = readDb();
    const before = db.notebook.length;
    db.notebook = db.notebook.filter((n) => !(n.id === id && n.userId === userId));
    if (db.notebook.length === before) return false;
    writeDb(db);
    return true;
  },

  // --- User Progress (Bookmarks, Completed Topics, Recently Accessed) ---
  getProgress(userId: string): PharmaUserProgress {
    const db = readDb();
    return db.progress[userId] || emptyProgress(userId);
  },

  updateProgress(
    userId: string,
    action: {
      toggleCompleteTopicId?: string;
      toggleBookmarkTopicId?: string;
      toggleBookmarkInstrumentId?: string;
      recentTool?: { id: string; title: string; section: PharmaLabSectionId };
    }
  ): PharmaUserProgress {
    const db = readDb();
    const curr = db.progress[userId] || emptyProgress(userId);

    if (action.toggleCompleteTopicId) {
      const tid = action.toggleCompleteTopicId;
      curr.completedTopicIds = curr.completedTopicIds.includes(tid)
        ? curr.completedTopicIds.filter((x) => x !== tid)
        : [...curr.completedTopicIds, tid];
    }
    if (action.toggleBookmarkTopicId) {
      const tid = action.toggleBookmarkTopicId;
      curr.bookmarkedTopicIds = curr.bookmarkedTopicIds.includes(tid)
        ? curr.bookmarkedTopicIds.filter((x) => x !== tid)
        : [...curr.bookmarkedTopicIds, tid];
    }
    if (action.toggleBookmarkInstrumentId) {
      const iid = action.toggleBookmarkInstrumentId;
      curr.bookmarkedInstrumentIds = curr.bookmarkedInstrumentIds.includes(iid)
        ? curr.bookmarkedInstrumentIds.filter((x) => x !== iid)
        : [...curr.bookmarkedInstrumentIds, iid];
    }
    if (action.recentTool) {
      const filtered = curr.recentlyAccessedTools.filter((r) => r.id !== action.recentTool!.id);
      curr.recentlyAccessedTools = [
        { ...action.recentTool, accessedAt: new Date().toISOString() },
        ...filtered,
      ].slice(0, 8);
    }

    curr.updatedAt = new Date().toISOString();
    db.progress[userId] = curr;
    writeDb(db);
    return curr;
  },

  // --- AI Quota ---
  checkAndConsumeAiQuota(userId: string, isPro: boolean): { allowed: boolean; used: number; limit: number } {
    const db = readDb();
    const day = new Date().toISOString().slice(0, 10);
    const key = `${userId}:${day}`;
    const limit = isPro ? db.settings.aiDailyLimitPro : db.settings.aiDailyLimitFree;
    const used = db.aiUsageCount[key] || 0;
    if (used >= limit) return { allowed: false, used, limit };
    db.aiUsageCount[key] = used + 1;
    writeDb(db);
    return { allowed: true, used: used + 1, limit };
  },

  // --- Admin Management ---
  getSettings(): PharmaLabSettings {
    return readDb().settings;
  },

  updateSettings(patch: Partial<PharmaLabSettings>): PharmaLabSettings {
    const db = readDb();
    db.settings = {
      ...db.settings,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    writeDb(db);
    return db.settings;
  },

  updateCategory(id: string, patch: Partial<PharmaLabCategory>): PharmaLabCategory {
    const db = readDb();
    const idx = db.categories.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error('Category not found.');
    db.categories[idx] = { ...db.categories[idx], ...patch, id };
    writeDb(db);
    return db.categories[idx];
  },

  updateTopicStatus(id: string, status: PharmaLabStatus, membershipTier?: 'free' | 'pro'): PharmaLabTopic {
    const db = readDb();
    const idx = db.topics.findIndex((t) => t.id === id);
    if (idx === -1) throw new Error('Topic not found.');
    db.topics[idx] = {
      ...db.topics[idx],
      status,
      ...(membershipTier ? { membershipTier } : {}),
      updatedAt: new Date().toISOString(),
    };
    writeDb(db);
    return db.topics[idx];
  },

  upsertTopic(topic: PharmaLabTopic): PharmaLabTopic {
    const db = readDb();
    const idx = db.topics.findIndex((t) => t.id === topic.id);
    const stamped = { ...topic, updatedAt: new Date().toISOString() };
    if (idx === -1) db.topics.push(stamped);
    else db.topics[idx] = stamped;
    writeDb(db);
    return stamped;
  },

  updateInstrumentStatus(id: string, status: PharmaLabStatus, membershipTier?: 'free' | 'pro'): PharmaLabInstrumentRecord {
    const db = readDb();
    const idx = db.instruments.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error('Instrument not found.');
    db.instruments[idx] = {
      ...db.instruments[idx],
      status,
      ...(membershipTier ? { membershipTier } : {}),
    };
    writeDb(db);
    return db.instruments[idx];
  },
};
