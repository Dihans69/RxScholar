import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
} from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { SpacedRepetitionService } from './spacedRepetitionService';
import { OfflineCacheService } from './offlineCacheService';
import {
  NoteItem,
  MCQItem,
  MCQAttempt,
  DrugMonograph,
  PharmaNewsItem,
  ResearchItem,
  QuestionItem,
  AnswerItem,
  BookmarkItem,
  AppNotification,
  ContentSubmission,
  SubjectCategory,
  ReportItem,
  UserProfile,
  TagItem,
  HomepageConfig,
  UserRole,
  SubmissionStatus,
  ReportStatus,
  FlashcardItem,
  FlashcardDeck,
  FlashcardConfidence,
  StudyReminder,
  ChemicalCompound,
  MedicineProduct,
} from '../types';
import {
  SUBJECT_CATEGORIES,
  INITIAL_NOTES,
  INITIAL_MCQS,
  INITIAL_DRUGS,
  INITIAL_NEWS,
  INITIAL_RESEARCH,
  INITIAL_QUESTIONS,
  INITIAL_ANSWERS,
  INITIAL_NOTIFICATIONS,
  INITIAL_REPORTS,
  INITIAL_MCQ_ATTEMPTS,
  INITIAL_USERS,
  INITIAL_SUBMISSIONS,
  INITIAL_TAGS,
  INITIAL_HOMEPAGE_CONFIG,
  INITIAL_FLASHCARDS,
  INITIAL_FLASHCARD_DECKS,
  INITIAL_STUDY_REMINDERS,
} from '../data/initialData';
import { INITIAL_COMPOUNDS } from '../data/initialCompounds';
import { INITIAL_MEDICINES } from '../data/initialMedicines';

const LOCAL_STORAGE_PREFIX = 'rxscholar_';

function getLocal<T>(key: string, fallback: T): T {
  try {
    const item = localStorage.getItem(LOCAL_STORAGE_PREFIX + key);
    if (!item) return fallback;
    const parsed = JSON.parse(item);
    if (parsed === null || parsed === undefined) return fallback;
    if (Array.isArray(fallback) && !Array.isArray(parsed)) return fallback;
    return parsed;
  } catch {
    return fallback;
  }
}

function getLocalWithMerge<T extends { id?: string; uid?: string }>(key: string, fallback: T[]): T[] {
  try {
    const item = localStorage.getItem(LOCAL_STORAGE_PREFIX + key);
    if (!item) {
      setLocal(key, fallback);
      return fallback;
    }
    const parsed = JSON.parse(item);
    if (!Array.isArray(parsed)) {
      setLocal(key, fallback);
      return fallback;
    }
    const existingIds = new Set(parsed.map((p: any) => p.id || p.uid));
    const missing = fallback.filter((f: any) => !existingIds.has(f.id || f.uid));
    if (missing.length > 0) {
      const merged = [...parsed, ...missing];
      setLocal(key, merged);
      return merged;
    }
    return parsed;
  } catch {
    return fallback;
  }
}

function setLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_PREFIX + key, JSON.stringify(value));
  } catch (e) {
    console.warn('localStorage write failed:', e);
  }
}

// Timeout wrapper for Firestore operations to prevent 10s backend connection hangs
async function withTimeout<T>(promise: Promise<T>, ms = 2500, fallback: T): Promise<T> {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

// Pre-seed local storage immediately on startup for zero-latency UI rendering and auto-merge new catalog updates
(function initializeLocalFallback() {
  if (typeof window !== 'undefined') {
    getLocalWithMerge('notes', INITIAL_NOTES);
    getLocalWithMerge('mcqs', INITIAL_MCQS);
    getLocalWithMerge('drugs', INITIAL_DRUGS);
    getLocalWithMerge('news', INITIAL_NEWS);
    getLocalWithMerge('research', INITIAL_RESEARCH);
    getLocalWithMerge('questions', INITIAL_QUESTIONS);
    getLocalWithMerge('answers', INITIAL_ANSWERS);
    getLocalWithMerge('compounds', INITIAL_COMPOUNDS);
    getLocalWithMerge('medicines', INITIAL_MEDICINES);
    getLocalWithMerge('flashcards', INITIAL_FLASHCARDS);
    getLocalWithMerge('flashcard_decks', INITIAL_FLASHCARD_DECKS);
    getLocalWithMerge('study_reminders', INITIAL_STUDY_REMINDERS);

    if (!localStorage.getItem(LOCAL_STORAGE_PREFIX + 'homepage_config')) {
      setLocal('homepage_config', INITIAL_HOMEPAGE_CONFIG);
    }
    if (!localStorage.getItem(LOCAL_STORAGE_PREFIX + 'users')) {
      setLocal('users', INITIAL_USERS);
    }
    if (!localStorage.getItem(LOCAL_STORAGE_PREFIX + 'tags')) {
      setLocal('tags', INITIAL_TAGS);
    }
  }
})();

export type DbSectionKey =
  | 'notes'
  | 'mcqs'
  | 'drugs'
  | 'compounds'
  | 'medicines'
  | 'news'
  | 'research'
  | 'qa'
  | 'flashcards'
  | 'notifications'
  | 'moderation'
  | 'tags'
  | 'homepage_config'
  | 'users_demo';

export interface DbSectionMeta {
  key: DbSectionKey;
  label: string;
  description: string;
  category: 'Academic' | 'Clinical & Chemistry' | 'Research & Safety' | 'Community & Platform';
  collections: string[];
  localKeys: string[];
  allowCloudDelete: boolean;
  defaultItemCount: number;
}

export interface DbSectionResult {
  key: DbSectionKey;
  label: string;
  status: 'pending' | 'running' | 'synced' | 'local_only' | 'partial' | 'error';
  percent: number;
  localResetCount: number;
  firestoreDeleted: number;
  firestoreWritten: number;
  firestoreFailed: number;
  totalItems: number;
  message: string;
}

export interface DbSeedProgress {
  running: boolean;
  overallPercent: number;
  completedUnits: number;
  totalUnits: number;
  currentSectionKey: DbSectionKey | null;
  currentSectionLabel: string;
  currentSectionPercent: number;
  currentTask: string;
  firebaseAuthActive: boolean;
  elapsedMs: number;
  results: Record<DbSectionKey, DbSectionResult>;
}

export interface DbResetOptions {
  syncFirestore?: boolean;
  clearExistingFirestore?: boolean;
  onProgress?: (progress: DbSeedProgress) => void;
}

export interface DbSectionStat {
  key: DbSectionKey;
  localCount: number;
  defaultCount: number;
}

const SECTION_DATA_BUILDERS: Record<DbSectionKey, () => Array<{ collection: string; id: string; data: any }>> = {
  notes: () => INITIAL_NOTES.map((item) => ({ collection: 'notes', id: item.id, data: item })),
  mcqs: () => INITIAL_MCQS.map((item) => ({ collection: 'mcqs', id: item.id, data: item })),
  drugs: () => INITIAL_DRUGS.map((item) => ({ collection: 'drugs', id: item.id, data: item })),
  compounds: () => INITIAL_COMPOUNDS.map((item) => ({ collection: 'compounds', id: item.id, data: item })),
  medicines: () => INITIAL_MEDICINES.map((item) => ({ collection: 'medicines', id: item.id, data: item })),
  news: () => INITIAL_NEWS.map((item) => ({ collection: 'news', id: item.id, data: item })),
  research: () => INITIAL_RESEARCH.map((item) => ({ collection: 'research', id: item.id, data: item })),
  qa: () => [
    ...INITIAL_QUESTIONS.map((item) => ({ collection: 'questions', id: item.id, data: item })),
    ...INITIAL_ANSWERS.map((item) => ({ collection: 'answers', id: item.id, data: item })),
  ],
  flashcards: () => [
    ...INITIAL_FLASHCARD_DECKS.map((item) => ({ collection: 'flashcard_decks', id: item.id, data: item })),
    ...INITIAL_FLASHCARDS.map((item) => ({ collection: 'flashcards', id: item.id, data: item })),
  ],
  notifications: () => [
    ...INITIAL_NOTIFICATIONS.map((item) => ({ collection: 'notifications', id: item.id, data: item })),
    ...INITIAL_STUDY_REMINDERS.map((item) => ({ collection: 'study_reminders', id: item.id, data: item })),
  ],
  moderation: () => [
    ...INITIAL_SUBMISSIONS.map((item) => ({ collection: 'submissions', id: item.id, data: item })),
    ...INITIAL_REPORTS.map((item) => ({ collection: 'reports', id: item.id, data: item })),
  ],
  tags: () => INITIAL_TAGS.map((item) => ({ collection: 'tags', id: item.id, data: item })),
  homepage_config: () => [
    { collection: 'homepage_config', id: INITIAL_HOMEPAGE_CONFIG.id, data: INITIAL_HOMEPAGE_CONFIG },
  ],
  users_demo: () => [
    ...INITIAL_USERS.map((item) => ({ collection: 'users', id: (item as any).uid || (item as any).id, data: item })),
    ...INITIAL_MCQ_ATTEMPTS.map((item) => ({ collection: 'mcq_attempts', id: item.id, data: item })),
  ],
};

export const DB_SECTION_REGISTRY: DbSectionMeta[] = [
  {
    key: 'notes',
    label: 'Lecture & Clinical Notes',
    description: 'High-yield pharmacy syllabus notes across all 14 disciplines.',
    category: 'Academic',
    collections: ['notes'],
    localKeys: ['notes'],
    allowCloudDelete: true,
    defaultItemCount: INITIAL_NOTES.length,
  },
  {
    key: 'mcqs',
    label: 'MCQs & Practice Tests',
    description: 'Board-style GPAT, NIPER, and NAPLEX practice question bank.',
    category: 'Academic',
    collections: ['mcqs'],
    localKeys: ['mcqs'],
    allowCloudDelete: true,
    defaultItemCount: INITIAL_MCQS.length,
  },
  {
    key: 'flashcards',
    label: 'Flashcards & Decks',
    description: 'Spaced-repetition active recall decks and card items.',
    category: 'Academic',
    collections: ['flashcard_decks', 'flashcards'],
    localKeys: ['flashcard_decks', 'flashcards'],
    allowCloudDelete: true,
    defaultItemCount: INITIAL_FLASHCARD_DECKS.length + INITIAL_FLASHCARDS.length,
  },
  {
    key: 'qa',
    label: 'Q&A Forum',
    description: 'Student/faculty questions and verified answers.',
    category: 'Academic',
    collections: ['questions', 'answers'],
    localKeys: ['questions', 'answers'],
    allowCloudDelete: true,
    defaultItemCount: INITIAL_QUESTIONS.length + INITIAL_ANSWERS.length,
  },
  {
    key: 'drugs',
    label: 'Drug Info Monographs',
    description: 'Clinical monographs with MOA, dosing, PK, and ADRs.',
    category: 'Clinical & Chemistry',
    collections: ['drugs'],
    localKeys: ['drugs'],
    allowCloudDelete: true,
    defaultItemCount: INITIAL_DRUGS.length,
  },
  {
    key: 'compounds',
    label: 'Chemical Compound DB',
    description: 'APIs, excipients, SMILES, CAS numbers, and SAR properties.',
    category: 'Clinical & Chemistry',
    collections: ['compounds'],
    localKeys: ['compounds'],
    allowCloudDelete: true,
    defaultItemCount: INITIAL_COMPOUNDS.length,
  },
  {
    key: 'medicines',
    label: 'Medicine Products DB',
    description: 'Rx/OTC brand & generic product catalog and routes.',
    category: 'Clinical & Chemistry',
    collections: ['medicines'],
    localKeys: ['medicines'],
    allowCloudDelete: true,
    defaultItemCount: INITIAL_MEDICINES.length,
  },
  {
    key: 'news',
    label: 'Pharma News & Alerts',
    description: 'Industry updates, regulatory alerts, and drug approvals.',
    category: 'Research & Safety',
    collections: ['news'],
    localKeys: ['news'],
    allowCloudDelete: true,
    defaultItemCount: INITIAL_NEWS.length,
  },
  {
    key: 'research',
    label: 'Literature & Research',
    description: 'Curated pharmaceutical research papers and highlights.',
    category: 'Research & Safety',
    collections: ['research'],
    localKeys: ['research'],
    allowCloudDelete: true,
    defaultItemCount: INITIAL_RESEARCH.length,
  },
  {
    key: 'tags',
    label: 'Subject Tags',
    description: 'Taxonomy tags used across notes, MCQs, and search.',
    category: 'Community & Platform',
    collections: ['tags'],
    localKeys: ['tags'],
    allowCloudDelete: true,
    defaultItemCount: INITIAL_TAGS.length,
  },
  {
    key: 'homepage_config',
    label: 'Homepage Configuration',
    description: 'Default hero highlights, featured sections, and cards.',
    category: 'Community & Platform',
    collections: ['homepage_config'],
    localKeys: ['homepage_config'],
    allowCloudDelete: false,
    defaultItemCount: 1,
  },
  {
    key: 'notifications',
    label: 'Notifications & Reminders',
    description: 'System announcements and default study interval reminders.',
    category: 'Community & Platform',
    collections: ['notifications', 'study_reminders'],
    localKeys: ['notifications', 'study_reminders'],
    allowCloudDelete: true,
    defaultItemCount: INITIAL_NOTIFICATIONS.length + INITIAL_STUDY_REMINDERS.length,
  },
  {
    key: 'moderation',
    label: 'Submissions & Reports',
    description: 'Community contribution queue and moderation reports.',
    category: 'Community & Platform',
    collections: ['submissions', 'reports'],
    localKeys: ['submissions', 'reports'],
    allowCloudDelete: true,
    defaultItemCount: INITIAL_SUBMISSIONS.length + INITIAL_REPORTS.length,
  },
  {
    key: 'users_demo',
    label: 'Demo Users & MCQ Attempts',
    description: 'Preview scholar profiles and sample attempt logs (cloud delete locked by rules).',
    category: 'Community & Platform',
    collections: ['users', 'mcq_attempts'],
    localKeys: ['users', 'mcq_attempts'],
    allowCloudDelete: false,
    defaultItemCount: INITIAL_USERS.length + INITIAL_MCQ_ATTEMPTS.length,
  },
];

function sanitizeForFirestore(val: any): any {
  if (val === undefined) return null;
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map((item) => sanitizeForFirestore(item));
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(val)) {
    if (v !== undefined) {
      out[k] = sanitizeForFirestore(v);
    }
  }
  return out;
}

async function runWithTimeout<T>(promise: Promise<T>, ms = 5000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}

export class DbService {
  private static seeded = false;

  // Initialize and seed default content if firestore is empty
  static async initializeDatabase(): Promise<void> {
    if (this.seeded) return;
    try {
      const notesCol = collection(db, 'notes');
      const snapshot = await withTimeout(getDocs(query(notesCol, limit(1))), 2000, null);
      if (snapshot && snapshot.empty) {
        console.log('Database empty: Seeding default RxScholar pharmacy content...');
        this.seedAllContent().catch((e) => console.warn('Background seed completed with notes:', e));
      }
      this.seeded = true;
    } catch (err) {
      console.warn('Firestore initialization check failed, using local cache fallback:', err);
    }
  }

  static async seedDatabaseIfEmpty(): Promise<void> {
    return this.initializeDatabase();
  }

  static getSectionStats(): DbSectionStat[] {
    return DB_SECTION_REGISTRY.map((meta) => {
      let localCount = 0;
      for (const lk of meta.localKeys) {
        try {
          const raw = localStorage.getItem(LOCAL_STORAGE_PREFIX + lk);
          if (!raw) continue;
          const parsed = JSON.parse(raw);
          localCount += Array.isArray(parsed) ? parsed.length : 1;
        } catch {
          // ignore corrupted storage entry
        }
      }
      return {
        key: meta.key,
        localCount,
        defaultCount: meta.defaultItemCount,
      };
    });
  }

  private static resetLocalSection(key: DbSectionKey): number {
    switch (key) {
      case 'notes':
        setLocal('notes', INITIAL_NOTES);
        try { localStorage.removeItem('rxscholar_offline_notes'); } catch {}
        return INITIAL_NOTES.length;
      case 'mcqs':
        setLocal('mcqs', INITIAL_MCQS);
        try { localStorage.removeItem('rxscholar_offline_mcqs'); } catch {}
        return INITIAL_MCQS.length;
      case 'drugs':
        setLocal('drugs', INITIAL_DRUGS);
        try { localStorage.removeItem('rxscholar_offline_drugs'); } catch {}
        return INITIAL_DRUGS.length;
      case 'compounds':
        setLocal('compounds', INITIAL_COMPOUNDS);
        try { localStorage.removeItem('rxscholar_offline_compounds'); } catch {}
        return INITIAL_COMPOUNDS.length;
      case 'medicines':
        setLocal('medicines', INITIAL_MEDICINES);
        return INITIAL_MEDICINES.length;
      case 'news':
        setLocal('news', INITIAL_NEWS);
        try { localStorage.removeItem('rxscholar_offline_news'); } catch {}
        return INITIAL_NEWS.length;
      case 'research':
        setLocal('research', INITIAL_RESEARCH);
        return INITIAL_RESEARCH.length;
      case 'qa':
        setLocal('questions', INITIAL_QUESTIONS);
        setLocal('answers', INITIAL_ANSWERS);
        return INITIAL_QUESTIONS.length + INITIAL_ANSWERS.length;
      case 'flashcards':
        setLocal('flashcard_decks', INITIAL_FLASHCARD_DECKS);
        setLocal('flashcards', INITIAL_FLASHCARDS);
        return INITIAL_FLASHCARD_DECKS.length + INITIAL_FLASHCARDS.length;
      case 'notifications':
        setLocal('notifications', INITIAL_NOTIFICATIONS);
        setLocal('study_reminders', INITIAL_STUDY_REMINDERS);
        return INITIAL_NOTIFICATIONS.length + INITIAL_STUDY_REMINDERS.length;
      case 'moderation':
        setLocal('submissions', INITIAL_SUBMISSIONS);
        setLocal('reports', INITIAL_REPORTS);
        return INITIAL_SUBMISSIONS.length + INITIAL_REPORTS.length;
      case 'tags':
        setLocal('tags', INITIAL_TAGS);
        return INITIAL_TAGS.length;
      case 'homepage_config':
        setLocal('homepage_config', INITIAL_HOMEPAGE_CONFIG);
        return 1;
      case 'users_demo':
        setLocal('users', INITIAL_USERS);
        setLocal('mcq_attempts', INITIAL_MCQ_ATTEMPTS);
        return INITIAL_USERS.length + INITIAL_MCQ_ATTEMPTS.length;
    }
  }

  static async resetSection(
    sectionKey: DbSectionKey,
    options: DbResetOptions = {}
  ): Promise<DbSeedProgress> {
    return this.resetAndReseedSections([sectionKey], options);
  }

  static async resetAndReseedSections(
    sectionKeys: DbSectionKey[],
    options: DbResetOptions = {}
  ): Promise<DbSeedProgress> {
    const startMs = Date.now();
    const {
      syncFirestore = true,
      clearExistingFirestore = false,
      onProgress,
    } = options;

    const selectedMetas = DB_SECTION_REGISTRY.filter((m) => sectionKeys.includes(m.key));
    const hasFirebaseUser = Boolean(auth.currentUser);
    const shouldTryCloud = syncFirestore && hasFirebaseUser;

    // Build initial result map for all selected sections
    const results = {} as Record<DbSectionKey, DbSectionResult>;
    let totalUnits = 0;

    for (const meta of selectedMetas) {
      const items = SECTION_DATA_BUILDERS[meta.key]();
      // 1 local reset unit + (clear step if requested) + item write units if syncing cloud
      const units = 1 + (shouldTryCloud ? items.length + (clearExistingFirestore && meta.allowCloudDelete ? 1 : 0) : 0);
      totalUnits += Math.max(1, units);
      results[meta.key] = {
        key: meta.key,
        label: meta.label,
        status: 'pending',
        percent: 0,
        localResetCount: 0,
        firestoreDeleted: 0,
        firestoreWritten: 0,
        firestoreFailed: 0,
        totalItems: items.length,
        message: 'Queued',
      };
    }

    let completedUnits = 0;

    const emit = (
      currentSectionKey: DbSectionKey | null,
      currentSectionLabel: string,
      currentSectionPercent: number,
      currentTask: string,
      running = true
    ) => {
      if (!onProgress) return;
      const overallPercent = totalUnits === 0 ? 100 : Math.min(100, Math.round((completedUnits / totalUnits) * 100));
      onProgress({
        running,
        overallPercent: running ? overallPercent : 100,
        completedUnits,
        totalUnits,
        currentSectionKey,
        currentSectionLabel,
        currentSectionPercent: Math.min(100, Math.round(currentSectionPercent)),
        currentTask,
        firebaseAuthActive: hasFirebaseUser,
        elapsedMs: Date.now() - startMs,
        results: { ...results },
      });
    };

    emit(null, 'Initializing', 0, `Preparing ${selectedMetas.length} database section(s)...`);

    let cloudBlockedReason: string | null = null;

    for (const meta of selectedMetas) {
      const sec = results[meta.key];
      const items = SECTION_DATA_BUILDERS[meta.key]();
      const secTotalUnits =
        1 + (shouldTryCloud ? items.length + (clearExistingFirestore && meta.allowCloudDelete ? 1 : 0) : 0);
      let secDoneUnits = 0;

      sec.status = 'running';
      sec.message = 'Resetting local repository...';
      emit(meta.key, meta.label, 0, `Resetting local cache for ${meta.label}...`);

      // Step 1: Always reset localStorage deterministically (never silently fails)
      sec.localResetCount = this.resetLocalSection(meta.key);
      secDoneUnits += 1;
      completedUnits += 1;

      if (!syncFirestore) {
        sec.status = 'local_only';
        sec.percent = 100;
        sec.message = `Local reset complete (${sec.localResetCount} records). Cloud sync turned off.`;
        emit(meta.key, meta.label, 100, `${meta.label}: local reset done.`);
        continue;
      }

      if (!hasFirebaseUser) {
        sec.status = 'local_only';
        sec.percent = 100;
        sec.message = `Local reset complete (${sec.localResetCount} records). Sign in with Firebase Admin to sync Firestore.`;
        emit(meta.key, meta.label, 100, `${meta.label}: local reset done (no Firebase Auth session).`);
        continue;
      }

      if (cloudBlockedReason) {
        sec.firestoreFailed = items.length;
        secDoneUnits += items.length + (clearExistingFirestore && meta.allowCloudDelete ? 1 : 0);
        completedUnits += items.length + (clearExistingFirestore && meta.allowCloudDelete ? 1 : 0);
        sec.status = 'local_only';
        sec.percent = 100;
        sec.message = `Local reset complete (${sec.localResetCount}). Cloud skipped: ${cloudBlockedReason}`;
        emit(meta.key, meta.label, 100, `${meta.label}: local reset done (cloud stopped).`);
        continue;
      }

      // Step 2: Optional clean delete of existing Firestore documents for this section
      if (clearExistingFirestore && meta.allowCloudDelete) {
        emit(
          meta.key,
          meta.label,
          (secDoneUnits / secTotalUnits) * 100,
          `Clearing stale Firestore docs in ${meta.label}...`
        );
        for (const colName of meta.collections) {
          try {
            const snap = await runWithTimeout(getDocs(query(collection(db, colName), limit(250))), 5000);
            for (const d of snap.docs) {
              try {
                await runWithTimeout(deleteDoc(doc(db, colName, d.id)), 4000);
                sec.firestoreDeleted += 1;
              } catch (delErr: any) {
                const code = delErr?.code || '';
                if (code === 'permission-denied' || code === 'resource-exhausted') {
                  cloudBlockedReason =
                    code === 'resource-exhausted'
                      ? 'Firestore daily quota exceeded'
                      : 'Firestore permission denied (Firebase Admin custom claim required)';
                  break;
                }
              }
            }
          } catch (listErr: any) {
            const code = listErr?.code || '';
            if (code === 'permission-denied' || code === 'resource-exhausted') {
              cloudBlockedReason =
                code === 'resource-exhausted'
                  ? 'Firestore daily quota exceeded'
                  : 'Firestore permission denied (Firebase Admin custom claim required)';
            }
          }
          if (cloudBlockedReason) break;
        }
        secDoneUnits += 1;
        completedUnits += 1;
      }

      // Step 3: Write sanitized records in small chunks of 4 for live percentage updates
      const CHUNK_SIZE = 4;
      let firstError = cloudBlockedReason || '';
      if (!cloudBlockedReason) {
        for (let i = 0; i < items.length; i += CHUNK_SIZE) {
          const chunk = items.slice(i, i + CHUNK_SIZE);
          await Promise.all(
            chunk.map(async (entry) => {
              if (!entry.id) {
                sec.firestoreFailed += 1;
                return;
              }
              try {
                const cleanDoc = sanitizeForFirestore(entry.data);
                await runWithTimeout(setDoc(doc(db, entry.collection, String(entry.id)), cleanDoc), 5000);
                sec.firestoreWritten += 1;
              } catch (err: any) {
                sec.firestoreFailed += 1;
                const code = err?.code || '';
                if (!firstError) {
                  firstError =
                    code === 'permission-denied'
                      ? 'Firestore permission denied (Firebase Admin custom claim required)'
                      : code === 'resource-exhausted'
                      ? 'Firestore daily quota exceeded'
                      : err?.message || 'Write failed';
                }
                if (code === 'permission-denied' || code === 'resource-exhausted') {
                  cloudBlockedReason = firstError;
                }
              }
            })
          );

          secDoneUnits += chunk.length;
          completedUnits += chunk.length;
          const pct = Math.min(100, Math.round((secDoneUnits / secTotalUnits) * 100));
          sec.percent = pct;
          emit(
            meta.key,
            meta.label,
            pct,
            `Syncing ${meta.label}: ${Math.min(i + chunk.length, items.length)} / ${items.length} records (${pct}%)`
          );

          if (cloudBlockedReason) {
            const remaining = items.length - (i + chunk.length);
            if (remaining > 0) {
              sec.firestoreFailed += remaining;
              secDoneUnits += remaining;
              completedUnits += remaining;
            }
            break;
          }
        }
      } else {
        sec.firestoreFailed = items.length;
        secDoneUnits += items.length;
        completedUnits += items.length;
      }

      sec.percent = 100;
      if (sec.firestoreFailed === 0 && sec.firestoreWritten === items.length) {
        sec.status = 'synced';
        sec.message = `Synced ${sec.firestoreWritten}/${items.length} to Firestore + local cache reset.`;
      } else if (sec.firestoreWritten > 0) {
        sec.status = 'partial';
        sec.message = `Local reset (${sec.localResetCount}). Cloud: ${sec.firestoreWritten} written, ${sec.firestoreFailed} failed (${firstError}).`;
      } else {
        sec.status = cloudBlockedReason?.includes('permission') ? 'local_only' : 'error';
        sec.message = `Local reset (${sec.localResetCount}). Cloud failed: ${firstError || 'unknown error'}.`;
      }
      emit(meta.key, meta.label, 100, `${meta.label}: ${sec.message}`);
    }

    const finalProgress: DbSeedProgress = {
      running: false,
      overallPercent: 100,
      completedUnits: totalUnits,
      totalUnits,
      currentSectionKey: null,
      currentSectionLabel: 'Completed',
      currentSectionPercent: 100,
      currentTask: `Finished processing ${selectedMetas.length} database section(s).`,
      firebaseAuthActive: hasFirebaseUser,
      elapsedMs: Date.now() - startMs,
      results: { ...results },
    };

    if (onProgress) onProgress(finalProgress);
    return finalProgress;
  }

  static async seedAllContent(onProgress?: (progress: DbSeedProgress) => void): Promise<DbSeedProgress> {
    return this.resetAndReseedSections(
      DB_SECTION_REGISTRY.map((s) => s.key),
      {
        syncFirestore: true,
        clearExistingFirestore: false,
        onProgress,
      }
    );
  }

  // --- CATEGORIES ---
  static getCategories(): SubjectCategory[] {
    return SUBJECT_CATEGORIES;
  }

  // --- NOTES ---
  static async getNotes(): Promise<NoteItem[]> {
    try {
      const q = query(collection(db, 'notes'));
      const snap = await withTimeout(getDocs(q), 2000, null);
      if (snap && !snap.empty) {
        const list = snap.docs.map((d) => d.data() as NoteItem);
        setLocal('notes', list);
        return list;
      }
    } catch (e) {
      console.warn('Error fetching notes from Firestore:', e);
    }
    const cachedNotes = OfflineCacheService.getCachedNotes();
    const localNotes = getLocal<NoteItem[]>('notes', INITIAL_NOTES);
    if (cachedNotes.length > 0) {
      const cachedMap = new Map(cachedNotes.map((n) => [n.id, n]));
      const merged = localNotes.map((n) => cachedMap.get(n.id) || n);
      cachedNotes.forEach((cn) => {
        if (!merged.some((m) => m.id === cn.id)) merged.unshift(cn);
      });
      return merged;
    }
    return localNotes;
  }

  static async getNoteById(id: string): Promise<NoteItem | null> {
    try {
      const docRef = doc(db, 'notes', id);
      const snap = await withTimeout(getDoc(docRef), 2000, null);
      if (snap && snap.exists()) {
        return snap.data() as NoteItem;
      }
    } catch (e) {
      console.warn('Error fetching single note:', e);
    }
    const offlineHit = OfflineCacheService.getCachedNotes().find((n) => n.id === id);
    if (offlineHit) return offlineHit;
    const notes = getLocal<NoteItem[]>('notes', INITIAL_NOTES);
    return notes.find((n) => n.id === id) || null;
  }

  static async saveNote(note: NoteItem): Promise<void> {
    try {
      await setDoc(doc(db, 'notes', note.id), note);
    } catch (e) {
      console.warn('Error saving note in Firestore:', e);
    }
    const current = getLocal<NoteItem[]>('notes', INITIAL_NOTES);
    const index = current.findIndex((n) => n.id === note.id);
    if (index >= 0) {
      current[index] = note;
    } else {
      current.unshift(note);
    }
    setLocal('notes', current);
  }

  static async deleteNote(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'notes', id));
    } catch (e) {
      console.warn('Error deleting note in Firestore:', e);
    }
    const current = getLocal<NoteItem[]>('notes', INITIAL_NOTES).filter((n) => n.id !== id);
    setLocal('notes', current);
  }

  static async incrementNoteViews(id: string): Promise<void> {
    try {
      const note = await this.getNoteById(id);
      if (note) {
        note.views = (note.views || 0) + 1;
        await this.saveNote(note);
      }
    } catch (e) {
      console.warn('Error incrementing views:', e);
    }
  }

  static async upvoteNote(id: string): Promise<number> {
    const note = await this.getNoteById(id);
    if (note) {
      note.upvotes = (note.upvotes || 0) + 1;
      await this.saveNote(note);
      return note.upvotes;
    }
    return 0;
  }

  static async togglePublishNote(id: string): Promise<boolean> {
    const note = await this.getNoteById(id);
    if (note) {
      note.isPublished = !note.isPublished;
      await this.saveNote(note);
      return !!note.isPublished;
    }
    return false;
  }

  static async toggleFeatureNote(id: string): Promise<boolean> {
    const note = await this.getNoteById(id);
    if (note) {
      note.isFeatured = !note.isFeatured;
      await this.saveNote(note);
      return !!note.isFeatured;
    }
    return false;
  }

  static async getRelatedNotes(noteId: string, subjectId: string, limitCount = 3): Promise<NoteItem[]> {
    const allNotes = await this.getNotes();
    return allNotes
      .filter((n) => n.id !== noteId && n.isPublished !== false && n.subjectId === subjectId)
      .slice(0, limitCount);
  }

  // --- MCQS ---
  static async getMCQs(): Promise<MCQItem[]> {
    try {
      const snap = await withTimeout(getDocs(collection(db, 'mcqs')), 2000, null);
      if (snap && !snap.empty) {
        const list = snap.docs.map((d) => d.data() as MCQItem);
        setLocal('mcqs', list);
        return list;
      }
    } catch (e) {
      console.warn('Error fetching MCQs:', e);
    }
    return getLocal<MCQItem[]>('mcqs', INITIAL_MCQS);
  }

  static async getMCQById(id: string): Promise<MCQItem | null> {
    const all = await this.getMCQs();
    return all.find((m) => m.id === id) || null;
  }

  static async saveMCQ(mcq: MCQItem): Promise<void> {
    try {
      await setDoc(doc(db, 'mcqs', mcq.id), mcq);
    } catch (e) {
      console.warn('Error saving MCQ:', e);
    }
    const current = getLocal<MCQItem[]>('mcqs', INITIAL_MCQS);
    const index = current.findIndex((m) => m.id === mcq.id);
    if (index >= 0) current[index] = mcq;
    else current.unshift(mcq);
    setLocal('mcqs', current);
  }

  static async deleteMCQ(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'mcqs', id));
    } catch (e) {
      console.warn('Error deleting MCQ:', e);
    }
    const current = getLocal<MCQItem[]>('mcqs', INITIAL_MCQS).filter((m) => m.id !== id);
    setLocal('mcqs', current);
  }

  static async togglePublishMCQ(id: string): Promise<boolean> {
    const mcq = await this.getMCQById(id);
    if (mcq) {
      mcq.isPublished = !mcq.isPublished;
      await this.saveMCQ(mcq);
      return !!mcq.isPublished;
    }
    return false;
  }

  static async toggleDailyMCQ(id: string): Promise<boolean> {
    const all = await this.getMCQs();
    const mcq = all.find((m) => m.id === id);
    if (mcq) {
      // If making this one daily, unset others if needed
      const willBeDaily = !mcq.isDaily;
      if (willBeDaily) {
        for (const item of all) {
          if (item.isDaily && item.id !== id) {
            item.isDaily = false;
            await this.saveMCQ(item);
          }
        }
      }
      mcq.isDaily = willBeDaily;
      await this.saveMCQ(mcq);
      return willBeDaily;
    }
    return false;
  }

  // --- MCQ ATTEMPTS / TEST RESULTS ---
  static async getMCQAttempts(userId: string): Promise<MCQAttempt[]> {
    try {
      const q = query(collection(db, 'mcq_attempts'), where('userId', '==', userId));
      const snap = await withTimeout(getDocs(q), 2000, null);
      if (snap && !snap.empty) {
        const list = snap.docs.map((d) => d.data() as MCQAttempt);
        setLocal(`mcq_attempts_${userId}`, list);
        return list;
      }
    } catch {
      // ignore
    }
    const fallback = getLocal<MCQAttempt[]>('mcq_attempts', INITIAL_MCQ_ATTEMPTS);
    return fallback.filter((a) => a.userId === userId || userId === 'demo-user-123');
  }

  static async saveMCQAttempt(attempt: MCQAttempt): Promise<void> {
    try {
      await setDoc(doc(db, 'mcq_attempts', attempt.id), attempt);
    } catch {
      // ignore
    }
    const all = getLocal<MCQAttempt[]>('mcq_attempts', INITIAL_MCQ_ATTEMPTS);
    all.unshift(attempt);
    setLocal('mcq_attempts', all);
    setLocal(`mcq_attempts_${attempt.userId}`, all.filter((a) => a.userId === attempt.userId));
  }

  static async getMCQAttemptById(id: string): Promise<MCQAttempt | null> {
    const all = getLocal<MCQAttempt[]>('mcq_attempts', INITIAL_MCQ_ATTEMPTS);
    return all.find((a) => a.id === id) || null;
  }

  // --- DRUGS ---
  static async getDrugs(): Promise<DrugMonograph[]> {
    try {
      const snap = await withTimeout(getDocs(collection(db, 'drugs')), 2000, null);
      if (snap && !snap.empty) {
        const list = snap.docs.map((d) => d.data() as DrugMonograph);
        setLocal('drugs', list);
        return list;
      }
    } catch (e) {
      console.warn('Error fetching Drugs:', e);
    }
    return getLocal<DrugMonograph[]>('drugs', INITIAL_DRUGS);
  }

  static async saveDrug(drug: DrugMonograph): Promise<void> {
    try {
      await setDoc(doc(db, 'drugs', drug.id), drug);
    } catch (e) {
      console.warn('Error saving drug:', e);
    }
    const current = getLocal<DrugMonograph[]>('drugs', INITIAL_DRUGS);
    const index = current.findIndex((d) => d.id === drug.id);
    if (index >= 0) current[index] = drug;
    else current.unshift(drug);
    setLocal('drugs', current);
  }

  static async deleteDrug(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'drugs', id));
    } catch (e) {
      console.warn('Error deleting drug:', e);
    }
    const current = getLocal<DrugMonograph[]>('drugs', INITIAL_DRUGS).filter((d) => d.id !== id);
    setLocal('drugs', current);
  }

  // --- CHEMICAL & PHARMACEUTICAL COMPOUNDS ---
  static async getCompounds(filters?: {
    query?: string;
    chemicalClass?: string;
    excipientOrApiStatus?: 'API' | 'Excipient' | 'Both';
    dataStatus?: 'Verified' | 'Provisional' | 'Under Review';
    sortBy?: 'preferredName' | 'molecularWeight' | 'views' | 'lastVerifiedDate';
    sortOrder?: 'asc' | 'desc';
    limitCount?: number;
  }): Promise<ChemicalCompound[]> {
    let list: ChemicalCompound[] = [];
    try {
      const snap = await withTimeout(getDocs(collection(db, 'compounds')), 2000, null);
      if (snap && !snap.empty) {
        list = snap.docs.map((d) => d.data() as ChemicalCompound);
        setLocal('compounds', list);
      } else {
        list = getLocal<ChemicalCompound[]>('compounds', INITIAL_COMPOUNDS);
      }
    } catch (e) {
      console.warn('Error fetching Compounds, using cache:', e);
      list = getLocal<ChemicalCompound[]>('compounds', INITIAL_COMPOUNDS);
    }

    if (filters) {
      const { query: q, chemicalClass, excipientOrApiStatus, dataStatus, sortBy = 'preferredName', sortOrder = 'asc', limitCount } = filters;

      if (q && q.trim()) {
        const queryLower = q.trim().toLowerCase();
        list = list.filter((comp) => {
          return (
            comp.preferredName.toLowerCase().includes(queryLower) ||
            comp.iupacName.toLowerCase().includes(queryLower) ||
            (comp.synonyms && comp.synonyms.some((s) => s.toLowerCase().includes(queryLower))) ||
            (comp.casNumber && comp.casNumber.toLowerCase().includes(queryLower)) ||
            (comp.molecularFormula && comp.molecularFormula.toLowerCase().includes(queryLower)) ||
            (comp.smiles && comp.smiles.toLowerCase().includes(queryLower)) ||
            (comp.canonicalSmiles && comp.canonicalSmiles.toLowerCase().includes(queryLower)) ||
            (comp.inchi && comp.inchi.toLowerCase().includes(queryLower)) ||
            (comp.inchiKey && comp.inchiKey.toLowerCase().includes(queryLower)) ||
            (comp.chemicalClass && comp.chemicalClass.toLowerCase().includes(queryLower)) ||
            (comp.subclass && comp.subclass.toLowerCase().includes(queryLower)) ||
            (comp.pharmacologicalClass && comp.pharmacologicalClass.toLowerCase().includes(queryLower)) ||
            (comp.therapeuticClass && comp.therapeuticClass.toLowerCase().includes(queryLower)) ||
            (comp.associatedMedicineNames && comp.associatedMedicineNames.some((m) => m.toLowerCase().includes(queryLower)))
          );
        });
      }

      if (chemicalClass && chemicalClass !== 'all') {
        list = list.filter((comp) => comp.chemicalClass.toLowerCase().includes(chemicalClass.toLowerCase()));
      }

      if (excipientOrApiStatus && excipientOrApiStatus !== ('all' as any)) {
        list = list.filter((comp) => comp.excipientOrApiStatus === excipientOrApiStatus);
      }

      if (dataStatus && dataStatus !== ('all' as any)) {
        list = list.filter((comp) => comp.dataStatus === dataStatus);
      }

      // Sorting
      list.sort((a, b) => {
        let valA: any = a[sortBy] ?? '';
        let valB: any = b[sortBy] ?? '';

        if (typeof valA === 'string') valA = valA.toLowerCase();
        if (typeof valB === 'string') valB = valB.toLowerCase();

        if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
        if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });

      if (limitCount && limitCount > 0) {
        list = list.slice(0, limitCount);
      }
    }

    return list;
  }

  static async getCompoundById(id: string): Promise<ChemicalCompound | null> {
    try {
      const snap = await withTimeout(getDoc(doc(db, 'compounds', id)), 2000, null);
      if (snap && snap.exists()) {
        return snap.data() as ChemicalCompound;
      }
    } catch (e) {
      console.warn('Error fetching compound by id:', e);
    }
    const current = getLocal<ChemicalCompound[]>('compounds', INITIAL_COMPOUNDS);
    return current.find((c) => c.id === id) || null;
  }

  static async saveCompound(compound: ChemicalCompound): Promise<void> {
    try {
      await setDoc(doc(db, 'compounds', compound.id), compound);
    } catch (e) {
      console.warn('Error saving compound to firestore:', e);
    }
    const current = getLocal<ChemicalCompound[]>('compounds', INITIAL_COMPOUNDS);
    const index = current.findIndex((c) => c.id === compound.id);
    if (index >= 0) current[index] = compound;
    else current.unshift(compound);
    setLocal('compounds', current);
  }

  static async deleteCompound(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'compounds', id));
    } catch (e) {
      console.warn('Error deleting compound from firestore:', e);
    }
    const current = getLocal<ChemicalCompound[]>('compounds', INITIAL_COMPOUNDS).filter((c) => c.id !== id);
    setLocal('compounds', current);
  }

  static async incrementCompoundViews(id: string): Promise<void> {
    const current = getLocal<ChemicalCompound[]>('compounds', INITIAL_COMPOUNDS);
    const comp = current.find((c) => c.id === id);
    if (comp) {
      comp.views = (comp.views || 0) + 1;
      setLocal('compounds', current);
      try {
        await updateDoc(doc(db, 'compounds', id), { views: comp.views });
      } catch {}
    }
  }

  // --- MEDICINE DATABASE ---
  static async getMedicines(filters?: {
    query?: string;
    drugClass?: string;
    therapeuticClass?: string;
    prescriptionStatus?: 'Rx Only' | 'OTC' | 'Controlled Substance' | 'Behind-the-Counter' | 'Complementary';
    dosageRoute?: string;
    dataStatus?: 'Verified' | 'Provisional' | 'Under Review';
    sortBy?: 'genericName' | 'views' | 'initialApprovalYear' | 'lastVerifiedDate';
    sortOrder?: 'asc' | 'desc';
    limitCount?: number;
  }): Promise<MedicineProduct[]> {
    let list: MedicineProduct[] = [];
    try {
      const snap = await withTimeout(getDocs(collection(db, 'medicines')), 2000, null);
      if (snap && !snap.empty) {
        list = snap.docs.map((d) => d.data() as MedicineProduct);
      } else {
        list = getLocal<MedicineProduct[]>('medicines', INITIAL_MEDICINES);
      }
    } catch (e) {
      console.warn('Error fetching Medicines, using cache:', e);
      list = getLocal<MedicineProduct[]>('medicines', INITIAL_MEDICINES);
    }

    // Auto-merge newly added INITIAL_MEDICINES into local list if missing
    const existingIds = new Set(list.map((m) => m.id));
    let hasNewEntries = false;
    for (const initMed of INITIAL_MEDICINES) {
      if (!existingIds.has(initMed.id)) {
        list.push(initMed);
        existingIds.add(initMed.id);
        hasNewEntries = true;
      }
    }
    if (hasNewEntries || list.length < INITIAL_MEDICINES.length) {
      setLocal('medicines', list);
    }

    if (filters) {
      const { query: q, drugClass, therapeuticClass, prescriptionStatus, dosageRoute, dataStatus, sortBy = 'genericName', sortOrder = 'asc', limitCount } = filters;

      if (q && q.trim()) {
        const queryLower = q.trim().toLowerCase();
        list = list.filter((med) => {
          return (
            med.genericName.toLowerCase().includes(queryLower) ||
            (med.brandNames && med.brandNames.some((b) => b.toLowerCase().includes(queryLower))) ||
            (med.activeIngredients && med.activeIngredients.some((a) => a.compoundName.toLowerCase().includes(queryLower))) ||
            (med.drugClass && med.drugClass.toLowerCase().includes(queryLower)) ||
            (med.therapeuticClass && med.therapeuticClass.toLowerCase().includes(queryLower)) ||
            (med.atcCode && med.atcCode.toLowerCase().includes(queryLower)) ||
            (med.manufacturers && med.manufacturers.some((m) => m.toLowerCase().includes(queryLower))) ||
            (med.approvedIndications && med.approvedIndications.some((ind) => ind.toLowerCase().includes(queryLower)))
          );
        });
      }

      if (drugClass && drugClass !== 'all') {
        list = list.filter((med) => med.drugClass.toLowerCase().includes(drugClass.toLowerCase()));
      }

      if (therapeuticClass && therapeuticClass !== 'all') {
        list = list.filter((med) => med.therapeuticClass.toLowerCase().includes(therapeuticClass.toLowerCase()));
      }

      if (prescriptionStatus && prescriptionStatus !== ('all' as any)) {
        list = list.filter((med) => med.prescriptionStatus === prescriptionStatus);
      }

      if (dosageRoute && dosageRoute !== 'all') {
        list = list.filter((med) => med.routesOfAdministration && med.routesOfAdministration.some((r) => r.toLowerCase().includes(dosageRoute.toLowerCase())));
      }

      if (dataStatus && dataStatus !== ('all' as any)) {
        list = list.filter((med) => med.dataStatus === dataStatus);
      }

      // Sorting
      list.sort((a, b) => {
        let valA: any = a[sortBy] ?? '';
        let valB: any = b[sortBy] ?? '';

        if (typeof valA === 'string') valA = valA.toLowerCase();
        if (typeof valB === 'string') valB = valB.toLowerCase();

        if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
        if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });

      if (limitCount && limitCount > 0) {
        list = list.slice(0, limitCount);
      }
    }

    return list;
  }

  static async getMedicineById(id: string): Promise<MedicineProduct | null> {
    try {
      const snap = await withTimeout(getDoc(doc(db, 'medicines', id)), 2000, null);
      if (snap && snap.exists()) {
        return snap.data() as MedicineProduct;
      }
    } catch (e) {
      console.warn('Error fetching medicine by id:', e);
    }
    const current = getLocal<MedicineProduct[]>('medicines', INITIAL_MEDICINES);
    return current.find((m) => m.id === id) || null;
  }

  static async getMedicinesByCompoundId(compoundId: string): Promise<MedicineProduct[]> {
    const all = await this.getMedicines();
    return all.filter((med) =>
      (med.associatedCompoundIds && med.associatedCompoundIds.includes(compoundId)) ||
      (med.activeIngredients && med.activeIngredients.some((a) => a.compoundId === compoundId))
    );
  }

  static async saveMedicine(medicine: MedicineProduct): Promise<void> {
    try {
      await setDoc(doc(db, 'medicines', medicine.id), medicine);
    } catch (e) {
      console.warn('Error saving medicine to firestore:', e);
    }
    const current = getLocal<MedicineProduct[]>('medicines', INITIAL_MEDICINES);
    const index = current.findIndex((m) => m.id === medicine.id);
    if (index >= 0) current[index] = medicine;
    else current.unshift(medicine);
    setLocal('medicines', current);
  }

  static async addMedicine(medicine: MedicineProduct): Promise<void> {
    return this.saveMedicine(medicine);
  }

  static async updateMedicine(medicine: MedicineProduct): Promise<void> {
    return this.saveMedicine(medicine);
  }

  static async deleteMedicine(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'medicines', id));
    } catch (e) {
      console.warn('Error deleting medicine from firestore:', e);
    }
    const current = getLocal<MedicineProduct[]>('medicines', INITIAL_MEDICINES).filter((m) => m.id !== id);
    setLocal('medicines', current);
  }

  static async incrementMedicineViews(id: string): Promise<void> {
    const current = getLocal<MedicineProduct[]>('medicines', INITIAL_MEDICINES);
    const med = current.find((m) => m.id === id);
    if (med) {
      med.views = (med.views || 0) + 1;
      setLocal('medicines', current);
      try {
        await updateDoc(doc(db, 'medicines', id), { views: med.views });
      } catch {}
    }
  }

  // --- NEWS ---
  static async getNews(): Promise<PharmaNewsItem[]> {
    try {
      const snap = await withTimeout(getDocs(collection(db, 'news')), 2000, null);
      if (snap && !snap.empty) {
        const list = snap.docs.map((d) => d.data() as PharmaNewsItem);
        setLocal('news', list);
        return list;
      }
    } catch (e) {
      console.warn('Error fetching news:', e);
    }
    return getLocal<PharmaNewsItem[]>('news', INITIAL_NEWS);
  }

  static async saveNews(news: PharmaNewsItem): Promise<void> {
    try {
      await setDoc(doc(db, 'news', news.id), news);
    } catch (e) {
      console.warn('Error saving news:', e);
    }
    const current = getLocal<PharmaNewsItem[]>('news', INITIAL_NEWS);
    const index = current.findIndex((n) => n.id === news.id);
    if (index >= 0) current[index] = news;
    else current.unshift(news);
    setLocal('news', current);
  }

  static async deleteNews(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'news', id));
    } catch (e) {
      console.warn('Error deleting news:', e);
    }
    const current = getLocal<PharmaNewsItem[]>('news', INITIAL_NEWS).filter((n) => n.id !== id);
    setLocal('news', current);
  }

  // --- RESEARCH ---
  static async getResearch(): Promise<ResearchItem[]> {
    try {
      const snap = await withTimeout(getDocs(collection(db, 'research')), 2000, null);
      if (snap && !snap.empty) {
        const list = snap.docs.map((d) => d.data() as ResearchItem);
        setLocal('research', list);
        return list;
      }
    } catch (e) {
      console.warn('Error fetching research:', e);
    }
    return getLocal<ResearchItem[]>('research', INITIAL_RESEARCH);
  }

  static async getResearchById(id: string): Promise<ResearchItem | null> {
    const list = await this.getResearch();
    return list.find((r) => r.id === id) || null;
  }

  static async saveResearch(item: ResearchItem): Promise<void> {
    try {
      await setDoc(doc(db, 'research', item.id), item);
    } catch (e) {
      console.warn('Error saving research:', e);
    }
    const current = getLocal<ResearchItem[]>('research', INITIAL_RESEARCH);
    const index = current.findIndex((r) => r.id === item.id);
    if (index >= 0) current[index] = item;
    else current.unshift(item);
    setLocal('research', current);
  }

  static async addResearch(item: ResearchItem): Promise<void> {
    return this.saveResearch(item);
  }

  static async updateResearch(item: ResearchItem): Promise<void> {
    return this.saveResearch(item);
  }

  static async incrementResearchViews(id: string): Promise<void> {
    const current = getLocal<ResearchItem[]>('research', INITIAL_RESEARCH);
    const item = current.find((r) => r.id === id);
    if (item) {
      item.views = (item.views || 0) + 1;
      try {
        await updateDoc(doc(db, 'research', id), { views: item.views });
      } catch {
        // ignore
      }
      setLocal('research', current);
    }
  }

  static async deleteResearch(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'research', id));
    } catch (e) {
      console.warn('Error deleting research:', e);
    }
    const current = getLocal<ResearchItem[]>('research', INITIAL_RESEARCH).filter((r) => r.id !== id);
    setLocal('research', current);
  }

  // --- Q&A (QUESTIONS & ANSWERS) ---
  static async getQuestions(): Promise<QuestionItem[]> {
    try {
      const snap = await withTimeout(getDocs(collection(db, 'questions')), 2000, null);
      if (snap && !snap.empty) {
        const list = snap.docs.map((d) => d.data() as QuestionItem);
        setLocal('questions', list);
        return list;
      }
    } catch (e) {
      console.warn('Error fetching questions:', e);
    }
    return getLocal<QuestionItem[]>('questions', INITIAL_QUESTIONS);
  }

  static async getQuestionById(id: string): Promise<QuestionItem | null> {
    const list = await this.getQuestions();
    return list.find((q) => q.id === id) || null;
  }

  static async getAnswersForQuestion(questionId: string): Promise<AnswerItem[]> {
    try {
      const q = query(collection(db, 'answers'), where('questionId', '==', questionId));
      const snap = await withTimeout(getDocs(q), 2000, null);
      if (snap && !snap.empty) {
        return snap.docs.map((d) => d.data() as AnswerItem);
      }
    } catch (e) {
      console.warn('Error fetching answers:', e);
    }
    const all = getLocal<AnswerItem[]>('answers', INITIAL_ANSWERS);
    return all.filter((a) => a.questionId === questionId);
  }

  static async addQuestion(question: QuestionItem): Promise<void> {
    try {
      await setDoc(doc(db, 'questions', question.id), question);
    } catch (e) {
      console.warn('Error adding question to Firestore:', e);
    }
    const current = getLocal<QuestionItem[]>('questions', INITIAL_QUESTIONS);
    current.unshift(question);
    setLocal('questions', current);
  }

  static async updateQuestion(question: QuestionItem): Promise<void> {
    try {
      await setDoc(doc(db, 'questions', question.id), question);
    } catch {
      // ignore
    }
    const current = getLocal<QuestionItem[]>('questions', INITIAL_QUESTIONS);
    const idx = current.findIndex((q) => q.id === question.id);
    if (idx >= 0) current[idx] = question;
    setLocal('questions', current);
  }

  static async addAnswer(answer: AnswerItem): Promise<void> {
    try {
      await setDoc(doc(db, 'answers', answer.id), answer);
    } catch (e) {
      console.warn('Error adding answer to Firestore:', e);
    }
    const all = getLocal<AnswerItem[]>('answers', INITIAL_ANSWERS);
    all.push(answer);
    setLocal('answers', all);

    // Update question answers count
    const questions = await this.getQuestions();
    const qIndex = questions.findIndex((q) => q.id === answer.questionId);
    if (qIndex >= 0) {
      questions[qIndex].answersCount = (questions[qIndex].answersCount || 0) + 1;
      questions[qIndex].isAnswered = true;
      try {
        await updateDoc(doc(db, 'questions', questions[qIndex].id), {
          answersCount: questions[qIndex].answersCount,
          isAnswered: true,
        });
      } catch {
        // ignore
      }
      setLocal('questions', questions);
    }
  }

  static async updateAnswer(answer: AnswerItem): Promise<void> {
    try {
      await setDoc(doc(db, 'answers', answer.id), answer);
    } catch {
      // ignore
    }
    const all = getLocal<AnswerItem[]>('answers', INITIAL_ANSWERS);
    const idx = all.findIndex((a) => a.id === answer.id);
    if (idx >= 0) all[idx] = answer;
    setLocal('answers', all);
  }

  static async deleteAnswer(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'answers', id));
    } catch {
      // ignore
    }
    const all = getLocal<AnswerItem[]>('answers', INITIAL_ANSWERS);
    const target = all.find((a) => a.id === id);
    const filtered = all.filter((a) => a.id !== id);
    setLocal('answers', filtered);

    if (target) {
      const questions = await this.getQuestions();
      const q = questions.find((item) => item.id === target.questionId);
      if (q) {
        q.answersCount = Math.max(0, (q.answersCount || 1) - 1);
        if (q.answersCount === 0) q.isAnswered = false;
        await this.updateQuestion(q);
      }
    }
  }

  static async verifyAnswer(ansId: string, isVerified: boolean, verifiedBy = 'Faculty Lead'): Promise<void> {
    const all = getLocal<AnswerItem[]>('answers', INITIAL_ANSWERS);
    const ans = all.find((a) => a.id === ansId);
    if (ans) {
      ans.isVerified = isVerified;
      ans.verifiedBy = isVerified ? verifiedBy : undefined;
      ans.verifiedAt = isVerified ? new Date().toISOString() : undefined;
      try {
        await setDoc(doc(db, 'answers', ansId), ans);
      } catch {
        // ignore
      }
      setLocal('answers', all);
    }
  }

  static async acceptAnswer(ansId: string, questionId: string): Promise<void> {
    const all = getLocal<AnswerItem[]>('answers', INITIAL_ANSWERS);
    // Unaccept all other answers for this question
    for (const a of all) {
      if (a.questionId === questionId) {
        a.isAccepted = a.id === ansId ? !a.isAccepted : false;
        try {
          await setDoc(doc(db, 'answers', a.id), a);
        } catch {
          // ignore
        }
      }
    }
    setLocal('answers', all);

    const questions = await this.getQuestions();
    const q = questions.find((item) => item.id === questionId);
    if (q) {
      const anyAccepted = all.some((a) => a.questionId === questionId && a.isAccepted);
      q.isSolved = anyAccepted;
      await this.updateQuestion(q);
    }
  }

  static async upvoteQuestion(id: string): Promise<number> {
    const questions = await this.getQuestions();
    const q = questions.find((item) => item.id === id);
    if (q) {
      q.upvotes = (q.upvotes || 0) + 1;
      try {
        await setDoc(doc(db, 'questions', id), q);
      } catch {
        // ignore
      }
      setLocal('questions', questions);
      return q.upvotes;
    }
    return 0;
  }

  static async upvoteAnswer(id: string): Promise<number> {
    const all = getLocal<AnswerItem[]>('answers', INITIAL_ANSWERS);
    const ans = all.find((a) => a.id === id);
    if (ans) {
      ans.upvotes = (ans.upvotes || 0) + 1;
      try {
        await setDoc(doc(db, 'answers', id), ans);
      } catch {
        // ignore
      }
      setLocal('answers', all);
      return ans.upvotes;
    }
    return 0;
  }

  static async deleteQuestion(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'questions', id));
    } catch {
      // ignore
    }
    const current = getLocal<QuestionItem[]>('questions', INITIAL_QUESTIONS).filter((q) => q.id !== id);
    setLocal('questions', current);
  }

  static async saveQuestion(question: QuestionItem): Promise<void> {
    return this.updateQuestion(question);
  }

  // --- CRUD HELPERS FOR ADMIN CONTENT MANAGER ---
  static async addNote(note: NoteItem): Promise<void> {
    return this.saveNote(note);
  }
  static async updateNote(note: NoteItem): Promise<void> {
    return this.saveNote(note);
  }
  static async addMCQ(mcq: MCQItem): Promise<void> {
    return this.saveMCQ(mcq);
  }
  static async updateMCQ(mcq: MCQItem): Promise<void> {
    return this.saveMCQ(mcq);
  }
  static async addNews(news: PharmaNewsItem): Promise<void> {
    return this.saveNews(news);
  }
  static async updateNews(news: PharmaNewsItem): Promise<void> {
    return this.saveNews(news);
  }
  static async addDrug(d: DrugMonograph): Promise<void> {
    return this.saveDrug(d);
  }
  static async updateDrug(d: DrugMonograph): Promise<void> {
    return this.saveDrug(d);
  }

  // --- REPORTS ---
  static async getReports(): Promise<ReportItem[]> {
    try {
      const snap = await withTimeout(getDocs(collection(db, 'reports')), 2000, null);
      if (snap && !snap.empty) {
        const list = snap.docs.map((d) => d.data() as ReportItem);
        setLocal('reports', list);
        return list;
      }
    } catch {
      // fallback
    }
    return getLocal<ReportItem[]>('reports', INITIAL_REPORTS);
  }

  static async addReport(report: ReportItem): Promise<void> {
    try {
      await setDoc(doc(db, 'reports', report.id), report);
    } catch {
      // ignore
    }
    const current = getLocal<ReportItem[]>('reports', INITIAL_REPORTS);
    current.unshift(report);
    setLocal('reports', current);
  }

  static async updateReportStatus(
    id: string,
    status: ReportStatus,
    moderatorNotes?: string,
    resolvedBy?: string
  ): Promise<void> {
    const updatePayload: Partial<ReportItem> = {
      status,
      moderatorNotes,
      resolvedBy,
      resolvedAt: new Date().toISOString(),
    };
    try {
      await updateDoc(doc(db, 'reports', id), updatePayload);
    } catch {
      // ignore
    }
    const current = getLocal<ReportItem[]>('reports', INITIAL_REPORTS);
    const item = current.find((r) => r.id === id);
    if (item) {
      item.status = status;
      if (moderatorNotes !== undefined) item.moderatorNotes = moderatorNotes;
      if (resolvedBy) item.resolvedBy = resolvedBy;
      item.resolvedAt = new Date().toISOString();
      setLocal('reports', current);
    }
  }

  static async deleteReport(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'reports', id));
    } catch {
      // ignore
    }
    const current = getLocal<ReportItem[]>('reports', INITIAL_REPORTS).filter((r) => r.id !== id);
    setLocal('reports', current);
  }

  static async deleteReportedContent(targetType: string, targetId: string): Promise<void> {
    if (targetType === 'note') await this.deleteNote(targetId);
    else if (targetType === 'mcq') await this.deleteMCQ(targetId);
    else if (targetType === 'question') await this.deleteQuestion(targetId);
    else if (targetType === 'answer') await this.deleteAnswer(targetId);
    else if (targetType === 'news') await this.deleteNews(targetId);
    else if (targetType === 'research') await this.deleteResearch(targetId);
    else if (targetType === 'drug') await this.deleteDrug(targetId);
    else if (targetType === 'compound') await this.deleteCompound(targetId);
    else if (targetType === 'medicine') await this.deleteMedicine(targetId);
  }

  // --- BOOKMARKS ---
  static async getBookmarks(userId: string): Promise<BookmarkItem[]> {
    try {
      const q = query(collection(db, 'bookmarks'), where('userId', '==', userId));
      const snap = await withTimeout(getDocs(q), 2000, null);
      if (snap && !snap.empty) {
        const list = snap.docs.map((d) => d.data() as BookmarkItem);
        list.sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999));
        setLocal(`bookmarks_${userId}`, list);
        return list;
      }
    } catch {
      // fallback
    }
    const local = getLocal<BookmarkItem[]>(`bookmarks_${userId}`, []);
    local.sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999));
    return local;
  }

  static async reorderBookmarks(userId: string, newBookmarks: BookmarkItem[]): Promise<void> {
    const ordered = newBookmarks.map((b, idx) => ({ ...b, order: idx }));
    setLocal(`bookmarks_${userId}`, ordered);
    try {
      const batchPromises = ordered.map((b) =>
        setDoc(doc(db, 'bookmarks', b.id), b, { merge: true }).catch(() => {})
      );
      await Promise.all(batchPromises);
    } catch (err) {
      console.warn('Failed to sync reordered bookmarks to Firestore:', err);
    }
  }

  static async toggleBookmark(bookmark: BookmarkItem): Promise<boolean> {
    const current = await this.getBookmarks(bookmark.userId);
    const existingIndex = current.findIndex(
      (b) => b.itemId === bookmark.itemId && b.itemType === bookmark.itemType
    );

    if (existingIndex >= 0) {
      const toRemove = current[existingIndex];
      try {
        await deleteDoc(doc(db, 'bookmarks', toRemove.id));
      } catch {
        // ignore
      }
      current.splice(existingIndex, 1);
      setLocal(`bookmarks_${bookmark.userId}`, current);
      return false; // Removed
    } else {
      try {
        await setDoc(doc(db, 'bookmarks', bookmark.id), bookmark);
      } catch {
        // ignore
      }
      current.unshift(bookmark);
      setLocal(`bookmarks_${bookmark.userId}`, current);
      return true; // Added
    }
  }

  // --- NOTIFICATIONS ---
  static async getNotifications(userId?: string): Promise<AppNotification[]> {
    try {
      const snap = await withTimeout(getDocs(collection(db, 'notifications')), 2000, null);
      if (snap && !snap.empty) {
        const list = snap.docs.map((d) => d.data() as AppNotification);
        setLocal('notifications', list);
        return list;
      }
    } catch {
      // ignore
    }
    return getLocal<AppNotification[]>('notifications', INITIAL_NOTIFICATIONS);
  }

  static async addNotification(notif: AppNotification): Promise<void> {
    try {
      await setDoc(doc(db, 'notifications', notif.id), notif);
    } catch {
      // ignore
    }
    const current = getLocal<AppNotification[]>('notifications', INITIAL_NOTIFICATIONS);
    current.unshift(notif);
    setLocal('notifications', current);
  }

  static async broadcastAnnouncement(
    titleOrObj:
      | string
      | {
          title: string;
          message: string;
          type: AppNotification['type'];
          targetAudience?: string;
          targetSubject?: string;
          link?: string;
        },
    message?: string,
    type?: AppNotification['type'],
    targetAudience?: string,
    targetSubject?: string,
    link?: string
  ): Promise<AppNotification> {
    let finalTitle = '';
    let finalMessage = '';
    let finalType: AppNotification['type'] = 'announcement';
    let finalAudience = 'all';
    let finalSubject: string | undefined;
    let finalLink = 'home';

    if (typeof titleOrObj === 'object') {
      finalTitle = titleOrObj.title;
      finalMessage = titleOrObj.message;
      finalType = titleOrObj.type;
      finalAudience = titleOrObj.targetAudience || 'all';
      finalSubject = titleOrObj.targetSubject;
      finalLink = titleOrObj.link || 'home';
    } else {
      finalTitle = titleOrObj;
      finalMessage = message || '';
      finalType = type || 'announcement';
      finalAudience = targetAudience || 'all';
      finalSubject = targetSubject;
      finalLink = link || 'home';
    }

    const newNotif: AppNotification = {
      id: `notif-${Date.now()}`,
      title: finalTitle,
      message: finalMessage,
      type: finalType,
      targetAudience: finalAudience,
      targetSubject: finalSubject,
      link: finalLink,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    await this.addNotification(newNotif);
    return newNotif;
  }

  static async markNotificationRead(id: string): Promise<void> {
    const current = getLocal<AppNotification[]>('notifications', INITIAL_NOTIFICATIONS);
    const item = current.find((n) => n.id === id);
    if (item) {
      item.isRead = true;
      item.readAt = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'notifications', id), { isRead: true, readAt: item.readAt });
      } catch {
        // ignore
      }
      setLocal('notifications', current);
    }
  }

  static async markAllNotificationsRead(): Promise<void> {
    const current = getLocal<AppNotification[]>('notifications', INITIAL_NOTIFICATIONS);
    current.forEach((n) => {
      n.isRead = true;
      n.readAt = new Date().toISOString();
    });
    setLocal('notifications', current);
  }

  static async deleteNotification(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'notifications', id));
    } catch {
      // ignore
    }
    const current = getLocal<AppNotification[]>('notifications', INITIAL_NOTIFICATIONS).filter((n) => n.id !== id);
    setLocal('notifications', current);
  }

  static async clearAllNotifications(): Promise<void> {
    setLocal('notifications', []);
  }

  // --- SUBMISSIONS (COMMUNITY CONTRIBUTIONS & WORKFLOW) ---
  static async getSubmissions(): Promise<ContentSubmission[]> {
    try {
      const snap = await withTimeout(getDocs(collection(db, 'submissions')), 2000, null);
      if (snap && !snap.empty) {
        const list = snap.docs.map((d) => d.data() as ContentSubmission);
        setLocal('submissions', list);
        return list;
      }
    } catch {
      // fallback
    }
    return getLocal<ContentSubmission[]>('submissions', INITIAL_SUBMISSIONS);
  }

  static async addSubmission(submission: ContentSubmission): Promise<void> {
    try {
      await setDoc(doc(db, 'submissions', submission.id), submission);
    } catch {
      // ignore
    }
    const current = getLocal<ContentSubmission[]>('submissions', INITIAL_SUBMISSIONS);
    current.unshift(submission);
    setLocal('submissions', current);
  }

  static async updateSubmissionStatus(
    id: string,
    status: SubmissionStatus,
    adminNotes?: string,
    correctionNotes?: string,
    reviewedBy?: string
  ): Promise<void> {
    const updatePayload: Partial<ContentSubmission> = {
      status,
      adminNotes,
      correctionNotes,
      reviewedBy,
      reviewedAt: new Date().toISOString(),
    };
    try {
      await updateDoc(doc(db, 'submissions', id), updatePayload);
    } catch {
      // ignore
    }
    const current = getLocal<ContentSubmission[]>('submissions', INITIAL_SUBMISSIONS);
    const item = current.find((s) => s.id === id);
    if (item) {
      item.status = status;
      if (adminNotes !== undefined) item.adminNotes = adminNotes;
      if (correctionNotes !== undefined) item.correctionNotes = correctionNotes;
      if (reviewedBy) item.reviewedBy = reviewedBy;
      item.reviewedAt = new Date().toISOString();
      setLocal('submissions', current);
    }
  }

  static async deleteSubmission(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'submissions', id));
    } catch {
      // ignore
    }
    const current = getLocal<ContentSubmission[]>('submissions', INITIAL_SUBMISSIONS).filter((s) => s.id !== id);
    setLocal('submissions', current);
  }

  // Publish a verified submission directly into the live content collections
  static async publishSubmissionToLive(sub: ContentSubmission): Promise<string> {
    const generatedId = `${sub.contentType}-${Date.now()}`;
    const now = new Date().toISOString();

    if (sub.contentType === 'note') {
      const newNote: NoteItem = {
        id: generatedId,
        title: sub.title,
        shortDescription: sub.summary || sub.title,
        summary: sub.summary || sub.title,
        subjectId: sub.subjectId,
        topic: sub.topic || 'General Pharmaceutical Science',
        course: 'B.Pharm',
        semester: 'Semester 5',
        level: 'Undergraduate',
        author: {
          uid: sub.userId,
          name: sub.userName,
          role: sub.userRole || 'contributor',
          institution: 'RxScholar Contributor',
        },
        tags: sub.tags || [sub.subjectId, 'community-submission'],
        keyTakeaways: ['Peer-reviewed community contribution', 'Standard pharmaceutical curriculum alignment'],
        content: sub.content,
        readingTimeMinutes: Math.max(3, Math.round(sub.content.length / 500)),
        views: 1,
        upvotes: 0,
        isFeatured: false,
        isPublished: true,
        createdAt: now,
      };
      await this.saveNote(newNote);
    } else if (sub.contentType === 'mcq') {
      const newMcq: MCQItem = {
        id: generatedId,
        subjectId: sub.subjectId,
        topic: sub.topic || 'Clinical Pharmacology',
        difficulty: sub.difficulty || 'Medium',
        question: sub.content,
        options: sub.options || [
          { id: 'a', text: 'Option A' },
          { id: 'b', text: 'Option B' },
          { id: 'c', text: 'Option C' },
          { id: 'd', text: 'Option D' },
        ],
        correctOptionId: sub.correctOptionId || 'a',
        explanation: sub.explanation || 'Refer to standard pharmaceutical reference.',
        reference: sub.referenceOrSource || 'RxScholar Academic Review Board',
        isPYQ: false,
        isDaily: false,
        isPublished: true,
        tags: sub.tags || [sub.subjectId],
        createdAt: now,
      };
      await this.saveMCQ(newMcq);
    } else if (sub.contentType === 'question') {
      const newQ: QuestionItem = {
        id: generatedId,
        subjectId: sub.subjectId,
        title: sub.title,
        body: sub.content,
        authorId: sub.userId,
        authorName: sub.userName,
        authorRole: (sub.userRole as any) || 'contributor',
        tags: sub.tags || [sub.subjectId],
        upvotes: 1,
        answersCount: 0,
        isAnswered: false,
        views: 1,
        createdAt: now,
      };
      await this.saveQuestion(newQ);
    } else if (sub.contentType === 'news') {
      const newNews: PharmaNewsItem = {
        id: generatedId,
        title: sub.title,
        summary: sub.summary || sub.title,
        content: sub.content,
        category: 'Pharmaceutical Industry',
        tags: sub.tags || ['news', sub.subjectId],
        author: sub.userName,
        publishedAt: now,
        source: sub.referenceOrSource || 'RxScholar Editorial',
        isPublished: true,
        views: 1,
      };
      await this.saveNews(newNews);
    } else if (sub.contentType === 'research') {
      const newRes: ResearchItem = {
        id: generatedId,
        title: sub.title,
        abstract: sub.content,
        researchSummary: sub.summary || sub.title,
        objective: sub.objective || `Investigate advanced clinical and formulation aspects of ${sub.title}.`,
        methodology: sub.methodology || 'Multi-center controlled observational and in vitro experimental assays.',
        keyFindings: sub.keyFindings && sub.keyFindings.length
          ? sub.keyFindings
          : ['Demonstrated high translational pharmacological potential', 'Validated mechanism in preclinical models'],
        results: sub.results || 'Achieved statistically significant improvements in primary outcome measures (p < 0.01).',
        conclusion: sub.conclusion || 'Provides a robust therapeutic rationale for expanded translational and clinical studies.',
        whyItMatters: sub.whyItMatters || 'Advances therapeutic delivery parameters, precision pharmacology, and clinical patient safety.',
        category: (sub.researchCategory as any) || 'Drug Delivery',
        subjectId: sub.subjectId,
        researchType: sub.researchType || 'Original Research',
        publicationDate: now.split('T')[0],
        publicationYear: new Date().getFullYear(),
        authors: sub.authors && sub.authors.length ? sub.authors : [sub.userName],
        journal: sub.journal || sub.referenceOrSource || 'Journal of Pharmaceutical Sciences',
        doi: sub.doi || undefined,
        sourceUrl: sub.sourceUrl || (sub.doi ? `https://doi.org/${sub.doi}` : undefined),
        tags: sub.tags && sub.tags.length ? sub.tags : [sub.subjectId, 'Research'],
        isOriginalRxScholar: false,
        isVerified: true,
        verifiedBy: sub.reviewedBy || 'RxScholar Faculty Board',
        verifiedAt: now,
        isPublished: true,
        views: 1,
      };
      await this.saveResearch(newRes);
    }

    // Update submission status to published
    await this.updateSubmissionStatus(sub.id, 'published', `Published live as ID ${generatedId}`);
    return generatedId;
  }

  // --- USER MANAGEMENT ---
  static async getUsers(): Promise<UserProfile[]> {
    try {
      const snap = await withTimeout(getDocs(collection(db, 'users')), 2000, null);
      if (snap && !snap.empty) {
        const list = snap.docs.map((d) => d.data() as UserProfile);
        setLocal('users', list);
        return list;
      }
    } catch {
      // fallback
    }
    return getLocal<UserProfile[]>('users', INITIAL_USERS);
  }

  static async getUserById(uid: string): Promise<UserProfile | null> {
    const users = await this.getUsers();
    return users.find((u) => u.uid === uid) || null;
  }

  static async saveUser(user: UserProfile): Promise<void> {
    try {
      await setDoc(doc(db, 'users', user.uid), user);
    } catch {
      // ignore
    }
    const current = getLocal<UserProfile[]>('users', INITIAL_USERS);
    const idx = current.findIndex((u) => u.uid === user.uid);
    if (idx >= 0) {
      current[idx] = user;
    } else {
      current.push(user);
    }
    setLocal('users', current);
  }

  static async updateUserRole(uid: string, newRole: UserRole): Promise<void> {
    try {
      await updateDoc(doc(db, 'users', uid), { role: newRole });
    } catch {
      // ignore
    }
    const current = getLocal<UserProfile[]>('users', INITIAL_USERS);
    const user = current.find((u) => u.uid === uid);
    if (user) {
      user.role = newRole;
      setLocal('users', current);
    }
  }

  static async toggleSuspendUser(uid: string, suspend: boolean): Promise<void> {
    const status = suspend ? 'suspended' : 'active';
    try {
      await updateDoc(doc(db, 'users', uid), { isSuspended: suspend, status });
    } catch {
      // ignore
    }
    const current = getLocal<UserProfile[]>('users', INITIAL_USERS);
    const user = current.find((u) => u.uid === uid);
    if (user) {
      user.isSuspended = suspend;
      user.status = status;
      setLocal('users', current);
    }
  }

  static async deleteUser(uid: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'users', uid));
    } catch {
      // ignore
    }
    const current = getLocal<UserProfile[]>('users', INITIAL_USERS).filter((u) => u.uid !== uid);
    setLocal('users', current);
  }

  // --- TAGS MANAGEMENT ---
  static async getTags(): Promise<TagItem[]> {
    try {
      const snap = await withTimeout(getDocs(collection(db, 'tags')), 2000, null);
      if (snap && !snap.empty) {
        const list = snap.docs.map((d) => d.data() as TagItem);
        setLocal('tags', list);
        return list;
      }
    } catch {
      // fallback
    }
    return getLocal<TagItem[]>('tags', INITIAL_TAGS);
  }

  static async addTag(tag: TagItem): Promise<void> {
    try {
      await setDoc(doc(db, 'tags', tag.id), tag);
    } catch {
      // ignore
    }
    const current = getLocal<TagItem[]>('tags', INITIAL_TAGS);
    current.unshift(tag);
    setLocal('tags', current);
  }

  static async deleteTag(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'tags', id));
    } catch {
      // ignore
    }
    const current = getLocal<TagItem[]>('tags', INITIAL_TAGS).filter((t) => t.id !== id);
    setLocal('tags', current);
  }

  // --- HOMEPAGE CONFIGURATION ---
  static async getHomepageConfig(): Promise<HomepageConfig> {
    try {
      const snap = await withTimeout(getDoc(doc(db, 'homepage_config', INITIAL_HOMEPAGE_CONFIG.id)), 2000, null);
      if (snap && snap.exists()) {
        const data = snap.data() as HomepageConfig;
        setLocal('homepage_config', data);
        return data;
      }
    } catch {
      // fallback
    }
    return getLocal<HomepageConfig>('homepage_config', INITIAL_HOMEPAGE_CONFIG);
  }

  static async saveHomepageConfig(config: HomepageConfig): Promise<void> {
    config.updatedAt = new Date().toISOString();
    try {
      await setDoc(doc(db, 'homepage_config', config.id), config);
    } catch {
      // ignore
    }
    setLocal('homepage_config', config);
  }

  // --- FLASHCARDS MANAGEMENT ---
  static async getFlashcards(): Promise<FlashcardItem[]> {
    try {
      const snap = await withTimeout(getDocs(collection(db, 'flashcards')), 2000, null);
      if (snap && !snap.empty) {
        const list = snap.docs.map((d) => d.data() as FlashcardItem);
        setLocal('flashcards', list);
        return list;
      }
    } catch {
      // fallback
    }
    return getLocal<FlashcardItem[]>('flashcards', INITIAL_FLASHCARDS);
  }

  static async getFlashcardDecks(): Promise<FlashcardDeck[]> {
    try {
      const snap = await withTimeout(getDocs(collection(db, 'flashcard_decks')), 2000, null);
      if (snap && !snap.empty) {
        const list = snap.docs.map((d) => d.data() as FlashcardDeck);
        setLocal('flashcard_decks', list);
        return list;
      }
    } catch {
      // fallback
    }
    return getLocal<FlashcardDeck[]>('flashcard_decks', INITIAL_FLASHCARD_DECKS);
  }

  static async addFlashcard(card: FlashcardItem): Promise<void> {
    try {
      await setDoc(doc(db, 'flashcards', card.id), card);
    } catch {
      // ignore
    }
    const current = getLocal<FlashcardItem[]>('flashcards', INITIAL_FLASHCARDS);
    current.unshift(card);
    setLocal('flashcards', current);
  }

  static async updateFlashcard(card: FlashcardItem): Promise<void> {
    try {
      await setDoc(doc(db, 'flashcards', card.id), card, { merge: true });
    } catch {
      // ignore
    }
    const current = getLocal<FlashcardItem[]>('flashcards', INITIAL_FLASHCARDS);
    const idx = current.findIndex((c) => c.id === card.id);
    if (idx !== -1) {
      current[idx] = card;
      setLocal('flashcards', current);
    }
  }

  static async recordFlashcardReview(
    cardId: string,
    confidence: FlashcardConfidence
  ): Promise<FlashcardItem | null> {
    const current = getLocal<FlashcardItem[]>('flashcards', INITIAL_FLASHCARDS);
    const card = current.find((c) => c.id === cardId);
    if (!card) return null;

    const srResult = SpacedRepetitionService.calculateNextReview(card, confidence);

    card.reviewCount = srResult.reviewCount;
    card.correctCount = srResult.correctCount;
    card.masteryLevel = srResult.masteryLevel;
    card.intervalDays = srResult.intervalDays;
    card.easeFactor = srResult.easeFactor;
    card.repetitions = srResult.repetitions;
    card.lastReviewedAt = new Date().toISOString();
    card.nextReviewDate = srResult.nextReviewDate;

    setLocal('flashcards', current);

    try {
      await updateDoc(doc(db, 'flashcards', card.id), {
        reviewCount: card.reviewCount,
        correctCount: card.correctCount,
        masteryLevel: card.masteryLevel,
        intervalDays: card.intervalDays,
        easeFactor: card.easeFactor,
        repetitions: card.repetitions,
        lastReviewedAt: card.lastReviewedAt,
        nextReviewDate: card.nextReviewDate,
      });
    } catch {
      // ignore
    }

    return card;
  }

  static async deleteFlashcard(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'flashcards', id));
    } catch {
      // ignore
    }
    const current = getLocal<FlashcardItem[]>('flashcards', INITIAL_FLASHCARDS).filter(
      (c) => c.id !== id
    );
    setLocal('flashcards', current);
  }

  // --- STUDY REMINDERS & INTERVALS ---
  static async getStudyReminders(userId?: string): Promise<StudyReminder[]> {
    try {
      const snap = await withTimeout(getDocs(collection(db, 'study_reminders')), 2000, null);
      if (snap && !snap.empty) {
        const list = snap.docs.map((d) => d.data() as StudyReminder);
        const filtered = userId ? list.filter((r) => !r.userId || r.userId === userId) : list;
        setLocal('study_reminders', list);
        return filtered;
      }
    } catch {
      // fallback
    }
    const current = getLocal<StudyReminder[]>('study_reminders', INITIAL_STUDY_REMINDERS);
    return userId ? current.filter((r) => !r.userId || r.userId === userId) : current;
  }

  static async addStudyReminder(reminder: StudyReminder): Promise<void> {
    try {
      await setDoc(doc(db, 'study_reminders', reminder.id), reminder);
    } catch {
      // ignore
    }
    const current = getLocal<StudyReminder[]>('study_reminders', INITIAL_STUDY_REMINDERS);
    current.unshift(reminder);
    setLocal('study_reminders', current);
  }

  static async updateStudyReminder(reminder: StudyReminder): Promise<void> {
    try {
      await setDoc(doc(db, 'study_reminders', reminder.id), reminder, { merge: true });
    } catch {
      // ignore
    }
    const current = getLocal<StudyReminder[]>('study_reminders', INITIAL_STUDY_REMINDERS);
    const idx = current.findIndex((r) => r.id === reminder.id);
    if (idx !== -1) {
      current[idx] = reminder;
      setLocal('study_reminders', current);
    }
  }

  static async toggleStudyReminder(id: string, active: boolean): Promise<void> {
    try {
      await updateDoc(doc(db, 'study_reminders', id), { isActive: active });
    } catch {
      // ignore
    }
    const current = getLocal<StudyReminder[]>('study_reminders', INITIAL_STUDY_REMINDERS);
    const item = current.find((r) => r.id === id);
    if (item) {
      item.isActive = active;
      setLocal('study_reminders', current);
    }
  }

  static async deleteStudyReminder(id: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'study_reminders', id));
    } catch {
      // ignore
    }
    const current = getLocal<StudyReminder[]>('study_reminders', INITIAL_STUDY_REMINDERS).filter(
      (r) => r.id !== id
    );
    setLocal('study_reminders', current);
  }
}

export const dbService = DbService;
