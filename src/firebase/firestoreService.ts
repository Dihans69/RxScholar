import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  deleteDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from './config';
import type {
  ResearchPaperRecord,
  ResearchTopicRecord,
  EducationalContentRecord,
} from '../types/researchIntelligence';
import type { ResearchPaperDoc } from '../types/firebasePhase1';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<{ connected: boolean; offline: boolean; message?: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { connected: true, offline: false };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const offline = msg.includes('the client is offline');
    return { connected: false, offline, message: msg };
  }
}

export async function fetchPublishedResearchPapersFromFirestore(
  maxItems = 25
): Promise<Array<ResearchPaperRecord | ResearchPaperDoc>> {
  const path = 'researchPapers';
  try {
    const q = query(
      collection(db, path),
      where('publicationStatus', '==', 'published'),
      orderBy('indexedAt', 'desc'),
      limit(Math.min(50, Math.max(1, maxItems)))
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, any>;
        return {
          ...data,
          id: data.id || d.id,
          paperId: data.paperId || d.id,
        } as ResearchPaperRecord | ResearchPaperDoc;
      })
      .filter(
        (p: any) =>
          p.publicationStatus === 'published' &&
          p.verificationStatus !== 'rejected' &&
          p.verificationStatus !== 'unverified' &&
          p.verificationStatus !== 'Unverified'
      );
  } catch (error) {
    // Fallback quietly if permissions or empty collection on initial setup, logging structured error info
    try {
      handleFirestoreError(error, OperationType.LIST, path);
    } catch {
      return [];
    }
  }
}

export async function fetchEnabledTopicsFromFirestore(maxItems = 30): Promise<ResearchTopicRecord[]> {
  const path = 'researchTopics';
  try {
    const q = query(
      collection(db, path),
      where('enabled', '==', true),
      limit(Math.min(50, Math.max(1, maxItems)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ResearchTopicRecord);
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, path);
    } catch {
      return [];
    }
  }
}

export async function fetchPublishedEducationalContentFromFirestore(
  topicId: string,
  maxItems = 10
): Promise<EducationalContentRecord[]> {
  const path = 'educationalContent';
  try {
    const q = query(
      collection(db, path),
      where('topicId', '==', topicId),
      where('publicationStatus', '==', 'published'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as EducationalContentRecord);
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, path);
    } catch {
      return [];
    }
  }
}

export async function subscribeToResearchTopic(topicName: string, discipline: string): Promise<boolean> {
  const currentUser = auth.currentUser;
  if (!currentUser) return false;
  const subId = `${currentUser.uid}_${topicName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`.slice(0, 120);
  const path = `topicSubscriptions/${subId}`;
  try {
    await setDoc(doc(db, 'topicSubscriptions', subId), {
      subscriptionId: subId,
      userId: currentUser.uid,
      topic: topicName,
      discipline,
      createdAt: new Date().toISOString(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function unsubscribeFromResearchTopic(topicName: string): Promise<boolean> {
  const currentUser = auth.currentUser;
  if (!currentUser) return false;
  const subId = `${currentUser.uid}_${topicName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`.slice(0, 120);
  const path = `topicSubscriptions/${subId}`;
  try {
    const existing = await getDoc(doc(db, 'topicSubscriptions', subId));
    if (existing.exists()) {
      await deleteDoc(doc(db, 'topicSubscriptions', subId));
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
