import * as functionsV1 from 'firebase-functions/v1';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { adminAuth, adminDb, FieldValue } from './firebaseAdmin';
import { requireAuthenticated } from './authGuards';
import { writeAuditLog } from './auditLogger';

function buildDefaultUserDocument(params: {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
}) {
  return {
    uid: params.uid,
    displayName: params.displayName || 'Pharmacy Scholar',
    email: params.email || '',
    photoURL: params.photoURL || null,
    role: 'user',
    accountStatus: 'active',
    membership: {
      planId: 'free',
      planName: 'Free',
      status: 'active',
      expiresAt: null,
    },
    preferences: {
      theme: 'system',
      emailNotifications: true,
      defaultCourse: 'B.Pharm',
      offlineSyncEnabled: true,
    },
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
    lastLoginAt: FieldValue.serverTimestamp(),
  };
}

/**
 * Auth Trigger: Automatically initializes the Firestore `users/{uid}` document
 * with lowest-privilege role ('user') and free membership when an account is created.
 */
export const onUserCreated = functionsV1.auth.user().onCreate(async (user) => {
  const userRef = adminDb.collection('users').doc(user.uid);
  const existing = await userRef.get();
  if (!existing.exists) {
    await userRef.set(
      buildDefaultUserDocument({
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || 'Pharmacy Scholar',
        photoURL: user.photoURL || null,
      })
    );
  }
});

/**
 * Callable: Updates lastLoginAt, ensures user doc exists, and blocks suspended/disabled accounts.
 */
export const updateLastLogin = onCall(async (request) => {
  const authCtx = requireAuthenticated(request);
  const userRef = adminDb.collection('users').doc(authCtx.uid);
  const snap = await userRef.get();

  if (!snap.exists) {
    const authUser = await adminAuth.getUser(authCtx.uid);
    const defaultDoc = buildDefaultUserDocument({
      uid: authCtx.uid,
      email: authUser.email || authCtx.email,
      displayName: authUser.displayName || 'Pharmacy Scholar',
      photoURL: authUser.photoURL || null,
    });
    await userRef.set(defaultDoc);
    return { success: true, accountStatus: 'active' };
  }

  const data = snap.data() as { accountStatus?: string; status?: string };
  const currentStatus = data.accountStatus || data.status || 'active';

  if (currentStatus === 'suspended' || currentStatus === 'disabled' || currentStatus === 'banned') {
    throw new HttpsError(
      'permission-denied',
      `Your account is currently ${currentStatus}. Please contact RxScholar support.`
    );
  }

  await userRef.update({
    lastLoginAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  // Keep adminProfile lastLoginAt synced if user is an active admin
  const claims = (request.auth?.token || {}) as Record<string, unknown>;
  if (claims.admin === true || claims.superAdmin === true) {
    const adminRef = adminDb.collection('adminProfiles').doc(authCtx.uid);
    const adminSnap = await adminRef.get();
    if (adminSnap.exists) {
      await adminRef.update({
        lastLoginAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  }

  return { success: true, accountStatus: currentStatus };
});

/**
 * Callable: Allows an authenticated user to request account deletion cleanly.
 */
export const requestAccountDeletion = onCall(async (request) => {
  const authCtx = requireAuthenticated(request);
  const reason =
    typeof request.data?.reason === 'string' ? request.data.reason.trim().slice(0, 500) : 'User requested deletion';

  const userRef = adminDb.collection('users').doc(authCtx.uid);
  await userRef.set(
    {
      accountStatus: 'deletion_requested',
      deletionRequestedAt: FieldValue.serverTimestamp(),
      deletionReason: reason,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await writeAuditLog({
    actorUid: authCtx.uid,
    actorEmail: authCtx.email,
    action: 'USER_ACCOUNT_DELETION_REQUESTED',
    targetCollection: 'users',
    targetId: authCtx.uid,
    details: { reason },
    result: 'SUCCESS',
  });

  return { success: true, status: 'deletion_requested' };
});
