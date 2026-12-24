import { XMLParser } from 'fast-xml-parser';
import { IntegrationConfigService } from './integrationConfigService';
import type {
  FullTextAvailability,
  PubMedArticleRecord,
  PubMedDateRangePreset,
  PubMedSearchFilters,
  PubMedSortOption,
} from '../types/firebasePhase1';

export interface PubMedParsedArticle {
  pmid: string;
  pmcid?: string;
  doi?: string;
  normalizedDoi?: string;
  title: string;
  authors: string[];
  abstract: string;
  journal: string;
  publicationDate: string;
  publicationYear: number;
  receivedAt?: string | null;
  publicationTypes: string[];
  keywords: string[];
  meshTerms: string[];
  sourceUrl: string;
  fullTextUrl?: string;
  fullTextAvailability: FullTextAvailability;
  retrievalStatus: 'retrieved' | 'partial' | 'failed';
}

export interface PubMedSearchResult {
  pmids: string[];
  totalCount: number;
  retstart?: number;
  retmax?: number;
  queryUsed?: string;
  queryTranslation?: string;
  source: 'pubmed';
}

const EUTILS_BASE = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
const RETRYABLE_CODES = new Set([429, 500, 502, 503, 504]);

const CATEGORY_PUBMED_FILTERS: Record<string, string> = {
  Pharmacology: '("Pharmacology"[MeSH Terms] OR pharmacology[Title/Abstract])',
  Pharmaceutics: '("Pharmaceutics"[Title/Abstract] OR "Drug Delivery Systems"[MeSH Terms] OR formulation[Title/Abstract])',
  'Medicinal Chemistry': '("Chemistry, Pharmaceutical"[MeSH Terms] OR "Drug Design"[MeSH Terms] OR SAR[Title/Abstract])',
  'Clinical Pharmacy': '("Pharmacy Service, Hospital"[MeSH Terms] OR "Clinical Pharmacy"[Title/Abstract] OR pharmacotherapy[Title/Abstract])',
  Pharmacognosy: '("Pharmacognosy"[MeSH Terms] OR "Plants, Medicinal"[MeSH Terms] OR phytochemical[Title/Abstract])',
  'Pharmaceutical Analysis': '("Chromatography"[MeSH Terms] OR "Spectrometry"[Title/Abstract] OR assay[Title/Abstract])',
  'Regulatory Affairs': '("Drug Approval"[MeSH Terms] OR "United States Food and Drug Administration"[MeSH Terms] OR pharmacovigilance[Title/Abstract])',
  Toxicology: '("Toxicology"[MeSH Terms] OR toxicity[Title/Abstract] OR "Drug-Related Side Effects and Adverse Reactions"[MeSH Terms])',
};

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  trimValues: true,
  isArray: (name) =>
    [
      'PubmedArticle',
      'Author',
      'AbstractText',
      'ArticleId',
      'PublicationType',
      'Keyword',
      'MeshHeading',
      'PubMedPubDate',
    ].includes(name),
});

export function normalizeDoiValue(doi?: string | null): string {
  if (!doi || typeof doi !== 'string') return '';
  return doi
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .toLowerCase();
}

export function normalizeTitleMatch(title?: string | null): string {
  if (!title || typeof title !== 'string') return '';
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatNcbiDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}/${m}/${d}`;
}

export function buildPubMedSearchTerm(filters: PubMedSearchFilters): string {
  const parts: string[] = [];
  const rawQuery = (filters.query || '').trim();
  const advQuery = (filters.advancedQuery || '').trim();

  if (rawQuery) parts.push(`(${rawQuery})`);
  if (advQuery) parts.push(`(${advQuery})`);

  const cat = (filters.category || '').trim();
  if (cat && cat !== 'All' && cat !== 'all') {
    parts.push(CATEGORY_PUBMED_FILTERS[cat] || `("${cat}"[Title/Abstract])`);
  }

  return parts.join(' AND ');
}

export function resolveDateFilterWindow(
  preset?: PubMedDateRangePreset,
  customStartDate?: string,
  customEndDate?: string
): { mindate?: string; maxdate?: string; datetype?: 'pdat' } {
  const now = new Date();
  if (!preset || preset === 'all') return {};
  if (preset === 'custom') {
    const start = customStartDate ? new Date(customStartDate) : null;
    const end = customEndDate ? new Date(customEndDate) : now;
    if (start && !Number.isNaN(start.getTime())) {
      const safeEnd = end && !Number.isNaN(end.getTime()) ? end : now;
      return {
        mindate: formatNcbiDate(start),
        maxdate: formatNcbiDate(safeEnd),
        datetype: 'pdat',
      };
    }
    return {};
  }
  const daysMap: Record<Exclude<PubMedDateRangePreset, 'custom' | 'all'>, number> = {
    '7d': 7,
    '30d': 30,
    '90d': 90,
    '1y': 365,
  };
  const from = new Date(now.getTime() - daysMap[preset] * 86_400_000);
  return {
    mindate: formatNcbiDate(from),
    maxdate: formatNcbiDate(now),
    datetype: 'pdat',
  };
}

function mapSortParam(sortBy?: PubMedSortOption): string {
  if (sortBy === 'best_match') return 'relevance';
  if (sortBy === 'most_recent') return 'most+recent';
  return 'pub+date';
}

class PubMedServiceClass {
  private lastRequestAt = 0;
  private rateQueue: Promise<void> = Promise.resolve();

  private getConfig() {
    return IntegrationConfigService.getPubMedRuntimeConfig();
  }

  private getApiKey(): string | undefined {
    const key = (this.getConfig().apiKey || '').trim();
    return key.length > 0 ? key : undefined;
  }

  private scheduleRateSlot(): Promise<void> {
    const cfg = this.getConfig();
    const minIntervalMs = Math.ceil(1000 / Math.max(1, cfg.requestsPerSecond)) + 15;
    const run = this.rateQueue.then(async () => {
      const now = Date.now();
      const wait = Math.max(0, this.lastRequestAt + minIntervalMs - now);
      if (wait > 0) {
        await new Promise((r) => setTimeout(r, wait));
      }
      this.lastRequestAt = Date.now();
    });
    this.rateQueue = run.catch(() => undefined);
    return run;
  }

  private sanitizeError(msg: string): string {
    const apiKey = this.getApiKey();
    let cleaned = msg;
    if (apiKey) cleaned = cleaned.split(apiKey).join('[REDACTED]');
    return cleaned.replace(/api_key=[^&\s]+/gi, 'api_key=[REDACTED]');
  }

  private async fetchWithRetry(url: string, timeoutMs = 18000, maxRetries = 3): Promise<Response> {
    const cfg = this.getConfig();
    if (!cfg.isEnabled) {
      throw new Error('PubMed / NCBI integration is disabled in Settings → API & Integrations.');
    }

    let lastErr: Error | null = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      await this.scheduleRateSlot();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          headers: {
            'User-Agent': `${cfg.toolName || 'RxScholar'}/2.0 (mailto:${cfg.email || 'research@rxscholar.edu'})`,
          },
          signal: controller.signal,
        });
        if (!res.ok && RETRYABLE_CODES.has(res.status) && attempt < maxRetries) {
          const backoffMs = Math.min(8000, 450 * Math.pow(2, attempt)) + Math.floor(Math.random() * 120);
          await new Promise((r) => setTimeout(r, backoffMs));
          continue;
        }
        return res;
      } catch (err: any) {
        lastErr = new Error(this.sanitizeError(err?.message || 'PubMed network error'));
        if (attempt < maxRetries) {
          const backoffMs = Math.min(8000, 450 * Math.pow(2, attempt)) + Math.floor(Math.random() * 120);
          await new Promise((r) => setTimeout(r, backoffMs));
          continue;
        }
        throw lastErr;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastErr || new Error('PubMed request failed after retries.');
  }

  public async searchPubMedAdvanced(filters: PubMedSearchFilters): Promise<PubMedSearchResult> {
    const term = buildPubMedSearchTerm(filters);
    if (!term) {
      throw new Error('PubMed search query or category filter cannot be empty.');
    }

    const cfg = this.getConfig();
    const retstart = Math.max(0, Number(filters.retstart || 0) || 0);
    const retmax = Math.max(1, Math.min(100, Number(filters.retmax || cfg.defaultRetmax || 20) || 20));
    const params = new URLSearchParams({
      db: 'pubmed',
      term,
      retstart: String(retstart),
      retmax: String(retmax),
      retmode: 'json',
      sort: mapSortParam(filters.sortBy),
      tool: cfg.toolName || 'RxScholar',
    });
    if (cfg.email) params.set('email', cfg.email);
    const apiKey = this.getApiKey();
    if (apiKey) params.set('api_key', apiKey);

    const win = resolveDateFilterWindow(filters.dateRange, filters.customStartDate, filters.customEndDate);
    if (win.mindate && win.maxdate) {
      params.set('mindate', win.mindate);
      params.set('maxdate', win.maxdate);
      params.set('datetype', win.datetype || 'pdat');
    }

    const base = (cfg.endpoint || EUTILS_BASE).replace(/\/+$/, '');
    const res = await this.fetchWithRetry(`${base}/esearch.fcgi?${params.toString()}`);
    if (!res.ok) {
      throw new Error(`PubMed ESearch HTTP ${res.status}: ${res.statusText}`);
    }

    const json = (await res.json()) as any;
    const result = json?.esearchresult;
    if (!result) {
      throw new Error('PubMed ESearch returned an unexpected payload.');
    }
    if (result.ERROR) {
      throw new Error(`PubMed ESearch error: ${String(result.ERROR)}`);
    }

    return {
      pmids: Array.isArray(result.idlist) ? result.idlist.map(String) : [],
      totalCount: Number(result.count || 0),
      retstart: Number(result.retstart ?? retstart),
      retmax: Number(result.retmax ?? retmax),
      queryUsed: term,
      queryTranslation: result.querytranslation,
      source: 'pubmed',
    };
  }

  /**
   * Backwards-compatible Phase 1 ESearch wrapper
   */
  public async searchPMIDs(query: string, retmax = 10, minYear?: number): Promise<PubMedSearchResult> {
    return this.searchPubMedAdvanced({
      query,
      retmax,
      sortBy: 'publication_date',
      ...(minYear && minYear >= 1950
        ? {
            dateRange: 'custom',
            customStartDate: `${minYear}-01-01`,
            customEndDate: `${new Date().getUTCFullYear() + 1}-12-31`,
          }
        : { dateRange: 'all' }),
    });
  }

  public async fetchSummaries(pmids: string[]): Promise<Record<string, any>> {
    if (!pmids.length) return {};
    const cfg = this.getConfig();
    const params = new URLSearchParams({
      db: 'pubmed',
      id: pmids.slice(0, 100).join(','),
      retmode: 'json',
      tool: cfg.toolName || 'RxScholar',
    });
    if (cfg.email) params.set('email', cfg.email);
    const apiKey = this.getApiKey();
    if (apiKey) params.set('api_key', apiKey);

    const base = (cfg.endpoint || EUTILS_BASE).replace(/\/+$/, '');
    const res = await this.fetchWithRetry(`${base}/esummary.fcgi?${params.toString()}`);
    if (!res.ok) {
      throw new Error(`PubMed ESummary HTTP ${res.status}`);
    }
    const json = (await res.json()) as any;
    return json?.result || {};
  }

  public async fetchPmcLinkoutPmids(pmids: string[]): Promise<Set<string>> {
    const clean = Array.from(new Set(pmids.map((id) => String(id).trim()).filter(Boolean))).slice(0, 100);
    const matched = new Set<string>();
    if (clean.length === 0) return matched;
    try {
      const cfg = this.getConfig();
      const params = new URLSearchParams({
        dbfrom: 'pubmed',
        db: 'pmc',
        id: clean.join(','),
        retmode: 'json',
        tool: cfg.toolName || 'RxScholar',
      });
      if (cfg.email) params.set('email', cfg.email);
      const apiKey = this.getApiKey();
      if (apiKey) params.set('api_key', apiKey);
      const base = (cfg.endpoint || EUTILS_BASE).replace(/\/+$/, '');
      const res = await this.fetchWithRetry(`${base}/elink.fcgi?${params.toString()}`);
      if (!res.ok) return matched;
      const json = (await res.json()) as any;
      const linksets = Array.isArray(json?.linksets) ? json.linksets : [];
      for (const ls of linksets) {
        const ids = Array.isArray(ls?.ids) ? ls.ids : [];
        const dbs = Array.isArray(ls?.linksetdbs) ? ls.linksetdbs : [];
        const hasPmc = dbs.some(
          (dbItem: any) => String(dbItem?.dbto || '').toLowerCase() === 'pmc' && Array.isArray(dbItem?.links) && dbItem.links.length > 0
        );
        if (hasPmc) {
          for (const id of ids) matched.add(String(id).trim());
        }
      }
    } catch {
      // Non-fatal
    }
    return matched;
  }

  public async fetchRelatedPMIDs(pmid: string, limit = 6): Promise<string[]> {
    const clean = String(pmid || '').trim();
    if (!clean) return [];
    const cfg = this.getConfig();
    const params = new URLSearchParams({
      dbfrom: 'pubmed',
      db: 'pubmed',
      linkname: 'pubmed_pubmed',
      id: clean,
      retmode: 'json',
      tool: cfg.toolName || 'RxScholar',
    });
    if (cfg.email) params.set('email', cfg.email);
    const apiKey = this.getApiKey();
    if (apiKey) params.set('api_key', apiKey);
    const base = (cfg.endpoint || EUTILS_BASE).replace(/\/+$/, '');
    const res = await this.fetchWithRetry(`${base}/elink.fcgi?${params.toString()}`);
    if (!res.ok) throw new Error(`PubMed ELink HTTP ${res.status}`);
    const json = (await res.json()) as any;
    const related: string[] = [];
    for (const ls of Array.isArray(json?.linksets) ? json.linksets : []) {
      for (const dbItem of Array.isArray(ls?.linksetdbs) ? ls.linksetdbs : []) {
        for (const linkId of Array.isArray(dbItem?.links) ? dbItem.links : []) {
          const strId = String(linkId).trim();
          if (strId && strId !== clean && !related.includes(strId)) {
            related.push(strId);
            if (related.length >= limit) return related;
          }
        }
      }
    }
    return related;
  }

  public async fetchArticlesByPMIDs(
    pmids: string[],
    options?: { verifyPmcLinkouts?: boolean }
  ): Promise<PubMedParsedArticle[]> {
    const cleanIds = Array.from(new Set(pmids.map((id) => String(id).trim()).filter(Boolean)));
    if (cleanIds.length === 0) return [];

    const linkoutSet = options?.verifyPmcLinkouts
      ? await this.fetchPmcLinkoutPmids(cleanIds)
      : new Set<string>();

    const batches: string[][] = [];
    for (let i = 0; i < cleanIds.length; i += 25) {
      batches.push(cleanIds.slice(i, i + 25));
    }

    const allArticles: PubMedParsedArticle[] = [];
    const cfg = this.getConfig();
    const base = (cfg.endpoint || EUTILS_BASE).replace(/\/+$/, '');

    for (const batch of batches) {
      const params = new URLSearchParams({
        db: 'pubmed',
        id: batch.join(','),
        retmode: 'xml',
        tool: cfg.toolName || 'RxScholar',
      });
      if (cfg.email) params.set('email', cfg.email);
      const apiKey = this.getApiKey();
      if (apiKey) params.set('api_key', apiKey);

      const res = await this.fetchWithRetry(`${base}/efetch.fcgi?${params.toString()}`, 25000);
      if (!res.ok) {
        throw new Error(`PubMed EFetch HTTP ${res.status}: ${res.statusText}`);
      }
      const xmlText = await res.text();
      const parsed = xmlParser.parse(xmlText);
      const pubmedArticles = parsed?.PubmedArticleSet?.PubmedArticle || [];

      for (const item of pubmedArticles) {
        const parsedArticle = this.mapXmlArticle(item, linkoutSet);
        if (parsedArticle) {
          allArticles.push(parsedArticle);
        }
      }
    }

    const byPmid = new Map(allArticles.map((a) => [a.pmid, a]));
    return cleanIds.map((id) => byPmid.get(id)).filter((item): item is PubMedParsedArticle => Boolean(item));
  }

  public toPhase2Record(article: PubMedParsedArticle): PubMedArticleRecord {
    return {
      pmid: article.pmid,
      doi: article.doi || '',
      normalizedDoi: article.normalizedDoi || normalizeDoiValue(article.doi),
      pmcId: article.pmcid || '',
      title: article.title,
      abstract: article.abstract,
      authors: article.authors,
      journal: article.journal,
      publicationDate: article.publicationDate,
      publicationYear: article.publicationYear,
      receivedAt: article.receivedAt ?? null,
      articleTypes: article.publicationTypes,
      keywords: article.keywords,
      meshTerms: article.meshTerms,
      source: 'pubmed',
      sourceURL: article.sourceUrl,
      fullTextAvailability: article.fullTextAvailability,
      fullTextUrl: article.fullTextUrl,
      retrievalStatus: article.retrievalStatus,
    };
  }

  private extractText(node: any): string {
    if (node === null || node === undefined) return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map((n) => this.extractText(n)).join(' ').replace(/\s+/g, ' ').trim();
    if (typeof node === 'object') {
      if (typeof node['#text'] === 'string' || typeof node['#text'] === 'number') {
        const base = String(node['#text']);
        const rest = Object.entries(node)
          .filter(([k]) => k !== '#text' && !k.startsWith('@_'))
          .map(([, v]) => this.extractText(v))
          .filter(Boolean);
        return [base, ...rest].join(' ').replace(/\s+/g, ' ').trim();
      }
      return Object.entries(node)
        .filter(([k]) => !k.startsWith('@_'))
        .map(([, v]) => this.extractText(v))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    }
    return '';
  }

  private parsePubDate(pubDateNode: any): { publicationDate: string; publicationYear: number } {
    const yearStr =
      this.extractText(pubDateNode?.Year) ||
      this.extractText(pubDateNode?.MedlineDate).match(/\b(19|20)\d{2}\b/)?.[0] ||
      '';
    const publicationYear = Number.parseInt(yearStr, 10) || 0;
    if (!publicationYear) return { publicationDate: '', publicationYear: 0 };

    const monthStr = this.extractText(pubDateNode?.Month) || '01';
    const dayStr = this.extractText(pubDateNode?.Day) || '01';
    const monthMap: Record<string, string> = {
      jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
      jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
    };
    const normalizedMonth = /^\d+$/.test(monthStr)
      ? String(Math.min(12, Math.max(1, Number.parseInt(monthStr, 10)))).padStart(2, '0')
      : monthMap[monthStr.slice(0, 3).toLowerCase()] || '01';
    const normalizedDay = /^\d+$/.test(dayStr)
      ? String(Math.min(31, Math.max(1, Number.parseInt(dayStr, 10)))).padStart(2, '0')
      : '01';
    return {
      publicationDate: `${publicationYear}-${normalizedMonth}-${normalizedDay}`,
      publicationYear,
    };
  }

  private mapXmlArticle(raw: any, linkoutPmcPmids?: Set<string>): PubMedParsedArticle | null {
    try {
      const medline = raw?.MedlineCitation;
      const article = medline?.Article;
      if (!medline || !article) return null;

      const pmid = this.extractText(medline.PMID).trim();
      if (!pmid) return null;

      const title = this.extractText(article.ArticleTitle).replace(/\s+/g, ' ').trim();
      if (!title) return null;

      const abstractTexts = article?.Abstract?.AbstractText;
      let abstract = '';
      if (Array.isArray(abstractTexts)) {
        abstract = abstractTexts
          .map((sec: any) => {
            const label = sec?.['@_Label'];
            const txt = this.extractText(sec);
            if (!txt) return '';
            return label ? `${label}: ${txt}` : txt;
          })
          .filter(Boolean)
          .join('\n');
      } else if (abstractTexts) {
        abstract = this.extractText(abstractTexts);
      }

      const rawAuthors = article?.AuthorList?.Author || [];
      const authors: string[] = rawAuthors
        .map((a: any) => {
          if (a.CollectiveName) return this.extractText(a.CollectiveName);
          const last = this.extractText(a.LastName);
          const fore = this.extractText(a.ForeName || a.Initials);
          return [fore, last].filter(Boolean).join(' ').trim();
        })
        .filter(Boolean);

      const journal =
        this.extractText(article?.Journal?.Title) ||
        this.extractText(article?.Journal?.ISOAbbreviation) ||
        '';

      const { publicationDate, publicationYear } = this.parsePubDate(article?.Journal?.JournalIssue?.PubDate);

      const historyDates = Array.isArray(raw?.PubmedData?.History?.PubMedPubDate)
        ? raw.PubmedData.History.PubMedPubDate
        : [];
      const entrezDate =
        historyDates.find((d: any) => d?.['@_PubStatus'] === 'entrez') ||
        historyDates.find((d: any) => d?.['@_PubStatus'] === 'pubmed');
      const receivedAt = entrezDate ? this.parsePubDate(entrezDate).publicationDate || null : null;

      const articleIds = raw?.PubmedData?.ArticleIdList?.ArticleId || [];
      let doi: string | undefined;
      let pmcid: string | undefined;
      for (const idObj of articleIds) {
        const idType = String(idObj?.['@_IdType'] || '').toLowerCase();
        const val = this.extractText(idObj).trim();
        if (idType === 'doi' && val) doi = val;
        if (idType === 'pmc' && val) pmcid = val.toUpperCase();
      }
      const normalizedDoi = normalizeDoiValue(doi);

      const pubTypesRaw = article?.PublicationTypeList?.PublicationType || [];
      const publicationTypes: string[] = pubTypesRaw.map((pt: any) => this.extractText(pt)).filter(Boolean);

      const kwList = medline?.KeywordList?.Keyword || [];
      const keywordsOnly: string[] = (Array.isArray(kwList) ? kwList : [kwList])
        .map((k: any) => this.extractText(k))
        .filter(Boolean);

      const meshList = medline?.MeshHeadingList?.MeshHeading || [];
      const meshTerms: string[] = meshList
        .map((m: any) => this.extractText(m?.DescriptorName))
        .filter(Boolean);

      let fullTextAvailability: FullTextAvailability = 'unknown';
      let fullTextUrl: string | undefined;
      if (pmcid && /^PMC\d+$/i.test(pmcid)) {
        fullTextAvailability = 'available';
        fullTextUrl = `https://pmc.ncbi.nlm.nih.gov/articles/${pmcid}/`;
      } else if (linkoutPmcPmids?.has(pmid)) {
        fullTextAvailability = 'available';
      } else if (normalizedDoi) {
        fullTextAvailability = 'restricted';
        fullTextUrl = `https://doi.org/${normalizedDoi}`;
      }

      const retrievalStatus = title && abstract && journal ? 'retrieved' : title ? 'partial' : 'failed';

      return {
        pmid,
        pmcid,
        doi,
        normalizedDoi,
        title,
        authors,
        abstract,
        journal,
        publicationDate,
        publicationYear,
        receivedAt,
        publicationTypes,
        keywords: Array.from(new Set([...keywordsOnly, ...meshTerms])).slice(0, 20),
        meshTerms,
        sourceUrl: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
        fullTextUrl,
        fullTextAvailability,
        retrievalStatus,
      };
    } catch {
      return null;
    }
  }
}

export const PubMedService = new PubMedServiceClass();
