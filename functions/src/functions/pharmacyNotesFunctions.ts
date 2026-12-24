import { GoogleGenAI } from '@google/genai';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { writeAuditLog } from '../auditLogger';
import { requireAdmin, requireAuthenticated } from '../authGuards';
import { adminDb } from '../firebaseAdmin';
import { resolveIntegrationRuntimeConfig } from '../integrations';

const geminiApiKeySecret = defineSecret('GEMINI_API_KEY');

async function resolveGeminiKey(): Promise<string> {
  const cfg = await resolveIntegrationRuntimeConfig('gemini');
  if (cfg.isEnabled && cfg.secrets.apiKey) return cfg.secrets.apiKey;
  return geminiApiKeySecret.value() || process.env.GEMINI_API_KEY || '';
}

export const savePharmacyNoteFn = onCall(async (request) => {
  const { uid } = requireAuthenticated(request);
  const data = (request.data || {}) as Record<string, any>;
  const noteId = String(data.id || `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const now = new Date().toISOString();

  const ref = adminDb.collection('pharmacyNotes').doc(noteId);
  const existing = await ref.get();
  if (existing.exists) {
    const existingData = existing.data() || {};
    if (existingData.ownerId !== uid) {
      throw new HttpsError('permission-denied', 'Cannot modify another user study note.');
    }
  }

  const nextRevision = existing.exists ? Number(existing.data()?.revisionNumber || 1) + 1 : 1;
  const record: Record<string, any> = {
    ...data,
    id: noteId,
    ownerId: uid,
    userId: uid,
    publicationStatus: existing.exists ? existing.data()?.publicationStatus || 'private' : 'private',
    originType:
      existing.exists &&
      (existing.data()?.originType === 'ai-generated' || existing.data()?.originType === 'admin-published')
        ? 'hybrid-edited'
        : data.originType || 'user-created',
    revisionNumber: nextRevision,
    createdAt: existing.exists ? existing.data()?.createdAt || now : now,
    updatedAt: now,
  };

  await ref.set(record, { merge: true });
  await ref.collection('versions').doc(`v_${nextRevision}_${Date.now()}`).set({
    noteId,
    ownerId: uid,
    versionNumber: nextRevision,
    label: String(data.versionLabel || `Revision ${nextRevision}`),
    title: String(record.title || 'Pharmacy Note'),
    sections: Array.isArray(record.sections) ? record.sections : [],
    wordCount: Number(record.wordCount || 0),
    createdBy: uid,
    createdAt: now,
  });

  return { success: true, note: record };
});

export const pharmacyNotesAIActionFn = onCall(
  { secrets: [geminiApiKeySecret], timeoutSeconds: 120, memory: '512MiB' },
  async (request) => {
    const { uid } = requireAuthenticated(request);
    const data = (request.data || {}) as Record<string, any>;

    const settingsSnap = await adminDb.collection('pharmacyAISettings').doc('global').get();
    const settings = settingsSnap.exists ? settingsSnap.data() || {} : {};
    if (settings.featureEnabled === false) {
      throw new HttpsError('failed-precondition', 'AI Pharmacy Notes feature is currently disabled by administrator.');
    }

    const apiKey = await resolveGeminiKey();
    if (!apiKey) {
      throw new HttpsError('failed-precondition', 'Gemini API key is not configured.');
    }

    const ai = new GoogleGenAI({ apiKey });
    const model = String(data.model || settings.activeModel || 'gemini-4-hydrogen');
    const prompt = String(data.prompt || '').trim();
    if (!prompt) throw new HttpsError('invalid-argument', 'Prompt text is required.');

    const started = Date.now();
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction:
          String(data.systemInstruction || '') ||
          'You are an authoritative academic pharmacy tutor. Never invent fake citations or unverified quantitative claims.',
        temperature: Number(settings.temperature ?? 0.25),
        topP: Number(settings.topP ?? 0.92),
        maxOutputTokens: Number(settings.maxOutputTokens ?? 4096),
      },
    });

    const usage = (response as any).usageMetadata || {};
    await adminDb.collection('pharmacyUsageLogs').add({
      ownerId: uid,
      action: String(data.action || 'cloud_fn_ai'),
      featureKey: String(data.featureKey || 'note_generation'),
      modelUsed: model,
      inputTokens: Number(usage.promptTokenCount || 0),
      outputTokens: Number(usage.candidatesTokenCount || 0),
      totalTokens: Number(usage.totalTokenCount || 0),
      latencyMs: Date.now() - started,
      success: true,
      timestamp: new Date().toISOString(),
    });

    return { success: true, text: response.text || '', modelUsed: model };
  }
);

export const savePharmacyUserSyllabusFn = onCall(async (request) => {
  const { uid } = requireAuthenticated(request);
  const data = (request.data || {}) as Record<string, any>;
  const id = String(data.id || `usyl_${Date.now()}`);
  const ref = adminDb.collection('pharmacyUserSyllabi').doc(id);
  const existing = await ref.get();
  if (existing.exists && existing.data()?.ownerId !== uid) {
    throw new HttpsError('permission-denied', 'Cannot overwrite another user syllabus.');
  }
  const now = new Date().toISOString();
  const payload = {
    ...data,
    id,
    ownerId: uid,
    origin: existing.exists ? existing.data()?.origin || 'user-uploaded' : 'user-uploaded',
    createdAt: existing.exists ? existing.data()?.createdAt || now : now,
    updatedAt: now,
  };
  await ref.set(payload, { merge: true });
  return { success: true, syllabus: payload };
});

export const submitPharmacyQuizAttemptFn = onCall(async (request) => {
  const { uid } = requireAuthenticated(request);
  const data = (request.data || {}) as Record<string, any>;
  const attemptId = `qatt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
  const payload = {
    ...data,
    id: attemptId,
    ownerId: uid,
    completedAt: new Date().toISOString(),
  };
  await adminDb.collection('pharmacyQuizAttempts').doc(attemptId).set(payload);
  return { success: true, attempt: payload };
});

export const reviewPharmacyFlashcardSM2Fn = onCall(async (request) => {
  const { uid } = requireAuthenticated(request);
  const data = (request.data || {}) as { cardId?: string; rating?: 'again' | 'hard' | 'good' | 'easy' };
  const cardId = String(data.cardId || '').trim();
  if (!cardId) throw new HttpsError('invalid-argument', 'cardId is required.');

  const ref = adminDb.collection('pharmacyFlashcards').doc(cardId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Flashcard not found.');
  const card = snap.data() as Record<string, any>;
  if (card.ownerId !== uid) throw new HttpsError('permission-denied', 'Cannot review another user flashcard.');

  const settingsSnap = await adminDb.collection('pharmacyAISettings').doc('global').get();
  const sm2 = (settingsSnap.data()?.spacedRepetition || {}) as Record<string, number>;
  const rating = data.rating || 'good';
  const quality = rating === 'again' ? 1 : rating === 'hard' ? 3 : rating === 'easy' ? 5 : 4;

  let ease = Number(card.easeFactor || sm2.defaultEaseFactor || 2.5);
  let reps = Number(card.repetitions || 0);
  let interval = Number(card.intervalDays || 0);

  if (quality < 3) {
    reps = 0;
    interval = sm2.firstIntervalDays || 1;
  } else {
    interval = reps === 0 ? sm2.firstIntervalDays || 1 : reps === 1 ? sm2.secondIntervalDays || 3 : Math.round(interval * ease);
    if (rating === 'easy') interval = Math.max(2, Math.round(interval * (sm2.easyBonusMultiplier || 1.3)));
    if (rating === 'hard') interval = Math.max(1, Math.round(interval * (sm2.hardIntervalMultiplier || 0.8)));
    reps += 1;
  }

  ease = Math.max(sm2.minEaseFactor || 1.3, Number((ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))).toFixed(2)));
  const now = new Date();
  const nextDate = new Date(now.getTime() + interval * 86_400_000).toISOString();

  await ref.set(
    {
      easeFactor: ease,
      repetitions: reps,
      intervalDays: interval,
      nextReviewDate: nextDate,
      lastReviewedAt: now.toISOString(),
      reviewCount: Number(card.reviewCount || 0) + 1,
      correctCount: Number(card.correctCount || 0) + (quality >= 3 ? 1 : 0),
      updatedAt: now.toISOString(),
    },
    { merge: true }
  );

  return { success: true, intervalDays: interval, easeFactor: ease, nextReviewDate: nextDate };
});

export const adminUpdatePharmacyConfigFn = onCall(async (request) => {
  const admin = await requireAdmin(request, 'managePharmacyNotes');
  const data = (request.data || {}) as { collection?: string; docId?: string; payload?: Record<string, any> };
  const allowedCollections = new Set([
    'pharmacySyllabusCatalog',
    'pharmacyNoteTemplates',
    'pharmacyPromptTemplates',
    'pharmacyAISettings',
    'pharmacySources',
    'pharmacyMembershipLimits',
  ]);
  if (!data.collection || !allowedCollections.has(data.collection) || !data.docId || !data.payload) {
    throw new HttpsError('invalid-argument', 'Valid collection, docId, and payload are required.');
  }

  const now = new Date().toISOString();
  await adminDb.collection(data.collection).doc(data.docId).set(
    { ...data.payload, updatedBy: admin.uid, updatedAt: now },
    { merge: true }
  );

  await writeAuditLog({
    actorUid: admin.uid,
    actorEmail: admin.email,
    action: `PHARMACY_ADMIN_UPDATE_${data.collection.toUpperCase()}`,
    targetCollection: data.collection,
    targetId: data.docId,
    details: { updatedKeys: Object.keys(data.payload) },
    result: 'SUCCESS',
  });

  return { success: true };
});

export const adminPublishPharmacyNoteFn = onCall(async (request) => {
  const admin = await requireAdmin(request, 'publishPharmacyNotes');
  const data = (request.data || {}) as {
    noteId?: string;
    action?: 'approve' | 'publish' | 'unpublish' | 'reject';
    reviewNotes?: string;
  };
  if (!data.noteId) throw new HttpsError('invalid-argument', 'noteId is required.');

  const ref = adminDb.collection('pharmacyNotes').doc(data.noteId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Pharmacy note not found.');

  const now = new Date().toISOString();
  const action = data.action || 'publish';
  const publicationStatus =
    action === 'publish'
      ? 'published'
      : action === 'approve'
      ? 'approved'
      : action === 'reject'
      ? 'rejected'
      : 'private';

  await ref.set(
    {
      publicationStatus,
      ...(action === 'publish' ? { originType: 'admin-published' } : {}),
      reviewedBy: admin.uid,
      reviewedAt: now,
      reviewNotes: data.reviewNotes || '',
      updatedAt: now,
    },
    { merge: true }
  );

  await writeAuditLog({
    actorUid: admin.uid,
    actorEmail: admin.email,
    action: `PHARMACY_NOTE_${action.toUpperCase()}`,
    targetCollection: 'pharmacyNotes',
    targetId: data.noteId,
    details: { publicationStatus },
    result: 'SUCCESS',
  });

  return { success: true, publicationStatus };
});
