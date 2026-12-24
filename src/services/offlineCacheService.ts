import { NoteItem, MCQItem, DrugMonograph, ChemicalCompound, PharmaNewsItem, OfflineCacheStats } from '../types';

const OFFLINE_NOTES_KEY = 'rxscholar_offline_notes';
const OFFLINE_MCQS_KEY = 'rxscholar_offline_mcqs';
const OFFLINE_DRUGS_KEY = 'rxscholar_offline_drugs';
const OFFLINE_COMPOUNDS_KEY = 'rxscholar_offline_compounds';
const OFFLINE_NEWS_KEY = 'rxscholar_offline_news';
const OFFLINE_META_KEY = 'rxscholar_offline_meta';
const OFFLINE_CACHE_STORAGE_NAME = 'rxscholar-offline-notes-v1';
export const OFFLINE_CACHE_UPDATED_EVENT = 'rxscholar:offline-cache-updated';

interface OfflineMeta {
  lastCachedAt?: string;
  noteTimestamps?: Record<string, string>;
}

function readMeta(): OfflineMeta {
  try {
    const raw = localStorage.getItem(OFFLINE_META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeMeta(meta: OfflineMeta): void {
  try {
    localStorage.setItem(OFFLINE_META_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

function notifyCacheUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OFFLINE_CACHE_UPDATED_EVENT));
  }
}

export class OfflineCacheService {
  public static cacheAllContent(
    notes: NoteItem[],
    mcqs: MCQItem[],
    drugs: DrugMonograph[],
    compounds: ChemicalCompound[],
    news: PharmaNewsItem[]
  ): OfflineCacheStats {
    try {
      localStorage.setItem(OFFLINE_NOTES_KEY, JSON.stringify(notes));
      localStorage.setItem(OFFLINE_MCQS_KEY, JSON.stringify(mcqs));
      localStorage.setItem(OFFLINE_DRUGS_KEY, JSON.stringify(drugs));
      localStorage.setItem(OFFLINE_COMPOUNDS_KEY, JSON.stringify(compounds));
      localStorage.setItem(OFFLINE_NEWS_KEY, JSON.stringify(news));

      const now = new Date().toISOString();
      const prevMeta = readMeta();
      const noteTimestamps: Record<string, string> = { ...(prevMeta.noteTimestamps || {}) };
      notes.forEach((n) => {
        if (n?.id) noteTimestamps[n.id] = now;
      });
      writeMeta({
        lastCachedAt: now,
        noteTimestamps,
      });

      notifyCacheUpdated();
      return this.getCacheStats();
    } catch (err) {
      console.warn('Error saving offline cache:', err);
      return this.getCacheStats();
    }
  }

  public static async cacheSingleNote(
    note: NoteItem
  ): Promise<{ cachedAt: string; stats: OfflineCacheStats }> {
    const now = new Date().toISOString();
    try {
      const existing = this.getCachedNotes();
      const idx = existing.findIndex((n) => n.id === note.id);
      const updated = idx >= 0
        ? existing.map((n, i) => (i === idx ? note : n))
        : [note, ...existing];

      localStorage.setItem(OFFLINE_NOTES_KEY, JSON.stringify(updated));

      // Also sync into primary local notes fallback so DbService sees the latest copy immediately
      try {
        const primaryRaw = localStorage.getItem('rxscholar_notes');
        const primaryList: NoteItem[] = primaryRaw ? JSON.parse(primaryRaw) : [];
        if (Array.isArray(primaryList)) {
          const pIdx = primaryList.findIndex((n) => n.id === note.id);
          const nextPrimary = pIdx >= 0
            ? primaryList.map((n, i) => (i === pIdx ? note : n))
            : [note, ...primaryList];
          localStorage.setItem('rxscholar_notes', JSON.stringify(nextPrimary));
        }
      } catch {
        // ignore primary sync failure
      }

      const prevMeta = readMeta();
      writeMeta({
        ...prevMeta,
        lastCachedAt: now,
        noteTimestamps: {
          ...(prevMeta.noteTimestamps || {}),
          [note.id]: now,
        },
      });

      // Force-cache note payload (and optional cover image) into Cache Storage when available
      if (typeof window !== 'undefined' && 'caches' in window) {
        try {
          const cache = await window.caches.open(OFFLINE_CACHE_STORAGE_NAME);
          const payload = new Response(JSON.stringify({ note, cachedAt: now }), {
            headers: { 'Content-Type': 'application/json' },
          });
          await cache.put(`/offline-cache/notes/${encodeURIComponent(note.id)}`, payload);
          if (note.coverImage && note.coverImage.startsWith('http')) {
            await cache.add(note.coverImage).catch(() => {});
          }
        } catch {
          // Cache Storage may be unavailable in restricted contexts; localStorage cache still succeeded
        }
      }

      notifyCacheUpdated();
    } catch (err) {
      console.warn('Error force-caching note offline:', err);
    }

    return {
      cachedAt: now,
      stats: this.getCacheStats(),
    };
  }

  public static isNoteCached(noteId: string): boolean {
    if (!noteId) return false;
    return this.getCachedNotes().some((n) => n.id === noteId);
  }

  public static getNoteCachedAt(noteId: string): string | null {
    if (!noteId) return null;
    const meta = readMeta();
    if (meta.noteTimestamps && meta.noteTimestamps[noteId]) {
      return meta.noteTimestamps[noteId];
    }
    return this.isNoteCached(noteId) ? meta.lastCachedAt || null : null;
  }

  public static getCacheStats(): OfflineCacheStats {
    try {
      const notesRaw = localStorage.getItem(OFFLINE_NOTES_KEY);
      const mcqsRaw = localStorage.getItem(OFFLINE_MCQS_KEY);
      const drugsRaw = localStorage.getItem(OFFLINE_DRUGS_KEY);
      const compoundsRaw = localStorage.getItem(OFFLINE_COMPOUNDS_KEY);
      const newsRaw = localStorage.getItem(OFFLINE_NEWS_KEY);
      const meta = readMeta();

      const safeLen = (raw: string | null) => {
        if (!raw) return 0;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.length : 0;
      };

      const notesCount = safeLen(notesRaw);
      const mcqsCount = safeLen(mcqsRaw);
      const drugsCount = safeLen(drugsRaw);
      const compoundsCount = safeLen(compoundsRaw);
      const newsCount = safeLen(newsRaw);

      const totalSizeChars =
        (notesRaw?.length || 0) +
        (mcqsRaw?.length || 0) +
        (drugsRaw?.length || 0) +
        (compoundsRaw?.length || 0) +
        (newsRaw?.length || 0);

      const totalSizeEstimatedKb = Math.round(totalSizeChars / 1024);

      return {
        notesCount,
        mcqsCount,
        drugsCount,
        compoundsCount,
        newsCount,
        lastCachedAt: meta.lastCachedAt,
        totalSizeEstimatedKb,
      };
    } catch {
      return {
        notesCount: 0,
        mcqsCount: 0,
        drugsCount: 0,
        compoundsCount: 0,
        newsCount: 0,
        totalSizeEstimatedKb: 0,
      };
    }
  }

  public static clearCache(): void {
    try {
      localStorage.removeItem(OFFLINE_NOTES_KEY);
      localStorage.removeItem(OFFLINE_MCQS_KEY);
      localStorage.removeItem(OFFLINE_DRUGS_KEY);
      localStorage.removeItem(OFFLINE_COMPOUNDS_KEY);
      localStorage.removeItem(OFFLINE_NEWS_KEY);
      localStorage.removeItem(OFFLINE_META_KEY);
      if (typeof window !== 'undefined' && 'caches' in window) {
        window.caches.delete(OFFLINE_CACHE_STORAGE_NAME).catch(() => {});
      }
      notifyCacheUpdated();
    } catch {
      // ignore
    }
  }

  public static getCachedNotes(): NoteItem[] {
    try {
      const raw = localStorage.getItem(OFFLINE_NOTES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  public static getCachedMCQs(): MCQItem[] {
    try {
      const raw = localStorage.getItem(OFFLINE_MCQS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
}
