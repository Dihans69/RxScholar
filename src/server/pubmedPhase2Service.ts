import { KnowledgeRepository } from './knowledgeRepository';
import { PubMedService, normalizeDoiValue, normalizeTitleMatch } from './pubmedService';
import type {
  PaperPublicationStatus,
  PubMedArticleRecord,
  PubMedImportResult,
  PubMedSearchFilters,
  PubMedSearchResponse,
  ResearchJobDoc,
  ResearchPaperDoc,
  ResearchTopicDoc,
} from '../types/firebasePhase1';
import type { EvidenceType, ResearchJobRecord, ResearchPaperRecord, ResearchTopicRecord } from '../types/researchIntelligence';

function mapEvidenceTypeFromArticleTypes(articleTypes: string[]): EvidenceType {
  const joined = articleTypes.join(' ').toLowerCase();
  if (joined.includes('systematic review')) return 'Systematic Review';
  if (joined.includes('meta-analysis')) return 'Meta-Analysis';
  if (joined.includes('randomized controlled trial')) return 'Randomized Controlled Trial';
  if (joined.includes('clinical trial') || joined.includes('clinical study')) return 'Clinical Study';
  if (joined.includes('observational study')) return 'Observational Study';
  if (joined.includes('case reports')) return 'Case Report';
  if (joined.includes('review')) return 'Review Article';
  return 'In Vitro Study';
}

function mapPaperRecordToPhase2Doc(p: ResearchPaperRecord): ResearchPaperDoc {
  const anyP = p as any;
  return {
    id: p.paperId,
    paperId: p.paperId,
    title: p.title,
    abstract: p.abstract,
    authors: p.authors || [],
    journal: p.journal || '',
    doi: p.doi || '',
    normalizedDoi: normalizeDoiValue(p.doi),
    pmid: p.pmid || '',
    pmcId: p.pmcid || '',
    publicationDate: p.publicationDate || '',
    publicationYear: p.publicationYear,
    receivedAt: anyP.receivedAt || null,
    indexedAt: p.indexedAt,
    source: p.source,
    sourceURL: p.sourceUrl,
    fullTextUrl: p.fullTextUrl,
    keywords: p.keywords || [],
    meshTerms: anyP.meshTerms || [],
    articleTypes: anyP.articleTypes || (p.publicationType ? [p.publicationType] : []),
    researchArea: p.categories?.[0] || 'Pharmacology',
    topicIds: anyP.topicIds || [],
    relatedPmids: anyP.relatedPmids || [],
    accessType:
      anyP.fullTextAvailability === 'available'
        ? 'open_access'
        : anyP.fullTextAvailability === 'restricted'
        ? 'subscription'
        : 'unknown',
    fullTextAvailability: anyP.fullTextAvailability || (p.pmcid ? 'available' : p.doi ? 'restricted' : 'unknown'),
    retrievalStatus: anyP.retrievalStatus || (p.abstract ? 'retrieved' : 'partial'),
    publicationStatus: (anyP.publicationStatus || 'pending_review') as PaperPublicationStatus,
    aiSummary: p.aiGeneratedSummary || null,
    verificationStatus: p.sourceVerificationStatus as any,
    provenance: anyP.provenance || {
      source: p.source,
      endpoint: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils',
      fetchedAt: p.indexedAt,
      rawFieldsPreserved: true,
    },
    editorialNotes: p.reviewerNotes,
    citationCount: p.citationCount,
    viewsCount: p.viewsCount,
    bookmarksCount: p.bookmarksCount,
    createdAt: p.indexedAt,
    updatedAt: p.lastUpdated,
  };
}

function mapTopicRecordToPhase2Doc(t: ResearchTopicRecord): ResearchTopicDoc {
  const anyT = t as any;
  return {
    id: t.topicId,
    topicName: t.name,
    name: t.name,
    description: t.description,
    category: t.category,
    researchCategory: t.category,
    keywords: t.keywords || [],
    searchQuery: anyT.pubmedQuery || anyT.searchQuery || t.keywords.join(' OR ') || t.name,
    pubmedQuery: anyT.pubmedQuery || anyT.searchQuery || t.keywords.join(' OR ') || t.name,
    updateFrequency: (anyT.updateFrequency || 'weekly') as ResearchTopicDoc['updateFrequency'],
    isActive: t.enabled,
    enabled: t.enabled,
    autoDiscoveryEnabled: anyT.autoDiscoveryEnabled ?? t.enabled,
    dateWindowDays: anyT.dateWindowDays || 14,
    overlapHours: anyT.overlapHours || 24,
    maxResultsPerRun: anyT.maxResultsPerRun || 20,
    sortBy: anyT.sortBy || 'most_recent',
    lastCheckedAt: anyT.lastCheckedAt || null,
    lastUpdatedAt: t.lastResearchUpdate || null,
    lastSearchAt: anyT.lastSearchAt || null,
    lastSuccessfulImportAt: anyT.lastSuccessfulImportAt || null,
    importedCount: anyT.importedCount || 0,
    createdBy: anyT.createdBy || 'admin',
    createdAt: anyT.createdAt || t.lastResearchUpdate || new Date().toISOString(),
    updatedAt: t.lastResearchUpdate || new Date().toISOString(),
  };
}

function mapJobRecordToPhase2Doc(j: ResearchJobRecord): ResearchJobDoc {
  const anyJ = j as any;
  const discovered = j.recordsFound ?? anyJ.itemsDiscovered ?? 0;
  const imported = j.recordsProcessed ?? anyJ.itemsImported ?? 0;
  const skipped = j.duplicatesDetected ?? j.recordsSkipped ?? anyJ.itemsSkippedDuplicates ?? 0;
  const failed = j.recordsFailed ?? anyJ.itemsFailed ?? 0;
  const rawStatus = String(j.status || 'completed');
  const mappedStatus: ResearchJobDoc['status'] =
    rawStatus === 'stopped'
      ? 'cancelled'
      : rawStatus === 'completed_with_errors'
      ? 'completed'
      : (rawStatus as ResearchJobDoc['status']);

  return {
    id: j.jobId,
    jobId: j.jobId,
    jobType: (j.jobType || 'discovery') as ResearchJobDoc['jobType'],
    status: mappedStatus,
    source: j.source || 'pubmed',
    topicId: j.topicId || 'general',
    startedAt: j.startTime || j.createdAt,
    completedAt: j.endTime || null,
    totalItems: discovered,
    processedItems: imported,
    failedItems: failed,
    papersDiscovered: discovered,
    papersImported: imported,
    papersSkippedDuplicates: skipped,
    failedRecords: failed,
    retryCount: j.retryCount || 0,
    errorDetails:
      anyJ.errorDetails ||
      (Array.isArray(j.errors)
        ? j.errors.map((e) => ({ pmid: e.itemId, reason: e.message }))
        : []),
    queryUsed: anyJ.queryUsed || j.query,
    dateRange: anyJ.dateRange,
    errorMessage: j.errors?.[0]?.message || null,
    createdBy: j.triggeredBy,
    createdAt: j.createdAt || j.startTime,
    updatedAt: j.endTime || j.startTime || j.createdAt,
  };
}

export class PubMedPhase2ServiceClass {
  private readonly activeTopicLocks = new Set<string>();

  private findDuplicate(candidate: Pick<PubMedArticleRecord, 'pmid' | 'doi' | 'normalizedDoi' | 'title' | 'journal'>): {
    isDuplicate: boolean;
    reason: 'pmid' | 'doi' | 'title_journal' | null;
    existingPaperId: string | null;
  } {
    const papers = KnowledgeRepository.getState().researchPapers;
    const cleanPmid = String(candidate.pmid || '').trim();
    const cleanDoi = candidate.normalizedDoi || normalizeDoiValue(candidate.doi);
    const normTitle = normalizeTitleMatch(candidate.title);
    const normJournal = normalizeTitleMatch(candidate.journal);

    if (cleanPmid) {
      const byPmid = papers.find((p) => String(p.pmid || '').trim() === cleanPmid);
      if (byPmid) return { isDuplicate: true, reason: 'pmid', existingPaperId: byPmid.paperId };
    }
    if (cleanDoi) {
      const byDoi = papers.find((p) => normalizeDoiValue(p.doi) === cleanDoi);
      if (byDoi) return { isDuplicate: true, reason: 'doi', existingPaperId: byDoi.paperId };
    }
    if (normTitle.length >= 12 && normJournal.length >= 3) {
      const byTitle = papers.find(
        (p) => normalizeTitleMatch(p.title) === normTitle && normalizeTitleMatch(p.journal) === normJournal
      );
      if (byTitle) return { isDuplicate: true, reason: 'title_journal', existingPaperId: byTitle.paperId };
    }
    return { isDuplicate: false, reason: null, existingPaperId: null };
  }

  public async searchPubMed(filters: PubMedSearchFilters): Promise<PubMedSearchResponse> {
    const esearch = await PubMedService.searchPubMedAdvanced(filters);
    const parsed =
      esearch.pmids.length > 0
        ? await PubMedService.fetchArticlesByPMIDs(esearch.pmids, { verifyPmcLinkouts: true })
        : [];

    const items: PubMedArticleRecord[] = parsed.map((art) => {
      const rec = PubMedService.toPhase2Record(art);
      const dup = this.findDuplicate(rec);
      return {
        ...rec,
        alreadyImported: dup.isDuplicate,
        existingPaperId: dup.existingPaperId,
        duplicateReason: dup.reason,
      };
    });

    return {
      items,
      totalCount: esearch.totalCount,
      retstart: esearch.retstart ?? 0,
      retmax: esearch.retmax ?? items.length,
      queryUsed: esearch.queryUsed || filters.query || '',
      queryTranslation: esearch.queryTranslation,
      source: 'pubmed',
      executedAt: new Date().toISOString(),
    };
  }

  public async importPapers(params: {
    pmids?: string[];
    articles?: PubMedArticleRecord[];
    topicId?: string;
    researchArea?: string;
    queryUsed?: string;
    dateRange?: string;
    actorId: string;
    defaultPublicationStatus?: PaperPublicationStatus;
  }): Promise<PubMedImportResult> {
    const topicId = (params.topicId || 'general').trim();
    const researchArea = (params.researchArea || 'Pharmacology').trim();
    if (topicId !== 'general' && this.activeTopicLocks.has(topicId)) {
      throw new Error(`A PubMed import job is already running for topic '${topicId}'.`);
    }
    if (topicId !== 'general') this.activeTopicLocks.add(topicId);

    const jobId = `job_pubmed_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const jobRecord: ResearchJobRecord & Record<string, any> = {
      jobId,
      jobType: 'discovery',
      source: 'pubmed',
      query: params.queryUsed,
      queryUsed: params.queryUsed,
      dateRange: params.dateRange,
      topicId,
      startTime: now,
      status: 'running',
      progress: 10,
      currentStage: 'fetching_pubmed',
      recordsFound: 0,
      recordsProcessed: 0,
      recordsSkipped: 0,
      recordsFailed: 0,
      duplicatesDetected: 0,
      contentGenerated: 0,
      contentPublished: 0,
      errors: [],
      errorDetails: [],
      retryCount: 0,
      estimatedCost: 0,
      actualCost: 0,
      triggeredBy: params.actorId,
      createdAt: now,
    };
    KnowledgeRepository.upsertJob(jobRecord);

    const importedPaperIds: string[] = [];
    const duplicates: PubMedImportResult['duplicates'] = [];
    const failures: PubMedImportResult['failures'] = [];

    try {
      let candidates: PubMedArticleRecord[] = Array.isArray(params.articles) ? [...params.articles] : [];
      const missingPmids = (params.pmids || [])
        .map((id) => String(id).trim())
        .filter((id) => id && !candidates.some((a) => a.pmid === id));

      if (missingPmids.length > 0) {
        const fetched = await PubMedService.fetchArticlesByPMIDs(missingPmids, { verifyPmcLinkouts: true });
        candidates = [...candidates, ...fetched.map((f) => PubMedService.toPhase2Record(f))];
      }

      const pubStatus = params.defaultPublicationStatus || 'pending_review';
      for (const art of candidates) {
        if (!art.pmid || !/^\d+$/.test(art.pmid) || !art.title?.trim()) {
          failures.push({ pmid: art.pmid, reason: 'Invalid or incomplete PubMed article metadata.' });
          continue;
        }
        const dup = this.findDuplicate(art);
        if (dup.isDuplicate && dup.existingPaperId && dup.reason) {
          duplicates.push({ pmid: art.pmid, reason: dup.reason, existingPaperId: dup.existingPaperId });
          continue;
        }

        const paperId = `pubmed_${art.pmid}`;
        const ts = new Date().toISOString();
        const paperRecord: any = {
          paperId,
          title: art.title,
          authors: art.authors || [],
          abstract: art.abstract || '',
          journal: art.journal || '',
          publicationDate: art.publicationDate || '',
          publicationYear: art.publicationYear || new Date().getUTCFullYear(),
          receivedAt: art.receivedAt || null,
          doi: art.doi || '',
          normalizedDoi: art.normalizedDoi || normalizeDoiValue(art.doi),
          pmid: art.pmid,
          pmcid: art.pmcId || undefined,
          source: 'pubmed',
          sourceUrl: art.sourceURL,
          fullTextUrl: art.fullTextUrl,
          fullTextAvailability: art.fullTextAvailability,
          retrievalStatus: art.retrievalStatus,
          keywords: art.keywords || [],
          meshTerms: art.meshTerms || [],
          articleTypes: art.articleTypes || [],
          categories: [researchArea],
          relatedTopics: [],
          topicIds: topicId !== 'general' ? [topicId] : [],
          evidenceType: mapEvidenceTypeFromArticleTypes(art.articleTypes || []),
          publicationType: art.articleTypes?.[0] || 'Journal Article',
          sourceVerificationStatus: 'Verified',
          verificationStatus: 'Verified',
          summary: art.abstract ? art.abstract.slice(0, 320) : '',
          keyFindings: [],
          limitations: '',
          researchImplications: '',
          indexedAt: ts,
          lastUpdated: ts,
          reviewStatus: pubStatus === 'published' ? 'approved' : pubStatus === 'rejected' ? 'rejected' : 'pending',
          publicationStatus: pubStatus,
          provenance: {
            source: 'pubmed',
            endpoint: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils',
            fetchedAt: ts,
            queryUsed: params.queryUsed,
            retmode: 'xml',
            rawFieldsPreserved: true,
          },
          provenanceLog: [
            {
              source: 'pubmed',
              action: 'PUBMED_IMPORTED',
              timestamp: ts,
              fieldsUpdated: ['title', 'abstract', 'authors', 'journal', 'pmid', 'doi', 'pmcId', 'meshTerms'],
            },
          ],
          viewsCount: 0,
          bookmarksCount: 0,
        };

        KnowledgeRepository.upsertPaper(paperRecord);
        KnowledgeRepository.upsertUpdate({
          updateId: `upd_pubmed_${art.pmid}_${Date.now()}`,
          topicId,
          researchPaperId: paperId,
          paperTitle: art.title,
          updateType: 'new_evidence',
          policyTier: 'Policy B',
          previousContentVersion: 0,
          proposedContent: {
            pmid: art.pmid,
            doi: art.doi || '',
            pmcId: art.pmcId || '',
            journal: art.journal || '',
            researchArea,
          },
          evidence: {
            summary: art.abstract ? art.abstract.slice(0, 260) : `Imported PMID ${art.pmid}`,
            confidenceScore: 0.95,
            requiresHumanReview: pubStatus !== 'published',
            claimsSupportedBySource: true,
            sourceGroundingNotes: 'Direct NCBI PubMed EFetch XML import',
          },
          sourceReferences: [
            {
              pmid: art.pmid,
              doi: art.doi || undefined,
              title: art.title,
              url: art.sourceURL,
              verificationStatus: 'Verified',
            },
          ],
          changeSummary: `Imported PubMed record PMID:${art.pmid}`,
          impactAssessment: `Indexed under ${researchArea}`,
          confidence: 0.95,
          reviewStatus: pubStatus === 'published' ? 'approved' : 'pending',
          publicationStatus: pubStatus === 'published' ? 'published' : 'pending_review',
          createdAt: ts,
        });
        importedPaperIds.push(paperId);
      }

      if (topicId !== 'general') {
        const topic = KnowledgeRepository.getTopics().find((t) => t.topicId === topicId) as any;
        if (topic) {
          topic.lastCheckedAt = new Date().toISOString();
          topic.lastSearchAt = topic.lastCheckedAt;
          if (importedPaperIds.length > 0) {
            topic.lastSuccessfulImportAt = topic.lastCheckedAt;
            topic.importedCount = Number(topic.importedCount || 0) + importedPaperIds.length;
          }
          topic.lastResearchUpdate = topic.lastCheckedAt;
          KnowledgeRepository.upsertTopic(topic);
        }
      }

      const endIso = new Date().toISOString();
      const completedJob: ResearchJobRecord & Record<string, any> = {
        ...jobRecord,
        status: 'completed',
        progress: 100,
        currentStage: 'completed',
        endTime: endIso,
        recordsFound: candidates.length,
        recordsProcessed: importedPaperIds.length,
        recordsSkipped: duplicates.length,
        duplicatesDetected: duplicates.length,
        recordsFailed: failures.length,
        errors: failures.map((f) => ({
          stage: 'import',
          itemId: f.pmid,
          message: f.reason,
          timestamp: endIso,
          retryable: false,
        })),
        errorDetails: failures,
      };
      KnowledgeRepository.upsertJob(completedJob);

      return {
        jobId,
        discovered: candidates.length,
        imported: importedPaperIds.length,
        skippedDuplicates: duplicates.length,
        failed: failures.length,
        importedPaperIds,
        duplicates,
        failures,
      };
    } catch (err: any) {
      const failIso = new Date().toISOString();
      KnowledgeRepository.upsertJob({
        ...jobRecord,
        status: 'failed',
        progress: 100,
        currentStage: 'failed',
        endTime: failIso,
        recordsProcessed: importedPaperIds.length,
        recordsSkipped: duplicates.length,
        duplicatesDetected: duplicates.length,
        recordsFailed: failures.length + 1,
        errors: [
          {
            stage: 'import',
            message: err?.message || 'PubMed import failed',
            timestamp: failIso,
            retryable: true,
          },
        ],
      });
      throw err;
    } finally {
      if (topicId !== 'general') this.activeTopicLocks.delete(topicId);
    }
  }

  public async importAllByQuery(params: {
    searchInput: PubMedSearchFilters;
    topicId?: string;
    researchArea?: string;
    actorId: string;
    maxImportCap?: number;
    defaultPublicationStatus?: PaperPublicationStatus;
  }): Promise<PubMedImportResult> {
    const cap = Math.max(1, Math.min(200, params.maxImportCap || 50));
    const collectedPmids: string[] = [];
    let retstart = params.searchInput.retstart ?? 0;
    let queryUsed = '';

    while (collectedPmids.length < cap) {
      const pageLimit = Math.min(50, cap - collectedPmids.length);
      const res = await PubMedService.searchPubMedAdvanced({
        ...params.searchInput,
        retstart,
        retmax: pageLimit,
      });
      queryUsed = res.queryUsed || '';
      if (res.pmids.length === 0) break;
      collectedPmids.push(...res.pmids);
      retstart += res.pmids.length;
      if (retstart >= res.totalCount || res.pmids.length < pageLimit) break;
    }

    return this.importPapers({
      pmids: Array.from(new Set(collectedPmids)).slice(0, cap),
      topicId: params.topicId,
      researchArea: params.researchArea || params.searchInput.category || 'Pharmacology',
      queryUsed,
      dateRange: params.searchInput.dateRange,
      actorId: params.actorId,
      defaultPublicationStatus: params.defaultPublicationStatus || 'pending_review',
    });
  }

  public listPapers(filters?: {
    search?: string;
    category?: string;
    publicationStatus?: string;
    verificationStatus?: string;
    fullTextAvailability?: string;
    journal?: string;
    topicId?: string;
    limitCount?: number;
  }): { items: ResearchPaperDoc[]; total: number } {
    const res = KnowledgeRepository.getPapers({
      publicationStatus: filters?.publicationStatus === 'all' ? undefined : filters?.publicationStatus,
      verificationStatus: filters?.verificationStatus === 'all' ? undefined : filters?.verificationStatus,
      discipline: filters?.category === 'all' ? undefined : filters?.category,
      search: filters?.search,
      page: 1,
      pageSize: 200,
    });
    let items = res.items.map(mapPaperRecordToPhase2Doc);
    if (filters?.fullTextAvailability && filters.fullTextAvailability !== 'all') {
      items = items.filter((p) => p.fullTextAvailability === filters.fullTextAvailability);
    }
    if (filters?.journal && filters.journal !== 'all') {
      const j = filters.journal.toLowerCase();
      items = items.filter((p) => p.journal.toLowerCase() === j);
    }
    if (filters?.topicId && filters.topicId !== 'all') {
      items = items.filter((p) => Array.isArray(p.topicIds) && p.topicIds.includes(filters.topicId!));
    }
    const cap = Math.max(1, Math.min(100, filters?.limitCount || 50));
    return { items: items.slice(0, cap), total: items.length };
  }

  public updatePaperMetadata(params: {
    paperId: string;
    researchArea?: string;
    keywords?: string[];
    topicIds?: string[];
    editorialNotes?: string;
  }): ResearchPaperDoc {
    const existing = KnowledgeRepository.getState().researchPapers.find((p) => p.paperId === params.paperId) as any;
    if (!existing) throw new Error(`Research paper '${params.paperId}' not found.`);
    const now = new Date().toISOString();
    if (params.researchArea?.trim()) existing.categories = [params.researchArea.trim()];
    if (Array.isArray(params.keywords)) existing.keywords = params.keywords.map((k) => k.trim()).filter(Boolean);
    if (Array.isArray(params.topicIds)) existing.topicIds = Array.from(new Set(params.topicIds.filter(Boolean)));
    if (typeof params.editorialNotes === 'string') existing.reviewerNotes = params.editorialNotes.trim();
    existing.lastUpdated = now;
    KnowledgeRepository.upsertPaper(existing);
    return mapPaperRecordToPhase2Doc(existing);
  }

  public reviewPaper(params: {
    paperId: string;
    action: 'approve_publish' | 'mark_pending_review' | 'archive' | 'reject';
    editorialNotes?: string;
    actorId: string;
  }): ResearchPaperDoc {
    const existing = KnowledgeRepository.getState().researchPapers.find((p) => p.paperId === params.paperId) as any;
    if (!existing) throw new Error(`Research paper '${params.paperId}' not found.`);
    const now = new Date().toISOString();

    if (params.action === 'approve_publish') {
      existing.publicationStatus = 'published';
      existing.reviewStatus = 'approved';
      existing.sourceVerificationStatus = 'Verified';
      existing.verificationStatus = 'Verified';
      existing.approvedBy = params.actorId;
      existing.approvedAt = now;
    } else if (params.action === 'mark_pending_review') {
      existing.publicationStatus = 'pending_review';
      existing.reviewStatus = 'pending';
    } else if (params.action === 'archive') {
      existing.publicationStatus = 'archived';
    } else if (params.action === 'reject') {
      existing.publicationStatus = 'rejected';
      existing.reviewStatus = 'rejected';
      existing.verificationStatus = 'rejected';
    }
    if (typeof params.editorialNotes === 'string') existing.reviewerNotes = params.editorialNotes.trim();
    existing.lastUpdated = now;
    KnowledgeRepository.upsertPaper(existing);
    return mapPaperRecordToPhase2Doc(existing);
  }

  public listTopics(): ResearchTopicDoc[] {
    return KnowledgeRepository.getTopics().map(mapTopicRecordToPhase2Doc);
  }

  public upsertTopic(params: {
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
  }): ResearchTopicDoc {
    const now = new Date().toISOString();
    const slug = params.topicName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const topicId = params.id?.trim() || `topic_${slug.slice(0, 40)}_${Date.now().toString(36)}`;
    const existing = KnowledgeRepository.getTopics().find((t) => t.topicId === topicId) as any;

    const record: any = {
      ...(existing || {}),
      topicId,
      name: params.topicName.trim(),
      slug,
      category: params.category.trim() || 'Pharmacology',
      description: (params.description || '').trim(),
      relatedTopics: existing?.relatedTopics || [],
      synonyms: existing?.synonyms || [],
      keywords: params.keywords.map((k) => k.trim()).filter(Boolean),
      searchQuery: params.searchQuery.trim(),
      pubmedQuery: params.searchQuery.trim(),
      updateFrequency: params.updateFrequency,
      enabled: Boolean(params.isActive),
      isActive: Boolean(params.isActive),
      autoDiscoveryEnabled: params.autoDiscoveryEnabled ?? params.isActive,
      dateWindowDays: params.dateWindowDays || 14,
      overlapHours: params.overlapHours || 24,
      maxResultsPerRun: params.maxResultsPerRun || 20,
      sortBy: params.sortBy || 'most_recent',
      linkedSubjects: existing?.linkedSubjects || [params.category.trim() || 'Pharmacology'],
      linkedEquipment: existing?.linkedEquipment || [],
      linkedCompounds: existing?.linkedCompounds || [],
      linkedMedicines: existing?.linkedMedicines || [],
      linkedResearch: existing?.linkedResearch || [],
      contentCompleteness: existing?.contentCompleteness || 0,
      lastResearchUpdate: now,
      createdBy: existing?.createdBy || params.actorId,
      createdAt: existing?.createdAt || now,
    };
    KnowledgeRepository.upsertTopic(record);
    return mapTopicRecordToPhase2Doc(record);
  }

  public deleteTopic(topicId: string): void {
    const state = KnowledgeRepository.getState();
    state.researchTopics = state.researchTopics.filter((t) => t.topicId !== topicId);
    KnowledgeRepository.persist();
  }

  public async runTopicDiscoveryNow(topicId: string, actorId: string): Promise<PubMedImportResult> {
    const topic = this.listTopics().find((t) => t.id === topicId);
    if (!topic) throw new Error(`Topic '${topicId}' not found.`);
    const days = topic.dateWindowDays || 14;
    const startDate = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
    const endDate = new Date().toISOString().slice(0, 10);
    return this.importAllByQuery({
      searchInput: {
        query: topic.pubmedQuery || topic.searchQuery || topic.topicName,
        category: topic.category,
        dateRange: 'custom',
        customStartDate: startDate,
        customEndDate: endDate,
        sortBy: topic.sortBy || 'most_recent',
        retmax: topic.maxResultsPerRun || 20,
      },
      topicId: topic.id,
      researchArea: topic.category,
      actorId,
      maxImportCap: topic.maxResultsPerRun || 20,
      defaultPublicationStatus: 'pending_review',
    });
  }

  public listJobs(filters?: { status?: string; topicId?: string; limitCount?: number }): ResearchJobDoc[] {
    let jobs = KnowledgeRepository.getJobs().map(mapJobRecordToPhase2Doc);
    if (filters?.status && filters.status !== 'all') {
      jobs = jobs.filter((j) => j.status === filters.status);
    }
    if (filters?.topicId && filters.topicId !== 'all') {
      jobs = jobs.filter((j) => j.topicId === filters.topicId);
    }
    return jobs.slice(0, Math.min(100, Math.max(1, filters?.limitCount || 40)));
  }

  public cancelJob(jobId: string, actorId: string): ResearchJobDoc {
    const existing = KnowledgeRepository.getJobById(jobId);
    if (!existing) throw new Error(`Research job '${jobId}' not found.`);
    const now = new Date().toISOString();
    const updated: ResearchJobRecord = {
      ...existing,
      status: 'stopped',
      currentStage: 'cancelled',
      endTime: now,
      errors: [
        ...(existing.errors || []),
        {
          stage: 'cancelled',
          message: `Cancelled by ${actorId}`,
          timestamp: now,
          retryable: false,
        },
      ],
    };
    KnowledgeRepository.upsertJob(updated);
    return mapJobRecordToPhase2Doc(updated);
  }

  public async retryJob(jobId: string, actorId: string): Promise<PubMedImportResult> {
    const existing = KnowledgeRepository.getJobs().find((j) => j.jobId === jobId) as any;
    if (!existing) throw new Error(`Research job '${jobId}' not found.`);
    if (existing.topicId && existing.topicId !== 'general') {
      const topic = this.listTopics().find((t) => t.id === existing.topicId);
      if (topic) return this.runTopicDiscoveryNow(topic.id!, actorId);
    }
    return this.importAllByQuery({
      searchInput: {
        query: existing.queryUsed || 'pharmacology',
        dateRange: existing.dateRange || '30d',
        retmax: 20,
      },
      topicId: existing.topicId || 'general',
      actorId,
      maxImportCap: 25,
    });
  }
}

export const PubMedPhase2Service = new PubMedPhase2ServiceClass();
