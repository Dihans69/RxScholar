import { XMLParser } from 'fast-xml-parser';
import type {
  FullTextAccessStatus,
  LiteratureDuplicateCandidate,
  LiteratureOALocation,
  LiteraturePaperRecord,
  LiteratureProviderConfig,
  LiteratureProviderKey,
  LiteratureSearchFilters,
  LiteratureSearchResponse,
} from '../types/literatureCenter';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  isArray: (name) =>
    ['PubmedArticle', 'Author', 'MeshHeading', 'PublicationType', 'ArticleId', 'Keyword', 'link'].includes(name),
});

export const DEFAULT_LITERATURE_PROVIDERS: LiteratureProviderConfig[] = [
  {
    key: 'pubmed',
    name: 'PubMed / NCBI E-utilities',
    organization: 'National Library of Medicine (USA)',
    endpointUrl: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils',
    enabled: true,
    priority: 1,
    rateLimitPerMinute: 180,
    requiresApiKey: false,
    description: 'ESearch, EFetch XML, and ESummary with MeSH terms, PMIDs, DOIs, and PMC links.',
    supportsFullText: false,
    lastStatus: 'never',
  },
  {
    key: 'pmc',
    name: 'PubMed Central (PMC Open Access)',
    organization: 'National Library of Medicine (USA)',
    endpointUrl: 'https://www.ncbi.nlm.nih.gov/pmc/utils/oa/oa.fcgi',
    enabled: true,
    priority: 2,
    rateLimitPerMinute: 120,
    requiresApiKey: false,
    description: 'Discovers legitimate open-access full-text XML and PDF links for PMCID records.',
    supportsFullText: true,
    lastStatus: 'never',
  },
  {
    key: 'europepmc',
    name: 'Europe PMC',
    organization: 'EMBL-EBI / Europe PMC',
    endpointUrl: 'https://www.ebi.ac.uk/europepmc/webservices/rest',
    enabled: true,
    priority: 3,
    rateLimitPerMinute: 120,
    requiresApiKey: false,
    description: 'Biomedical literature search, abstracts, OA full-text discovery, grants, and citations.',
    supportsFullText: true,
    lastStatus: 'never',
  },
  {
    key: 'crossref',
    name: 'Crossref REST API',
    organization: 'Crossref',
    endpointUrl: 'https://api.crossref.org/works',
    enabled: true,
    priority: 4,
    rateLimitPerMinute: 60,
    requiresApiKey: false,
    description: 'Authoritative DOI metadata, journal, publisher, volume/issue/page, and reference counts.',
    supportsFullText: false,
    lastStatus: 'never',
  },
  {
    key: 'openalex',
    name: 'OpenAlex Works API',
    organization: 'OurResearch',
    endpointUrl: 'https://api.openalex.org/works',
    enabled: true,
    priority: 5,
    rateLimitPerMinute: 60,
    requiresApiKey: false,
    description: 'Global scholarly graph with open-access locations, institutions, citations, and topics.',
    supportsFullText: true,
    lastStatus: 'never',
  },
  {
    key: 'semanticscholar',
    name: 'Semantic Scholar Graph API',
    organization: 'Allen Institute for AI',
    endpointUrl: 'https://api.semanticscholar.org/graph/v1/paper/search',
    enabled: true,
    priority: 6,
    rateLimitPerMinute: 20,
    requiresApiKey: false,
    description: 'Paper metadata, citation counts, open-access PDFs, and related scholarly graphs (rate-limited without key).',
    supportsFullText: true,
    lastStatus: 'never',
  },
  {
    key: 'clinicaltrials',
    name: 'ClinicalTrials.gov v2',
    organization: 'U.S. National Library of Medicine',
    endpointUrl: 'https://clinicaltrials.gov/api/v2/studies',
    enabled: true,
    priority: 7,
    rateLimitPerMinute: 60,
    requiresApiKey: false,
    description: 'Official clinical trial registry search, phases, sponsors, interventions, and results status.',
    supportsFullText: false,
    lastStatus: 'never',
  },
];

function stripTags(raw: string): string {
  return String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeDoi(doi?: string | null): string {
  if (!doi) return '';
  return String(doi)
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .replace(/[.,;]+$/, '')
    .toLowerCase();
}

export function normalizeTitle(title?: string | null): string {
  return String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function makePaperId(rec: Partial<LiteraturePaperRecord>, fallbackKey: string): string {
  if (rec.doi) return `doi_${normalizeDoi(rec.doi).replace(/[^a-z0-9]/g, '_')}`;
  if (rec.pmid) return `pmid_${rec.pmid.replace(/\D/g, '')}`;
  if (rec.pmcId) return `pmc_${rec.pmcId.toUpperCase()}`;
  if (rec.nctId) return `nct_${rec.nctId.toUpperCase()}`;
  return `lit_${fallbackKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60)}`;
}

async function fetchWithTimeout(url: string, timeoutMs = 12000, headers: Record<string, string> = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'RxScholar-LiteratureCenter/1.0 (https://rxscholar.app; mailto:research@rxscholar.app)',
        Accept: 'application/json, text/xml, application/xml;q=0.9, */*;q=0.5',
        ...headers,
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

function buildEffectiveQuery(filters: LiteratureSearchFilters): string {
  let q = (filters.query || '').trim();
  if (filters.mode === 'exact' && q && !q.startsWith('"')) {
    q = `"${q.replace(/"/g, '')}"`;
  } else if (filters.mode === 'author' && q) {
    q = q;
  }
  if (filters.author && filters.mode !== 'author') {
    q = q ? `${q} AND ${filters.author}` : filters.author;
  }
  if (filters.journal) {
    q = q ? `${q} AND ${filters.journal}` : filters.journal;
  }
  return q || 'nanoparticle drug delivery';
}

function reconstructOpenAlexAbstract(inv?: Record<string, number[]> | null): string {
  if (!inv || typeof inv !== 'object') return '';
  const words: Array<{ pos: number; word: string }> = [];
  for (const [word, positions] of Object.entries(inv)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      words.push({ pos, word });
    }
  }
  words.sort((a, b) => a.pos - b.pos);
  return words.map((w) => w.word).join(' ').trim();
}

function inferStudyDesign(types: string[], title: string, abstract: string): string {
  const hay = `${types.join(' ')} ${title} ${abstract}`.toLowerCase();
  if (hay.includes('meta-analysis')) return 'Meta-Analysis';
  if (hay.includes('systematic review')) return 'Systematic Review';
  if (hay.includes('randomized controlled trial') || hay.includes('randomised controlled trial')) {
    return 'Randomized Controlled Trial';
  }
  if (hay.includes('clinical trial') || hay.includes('phase iii') || hay.includes('phase ii')) {
    return 'Clinical Trial';
  }
  if (hay.includes('cohort study')) return 'Cohort Study';
  if (hay.includes('case-control')) return 'Case-Control Study';
  if (hay.includes('case report')) return 'Case Report';
  if (hay.includes('review')) return 'Review';
  return 'Original Research';
}

function inferSpecies(text: string): LiteraturePaperRecord['species'] {
  const t = text.toLowerCase();
  if (/\b(patients?|clinical trial|randomized|human subjects?|adults?|children|pediatric)\b/.test(t)) {
    return 'Human';
  }
  if (/\b(mice|mouse|rats?|murine|in vivo|xenograft|rabbit|canine|porcine)\b/.test(t)) {
    return 'Animal';
  }
  if (/\b(in vitro|cell line|hela|mcf-7|hela|cytotoxicity|dissolution|hplc)\b/.test(t)) {
    return 'In-vitro / Preclinical';
  }
  return 'Unspecified';
}

// ---------------------------------------------------------------------------
// 1. PUBMED / NCBI E-UTILITIES (ESearch + EFetch XML)
// ---------------------------------------------------------------------------
export async function searchPubMedAdapter(filters: LiteratureSearchFilters): Promise<{
  total: number;
  items: LiteraturePaperRecord[];
}> {
  const parts: string[] = [];
  const baseQ = (filters.query || '').trim();
  if (filters.mode === 'exact' && baseQ) {
    parts.push(`"${baseQ.replace(/"/g, '')}"`);
  } else if (filters.mode === 'author' && baseQ) {
    parts.push(`${baseQ}[Author]`);
  } else if (filters.mode === 'journal' && baseQ) {
    parts.push(`${baseQ}[Journal]`);
  } else if (filters.mode === 'identifier' && baseQ) {
    if (/^\d{4,10}$/.test(baseQ)) parts.push(`${baseQ}[PMID]`);
    else parts.push(`${normalizeDoi(baseQ)}[DOI]`);
  } else if (baseQ) {
    parts.push(`(${baseQ})`);
  }
  if (filters.author && filters.mode !== 'author') parts.push(`${filters.author}[Author]`);
  if (filters.journal && filters.mode !== 'journal') parts.push(`${filters.journal}[Journal]`);
  if (filters.yearFrom || filters.yearTo) {
    const yf = filters.yearFrom || 1950;
    const yt = filters.yearTo || new Date().getFullYear();
    parts.push(`("${yf}"[Date - Publication] : "${yt}"[Date - Publication])`);
  }
  if (filters.openAccessOnly) parts.push('free full text[Filter]');
  if (filters.studyDesign && filters.studyDesign !== 'All') {
    parts.push(`"${filters.studyDesign}"[Publication Type]`);
  }
  const term = parts.join(' AND ') || 'pharmaceutical formulation';
  const retstart = Math.max(0, (filters.page - 1) * filters.pageSize);
  const retmax = Math.min(25, Math.max(5, filters.pageSize));
  const sortParam = filters.sortBy === 'newest' ? '&sort=pub_date' : '&sort=relevance';

  const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=${retmax}&retstart=${retstart}${sortParam}&term=${encodeURIComponent(term)}`;
  const searchRes = await fetchWithTimeout(searchUrl, 12000);
  if (!searchRes.ok) throw new Error(`PubMed ESearch HTTP ${searchRes.status}`);
  const searchJson = (await searchRes.json()) as any;
  const total = Number(searchJson?.esearchresult?.count || 0);
  const idList: string[] = searchJson?.esearchresult?.idlist || [];
  if (idList.length === 0) return { total, items: [] };

  const fetchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&retmode=xml&id=${idList.join(',')}`;
  const fetchRes = await fetchWithTimeout(fetchUrl, 15000);
  if (!fetchRes.ok) throw new Error(`PubMed EFetch HTTP ${fetchRes.status}`);
  const xmlText = await fetchRes.text();
  const parsed = xmlParser.parse(xmlText);
  const articles: any[] = parsed?.PubmedArticleSet?.PubmedArticle || [];
  const now = new Date().toISOString();

  const items: LiteraturePaperRecord[] = articles.map((pa) => {
    const med = pa?.MedlineCitation || {};
    const art = med?.Article || {};
    const pmid = String(med?.PMID?.['#text'] || med?.PMID || '').trim();
    const rawTitle = typeof art?.ArticleTitle === 'string' ? art.ArticleTitle : art?.ArticleTitle?.['#text'] || '';
    const title = stripTags(rawTitle) || 'Untitled PubMed Record';

    const abstractNodes = art?.Abstract?.AbstractText;
    const abstractArr = Array.isArray(abstractNodes) ? abstractNodes : abstractNodes ? [abstractNodes] : [];
    const abstract = abstractArr
      .map((node: any) => {
        if (typeof node === 'string') return stripTags(node);
        const label = node?.['@_Label'];
        const txt = stripTags(node?.['#text'] || '');
        return label ? `${label}: ${txt}` : txt;
      })
      .filter(Boolean)
      .join(' ');

    const authorNodes: any[] = art?.AuthorList?.Author || [];
    const authors = authorNodes
      .map((a) => {
        const last = a?.LastName || '';
        const fore = a?.ForeName || a?.Initials || '';
        return `${last} ${fore}`.trim() || a?.CollectiveName || '';
      })
      .filter(Boolean);
    const affiliations = Array.from(
      new Set(
        authorNodes
          .map((a) => {
            const aff = a?.AffiliationInfo;
            if (Array.isArray(aff)) return aff[0]?.Affiliation;
            return aff?.Affiliation;
          })
          .filter(Boolean)
          .map((s) => String(s))
      )
    );

    const journal = String(art?.Journal?.Title || art?.Journal?.ISOAbbreviation || '');
    const ji = art?.Journal?.JournalIssue || {};
    const volume = ji?.Volume ? String(ji.Volume) : undefined;
    const issue = ji?.Issue ? String(ji.Issue) : undefined;
    const pages = art?.Pagination?.MedlinePgn ? String(art.Pagination.MedlinePgn) : undefined;
    const yearStr = String(ji?.PubDate?.Year || ji?.PubDate?.MedlineDate || '').match(/\d{4}/)?.[0];
    const publicationYear = yearStr ? Number(yearStr) : null;
    const monthStr = String(ji?.PubDate?.Month || '').slice(0, 3);
    const publicationDate = publicationYear ? `${publicationYear}${monthStr ? ` ${monthStr}` : ''}` : null;

    const idNodes: any[] = pa?.PubmedData?.ArticleIdList?.ArticleId || [];
    let doi: string | undefined;
    let pmcId: string | undefined;
    for (const idn of idNodes) {
      const t = String(idn?.['@_IdType'] || '').toLowerCase();
      const v = String(idn?.['#text'] || idn || '').trim();
      if (t === 'doi' && v) doi = normalizeDoi(v);
      if (t === 'pmc' && v) pmcId = v.toUpperCase();
    }

    const meshNodes: any[] = med?.MeshHeadingList?.MeshHeading || [];
    const meshTerms = meshNodes
      .map((m) => String(m?.DescriptorName?.['#text'] || m?.DescriptorName || '').trim())
      .filter(Boolean);
    const pubTypeNodes: any[] = art?.PublicationTypeList?.PublicationType || [];
    const publicationType = pubTypeNodes
      .map((p) => String(p?.['#text'] || p || '').trim())
      .filter(Boolean);
    const kwNodes: any[] = med?.KeywordList?.Keyword || [];
    const keywords = kwNodes
      .map((k) => String(k?.['#text'] || k || '').trim())
      .filter(Boolean);

    const oaLocations: LiteratureOALocation[] = [];
    if (pmcId) {
      oaLocations.push({
        provider: 'pmc',
        url: `https://pmc.ncbi.nlm.nih.gov/articles/${pmcId}/`,
        pdfUrl: `https://pmc.ncbi.nlm.nih.gov/articles/${pmcId}/pdf/`,
        verifiedAccessible: true,
        label: `PMC Open Access (${pmcId})`,
      });
    }
    const pubmedUrl = `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
    const oaStatus: FullTextAccessStatus = pmcId
      ? 'free-full-text'
      : abstract
        ? 'abstract-available'
        : 'metadata-only';

    const rec: LiteraturePaperRecord = {
      id: makePaperId({ doi, pmid, pmcId }, `pubmed_${pmid}`),
      title,
      normalizedTitle: normalizeTitle(title),
      authors,
      affiliations,
      abstract,
      journal,
      publicationDate,
      publicationYear,
      volume,
      issue,
      pages,
      language: String(art?.Language || 'eng'),
      publicationType,
      studyDesign: inferStudyDesign(publicationType, title, abstract),
      species: inferSpecies(`${title} ${abstract} ${meshTerms.join(' ')}`),
      meshTerms,
      keywords,
      doi,
      pmid,
      pmcId,
      citationCount: null,
      isOpenAccess: Boolean(pmcId),
      oaStatus,
      oaLocations,
      sourceUrl: pubmedUrl,
      sources: ['pubmed'],
      sourceUrls: { pubmed: pubmedUrl, ...(pmcId ? { pmc: `https://pmc.ncbi.nlm.nih.gov/articles/${pmcId}/` } : {}) },
      fieldProvenance: { title: 'pubmed', abstract: 'pubmed', authors: 'pubmed', journal: 'pubmed' },
      retrievedAt: now,
    };
    return rec;
  });

  return { total, items };
}

// ---------------------------------------------------------------------------
// 2. EUROPE PMC REST API
// ---------------------------------------------------------------------------
export async function searchEuropePMCAdapter(filters: LiteratureSearchFilters): Promise<{
  total: number;
  items: LiteraturePaperRecord[];
}> {
  let q = buildEffectiveQuery(filters);
  if (filters.openAccessOnly) q = `(${q}) AND OPEN_ACCESS:y`;
  if (filters.yearFrom || filters.yearTo) {
    q = `(${q}) AND (PUB_YEAR:[${filters.yearFrom || 1950} TO ${filters.yearTo || new Date().getFullYear()}])`;
  }
  const pageSize = Math.min(20, Math.max(5, filters.pageSize));
  const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(q)}&format=json&resultType=core&pageSize=${pageSize}&page=${Math.max(1, filters.page)}`;
  const res = await fetchWithTimeout(url, 12000);
  if (!res.ok) throw new Error(`Europe PMC HTTP ${res.status}`);
  const data = (await res.json()) as any;
  const total = Number(data?.hitCount || 0);
  const list: any[] = data?.resultList?.result || [];
  const now = new Date().toISOString();

  const items: LiteraturePaperRecord[] = list.map((r) => {
    const title = stripTags(r.title || 'Untitled Europe PMC Record');
    const doi = normalizeDoi(r.doi) || undefined;
    const pmid = r.pmid ? String(r.pmid) : undefined;
    const pmcId = r.pmcid ? String(r.pmcid).toUpperCase() : undefined;
    const isOA = r.isOpenAccess === 'Y';
    const oaLocations: LiteratureOALocation[] = [];
    if (pmcId) {
      oaLocations.push({
        provider: 'europepmc',
        url: `https://europepmc.org/article/PMC/${pmcId}`,
        pdfUrl: isOA ? `https://europepmc.org/articles/${pmcId}?pdf=render` : undefined,
        verifiedAccessible: isOA,
        label: `Europe PMC (${pmcId})`,
      });
    }
    const sourceUrl = pmcId
      ? `https://europepmc.org/article/PMC/${pmcId}`
      : pmid
        ? `https://europepmc.org/article/MED/${pmid}`
        : `https://europepmc.org/search?query=${encodeURIComponent(title)}`;
    const authors = String(r.authorString || '')
      .split(',')
      .map((s) => s.trim().replace(/\.$/, ''))
      .filter(Boolean);
    const pubTypes = Array.isArray(r.pubTypeList?.pubType) ? r.pubTypeList.pubType.map(String) : [];

    return {
      id: makePaperId({ doi, pmid, pmcId }, `epmc_${r.id || title.slice(0, 20)}`),
      title,
      normalizedTitle: normalizeTitle(title),
      authors,
      affiliations: r.affiliation ? [String(r.affiliation)] : [],
      abstract: stripTags(r.abstractText || ''),
      journal: String(r.journalInfo?.journal?.title || r.journalTitle || ''),
      publicationDate: r.firstPublicationDate || r.pubYear || null,
      publicationYear: r.pubYear ? Number(r.pubYear) : null,
      volume: r.journalInfo?.volume ? String(r.journalInfo.volume) : undefined,
      issue: r.journalInfo?.issue ? String(r.journalInfo.issue) : undefined,
      pages: r.pageInfo ? String(r.pageInfo) : undefined,
      language: r.language || undefined,
      publicationType: pubTypes,
      studyDesign: inferStudyDesign(pubTypes, title, r.abstractText || ''),
      species: inferSpecies(`${title} ${r.abstractText || ''}`),
      meshTerms: [],
      keywords: Array.isArray(r.keywordList?.keyword) ? r.keywordList.keyword.map(String) : [],
      doi,
      pmid,
      pmcId,
      citationCount: typeof r.citedByCount === 'number' ? r.citedByCount : null,
      isOpenAccess: isOA,
      oaStatus: isOA && pmcId ? 'open-access-pdf' : r.abstractText ? 'abstract-available' : 'metadata-only',
      oaLocations,
      sourceUrl,
      sources: ['europepmc'],
      sourceUrls: { europepmc: sourceUrl },
      fieldProvenance: { title: 'europepmc', abstract: 'europepmc', citationCount: 'europepmc' },
      retrievedAt: now,
    };
  });

  return { total, items };
}

// ---------------------------------------------------------------------------
// 3. OPENALEX WORKS API
// ---------------------------------------------------------------------------
export async function searchOpenAlexAdapter(filters: LiteratureSearchFilters): Promise<{
  total: number;
  items: LiteraturePaperRecord[];
}> {
  const q = buildEffectiveQuery(filters);
  const perPage = Math.min(20, Math.max(5, filters.pageSize));
  const filterParts: string[] = [];
  if (filters.openAccessOnly) filterParts.push('is_oa:true');
  if (filters.yearFrom || filters.yearTo) {
    filterParts.push(`publication_year:${filters.yearFrom || 1950}-${filters.yearTo || new Date().getFullYear()}`);
  }
  const sortMap: Record<string, string> = {
    relevance: 'relevance_score:desc',
    newest: 'publication_date:desc',
    oldest: 'publication_date:asc',
    citations: 'cited_by_count:desc',
    year: 'publication_year:desc',
    title: 'display_name:asc',
  };
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=${perPage}&page=${Math.max(1, filters.page)}&sort=${sortMap[filters.sortBy] || 'relevance_score:desc'}${filterParts.length ? `&filter=${encodeURIComponent(filterParts.join(','))}` : ''}`;
  const res = await fetchWithTimeout(url, 12000);
  if (res.status === 429) throw new Error('OpenAlex rate limit (HTTP 429)');
  if (!res.ok) throw new Error(`OpenAlex HTTP ${res.status}`);
  const data = (await res.json()) as any;
  const total = Number(data?.meta?.count || 0);
  const works: any[] = data?.results || [];
  const now = new Date().toISOString();

  const items: LiteraturePaperRecord[] = works.map((w) => {
    const title = stripTags(w.display_name || w.title || 'Untitled OpenAlex Work');
    const doi = normalizeDoi(w.doi) || undefined;
    const pmid = w.ids?.pmid ? String(w.ids.pmid).replace(/\D/g, '') : undefined;
    const pmcId = w.ids?.pmcid ? String(w.ids.pmcid).replace(/^.*\//, '').toUpperCase() : undefined;
    const abstract = reconstructOpenAlexAbstract(w.abstract_inverted_index);
    const authorships: any[] = Array.isArray(w.authorships) ? w.authorships : [];
    const authors = authorships.map((a) => String(a?.author?.display_name || '')).filter(Boolean);
    const affiliations = Array.from(
      new Set(
        authorships.flatMap((a) => (a?.institutions || []).map((i: any) => String(i?.display_name || ''))).filter(Boolean)
      )
    );
    const oaLocations: LiteratureOALocation[] = [];
    const locs: any[] = Array.isArray(w.locations) ? w.locations : w.best_oa_location ? [w.best_oa_location] : [];
    for (const loc of locs) {
      if (loc?.is_oa && (loc.pdf_url || loc.landing_page_url)) {
        oaLocations.push({
          provider: 'openalex',
          url: loc.landing_page_url || loc.pdf_url,
          pdfUrl: loc.pdf_url || undefined,
          license: loc.license || undefined,
          version: loc.version || undefined,
          verifiedAccessible: Boolean(loc.pdf_url || loc.landing_page_url),
          label: loc.source?.display_name || 'Open Access Repository',
        });
      }
    }
    const isOA = Boolean(w.open_access?.is_oa || oaLocations.length > 0);
    const hasPdf = oaLocations.some((l) => Boolean(l.pdfUrl));
    const sourceUrl = String(w.id || (doi ? `https://doi.org/${doi}` : 'https://openalex.org'));
    return {
      id: makePaperId({ doi, pmid, pmcId }, `oa_${String(w.id || '').split('/').pop() || title.slice(0, 16)}`),
      title,
      normalizedTitle: normalizeTitle(title),
      authors,
      affiliations,
      abstract,
      journal: String(w.primary_location?.source?.display_name || ''),
      publisher: w.primary_location?.source?.host_organization_name || undefined,
      publicationDate: w.publication_date || null,
      publicationYear: w.publication_year ? Number(w.publication_year) : null,
      volume: w.biblio?.volume || undefined,
      issue: w.biblio?.issue || undefined,
      pages:
        w.biblio?.first_page && w.biblio?.last_page
          ? `${w.biblio.first_page}-${w.biblio.last_page}`
          : w.biblio?.first_page || undefined,
      language: w.language || undefined,
      publicationType: w.type ? [String(w.type)] : [],
      studyDesign: inferStudyDesign(w.type ? [String(w.type)] : [], title, abstract),
      species: inferSpecies(`${title} ${abstract}`),
      meshTerms: [],
      keywords: Array.isArray(w.topics) ? w.topics.slice(0, 6).map((t: any) => String(t.display_name || '')).filter(Boolean) : [],
      doi,
      pmid,
      pmcId,
      openAlexId: w.id || undefined,
      citationCount: typeof w.cited_by_count === 'number' ? w.cited_by_count : null,
      referenceCount: typeof w.referenced_works_count === 'number' ? w.referenced_works_count : null,
      isOpenAccess: isOA,
      oaStatus: hasPdf ? 'open-access-pdf' : isOA ? 'free-full-text' : abstract ? 'abstract-available' : 'metadata-only',
      oaLocations: oaLocations.slice(0, 4),
      sourceUrl,
      sources: ['openalex'],
      sourceUrls: { openalex: sourceUrl },
      fieldProvenance: { title: 'openalex', citationCount: 'openalex', oaLocations: 'openalex' },
      isRetracted: Boolean(w.is_retracted),
      retrievedAt: now,
    };
  });

  return { total, items };
}

// ---------------------------------------------------------------------------
// 4. CROSSREF REST API
// ---------------------------------------------------------------------------
export async function searchCrossrefAdapter(filters: LiteratureSearchFilters): Promise<{
  total: number;
  items: LiteraturePaperRecord[];
}> {
  const q = buildEffectiveQuery(filters);
  const rows = Math.min(20, Math.max(5, filters.pageSize));
  const offset = Math.max(0, (filters.page - 1) * rows);
  const filterParts: string[] = [];
  if (filters.yearFrom) filterParts.push(`from-pub-date:${filters.yearFrom}`);
  if (filters.yearTo) filterParts.push(`until-pub-date:${filters.yearTo}`);
  const url = `https://api.crossref.org/works?query=${encodeURIComponent(q)}&rows=${rows}&offset=${offset}${filterParts.length ? `&filter=${encodeURIComponent(filterParts.join(','))}` : ''}`;
  const res = await fetchWithTimeout(url, 12000);
  if (!res.ok) throw new Error(`Crossref HTTP ${res.status}`);
  const data = (await res.json()) as any;
  const total = Number(data?.message?.['total-results'] || 0);
  const list: any[] = data?.message?.items || [];
  const now = new Date().toISOString();

  const items: LiteraturePaperRecord[] = list.map((it) => {
    const title = stripTags((it.title && it.title[0]) || 'Untitled Crossref Record');
    const doi = normalizeDoi(it.DOI) || undefined;
    const authors: string[] = Array.isArray(it.author)
      ? it.author.map((a: any) => `${a.family || ''}${a.given ? ` ${a.given}` : ''}`.trim()).filter(Boolean)
      : [];
    const dateParts = it.published?.['date-parts']?.[0] || it['published-print']?.['date-parts']?.[0] || it.issued?.['date-parts']?.[0];
    const publicationYear = dateParts?.[0] ? Number(dateParts[0]) : null;
    const publicationDate = dateParts?.length ? dateParts.join('-') : null;
    const abstract = stripTags(it.abstract || '');
    const sourceUrl = it.URL || (doi ? `https://doi.org/${doi}` : 'https://www.crossref.org');
    return {
      id: makePaperId({ doi }, `cr_${doi || title.slice(0, 20)}`),
      title,
      normalizedTitle: normalizeTitle(title),
      authors,
      affiliations: [],
      abstract,
      journal: (it['container-title'] && it['container-title'][0]) || '',
      publisher: it.publisher || undefined,
      publicationDate,
      publicationYear,
      volume: it.volume || undefined,
      issue: it.issue || undefined,
      pages: it.page || undefined,
      language: it.language || undefined,
      publicationType: it.type ? [String(it.type)] : [],
      studyDesign: inferStudyDesign(it.type ? [String(it.type)] : [], title, abstract),
      species: inferSpecies(`${title} ${abstract}`),
      meshTerms: [],
      keywords: Array.isArray(it.subject) ? it.subject.slice(0, 6) : [],
      doi,
      citationCount: typeof it['is-referenced-by-count'] === 'number' ? it['is-referenced-by-count'] : null,
      referenceCount: typeof it['references-count'] === 'number' ? it['references-count'] : null,
      isOpenAccess: false,
      oaStatus: abstract ? 'abstract-available' : 'publisher-hosted',
      oaLocations: doi
        ? [{ provider: 'publisher', url: `https://doi.org/${doi}`, verifiedAccessible: false, label: 'Publisher Page (DOI)' }]
        : [],
      sourceUrl,
      sources: ['crossref'],
      sourceUrls: { crossref: sourceUrl },
      fieldProvenance: { title: 'crossref', journal: 'crossref', doi: 'crossref' },
      retrievedAt: now,
    };
  });

  return { total, items };
}

// ---------------------------------------------------------------------------
// 5. SEMANTIC SCHOLAR GRAPH API
// ---------------------------------------------------------------------------
export async function searchSemanticScholarAdapter(filters: LiteratureSearchFilters): Promise<{
  total: number;
  items: LiteraturePaperRecord[];
}> {
  const q = buildEffectiveQuery(filters);
  const limit = Math.min(15, Math.max(5, filters.pageSize));
  const offset = Math.max(0, (filters.page - 1) * limit);
  const fields = 'paperId,title,abstract,year,publicationDate,authors,venue,externalIds,citationCount,referenceCount,isOpenAccess,openAccessPdf,url';
  const url = `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(q)}&limit=${limit}&offset=${offset}&fields=${fields}`;
  const res = await fetchWithTimeout(url, 12000);
  if (res.status === 429) throw new Error('Semantic Scholar rate limit (HTTP 429 — add API key for higher quota)');
  if (!res.ok) throw new Error(`Semantic Scholar HTTP ${res.status}`);
  const data = (await res.json()) as any;
  const total = Number(data?.total || 0);
  const list: any[] = data?.data || [];
  const now = new Date().toISOString();

  const items: LiteraturePaperRecord[] = list.map((p) => {
    const title = stripTags(p.title || 'Untitled Semantic Scholar Record');
    const doi = normalizeDoi(p.externalIds?.DOI) || undefined;
    const pmid = p.externalIds?.PubMed ? String(p.externalIds.PubMed) : undefined;
    const pmcId = p.externalIds?.PubMedCentral ? `PMC${String(p.externalIds.PubMedCentral).replace(/^PMC/i, '')}` : undefined;
    const pdfUrl = p.openAccessPdf?.url || undefined;
    const oaLocations: LiteratureOALocation[] = pdfUrl
      ? [{ provider: 'semanticscholar', url: p.url || pdfUrl, pdfUrl, verifiedAccessible: true, label: 'Open Access PDF (Semantic Scholar)' }]
      : [];
    const sourceUrl = p.url || `https://www.semanticscholar.org/paper/${p.paperId}`;
    return {
      id: makePaperId({ doi, pmid, pmcId }, `s2_${p.paperId}`),
      title,
      normalizedTitle: normalizeTitle(title),
      authors: Array.isArray(p.authors) ? p.authors.map((a: any) => String(a.name || '')).filter(Boolean) : [],
      affiliations: [],
      abstract: stripTags(p.abstract || ''),
      journal: String(p.venue || ''),
      publicationDate: p.publicationDate || (p.year ? String(p.year) : null),
      publicationYear: p.year ? Number(p.year) : null,
      publicationType: [],
      studyDesign: inferStudyDesign([], title, p.abstract || ''),
      species: inferSpecies(`${title} ${p.abstract || ''}`),
      meshTerms: [],
      keywords: [],
      doi,
      pmid,
      pmcId,
      semanticScholarId: p.paperId,
      citationCount: typeof p.citationCount === 'number' ? p.citationCount : null,
      referenceCount: typeof p.referenceCount === 'number' ? p.referenceCount : null,
      isOpenAccess: Boolean(p.isOpenAccess || pdfUrl),
      oaStatus: pdfUrl ? 'open-access-pdf' : p.abstract ? 'abstract-available' : 'metadata-only',
      oaLocations,
      sourceUrl,
      sources: ['semanticscholar'],
      sourceUrls: { semanticscholar: sourceUrl },
      fieldProvenance: { title: 'semanticscholar', citationCount: 'semanticscholar' },
      retrievedAt: now,
    };
  });

  return { total, items };
}

// ---------------------------------------------------------------------------
// 6. CLINICALTRIALS.GOV v2
// ---------------------------------------------------------------------------
export async function searchClinicalTrialsAdapter(filters: LiteratureSearchFilters): Promise<{
  total: number;
  items: LiteraturePaperRecord[];
}> {
  const q = buildEffectiveQuery(filters);
  const pageSize = Math.min(15, Math.max(5, filters.pageSize));
  const url = `https://clinicaltrials.gov/api/v2/studies?query.term=${encodeURIComponent(q)}&pageSize=${pageSize}&countTotal=true`;
  const res = await fetchWithTimeout(url, 12000);
  if (!res.ok) throw new Error(`ClinicalTrials.gov HTTP ${res.status}`);
  const data = (await res.json()) as any;
  const total = Number(data?.totalCount || 0);
  const studies: any[] = data?.studies || [];
  const now = new Date().toISOString();

  const items: LiteraturePaperRecord[] = studies.map((s) => {
    const p = s?.protocolSection || {};
    const nctId = String(p?.identificationModule?.nctId || '').toUpperCase();
    const title = stripTags(p?.identificationModule?.briefTitle || p?.identificationModule?.officialTitle || nctId);
    const abstract = stripTags(p?.descriptionModule?.briefSummary || '');
    const sponsor = p?.sponsorCollaboratorsModule?.leadSponsor?.name || undefined;
    const phases: string[] = p?.designModule?.phases || [];
    const status = p?.statusModule?.overallStatus || undefined;
    const lastUpdate = p?.statusModule?.lastUpdateSubmitDate || null;
    const yearMatch = String(lastUpdate || '').match(/\d{4}/)?.[0];
    const interventions: string[] = (p?.armsInterventionsModule?.interventions || [])
      .map((iv: any) => iv?.name)
      .filter(Boolean);
    const sourceUrl = `https://clinicaltrials.gov/study/${nctId}`;
    return {
      id: makePaperId({ nctId }, `nct_${nctId}`),
      title,
      normalizedTitle: normalizeTitle(title),
      authors: sponsor ? [sponsor] : [],
      affiliations: sponsor ? [sponsor] : [],
      abstract,
      journal: 'ClinicalTrials.gov Registry',
      publicationDate: lastUpdate,
      publicationYear: yearMatch ? Number(yearMatch) : null,
      publicationType: ['Clinical Trial Registry'],
      studyDesign: `Clinical Trial${phases.length ? ` (${phases.join(', ')})` : ''}`,
      species: 'Human',
      meshTerms: [],
      keywords: (p?.conditionsModule?.conditions || []).slice(0, 5),
      nctId,
      citationCount: null,
      isOpenAccess: true,
      oaStatus: 'free-full-text',
      oaLocations: [{ provider: 'clinicaltrials', url: sourceUrl, verifiedAccessible: true, label: `ClinicalTrials.gov (${nctId})` }],
      sourceUrl,
      sources: ['clinicaltrials'],
      sourceUrls: { clinicaltrials: sourceUrl },
      fieldProvenance: { title: 'clinicaltrials', nctId: 'clinicaltrials' },
      trialPhase: phases.join(', ') || 'Not specified',
      trialStatus: status || 'Not specified',
      trialSponsor: sponsor,
      trialInterventions: interventions,
      trialHasResults: Boolean(s?.hasResults),
      retrievedAt: now,
    };
  });

  return { total, items };
}

// ---------------------------------------------------------------------------
// 7. UNIFIED DEDUPLICATION (STRICT: DOI / PMID / PMCID / Title+Author+Year)
// ---------------------------------------------------------------------------
export function deduplicatePapers(records: LiteraturePaperRecord[]): {
  unified: LiteraturePaperRecord[];
  duplicates: LiteratureDuplicateCandidate[];
} {
  const unified: LiteraturePaperRecord[] = [];
  const duplicates: LiteratureDuplicateCandidate[] = [];

  for (const incoming of records) {
    let matchedIdx = -1;
    let reason: LiteratureDuplicateCandidate['reason'] = 'exact-doi';
    let confidence: LiteratureDuplicateCandidate['confidence'] = 'exact';

    for (let i = 0; i < unified.length; i++) {
      const ex = unified[i];
      if (incoming.doi && ex.doi && normalizeDoi(incoming.doi) === normalizeDoi(ex.doi)) {
        matchedIdx = i;
        reason = 'exact-doi';
        confidence = 'exact';
        break;
      }
      if (incoming.pmid && ex.pmid && incoming.pmid === ex.pmid) {
        matchedIdx = i;
        reason = 'exact-pmid';
        confidence = 'exact';
        break;
      }
      if (incoming.pmcId && ex.pmcId && incoming.pmcId.toUpperCase() === ex.pmcId.toUpperCase()) {
        matchedIdx = i;
        reason = 'exact-pmcid';
        confidence = 'exact';
        break;
      }
      if (
        incoming.normalizedTitle &&
        incoming.normalizedTitle === ex.normalizedTitle &&
        incoming.publicationYear &&
        ex.publicationYear &&
        incoming.publicationYear === ex.publicationYear &&
        incoming.authors[0] &&
        ex.authors[0] &&
        incoming.authors[0].split(/\s+/)[0].replace(/[^a-z0-9]/gi, '').toLowerCase() ===
          ex.authors[0].split(/\s+/)[0].replace(/[^a-z0-9]/gi, '').toLowerCase()
      ) {
        matchedIdx = i;
        reason = 'title-author-year';
        confidence = 'high';
        break;
      }
    }

    if (matchedIdx === -1) {
      unified.push({ ...incoming, oaLocations: [...incoming.oaLocations], sources: [...incoming.sources] });
      continue;
    }

    const target = unified[matchedIdx];
    const mergedFields: string[] = [];
    for (const src of incoming.sources) {
      if (!target.sources.includes(src)) target.sources.push(src);
    }
    target.sourceUrls = { ...target.sourceUrls, ...incoming.sourceUrls };
    if (!target.abstract && incoming.abstract) {
      target.abstract = incoming.abstract;
      target.fieldProvenance.abstract = incoming.sources[0];
      mergedFields.push('abstract');
    }
    if (!target.doi && incoming.doi) { target.doi = incoming.doi; mergedFields.push('doi'); }
    if (!target.pmid && incoming.pmid) { target.pmid = incoming.pmid; mergedFields.push('pmid'); }
    if (!target.pmcId && incoming.pmcId) { target.pmcId = incoming.pmcId; mergedFields.push('pmcId'); }
    if (!target.journal && incoming.journal) { target.journal = incoming.journal; mergedFields.push('journal'); }
    if (target.citationCount === null && incoming.citationCount !== null) {
      target.citationCount = incoming.citationCount;
      target.fieldProvenance.citationCount = incoming.sources[0];
      mergedFields.push('citationCount');
    }
    if (!target.volume && incoming.volume) { target.volume = incoming.volume; mergedFields.push('volume'); }
    if (!target.issue && incoming.issue) { target.issue = incoming.issue; mergedFields.push('issue'); }
    if (!target.pages && incoming.pages) { target.pages = incoming.pages; mergedFields.push('pages'); }
    if (incoming.meshTerms.length > target.meshTerms.length) {
      target.meshTerms = incoming.meshTerms;
      mergedFields.push('meshTerms');
    }
    const existingUrls = new Set(target.oaLocations.map((l) => l.pdfUrl || l.url));
    for (const loc of incoming.oaLocations) {
      const key = loc.pdfUrl || loc.url;
      if (!existingUrls.has(key)) {
        target.oaLocations.push(loc);
        existingUrls.add(key);
        mergedFields.push('oaLocations');
      }
    }
    if (incoming.isOpenAccess) {
      target.isOpenAccess = true;
      if (incoming.oaStatus === 'open-access-pdf') target.oaStatus = 'open-access-pdf';
    }

    duplicates.push({
      id: `dup_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      primaryPaperId: target.id,
      secondaryTitle: incoming.title,
      secondarySource: incoming.sources[0],
      secondaryIdentifier: incoming.doi || incoming.pmid || incoming.pmcId || incoming.sourceUrl,
      reason,
      confidence,
      mergedFields,
      status: 'merged',
      detectedAt: new Date().toISOString(),
    });
  }

  return { unified, duplicates };
}

// ---------------------------------------------------------------------------
// 8. FULL-TEXT DISCOVERY (Legitimate Open Access Only — Zero Paywall Bypass)
// ---------------------------------------------------------------------------
export async function discoverOpenAccessLocations(paper: {
  doi?: string;
  pmid?: string;
  pmcId?: string;
}): Promise<LiteratureOALocation[]> {
  const locations: LiteratureOALocation[] = [];
  if (paper.pmcId) {
    const clean = paper.pmcId.toUpperCase();
    locations.push({
      provider: 'pmc',
      url: `https://pmc.ncbi.nlm.nih.gov/articles/${clean}/`,
      pdfUrl: `https://pmc.ncbi.nlm.nih.gov/articles/${clean}/pdf/`,
      xmlUrl: `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=${clean}`,
      verifiedAccessible: true,
      label: `PMC Open Access Full Text (${clean})`,
    });
  }

  if (paper.doi || paper.pmid) {
    try {
      const q = paper.pmid ? `EXT_ID:${paper.pmid} AND SRC:MED` : `DOI:"${normalizeDoi(paper.doi)}"`;
      const res = await fetchWithTimeout(
        `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(q)}&format=json&pageSize=1`,
        8000
      );
      if (res.ok) {
        const json = (await res.json()) as any;
        const hit = json?.resultList?.result?.[0];
        if (hit?.pmcid && hit?.isOpenAccess === 'Y') {
          locations.push({
            provider: 'europepmc',
            url: `https://europepmc.org/article/PMC/${hit.pmcid}`,
            pdfUrl: `https://europepmc.org/articles/${hit.pmcid}?pdf=render`,
            verifiedAccessible: true,
            label: `Europe PMC Open Access (${hit.pmcid})`,
          });
        }
      }
    } catch {
      // Non-fatal fallback
    }
  }

  if (paper.doi) {
    const cleanDoi = normalizeDoi(paper.doi);
    try {
      const res = await fetchWithTimeout(`https://api.openalex.org/works/https://doi.org/${encodeURIComponent(cleanDoi)}`, 8000);
      if (res.ok) {
        const w = (await res.json()) as any;
        for (const loc of w?.locations || []) {
          if (loc?.is_oa && (loc.pdf_url || loc.landing_page_url)) {
            locations.push({
              provider: 'openalex',
              url: loc.landing_page_url || loc.pdf_url,
              pdfUrl: loc.pdf_url || undefined,
              license: loc.license || undefined,
              version: loc.version || undefined,
              verifiedAccessible: true,
              label: `OpenAlex OA: ${loc.source?.display_name || 'Repository'}`,
            });
          }
        }
      }
    } catch {
      // Non-fatal fallback
    }
    locations.push({
      provider: 'publisher',
      url: `https://doi.org/${cleanDoi}`,
      verifiedAccessible: false,
      label: 'Original Publisher Page (DOI Resolution — may require subscription)',
    });
  }

  const seen = new Set<string>();
  return locations.filter((l) => {
    const k = l.pdfUrl || l.url;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ---------------------------------------------------------------------------
// 9. IDENTIFIER RESOLUTION (DOI / PMID / PMCID / NCT)
// ---------------------------------------------------------------------------
export async function resolveIdentifier(rawId: string): Promise<LiteraturePaperRecord | null> {
  const clean = rawId.trim();
  if (!clean) return null;

  if (/^NCT\d{6,10}$/i.test(clean)) {
    const r = await searchClinicalTrialsAdapter({
      query: clean,
      mode: 'clinical-trial',
      providers: ['clinicaltrials'],
      sortBy: 'relevance',
      page: 1,
      pageSize: 5,
    });
    return r.items[0] || null;
  }

  if (/^\d{4,10}$/.test(clean)) {
    const r = await searchPubMedAdapter({
      query: clean,
      mode: 'identifier',
      providers: ['pubmed'],
      sortBy: 'relevance',
      page: 1,
      pageSize: 5,
    });
    return r.items[0] || null;
  }

  const doi = normalizeDoi(clean);
  if (doi.startsWith('10.')) {
    const res = await fetchWithTimeout(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, 10000);
    if (res.ok) {
      const json = (await res.json()) as any;
      const it = json?.message;
      if (it) {
        const title = stripTags((it.title && it.title[0]) || doi);
        const authors = Array.isArray(it.author)
          ? it.author.map((a: any) => `${a.family || ''}${a.given ? ` ${a.given}` : ''}`.trim()).filter(Boolean)
          : [];
        const dateParts = it.published?.['date-parts']?.[0] || it.issued?.['date-parts']?.[0];
        const oaLocations = await discoverOpenAccessLocations({ doi });
        const hasOa = oaLocations.some((l) => l.verifiedAccessible);
        return {
          id: makePaperId({ doi }, `doi_${doi}`),
          title,
          normalizedTitle: normalizeTitle(title),
          authors,
          affiliations: [],
          abstract: stripTags(it.abstract || ''),
          journal: (it['container-title'] && it['container-title'][0]) || '',
          publisher: it.publisher || undefined,
          publicationDate: dateParts?.join('-') || null,
          publicationYear: dateParts?.[0] ? Number(dateParts[0]) : null,
          volume: it.volume || undefined,
          issue: it.issue || undefined,
          pages: it.page || undefined,
          publicationType: it.type ? [String(it.type)] : [],
          meshTerms: [],
          keywords: Array.isArray(it.subject) ? it.subject.slice(0, 6) : [],
          doi,
          citationCount: typeof it['is-referenced-by-count'] === 'number' ? it['is-referenced-by-count'] : null,
          isOpenAccess: hasOa,
          oaStatus: oaLocations.some((l) => l.pdfUrl) ? 'open-access-pdf' : hasOa ? 'free-full-text' : 'publisher-hosted',
          oaLocations,
          sourceUrl: `https://doi.org/${doi}`,
          sources: ['crossref'],
          sourceUrls: { crossref: `https://doi.org/${doi}` },
          fieldProvenance: { title: 'crossref', doi: 'crossref' },
          retrievedAt: new Date().toISOString(),
        };
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// 10. UNIFIED MULTI-DATABASE SEARCH
// ---------------------------------------------------------------------------
export async function executeUnifiedLiteratureSearch(
  filters: LiteratureSearchFilters,
  providerConfigs: LiteratureProviderConfig[]
): Promise<{ response: LiteratureSearchResponse; duplicates: LiteratureDuplicateCandidate[] }> {
  const enabledMap = new Map(providerConfigs.map((p) => [p.key, p.enabled]));
  const requested: LiteratureProviderKey[] =
    filters.mode === 'clinical-trial'
      ? ['clinicaltrials']
      : filters.providers && filters.providers.length > 0
        ? filters.providers
        : ['pubmed', 'europepmc', 'openalex', 'crossref'];

  const activeProviders = requested.filter((k) => enabledMap.get(k) !== false);

  const adapters: Record<
    string,
    (f: LiteratureSearchFilters) => Promise<{ total: number; items: LiteraturePaperRecord[] }>
  > = {
    pubmed: searchPubMedAdapter,
    europepmc: searchEuropePMCAdapter,
    openalex: searchOpenAlexAdapter,
    crossref: searchCrossrefAdapter,
    semanticscholar: searchSemanticScholarAdapter,
    clinicaltrials: searchClinicalTrialsAdapter,
  };

  const providerStatus: LiteratureSearchResponse['providerStatus'] = [];
  const allItems: LiteraturePaperRecord[] = [];
  let totalEstimated = 0;

  await Promise.all(
    activeProviders.map(async (prov) => {
      const fn = adapters[prov];
      if (!fn) {
        providerStatus.push({ provider: prov, status: 'skipped', count: 0, durationMs: 0 });
        return;
      }
      const t0 = Date.now();
      try {
        const res = await fn(filters);
        totalEstimated += res.total;
        allItems.push(...res.items);
        providerStatus.push({
          provider: prov,
          status: 'ok',
          count: res.items.length,
          durationMs: Date.now() - t0,
        });
      } catch (err: any) {
        const msg = err?.name === 'AbortError' ? 'Request timed out' : err?.message || 'Provider error';
        providerStatus.push({
          provider: prov,
          status: /429|rate limit/i.test(msg) ? 'rate-limited' : 'error',
          count: 0,
          durationMs: Date.now() - t0,
          error: msg,
        });
      }
    })
  );

  const { unified, duplicates } = deduplicatePapers(allItems);

  // Client-requested post-filters
  let filtered = unified;
  if (filters.openAccessOnly) filtered = filtered.filter((p) => p.isOpenAccess);
  if (filters.species && filters.species !== 'All') filtered = filtered.filter((p) => p.species === filters.species);
  if (filters.language && filters.language !== 'All') {
    const lang = filters.language.toLowerCase();
    filtered = filtered.filter((p) => !p.language || p.language.toLowerCase().startsWith(lang));
  }

  // Sort
  if (filters.sortBy === 'newest' || filters.sortBy === 'year') {
    filtered.sort((a, b) => (b.publicationYear || 0) - (a.publicationYear || 0));
  } else if (filters.sortBy === 'oldest') {
    filtered.sort((a, b) => (a.publicationYear || 9999) - (b.publicationYear || 9999));
  } else if (filters.sortBy === 'citations') {
    filtered.sort((a, b) => (b.citationCount || 0) - (a.citationCount || 0));
  } else if (filters.sortBy === 'title') {
    filtered.sort((a, b) => a.title.localeCompare(b.title));
  }

  return {
    response: {
      query: filters.query,
      totalEstimated,
      returnedCount: filtered.length,
      duplicatesMerged: duplicates.length,
      page: filters.page,
      pageSize: filters.pageSize,
      providerStatus,
      results: filtered,
    },
    duplicates,
  };
}
