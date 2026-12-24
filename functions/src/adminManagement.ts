import { timingSafeEqual } from 'node:crypto';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { adminAuth, adminDb, FieldValue } from './firebaseAdmin';
import { requireAuthenticated, requireSuperAdmin } from './authGuards';
import { writeAuditLog } from './auditLogger';
import {
  assertNonEmptyString,
  assertValidEmail,
  sanitizePermissions,
  STANDARD_ADMIN_PERMISSIONS,
  SUPER_ADMIN_PERMISSIONS,
} from './types';

const adminBootstrapSecret = defineSecret('ADMIN_BOOTSTRAP_SECRET');

function timingSafeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * One-time protected bootstrap to promote the initial Super Admin.
 * Requires authenticated Firebase Auth user, Secret Manager token validation,
 * and permanently locks via Firestore transaction in systemLocks/initialAdminBootstrap.
 */
export const bootstrapInitialAdmin = onCall(
  { secrets: [adminBootstrapSecret] },
  async (request) => {
    const authCtx = requireAuthenticated(request);
    const providedSecret = assertNonEmptyString(request.data?.bootstrapSecret, 'bootstrapSecret', 256);
    const configuredSecret = (
      adminBootstrapSecret.value() ||
      process.env.ADMIN_BOOTSTRAP_SECRET ||
      ''
    ).trim();

    if (!configuredSecret) {
      throw new HttpsError(
        'failed-precondition',
        'ADMIN_BOOTSTRAP_SECRET is not configured in Firebase Secret Manager.'
      );
    }

    const allowedEmail = (process.env.ADMIN_BOOTSTRAP_EMAIL || '').trim().toLowerCase();
    if (allowedEmail && authCtx.email.toLowerCase() !== allowedEmail) {
      await writeAuditLog({
        actorUid: authCtx.uid,
        actorEmail: authCtx.email,
        action: 'BOOTSTRAP_ADMIN_REJECTED',
        targetCollection: 'systemLocks',
        targetId: 'initialAdminBootstrap',
        details: { reason: 'Email mismatch against ADMIN_BOOTSTRAP_EMAIL' },
        result: 'DENIED',
      });
      throw new HttpsError('permission-denied', 'Authenticated account is not eligible for initial bootstrap.');
    }

    if (!timingSafeCompare(providedSecret, configuredSecret)) {
      await writeAuditLog({
        actorUid: authCtx.uid,
        actorEmail: authCtx.email,
        action: 'BOOTSTRAP_ADMIN_REJECTED',
        targetCollection: 'systemLocks',
        targetId: 'initialAdminBootstrap',
        details: { reason: 'Invalid bootstrap secret' },
        result: 'DENIED',
      });
      throw new HttpsError('permission-denied', 'Invalid bootstrap secret.');
    }

    const lockRef = adminDb.collection('systemLocks').doc('initialAdminBootstrap');
    const displayName =
      typeof request.data?.displayName === 'string' && request.data.displayName.trim()
        ? request.data.displayName.trim().slice(0, 120)
        : 'Master Super Administrator';

    await adminDb.runTransaction(async (tx) => {
      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists && lockSnap.data()?.locked === true) {
        throw new HttpsError(
          'failed-precondition',
          'Initial Super Admin bootstrap has already completed and is permanently locked.'
        );
      }

      const activeSupers = await tx.get(
        adminDb.collection('adminProfiles').where('adminRole', '==', 'super_admin').limit(1)
      );
      if (!activeSupers.empty) {
        throw new HttpsError(
          'failed-precondition',
          'A Super Admin already exists. Bootstrap is locked.'
        );
      }

      tx.set(lockRef, {
        locked: true,
        bootstrappedUid: authCtx.uid,
        bootstrappedEmail: authCtx.email,
        lockedAt: FieldValue.serverTimestamp(),
      });

      tx.set(adminDb.collection('adminProfiles').doc(authCtx.uid), {
        uid: authCtx.uid,
        displayName,
        email: authCtx.email,
        adminRole: 'super_admin',
        permissions: SUPER_ADMIN_PERMISSIONS,
        status: 'active',
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        createdBy: 'bootstrapInitialAdmin',
        lastLoginAt: FieldValue.serverTimestamp(),
      });

      tx.set(
        adminDb.collection('users').doc(authCtx.uid),
        {
          uid: authCtx.uid,
          email: authCtx.email,
          displayName,
          role: 'super_admin',
          accountStatus: 'active',
          updatedAt: FieldValue.serverTimestamp(),
          lastLoginAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    });

    await adminAuth.setCustomUserClaims(authCtx.uid, {
      admin: true,
      superAdmin: true,
    });

    await writeAuditLog({
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
      action: 'BOOTSTRAP_INITIAL_SUPER_ADMIN',
      targetCollection: 'adminProfiles',
      targetId: authCtx.uid,
      details: { adminRole: 'super_admin' },
      result: 'SUCCESS',
    });

    return { success: true, uid: authCtx.uid, adminRole: 'super_admin' as const };
  }
);

/**
 * Super Admin only: Create or promote an administrator with custom claims and adminProfiles doc.
 */
export const createAdmin = onCall(async (request) => {
  const actor = await requireSuperAdmin(request);

  const email = assertValidEmail(request.data?.email, 'email');
  const displayName = assertNonEmptyString(request.data?.displayName, 'displayName', 120);
  const adminRole = request.data?.adminRole === 'super_admin' ? 'super_admin' : 'admin';
  const permissions =
    adminRole === 'super_admin'
      ? SUPER_ADMIN_PERMISSIONS
      : sanitizePermissions(request.data?.permissions, STANDARD_ADMIN_PERMISSIONS);

  const initialPassword =
    typeof request.data?.initialPassword === 'string' && request.data.initialPassword.length > 0
      ? request.data.initialPassword
      : undefined;

  if (initialPassword && initialPassword.length < 10) {
    throw new HttpsError('invalid-argument', 'Initial password must be at least 10 characters.');
  }

  let targetUser;
  let createdNewAuthUser = false;
  try {
    targetUser = await adminAuth.getUserByEmail(email);
  } catch {
    if (!initialPassword) {
      throw new HttpsError(
        'not-found',
        'No Firebase Auth user found for this email. Provide an initialPassword (min 10 chars) to provision a new Firebase Auth account.'
      );
    }
    targetUser = await adminAuth.createUser({
      email,
      displayName,
      password: initialPassword,
      emailVerified: false,
      disabled: false,
    });
    createdNewAuthUser = true;
  }

  await adminAuth.setCustomUserClaims(targetUser.uid, {
    admin: true,
    superAdmin: adminRole === 'super_admin',
  });

  const adminProfileData = {
    uid: targetUser.uid,
    displayName,
    email,
    adminRole,
    permissions,
    status: 'active',
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
    createdBy: actor.uid,
    lastLoginAt: null,
  };

  await adminDb.collection('adminProfiles').doc(targetUser.uid).set(adminProfileData, { merge: true });
  await adminDb.collection('users').doc(targetUser.uid).set(
    {
      uid: targetUser.uid,
      email,
      displayName,
      role: adminRole,
      accountStatus: 'active',
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  let passwordResetLink: string | undefined;
  if (createdNewAuthUser && process.env.FUNCTIONS_EMULATOR !== 'true') {
    try {
      passwordResetLink = await adminAuth.generatePasswordResetLink(email);
    } catch {
      // Optional link generation
    }
  }

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'ADMIN_CREATED',
    targetCollection: 'adminProfiles',
    targetId: targetUser.uid,
    details: { targetEmail: email, adminRole, permissions, createdNewAuthUser },
    result: 'SUCCESS',
  });

  return {
    success: true,
    adminProfile: {
      ...adminProfileData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    ...(passwordResetLink ? { passwordResetLink } : {}),
  };
});

/**
 * Super Admin only: Update an administrator's role (admin <-> super_admin).
 */
export const updateAdminRole = onCall(async (request) => {
  const actor = await requireSuperAdmin(request);
  const targetUid = assertNonEmptyString(request.data?.targetUid, 'targetUid', 128);
  const adminRole = request.data?.adminRole;

  if (adminRole !== 'admin' && adminRole !== 'super_admin') {
    throw new HttpsError('invalid-argument', "adminRole must be 'admin' or 'super_admin'.");
  }

  const targetRef = adminDb.collection('adminProfiles').doc(targetUid);
  const targetSnap = await targetRef.get();
  if (!targetSnap.exists) {
    throw new HttpsError('not-found', 'Target administrator profile does not exist.');
  }

  if (targetUid === actor.uid && adminRole !== 'super_admin') {
    const otherSupers = await adminDb
      .collection('adminProfiles')
      .where('adminRole', '==', 'super_admin')
      .where('status', '==', 'active')
      .limit(2)
      .get();
    if (otherSupers.size <= 1) {
      throw new HttpsError('failed-precondition', 'Cannot demote the sole active Super Admin.');
    }
  }

  await adminAuth.setCustomUserClaims(targetUid, {
    admin: true,
    superAdmin: adminRole === 'super_admin',
  });
  await adminAuth.revokeRefreshTokens(targetUid);

  const nextPerms =
    adminRole === 'super_admin'
      ? SUPER_ADMIN_PERMISSIONS
      : sanitizePermissions(targetSnap.data()?.permissions, STANDARD_ADMIN_PERMISSIONS);

  await targetRef.update({
    adminRole,
    permissions: nextPerms,
    updatedAt: FieldValue.serverTimestamp(),
  });
  await adminDb.collection('users').doc(targetUid).set(
    {
      role: adminRole,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'ADMIN_ROLE_UPDATED',
    targetCollection: 'adminProfiles',
    targetId: targetUid,
    details: { newRole: adminRole },
    result: 'SUCCESS',
  });

  return { success: true };
});

/**
 * Super Admin only: Update granular permissions for an administrator.
 */
export const updateAdminPermissions = onCall(async (request) => {
  const actor = await requireSuperAdmin(request);
  const targetUid = assertNonEmptyString(request.data?.targetUid, 'targetUid', 128);
  const targetRef = adminDb.collection('adminProfiles').doc(targetUid);
  const targetSnap = await targetRef.get();

  if (!targetSnap.exists) {
    throw new HttpsError('not-found', 'Administrator profile does not exist.');
  }

  const existing = (targetSnap.data()?.permissions || STANDARD_ADMIN_PERMISSIONS) as any;
  const permissions = sanitizePermissions(request.data?.permissions, existing);

  await targetRef.update({
    permissions,
    updatedAt: FieldValue.serverTimestamp(),
  });

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'ADMIN_PERMISSIONS_UPDATED',
    targetCollection: 'adminProfiles',
    targetId: targetUid,
    details: { permissions },
    result: 'SUCCESS',
  });

  return { success: true, permissions };
});

/**
 * Super Admin only: Deactivate (or reactivate) an administrator account and revoke tokens.
 */
export const deactivateAdmin = onCall(async (request) => {
  const actor = await requireSuperAdmin(request);
  const targetUid = assertNonEmptyString(request.data?.targetUid, 'targetUid', 128);
  const reactivate = request.data?.reactivate === true;

  if (targetUid === actor.uid && !reactivate) {
    throw new HttpsError('failed-precondition', 'You cannot deactivate your own Super Admin account.');
  }

  const targetRef = adminDb.collection('adminProfiles').doc(targetUid);
  const targetSnap = await targetRef.get();
  if (!targetSnap.exists) {
    throw new HttpsError('not-found', 'Administrator profile does not exist.');
  }

  const nextStatus = reactivate ? 'active' : 'disabled';
  const storedRole = targetSnap.data()?.adminRole === 'super_admin' ? 'super_admin' : 'admin';

  await adminAuth.setCustomUserClaims(
    targetUid,
    reactivate ? { admin: true, superAdmin: storedRole === 'super_admin' } : { admin: false, superAdmin: false }
  );
  if (!reactivate) {
    await adminAuth.revokeRefreshTokens(targetUid);
  }

  await targetRef.update({
    status: nextStatus,
    updatedAt: FieldValue.serverTimestamp(),
  });
  await adminDb.collection('users').doc(targetUid).set(
    {
      role: reactivate ? storedRole : 'user',
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: reactivate ? 'ADMIN_REACTIVATED' : 'ADMIN_DEACTIVATED',
    targetCollection: 'adminProfiles',
    targetId: targetUid,
    details: { status: nextStatus },
    result: 'SUCCESS',
  });

  return { success: true, status: nextStatus as 'active' | 'disabled' };
});

/**
 * Super Admin only: List admin profiles cleanly for AdminAccountManager.
 */
export const listAdminProfiles = onCall(async (request) => {
  await requireSuperAdmin(request);
  const snap = await adminDb.collection('adminProfiles').orderBy('createdAt', 'desc').limit(50).get();
  const admins = snap.docs.map((docSnap) => {
    const d = docSnap.data();
    return {
      ...d,
      uid: docSnap.id,
      createdAt: d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : d.createdAt || null,
      updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate().toISOString() : d.updatedAt || null,
      lastLoginAt: d.lastLoginAt?.toDate ? d.lastLoginAt.toDate().toISOString() : d.lastLoginAt || null,
    };
  });
  return { success: true, admins };
});
