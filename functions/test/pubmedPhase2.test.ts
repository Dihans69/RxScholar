import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const {
  memStore,
  authUsers,
  getCollectionMap,
  mockAdminDb,
  mockAdminAuth,
  SERVER_TS_SENTINEL,
  resetMocks,
} = vi.hoisted(() => {
  type StoreRecord = Record<string, any>;
  const memStore = new Map<string, Map<string, StoreRecord>>();
  const authUsers = new Map<
    string,
    { uid: string; email: string; displayName: string; disabled: boolean; customClaims: Record<string, any> }
  >();
  let idCounter = 1;
  let tsTick = 1_750_000_000_000;

  function nextTimestamp() {
    tsTick += 1000;
    const d = new Date(tsTick);
    return {
      seconds: Math.floor(tsTick / 1000),
      nanoseconds: 0,
      toDate: () => d,
      toMillis: () => tsTick,
    };
  }

  const SERVER_TS_SENTINEL = { __isServerTimestamp: true };

  function materializeValues(obj: any): any {
    if (obj === SERVER_TS_SENTINEL) return nextTimestamp();
    if (Array.isArray(obj)) return obj.map(materializeValues);
    if (obj && typeof obj === 'object' && !(obj instanceof Date) && typeof obj.toDate !== 'function') {
      const out: Record<string, any> = {};
      for (const [k, v] of Object.entries(obj)) {
        if (v !== undefined) out[k] = materializeValues(v);
      }
      return out;
    }
    return obj;
  }

  function getCollectionMap(name: string): Map<string, StoreRecord> {
    if (!memStore.has(name)) memStore.set(name, new Map());
    return memStore.get(name)!;
  }

  function compareValues(a: any, b: any): number {
    const norm = (v: any): number | string => {
      if (v === null || v === undefined) return 0;
      if (typeof v?.toMillis === 'function') return v.toMillis();
      if (typeof v?.toDate === 'function') return v.toDate().getTime();
      if (typeof v === 'number') return v;
      return String(v);
    };
    const na = norm(a);
    const nb = norm(b);
    if (na < nb) return -1;
    if (na > nb) return 1;
    return 0;
  }

  function makeDocRef(colName: string, docId: string) {
    return {
      id: docId,
      path: `${colName}/${docId}`,
      async get() {
        const data = getCollectionMap(colName).get(docId);
        return {
          id: docId,
          exists: data !== undefined,
          ref: makeDocRef(colName, docId),
          data: () => (data ? { ...data } : undefined),
        };
      },
      async set(data: StoreRecord, opts?: { merge?: boolean }) {
        const col = getCollectionMap(colName);
        const materialized = materializeValues(data);
        if (opts?.merge && col.has(docId)) {
          col.set(docId, { ...col.get(docId)!, ...materialized });
        } else {
          col.set(docId, materialized);
        }
      },
      async update(patch: StoreRecord) {
        const col = getCollectionMap(colName);
        if (!col.has(docId)) throw new Error(`Document ${colName}/${docId} does not exist`);
        const materialized = materializeValues(patch);
        col.set(docId, { ...col.get(docId)!, ...materialized });
      },
      async delete() {
        getCollectionMap(colName).delete(docId);
      },
    };
  }

  function makeQuery(
    colName: string,
    filters: Array<{ field: string; op: string; val: any }> = [],
    orderSpec: { field: string; dir: 'asc' | 'desc' } | null = null,
    limitCount: number | null = null
  ) {
    const exec = () => {
      const col = getCollectionMap(colName);
      let entries = Array.from(col.entries()).map(([id, data]) => ({ id, data }));
      for (const f of filters) {
        entries = entries.filter((e) => {
          const v = e.data[f.field];
          if (f.op === '==') return v === f.val;
          if (f.op === 'in' && Array.isArray(f.val)) return f.val.includes(v);
          return true;
        });
      }
      if (orderSpec) {
        entries.sort((a, b) => {
          const cmp = compareValues(a.data[orderSpec.field], b.data[orderSpec.field]);
          return orderSpec.dir === 'desc' ? -cmp : cmp;
        });
      }
      if (limitCount !== null) {
        entries = entries.slice(0, limitCount);
      }
      const docs = entries.map((e) => ({
        id: e.id,
        exists: true,
        ref: makeDocRef(colName, e.id),
        data: () => ({ ...e.data }),
      }));
      return { empty: docs.length === 0, size: docs.length, docs };
    };

    return {
      where(field: string, op: string, val: any) {
        return makeQuery(colName, [...filters, { field, op, val }], orderSpec, limitCount);
      },
      orderBy(field: string, dir: 'asc' | 'desc' = 'asc') {
        return makeQuery(colName, filters, { field, dir }, limitCount);
      },
      limit(n: number) {
        return makeQuery(colName, filters, orderSpec, n);
      },
      async get() {
        return exec();
      },
    };
  }

  const mockAdminDb = {
    collection(colName: string) {
      return {
        doc(id?: string) {
          const resolvedId = id || `auto_${idCounter++}`;
          return makeDocRef(colName, resolvedId);
        },
        async add(data: StoreRecord) {
          const resolvedId = `auto_${idCounter++}`;
          const ref = makeDocRef(colName, resolvedId);
          await ref.set(data);
          return ref;
        },
        where(field: string, op: string, val: any) {
          return makeQuery(colName).where(field, op, val);
        },
        orderBy(field: string, dir: 'asc' | 'desc' = 'asc') {
          return makeQuery(colName).orderBy(field, dir);
        },
        limit(n: number) {
          return makeQuery(colName).limit(n);
        },
        async get() {
          return makeQuery(colName).get();
        },
      };
    },
    async runTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T> {
      const tx = {
        get: (target: any) => target.get(),
        set: (ref: any, data: StoreRecord, opts?: { merge?: boolean }) => ref.set(data, opts),
        update: (ref: any, patch: StoreRecord) => ref.update(patch),
        delete: (ref: any) => ref.delete(),
      };
      return fn(tx);
    },
    batch() {
      const ops: Array<() => Promise<void>> = [];
      return {
        set(ref: any, data: StoreRecord, opts?: { merge?: boolean }) {
          ops.push(() => ref.set(data, opts));
        },
        async commit() {
          for (const op of ops) await op();
        },
      };
    },
  };

  const mockAdminAuth = {
    async getUser(uid: string) {
      const u = authUsers.get(uid);
      if (!u) throw new Error(`Auth user ${uid} not found`);
      return { ...u };
    },
  };

  function resetMocks() {
    memStore.clear();
    authUsers.clear();
    idCounter = 1;
  }

  return {
    memStore,
    authUsers,
    getCollectionMap,
    mockAdminDb,
    mockAdminAuth,
    SERVER_TS_SENTINEL,
    resetMocks,
  };
});

vi.mock('../src/firebaseAdmin', () => ({
  DEFAULT_FIRESTORE_DATABASE_ID: 'ai-studio-rxscholar-fc70c43d-facd-4369-8cf1-017b270735b5',
  adminDb: mockAdminDb,
  adminAuth: mockAdminAuth,
  FieldValue: {
    serverTimestamp: () => SERVER_TS_SENTINEL,
  },
  serverTimestamp: () => SERVER_TS_SENTINEL,
}));

vi.mock('firebase-functions/v2/https', () => {
  class HttpsError extends Error {
    code: string;
    details?: unknown;
    constructor(code: string, message: string, details?: unknown) {
      super(message);
      this.code = code;
      this.details = details;
    }
  }
  return {
    HttpsError,
    onCall: (optsOrHandler: any, maybeHandler?: any) => {
      const handler = typeof optsOrHandler === 'function' ? optsOrHandler : maybeHandler;
      return { run: (req: any) => handler(req) };
    },
  };
});

vi.mock('firebase-functions/v2/scheduler', () => ({
  onSchedule: (_opts: any, handler: any) => ({ run: handler }),
}));

vi.mock('firebase-functions/params', () => ({
  defineSecret: (name: string) => ({ name, value: () => process.env[name] || '' }),
}));

import {
  buildPubMedQuery,
  mapSortToNcbiSort,
  resolvePubMedDateWindow,
} from '../src/integrations/pubmed/pubmedSearch';
import {
  normalizeDoi,
  parsePubMedXmlArticles,
  resolveFullTextAvailability,
} from '../src/integrations/pubmed/pubmedParser';
import {
  AdaptivePubMedClient,
  sanitizePubMedErrorMessage,
} from '../src/integrations/pubmed/pubmedClient';
import { checkDuplicatePaper, annotateDuplicateArticles } from '../src/services/researchDeduplication';
import { importPubMedPmidsBatch } from '../src/integrations/pubmed/pubmedImport';
import { acquireTopicLock, releaseTopicLock } from '../src/services/researchJobService';
import { runScheduledPubMedDiscovery } from '../src/services/researchScheduler';
import {
  searchPubMed,
  importPubMedPapers,
} from '../src/functions/pubmedFunctions';
import {
  reviewResearchPaperFn,
  upsertResearchTopicFn,
} from '../src/functions/researchFunctions';

const SAMPLE_PUBMED_XML = `<?xml version="1.0" encoding="UTF-8"?>
<PubmedArticleSet>
  <PubmedArticle>
    <MedlineCitation Status="MEDLINE" Owner="NLM">
      <PMID Version="1">39123456</PMID>
      <Article PubModel="Print-Electronic">
        <Journal>
          <JournalIssue CitedMedium="Internet">
            <PubDate><Year>2025</Year><Month>Feb</Month><Day>14</Day></PubDate>
          </JournalIssue>
          <Title>Nature Reviews Drug Discovery</Title>
        </Journal>
        <ArticleTitle>Targeted lipid nanoparticles for hepatic mRNA delivery</ArticleTitle>
        <Abstract>
          <AbstractText Label="BACKGROUND">Lipid nanoparticles enable nucleic acid therapeutics.</AbstractText>
          <AbstractText Label="RESULTS">Improved hepatic specificity by 3.4-fold in vivo.</AbstractText>
        </Abstract>
        <AuthorList>
          <Author><LastName>Patel</LastName><ForeName>Aarav</ForeName></Author>
          <Author><LastName>Chen</LastName><ForeName>Mei</ForeName></Author>
        </AuthorList>
        <PublicationTypeList>
          <PublicationType>Randomized Controlled Trial</PublicationType>
        </PublicationTypeList>
      </Article>
      <MeshHeadingList>
        <MeshHeading><DescriptorName>Lipid Nanoparticles</DescriptorName></MeshHeading>
        <MeshHeading><DescriptorName>Drug Delivery Systems</DescriptorName></MeshHeading>
      </MeshHeadingList>
      <KeywordList>
        <Keyword>mRNA delivery</Keyword>
      </KeywordList>
    </MedlineCitation>
    <PubmedData>
      <History>
        <PubMedPubDate PubStatus="entrez"><Year>2025</Year><Month>02</Month><Day>15</Day></PubMedPubDate>
      </History>
      <ArticleIdList>
        <ArticleId IdType="pubmed">39123456</ArticleId>
        <ArticleId IdType="doi">10.1038/nrd-2025-0012</ArticleId>
        <ArticleId IdType="pmc">PMC10987654</ArticleId>
      </ArticleIdList>
    </PubmedData>
  </PubmedArticle>
  <PubmedArticle>
    <MedlineCitation Status="PubMed-not-MEDLINE" Owner="NLM">
      <PMID Version="1">39123999</PMID>
      <Article PubModel="Print">
        <Journal>
          <JournalIssue><PubDate><Year>2024</Year></PubDate></JournalIssue>
          <ISOAbbreviation>Eur J Pharm Sci</ISOAbbreviation>
        </Journal>
        <ArticleTitle>CYP3A4 inhibition kinetics without PMC open access</ArticleTitle>
        <Abstract>
          <AbstractText>Abstract exists, yet no PMC identifier or verified linkout is present.</AbstractText>
        </Abstract>
        <AuthorList />
      </Article>
    </MedlineCitation>
    <PubmedData>
      <ArticleIdList>
        <ArticleId IdType="pubmed">39123999</ArticleId>
        <ArticleId IdType="doi">https://doi.org/10.1016/j.ejps.2024.106999</ArticleId>
      </ArticleIdList>
    </PubmedData>
  </PubmedArticle>
</PubmedArticleSet>`;

describe('RxScholar Phase 2 — PubMed / NCBI Research Integration', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetMocks();
    process.env.INTEGRATION_VAULT_SECRET = 'phase2-test-secret-32-chars-minimum-ok';
    delete process.env.NCBI_API_KEY;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  function seedAdmin(uid: string, role: 'SUPER_ADMIN' | 'ADMIN', permissions: Record<string, boolean>) {
    authUsers.set(uid, {
      uid,
      email: `${uid}@rxscholar.edu`,
      displayName: uid,
      disabled: false,
      customClaims: {
        admin: true,
        superAdmin: role === 'SUPER_ADMIN',
        role,
        permissions,
      },
    });
    getCollectionMap('adminProfiles').set(uid, {
      uid,
      email: `${uid}@rxscholar.edu`,
      displayName: uid,
      adminRole: role === 'SUPER_ADMIN' ? 'super_admin' : 'admin',
      permissions,
      status: 'active',
    });
  }

  function makeCallableReq(uid: string | null, data: any) {
    const user = uid ? authUsers.get(uid) : undefined;
    return {
      auth: uid
        ? {
            uid,
            token: {
              email: `${uid}@rxscholar.edu`,
              ...(user?.customClaims || {}),
            },
          }
        : null,
      app: { appId: 'test-app' },
      data,
    };
  }

  it('1. Query builder handles keywords, MeSH category filters, custom dates, and NCBI sorting', () => {
    const query = buildPubMedQuery({
      query: 'semaglutide pharmacokinetics',
      category: 'Pharmacology',
      advancedQuery: 'humans[MeSH Terms]',
    });
    expect(query).toContain('(semaglutide pharmacokinetics)');
    expect(query).toContain('(humans[MeSH Terms])');
    expect(query).toContain('"Pharmacology"[MeSH Terms]');

    const win = resolvePubMedDateWindow('custom', '2025-01-01', '2025-03-15');
    expect(win).toEqual({
      mindate: '2025/01/01',
      maxdate: '2025/03/15',
      datetype: 'pdat',
    });

    expect(mapSortToNcbiSort('best_match')).toBe('relevance');
    expect(mapSortToNcbiSort('most_recent')).toBe('most+recent');
    expect(mapSortToNcbiSort('publication_date')).toBe('pub+date');
  });

  it('2. PubMed XML parser extracts genuine metadata without fabrication and enforces verifiable fullTextAvailability', () => {
    const articles = parsePubMedXmlArticles(SAMPLE_PUBMED_XML);
    expect(articles).toHaveLength(2);

    const openPaper = articles[0];
    expect(openPaper.pmid).toBe('39123456');
    expect(openPaper.pmcId).toBe('PMC10987654');
    expect(openPaper.normalizedDoi).toBe('10.1038/nrd-2025-0012');
    expect(openPaper.authors).toEqual(['Aarav Patel', 'Mei Chen']);
    expect(openPaper.publicationDate).toBe('2025-02-14');
    expect(openPaper.publicationYear).toBe(2025);
    expect(openPaper.receivedAt).toBe('2025-02-15');
    expect(openPaper.meshTerms).toEqual(['Lipid Nanoparticles', 'Drug Delivery Systems']);
    expect(openPaper.articleTypes).toEqual(['Randomized Controlled Trial']);
    expect(openPaper.abstract).toContain('BACKGROUND: Lipid nanoparticles');
    expect(openPaper.fullTextAvailability).toBe('available');
    expect(openPaper.fullTextUrl).toBe('https://pmc.ncbi.nlm.nih.gov/articles/PMC10987654/');

    // Critical requirement: Abstract presence MUST NOT set fullTextAvailability to 'available'
    const abstractOnlyPaper = articles[1];
    expect(abstractOnlyPaper.pmid).toBe('39123999');
    expect(abstractOnlyPaper.authors).toEqual([]); // Not fabricated when empty
    expect(abstractOnlyPaper.pmcId).toBe('');
    expect(abstractOnlyPaper.normalizedDoi).toBe('10.1016/j.ejps.2024.106999');
    expect(abstractOnlyPaper.fullTextAvailability).toBe('restricted');
    expect(abstractOnlyPaper.fullTextUrl).toBe('https://doi.org/10.1016/j.ejps.2024.106999');

    // No PMC and no DOI -> 'unknown'
    expect(resolveFullTextAvailability({ pmcId: '', doi: '' })).toEqual({
      fullTextAvailability: 'unknown',
      fullTextUrl: undefined,
    });
  });

  it('3. Adaptive PubMed client retries 429 rate limits, obeys RPS bounds, and strips API keys from errors', async () => {
    getCollectionMap('integrationConfigs').set('pubmed', {
      id: 'pubmed',
      isEnabled: true,
      publicConfig: {
        endpoint: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils',
        email: 'admin@rxscholar.edu',
        toolName: 'RxScholarTest',
        other: { requestsPerSecond: 10, defaultRetmax: 20, overlapHours: 24 },
      },
      secrets: {},
    });

    const client = new AdaptivePubMedClient();
    const unauthCfg = await client.getRuntimeConfig();
    // Even if configured at 10, without an API key it is clamped to <= 3 req/s
    expect(unauthCfg.requestsPerSecond).toBe(3);

    const authCfg = await client.getRuntimeConfig('SECRET_NCBI_KEY_999');
    expect(authCfg.requestsPerSecond).toBe(10);

    let callAttempts = 0;
    globalThis.fetch = vi.fn(async () => {
      callAttempts += 1;
      if (callAttempts === 1) {
        return new Response('Too Many Requests', { status: 429, headers: { 'retry-after': '0.05' } });
      }
      return new Response(
        JSON.stringify({ esearchresult: { count: '1', retstart: '0', retmax: '10', idlist: ['39123456'] } }),
        { status: 200 }
      );
    }) as any;

    const res = await client.requestJson<any>('esearch.fcgi', { db: 'pubmed', term: 'statins', retmode: 'json' });
    expect(callAttempts).toBe(2);
    expect(res.json.esearchresult.idlist).toEqual(['39123456']);

    const sanitized = sanitizePubMedErrorMessage(
      'GET https://eutils.ncbi.nlm.nih.gov?api_key=SECRET_NCBI_KEY_999&db=pubmed failed',
      'SECRET_NCBI_KEY_999'
    );
    expect(sanitized).not.toContain('SECRET_NCBI_KEY_999');
    expect(sanitized).toContain('[REDACTED]');
  });

  it('4. Deduplication detects duplicates by PMID, normalized DOI, and title+journal, while allowing distinct papers', async () => {
    getCollectionMap('researchPapers').set('pubmed_111', {
      id: 'pubmed_111',
      pmid: '111',
      doi: '10.1000/ABC',
      normalizedDoi: '10.1000/abc',
      title: 'Pharmacokinetics of Extended Release Metformin in Renal Impairment',
      journal: 'Clinical Pharmacokinetics',
    });

    const dupByPmid = await checkDuplicatePaper({
      pmid: '111',
      doi: '',
      title: 'Different Title',
      journal: 'Other',
    });
    expect(dupByPmid).toEqual({ isDuplicate: true, reason: 'pmid', existingPaperId: 'pubmed_111' });

    const dupByDoi = await checkDuplicatePaper({
      pmid: '222',
      doi: 'https://doi.org/10.1000/abc',
      normalizedDoi: normalizeDoi('https://doi.org/10.1000/abc'),
      title: 'Another Title',
      journal: 'Other Journal',
    });
    expect(dupByDoi).toEqual({ isDuplicate: true, reason: 'doi', existingPaperId: 'pubmed_111' });

    const dupByTitleJournal = await checkDuplicatePaper({
      pmid: '333',
      doi: '',
      title: 'Pharmacokinetics of Extended Release Metformin in Renal Impairment',
      journal: 'Clinical Pharmacokinetics',
    });
    expect(dupByTitleJournal).toEqual({
      isDuplicate: true,
      reason: 'title_journal',
      existingPaperId: 'pubmed_111',
    });

    const annotated = await annotateDuplicateArticles([
      {
        pmid: '111',
        doi: '10.1000/abc',
        title: 'Existing',
        abstract: '',
        authors: [],
        journal: 'J',
        publicationDate: '2025-01-01',
        publicationYear: 2025,
        articleTypes: [],
        keywords: [],
        meshTerms: [],
        source: 'pubmed',
        sourceURL: 'https://pubmed.ncbi.nlm.nih.gov/111/',
        fullTextAvailability: 'unknown',
        retrievalStatus: 'partial',
      },
      {
        pmid: '999',
        doi: '10.9999/new',
        title: 'Novel Bispecific Antibody Delivery Formulation',
        abstract: 'Abstract',
        authors: ['A. Researcher'],
        journal: 'Nature Biotechnology',
        publicationDate: '2025-02-01',
        publicationYear: 2025,
        articleTypes: [],
        keywords: [],
        meshTerms: [],
        source: 'pubmed',
        sourceURL: 'https://pubmed.ncbi.nlm.nih.gov/999/',
        fullTextAvailability: 'unknown',
        retrievalStatus: 'retrieved',
      },
    ]);

    expect(annotated[0].alreadyImported).toBe(true);
    expect(annotated[0].duplicateReason).toBe('pmid');
    expect(annotated[1].alreadyImported).toBe(false);
    expect(annotated[1].existingPaperId).toBeNull();
  });

  it('5. Batch import writes to researchPapers, researchUpdates, researchJobs, sourceRegistry, and skips re-imports', async () => {
    const parsedArticles = parsePubMedXmlArticles(SAMPLE_PUBMED_XML);
    const firstSummary = await importPubMedPmidsBatch({
      articles: parsedArticles,
      researchArea: 'Pharmaceutics',
      queryUsed: '(lipid nanoparticles)',
      actorId: 'admin_1',
      defaultPublicationStatus: 'pending_review',
    });

    expect(firstSummary.discovered).toBe(2);
    expect(firstSummary.imported).toBe(2);
    expect(firstSummary.skippedDuplicates).toBe(0);
    expect(getCollectionMap('researchPapers').size).toBe(2);
    expect(getCollectionMap('researchUpdates').size).toBe(2);
    expect(getCollectionMap('sourceRegistry').get('pubmed')?.lastSuccessfulCheck).toBeTruthy();

    const firstJob = getCollectionMap('researchJobs').get(firstSummary.jobId);
    expect(firstJob?.status).toBe('completed');
    expect(firstJob?.papersImported).toBe(2);

    // Re-importing same articles skips all duplicates cleanly
    const secondSummary = await importPubMedPmidsBatch({
      articles: parsedArticles,
      researchArea: 'Pharmaceutics',
      actorId: 'admin_1',
    });
    expect(secondSummary.imported).toBe(0);
    expect(secondSummary.skippedDuplicates).toBe(2);
    expect(getCollectionMap('researchPapers').size).toBe(2);
  });

  it('6. Scheduler enforces incremental topic locks and isolates failed topics without aborting batch', async () => {
    getCollectionMap('researchTopics').set('topic_ok', {
      id: 'topic_ok',
      topicName: 'GLP-1 Pharmacology',
      category: 'Pharmacology',
      keywords: ['semaglutide'],
      searchQuery: 'semaglutide',
      updateFrequency: 'daily',
      isActive: true,
      autoDiscoveryEnabled: true,
      maxResultsPerRun: 10,
      lastSuccessfulImportAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    });
    getCollectionMap('researchTopics').set('topic_locked', {
      id: 'topic_locked',
      topicName: 'Locked Topic',
      category: 'Pharmacology',
      keywords: ['warfarin'],
      searchQuery: 'warfarin',
      updateFrequency: 'daily',
      isActive: true,
      autoDiscoveryEnabled: true,
    });

    // Pre-acquire lock for topic_locked to verify concurrency protection & isolation
    const heldLock = await acquireTopicLock('topic_locked', 'other_worker');
    expect(heldLock).toBe('researchTopic_topic_locked');

    globalThis.fetch = vi.fn(async (url: string | URL) => {
      const u = String(url);
      if (u.includes('esearch.fcgi')) {
        return new Response(
          JSON.stringify({ esearchresult: { count: '2', retstart: '0', retmax: '10', idlist: ['39123456', '39123999'] } }),
          { status: 200 }
        );
      }
      if (u.includes('elink.fcgi')) {
        return new Response(JSON.stringify({ linksets: [] }), { status: 200 });
      }
      if (u.includes('efetch.fcgi')) {
        return new Response(SAMPLE_PUBMED_XML, { status: 200 });
      }
      return new Response('{}', { status: 404 });
    }) as any;

    const batchReport = await runScheduledPubMedDiscovery('daily');
    expect(batchReport.topicsEvaluated).toBe(2);
    expect(batchReport.topicsProcessed).toBe(1);
    expect(batchReport.topicsFailed).toBe(1);
    expect(batchReport.totalImported).toBe(2);
    expect(batchReport.results.find((r) => r.topicId === 'topic_locked')?.status).toBe('failed');
    expect(batchReport.results.find((r) => r.topicId === 'topic_ok')?.status).toBe('completed');

    await releaseTopicLock(heldLock);
  });

  it('7. Security RBAC blocks unauthenticated or unauthorized users and logs admin PubMed actions without leaking keys', async () => {
    seedAdmin('research_admin', 'ADMIN', { manageResearch: true });
    seedAdmin('billing_only_admin', 'ADMIN', { manageMemberships: true, manageResearch: false });

    // Unauthenticated rejected
    await expect(
      (searchPubMed as any).run(makeCallableReq(null, { query: 'aspirin' }))
    ).rejects.toThrow();

    // Admin without manageResearch rejected
    await expect(
      (upsertResearchTopicFn as any).run(
        makeCallableReq('billing_only_admin', {
          topicName: 'Oncology',
          category: 'Pharmacology',
          searchQuery: 'oncology',
          updateFrequency: 'weekly',
        })
      )
    ).rejects.toThrow(/manageResearch/);

    // Authorized research admin can search (paginated), import, review/publish, and inspect audit logs
    globalThis.fetch = vi.fn(async (url: string | URL) => {
      const u = String(url);
      if (u.includes('esearch.fcgi')) {
        return new Response(
          JSON.stringify({ esearchresult: { count: '42', retstart: '20', retmax: '20', idlist: ['39123456'] } }),
          { status: 200 }
        );
      }
      if (u.includes('elink.fcgi')) {
        return new Response(JSON.stringify({ linksets: [] }), { status: 200 });
      }
      return new Response(SAMPLE_PUBMED_XML, { status: 200 });
    }) as any;

    const searchResp = await (searchPubMed as any).run(
      makeCallableReq('research_admin', { query: 'lipid nanoparticles', retstart: 20, retmax: 20 })
    );
    expect(searchResp.success).toBe(true);
    expect(searchResp.totalCount).toBe(42);
    expect(searchResp.retstart).toBe(20);
    expect(searchResp.items.length).toBeGreaterThan(0);

    const importResp = await (importPubMedPapers as any).run(
      makeCallableReq('research_admin', {
        pmids: ['39123456'],
        researchArea: 'Pharmaceutics',
        defaultPublicationStatus: 'pending_review',
      })
    );
    expect(importResp.summary.imported).toBe(1);

    const reviewResp = await (reviewResearchPaperFn as any).run(
      makeCallableReq('research_admin', {
        paperId: 'pubmed_39123456',
        action: 'approve_publish',
      })
    );
    expect(reviewResp.paper.publicationStatus).toBe('published');
    expect(reviewResp.paper.approvedBy).toBe('research_admin');

    const logs = Array.from(getCollectionMap('adminAuditLogs').values());
    expect(logs.some((l) => l.action === 'PUBMED_SEARCH_EXECUTED')).toBe(true);
    expect(logs.some((l) => l.action === 'PUBMED_PAPERS_IMPORTED')).toBe(true);
    expect(logs.some((l) => l.action === 'RESEARCH_PAPER_APPROVE_PUBLISH')).toBe(true);
  });
});
