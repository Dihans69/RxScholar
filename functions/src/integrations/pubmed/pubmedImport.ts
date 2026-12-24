import { adminDb } from '../../firebaseAdmin';
import { fetchPubMedArticlesByPmids, fetchRelatedPubMedIds } from './pubmedFetch';
import { normalizeDoi, normalizeTitleForMatch } from './pubmedParser';
import { searchPubMedIds } from './pubmedSearch';
import { checkDuplicatePaper } from '../../services/researchDeduplication';
import {
  acquireTopicLock,
  completeResearchJob,
  createResearchJob,
  failResearchJob,
  isJobCancelled,
  releaseTopicLock,
} from '../../services/researchJobService';
import type {
  PaperPublicationStatus,
  PubMedArticleRecord,
  PubMedImportSummary,
  PubMedSearchInput,
  ResearchPaperRecordDoc,
} from '../../types';

const MAX_BATCH_OPS = 400; // Strictly under Firestore 500-write batch limit

async function updatePubMedSourceHealth(success: boolean): Promise<void> {
  const now = new Date().toISOString();
  const ref = adminDb.collection('sourceRegistry').doc('pubmed');
  const snap = await ref.get();
  if (!snap.exists) {
    await ref.set({
      id: 'pubmed',
      name: 'PubMed / NCBI E-Utilities',
      sourceType: 'pubmed',
      baseURL: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils',
      isEnabled: true,
      requiresAPIKey: false,
      lastSuccessfulCheck: success ? now : null,
      lastFailedCheck: success ? null : now,
      createdAt: now,
      updatedAt: now,
    });
    return;
  }
  await ref.update({
    ...(success ? { lastSuccessfulCheck: now } : { lastFailedCheck: now }),
    updatedAt: now,
  });
}

function validateArticleForImport(article: PubMedArticleRecord): string | null {
  if (!article.pmid || !/^\d+$/.test(article.pmid)) {
    return 'Missing or invalid numeric PMID.';
  }
  if (!article.title || article.title.trim().length < 3) {
    return 'Article title is missing or malformed.';
  }
  if (!article.sourceURL || !article.sourceURL.startsWith('https://')) {
    return 'Missing authoritative PubMed source URL.';
  }
  return null;
}

export async function importPubMedPmidsBatch(params: {
  pmids?: string[];
  articles?: PubMedArticleRecord[];
  topicId?: string;
  researchArea?: string;
  queryUsed?: string;
  dateRange?: string;
  actorId: string;
  defaultPublicationStatus?: PaperPublicationStatus;
  retryCount?: number;
  verifyPmcLinkouts?: boolean;
  includeRelatedPmids?: boolean;
}): Promise<PubMedImportSummary> {
  const topicId = (params.topicId || 'general').trim();
  const researchArea = (params.researchArea || 'Pharmacology').trim();
  const lockKey = topicId !== 'general' ? await acquireTopicLock(topicId, params.actorId) : null;
  if (topicId !== 'general' && !lockKey) {
    throw new Error(`Another PubMed discovery/import job is already running for topic '${topicId}'.`);
  }

  const job = await createResearchJob({
    jobType: 'discovery',
    source: 'pubmed',
    topicId,
    createdBy: params.actorId,
    queryUsed: params.queryUsed,
    dateRange: params.dateRange,
    lockKey,
    retryCount: params.retryCount,
  });

  const importedPaperIds: string[] = [];
  const duplicates: PubMedImportSummary['duplicates'] = [];
  const failures: PubMedImportSummary['failures'] = [];

  try {
    let candidateArticles: PubMedArticleRecord[] = Array.isArray(params.articles)
      ? [...params.articles]
      : [];

    const missingPmids = (params.pmids || [])
      .map((id) => String(id).trim())
      .filter((id) => id && !candidateArticles.some((a) => a.pmid === id));

    if (missingPmids.length > 0) {
      const fetched = await fetchPubMedArticlesByPmids(missingPmids, {
        verifyPmcLinkouts: params.verifyPmcLinkouts ?? true,
      });
      candidateArticles = [...candidateArticles, ...fetched];
    }

    const discovered = candidateArticles.length;
    const inBatchSeen = {
      pmids: new Map<string, string>(),
      dois: new Map<string, string>(),
      titleJournals: new Map<string, string>(),
    };

    const recordsToCommit: Array<{
      paperId: string;
      paper: ResearchPaperRecordDoc;
      updateId: string;
      updateDoc: Record<string, unknown>;
    }> = [];

    const now = new Date().toISOString();
    const initialPubStatus: PaperPublicationStatus = params.defaultPublicationStatus || 'pending_review';

    for (const article of candidateArticles) {
      if (await isJobCancelled(job.jobId)) {
        throw new Error('Import job cancelled by administrator.');
      }

      const validationErr = validateArticleForImport(article);
      if (validationErr) {
        failures.push({ pmid: article.pmid, reason: validationErr });
        continue;
      }

      const dup = await checkDuplicatePaper(article, inBatchSeen);
      if (dup.isDuplicate && dup.existingPaperId && dup.reason) {
        duplicates.push({
          pmid: article.pmid,
          reason: dup.reason,
          existingPaperId: dup.existingPaperId,
        });
        continue;
      }

      const paperId = `pubmed_${article.pmid}`;
      const cleanDoi = article.normalizedDoi || normalizeDoi(article.doi);

      let relatedPmids: string[] = [];
      if (params.includeRelatedPmids && recordsToCommit.length < 10) {
        try {
          relatedPmids = await fetchRelatedPubMedIds(article.pmid, 6);
        } catch {
          relatedPmids = [];
        }
      }

      const paperDoc: ResearchPaperRecordDoc = {
        id: paperId,
        paperId,
        title: article.title,
        abstract: article.abstract || '',
        authors: article.authors || [],
        journal: article.journal || '',
        doi: article.doi || '',
        normalizedDoi: cleanDoi,
        pmid: article.pmid,
        pmcId: article.pmcId || '',
        publicationDate: article.publicationDate || '',
        publicationYear: article.publicationYear || 0,
        receivedAt: article.receivedAt || null,
        indexedAt: now,
        source: 'pubmed',
        sourceURL: article.sourceURL,
        fullTextUrl: article.fullTextUrl,
        keywords: article.keywords || [],
        meshTerms: article.meshTerms || [],
        articleTypes: article.articleTypes || [],
        researchArea,
        topicIds: topicId !== 'general' ? [topicId] : [],
        relatedPmids,
        accessType:
          article.fullTextAvailability === 'available'
            ? 'open_access'
            : article.fullTextAvailability === 'restricted'
            ? 'subscription'
            : 'unknown',
        fullTextAvailability: article.fullTextAvailability,
        retrievalStatus: article.retrievalStatus,
        publicationStatus: initialPubStatus,
        verificationStatus: article.pmid ? 'Verified' : 'Unverified',
        aiSummary: null,
        provenance: {
          source: 'pubmed',
          endpoint: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils',
          fetchedAt: now,
          queryUsed: params.queryUsed,
          retmode: 'xml',
          rawFieldsPreserved: true,
        },
        approvedBy: initialPubStatus === 'published' ? params.actorId : null,
        approvedAt: initialPubStatus === 'published' ? now : null,
        citationCount: 0,
        viewsCount: 0,
        bookmarksCount: 0,
        createdAt: now,
        updatedAt: now,
      };

      const updateId = `upd_pubmed_${article.pmid}_${Date.now()}`;
      const updateDoc = {
        id: updateId,
        title: article.title,
        summary: article.abstract ? article.abstract.slice(0, 320) : `Imported PubMed PMID ${article.pmid}`,
        paperId,
        topicId,
        source: 'pubmed',
        sourceURL: article.sourceURL,
        publicationDate: article.publicationDate || now,
        status: initialPubStatus === 'published' ? 'published' : 'pending',
        createdAt: now,
        reviewedAt: null,
        reviewedBy: null,
      };

      inBatchSeen.pmids.set(article.pmid, paperId);
      if (cleanDoi) inBatchSeen.dois.set(cleanDoi, paperId);
      const tKey = `${normalizeTitleForMatch(article.title)}::${normalizeTitleForMatch(article.journal)}`;
      if (tKey.length > 16) inBatchSeen.titleJournals.set(tKey, paperId);

      recordsToCommit.push({ paperId, paper: paperDoc, updateId, updateDoc });
    }

    // Commit in chunked batches (2 ops per imported record -> <= 200 records = 400 ops per batch)
    const recordsPerBatch = Math.floor(MAX_BATCH_OPS / 2);
    for (let i = 0; i < recordsToCommit.length; i += recordsPerBatch) {
      const chunk = recordsToCommit.slice(i, i + recordsPerBatch);
      const batch = adminDb.batch();
      for (const item of chunk) {
        batch.set(adminDb.collection('researchPapers').doc(item.paperId), item.paper);
        batch.set(adminDb.collection('researchUpdates').doc(item.updateId), item.updateDoc);
        importedPaperIds.push(item.paperId);
      }
      await batch.commit();
    }

    if (topicId !== 'general') {
      const topicRef = adminDb.collection('researchTopics').doc(topicId);
      const topicSnap = await topicRef.get();
      if (topicSnap.exists) {
        const existingCount = Number(topicSnap.data()?.importedCount || 0);
        await topicRef.update({
          lastCheckedAt: now,
          lastSearchAt: now,
          lastUpdatedAt: now,
          ...(importedPaperIds.length > 0
            ? {
                lastSuccessfulImportAt: now,
                importedCount: existingCount + importedPaperIds.length,
              }
            : {}),
          updatedAt: now,
        });
      }
    }

    await completeResearchJob(job.jobId, {
      discovered,
      imported: importedPaperIds.length,
      skippedDuplicates: duplicates.length,
      failed: failures.length,
      errorDetails: failures,
    });
    await updatePubMedSourceHealth(true);

    return {
      jobId: job.jobId,
      discovered,
      imported: importedPaperIds.length,
      skippedDuplicates: duplicates.length,
      failed: failures.length,
      importedPaperIds,
      duplicates,
      failures,
    };
  } catch (err: any) {
    const msg = err?.message || 'PubMed import job failed.';
    await failResearchJob(job.jobId, msg, {
      discovered: (params.pmids?.length || 0) + (params.articles?.length || 0),
      imported: importedPaperIds.length,
      skippedDuplicates: duplicates.length,
      failed: failures.length + 1,
      errorDetails: [...failures, { reason: msg }],
    });
    await updatePubMedSourceHealth(false);
    throw err;
  } finally {
    await releaseTopicLock(lockKey);
  }
}

export async function importAllByQuery(params: {
  searchInput: PubMedSearchInput;
  topicId?: string;
  researchArea?: string;
  actorId: string;
  maxImportCap?: number;
  defaultPublicationStatus?: PaperPublicationStatus;
}): Promise<PubMedImportSummary> {
  const cap = Math.max(1, Math.min(200, params.maxImportCap || 50));
  const collectedPmids: string[] = [];
  let retstart = params.searchInput.retstart ?? 0;
  let queryUsed = '';

  while (collectedPmids.length < cap) {
    const pageLimit = Math.min(50, cap - collectedPmids.length);
    const searchRes = await searchPubMedIds({
      ...params.searchInput,
      retstart,
      retmax: pageLimit,
    });
    queryUsed = searchRes.queryUsed;
    if (searchRes.pmids.length === 0) break;
    collectedPmids.push(...searchRes.pmids);
    retstart += searchRes.pmids.length;
    if (retstart >= searchRes.totalCount || searchRes.pmids.length < pageLimit) break;
  }

  return importPubMedPmidsBatch({
    pmids: Array.from(new Set(collectedPmids)).slice(0, cap),
    topicId: params.topicId,
    researchArea: params.researchArea || params.searchInput.category || 'Pharmacology',
    queryUsed,
    dateRange: params.searchInput.dateRange,
    actorId: params.actorId,
    defaultPublicationStatus: params.defaultPublicationStatus || 'pending_review',
    verifyPmcLinkouts: true,
  });
}
