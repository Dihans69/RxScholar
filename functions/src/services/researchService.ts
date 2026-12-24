import { adminDb } from '../firebaseAdmin';
import { searchPubMedIds } from '../integrations/pubmed/pubmedSearch';
import { fetchPubMedArticlesByPmids, fetchRelatedPubMedIds } from '../integrations/pubmed/pubmedFetch';
import { annotateDuplicateArticles } from './researchDeduplication';
import { importAllByQuery, importPubMedPmidsBatch } from '../integrations/pubmed/pubmedImport';
import type {
  PaperPublicationStatus,
  PubMedArticleRecord,
  PubMedImportSummary,
  PubMedSearchInput,
  ResearchPaperRecordDoc,
  ResearchTopicRecordDoc,
} from '../types';

export interface PubMedSearchResponsePayload {
  items: PubMedArticleRecord[];
  totalCount: number;
  retstart: number;
  retmax: number;
  queryUsed: string;
  queryTranslation?: string;
  source: 'pubmed';
  executedAt: string;
}

export async function executePubMedSearch(
  input: PubMedSearchInput
): Promise<PubMedSearchResponsePayload> {
  const esearch = await searchPubMedIds(input);
  if (esearch.pmids.length === 0) {
    return {
      items: [],
      totalCount: esearch.totalCount,
      retstart: esearch.retstart,
      retmax: esearch.retmax,
      queryUsed: esearch.queryUsed,
      queryTranslation: esearch.queryTranslation,
      source: 'pubmed',
      executedAt: new Date().toISOString(),
    };
  }

  const fetchedArticles = await fetchPubMedArticlesByPmids(esearch.pmids, {
    verifyPmcLinkouts: true,
  });
  const annotated = await annotateDuplicateArticles(fetchedArticles);

  return {
    items: annotated,
    totalCount: esearch.totalCount,
    retstart: esearch.retstart,
    retmax: esearch.retmax,
    queryUsed: esearch.queryUsed,
    queryTranslation: esearch.queryTranslation,
    source: 'pubmed',
    executedAt: new Date().toISOString(),
  };
}

export async function importSelectedPubMedPapers(params: {
  pmids: string[];
  articles?: PubMedArticleRecord[];
  topicId?: string;
  researchArea?: string;
  queryUsed?: string;
  actorId: string;
  defaultPublicationStatus?: PaperPublicationStatus;
}): Promise<PubMedImportSummary> {
  return importPubMedPmidsBatch({
    pmids: params.pmids,
    articles: params.articles,
    topicId: params.topicId,
    researchArea: params.researchArea,
    queryUsed: params.queryUsed,
    actorId: params.actorId,
    defaultPublicationStatus: params.defaultPublicationStatus || 'pending_review',
    verifyPmcLinkouts: true,
  });
}

export async function importAllPubMedResults(params: {
  searchInput: PubMedSearchInput;
  topicId?: string;
  researchArea?: string;
  actorId: string;
  maxImportCap?: number;
  defaultPublicationStatus?: PaperPublicationStatus;
}): Promise<PubMedImportSummary> {
  return importAllByQuery(params);
}

export async function listImportedResearchPapers(filters?: {
  search?: string;
  category?: string;
  publicationStatus?: string;
  verificationStatus?: string;
  fullTextAvailability?: string;
  journal?: string;
  topicId?: string;
  limitCount?: number;
}): Promise<{ items: ResearchPaperRecordDoc[]; total: number }> {
  let query: FirebaseFirestore.Query = adminDb.collection('researchPapers');
  if (filters?.publicationStatus && filters.publicationStatus !== 'all') {
    query = query.where('publicationStatus', '==', filters.publicationStatus);
  }
  const snap = await query.orderBy('createdAt', 'desc').limit(250).get();
  let items = snap.docs.map((d) => ({
    ...(d.data() as ResearchPaperRecordDoc),
    id: d.id,
    paperId: d.data().paperId || d.id,
  }));

  if (filters?.category && filters.category !== 'all') {
    const targetCat = filters.category.toLowerCase();
    items = items.filter((p) => (p.researchArea || '').toLowerCase() === targetCat);
  }
  if (filters?.verificationStatus && filters.verificationStatus !== 'all') {
    const targetVer = filters.verificationStatus.toLowerCase();
    items = items.filter((p) => String(p.verificationStatus || '').toLowerCase() === targetVer);
  }
  if (filters?.fullTextAvailability && filters.fullTextAvailability !== 'all') {
    items = items.filter((p) => p.fullTextAvailability === filters.fullTextAvailability);
  }
  if (filters?.journal && filters.journal !== 'all') {
    const jLower = filters.journal.toLowerCase();
    items = items.filter((p) => (p.journal || '').toLowerCase() === jLower);
  }
  if (filters?.topicId && filters.topicId !== 'all') {
    items = items.filter((p) => Array.isArray(p.topicIds) && p.topicIds.includes(filters.topicId!));
  }
  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    items = items.filter(
      (p) =>
        (p.title || '').toLowerCase().includes(q) ||
        (p.abstract || '').toLowerCase().includes(q) ||
        (p.pmid || '').toLowerCase().includes(q) ||
        (p.doi || '').toLowerCase().includes(q) ||
        (p.journal || '').toLowerCase().includes(q) ||
        (p.authors || []).some((a) => a.toLowerCase().includes(q)) ||
        (p.keywords || []).some((k) => k.toLowerCase().includes(q))
    );
  }

  const limitCount = Math.max(1, Math.min(100, filters?.limitCount || 50));
  return {
    items: items.slice(0, limitCount),
    total: items.length,
  };
}

/**
 * Edit only permitted editorial metadata fields while strictly preserving original provenance.
 */
export async function updateImportedPaperMetadata(params: {
  paperId: string;
  researchArea?: string;
  keywords?: string[];
  topicIds?: string[];
  editorialNotes?: string;
  actorId: string;
}): Promise<ResearchPaperRecordDoc> {
  const ref = adminDb.collection('researchPapers').doc(params.paperId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new Error(`Research paper '${params.paperId}' not found.`);
  }
  const existing = snap.data() as ResearchPaperRecordDoc;
  const now = new Date().toISOString();

  const patch: Partial<ResearchPaperRecordDoc> = {
    updatedAt: now,
    // Preserve provenance explicitly
    provenance: existing.provenance,
  };
  if (typeof params.researchArea === 'string' && params.researchArea.trim()) {
    patch.researchArea = params.researchArea.trim();
  }
  if (Array.isArray(params.keywords)) {
    patch.keywords = params.keywords.map((k) => String(k).trim()).filter(Boolean).slice(0, 25);
  }
  if (Array.isArray(params.topicIds)) {
    patch.topicIds = Array.from(new Set(params.topicIds.map((t) => String(t).trim()).filter(Boolean)));
  }
  if (typeof params.editorialNotes === 'string') {
    patch.editorialNotes = params.editorialNotes.trim().slice(0, 2000);
  }

  await ref.update(patch);
  const updated = await ref.get();
  return { ...(updated.data() as ResearchPaperRecordDoc), id: updated.id };
}

export async function updatePaperPublicationWorkflow(params: {
  paperId: string;
  action: 'approve_publish' | 'mark_pending_review' | 'archive' | 'reject';
  editorialNotes?: string;
  actorId: string;
}): Promise<ResearchPaperRecordDoc> {
  const ref = adminDb.collection('researchPapers').doc(params.paperId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new Error(`Research paper '${params.paperId}' not found.`);
  }

  const now = new Date().toISOString();
  let publicationStatus: PaperPublicationStatus = 'pending_review';
  let verificationStatus: ResearchPaperRecordDoc['verificationStatus'] | undefined;

  if (params.action === 'approve_publish') {
    publicationStatus = 'published';
    verificationStatus = 'Verified';
  } else if (params.action === 'mark_pending_review') {
    publicationStatus = 'pending_review';
  } else if (params.action === 'archive') {
    publicationStatus = 'archived';
  } else if (params.action === 'reject') {
    publicationStatus = 'rejected';
    verificationStatus = 'rejected';
  }

  await ref.update({
    publicationStatus,
    ...(verificationStatus ? { verificationStatus } : {}),
    ...(params.action === 'approve_publish'
      ? { approvedBy: params.actorId, approvedAt: now }
      : {}),
    ...(typeof params.editorialNotes === 'string'
      ? { editorialNotes: params.editorialNotes.trim().slice(0, 2000) }
      : {}),
    updatedAt: now,
  });

  const updated = await ref.get();
  return { ...(updated.data() as ResearchPaperRecordDoc), id: updated.id };
}

export async function getPaperRelatedPubMedRecords(pmid: string): Promise<PubMedArticleRecord[]> {
  const relatedIds = await fetchRelatedPubMedIds(pmid, 6);
  if (relatedIds.length === 0) return [];
  return fetchPubMedArticlesByPmids(relatedIds, { verifyPmcLinkouts: false });
}

export async function listResearchTopics(): Promise<ResearchTopicRecordDoc[]> {
  const snap = await adminDb.collection('researchTopics').orderBy('updatedAt', 'desc').limit(100).get();
  return snap.docs.map((d) => ({
    ...(d.data() as ResearchTopicRecordDoc),
    id: d.id,
  }));
}

export async function upsertResearchTopic(params: {
  id?: string;
  topicName: string;
  description?: string;
  category: string;
  keywords: string[];
  searchQuery: string;
  updateFrequency: 'daily' | 'weekly' | 'monthly' | 'manual';
  isActive: boolean;
  autoDiscoveryEnabled?: boolean;
  dateWindowDays?: number;
  overlapHours?: number;
  maxResultsPerRun?: number;
  sortBy?: 'most_recent' | 'publication_date' | 'best_match';
  actorId: string;
}): Promise<ResearchTopicRecordDoc> {
  const now = new Date().toISOString();
  const topicId =
    params.id?.trim() ||
    `topic_${params.topicName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 48)}_${Date.now().toString(36)}`;

  const ref = adminDb.collection('researchTopics').doc(topicId);
  const existingSnap = await ref.get();
  const existing = existingSnap.exists ? (existingSnap.data() as Partial<ResearchTopicRecordDoc>) : null;

  const doc: ResearchTopicRecordDoc = {
    id: topicId,
    topicName: params.topicName.trim(),
    name: params.topicName.trim(),
    description: (params.description || '').trim(),
    category: params.category.trim() || 'Pharmacology',
    researchCategory: params.category.trim() || 'Pharmacology',
    keywords: params.keywords.map((k) => k.trim()).filter(Boolean),
    searchQuery: params.searchQuery.trim(),
    pubmedQuery: params.searchQuery.trim(),
    updateFrequency: params.updateFrequency,
    isActive: Boolean(params.isActive),
    enabled: Boolean(params.isActive),
    autoDiscoveryEnabled: params.autoDiscoveryEnabled ?? params.isActive,
    dateWindowDays: Math.max(1, Math.min(365, Number(params.dateWindowDays || 14))),
    overlapHours: Math.max(1, Math.min(168, Number(params.overlapHours || 24))),
    maxResultsPerRun: Math.max(5, Math.min(100, Number(params.maxResultsPerRun || 20))),
    sortBy: params.sortBy || 'most_recent',
    lastCheckedAt: existing?.lastCheckedAt ?? null,
    lastUpdatedAt: now,
    lastSearchAt: existing?.lastSearchAt ?? null,
    lastSuccessfulImportAt: existing?.lastSuccessfulImportAt ?? null,
    importedCount: existing?.importedCount ?? 0,
    createdBy: existing?.createdBy || params.actorId,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  await ref.set(doc, { merge: true });
  return doc;
}

export async function deleteResearchTopic(topicId: string): Promise<void> {
  await adminDb.collection('researchTopics').doc(topicId).delete();
}
