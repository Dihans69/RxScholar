import { getApps, getApp, initializeApp, App } from 'firebase-admin/app';
import { getAuth, Auth } from 'firebase-admin/auth';
import { getFirestore, Firestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { getStorage, Storage } from 'firebase-admin/storage';

export const DEFAULT_FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID || 'ai-studio-rxscholar-fc70c43d-facd-4369-8cf1-017b270735b5';

// Centralized singleton initialization of Firebase Admin SDK (no duplicate app initialization)
const adminApp: App = getApps().length === 0 ? initializeApp() : getApp();
const adminAuth: Auth = getAuth(adminApp);
const adminStorage: Storage = getStorage(adminApp);

const adminDb: Firestore =
  DEFAULT_FIRESTORE_DATABASE_ID && DEFAULT_FIRESTORE_DATABASE_ID !== '(default)'
    ? getFirestore(adminApp, DEFAULT_FIRESTORE_DATABASE_ID)
    : getFirestore(adminApp);

export { adminApp, adminAuth, adminDb, adminStorage, FieldValue, Timestamp };
