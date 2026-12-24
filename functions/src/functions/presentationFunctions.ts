import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { adminDb } from '../firebaseAdmin';
import { requireAdmin } from '../authGuards';

export const savePresentationFn = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required to save presentations.');
  }
  const uid = request.auth.uid;
  const deck = request.data?.presentation;
  if (!deck || typeof deck !== 'object' || !deck.id || !deck.title) {
    throw new HttpsError('invalid-argument', 'Valid presentation payload with id and title is required.');
  }
  const ref = adminDb.collection('presentations').doc(String(deck.id));
  const snap = await ref.get();
  if (snap.exists && snap.data()?.ownerId !== uid) {
    throw new HttpsError('permission-denied', 'You can only update presentations you own.');
  }

  const now = new Date().toISOString();
  const nextVersion = snap.exists ? Number(snap.data()?.versionNumber || 1) + 1 : 1;
  const record = {
    ...deck,
    ownerId: uid,
    versionNumber: nextVersion,
    updatedAt: now,
    createdAt: snap.exists ? snap.data()?.createdAt || now : now,
  };
  await ref.set(record, { merge: true });
  await adminDb.collection('presentationVersions').add({
    presentationId: deck.id,
    ownerId: uid,
    versionNumber: nextVersion,
    label: request.data?.versionLabel || 'Cloud sync',
    createdBy: request.auth.token?.email || uid,
    createdAt: now,
    snapshot: record,
  });
  return { success: true, presentation: record };
});

export const logPresentationExportFn = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  const now = new Date().toISOString();
  const rec = {
    presentationId: String(request.data?.presentationId || 'unknown'),
    userId: request.auth.uid,
    format: String(request.data?.format || 'pptx'),
    slideCount: Number(request.data?.slideCount || 0),
    includedAnimations: Boolean(request.data?.includedAnimations),
    included3DSnapshots: Boolean(request.data?.included3DSnapshots),
    compatibilityNotes: String(request.data?.compatibilityNotes || ''),
    exportedAt: now,
  };
  const added = await adminDb.collection('presentationExports').add(rec);
  return { success: true, exportId: added.id };
});

export const upsertPresentation3DModelFn = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  const model = request.data?.model;
  if (!model || !model.id || !model.name || !model.format) {
    throw new HttpsError('invalid-argument', 'Model id, name, and format are required.');
  }
  const ref = adminDb.collection('presentation3DModels').doc(String(model.id));
  const existing = await ref.get();
  if (existing.exists && existing.data()?.uploadedBy !== request.auth.uid) {
    await requireAdmin(request, 'manageWritingStudio');
  }
  const saved = {
    ...model,
    uploadedBy: existing.exists ? existing.data()?.uploadedBy : request.auth.uid,
    updatedAt: new Date().toISOString(),
  };
  await ref.set(saved, { merge: true });
  return { success: true, model: saved };
});

export const adminManagePresentationConfigFn = onCall(async (request) => {
  const adminActor = await requireAdmin(request, 'manageWritingStudio');
  const now = new Date().toISOString();
  const patch = request.data?.settings || {};
  await adminDb.collection('presentationSettings').doc('global').set(
    {
      ...patch,
      updatedAt: now,
      updatedBy: adminActor.email || adminActor.uid,
    },
    { merge: true }
  );
  await adminDb.collection('presentationAuditLogs').add({
    actorUid: adminActor.uid,
    actorEmail: adminActor.email || '',
    action: 'UPDATE_PRESENTATION_SETTINGS',
    targetType: 'presentationSettings',
    targetId: 'global',
    timestamp: now,
  });
  return { success: true };
});
