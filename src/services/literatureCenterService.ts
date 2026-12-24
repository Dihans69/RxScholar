import { auth } from '../firebase/config';
import type {
  LiteratureAIAnalysisRecord,
  LiteratureAlert,
  LiteratureAuditLog,
  LiteratureBootstrapPayload,
  LiteratureDuplicateCandidate,
  LiteratureOALocation,
  LiteraturePaperComparisonResult,
  LiteraturePaperRecord,
  LiteratureProviderConfig,
  LiteratureProviderKey,
  LiteratureReviewProject,
  LiteratureReviewRecord,
  LiteratureSearchFilters,
  LiteratureSearchResponse,
  LiteratureSettings,
  PRISMACounts,
  RiskOfBiasAssessment,
  ScreeningDecisionValue,
  UserPaperAnnotation,
  UserPaperCollection,
  UserPaperLibraryEntry,
  UserReadingProgress,
} from '../types/literatureCenter';
import type { WritingReference } from '../types/writingStudioTypes';
import { makeCitationKey, validateReferenceCompleteness } from '../utils/citationFormatter';

export interface RiskOfBiasToolSpec {
  tool: RiskOfBiasAssessment['tool'];
  source: string;
  applicableDesigns: string;
  domains: string[];
}

export interface LiteratureBootstrapResponse extends LiteratureBootstrapPayload {
  success: boolean;
  riskOfBiasTools: RiskOfBiasToolSpec[];
  permissions: {
    manageLiteratureProviders: boolean;
    manageLiteratureSettings: boolean;
    reviewLiteratureDuplicates: boolean;
  };
}

export interface LiteratureAdminOverviewResponse {
  success: boolean;
  providers: LiteratureProviderConfig[];
  settings: LiteratureSettings;
  duplicateReviews: LiteratureDuplicateCandidate[];
  auditLogs: LiteratureAuditLog[];
  stats: {
    totalLibraryEntries: number;
    totalCollections: number;
    totalAnnotations: number;
    totalReviews: number;
    totalAlerts: number;
    totalSearches: number;
    totalAnalyses: number;
  };
}

async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const user = auth.currentUser;
  if (user) {
    try {
      const token = await user.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } catch {
      // Allow public endpoints gracefully
    }
  }
  return headers;
}

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = await authHeaders();
  const res = await fetch(url, {
    ...init,
    headers: { ...headers, ...(init?.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function paperToWritingReference(paper: LiteraturePaperRecord, ownerId = 'local'): WritingReference {
  const partial: Partial<WritingReference> = {
    type: paper.nctId ? 'guideline' : 'journal-article',
    title: paper.title,
    authors: paper.authors,
    journal: paper.journal,
    year: paper.publicationYear ? String(paper.publicationYear) : undefined,
    volume: paper.volume,
    issue: paper.issue,
    pages: paper.pages,
    doi: paper.doi,
    pmid: paper.pmid,
    url: paper.sourceUrl,
  };
  const missingFields = validateReferenceCompleteness(partial);
  return {
    id: `ref_${paper.id}`,
    ownerId,
    citationKey: makeCitationKey(paper.authors, paper.publicationYear || undefined, paper.title),
    type: partial.type!,
    title: paper.title,
    authors: paper.authors,
    journal: paper.journal || undefined,
    year: paper.publicationYear ? String(paper.publicationYear) : undefined,
    volume: paper.volume,
    issue: paper.issue,
    pages: paper.pages,
    doi: paper.doi,
    pmid: paper.pmid,
    url: paper.sourceUrl,
    abstract: paper.abstract || undefined,
    tags: paper.keywords.slice(0, 5),
    verificationStatus: paper.doi
      ? 'verified-crossref'
      : paper.pmid
        ? 'verified-pubmed'
        : missingFields.length > 0
          ? 'incomplete'
          : 'user-entered',
    missingFields,
    attachedSectionIds: [],
    sourceOrigin: paper.pmid ? 'pubmed' : paper.doi ? 'crossref' : 'manual',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function serializeToEndNoteXml(refs: WritingReference[]): string {
  const esc = (s?: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const records = refs
    .map(
      (r) => `  <record>
    <ref-type name="Journal Article">17</ref-type>
    <contributors><authors>${(r.authors || []).map((a) => `<author>${esc(a)}</author>`).join('')}</authors></contributors>
    <titles><title>${esc(r.title)}</title><secondary-title>${esc(r.journal)}</secondary-title></titles>
    <periodical><full-title>${esc(r.journal)}</full-title></periodical>
    ${r.volume ? `<volume>${esc(r.volume)}</volume>` : ''}
    ${r.issue ? `<number>${esc(r.issue)}</number>` : ''}
    ${r.pages ? `<pages>${esc(r.pages)}</pages>` : ''}
    ${r.year ? `<dates><year>${esc(String(r.year))}</year></dates>` : ''}
    ${r.doi ? `<electronic-resource-num>${esc(r.doi)}</electronic-resource-num>` : ''}
    ${r.pmid ? `<accession-num>${esc(r.pmid)}</accession-num>` : ''}
    ${r.url ? `<urls><related-urls><url>${esc(r.url)}</url></related-urls></urls>` : ''}
  </record>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<xml>\n<records>\n${records}\n</records>\n</xml>`;
}

export function computeClientPRISMA(project: LiteratureReviewProject): PRISMACounts {
  const byDatabase: Record<string, number> = {};
  const exclusionReasonsBreakdown: Record<string, number> = {};
  let recordsExcludedTitleAbstract = 0;
  let reportsSoughtForRetrieval = 0;
  let reportsNotRetrieved = 0;
  let reportsAssessedEligibility = 0;
  let reportsExcludedFullText = 0;
  let studiesIncluded = 0;

  for (const r of project.records) {
    byDatabase[r.sourceDatabase || 'Unknown'] = (byDatabase[r.sourceDatabase || 'Unknown'] || 0) + 1;
    if (r.screeningStatus === 'exclude') recordsExcludedTitleAbstract += 1;
    else if (r.screeningStatus === 'include') {
      reportsSoughtForRetrieval += 1;
      if (r.fullTextStatus === 'not-retrieved') reportsNotRetrieved += 1;
      else if (['sought-retrieved', 'included', 'excluded'].includes(r.fullTextStatus)) {
        reportsAssessedEligibility += 1;
        if (r.fullTextStatus === 'excluded') {
          reportsExcludedFullText += 1;
          const k = r.fullTextExclusionReason.trim() || 'Reason not specified';
          exclusionReasonsBreakdown[k] = (exclusionReasonsBreakdown[k] || 0) + 1;
        } else if (r.fullTextStatus === 'included') {
          studiesIncluded += 1;
        }
      }
    }
  }
  return {
    recordsIdentified: project.records.length + Math.max(0, project.recordsRemovedDuplicates || 0),
    byDatabase,
    duplicatesRemoved: Math.max(0, project.recordsRemovedDuplicates || 0),
    recordsScreened: project.records.length,
    recordsExcludedTitleAbstract,
    reportsSoughtForRetrieval,
    reportsNotRetrieved,
    reportsAssessedEligibility,
    reportsExcludedFullText,
    exclusionReasonsBreakdown,
    studiesIncluded,
  };
}

export const LiteratureCenterService = {
  bootstrap(): Promise<LiteratureBootstrapResponse> {
    return reqJson('/api/literature/bootstrap');
  },

  search(filters: Partial<LiteratureSearchFilters> & { query: string }): Promise<{ success: boolean } & LiteratureSearchResponse> {
    return reqJson('/api/literature/search', {
      method: 'POST',
      body: JSON.stringify(filters),
    });
  },

  resolveIdentifier(id: string): Promise<{ success: boolean; paper: LiteraturePaperRecord }> {
    return reqJson(`/api/literature/resolve?id=${encodeURIComponent(id)}`);
  },

  discoverOpenAccess(paper: { doi?: string; pmid?: string; pmcId?: string }): Promise<{ success: boolean; locations: LiteratureOALocation[] }> {
    return reqJson('/api/literature/fulltext/discover', {
      method: 'POST',
      body: JSON.stringify(paper),
    });
  },

  savePaper(paper: LiteraturePaperRecord, collectionIds: string[] = []): Promise<{ success: boolean; entry: UserPaperLibraryEntry }> {
    return reqJson('/api/literature/library', {
      method: 'POST',
      body: JSON.stringify({ paper, collectionIds }),
    });
  },

  updateLibraryEntry(
    paperId: string,
    patch: Partial<Pick<UserPaperLibraryEntry, 'collectionIds' | 'tags' | 'notes' | 'readStatus' | 'important' | 'archived'>>
  ): Promise<{ success: boolean; entry: UserPaperLibraryEntry }> {
    return reqJson(`/api/literature/library/${encodeURIComponent(paperId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  removePaper(paperId: string): Promise<{ success: boolean }> {
    return reqJson(`/api/literature/library/${encodeURIComponent(paperId)}`, {
      method: 'DELETE',
    });
  },

  uploadPdf(
    paperId: string,
    payload: { fileName: string; base64Data: string; extractedText: string; pageCount: number | null }
  ): Promise<{ success: boolean; entry: UserPaperLibraryEntry }> {
    return reqJson(`/api/literature/library/${encodeURIComponent(paperId)}/pdf`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async fetchUserPdfBlob(paperId: string): Promise<Blob> {
    const headers = await authHeaders();
    delete headers['Content-Type'];
    const res = await fetch(`/api/literature/library/${encodeURIComponent(paperId)}/pdf`, { headers });
    if (!res.ok) throw new Error(`Unable to fetch PDF (${res.status})`);
    return res.blob();
  },

  createCollection(input: { name: string; description?: string; parentId?: string | null; color?: string }): Promise<{ success: boolean; collection: UserPaperCollection }> {
    return reqJson('/api/literature/collections', { method: 'POST', body: JSON.stringify(input) });
  },

  deleteCollection(id: string): Promise<{ success: boolean }> {
    return reqJson(`/api/literature/collections/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  getAnnotations(paperId: string): Promise<{ success: boolean; items: UserPaperAnnotation[] }> {
    return reqJson(`/api/literature/annotations/${encodeURIComponent(paperId)}`);
  },

  addAnnotation(input: Omit<UserPaperAnnotation, 'id' | 'userId' | 'createdAt' | 'updatedAt'>): Promise<{ success: boolean; annotation: UserPaperAnnotation }> {
    return reqJson('/api/literature/annotations', { method: 'POST', body: JSON.stringify(input) });
  },

  deleteAnnotation(id: string): Promise<{ success: boolean }> {
    return reqJson(`/api/literature/annotations/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  updateProgress(
    paperId: string,
    patch: { lastPage: number; totalPages: number; pdfVersion?: string; bookmarkedPages?: number[] }
  ): Promise<{ success: boolean; progress: UserReadingProgress }> {
    return reqJson(`/api/literature/progress/${encodeURIComponent(paperId)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },

  aiAnalyze(paper: LiteraturePaperRecord, fullTextExcerpt?: string): Promise<{ success: boolean; analysis: LiteratureAIAnalysisRecord }> {
    return reqJson('/api/literature/ai/analyze', { method: 'POST', body: JSON.stringify({ paper, fullTextExcerpt }) });
  },

  getAnalyses(paperId: string): Promise<{ success: boolean; items: LiteratureAIAnalysisRecord[] }> {
    return reqJson(`/api/literature/ai/analyses/${encodeURIComponent(paperId)}`);
  },

  aiAsk(
    paper: LiteraturePaperRecord,
    question: string,
    fullTextExcerpt?: string
  ): Promise<{ success: boolean; answer: string; basis: string; source: string; model: string }> {
    return reqJson('/api/literature/ai/ask', { method: 'POST', body: JSON.stringify({ paper, question, fullTextExcerpt }) });
  },

  aiCompare(papers: LiteraturePaperRecord[]): Promise<{ success: boolean; result: LiteraturePaperComparisonResult }> {
    return reqJson('/api/literature/ai/compare', { method: 'POST', body: JSON.stringify({ papers }) });
  },

  aiSynthesize(
    papers: LiteraturePaperRecord[],
    topic: string,
    style: 'Simple English' | 'Academic English' | 'Advanced Scientific English'
  ): Promise<{ success: boolean; draft: string; source: string; model: string }> {
    return reqJson('/api/literature/ai/synthesize', { method: 'POST', body: JSON.stringify({ papers, topic, style }) });
  },

  createReview(input: Partial<LiteratureReviewProject> & { title: string; researchQuestion: string }): Promise<{ success: boolean; review: LiteratureReviewProject; prisma: PRISMACounts }> {
    return reqJson('/api/literature/reviews', { method: 'POST', body: JSON.stringify(input) });
  },

  updateReview(reviewId: string, patch: Partial<LiteratureReviewProject>): Promise<{ success: boolean; review: LiteratureReviewProject; prisma: PRISMACounts }> {
    return reqJson(`/api/literature/reviews/${encodeURIComponent(reviewId)}`, { method: 'PATCH', body: JSON.stringify(patch) });
  },

  addPapersToReview(reviewId: string, papers: LiteraturePaperRecord[]): Promise<{ success: boolean; review: LiteratureReviewProject; prisma: PRISMACounts }> {
    return reqJson(`/api/literature/reviews/${encodeURIComponent(reviewId)}/papers`, { method: 'POST', body: JSON.stringify({ papers }) });
  },

  screenReviewRecord(
    reviewId: string,
    recordId: string,
    payload: {
      decision?: ScreeningDecisionValue;
      reason?: string;
      reviewerId?: string;
      reviewerName?: string;
      fullTextStatus?: LiteratureReviewRecord['fullTextStatus'];
      fullTextExclusionReason?: string;
      extraction?: Partial<LiteratureReviewRecord['extraction']>;
      reviewerNotes?: string;
      riskOfBias?: RiskOfBiasAssessment;
      resolveConflict?: boolean;
    }
  ): Promise<{ success: boolean; review: LiteratureReviewProject; prisma: PRISMACounts }> {
    return reqJson(`/api/literature/reviews/${encodeURIComponent(reviewId)}/records/${encodeURIComponent(recordId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteReview(reviewId: string): Promise<{ success: boolean }> {
    return reqJson(`/api/literature/reviews/${encodeURIComponent(reviewId)}`, { method: 'DELETE' });
  },

  createAlert(input: { name: string; query: string; author?: string; identifier?: string; frequency: LiteratureAlert['frequency'] }): Promise<{ success: boolean; alert: LiteratureAlert }> {
    return reqJson('/api/literature/alerts', { method: 'POST', body: JSON.stringify(input) });
  },

  updateAlert(id: string, patch: Partial<Pick<LiteratureAlert, 'name' | 'query' | 'frequency' | 'active'>>): Promise<{ success: boolean; alert: LiteratureAlert }> {
    return reqJson(`/api/literature/alerts/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) });
  },

  deleteAlert(id: string): Promise<{ success: boolean }> {
    return reqJson(`/api/literature/alerts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  runAlert(id: string): Promise<{ success: boolean; results: LiteraturePaperRecord[]; count: number }> {
    return reqJson(`/api/literature/alerts/${encodeURIComponent(id)}/run`, { method: 'POST' });
  },

  getRecommendations(): Promise<{ success: boolean; enabled: boolean; reason: string; query?: string; results: LiteraturePaperRecord[] }> {
    return reqJson('/api/literature/recommendations');
  },

  updatePreferences(recommendationsEnabled: boolean, researchInterests: string[] = []): Promise<{ success: boolean }> {
    return reqJson('/api/literature/preferences', {
      method: 'PUT',
      body: JSON.stringify({ recommendationsEnabled, researchInterests }),
    });
  },

  // Admin
  getAdminOverview(): Promise<LiteratureAdminOverviewResponse> {
    return reqJson('/api/literature/admin/overview');
  },

  updateProvider(key: LiteratureProviderKey, patch: Partial<Pick<LiteratureProviderConfig, 'enabled' | 'priority' | 'rateLimitPerMinute' | 'endpointUrl'>>): Promise<{ success: boolean; provider: LiteratureProviderConfig }> {
    return reqJson(`/api/literature/admin/providers/${encodeURIComponent(key)}`, { method: 'PATCH', body: JSON.stringify(patch) });
  },

  updateSettings(patch: Partial<LiteratureSettings>): Promise<{ success: boolean; settings: LiteratureSettings }> {
    return reqJson('/api/literature/admin/settings', { method: 'PATCH', body: JSON.stringify(patch) });
  },

  resolveDuplicate(id: string, status: 'merged' | 'kept-separate'): Promise<{ success: boolean }> {
    return reqJson(`/api/literature/admin/duplicates/${encodeURIComponent(id)}/resolve`, { method: 'POST', body: JSON.stringify({ status }) });
  },
};
