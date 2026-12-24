import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { adminAuth, adminDb, FieldValue } from './firebaseAdmin';
import { requireAdmin } from './authGuards';
import { writeAuditLog } from './auditLogger';
import { assertNonEmptyString } from './types';

function serializeTimestamp(val: any): string | null {
  if (!val) return null;
  if (typeof val?.toDate === 'function') return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return null;
}

/**
 * Admin with 'manageUsers': Paginated, searchable user list backed by Firestore.
 */
export const getUserManagementList = onCall(async (request) => {
  await requireAdmin(request, 'manageUsers');

  const rawPageSize = Number(request.data?.pageSize || 25);
  const pageSize = Math.min(50, Math.max(1, Number.isFinite(rawPageSize) ? rawPageSize : 25));
  const cursorUid = typeof request.data?.cursorUid === 'string' ? request.data.cursorUid.trim() : '';
  const search = typeof request.data?.search === 'string' ? request.data.search.trim().toLowerCase() : '';
  const roleFilter = typeof request.data?.roleFilter === 'string' ? request.data.roleFilter.trim() : 'all';
  const statusFilter = typeof request.data?.statusFilter === 'string' ? request.data.statusFilter.trim() : 'all';

  let baseQuery: FirebaseFirestore.Query = adminDb.collection('users');
  if (roleFilter !== 'all') {
    baseQuery = baseQuery.where('role', '==', roleFilter);
  }
  if (statusFilter !== 'all') {
    baseQuery = baseQuery.where('accountStatus', '==', statusFilter);
  }

  baseQuery = baseQuery.orderBy('createdAt', 'desc');

  if (cursorUid) {
    const cursorSnap = await adminDb.collection('users').doc(cursorUid).get();
    if (cursorSnap.exists) {
      baseQuery = baseQuery.startAfter(cursorSnap);
    }
  }

  // Fetch bounded batch (when search is provided, fetch up to 50 to filter reliably)
  const fetchLimit = search ? 50 : pageSize + 1;
  const snap = await baseQuery.limit(fetchLimit).get();
  const totalSnap = await adminDb.collection('users').count().get();

  let docs = snap.docs.map((docSnap) => {
    const d = docSnap.data();
    return {
      uid: docSnap.id,
      displayName: d.displayName || 'Pharmacy Scholar',
      email: d.email || '',
      photoURL: d.photoURL || null,
      role: d.role || 'user',
      accountStatus: d.accountStatus || d.status || 'active',
      membership: d.membership || { planId: 'free', planName: 'Free', status: 'active' },
      preferences: d.preferences || {},
      institution: d.institution || '',
      specialization: d.specialization || '',
      mcqsCompletedCount: Number(d.mcqsCompletedCount || 0),
      mcqsCorrectCount: Number(d.mcqsCorrectCount || 0),
      reputationPoints: Number(d.reputationPoints || 0),
      createdAt: serializeTimestamp(d.createdAt) || new Date(0).toISOString(),
      updatedAt: serializeTimestamp(d.updatedAt),
      lastLoginAt: serializeTimestamp(d.lastLoginAt),
    };
  });

  if (search) {
    docs = docs.filter(
      (u) =>
        u.displayName.toLowerCase().includes(search) ||
        u.email.toLowerCase().includes(search) ||
        u.uid.toLowerCase().includes(search)
    );
  }

  const hasMore = !search && snap.docs.length > pageSize;
  const pagedUsers = docs.slice(0, pageSize);
  const nextCursorUid = hasMore && pagedUsers.length > 0 ? pagedUsers[pagedUsers.length - 1].uid : null;

  return {
    success: true,
    users: pagedUsers,
    totalCount: totalSnap.data().count,
    nextCursorUid,
  };
});

/**
 * Admin with 'manageUsers': Suspend, disable, or reactivate a platform user.
 */
export const updateUserStatus = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageUsers');

  const targetUid = assertNonEmptyString(request.data?.targetUid, 'targetUid', 128);
  const accountStatus = request.data?.accountStatus;
  const reason =
    typeof request.data?.reason === 'string' ? request.data.reason.trim().slice(0, 300) : 'Administrative review';

  if (accountStatus !== 'active' && accountStatus !== 'suspended' && accountStatus !== 'disabled') {
    throw new HttpsError('invalid-argument', "accountStatus must be 'active', 'suspended', or 'disabled'.");
  }

  if (targetUid === actor.uid && accountStatus !== 'active') {
    throw new HttpsError('failed-precondition', 'You cannot suspend or disable your own account.');
  }

  const targetAdminSnap = await adminDb.collection('adminProfiles').doc(targetUid).get();
  if (targetAdminSnap.exists && targetAdminSnap.data()?.adminRole === 'super_admin' && !actor.isSuperAdmin) {
    throw new HttpsError('permission-denied', 'Cannot modify account status of a Super Admin.');
  }

  const userRef = adminDb.collection('users').doc(targetUid);
  const userSnap = await userRef.get();
  if (!userSnap.exists) {
    throw new HttpsError('not-found', 'User document not found.');
  }

  await userRef.update({
    accountStatus,
    status: accountStatus === 'active' ? 'active' : 'suspended',
    updatedAt: FieldValue.serverTimestamp(),
  });

  try {
    await adminAuth.updateUser(targetUid, {
      disabled: accountStatus === 'disabled',
    });
    if (accountStatus !== 'active') {
      await adminAuth.revokeRefreshTokens(targetUid);
    }
  } catch (err) {
    console.warn('Auth disable/revoke skipped or user missing in Auth:', err);
  }

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'USER_STATUS_UPDATED',
    targetCollection: 'users',
    targetId: targetUid,
    details: { accountStatus, reason },
    result: 'SUCCESS',
  });

  return { success: true, accountStatus };
});
