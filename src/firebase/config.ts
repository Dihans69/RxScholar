import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, connectAuthEmulator, Auth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  connectFirestoreEmulator,
  setLogLevel,
  Firestore,
} from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator, Functions } from 'firebase/functions';
import { getStorage, connectStorageEmulator, FirebaseStorage } from 'firebase/storage';
import { initializeAppCheck, ReCaptchaV3Provider, AppCheck } from 'firebase/app-check';
import firebaseConfigJson from '../../firebase-applet-config.json';

// Suppress transient internal SDK connection log warnings in iframe/sandboxed preview
try {
  setLogLevel('silent');
} catch {
  // ignore
}

const firebaseConfig = {
  projectId: firebaseConfigJson.projectId,
  appId: firebaseConfigJson.appId,
  apiKey: firebaseConfigJson.apiKey,
  authDomain: firebaseConfigJson.authDomain,
  storageBucket: firebaseConfigJson.storageBucket,
  messagingSenderId: firebaseConfigJson.messagingSenderId,
};

export const FIREBASE_PROJECT_ID = firebaseConfigJson.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfigJson.firestoreDatabaseId || '';

// Singleton Firebase App initialization (prevents duplicate instances across Vite reloads)
const app: FirebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const auth: Auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

let firestoreDb: Firestore;
try {
  const customDbId =
    FIRESTORE_DATABASE_ID && FIRESTORE_DATABASE_ID.trim() !== '' ? FIRESTORE_DATABASE_ID : undefined;
  if (customDbId) {
    firestoreDb = initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
      },
      customDbId
    );
  } else {
    firestoreDb = initializeFirestore(app, {
      experimentalForceLongPolling: true,
    });
  }
} catch {
  try {
    firestoreDb = getFirestore(
      app,
      FIRESTORE_DATABASE_ID && FIRESTORE_DATABASE_ID.trim() !== '' ? FIRESTORE_DATABASE_ID : undefined
    );
  } catch {
    firestoreDb = getFirestore(app);
  }
}

const storage: FirebaseStorage = getStorage(app);
const functions: Functions = getFunctions(app, 'us-central1');

// Optional Firebase App Check initialization (activated once ReCaptcha v3 site key is provided)
let appCheck: AppCheck | null = null;
const appCheckSiteKey =
  (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_FIREBASE_APP_CHECK_SITE_KEY) ||
  firebaseConfigJson.recaptchaSiteKey ||
  '';

if (typeof window !== 'undefined' && appCheckSiteKey.trim() !== '') {
  try {
    if ((import.meta as any).env?.VITE_APP_CHECK_DEBUG_TOKEN) {
      (self as any).FIREBASE_APPCHECK_DEBUG_TOKEN = (import.meta as any).env.VITE_APP_CHECK_DEBUG_TOKEN;
    }
    appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(appCheckSiteKey.trim()),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (err) {
    console.warn('Firebase App Check initialization skipped:', err);
  }
}

// Optional Firebase Emulator Suite connection (enabled when VITE_USE_FIREBASE_EMULATOR === 'true')
const useEmulator =
  typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_USE_FIREBASE_EMULATOR === 'true';

let emulatorsConnected = false;
if (useEmulator && !emulatorsConnected && typeof window !== 'undefined') {
  const host = (import.meta as any).env?.VITE_FIREBASE_EMULATOR_HOST || '127.0.0.1';
  try {
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(firestoreDb, host, 8080);
    connectFunctionsEmulator(functions, host, 5001);
    connectStorageEmulator(storage, host, 9199);
    emulatorsConnected = true;
  } catch (err) {
    console.warn('Firebase Emulator connection skipped:', err);
  }
}

export const db = firestoreDb;
export { app, auth, googleProvider, storage, functions, appCheck };

export const firebaseIntegrationStatus = {
  projectId: FIREBASE_PROJECT_ID,
  databaseId: FIRESTORE_DATABASE_ID || '(default)',
  storageBucket: firebaseConfigJson.storageBucket,
  appCheckConfigured: appCheckSiteKey.trim() !== '',
  emulatorMode: useEmulator,
};

// Lightweight Firestore reachability probe
if (typeof window !== 'undefined' && !useEmulator) {
  import('firebase/firestore')
    .then(({ doc, getDocFromServer }) => {
      getDocFromServer(doc(firestoreDb, 'appSettings', 'global')).catch((error) => {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.warn('Firestore operating in offline/cached mode.');
        }
      });
    })
    .catch(() => {});
}
