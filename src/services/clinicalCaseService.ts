import {
  collection,
  deleteDoc,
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
import { handleFirestoreError, OperationType } from '../firebase/firestoreService';
import type { ClinicalCaseAttemptRecord } from '../types/clinicalCases';

const LOCAL_ATTEMPTS_KEY = 'rxscholar_clinical_case_attempts_v1';
const LOCAL_BOOKMARKS_KEY = 'rxscholar_clinical_case_bookmarks_v1';

function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export const ClinicalCaseService = {
  async listAttempts(): Promise<ClinicalCaseAttemptRecord[]> {
    const user = auth.currentUser;
    const localItems = readLocal<ClinicalCaseAttemptRecord[]>(LOCAL_ATTEMPTS_KEY, []);
    if (!user?.uid) {
      return localItems.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
    }

    const path = COLLECTION_NAMES.CLINICAL_CASE_ATTEMPTS;
    try {
      const q = query(
        collection(db, path),
        where('userId', '==', user.uid),
        orderBy('completedAt', 'desc'),
        limit(100)
      );
      const snap = await getDocs(q);
      const cloudItems = snap.docs.map(
        (d) => ({ id: d.id, ...(d.data() as Omit<ClinicalCaseAttemptRecord, 'id'>) })
      );
      if (cloudItems.length > 0) {
        writeLocal(LOCAL_ATTEMPTS_KEY, cloudItems);
        return cloudItems;
      }
      return localItems.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
    } catch (err) {
      // Log rich Firestore diagnostic context without breaking the student workflow if rules aren't deployed yet
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // graceful fallback to local cache
      }
      return localItems.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
    }
  },

  async saveAttempt(attempt: Omit<ClinicalCaseAttemptRecord, 'id' | 'userId'>): Promise<ClinicalCaseAttemptRecord> {
    const user = auth.currentUser;
    const uid = user?.uid || 'guest';
    const id = `cca_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const record: ClinicalCaseAttemptRecord = {
      ...attempt,
      id,
      userId: uid,
      clinicalNote: (attempt.clinicalNote || '').slice(0, 4000),
    };

    const existing = readLocal<ClinicalCaseAttemptRecord[]>(LOCAL_ATTEMPTS_KEY, []);
    writeLocal(LOCAL_ATTEMPTS_KEY, [record, ...existing].slice(0, 100));

    if (!user?.uid) {
      return record;
    }

    const path = `${COLLECTION_NAMES.CLINICAL_CASE_ATTEMPTS}/${id}`;
    try {
      await setDoc(doc(db, COLLECTION_NAMES.CLINICAL_CASE_ATTEMPTS, id), {
        userId: record.userId,
        caseId: record.caseId,
        caseTitle: record.caseTitle,
        specialty: record.specialty,
        difficulty: record.difficulty,
        selectedDiagnosisId: record.selectedDiagnosisId,
        selectedDrpIds: record.selectedDrpIds,
        selectedInterventionIds: record.selectedInterventionIds,
        selectedMonitoringIds: record.selectedMonitoringIds,
        selectedCounselingIds: record.selectedCounselingIds,
        orderedWorkupIds: record.orderedWorkupIds,
        clinicalNote: record.clinicalNote,
        score: record.score,
        completedAt: record.completedAt,
        durationSeconds: record.durationSeconds,
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, path);
      } catch {
        // local cache preserves learner progress
      }
    }
    return record;
  },

  async deleteAttempt(id: string): Promise<void> {
    const existing = readLocal<ClinicalCaseAttemptRecord[]>(LOCAL_ATTEMPTS_KEY, []);
    writeLocal(
      LOCAL_ATTEMPTS_KEY,
      existing.filter((a) => a.id !== id)
    );
    const user = auth.currentUser;
    if (!user?.uid) return;

    const path = `${COLLECTION_NAMES.CLINICAL_CASE_ATTEMPTS}/${id}`;
    try {
      await deleteDoc(doc(db, COLLECTION_NAMES.CLINICAL_CASE_ATTEMPTS, id));
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch {
        // ignore if already local-only
      }
    }
  },

  async listBookmarks(): Promise<string[]> {
    const user = auth.currentUser;
    const localIds = readLocal<string[]>(LOCAL_BOOKMARKS_KEY, []);
    if (!user?.uid) return localIds;

    const path = COLLECTION_NAMES.CLINICAL_CASE_BOOKMARKS;
    try {
      const q = query(
        collection(db, path),
        where('userId', '==', user.uid),
        limit(100)
      );
      const snap = await getDocs(q);
      const ids = snap.docs.map((d) => String(d.data()?.caseId || '')).filter(Boolean);
      if (ids.length > 0) {
        writeLocal(LOCAL_BOOKMARKS_KEY, ids);
        return ids;
      }
      return localIds;
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // graceful fallback
      }
      return localIds;
    }
  },

  async toggleBookmark(caseId: string, currentlyBookmarked: boolean): Promise<string[]> {
    const localIds = readLocal<string[]>(LOCAL_BOOKMARKS_KEY, []);
    const nextIds = currentlyBookmarked
      ? localIds.filter((id) => id !== caseId)
      : Array.from(new Set([...localIds, caseId]));
    writeLocal(LOCAL_BOOKMARKS_KEY, nextIds);

    const user = auth.currentUser;
    if (!user?.uid) return nextIds;

    const docId = `${user.uid}_${caseId}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    const path = `${COLLECTION_NAMES.CLINICAL_CASE_BOOKMARKS}/${docId}`;
    try {
      if (currentlyBookmarked) {
        await deleteDoc(doc(db, COLLECTION_NAMES.CLINICAL_CASE_BOOKMARKS, docId));
      } else {
        await setDoc(doc(db, COLLECTION_NAMES.CLINICAL_CASE_BOOKMARKS, docId), {
          userId: user.uid,
          caseId,
          createdAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          currentlyBookmarked ? OperationType.DELETE : OperationType.CREATE,
          path
        );
      } catch {
        // local state kept consistent
      }
    }
    return nextIds;
  },
};
