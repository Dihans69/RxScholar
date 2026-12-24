import { XMLParser } from 'fast-xml-parser';
import { IntegrationConfigService, validateHttpsUrl } from './integrationConfigService';
import { ResearchDrugLabRepository } from './researchDrugLabRepository';
import type {
  DrugCompoundProfile,
  LiveLiteratureRecord,
  ProteinTargetRecord,
  ResearchDataSourceId,
} from '../types/researchDrugLab';

const ALLOWED_SCIENTIFIC_HOSTS = new Set([
  'eutils.ncbi.nlm.nih.gov',
  'www.ebi.ac.uk',
  'api.crossref.org',
  'api.openalex.org',
  'clinicaltrials.gov',
  'api.semanticscholar.org',
  'pubchem.ncbi.nlm.nih.gov',
  'rest.uniprot.org',
  'data.rcsb.org',
  'files.rcsb.org',
  'alphafold.ebi.ac.uk',
  'api.fda.gov',
  'dailymed.nlm.nih.gov',
]);

interface CacheEntry {
  expiresAt: number;
  data: unknown;
}

const responseCache = new Map<string, CacheEntry>();
const xmlParser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });

export function assertAllowedScientificUrl(rawUrl: string): URL {
  const parsed = validateHttpsUrl(rawUrl);
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_SCIENTIFIC_HOSTS.has(host)) {
    throw new Error(`Host "${host}" is not in the verified scientific API allowlist.`);
  }
  return parsed;
}

async function cachedJsonFetch<T>(url: string, init: RequestInit = {}, ttlMs = 120_000): Promise<T> {
  assertAllowedScientificUrl(url);
  const cached = responseCache.get(url);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data as T;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9500);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'RxScholarScientificLab/2.0 (mailto:research@rxscholar.edu)',
        ...(init.headers || {}),
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
    }
    const data = (await res.json()) as T;
    responseCache.set(url, { data, expiresAt: Date.now() + ttlMs });
    return data;
  } finally {
    clearTimeout(timer);
  }
}

async function cachedTextFetch(url: string, ttlMs = 120_000): Promise<string> {
  assertAllowedScientificUrl(url);
  const cached = responseCache.get(`txt:${url}`);
  if (cached && cached.expiresAt > Date.now()) {
    return String(cached.data);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9500);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'RxScholarScientificLab/2.0' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
    }
    const text = await res.text();
    responseCache.set(`txt:${url}`, { data: text, expiresAt: Date.now() + ttlMs });
    return text;
  } finally {
    clearTimeout(timer);
  }
}

function isSourceEnabled(sourceId: ResearchDataSourceId): boolean {
  const ds = ResearchDrugLabRepository.listDataSources().find((s) => s.sourceId === sourceId);
  return ds ? ds.isEnabled : true;
}

function rebuildOpenAlexAbstract(invIndex?: Record<string, number[]> | null): string {
  if (!invIndex || typeof invIndex !== 'object') return '';
  const words: string[] = [];
  for (const [token, positions] of Object.entries(invIndex)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      words[pos] = token;
    }
  }
  return words.filter(Boolean).join(' ');
}

export class ScientificApisServiceClass {
  // ====================================================
  // 1. MULTI-SOURCE LIVE SCIENTIFIC LITERATURE DISCOVERY
  // ====================================================
  public async searchLiterature(params: {
    query: string;
    sources?: ResearchDataSourceId[];
    limitPerSource?: number;
    yearFrom?: number;
  }): Promise<{
    records: LiveLiteratureRecord[];
    sourceStatus: Record<string, { ok: boolean; count: number; error?: string }>;
  }> {
    const query = params.query.trim();
    if (!query) {
      throw new Error('Search query cannot be empty.');
    }
    const limit = Math.max(2, Math.min(15, Number(params.limitPerSource || 6)));
    const requested: ResearchDataSourceId[] = params.sources?.length
      ? params.sources
      : ['pubmed', 'europe_pmc', 'crossref', 'openalex', 'clinicaltrials'];

    const tasks: Array<Promise<{ source: ResearchDataSourceId; items: LiveLiteratureRecord[]; error?: string }>> = [];

    if (requested.includes('pubmed') && isSourceEnabled('pubmed')) {
      tasks.push(this.fetchPubMed(query, limit, params.yearFrom));
    }
    if (requested.includes('europe_pmc') && isSourceEnabled('europe_pmc')) {
      tasks.push(this.fetchEuropePmc(query, limit, params.yearFrom));
    }
    if (requested.includes('crossref') && isSourceEnabled('crossref')) {
      tasks.push(this.fetchCrossref(query, limit, params.yearFrom));
    }
    if (requested.includes('openalex') && isSourceEnabled('openalex')) {
      tasks.push(this.fetchOpenAlex(query, limit, params.yearFrom));
    }
    if (requested.includes('clinicaltrials') && isSourceEnabled('clinicaltrials')) {
      tasks.push(this.fetchClinicalTrials(query, limit));
    }
    if (requested.includes('semantic_scholar') && isSourceEnabled('semantic_scholar')) {
      tasks.push(this.fetchSemanticScholar(query, limit));
    }

    const settled = await Promise.all(tasks);
    const sourceStatus: Record<string, { ok: boolean; count: number; error?: string }> = {};
    const seenKeys = new Set<string>();
    const combined: LiveLiteratureRecord[] = [];

    for (const chunk of settled) {
      sourceStatus[chunk.source] = {
        ok: !chunk.error,
        count: chunk.items.length,
        ...(chunk.error ? { error: chunk.error } : {}),
      };
      for (const item of chunk.items) {
        const dedupKey = (item.doi || item.pmid || item.nctId || item.title.toLowerCase().slice(0, 75)).trim();
        if (seenKeys.has(dedupKey)) continue;
        seenKeys.add(dedupKey);
        combined.push(item);
      }
    }

    return { records: combined, sourceStatus };
  }

  private async fetchPubMed(query: string, limit: number, yearFrom?: number) {
    try {
      const cfg = IntegrationConfigService.getPubMedRuntimeConfig();
      const term = yearFrom ? `${query} AND (${yearFrom}[dp] : 3000[dp])` : query;
      const keyParam = cfg.apiKey ? `&api_key=${encodeURIComponent(cfg.apiKey)}` : '';
      const esearchUrl = `${cfg.endpoint}/esearch.fcgi?db=pubmed&term=${encodeURIComponent(term)}&retmax=${limit}&sort=relevance&retmode=json&tool=${encodeURIComponent(cfg.toolName)}&email=${encodeURIComponent(cfg.email)}${keyParam}`;
      const esearch = await cachedJsonFetch<{ esearchresult?: { idlist?: string[] } }>(esearchUrl);
      const ids = esearch.esearchresult?.idlist || [];
      if (ids.length === 0) return { source: 'pubmed' as const, items: [] };

      const efetchUrl = `${cfg.endpoint}/efetch.fcgi?db=pubmed&id=${ids.join(',')}&retmode=xml&tool=${encodeURIComponent(cfg.toolName)}&email=${encodeURIComponent(cfg.email)}${keyParam}`;
      const xml = await cachedTextFetch(efetchUrl);
      const parsed = xmlParser.parse(xml) as { PubmedArticleSet?: { PubmedArticle?: unknown } };
      const rawArticles = parsed?.PubmedArticleSet?.PubmedArticle;
      const list = Array.isArray(rawArticles) ? rawArticles : rawArticles ? [rawArticles] : [];

      const items: LiveLiteratureRecord[] = list.map((art: any) => {
        const med = art?.MedlineCitation || {};
        const article = med?.Article || {};
        const pmid = String(med?.PMID?.['#text'] ?? med?.PMID ?? '');
        const title = typeof article?.ArticleTitle === 'string'
          ? article.ArticleTitle
          : String(article?.ArticleTitle?.['#text'] || 'Untitled PubMed Article');

        const rawAbstract = article?.Abstract?.AbstractText;
        let abstract = '';
        if (typeof rawAbstract === 'string') abstract = rawAbstract;
        else if (Array.isArray(rawAbstract)) {
          abstract = rawAbstract.map((p: any) => (typeof p === 'string' ? p : p?.['#text'] || '')).filter(Boolean).join(' ');
        } else if (rawAbstract?.['#text']) {
          abstract = String(rawAbstract['#text']);
        }

        const rawAuthors = article?.AuthorList?.Author;
        const authorArr = Array.isArray(rawAuthors) ? rawAuthors : rawAuthors ? [rawAuthors] : [];
        const authors = authorArr
          .map((a: any) => [a?.LastName, a?.Initials].filter(Boolean).join(' '))
          .filter(Boolean)
          .slice(0, 8);

        const pubYear = Number(article?.Journal?.JournalIssue?.PubDate?.Year) || undefined;
        const journal = String(article?.Journal?.Title || article?.Journal?.ISOAbbreviation || 'PubMed Indexed Journal');

        const articleIdList = art?.PubmedData?.ArticleIdList?.ArticleId;
        const idObjs = Array.isArray(articleIdList) ? articleIdList : articleIdList ? [articleIdList] : [];
        const doiObj = idObjs.find((x: any) => x?.['@_IdType'] === 'doi');
        const pmcObj = idObjs.find((x: any) => x?.['@_IdType'] === 'pmc');
        const doi = doiObj ? String(doiObj['#text'] || doiObj) : undefined;
        const pmcid = pmcObj ? String(pmcObj['#text'] || pmcObj) : undefined;

        return {
          id: `pmid:${pmid}`,
          source: 'pubmed' as const,
          pmid,
          pmcid,
          doi,
          title: title.replace(/<[^>]+>/g, ''),
          authors,
          journal,
          publicationYear: pubYear,
          abstract: abstract.replace(/<[^>]+>/g, '') || 'No abstract listed in PubMed XML.',
          isOpenAccess: Boolean(pmcid),
          pdfUrl: pmcid ? `https://pmc.ncbi.nlm.nih.gov/articles/${pmcid}/` : undefined,
          sourceUrl: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
          provenance: {
            sourceName: 'NCBI PubMed E-Utilities',
            sourceId: pmid,
            sourceUrl: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
            retrievedAt: new Date().toISOString(),
            dataOrigin: 'Verified Source',
          },
        };
      });

      return { source: 'pubmed' as const, items };
    } catch (err: any) {
      return { source: 'pubmed' as const, items: [], error: err?.message || 'PubMed unavailable' };
    }
  }

  private async fetchEuropePmc(query: string, limit: number, yearFrom?: number) {
    try {
      const q = yearFrom ? `${query} AND PUB_YEAR:[${yearFrom} TO 2030]` : query;
      const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(q)}&resultType=core&pageSize=${limit}&format=json`;
      const data = await cachedJsonFetch<{ resultList?: { result?: any[] } }>(url);
      const rows = data?.resultList?.result || [];
      const items: LiveLiteratureRecord[] = rows.map((r) => ({
        id: `epmc:${r.pmid || r.pmcid || r.id}`,
        source: 'europe_pmc' as const,
        pmid: r.pmid ? String(r.pmid) : undefined,
        pmcid: r.pmcid ? String(r.pmcid) : undefined,
        doi: r.doi ? String(r.doi) : undefined,
        title: String(r.title || 'Untitled Europe PMC Article'),
        authors: String(r.authorString || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 8),
        journal: String(r.journalTitle || r.bookOrReportDetails?.publisher || 'Europe PMC'),
        publicationYear: Number(r.pubYear) || undefined,
        publicationDate: r.firstPublicationDate,
        abstract: String(r.abstractText || 'Abstract not provided by Europe PMC.').replace(/<[^>]+>/g, ''),
        citationCount: typeof r.citedByCount === 'number' ? r.citedByCount : undefined,
        isOpenAccess: r.isOpenAccess === 'Y',
        pdfUrl: r.pmcid ? `https://europepmc.org/articles/${r.pmcid}?pdf=render` : undefined,
        sourceUrl: r.pmid
          ? `https://europepmc.org/article/MED/${r.pmid}`
          : `https://europepmc.org/search?query=${encodeURIComponent(r.title || '')}`,
        studyType: Array.isArray(r.pubTypeList?.pubType) ? r.pubTypeList.pubType[0] : undefined,
        provenance: {
          sourceName: 'EMBL-EBI Europe PMC',
          sourceId: String(r.pmid || r.id),
          sourceUrl: r.pmid ? `https://europepmc.org/article/MED/${r.pmid}` : undefined,
          retrievedAt: new Date().toISOString(),
          dataOrigin: 'Verified Source',
        },
      }));
      return { source: 'europe_pmc' as const, items };
    } catch (err: any) {
      return { source: 'europe_pmc' as const, items: [], error: err?.message || 'Europe PMC unavailable' };
    }
  }

  private async fetchCrossref(query: string, limit: number, yearFrom?: number) {
    try {
      const cfg = IntegrationConfigService.getCrossrefRuntimeConfig();
      const filter = yearFrom ? `&filter=from-pub-date:${yearFrom}` : '';
      const url = `${cfg.endpoint}?query=${encodeURIComponent(query)}&rows=${limit}&mailto=${encodeURIComponent(cfg.email)}${filter}`;
      const data = await cachedJsonFetch<{ message?: { items?: any[] } }>(url);
      const rows = data?.message?.items || [];
      const items: LiveLiteratureRecord[] = rows.map((r) => {
        const doi = String(r.DOI || '');
        const year = r.published?.['date-parts']?.[0]?.[0];
        const authors = Array.isArray(r.author)
          ? r.author.map((a: any) => [a.given, a.family].filter(Boolean).join(' ')).slice(0, 8)
          : [];
        return {
          id: `doi:${doi}`,
          source: 'crossref' as const,
          doi,
          title: Array.isArray(r.title) ? String(r.title[0] || 'Untitled Crossref Record') : String(r.title || 'Untitled'),
          authors,
          journal: Array.isArray(r['container-title']) ? String(r['container-title'][0] || 'Crossref') : 'Crossref',
          publicationYear: typeof year === 'number' ? year : undefined,
          abstract: r.abstract ? String(r.abstract).replace(/<[^>]+>/g, '') : 'Metadata retrieved via Crossref DOI registry.',
          citationCount: typeof r['is-referenced-by-count'] === 'number' ? r['is-referenced-by-count'] : undefined,
          sourceUrl: doi ? `https://doi.org/${doi}` : 'https://www.crossref.org',
          provenance: {
            sourceName: 'Crossref Metadata API',
            sourceId: doi,
            sourceUrl: doi ? `https://doi.org/${doi}` : undefined,
            retrievedAt: new Date().toISOString(),
            dataOrigin: 'Verified Source',
          },
        };
      });
      return { source: 'crossref' as const, items };
    } catch (err: any) {
      return { source: 'crossref' as const, items: [], error: err?.message || 'Crossref unavailable' };
    }
  }

  private async fetchOpenAlex(query: string, limit: number, yearFrom?: number) {
    try {
      const cfg = IntegrationConfigService.getOpenAlexRuntimeConfig();
      const filter = yearFrom ? `&filter=publication_year:>=${yearFrom}` : '';
      const url = `${cfg.endpoint}?search=${encodeURIComponent(query)}&per-page=${limit}&mailto=${encodeURIComponent(cfg.email)}${filter}`;
      const data = await cachedJsonFetch<{ results?: any[] }>(url);
      const rows = data?.results || [];
      const items: LiveLiteratureRecord[] = rows.map((r) => {
        const doi = r.doi ? String(r.doi).replace(/^https?:\/\/doi\.org\//i, '') : undefined;
        return {
          id: `openalex:${String(r.id || '').split('/').pop()}`,
          source: 'openalex' as const,
          openAlexId: r.id,
          doi,
          title: String(r.display_name || r.title || 'Untitled OpenAlex Work'),
          authors: Array.isArray(r.authorships)
            ? r.authorships.map((a: any) => a?.author?.display_name).filter(Boolean).slice(0, 8)
            : [],
          journal: String(r.primary_location?.source?.display_name || 'OpenAlex Work'),
          publicationYear: typeof r.publication_year === 'number' ? r.publication_year : undefined,
          publicationDate: r.publication_date,
          abstract: rebuildOpenAlexAbstract(r.abstract_inverted_index) || 'Indexed via OpenAlex scholarly graph.',
          citationCount: typeof r.cited_by_count === 'number' ? r.cited_by_count : undefined,
          isOpenAccess: Boolean(r.open_access?.is_oa),
          pdfUrl: r.open_access?.oa_url || undefined,
          sourceUrl: r.doi || r.id || 'https://openalex.org',
          provenance: {
            sourceName: 'OpenAlex Scholarly Graph',
            sourceId: r.id,
            sourceUrl: r.id,
            retrievedAt: new Date().toISOString(),
            dataOrigin: 'Verified Source',
          },
        };
      });
      return { source: 'openalex' as const, items };
    } catch (err: any) {
      return { source: 'openalex' as const, items: [], error: err?.message || 'OpenAlex unavailable' };
    }
  }

  private async fetchClinicalTrials(query: string, limit: number) {
    try {
      const url = `https://clinicaltrials.gov/api/v2/studies?query.term=${encodeURIComponent(query)}&pageSize=${limit}`;
      const data = await cachedJsonFetch<{ studies?: any[] }>(url);
      const studies = data?.studies || [];
      const items: LiveLiteratureRecord[] = studies.map((st) => {
        const p = st.protocolSection || {};
        const idMod = p.identificationModule || {};
        const statMod = p.statusModule || {};
        const desMod = p.designModule || {};
        const descMod = p.descriptionModule || {};
        const nctId = String(idMod.nctId || '');
        return {
          id: `nct:${nctId}`,
          source: 'clinicaltrials' as const,
          nctId,
          title: String(idMod.briefTitle || idMod.officialTitle || `Clinical Study ${nctId}`),
          authors: [String(p.sponsorCollaboratorsModule?.leadSponsor?.name || 'ClinicalTrials.gov Sponsor')],
          journal: `ClinicalTrials.gov (${(desMod.phases || ['Observational']).join(', ')})`,
          publicationYear: statMod.startDateStruct?.date ? Number(String(statMod.startDateStruct.date).slice(0, 4)) : undefined,
          publicationDate: statMod.startDateStruct?.date,
          abstract: String(descMod.briefSummary || 'Clinical trial protocol registered on ClinicalTrials.gov.'),
          clinicalPhase: Array.isArray(desMod.phases) ? desMod.phases.join(', ') : undefined,
          recruitmentStatus: statMod.overallStatus,
          studyType: desMod.studyType,
          sourceUrl: `https://clinicaltrials.gov/study/${nctId}`,
          provenance: {
            sourceName: 'ClinicalTrials.gov v2 API',
            sourceId: nctId,
            sourceUrl: `https://clinicaltrials.gov/study/${nctId}`,
            retrievedAt: new Date().toISOString(),
            dataOrigin: 'Verified Source',
          },
        };
      });
      return { source: 'clinicaltrials' as const, items };
    } catch (err: any) {
      return { source: 'clinicaltrials' as const, items: [], error: err?.message || 'ClinicalTrials.gov unavailable' };
    }
  }

  private async fetchSemanticScholar(query: string, limit: number) {
    try {
      const rt = IntegrationConfigService.getRuntimeConfig('semantic_scholar');
      const headers: Record<string, string> = {};
      if (rt.secrets.apiKey) headers['x-api-key'] = rt.secrets.apiKey;
      const url = `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(query)}&limit=${limit}&fields=title,abstract,year,authors,venue,citationCount,externalIds,openAccessPdf,url`;
      const data = await cachedJsonFetch<{ data?: any[] }>(url, { headers });
      const rows = data?.data || [];
      const items: LiveLiteratureRecord[] = rows.map((r) => ({
        id: `s2:${r.paperId}`,
        source: 'semantic_scholar' as const,
        doi: r.externalIds?.DOI,
        pmid: r.externalIds?.PubMed,
        title: String(r.title || 'Untitled Paper'),
        authors: Array.isArray(r.authors) ? r.authors.map((a: any) => a.name).filter(Boolean).slice(0, 8) : [],
        journal: String(r.venue || 'Semantic Scholar'),
        publicationYear: typeof r.year === 'number' ? r.year : undefined,
        abstract: String(r.abstract || 'No abstract available via Semantic Scholar.'),
        citationCount: typeof r.citationCount === 'number' ? r.citationCount : undefined,
        isOpenAccess: Boolean(r.openAccessPdf?.url),
        pdfUrl: r.openAccessPdf?.url,
        sourceUrl: r.url || 'https://www.semanticscholar.org',
        provenance: {
          sourceName: 'Semantic Scholar Graph API',
          sourceId: r.paperId,
          sourceUrl: r.url,
          retrievedAt: new Date().toISOString(),
          dataOrigin: 'Verified Source',
        },
      }));
      return { source: 'semantic_scholar' as const, items };
    } catch (err: any) {
      return { source: 'semantic_scholar' as const, items: [], error: err?.message || 'Semantic Scholar unavailable' };
    }
  }

  // ====================================================
  // 2. LIVE COMPOUND & DRUG PROFILE (PubChem + ChEMBL + OpenFDA + DailyMed)
  // ====================================================
  public async lookupDrugOrCompound(query: string): Promise<DrugCompoundProfile> {
    const clean = query.trim();
    if (!clean) throw new Error('Compound name, CID, or SMILES is required.');

    const isNumericCid = /^\d+$/.test(clean);
    const propsPath =
      'MolecularFormula,MolecularWeight,CanonicalSMILES,IsomericSMILES,ConnectivitySMILES,InChIKey,IUPACName,XLogP,TPSA,HBondDonorCount,HBondAcceptorCount,RotatableBondCount,HeavyAtomCount,Charge';

    let pcPropData: any;
    if (isNumericCid) {
      pcPropData = await cachedJsonFetch(
        `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${clean}/property/${propsPath}/JSON`
      );
    } else {
      try {
        pcPropData = await cachedJsonFetch(
          `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(clean)}/property/${propsPath}/JSON`
        );
      } catch {
        pcPropData = await cachedJsonFetch(
          `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/smiles/${encodeURIComponent(clean)}/property/${propsPath}/JSON`
        );
      }
    }

    const prop = pcPropData?.PropertyTable?.Properties?.[0];
    if (!prop?.CID) {
      throw new Error(`No matching chemical compound found in PubChem for "${clean}".`);
    }

    const cid = Number(prop.CID);
    const smiles = String(prop.IsomericSMILES || prop.CanonicalSMILES || prop.ConnectivitySMILES || '');
    const mw = Number(prop.MolecularWeight) || 0;
    const xlogP = typeof prop.XLogP === 'number' ? prop.XLogP : undefined;
    const hbd = typeof prop.HBondDonorCount === 'number' ? prop.HBondDonorCount : undefined;
    const hba = typeof prop.HBondAcceptorCount === 'number' ? prop.HBondAcceptorCount : undefined;
    const tpsa = typeof prop.TPSA === 'number' ? prop.TPSA : undefined;
    const rotB = typeof prop.RotatableBondCount === 'number' ? prop.RotatableBondCount : undefined;

    let lipinskiViolations = 0;
    if (mw > 500) lipinskiViolations += 1;
    if (xlogP !== undefined && xlogP > 5) lipinskiViolations += 1;
    if (hbd !== undefined && hbd > 5) lipinskiViolations += 1;
    if (hba !== undefined && hba > 10) lipinskiViolations += 1;

    const veberCompliant = (tpsa ?? 0) <= 140 && (rotB ?? 0) <= 10;

    // Fetch synonyms, ChEMBL bioactivity & OpenFDA label in parallel (all non-fatal if absent)
    const [synRes, chemblRes, fdaRes] = await Promise.all([
      cachedJsonFetch<any>(`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${cid}/synonyms/JSON`).catch(() => null),
      isSourceEnabled('chembl')
        ? cachedJsonFetch<any>(
            `https://www.ebi.ac.uk/chembl/api/data/molecule/search.json?q=${encodeURIComponent(isNumericCid ? (prop.InChIKey || clean) : clean)}&limit=1`
          ).catch(() => null)
        : Promise.resolve(null),
      isSourceEnabled('openfda') && !isNumericCid
        ? cachedJsonFetch<any>(
            `https://api.fda.gov/drug/label.json?search=openfda.generic_name:"${encodeURIComponent(clean)}"+openfda.brand_name:"${encodeURIComponent(clean)}"&limit=1`
          ).catch(() => null)
        : Promise.resolve(null),
    ]);

    const synonyms: string[] = synRes?.InformationList?.Information?.[0]?.Synonym?.slice(0, 10) || [];
    const chemblMol = chemblRes?.molecules?.[0];
    const chemblId: string | undefined = chemblMol?.molecule_chembl_id;
    let bioactivityAssays: DrugCompoundProfile['experimentalMetadata']['bioactivityAssays'] = [];

    if (chemblId && isSourceEnabled('chembl')) {
      const actRes = await cachedJsonFetch<any>(
        `https://www.ebi.ac.uk/chembl/api/data/activity.json?molecule_chembl_id=${encodeURIComponent(chemblId)}&limit=8`
      ).catch(() => null);
      bioactivityAssays = (actRes?.activities || []).map((a: any) => ({
        assayChemblId: a.assay_chembl_id,
        targetName: String(a.target_pref_name || 'Target Assay'),
        standardType: String(a.standard_type || 'Activity'),
        standardValue: String(a.standard_value || 'N/A'),
        standardUnits: String(a.standard_units || ''),
        documentChemblId: a.document_chembl_id,
      }));
    }

    const fdaLabel = fdaRes?.results?.[0];
    const displayName =
      fdaLabel?.openfda?.generic_name?.[0] ||
      chemblMol?.pref_name ||
      synonyms[0] ||
      clean;

    const provenance: DrugCompoundProfile['provenance'] = [
      {
        sourceName: 'NCBI PubChem PUG REST',
        sourceId: `CID:${cid}`,
        sourceUrl: `https://pubchem.ncbi.nlm.nih.gov/compound/${cid}`,
        retrievedAt: new Date().toISOString(),
        dataOrigin: 'Calculated',
      },
    ];
    if (chemblId) {
      provenance.push({
        sourceName: 'EMBL-EBI ChEMBL',
        sourceId: chemblId,
        sourceUrl: `https://www.ebi.ac.uk/chembl/compound_report_card/${chemblId}/`,
        retrievedAt: new Date().toISOString(),
        dataOrigin: 'Verified Source',
      });
    }
    if (fdaLabel) {
      provenance.push({
        sourceName: 'U.S. FDA OpenFDA Drug Label',
        sourceId: fdaLabel.id || clean,
        sourceUrl: 'https://open.fda.gov/apis/drug/label/',
        retrievedAt: new Date().toISOString(),
        dataOrigin: 'Verified Source',
      });
    }

    return {
      id: `pubchem_${cid}`,
      pubchemCid: cid,
      chemblId,
      name: String(displayName),
      synonyms,
      iupacName: prop.IUPACName,
      smiles,
      canonicalSmiles: prop.CanonicalSMILES || prop.ConnectivitySMILES || smiles,
      inchiKey: prop.InChIKey,
      molecularFormula: String(prop.MolecularFormula || ''),
      calculatedDescriptors: {
        molecularWeight: mw,
        xlogP,
        tpsa,
        hbd,
        hba,
        rotatableBonds: rotB,
        heavyAtomCount: prop.HeavyAtomCount,
        formalCharge: prop.Charge,
        lipinskiViolations,
        veberCompliant,
      },
      experimentalMetadata: {
        drugBankOrFdaStatus: fdaLabel
          ? 'FDA Approved Label Found'
          : chemblMol?.max_phase
          ? `ChEMBL Max Clinical Phase ${chemblMol.max_phase}`
          : 'Investigational / Non-FDA Indexed',
        clinicalMaxPhase: chemblMol?.max_phase,
        mechanismOfAction: fdaLabel?.mechanism_of_action?.[0] || chemblMol?.molecule_type,
        indications: fdaLabel?.indications_and_usage?.slice(0, 2),
        pharmacokineticsText: fdaLabel?.clinical_pharmacology?.[0]?.slice(0, 1200),
        adverseEffectsText: fdaLabel?.adverse_reactions?.[0]?.slice(0, 1000),
        boxedWarning: fdaLabel?.boxed_warning?.[0]?.slice(0, 800),
        bioactivityAssays,
      },
      provenance,
      fetchedAt: new Date().toISOString(),
    };
  }

  // ====================================================
  // 3. LIVE BIOINFORMATICS & PROTEIN TARGET LOOKUP (UniProt + RCSB PDB + AlphaFold)
  // ====================================================
  public async lookupProteinTarget(query: string): Promise<ProteinTargetRecord> {
    const clean = query.trim();
    if (!clean) throw new Error('Gene name, protein name, UniProt ID, or PDB ID is required.');

    let entry: any = null;
    if (/^[A-NR-Z][0-9][A-Z0-9]{3}[0-9]/i.test(clean) && clean.length <= 10) {
      entry = await cachedJsonFetch(`https://rest.uniprot.org/uniprotkb/${encodeURIComponent(clean.toUpperCase())}.json`).catch(() => null);
    }

    if (!entry) {
      const searchUrl = `https://rest.uniprot.org/uniprotkb/search?query=${encodeURIComponent(clean)}+AND+(organism_id:9606)&size=1&format=json`;
      const res = await cachedJsonFetch<{ results?: any[] }>(searchUrl);
      entry = res?.results?.[0];
      if (!entry) {
        const broad = await cachedJsonFetch<{ results?: any[] }>(
          `https://rest.uniprot.org/uniprotkb/search?query=${encodeURIComponent(clean)}&size=1&format=json`
        );
        entry = broad?.results?.[0];
      }
    }

    if (!entry?.primaryAccession) {
      throw new Error(`No matching protein entry found in UniProt for "${clean}".`);
    }

    const accession = String(entry.primaryAccession);
    const proteinName = String(
      entry.proteinDescription?.recommendedName?.fullName?.value ||
      entry.proteinDescription?.submissionNames?.[0]?.fullName?.value ||
      accession
    );
    const geneName = entry.genes?.[0]?.geneName?.value;
    const organism = entry.organism?.scientificName || 'Unknown Organism';
    const sequence = entry.sequence?.value || '';

    const functionComments = (entry.comments || [])
      .filter((c: any) => c.commentType === 'FUNCTION')
      .map((c: any) => c.texts?.[0]?.value)
      .filter(Boolean);
    const locationComments = (entry.comments || [])
      .filter((c: any) => c.commentType === 'SUBCELLULAR LOCATION')
      .map((c: any) => c.subcellularLocations?.[0]?.location?.value)
      .filter(Boolean);
    const diseaseComments = (entry.comments || [])
      .filter((c: any) => c.commentType === 'DISEASE')
      .map((c: any) => c.disease?.diseaseId)
      .filter(Boolean);
    const pathways = (entry.comments || [])
      .filter((c: any) => c.commentType === 'PATHWAY')
      .map((c: any) => c.texts?.[0]?.value)
      .filter(Boolean);

    const activeSiteResidues = (entry.features || [])
      .filter((f: any) => ['Active site', 'Binding site'].includes(f.type))
      .slice(0, 12)
      .map((f: any) => ({
        position: String(f.location?.start?.value || ''),
        description: String(f.description || f.type),
      }));

    const pdbIds: string[] = (entry.uniProtKBCrossReferences || [])
      .filter((x: any) => x.database === 'PDB')
      .map((x: any) => String(x.id))
      .slice(0, 8);

    let resolutionAngstrom: number | undefined;
    let experimentalMethod: string | undefined;
    if (pdbIds[0] && isSourceEnabled('pdb')) {
      const pdbMeta = await cachedJsonFetch<any>(`https://data.rcsb.org/rest/v1/core/entry/${pdbIds[0]}`).catch(() => null);
      resolutionAngstrom = pdbMeta?.rcsb_entry_info?.resolution_combined?.[0];
      experimentalMethod = pdbMeta?.exptl?.[0]?.method;
    }

    let alphaFoldCifUrl: string | undefined;
    if (isSourceEnabled('alphafold')) {
      const af = await cachedJsonFetch<any[]>(`https://alphafold.ebi.ac.uk/api/prediction/${accession}`).catch(() => null);
      alphaFoldCifUrl = af?.[0]?.cifUrl;
    }

    return {
      id: `uniprot_${accession}`,
      uniprotAccession: accession,
      pdbIds,
      alphaFoldId: `AF-${accession}-F1`,
      geneName,
      proteinName,
      organism,
      sequenceLength: entry.sequence?.length || sequence.length,
      fastaSequence: sequence,
      functionSummary: functionComments[0] || 'Functional summary not listed in UniProt record.',
      subcellularLocation: locationComments[0],
      pathways,
      diseaseAssociations: diseaseComments,
      activeSiteResidues,
      resolutionAngstrom,
      experimentalMethod,
      pdbDownloadUrl: pdbIds[0] ? `https://files.rcsb.org/download/${pdbIds[0]}.pdb` : undefined,
      alphaFoldCifUrl,
      provenance: {
        sourceName: 'UniProtKB / RCSB PDB / AlphaFold DB',
        sourceId: accession,
        sourceUrl: `https://www.uniprot.org/uniprotkb/${accession}`,
        retrievedAt: new Date().toISOString(),
        dataOrigin: 'Verified Source',
      },
    };
  }

  // ====================================================
  // 4. DRUG INTERACTION & SAFETY RESEARCH EXPLORER (OpenFDA)
  // ====================================================
  public async analyzeDrugSafetyAndInteractions(drugs: string[]) {
    const cleanDrugs = drugs.map((d) => d.trim()).filter(Boolean).slice(0, 5);
    if (cleanDrugs.length === 0) throw new Error('At least one drug name is required.');

    const labelRecords = await Promise.all(
      cleanDrugs.map(async (drug) => {
        const res = await cachedJsonFetch<any>(
          `https://api.fda.gov/drug/label.json?search=openfda.generic_name:"${encodeURIComponent(drug)}"+openfda.brand_name:"${encodeURIComponent(drug)}"&limit=1`
        ).catch(() => null);
        const doc = res?.results?.[0];
        return {
          drugName: drug,
          foundInOpenFda: Boolean(doc),
          boxedWarning: doc?.boxed_warning?.[0]?.slice(0, 700) || null,
          drugInteractionsText: doc?.drug_interactions?.[0]?.slice(0, 1400) || null,
          contraindicationsText: doc?.contraindications?.[0]?.slice(0, 800) || null,
          warningsText: doc?.warnings_and_cautions?.[0]?.slice(0, 900) || doc?.warnings?.[0]?.slice(0, 900) || null,
        };
      })
    );

    const crossMatches: Array<{
      drugA: string;
      drugB: string;
      evidenceType: 'FDA Label Cross-Reference';
      excerpt: string;
    }> = [];

    for (let i = 0; i < labelRecords.length; i++) {
      for (let j = i + 1; j < labelRecords.length; j++) {
        const recA = labelRecords[i];
        const recB = labelRecords[j];
        const txtA = `${recA.drugInteractionsText || ''} ${recA.contraindicationsText || ''}`.toLowerCase();
        const txtB = `${recB.drugInteractionsText || ''} ${recB.contraindicationsText || ''}`.toLowerCase();

        if (txtA.includes(recB.drugName.toLowerCase())) {
          crossMatches.push({
            drugA: recA.drugName,
            drugB: recB.drugName,
            evidenceType: 'FDA Label Cross-Reference',
            excerpt: recA.drugInteractionsText || recA.contraindicationsText || '',
          });
        } else if (txtB.includes(recA.drugName.toLowerCase())) {
          crossMatches.push({
            drugA: recB.drugName,
            drugB: recA.drugName,
            evidenceType: 'FDA Label Cross-Reference',
            excerpt: recB.drugInteractionsText || recB.contraindicationsText || '',
          });
        }
      }
    }

    return {
      drugsAnalyzed: cleanDrugs,
      labelRecords,
      crossMatches,
      disclaimer:
        'Educational & Scientific Research Use Only: Safety excerpts are retrieved directly from public OpenFDA drug labels. Absence of a label cross-match does NOT guarantee clinical safety. Consult official monographs and clinical pharmacists before clinical decisions.',
      retrievedAt: new Date().toISOString(),
    };
  }

  // ====================================================
  // 5. UNIFIED CROSS-LAB SEARCH
  // ====================================================
  public async unifiedSearch(userId: string, query: string) {
    const clean = query.trim();
    if (!clean) throw new Error('Search query is required.');

    const [litRes, compoundRes, proteinRes] = await Promise.all([
      this.searchLiterature({
        query: clean,
        sources: ['pubmed', 'europe_pmc', 'clinicaltrials'],
        limitPerSource: 4,
      }).catch(() => ({ records: [], sourceStatus: {} })),
      this.lookupDrugOrCompound(clean).catch(() => null),
      this.lookupProteinTarget(clean).catch(() => null),
    ]);

    const workspace = ResearchDrugLabRepository.searchUserWorkspace(userId, clean);
    return {
      query: clean,
      literature: litRes.records,
      compound: compoundRes,
      protein: proteinRes,
      workspace,
      searchedAt: new Date().toISOString(),
    };
  }
}

export const ScientificApisService = new ScientificApisServiceClass();
