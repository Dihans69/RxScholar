import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { requireAdmin } from '../authGuards';
import { writeAuditLog } from '../auditLogger';
import {
  executePubMedSearch,
  getPaperRelatedPubMedRecords,
  importAllPubMedResults,
  importSelectedPubMedPapers,
} from '../services/researchService';
import { PubMedClientError } from '../integrations/pubmed/pubmedClient';
import type { PubMedArticleRecord, PubMedSearchInput } from '../types';

const ncbiApiKeySecret = defineSecret('NCBI_API_KEY');

function mapPubMedError(err: unknown): HttpsError {
  if (err instanceof HttpsError) return err;
  if (err instanceof PubMedClientError) {
    if (err.code === 'PUBMED_DISABLED') return new HttpsError('failed-precondition', err.message);
    if (err.code === 'INVALID_CONFIG') return new HttpsError('invalid-argument', err.message);
    if (err.code === 'RATE_LIMITED') return new HttpsError('resource-exhausted', err.message);
    if (err.code === 'TIMEOUT') return new HttpsError('deadline-exceeded', err.message);
    return new HttpsError('unavailable', err.message);
  }
  const msg = err instanceof Error ? err.message : 'PubMed operation failed.';
  return new HttpsError('internal', msg);
}

export const searchPubMed = onCall({ secrets: [ncbiApiKeySecret] }, async (request) => {
  const actor = await requireAdmin(request, 'manageResearch');
  const data = (request.data || {}) as PubMedSearchInput;

  try {
    const result = await executePubMedSearch(data);
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'PUBMED_SEARCH_EXECUTED',
      targetCollection: 'researchPapers',
      targetId: 'pubmed_search',
      details: {
        queryUsed: result.queryUsed,
        category: data.category || 'All',
        dateRange: data.dateRange || 'all',
        totalCount: result.totalCount,
        returnedCount: result.items.length,
      },
      result: 'SUCCESS',
    });
    return { success: true, ...result };
  } catch (err) {
    const mapped = mapPubMedError(err);
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'PUBMED_SEARCH_FAILED',
      targetCollection: 'researchPapers',
      targetId: 'pubmed_search',
      details: { query: data.query || data.advancedQuery || '', error: mapped.message },
      result: 'FAILURE',
    });
    throw mapped;
  }
});

export const importPubMedPapers = onCall({ secrets: [ncbiApiKeySecret] }, async (request) => {
  const actor = await requireAdmin(request, 'manageResearch');
  const data = (request.data || {}) as {
    pmids?: string[];
    articles?: PubMedArticleRecord[];
    topicId?: string;
    researchArea?: string;
    queryUsed?: string;
    defaultPublicationStatus?: 'draft' | 'pending_review' | 'published';
  };

  const pmids = Array.isArray(data.pmids) ? data.pmids.map(String).filter(Boolean) : [];
  const articles = Array.isArray(data.articles) ? data.articles : undefined;
  if (pmids.length === 0 && (!articles || articles.length === 0)) {
    throw new HttpsError('invalid-argument', 'Provide at least one PMID or article to import.');
  }

  try {
    const summary = await importSelectedPubMedPapers({
      pmids,
      articles,
      topicId: data.topicId,
      researchArea: data.researchArea,
      queryUsed: data.queryUsed,
      actorId: actor.uid,
      defaultPublicationStatus: data.defaultPublicationStatus || 'pending_review',
    });

    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'PUBMED_PAPERS_IMPORTED',
      targetCollection: 'researchPapers',
      targetId: summary.jobId,
      details: {
        topicId: data.topicId || 'general',
        discovered: summary.discovered,
        imported: summary.imported,
        skippedDuplicates: summary.skippedDuplicates,
        failed: summary.failed,
      },
      result: 'SUCCESS',
    });

    return { success: true, summary };
  } catch (err) {
    const mapped = mapPubMedError(err);
    await writeAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'PUBMED_IMPORT_FAILED',
      targetCollection: 'researchPapers',
      targetId: data.topicId || 'general',
      details: { pmidsCount: pmids.length, error: mapped.message },
      result: 'FAILURE',
    });
    throw mapped;
  }
});

export const importAllPubMedResultsFn = onCall(
  { secrets: [ncbiApiKeySecret], timeoutSeconds: 180 },
  async (request) => {
    const actor = await requireAdmin(request, 'manageResearch');
    const data = (request.data || {}) as {
      searchInput?: PubMedSearchInput;
      topicId?: string;
      researchArea?: string;
      maxImportCap?: number;
      defaultPublicationStatus?: 'draft' | 'pending_review' | 'published';
    };

    if (!data.searchInput) {
      throw new HttpsError('invalid-argument', 'searchInput is required for batch PubMed import.');
    }

    try {
      const summary = await importAllPubMedResults({
        searchInput: data.searchInput,
        topicId: data.topicId,
        researchArea: data.researchArea,
        actorId: actor.uid,
        maxImportCap: data.maxImportCap || 50,
        defaultPublicationStatus: data.defaultPublicationStatus || 'pending_review',
      });

      await writeAuditLog({
        actorUid: actor.uid,
        actorEmail: actor.email,
        action: 'PUBMED_BATCH_IMPORT_COMPLETED',
        targetCollection: 'researchPapers',
        targetId: summary.jobId,
        details: {
          query: data.searchInput.query || data.searchInput.advancedQuery || '',
          discovered: summary.discovered,
          imported: summary.imported,
          skippedDuplicates: summary.skippedDuplicates,
          failed: summary.failed,
        },
        result: 'SUCCESS',
      });

      return { success: true, summary };
    } catch (err) {
      const mapped = mapPubMedError(err);
      await writeAuditLog({
        actorUid: actor.uid,
        actorEmail: actor.email,
        action: 'PUBMED_BATCH_IMPORT_FAILED',
        targetCollection: 'researchPapers',
        targetId: data.topicId || 'general',
        details: { error: mapped.message },
        result: 'FAILURE',
      });
      throw mapped;
    }
  }
);

export const getPubMedRelatedPapers = onCall({ secrets: [ncbiApiKeySecret] }, async (request) => {
  await requireAdmin(request, 'manageResearch');
  const pmid = String(request.data?.pmid || '').trim();
  if (!pmid || !/^\d+$/.test(pmid)) {
    throw new HttpsError('invalid-argument', 'A valid numeric PMID is required.');
  }

  try {
    const items = await getPaperRelatedPubMedRecords(pmid);
    return { success: true, items };
  } catch (err) {
    throw mapPubMedError(err);
  }
});
