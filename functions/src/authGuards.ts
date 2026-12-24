import { CallableRequest, HttpsError } from 'firebase-functions/v2/https';
import { adminDb } from './firebaseAdmin';
import { writeAuditLog } from './auditLogger';
import type { AdminPermissionKey, AdminPermissionsMap } from './types';

export interface AuthenticatedContext {
  uid: string;
  email: string;
  appCheckVerified: boolean;
}

export interface AdminContext extends AuthenticatedContext {
  adminRole: 'admin' | 'super_admin';
  isSuperAdmin: boolean;
  permissions: AdminPermissionsMap;
}

/**
 * Validates Firebase App Check when ENFORCE_APP_CHECK=true in production.
 * In emulator or before reCAPTCHA v3 site key configuration, safely records status without blocking.
 */
export function verifyAppCheckContext(request: CallableRequest<unknown>): boolean {
  const enforce = process.env.ENFORCE_APP_CHECK === 'true' && process.env.FUNCTIONS_EMULATOR !== 'true';
  const hasAppCheck = Boolean(request.app && request.app.appId);
  if (enforce && !hasAppCheck) {
    throw new HttpsError('failed-precondition', 'Firebase App Check verification failed.');
  }
  return hasAppCheck;
}

export function requireAuthenticated(request: CallableRequest<unknown>): AuthenticatedContext {
  const appCheckVerified = verifyAppCheckContext(request);
  if (!request.auth || !request.auth.uid) {
    throw new HttpsError('unauthenticated', 'Authentication is required to perform this action.');
  }
  return {
    uid: request.auth.uid,
    email: String(request.auth.token?.email || ''),
    appCheckVerified,
  };
}

export async function requireAdmin(
  request: CallableRequest<unknown>,
  requiredPermission?: AdminPermissionKey
): Promise<AdminContext> {
  const authCtx = requireAuthenticated(request);
  const claims = (request.auth?.token || {}) as Record<string, unknown>;
  const hasClaim = claims.admin === true || claims.superAdmin === true;

  if (!hasClaim) {
    await writeAuditLog({
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
      action: 'UNAUTHORIZED_ADMIN_ATTEMPT',
      targetCollection: 'adminProfiles',
      targetId: authCtx.uid,
      details: { reason: 'Missing admin custom claim', requiredPermission: requiredPermission || null },
      result: 'DENIED',
    });
    throw new HttpsError('permission-denied', 'Administrator privileges are required.');
  }

  const profileSnap = await adminDb.collection('adminProfiles').doc(authCtx.uid).get();
  if (!profileSnap.exists) {
    await writeAuditLog({
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
      action: 'UNAUTHORIZED_ADMIN_ATTEMPT',
      targetCollection: 'adminProfiles',
      targetId: authCtx.uid,
      details: { reason: 'Admin profile document missing' },
      result: 'DENIED',
    });
    throw new HttpsError('permission-denied', 'Administrator profile does not exist.');
  }

  const profile = profileSnap.data() as {
    adminRole?: 'admin' | 'super_admin';
    status?: string;
    permissions?: AdminPermissionsMap;
  };

  if (profile.status !== 'active') {
    await writeAuditLog({
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
      action: 'DISABLED_ADMIN_ATTEMPT',
      targetCollection: 'adminProfiles',
      targetId: authCtx.uid,
      details: { status: profile.status || 'unknown' },
      result: 'DENIED',
    });
    throw new HttpsError('permission-denied', 'Administrator account is disabled.');
  }

  const isSuperAdmin = claims.superAdmin === true && profile.adminRole === 'super_admin';
  const permissions = (profile.permissions || {}) as AdminPermissionsMap;

  if (requiredPermission && !isSuperAdmin && permissions[requiredPermission] !== true) {
    await writeAuditLog({
      actorUid: authCtx.uid,
      actorEmail: authCtx.email,
      action: 'INSUFFICIENT_PERMISSION',
      targetCollection: 'adminProfiles',
      targetId: authCtx.uid,
      details: { requiredPermission },
      result: 'DENIED',
    });
    throw new HttpsError(
      'permission-denied',
      `Missing required administrator permission: ${requiredPermission}.`
    );
  }

  return {
    ...authCtx,
    adminRole: isSuperAdmin ? 'super_admin' : 'admin',
    isSuperAdmin,
    permissions,
  };
}

export async function requireSuperAdmin(request: CallableRequest<unknown>): Promise<AdminContext> {
  const ctx = await requireAdmin(request);
  if (!ctx.isSuperAdmin) {
    await writeAuditLog({
      actorUid: ctx.uid,
      actorEmail: ctx.email,
      action: 'SUPER_ADMIN_REQUIRED',
      targetCollection: 'adminProfiles',
      targetId: ctx.uid,
      details: { actualRole: ctx.adminRole },
      result: 'DENIED',
    });
    throw new HttpsError('permission-denied', 'Super Administrator privileges are required.');
  }
  return ctx;
}
