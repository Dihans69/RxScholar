import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { adminDb } from '../firebaseAdmin';
import { requireAdmin, requireAuthenticated } from '../authGuards';
import { writeAuditLog } from '../auditLogger';
import {
  checkMembershipEntitlement,
  checkRevisionConflict,
  generateSecureShareToken,
  runServerWritingAIAction,
  type WritingAIAction,
} from '../writing/writingService';

const geminiApiKeySecret = defineSecret('GEMINI_API_KEY');

export const createWritingDocumentFn = onCall(async (request) => {
  const { uid } = requireAuthenticated(request);
  const data = (request.data || {}) as Record<string, any>;
  const title = String(data.title || '').trim();
  const docType = String(data.docType || '').trim();
  if (!title || !docType) {
    throw new HttpsError('invalid-argument', 'Document title and docType are required.');
  }

  const userSnap = await adminDb.collection('users').doc(uid).get();
  const planId = (userSnap.data()?.membership?.planId || 'free') as 'free' | 'premium' | 'professional';
  const existingDocsSnap = await adminDb
    .collection('writingDocuments')
    .where('ownerId', '==', uid)
    .where('isDeleted', '==', false)
    .get();

  const settingsSnap = await adminDb.collection('writingSettings').doc('global').get();
  const tierLimitsMap = settingsSnap.exists ? settingsSnap.data()?.tierLimits : undefined;

  const entitlement = checkMembershipEntitlement({
    planId,
    dailyAiCount: 0,
    activeDocumentsCount: existingDocsSnap.size,
    actionType: 'create-doc',
    tierLimitsMap,
  });
  if (!entitlement.allowed) {
    throw new HttpsError('resource-exhausted', entitlement.reason || 'Document quota exceeded.');
  }

  const now = new Date().toISOString();
  const docId = String(data.id || `wdoc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const sections = Array.isArray(data.sections) ? data.sections : [];
  const docPayload: Record<string, any> = {
    ...data,
    id: docId,
    ownerId: uid,
    userId: uid,
    title: title.slice(0, 400),
    docType: docType.slice(0, 120),
    status: data.status || 'draft',
    sections,
    isArchived: false,
    isDeleted: false,
    deletedAt: null,
    revisionNumber: 1,
    lastSavedAt: now,
    createdAt: now,
    updatedAt: now,
  };

  await adminDb.collection('writingDocuments').doc(docId).set(docPayload);
  await adminDb
    .collection('writingDocuments')
    .doc(docId)
    .collection('versions')
    .doc(`ver_1_${Date.now()}`)
    .set({
      id: `ver_1_${Date.now()}`,
      documentId: docId,
      ownerId: uid,
      revisionNumber: 1,
      label: 'Initial Version',
      snapshotType: 'manual',
      title: docPayload.title,
      sections,
      contentHtml: String(docPayload.contentHtml || ''),
      referencesCount: Array.isArray(docPayload.references) ? docPayload.references.length : 0,
      wordCount: Number(docPayload.targetWords || 0),
      createdBy: uid,
      createdAt: now,
      changeSummary: 'Document created',
    });

  return { success: true, document: docPayload };
});

export const updateWritingDocumentFn = onCall(async (request) => {
  const { uid } = requireAuthenticated(request);
  const data = (request.data || {}) as Record<string, any>;
  const docId = String(data.docId || '').trim();
  if (!docId) throw new HttpsError('invalid-argument', 'docId is required.');

  const ref = adminDb.collection('writingDocuments').doc(docId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Document not found.');

  const existing = snap.data() as Record<string, any>;
  const isOwner = existing.ownerId === uid;
  const isEditor = Array.isArray(existing.editorIds) && existing.editorIds.includes(uid);
  if (!isOwner && !isEditor) {
    throw new HttpsError('permission-denied', 'You do not have edit access to this document.');
  }

  try {
    checkRevisionConflict(Number(existing.revisionNumber || 1), data.expectedRevision);
  } catch (err: any) {
    throw new HttpsError('aborted', err.message);
  }

  const nextRevision = Number(existing.revisionNumber || 1) + 1;
  const now = new Date().toISOString();
  const updates = { ...(data.updates || {}) };
  delete updates.ownerId;
  delete updates.userId;
  delete updates.id;

  const updatedDoc = {
    ...existing,
    ...updates,
    revisionNumber: nextRevision,
    lastSavedAt: now,
    updatedAt: now,
  };
  await ref.set(updatedDoc, { merge: true });

  if (data.createSnapshot) {
    const verId = `ver_${nextRevision}_${Date.now()}`;
    await ref.collection('versions').doc(verId).set({
      id: verId,
      documentId: docId,
      ownerId: existing.ownerId,
      revisionNumber: nextRevision,
      label: String(data.snapshotLabel || `Revision ${nextRevision}`),
      snapshotType: data.snapshotType || 'auto',
      title: updatedDoc.title,
      sections: updatedDoc.sections || [],
      contentHtml: updatedDoc.contentHtml || '',
      referencesCount: Array.isArray(updatedDoc.references) ? updatedDoc.references.length : 0,
      wordCount: Number(updatedDoc.targetWords || 0),
      createdBy: uid,
      createdAt: now,
      changeSummary: String(data.changeSummary || 'Updated document'),
    });
  }

  return { success: true, document: updatedDoc, revisionNumber: nextRevision };
});

export const manageWritingShareLinkFn = onCall(async (request) => {
  const { uid } = requireAuthenticated(request);
  const { docId, permission } = (request.data || {}) as {
    docId?: string;
    permission?: 'private' | 'view' | 'comment' | 'edit';
  };
  if (!docId || !permission) {
    throw new HttpsError('invalid-argument', 'docId and permission are required.');
  }
  const ref = adminDb.collection('writingDocuments').doc(docId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Document not found.');
  if (snap.data()?.ownerId !== uid) {
    throw new HttpsError('permission-denied', 'Only document owner may manage share links.');
  }

  const now = new Date().toISOString();
  if (permission === 'private') {
    const oldToken = snap.data()?.shareSettings?.shareToken;
    if (oldToken) {
      await adminDb.collection('writingShareLinks').doc(oldToken).delete().catch(() => {});
    }
    const shareSettings = { isEnabled: false, permission: 'private', shareToken: '', updatedAt: now };
    await ref.update({ shareSettings, updatedAt: now });
    return { success: true, shareSettings };
  }

  const token = generateSecureShareToken();
  const shareSettings = { isEnabled: true, permission, shareToken: token, updatedAt: now };
  await adminDb.collection('writingShareLinks').doc(token).set({
    token,
    documentId: docId,
    ownerId: uid,
    permission,
    updatedAt: now,
  });
  await ref.update({ shareSettings, updatedAt: now });
  return { success: true, shareSettings };
});

export const resolveWritingShareTokenFn = onCall(async (request) => {
  const { token } = (request.data || {}) as { token?: string };
  if (!token || typeof token !== 'string') {
    throw new HttpsError('invalid-argument', 'Share token is required.');
  }
  const linkSnap = await adminDb.collection('writingShareLinks').doc(token).get();
  if (!linkSnap.exists) {
    throw new HttpsError('not-found', 'Share link invalid or revoked.');
  }
  const link = linkSnap.data()!;
  if (link.permission === 'private') {
    throw new HttpsError('permission-denied', 'Share access disabled.');
  }
  const docSnap = await adminDb.collection('writingDocuments').doc(link.documentId).get();
  if (!docSnap.exists) {
    throw new HttpsError('not-found', 'Shared document no longer exists.');
  }
  return { success: true, permission: link.permission, document: docSnap.data() };
});

export const writingAIActionFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 180 },
  async (request) => {
    const { uid } = requireAuthenticated(request);
    const data = (request.data || {}) as Record<string, any>;
    const action = String(data.action || 'auto-write') as WritingAIAction;

    const userSnap = await adminDb.collection('users').doc(uid).get();
    const planId = (userSnap.data()?.membership?.planId || 'free') as 'free' | 'premium' | 'professional';
    const settingsSnap = await adminDb.collection('writingSettings').doc('global').get();
    const settings = settingsSnap.exists ? settingsSnap.data() : undefined;

    if (settings?.studioEnabled === false) {
      throw new HttpsError('failed-precondition', 'Writing Studio is currently disabled by administrator.');
    }

    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const todayLogs = await adminDb
      .collection('writingUsageLogs')
      .where('userId', '==', uid)
      .where('timestamp', '>=', startOfDay.toISOString())
      .get();

    const entitlement = checkMembershipEntitlement({
      planId,
      dailyAiCount: todayLogs.size,
      actionType: 'ai',
      tierLimitsMap: settings?.tierLimits,
    });
    if (!entitlement.allowed) {
      throw new HttpsError('resource-exhausted', entitlement.reason || 'Daily AI quota reached.');
    }

    const res = await runServerWritingAIAction({
      action,
      documentType: String(data.documentType || 'research-paper'),
      title: String(data.title || 'Untitled Manuscript'),
      sectionTitle: data.sectionTitle,
      text: data.text,
      instructions: data.instructions,
      mode: data.mode,
      languageLevel: data.languageLevel,
      question: data.question,
      attachedSources: data.attachedSources,
      sections: data.sections,
      referencesCount: data.referencesCount,
    });

    const logId = `wlog_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await adminDb.collection('writingUsageLogs').doc(logId).set({
      id: logId,
      userId: uid,
      documentId: data.documentId || null,
      toolKey: action,
      requestedModel: res.requestedModel,
      executedModel: res.modelUsed,
      fallbackUsed: res.fallbackUsed,
      inputTokens: res.inputTokens,
      outputTokens: res.outputTokens,
      totalTokens: res.totalTokens,
      estimatedCostUsd: res.estimatedCostUsd,
      timestamp: new Date().toISOString(),
    });

    return { success: true, result: res };
  }
);

export const adminUpdateWritingSettingsFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageAIWritingSettings');
  const patch = (request.data || {}) as Record<string, any>;
  const now = new Date().toISOString();
  const ref = adminDb.collection('writingSettings').doc('global');
  const snap = await ref.get();
  const next = { ...(snap.exists ? snap.data() : {}), ...patch, id: 'global', updatedBy: actor.uid, updatedAt: now };
  await ref.set(next, { merge: true });
  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'WRITING_SETTINGS_UPDATED',
    targetCollection: 'writingSettings',
    targetId: 'global',
    details: { keys: Object.keys(patch) },
    result: 'SUCCESS',
  });
  return { success: true, settings: next };
});

export const adminUpsertWritingDocTypeFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageDocumentTypes');
  const data = (request.data || {}) as Record<string, any>;
  const typeId = String(data.id || '').trim();
  if (!typeId) throw new HttpsError('invalid-argument', 'Document type id is required.');
  const payload = { ...data, id: typeId, updatedBy: actor.uid, updatedAt: new Date().toISOString() };
  await adminDb.collection('writingDocumentTypes').doc(typeId).set(payload, { merge: true });
  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'WRITING_DOC_TYPE_UPSERTED',
    targetCollection: 'writingDocumentTypes',
    targetId: typeId,
    details: { label: data.label },
    result: 'SUCCESS',
  });
  return { success: true, documentType: payload };
});

export const adminUpsertWritingPromptFn = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageWritingPrompts');
  const data = (request.data || {}) as Record<string, any>;
  const promptId = String(data.id || '').trim();
  if (!promptId) throw new HttpsError('invalid-argument', 'Prompt id is required.');
  const ref = adminDb.collection('writingPromptTemplates').doc(promptId);
  const existingSnap = await ref.get();
  const nextVersion = existingSnap.exists ? Number(existingSnap.data()?.currentVersion || 1) + 1 : 1;
  const payload = {
    ...data,
    id: promptId,
    currentVersion: nextVersion,
    updatedBy: actor.uid,
    updatedAt: new Date().toISOString(),
  };
  await ref.set(payload, { merge: true });
  return { success: true, prompt: payload };
});

export const adminGetWritingAnalyticsFn = onCall(async (request) => {
  await requireAdmin(request, 'viewWritingAnalytics');
  const [docsSnap, logsSnap] = await Promise.all([
    adminDb.collection('writingDocuments').limit(500).get(),
    adminDb.collection('writingUsageLogs').orderBy('timestamp', 'desc').limit(200).get(),
  ]);
  const logs = logsSnap.docs.map((d) => d.data());
  const totalTokens = logs.reduce((s, l) => s + Number(l.totalTokens || 0), 0);
  const totalCostUsd = logs.reduce((s, l) => s + Number(l.estimatedCostUsd || 0), 0);
  const byDocType: Record<string, number> = {};
  docsSnap.docs.forEach((d) => {
    const dt = String(d.data().docType || 'unknown');
    byDocType[dt] = (byDocType[dt] || 0) + 1;
  });
  return {
    success: true,
    analytics: {
      totalDocuments: docsSnap.size,
      totalAiRequests: logs.length,
      totalTokens,
      totalEstimatedCostUsd: Number(totalCostUsd.toFixed(6)),
      byDocType,
      recentLogs: logs.slice(0, 25),
    },
  };
});
