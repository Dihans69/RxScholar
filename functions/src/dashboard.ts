import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { adminDb, FieldValue } from './firebaseAdmin';
import { requireAdmin, verifyAppCheckContext } from './authGuards';
import { writeAuditLog } from './auditLogger';

function serializeTs(val: any): string | null {
  if (!val) return null;
  if (typeof val?.toDate === 'function') return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return null;
}

/**
 * Active Admin: Returns real Firestore aggregation metrics + latest 10 admin audit events.
 */
export const getAdminDashboard = onCall(async (request) => {
  const actor = await requireAdmin(request);

  const [
    totalUsersAgg,
    activeUsersAgg,
    suspendedUsersAgg,
    totalEduAgg,
    publishedEduAgg,
    draftEduAgg,
    pendingReviewsAgg,
    totalPapersAgg,
    pendingUpdatesAgg,
    activeAdminsAgg,
  ] = await Promise.all([
    adminDb.collection('users').count().get(),
    adminDb.collection('users').where('accountStatus', '==', 'active').count().get(),
    adminDb.collection('users').where('accountStatus', '==', 'suspended').count().get(),
    adminDb.collection('educationalContent').count().get(),
    adminDb.collection('educationalContent').where('status', '==', 'published').count().get(),
    adminDb.collection('educationalContent').where('status', '==', 'draft').count().get(),
    adminDb.collection('contentReviews').where('status', '==', 'pending').count().get(),
    adminDb.collection('researchPapers').count().get(),
    adminDb.collection('researchUpdates').where('status', '==', 'pending').count().get(),
    adminDb.collection('adminProfiles').where('status', '==', 'active').count().get(),
  ]);

  let recentAdminActivities: any[] = [];
  if (actor.isSuperAdmin || actor.permissions?.viewAuditLogs === true) {
    const logsSnap = await adminDb
      .collection('adminAuditLogs')
      .orderBy('timestamp', 'desc')
      .limit(10)
      .get();
    recentAdminActivities = logsSnap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        actorUid: d.actorUid || '',
        actorEmail: d.actorEmail || '',
        action: d.action || '',
        targetCollection: d.targetCollection || '',
        targetId: d.targetId || '',
        details: d.details || {},
        result: d.result || 'SUCCESS',
        timestamp: serializeTs(d.timestamp) || new Date().toISOString(),
      };
    });
  }

  return {
    success: true,
    metrics: {
      totalUsers: totalUsersAgg.data().count,
      activeUsers: activeUsersAgg.data().count,
      suspendedUsers: suspendedUsersAgg.data().count,
      totalEducationalContent: totalEduAgg.data().count,
      publishedContent: publishedEduAgg.data().count,
      draftContent: draftEduAgg.data().count,
      pendingReviews: pendingReviewsAgg.data().count,
      totalResearchPapers: totalPapersAgg.data().count,
      pendingResearchUpdates: pendingUpdatesAgg.data().count,
      activeAdmins: activeAdminsAgg.data().count,
      recentAdminActivities,
      generatedAt: new Date().toISOString(),
    },
  };
});

/**
 * Returns global app settings (initializes safe defaults if not present).
 */
export const getAppSettings = onCall(async (request) => {
  verifyAppCheckContext(request);
  const ref = adminDb.collection('appSettings').doc('global');
  const snap = await ref.get();

  if (!snap.exists) {
    const defaults = {
      maintenanceMode: false,
      registrationEnabled: true,
      publicContentEnabled: true,
      featureFlags: {
        lab3dEnabled: true,
        aiCompoundEngineEnabled: true,
        pptStudioEnabled: true,
        offlineCachingEnabled: true,
      },
      updatedBy: 'system',
      updatedAt: new Date().toISOString(),
    };
    return { success: true, settings: { id: 'global', ...defaults } };
  }

  const data = snap.data() as Record<string, any>;
  return {
    success: true,
    settings: {
      id: snap.id,
      maintenanceMode: Boolean(data.maintenanceMode),
      registrationEnabled: data.registrationEnabled !== false,
      publicContentEnabled: data.publicContentEnabled !== false,
      featureFlags: data.featureFlags || {},
      updatedBy: data.updatedBy || 'system',
      updatedAt: serializeTs(data.updatedAt),
    },
  };
});

/**
 * Admin with 'manageSystemSettings': Update global appSettings document.
 */
export const updateAppSettings = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageSystemSettings');
  const payload = request.data;
  if (!payload || typeof payload !== 'object') {
    throw new HttpsError('invalid-argument', 'Settings payload object is required.');
  }

  const ref = adminDb.collection('appSettings').doc('global');
  const existingSnap = await ref.get();
  const existing = existingSnap.exists ? (existingSnap.data() as Record<string, any>) : {};

  const nextSettings = {
    maintenanceMode:
      typeof payload.maintenanceMode === 'boolean'
        ? payload.maintenanceMode
        : Boolean(existing.maintenanceMode ?? false),
    registrationEnabled:
      typeof payload.registrationEnabled === 'boolean'
        ? payload.registrationEnabled
        : existing.registrationEnabled !== false,
    publicContentEnabled:
      typeof payload.publicContentEnabled === 'boolean'
        ? payload.publicContentEnabled
        : existing.publicContentEnabled !== false,
    featureFlags:
      payload.featureFlags && typeof payload.featureFlags === 'object'
        ? { ...(existing.featureFlags || {}), ...payload.featureFlags }
        : existing.featureFlags || {},
    updatedBy: actor.uid,
    updatedAt: FieldValue.serverTimestamp(),
  };

  await ref.set(nextSettings, { merge: true });

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'APP_SETTINGS_UPDATED',
    targetCollection: 'appSettings',
    targetId: 'global',
    details: {
      maintenanceMode: nextSettings.maintenanceMode,
      registrationEnabled: nextSettings.registrationEnabled,
      publicContentEnabled: nextSettings.publicContentEnabled,
    },
    result: 'SUCCESS',
  });

  return {
    success: true,
    settings: {
      id: 'global',
      ...nextSettings,
      updatedAt: new Date().toISOString(),
    },
  };
});

/**
 * Admin with 'viewAuditLogs': Paginated & filtered audit log query.
 */
export const getAuditLogs = onCall(async (request) => {
  await requireAdmin(request, 'viewAuditLogs');

  const rawPageSize = Number(request.data?.pageSize || 50);
  const pageSize = Math.min(100, Math.max(1, Number.isFinite(rawPageSize) ? rawPageSize : 50));
  const actionFilter = typeof request.data?.actionFilter === 'string' ? request.data.actionFilter.trim() : '';
  const resultFilter = typeof request.data?.resultFilter === 'string' ? request.data.resultFilter.trim() : '';
  const cursorId = typeof request.data?.cursorId === 'string' ? request.data.cursorId.trim() : '';

  let q: FirebaseFirestore.Query = adminDb.collection('adminAuditLogs');
  if (actionFilter && actionFilter !== 'ALL') {
    q = q.where('action', '==', actionFilter);
  }
  q = q.orderBy('timestamp', 'desc');

  if (cursorId) {
    const cursorDoc = await adminDb.collection('adminAuditLogs').doc(cursorId).get();
    if (cursorDoc.exists) {
      q = q.startAfter(cursorDoc);
    }
  }

  const snap = await q.limit(pageSize + 1).get();
  let logs = snap.docs.map((docSnap) => {
    const d = docSnap.data();
    return {
      id: docSnap.id,
      actorUid: d.actorUid || '',
      actorEmail: d.actorEmail || '',
      action: d.action || '',
      targetCollection: d.targetCollection || '',
      targetId: d.targetId || '',
      details: d.details || {},
      result: d.result || 'SUCCESS',
      timestamp: serializeTs(d.timestamp) || new Date().toISOString(),
    };
  });

  if (resultFilter && resultFilter !== 'ALL') {
    logs = logs.filter((l) => l.result === resultFilter);
  }

  const hasMore = snap.docs.length > pageSize;
  const page = logs.slice(0, pageSize);
  const nextCursorId = hasMore && page.length > 0 ? page[page.length - 1].id : null;

  return {
    success: true,
    logs: page,
    nextCursorId,
  };
});
