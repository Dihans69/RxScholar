import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { adminDb, FieldValue } from './firebaseAdmin';
import { requireAdmin } from './authGuards';
import { writeAuditLog } from './auditLogger';
import { assertNonEmptyString, slugify } from './types';

const ALLOWED_TYPES = new Set(['note', 'monograph', 'study_guide', 'mcq_set', 'lab_protocol', 'article']);
const ALLOWED_DIFFICULTIES = new Set(['beginner', 'intermediate', 'advanced']);

export const createEducationalContent = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageContent');

  const title = assertNonEmptyString(request.data?.title, 'title', 240);
  const description = assertNonEmptyString(request.data?.description, 'description', 1500);
  const category = assertNonEmptyString(request.data?.category, 'category', 120);
  const subcategory =
    typeof request.data?.subcategory === 'string' ? request.data.subcategory.trim().slice(0, 120) : '';
  const contentType = ALLOWED_TYPES.has(request.data?.contentType) ? request.data.contentType : 'note';
  const difficulty = ALLOWED_DIFFICULTIES.has(request.data?.difficulty)
    ? request.data.difficulty
    : 'intermediate';

  const rawContent = request.data?.content;
  if (!rawContent || (typeof rawContent !== 'string' && typeof rawContent !== 'object')) {
    throw new HttpsError('invalid-argument', "Field 'content' is required.");
  }

  const educationLevels = Array.isArray(request.data?.educationLevels)
    ? request.data.educationLevels.map((v: unknown) => String(v).trim()).filter(Boolean).slice(0, 10)
    : ['B.Pharm'];

  const references = Array.isArray(request.data?.references)
    ? request.data.references.slice(0, 50)
    : [];

  const slug =
    typeof request.data?.slug === 'string' && request.data.slug.trim()
      ? slugify(request.data.slug)
      : `${slugify(title)}-${Date.now().toString(36)}`;

  const docRef = adminDb.collection('educationalContent').doc();
  await docRef.set({
    title,
    slug,
    description,
    category,
    subcategory,
    educationLevels,
    contentType,
    difficulty,
    content: rawContent,
    references,
    status: 'draft',
    version: 1,
    createdBy: actor.uid,
    updatedBy: actor.uid,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
    publishedAt: null,
  });

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'EDUCATIONAL_CONTENT_CREATED',
    targetCollection: 'educationalContent',
    targetId: docRef.id,
    details: { title, category, contentType },
    result: 'SUCCESS',
  });

  return { success: true, contentId: docRef.id };
});

export const updateEducationalContent = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageContent');
  const contentId = assertNonEmptyString(request.data?.contentId, 'contentId', 128);
  const updates = request.data?.updates;

  if (!updates || typeof updates !== 'object') {
    throw new HttpsError('invalid-argument', "Field 'updates' object is required.");
  }

  const changeSummary =
    typeof request.data?.changeSummary === 'string'
      ? request.data.changeSummary.trim().slice(0, 400)
      : 'Content updated by administrator';

  const contentRef = adminDb.collection('educationalContent').doc(contentId);
  const snap = await contentRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Educational content record not found.');
  }

  const prevData = snap.data() as Record<string, any>;
  const prevVersion = Number(prevData.version || 1);
  const nextVersion = prevVersion + 1;

  // Store immutable version history snapshot
  await adminDb.collection('contentVersions').add({
    contentId,
    collectionName: 'educationalContent',
    version: prevVersion,
    previousContent: {
      title: prevData.title,
      description: prevData.description,
      content: prevData.content,
      references: prevData.references || [],
      status: prevData.status,
    },
    changedBy: actor.uid,
    changeSummary,
    createdAt: FieldValue.serverTimestamp(),
  });

  const allowedFields = [
    'title',
    'description',
    'category',
    'subcategory',
    'educationLevels',
    'contentType',
    'difficulty',
    'content',
    'references',
  ];
  const patch: Record<string, unknown> = {
    version: nextVersion,
    updatedBy: actor.uid,
    updatedAt: FieldValue.serverTimestamp(),
  };

  for (const field of allowedFields) {
    if (updates[field] !== undefined) {
      patch[field] = updates[field];
    }
  }

  await contentRef.update(patch);

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'EDUCATIONAL_CONTENT_UPDATED',
    targetCollection: 'educationalContent',
    targetId: contentId,
    details: { version: nextVersion, changeSummary },
    result: 'SUCCESS',
  });

  return { success: true, version: nextVersion };
});

export const publishEducationalContent = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageContent');
  const contentId = assertNonEmptyString(request.data?.contentId, 'contentId', 128);
  const reviewComments =
    typeof request.data?.reviewComments === 'string'
      ? request.data.reviewComments.trim().slice(0, 500)
      : 'Approved for publication';

  const contentRef = adminDb.collection('educationalContent').doc(contentId);
  const snap = await contentRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Educational content document not found.');
  }

  const current = snap.data() as Record<string, any>;
  const version = Number(current.version || 1);

  await contentRef.update({
    status: 'published',
    updatedBy: actor.uid,
    updatedAt: FieldValue.serverTimestamp(),
    publishedAt: FieldValue.serverTimestamp(),
  });

  await adminDb.collection('contentReviews').add({
    contentId,
    contentCollection: 'educationalContent',
    submittedBy: current.createdBy || actor.uid,
    reviewerId: actor.uid,
    status: 'approved',
    comments: reviewComments,
    submittedAt: current.createdAt || FieldValue.serverTimestamp(),
    reviewedAt: FieldValue.serverTimestamp(),
  });

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'EDUCATIONAL_CONTENT_PUBLISHED',
    targetCollection: 'educationalContent',
    targetId: contentId,
    details: { version, reviewComments },
    result: 'SUCCESS',
  });

  return { success: true, version };
});

export const archiveEducationalContent = onCall(async (request) => {
  const actor = await requireAdmin(request, 'manageContent');
  const contentId = assertNonEmptyString(request.data?.contentId, 'contentId', 128);
  const reason =
    typeof request.data?.reason === 'string' ? request.data.reason.trim().slice(0, 400) : 'Archived by admin';

  const contentRef = adminDb.collection('educationalContent').doc(contentId);
  const snap = await contentRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Educational content document not found.');
  }

  await contentRef.update({
    status: 'archived',
    updatedBy: actor.uid,
    updatedAt: FieldValue.serverTimestamp(),
  });

  await writeAuditLog({
    actorUid: actor.uid,
    actorEmail: actor.email,
    action: 'EDUCATIONAL_CONTENT_ARCHIVED',
    targetCollection: 'educationalContent',
    targetId: contentId,
    details: { reason },
    result: 'SUCCESS',
  });

  return { success: true };
});
