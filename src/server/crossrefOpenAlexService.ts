import type { VerificationStatus } from '../types/researchIntelligence';
import { IntegrationConfigService } from './integrationConfigService';

export interface CrossrefWorkMetadata {
  doi: string;
  title: string;
  authors: string[];
  journal: string;
  publicationYear?: number;
  publicationDate?: string;
  citationCount?: number;
  publisher?: string;
  sourceUrl: string;
  type?: string;
}

export interface OpenAlexWorkMetadata {
  openAlexId: string;
  doi?: string;
  pmid?: string;
  pmcid?: string;
  title: string;
  authors: string[];
  journal: string;
  publicationYear?: number;
  citationCount?: number;
  openAccessUrl?: string;
  concepts: string[];
}

export interface CitationValidationResult {
  status: VerificationStatus;
  checkedSources: string[];
  matchedFields: string[];
  mismatchedFields: string[];
  titleSimilarity: number;
  resolvedDoi?: string;
  resolvedUrl?: string;
  citationCount?: number;
  verifiedAt: string;
  notes: string;
}

function normalizeTitle(t: string): string {
  return (t || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function jaccardSimilarity(a: string, b: string): number {
  const wordsA = new Set(normalizeTitle(a).split(' ').filter((w) => w.length > 2));
  const wordsB = new Set(normalizeTitle(b).split(' ').filter((w) => w.length > 2));
  if (wordsA.size === 0 || wordsB.size === 0) return 0;
  let intersection = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) intersection++;
  }
  const union = wordsA.size + wordsB.size - intersection;
  return union > 0 ? Number((intersection / union).toFixed(3)) : 0;
}

class CrossrefOpenAlexServiceClass {
  private getMailto(): string {
    return IntegrationConfigService.getCrossrefRuntimeConfig().email || 'research@rxscholar.edu';
  }

  private async fetchJson(url: string, timeoutMs = 12000): Promise<{ ok: boolean; status: number; data?: any; error?: string }> {
    const cr = IntegrationConfigService.getCrossrefRuntimeConfig();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': `${cr.toolName || 'RxScholar/2.0'} (mailto:${this.getMailto()})`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      if (!res.ok) {
        return { ok: false, status: res.status, error: `HTTP ${res.status}` };
      }
      const data = await res.json();
      return { ok: true, status: res.status, data };
    } catch (err: any) {
      return { ok: false, status: 0, error: err?.message || 'Network timeout' };
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Fetch metadata from Crossref by DOI
   */
  public async fetchCrossrefByDoi(rawDoi: string): Promise<{
    found: boolean;
    unavailable?: boolean;
    work?: CrossrefWorkMetadata;
    error?: string;
  }> {
    const cr = IntegrationConfigService.getCrossrefRuntimeConfig();
    if (!cr.isEnabled) {
      return { found: false, unavailable: true, error: 'Crossref integration is disabled.' };
    }
    const cleanDoi = rawDoi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').trim();
    if (!cleanDoi || !/^10\.\d{4,9}\/[-._;()/:A-Z0-9]+$/i.test(cleanDoi)) {
      return { found: false, error: 'Invalid DOI syntax' };
    }

    const res = await this.fetchJson(`${cr.endpoint}/${encodeURIComponent(cleanDoi)}`);
    if (!res.ok) {
      if (res.status === 404) return { found: false, error: 'DOI not registered in Crossref' };
      return { found: false, unavailable: true, error: res.error || 'Crossref unavailable' };
    }

    const msg = res.data?.message;
    if (!msg) return { found: false, error: 'Empty Crossref record' };

    const title = Array.isArray(msg.title) ? msg.title[0] || '' : msg.title || '';
    const authors: string[] = Array.isArray(msg.author)
      ? msg.author.map((a: any) => [a.given, a.family].filter(Boolean).join(' ').trim()).filter(Boolean)
      : [];
    const journal = Array.isArray(msg['container-title'])
      ? msg['container-title'][0] || ''
      : msg['container-title'] || '';
    const dateParts = msg.published?.['date-parts']?.[0] || msg.created?.['date-parts']?.[0] || [];
    const year = typeof dateParts[0] === 'number' ? dateParts[0] : undefined;
    const publicationDate =
      dateParts.length >= 1
        ? `${dateParts[0]}-${String(dateParts[1] || 1).padStart(2, '0')}-${String(dateParts[2] || 1).padStart(2, '0')}`
        : undefined;

    return {
      found: true,
      work: {
        doi: msg.DOI || cleanDoi,
        title,
        authors,
        journal,
        publicationYear: year,
        publicationDate,
        citationCount: typeof msg['is-referenced-by-count'] === 'number' ? msg['is-referenced-by-count'] : undefined,
        publisher: msg.publisher,
        sourceUrl: msg.URL || `https://doi.org/${cleanDoi}`,
        type: msg.type,
      },
    };
  }

  /**
   * Search Crossref by bibliographic title
   */
  public async searchCrossrefByTitle(title: string): Promise<CrossrefWorkMetadata[]> {
    const cr = IntegrationConfigService.getCrossrefRuntimeConfig();
    if (!title?.trim() || !cr.isEnabled) return [];
    const url = `${cr.endpoint}?query.title=${encodeURIComponent(title.trim())}&rows=3&mailto=${encodeURIComponent(cr.email)}`;
    const res = await this.fetchJson(url);
    if (!res.ok || !Array.isArray(res.data?.message?.items)) return [];

    return res.data.message.items.map((msg: any) => ({
      doi: msg.DOI,
      title: Array.isArray(msg.title) ? msg.title[0] || '' : '',
      authors: Array.isArray(msg.author)
        ? msg.author.map((a: any) => [a.given, a.family].filter(Boolean).join(' ')).filter(Boolean)
        : [],
      journal: Array.isArray(msg['container-title']) ? msg['container-title'][0] || '' : '',
      publicationYear: msg.published?.['date-parts']?.[0]?.[0],
      citationCount: msg['is-referenced-by-count'],
      sourceUrl: msg.URL || `https://doi.org/${msg.DOI}`,
    }));
  }

  /**
   * Fetch metadata from OpenAlex by DOI or PMID
   */
  public async fetchOpenAlexWork(params: { doi?: string; pmid?: string }): Promise<{
    found: boolean;
    unavailable?: boolean;
    work?: OpenAlexWorkMetadata;
    error?: string;
  }> {
    const oa = IntegrationConfigService.getOpenAlexRuntimeConfig();
    if (!oa.isEnabled) {
      return { found: false, unavailable: true, error: 'OpenAlex integration is disabled.' };
    }
    let endpoint = '';
    if (params.doi) {
      const cleanDoi = params.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').trim();
      endpoint = `${oa.endpoint}/https://doi.org/${encodeURIComponent(cleanDoi)}`;
    } else if (params.pmid) {
      endpoint = `${oa.endpoint}/pmid:${encodeURIComponent(params.pmid.trim())}`;
    } else {
      return { found: false, error: 'DOI or PMID required' };
    }

    const qs = new URLSearchParams();
    if (oa.email) qs.set('mailto', oa.email);
    if (oa.apiKey) qs.set('api_key', oa.apiKey);
    const res = await this.fetchJson(`${endpoint}${endpoint.includes('?') ? '&' : '?'}${qs.toString()}`);
    if (!res.ok) {
      if (res.status === 404) return { found: false, error: 'Work not indexed in OpenAlex' };
      return { found: false, unavailable: true, error: res.error || 'OpenAlex unavailable' };
    }

    const w = res.data;
    if (!w || !w.id) return { found: false, error: 'Empty OpenAlex response' };

    const authors: string[] = Array.isArray(w.authorships)
      ? w.authorships.map((a: any) => a?.author?.display_name).filter(Boolean)
      : [];
    const journal = w.primary_location?.source?.display_name || '';
    const openAccessUrl = w.open_access?.oa_url || w.best_oa_location?.pdf_url || undefined;
    const concepts: string[] = Array.isArray(w.concepts)
      ? w.concepts.slice(0, 8).map((c: any) => c.display_name).filter(Boolean)
      : [];

    const doiClean = typeof w.doi === 'string' ? w.doi.replace(/^https?:\/\/doi\.org\//i, '') : undefined;
    const pmidId = w.ids?.pmid ? String(w.ids.pmid).replace(/^https?:\/\/pubmed\.ncbi\.nlm\.nih\.gov\//i, '').replace(/\/$/, '') : undefined;
    const pmcidId = w.ids?.pmcid ? String(w.ids.pmcid).replace(/^https?:\/\/www\.ncbi\.nlm\.nih\.gov\/pmc\/articles\//i, '').replace(/\/$/, '') : undefined;

    return {
      found: true,
      work: {
        openAlexId: w.id,
        doi: doiClean,
        pmid: pmidId,
        pmcid: pmcidId,
        title: w.title || w.display_name || '',
        authors,
        journal,
        publicationYear: w.publication_year,
        citationCount: typeof w.cited_by_count === 'number' ? w.cited_by_count : undefined,
        openAccessUrl,
        concepts,
      },
    };
  }

  /**
   * Search OpenAlex works by query string
   */
  public async searchOpenAlex(query: string, perPage = 8): Promise<OpenAlexWorkMetadata[]> {
    const oa = IntegrationConfigService.getOpenAlexRuntimeConfig();
    if (!query?.trim() || !oa.isEnabled) return [];
    const qs = new URLSearchParams({
      search: query.trim(),
      'per-page': String(Math.min(Math.max(1, perPage), 25)),
      sort: 'cited_by_count:desc',
    });
    if (oa.email) qs.set('mailto', oa.email);
    if (oa.apiKey) qs.set('api_key', oa.apiKey);
    const url = `${oa.endpoint}?${qs.toString()}`;
    const res = await this.fetchJson(url);
    if (!res.ok || !Array.isArray(res.data?.results)) return [];

    return res.data.results.map((w: any) => ({
      openAlexId: w.id,
      doi: typeof w.doi === 'string' ? w.doi.replace(/^https?:\/\/doi\.org\//i, '') : undefined,
      pmid: w.ids?.pmid ? String(w.ids.pmid).replace(/^https?:\/\/pubmed\.ncbi\.nlm\.nih\.gov\//i, '').replace(/\/$/, '') : undefined,
      title: w.title || w.display_name || '',
      authors: Array.isArray(w.authorships)
        ? w.authorships.map((a: any) => a?.author?.display_name).filter(Boolean)
        : [],
      journal: w.primary_location?.source?.display_name || '',
      publicationYear: w.publication_year,
      citationCount: w.cited_by_count,
      openAccessUrl: w.open_access?.oa_url,
      concepts: Array.isArray(w.concepts) ? w.concepts.slice(0, 6).map((c: any) => c.display_name).filter(Boolean) : [],
    }));
  }

  /**
   * Official Citation & Source Validation Engine
   * Never hallucinates validity. Returns exact VerificationStatus enum.
   */
  public async validateCitation(input: {
    doi?: string;
    pmid?: string;
    title?: string;
    authors?: string[];
    journal?: string;
    publicationYear?: number;
  }): Promise<CitationValidationResult> {
    const checkedSources: string[] = [];
    const matchedFields: string[] = [];
    const mismatchedFields: string[] = [];
    let titleSimilarity = 0;
    let resolvedDoi = input.doi?.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').trim();
    let resolvedUrl: string | undefined;
    let citationCount: number | undefined;
    let crossrefFound = false;
    let openAlexFound = false;
    let anyUnavailable = false;
    let invalidSyntax = false;

    // 1. Validate DOI against Crossref
    if (resolvedDoi) {
      checkedSources.push('Crossref');
      const cr = await this.fetchCrossrefByDoi(resolvedDoi);
      if (cr.error === 'Invalid DOI syntax') {
        invalidSyntax = true;
        mismatchedFields.push('doi_syntax');
      } else if (cr.unavailable) {
        anyUnavailable = true;
      } else if (cr.found && cr.work) {
        crossrefFound = true;
        resolvedDoi = cr.work.doi;
        resolvedUrl = cr.work.sourceUrl;
        citationCount = cr.work.citationCount;
        matchedFields.push('doi');

        if (input.title) {
          titleSimilarity = jaccardSimilarity(input.title, cr.work.title);
          if (titleSimilarity >= 0.65) matchedFields.push('title');
          else mismatchedFields.push('title');
        }
        if (input.publicationYear && cr.work.publicationYear) {
          if (Math.abs(input.publicationYear - cr.work.publicationYear) <= 1) {
            matchedFields.push('publicationYear');
          } else {
            mismatchedFields.push('publicationYear');
          }
        }
        if (input.journal && cr.work.journal) {
          if (
            cr.work.journal.toLowerCase().includes(input.journal.toLowerCase().slice(0, 10)) ||
            input.journal.toLowerCase().includes(cr.work.journal.toLowerCase().slice(0, 10))
          ) {
            matchedFields.push('journal');
          }
        }
      } else {
        mismatchedFields.push('doi_not_found');
      }
    }

    // 2. Check OpenAlex by DOI or PMID
    if (resolvedDoi || input.pmid) {
      checkedSources.push('OpenAlex');
      const oa = await this.fetchOpenAlexWork({ doi: resolvedDoi, pmid: input.pmid });
      if (oa.unavailable) {
        anyUnavailable = true;
      } else if (oa.found && oa.work) {
        openAlexFound = true;
        if (typeof oa.work.citationCount === 'number') {
          citationCount = Math.max(citationCount || 0, oa.work.citationCount);
        }
        if (!resolvedUrl && oa.work.openAccessUrl) {
          resolvedUrl = oa.work.openAccessUrl;
        }
        if (input.title && titleSimilarity === 0) {
          titleSimilarity = jaccardSimilarity(input.title, oa.work.title);
          if (titleSimilarity >= 0.65) matchedFields.push('title');
          else mismatchedFields.push('title');
        }
        if (input.pmid && oa.work.pmid === input.pmid) {
          matchedFields.push('pmid');
        }
      }
    }

    // 3. Determine final VerificationStatus
    let status: VerificationStatus = 'Unverified';
    let notes = '';

    if (invalidSyntax) {
      status = 'Invalid';
      notes = 'Provided DOI does not conform to standard DOI syntax (10.xxxx/...).';
    } else if (!crossrefFound && !openAlexFound) {
      if (anyUnavailable) {
        status = 'Source Unavailable';
        notes = 'Authoritative verification APIs (Crossref/OpenAlex) returned transient unavailability or timeout.';
      } else if (input.pmid && !resolvedDoi) {
        status = 'Partially Verified';
        notes = 'PubMed PMID present, but DOI could not be corroborated in Crossref/OpenAlex.';
      } else {
        status = 'Unverified';
        notes = 'Record could not be independently verified against Crossref or OpenAlex.';
      }
    } else if (mismatchedFields.includes('title') || mismatchedFields.includes('doi_not_found')) {
      status = mismatchedFields.includes('doi_not_found') ? 'Invalid' : 'Partially Verified';
      notes = `Matched [${matchedFields.join(', ') || 'none'}], but discrepancies detected in [${mismatchedFields.join(', ')}].`;
    } else {
      status = 'Verified';
      notes = `Verified across ${checkedSources.join(' + ')} (title similarity: ${(titleSimilarity * 100).toFixed(0)}%).`;
    }

    return {
      status,
      checkedSources,
      matchedFields: Array.from(new Set(matchedFields)),
      mismatchedFields: Array.from(new Set(mismatchedFields)),
      titleSimilarity,
      resolvedDoi,
      resolvedUrl,
      citationCount,
      verifiedAt: new Date().toISOString(),
      notes,
    };
  }
}

export const CrossrefOpenAlexService = new CrossrefOpenAlexServiceClass();
