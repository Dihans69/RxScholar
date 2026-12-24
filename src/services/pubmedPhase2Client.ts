import { adminAuthService } from './adminAuthService';
import { firebaseCloudFunctions } from '../firebase/cloudFunctionsClient';
import type {
  PubMedArticleRecord,
  PubMedImportResult,
  PubMedSearchFilters,
  PubMedSearchResponse,
  ResearchJobDoc,
  ResearchPaperDoc,
  ResearchTopicDoc,
} from '../types/firebasePhase1';

function shouldFallbackToExpress(err: unknown): boolean {
  const msg = String((err as any)?.message || '').toLowerCase();
  return (
    msg.includes('not found') ||
    msg.includes('internal') ||
    msg.includes('unavailable') ||
    msg.includes('cors') ||
    msg.includes('network')
  );
}

async function expressJson<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = await adminAuthService.getLiveBearerHeaders();
  const res = await fetch(url, {
    ...init,
    headers: {
      ...headers,
      ...(init?.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok || data.success === false) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const pubmedPhase2Client = {
  async searchPubMed(filters: PubMedSearchFilters): Promise<PubMedSearchResponse> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        return await firebaseCloudFunctions.searchPubMed(filters);
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    return expressJson<PubMedSearchResponse>('/api/admin/research/pubmed/search', {
      method: 'POST',
      body: JSON.stringify(filters),
    });
  },

  async importPapers(payload: {
    pmids?: string[];
    articles?: PubMedArticleRecord[];
    topicId?: string;
    researchArea?: string;
    queryUsed?: string;
    defaultPublicationStatus?: 'draft' | 'pending_review' | 'published';
  }): Promise<PubMedImportResult> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.importPubMedPapers(payload);
        return res.summary;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressJson<{ summary: PubMedImportResult }>('/api/admin/research/pubmed/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.summary;
  },

  async importAllResults(payload: {
    searchInput: PubMedSearchFilters;
    topicId?: string;
    researchArea?: string;
    maxImportCap?: number;
    defaultPublicationStatus?: 'draft' | 'pending_review' | 'published';
  }): Promise<PubMedImportResult> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.importAllPubMedResults(payload);
        return res.summary;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressJson<{ summary: PubMedImportResult }>('/api/admin/research/pubmed/import-all', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.summary;
  },

  async getRelatedPapers(pmid: string): Promise<PubMedArticleRecord[]> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.getPubMedRelatedPapers(pmid);
        return res.items || [];
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressJson<{ items: PubMedArticleRecord[] }>(
      `/api/admin/research/pubmed/related/${encodeURIComponent(pmid)}`
    );
    return res.items || [];
  },

  async listPapers(filters?: {
    search?: string;
    category?: string;
    publicationStatus?: string;
    verificationStatus?: string;
    fullTextAvailability?: string;
    journal?: string;
    topicId?: string;
    limitCount?: number;
  }): Promise<{ items: ResearchPaperDoc[]; total: number }> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.listResearchPapers(filters);
        return { items: res.items || [], total: res.total || 0 };
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const qs = new URLSearchParams();
    if (filters?.search) qs.set('search', filters.search);
    if (filters?.category && filters.category !== 'all') qs.set('category', filters.category);
    if (filters?.publicationStatus && filters.publicationStatus !== 'all') qs.set('publicationStatus', filters.publicationStatus);
    if (filters?.verificationStatus && filters.verificationStatus !== 'all') qs.set('verificationStatus', filters.verificationStatus);
    if (filters?.fullTextAvailability && filters.fullTextAvailability !== 'all') qs.set('fullTextAvailability', filters.fullTextAvailability);
    if (filters?.journal && filters.journal !== 'all') qs.set('journal', filters.journal);
    if (filters?.topicId && filters.topicId !== 'all') qs.set('topicId', filters.topicId);
    if (filters?.limitCount) qs.set('limitCount', String(filters.limitCount));
    const url = `/api/admin/research/pubmed/papers${qs.toString() ? `?${qs.toString()}` : ''}`;
    const res = await expressJson<{ items: ResearchPaperDoc[]; total: number }>(url);
    return { items: res.items || [], total: res.total || 0 };
  },

  async updatePaperMetadata(payload: {
    paperId: string;
    researchArea?: string;
    keywords?: string[];
    topicIds?: string[];
    editorialNotes?: string;
  }): Promise<ResearchPaperDoc> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.updateResearchPaperMeta(payload);
        return res.paper;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const { paperId, ...body } = payload;
    const res = await expressJson<{ paper: ResearchPaperDoc }>(
      `/api/admin/research/pubmed/papers/${encodeURIComponent(paperId)}/metadata`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      }
    );
    return res.paper;
  },

  async reviewPaper(payload: {
    paperId: string;
    action: 'approve_publish' | 'mark_pending_review' | 'archive' | 'reject';
    editorialNotes?: string;
  }): Promise<ResearchPaperDoc> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.reviewResearchPaper(payload);
        return res.paper;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const { paperId, ...body } = payload;
    const res = await expressJson<{ paper: ResearchPaperDoc }>(
      `/api/admin/research/pubmed/papers/${encodeURIComponent(paperId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );
    return res.paper;
  },

  async listTopics(): Promise<ResearchTopicDoc[]> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.listResearchTopics();
        return res.items || [];
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressJson<{ items: ResearchTopicDoc[] }>('/api/admin/research/pubmed/topics');
    return res.items || [];
  },

  async upsertTopic(payload: {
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
  }): Promise<ResearchTopicDoc> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.upsertResearchTopic(payload);
        return res.topic;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressJson<{ topic: ResearchTopicDoc }>('/api/admin/research/pubmed/topics', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.topic;
  },

  async deleteTopic(topicId: string): Promise<void> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        await firebaseCloudFunctions.deleteResearchTopic(topicId);
        return;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    await expressJson<{ success: boolean }>(
      `/api/admin/research/pubmed/topics/${encodeURIComponent(topicId)}`,
      { method: 'DELETE' }
    );
  },

  async runTopicDiscovery(topicId: string): Promise<PubMedImportResult> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.runTopicDiscoveryNow(topicId);
        return res.summary;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressJson<{ summary: PubMedImportResult }>(
      `/api/admin/research/pubmed/topics/${encodeURIComponent(topicId)}/run`,
      { method: 'POST' }
    );
    return res.summary;
  },

  async listJobs(filters?: { status?: string; topicId?: string; limitCount?: number }): Promise<ResearchJobDoc[]> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.listResearchJobs(filters);
        return res.items || [];
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const qs = new URLSearchParams();
    if (filters?.status && filters.status !== 'all') qs.set('status', filters.status);
    if (filters?.topicId && filters.topicId !== 'all') qs.set('topicId', filters.topicId);
    if (filters?.limitCount) qs.set('limitCount', String(filters.limitCount));
    const url = `/api/admin/research/pubmed/jobs${qs.toString() ? `?${qs.toString()}` : ''}`;
    const res = await expressJson<{ items: ResearchJobDoc[] }>(url);
    return res.items || [];
  },

  async cancelJob(jobId: string): Promise<ResearchJobDoc> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.cancelResearchJob(jobId);
        return res.job;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressJson<{ job: ResearchJobDoc }>(
      `/api/admin/research/pubmed/jobs/${encodeURIComponent(jobId)}/cancel`,
      { method: 'POST' }
    );
    return res.job;
  },

  async retryJob(jobId: string): Promise<PubMedImportResult> {
    if (adminAuthService.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.retryResearchJob(jobId);
        return res.summary;
      } catch (err) {
        if (!shouldFallbackToExpress(err)) throw err;
      }
    }
    const res = await expressJson<{ summary: PubMedImportResult }>(
      `/api/admin/research/pubmed/jobs/${encodeURIComponent(jobId)}/retry`,
      { method: 'POST' }
    );
    return res.summary;
  },
};
