import {
  ResearchIngestionJob,
  ContentVersionRecord,
  AutomatedResearchReport,
  VerifiedReferenceItem,
} from '../types';
import { ResearchPipelineService } from './researchPipelineService';
import { CrossrefOpenAlexService } from './crossrefOpenAlexService';
import { KnowledgeRepository } from './knowledgeRepository';

/**
 * RxScholar Research Discovery Service
 * Bridges legacy endpoints to the real ResearchPipelineService, CrossrefOpenAlexService, and KnowledgeRepository.
 */
export class ResearchDiscoveryService {
  /**
   * Run live discovery pipeline against real PubMed / Crossref / OpenAlex feeds
   */
  public static async runDiscoveryJob(
    queryText: string,
    source: 'pubmed' | 'crossref' | 'openalex' | 'pubchem' | 'fda' | 'who' = 'pubmed'
  ): Promise<ResearchIngestionJob> {
    const job = await ResearchPipelineService.discoverResearch({
      query: queryText,
      maxResults: 6,
      triggeredBy: `legacy_endpoint_${source}`,
    });

    return {
      id: job.jobId,
      source,
      query: job.query || queryText,
      status: job.status === 'failed' ? 'failed' : job.status === 'running' ? 'in_progress' : 'completed',
      itemsFound: job.recordsFound,
      itemsIndexed: job.recordsProcessed,
      duplicateCount: job.duplicatesDetected,
      error: job.errors?.[0]?.message,
      createdAt: job.createdAt,
      finishedAt: job.endTime,
    };
  }

  /**
   * Real DOI validation against official Crossref REST API & OpenAlex
   */
  public static async validateDoi(doi: string): Promise<VerifiedReferenceItem> {
    const cleanDoi = doi.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
    const cr = await CrossrefOpenAlexService.fetchCrossrefByDoi(cleanDoi);

    if (cr.found && cr.work) {
      return {
        id: `ref_doi_${Date.now()}`,
        title: cr.work.title || 'Title not reported in Crossref',
        authors: cr.work.authors.length > 0 ? cr.work.authors : ['Not reported in source'],
        journalOrOrg: cr.work.journal || 'Not reported in source',
        publicationYear: cr.work.publicationYear || new Date().getUTCFullYear(),
        doi: cr.work.doi,
        officialUrl: cr.work.sourceUrl,
        sourceType: 'peer_reviewed',
        verificationStatus: 'verified',
        verifiedDate: new Date().toISOString(),
      };
    }

    return {
      id: `ref_doi_${Date.now()}`,
      title: `Unverified DOI (${cleanDoi})`,
      authors: ['Not verified in Crossref'],
      journalOrOrg: cr.unavailable ? 'Crossref Source Unavailable' : 'Unverified DOI Registry',
      publicationYear: new Date().getUTCFullYear(),
      doi: cleanDoi,
      officialUrl: `https://doi.org/${cleanDoi}`,
      sourceType: 'peer_reviewed',
      verificationStatus: cr.unavailable ? 'failed_crossref' : 'unverified',
    };
  }

  /**
   * Automated Periodic Reports computed from actual KnowledgeRepository records
   */
  public static generateAutomatedReport(
    reportType: 'daily' | 'weekly' | 'monthly' = 'daily'
  ): AutomatedResearchReport {
    const now = new Date();
    const lookbackMs =
      reportType === 'daily' ? 86400000 : reportType === 'weekly' ? 86400000 * 7 : 86400000 * 30;
    const periodStartDate = new Date(now.getTime() - lookbackMs);
    const periodStart = periodStartDate.toISOString();

    const state = KnowledgeRepository.getState();
    const recentPapers = state.researchPapers.filter(
      (p) => new Date(p.indexedAt).getTime() >= periodStartDate.getTime()
    );
    const recentUpdates = state.researchUpdates.filter(
      (u) => new Date(u.createdAt).getTime() >= periodStartDate.getTime()
    );
    const recentEdu = state.educationalContent.filter(
      (c) => new Date(c.createdAt).getTime() >= periodStartDate.getTime()
    );

    const titles: Record<string, string> = {
      daily: 'RxScholar Daily Pharmaceutical Research Intelligence Briefing',
      weekly: 'RxScholar Weekly Comprehensive Knowledge Expansion Dossier',
      monthly: 'RxScholar Monthly Global Pharmaceutical Innovation & Freshness Report',
    };

    const keyBreakthroughs = recentPapers.length > 0
      ? recentPapers.slice(0, 5).map((p) => `${p.title} (${p.journal}, ${p.publicationYear}) [${p.sourceVerificationStatus}]`)
      : ['No new papers indexed in this time window. Run Automated Discovery to fetch latest PubMed studies.'];

    const regulatoryUpdates = recentPapers
      .filter((p) => p.clinicalSafetyFlag || p.categories.includes('Regulatory Affairs') || p.categories.includes('Drug Safety'))
      .slice(0, 5)
      .map((p) => `${p.title} — Status: ${p.reviewStatus.toUpperCase()}`);

    return {
      id: `report_${reportType}_${Date.now()}`,
      reportType,
      title: titles[reportType],
      periodStart,
      periodEnd: now.toISOString(),
      newPublicationsCount: recentPapers.length,
      keyBreakthroughs,
      regulatoryUpdates: regulatoryUpdates.length > 0 ? regulatoryUpdates : ['No safety/regulatory flagged records in this period.'],
      expandedTopicsCount: recentEdu.length + recentUpdates.length,
      pendingReviewCount: state.researchPapers.filter((p) => p.reviewStatus === 'pending').length +
        state.researchUpdates.filter((u) => u.reviewStatus === 'pending').length,
      generatedAt: now.toISOString(),
    };
  }

  public static getJobsHistory(): ResearchIngestionJob[] {
    return KnowledgeRepository.getJobs().map((j) => ({
      id: j.jobId,
      source: 'pubmed',
      query: j.query || j.jobType,
      status: j.status === 'failed' ? 'failed' : j.status === 'running' ? 'in_progress' : 'completed',
      itemsFound: j.recordsFound,
      itemsIndexed: j.recordsProcessed,
      duplicateCount: j.duplicatesDetected,
      error: j.errors?.[0]?.message,
      createdAt: j.createdAt,
      finishedAt: j.endTime,
    }));
  }

  public static getVersionHistory(): ContentVersionRecord[] {
    return KnowledgeRepository.getVersions().map((v) => ({
      id: v.versionId,
      topicId: v.contentId,
      topicTitle: v.title,
      versionNumber: v.versionNumber,
      changeReason: v.updateReason,
      previousSummary: v.diffSummary || 'Previous version snapshot',
      newSummary: v.updateReason,
      sourceUrl: v.sourceEvidence?.[0]?.url,
      sourceDoi: v.sourceEvidence?.[0]?.doi,
      evidenceLevel: 'consensus',
      status: v.status === 'approved' ? 'approved' : v.status === 'rejected' ? 'rejected' : 'pending_review',
      authorOrReviewer: v.approvedBy || v.createdBy,
      timestamp: v.createdAt,
    }));
  }
}
