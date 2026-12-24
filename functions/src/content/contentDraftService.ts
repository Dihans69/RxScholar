import { HttpsError } from 'firebase-functions/v2/https';
import { adminDb } from '../firebaseAdmin';
import {
  AIConfigurationDoc,
  AIFeatureKey,
  AIGeneratedContentDoc,
  AIGroundingCitation,
  AIReviewStatus,
  DiagramSpecification,
} from '../types';
import { getAIConfiguration } from '../ai/aiConfiguration';
import { validateMcqSet } from '../ai/aiValidationService';

export async function saveGeneratedContentDraft(input: {
  contentType: AIGeneratedContentDoc['contentType'];
  featureKey: AIFeatureKey;
  title: string;
  category: string;
  educationLevel: string;
  difficulty: string;
  writingStyle: string;
  language: string;
  summary: string;
  structuredBody: Record<string, unknown>;
  markdownBody: string;
  diagramSpecs: DiagramSpecification[];
  sourcePaperIds: string[];
  citations: AIGroundingCitation[];
  sourceBasis: AIGeneratedContentDoc['sourceBasis'];
  verificationNotes: string;
  modelUsed: string;
  requestedModel: string;
  fallbackUsed: boolean;
  promptId: string;
  promptVersion: number;
  outputTemplateId?: string | null;
  tokenUsage: AIGeneratedContentDoc['tokenUsage'];
  actorUid: string;
  configOverride?: AIConfigurationDoc;
}): Promise<AIGeneratedContentDoc> {
  const config = input.configOverride || (await getAIConfiguration());

  let initialStatus: AIReviewStatus = 'draft';
  if (!config.policies.requireManualReviewBeforePublish) {
    if (input.contentType === 'pharmacy_note' && config.policies.autoPublishGeneratedNotes) {
      initialStatus = 'published';
    } else if (input.contentType === 'mcq_set' && config.policies.autoPublishMcqs) {
      initialStatus = 'published';
    }
  }

  const contentId = `aic_${input.contentType}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();

  const doc: AIGeneratedContentDoc = {
    id: contentId,
    contentId,
    contentType: input.contentType,
    featureKey: input.featureKey,
    title: input.title.trim(),
    slug: input.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 110),
    category: input.category,
    educationLevel: input.educationLevel,
    difficulty: input.difficulty,
    writingStyle: input.writingStyle,
    language: input.language,
    summary: input.summary,
    structuredBody: input.structuredBody,
    markdownBody: input.markdownBody,
    diagramSpecs: input.diagramSpecs,
    sourcePaperIds: input.sourcePaperIds,
    citations: input.citations,
    sourceBasis: input.sourceBasis,
    verificationNotes: input.verificationNotes,
    publicationStatus: initialStatus,
    publishedAt: initialStatus === 'published' ? now : null,
    version: 1,
    previousVersions: [],
    modelUsed: input.modelUsed,
    requestedModel: input.requestedModel,
    fallbackUsed: input.fallbackUsed,
    promptId: input.promptId,
    promptVersion: input.promptVersion,
    outputTemplateId: input.outputTemplateId || null,
    tokenUsage: input.tokenUsage,
    createdBy: input.actorUid,
    updatedBy: input.actorUid,
    createdAt: now,
    updatedAt: now,
  };

  await adminDb.collection('aiGeneratedContent').doc(contentId).set(doc);
  return doc;
}

export async function listGeneratedContent(filters?: {
  contentType?: string;
  publicationStatus?: string;
  category?: string;
  limitCount?: number;
}): Promise<AIGeneratedContentDoc[]> {
  const snap = await adminDb
    .collection('aiGeneratedContent')
    .orderBy('createdAt', 'desc')
    .limit(Math.max(10, Math.min(200, filters?.limitCount ?? 80)))
    .get();

  let items = snap.docs.map((d) => d.data() as AIGeneratedContentDoc);
  if (filters?.contentType && filters.contentType !== 'all') {
    items = items.filter((i) => i.contentType === filters.contentType);
  }
  if (filters?.publicationStatus && filters.publicationStatus !== 'all') {
    items = items.filter((i) => i.publicationStatus === filters.publicationStatus);
  }
  if (filters?.category && filters.category !== 'all') {
    items = items.filter((i) => i.category.toLowerCase() === filters.category!.toLowerCase());
  }
  return items;
}

export async function reviewGeneratedContentAction(input: {
  contentId: string;
  action: 'submit_review' | 'approve' | 'reject' | 'request_revision' | 'publish' | 'edit';
  reviewComments?: string;
  title?: string;
  markdownBody?: string;
  structuredBody?: Record<string, unknown>;
  actorUid: string;
  canApprove: boolean;
  canPublish: boolean;
}): Promise<AIGeneratedContentDoc> {
  const ref = adminDb.collection('aiGeneratedContent').doc(input.contentId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', `Generated content '${input.contentId}' not found.`);
  }
  const current = snap.data() as AIGeneratedContentDoc;
  const now = new Date().toISOString();

  if ((input.action === 'approve' || input.action === 'reject' || input.action === 'request_revision') && !input.canApprove) {
    throw new HttpsError('permission-denied', 'Permission approveAIContent is required for content review decisions.');
  }
  if (input.action === 'publish' && !input.canPublish) {
    throw new HttpsError('permission-denied', 'Permission publishAIContent is required to publish AI content.');
  }

  let nextStatus: AIReviewStatus = current.publicationStatus;
  if (input.action === 'submit_review') nextStatus = 'pending_review';
  else if (input.action === 'approve') nextStatus = 'approved';
  else if (input.action === 'reject') nextStatus = 'rejected';
  else if (input.action === 'request_revision') nextStatus = 'revision_requested';
  else if (input.action === 'publish') {
    const config = await getAIConfiguration();
    if (
      config.policies.requireManualReviewBeforePublish &&
      current.publicationStatus !== 'approved' &&
      current.publicationStatus !== 'published'
    ) {
      throw new HttpsError(
        'failed-precondition',
        'Manual approval is required before publishing AI-generated content under active Admin policy.'
      );
    }
    if (current.contentType === 'mcq_set') {
      const check = validateMcqSet((current.structuredBody as Record<string, unknown>)?.mcqs);
      if (check.validMcqs.length === 0) {
        throw new HttpsError('failed-precondition', 'Cannot publish MCQ set with 0 validated 4-option MCQs.');
      }
    }
    nextStatus = 'published';
  }

  const prevVersions = Array.isArray(current.previousVersions) ? [...current.previousVersions] : [];
  let nextVersion = current.version || 1;

  if (
    input.title !== undefined ||
    input.markdownBody !== undefined ||
    input.structuredBody !== undefined
  ) {
    prevVersions.unshift({
      version: current.version || 1,
      title: current.title,
      structuredBody: current.structuredBody,
      markdownBody: current.markdownBody,
      savedAt: now,
      savedBy: input.actorUid,
      note: input.reviewComments || 'Edited prior to publication',
    });
    nextVersion += 1;
  }

  let publishedTargetCollection = current.publishedTargetCollection || null;
  let publishedTargetId = current.publishedTargetId || null;

  if (nextStatus === 'published') {
    const eduId = `ai_${current.contentId}`;
    await adminDb.collection('educationalContent').doc(eduId).set({
      id: eduId,
      title: input.title?.trim() || current.title,
      slug: current.slug,
      description: current.summary || current.title,
      category: current.category,
      subcategory: current.contentType,
      educationLevels: [current.educationLevel],
      contentType:
        current.contentType === 'pharmacy_note'
          ? 'note'
          : current.contentType === 'mcq_set'
          ? 'mcq_set'
          : current.contentType === 'tutorial'
          ? 'lab_protocol'
          : 'article',
      difficulty: current.difficulty.toLowerCase().includes('begin')
        ? 'beginner'
        : current.difficulty.toLowerCase().includes('adv')
        ? 'advanced'
        : 'intermediate',
      content: {
        markdownBody: input.markdownBody ?? current.markdownBody,
        structuredBody: input.structuredBody ?? current.structuredBody,
        diagramSpecs: current.diagramSpecs,
        sourceBasis: current.sourceBasis,
        modelUsed: current.modelUsed,
      },
      references: current.citations.map((c) => ({
        title: c.title,
        source: c.journal || 'PubMed',
        url: c.sourceUrl,
        doi: c.doi,
        pmid: c.pmid,
      })),
      status: 'published',
      version: nextVersion,
      createdBy: current.createdBy,
      updatedBy: input.actorUid,
      createdAt: current.createdAt,
      updatedAt: now,
      publishedAt: now,
    });
    publishedTargetCollection = 'educationalContent';
    publishedTargetId = eduId;
  }

  const nextDoc: AIGeneratedContentDoc = {
    ...current,
    title: input.title?.trim() || current.title,
    markdownBody: input.markdownBody ?? current.markdownBody,
    structuredBody: input.structuredBody ?? current.structuredBody,
    publicationStatus: nextStatus,
    reviewComments: input.reviewComments ?? current.reviewComments,
    reviewedBy: ['approve', 'reject', 'request_revision', 'publish'].includes(input.action)
      ? input.actorUid
      : current.reviewedBy,
    reviewedAt: ['approve', 'reject', 'request_revision', 'publish'].includes(input.action)
      ? now
      : current.reviewedAt,
    publishedTargetCollection,
    publishedTargetId,
    publishedAt: nextStatus === 'published' ? now : current.publishedAt,
    version: nextVersion,
    previousVersions: prevVersions.slice(0, 15),
    updatedBy: input.actorUid,
    updatedAt: now,
  };

  await ref.set(nextDoc);
  return nextDoc;
}

export async function restoreGeneratedContentVersion(
  contentId: string,
  targetVersion: number,
  actorUid: string
): Promise<AIGeneratedContentDoc> {
  const ref = adminDb.collection('aiGeneratedContent').doc(contentId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', `Content '${contentId}' not found.`);
  }
  const current = snap.data() as AIGeneratedContentDoc;
  const match = (current.previousVersions || []).find((v) => v.version === targetVersion);
  if (!match) {
    throw new HttpsError('not-found', `Version v${targetVersion} not found for '${contentId}'.`);
  }
  return reviewGeneratedContentAction({
    contentId,
    action: 'edit',
    title: match.title,
    markdownBody: match.markdownBody,
    structuredBody: match.structuredBody,
    reviewComments: `Restored from version v${targetVersion}`,
    actorUid,
    canApprove: true,
    canPublish: true,
  });
}
