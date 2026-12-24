import crypto from 'crypto';
import type {
  PharmaNewsArticle,
  PharmaNewsCategory,
  PharmaNewsEntityTags,
  PharmaNewsIngestionJob,
  PharmaNewsSource,
  PublicationStatus,
  VerificationStatus,
} from '../types/pharmaNews';
import { PharmaNewsRepository } from './pharmaNewsRepository';

const FETCH_TIMEOUT_MS = 12000;

function stripHtml(input: string): string {
  return (input || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractPharmaEntities(text: string): PharmaNewsEntityTags {
  const lower = (text || '').toLowerCase();
  const techs = [
    'nanoparticle',
    'liposome',
    'mRNA',
    'CRISPR',
    'antibody-drug conjugate',
    'ADC',
    'biosimilar',
    'monoclonal antibody',
    'gene therapy',
    'CAR-T',
    'artificial intelligence',
    'formulation',
    'hydrogel',
    'vaccine',
    'biotechnology',
  ].filter((t) => lower.includes(t.toLowerCase()));

  const diseases = [
    'cancer',
    'oncology',
    'diabetes',
    'heart failure',
    'asthma',
    'alzheimer',
    'infection',
    'sepsis',
    'hypertension',
    'tuberculosis',
    'malaria',
    'obesity',
    'renal',
    'autoimmune',
  ].filter((d) => lower.includes(d));

  const orgs = ['FDA', 'EMA', 'WHO', 'MHRA', 'CDSCO', 'ICMR', 'IPC', 'PvPI', 'NPPA', 'ICH', 'NIH'].filter((o) =>
    text.includes(o)
  );

  // Capture capitalized generic/brand drug candidates cautiously only from explicit suffix patterns
  const drugMatches = text.match(
    /\b[A-Z][a-z]{3,}(?:mab|nib|vir|tinib|statin|pril|sartan|olol|prazole|mycin|cillin|cycline|gliptin|gliflozin|glutide|ximab|zumab|umab)\b/g
  );
  const drugs = Array.from(new Set(drugMatches || [])).slice(0, 8);

  return {
    drugs,
    diseases: Array.from(new Set(diseases)).slice(0, 6),
    technologies: Array.from(new Set(techs)).slice(0, 6),
    organizations: Array.from(new Set(orgs)).slice(0, 6),
  };
}

export function categorizePharmaNews(
  title: string,
  summary: string,
  fallback: PharmaNewsCategory
): { category: PharmaNewsCategory; secondary: PharmaNewsCategory[] } {
  const text = `${title} ${summary}`.toLowerCase();
  const secondary: PharmaNewsCategory[] = [];
  let primary: PharmaNewsCategory = fallback;

  if (/\b(recall|lot |batch |contamination|nitrosamine|withdrawal)\b/.test(text)) {
    primary = 'Drug Recalls';
    secondary.push('Drug Safety');
  } else if (/\b(medwatch|safety alert|safety communication|warning|adverse event|boxed warning|contraindication|falsified|substandard)\b/.test(text)) {
    primary = 'Drug Safety';
  } else if (/\b(fda approves|approved|nda |bla |anda |marketing authorisation|drug approval|new drug approval)\b/.test(text)) {
    primary = 'Drug Approvals';
  } else if (/\b(guideline|guidance|regulation|schedule m|cdsco|gmp|glp|gcp|ich |pharmacopoeia|draft guidance|pricing)\b/.test(text)) {
    primary = 'Regulatory Affairs';
  } else if (/\b(clinical trial|phase i|phase ii|phase iii|phase 1|phase 2|phase 3|nct\d+)\b/.test(text)) {
    primary = 'Clinical Trials';
  } else if (/\b(nanoparticle|nanomedicine|liposome|nanocarrier|sln|nlc|drug delivery)\b/.test(text)) {
    primary = 'Nanotechnology';
    secondary.push('Research Updates');
  } else if (/\b(gene therapy|crispr|mrna|biologic|biosimilar|monoclonal|protein|biotech)\b/.test(text)) {
    primary = 'Biotechnology';
  } else if (/\b(discovery|candidate|inhibitor|screen|target|preclinical|ai in drug)\b/.test(text)) {
    primary = 'Drug Discovery';
  }

  return { category: primary, secondary: Array.from(new Set(secondary.filter((c) => c !== primary))) };
}

export interface ParsedFeedItem {
  title: string;
  link: string;
  summary: string;
  publishedAt: string | null;
  author?: string;
}

export function parseRssOrAtomXml(xml: string): ParsedFeedItem[] {
  const items: ParsedFeedItem[] = [];
  if (!xml) return items;

  const extractTag = (block: string, tag: string): string => {
    const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'));
    return m ? stripHtml(m[1]) : '';
  };

  // RSS <item> blocks
  const rssMatches = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  for (const block of rssMatches.slice(0, 15)) {
    const title = extractTag(block, 'title');
    const link = extractTag(block, 'link') || extractTag(block, 'guid');
    const summary =
      extractTag(block, 'description') || extractTag(block, 'content:encoded') || title;
    const pubRaw = extractTag(block, 'pubDate') || extractTag(block, 'dc:date');
    const parsedDate = pubRaw ? Date.parse(pubRaw) : NaN;
    if (title && /^https?:\/\//i.test(link)) {
      items.push({
        title: title.slice(0, 260),
        link,
        summary: summary.slice(0, 600),
        publishedAt: Number.isFinite(parsedDate) ? new Date(parsedDate).toISOString() : null,
      });
    }
  }

  // Atom <entry> blocks
  if (items.length === 0) {
    const atomMatches = xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
    for (const block of atomMatches.slice(0, 15)) {
      const title = extractTag(block, 'title');
      const linkMatch = block.match(/<link[^>]+href=["']([^"']+)["'][^>]*>/i);
      const link = linkMatch ? linkMatch[1].trim() : extractTag(block, 'id');
      const summary = extractTag(block, 'summary') || extractTag(block, 'content') || title;
      const pubRaw = extractTag(block, 'updated') || extractTag(block, 'published');
      const parsedDate = pubRaw ? Date.parse(pubRaw) : NaN;
      if (title && /^https?:\/\//i.test(link)) {
        items.push({
          title: title.slice(0, 260),
          link,
          summary: summary.slice(0, 600),
          publishedAt: Number.isFinite(parsedDate) ? new Date(parsedDate).toISOString() : null,
        });
      }
    }
  }
  return items;
}

function parseOpenFdaDate(raw: unknown): string | null {
  const s = String(raw || '').trim();
  if (/^\d{8}$/.test(s)) {
    return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T00:00:00.000Z`;
  }
  const ts = Date.parse(s);
  return Number.isFinite(ts) ? new Date(ts).toISOString() : null;
}

async function fetchWithTimeout(url: string, retries = 1): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: {
          'User-Agent': 'RxScholar-PharmaNews/1.0 (educational pharmaceutical intelligence platform)',
          Accept: 'application/json, application/xml, text/xml, application/rss+xml, application/atom+xml, */*',
        },
      });
      clearTimeout(timer);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      return res;
    } catch (e) {
      clearTimeout(timer);
      lastErr = e;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

function publicationPolicyStatus(source: PharmaNewsSource): PublicationStatus {
  const settings = PharmaNewsRepository.getState().settings;
  if (settings.requireManualApproval) return 'Pending Review';
  const isOfficial =
    source.sourceClassification === 'Official Regulatory Source' ||
    source.sourceClassification === 'Official Government Source' ||
    source.sourceClassification === 'Official Clinical Trial Registry' ||
    source.sourceClassification === 'Peer-Reviewed Research';
  return settings.autoPublishOfficialSources && isOfficial ? 'Published' : 'Pending Review';
}

function initialVerificationStatus(source: PharmaNewsSource): VerificationStatus {
  if (source.sourceClassification === 'Official Regulatory Source' || source.sourceClassification === 'Official Government Source') {
    return 'Verified from Official Source';
  }
  if (source.sourceClassification === 'Peer-Reviewed Research' || source.sourceClassification === 'Official Clinical Trial Registry') {
    return 'Published Research';
  }
  return 'Awaiting Verification';
}

async function ingestOpenFdaRecalls(source: PharmaNewsSource, jobId: string, retries: number) {
  const url = `${source.endpointUrl}?sort=report_date:desc&limit=8`;
  const res = await fetchWithTimeout(url, retries);
  const data: any = await res.json();
  const rows: any[] = Array.isArray(data?.results) ? data.results : [];
  let created = 0;
  let dup = 0;
  const now = new Date().toISOString();

  for (const r of rows) {
    const recallNum = String(r.recall_number || '').trim();
    const product = stripHtml(String(r.product_description || 'Unnamed pharmaceutical product')).slice(0, 140);
    const firm = r.recalling_firm ? stripHtml(String(r.recalling_firm)) : null;
    const reason = stripHtml(String(r.reason_for_recall || 'Reason not specified by regulator.'));
    const recallClass = r.classification ? String(r.classification) : null;
    const pubDate = parseOpenFdaDate(r.report_date || r.recall_initiation_date);
    const lotRaw = String(r.code_info || '').trim();
    const batches = lotRaw
      ? lotRaw
          .split(/[;,\n]+/)
          .map((x) => x.trim())
          .filter(Boolean)
          .slice(0, 6)
      : [];
    const officialUrl = recallNum
      ? `https://www.accessdata.fda.gov/scripts/ires/index.cfm?Product=${encodeURIComponent(recallNum)}`
      : 'https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts';

    const headline = `FDA ${recallClass || ''} Recall: ${product}`.replace(/\s+/g, ' ').trim();
    const summary = `${firm ? `${firm}. ` : ''}${reason}`.slice(0, 500);
    const severity = recallClass === 'Class I' ? 'critical' : recallClass === 'Class II' ? 'high' : 'normal';
    const pubStatus = publicationPolicyStatus(source);

    const saved = PharmaNewsRepository.upsertArticleFromIngestion({
      headline,
      originalTitle: headline,
      summary,
      sourceId: source.id,
      sourceName: source.name,
      sourceClassification: source.sourceClassification,
      isOfficialGovernment: true,
      isBreaking: recallClass === 'Class I',
      priority: severity,
      category: 'Drug Recalls',
      secondaryCategories: ['Drug Safety'],
      region: 'United States',
      country: 'United States',
      organization: source.organization,
      publishedAt: pubDate,
      updatedAt: null,
      retrievedAt: now,
      originalUrl: officialUrl,
      urlAccessible: true,
      entities: extractPharmaEntities(`${product} ${reason}`),
      verificationStatus: 'Verified from Official Source',
      publicationStatus: pubStatus,
      createdBy: 'ingestion',
      tags: ['FDA', recallClass || 'Recall', 'Drug Safety'].filter(Boolean),
    });

    if (saved.created) created += 1;
    else if (saved.duplicate) dup += 1;

    PharmaNewsRepository.upsertSafetyAlert({
      newsId: saved.article.id,
      alertKind: 'Product Recall',
      severity: recallClass === 'Class I' ? 'critical' : recallClass === 'Class II' ? 'high' : 'moderate',
      drugOrProductName: product,
      brandName: null,
      genericName: null,
      manufacturer: firm,
      batchOrLotNumbers: batches,
      affectedMarket: r.distribution_pattern ? stripHtml(String(r.distribution_pattern)).slice(0, 160) : 'Not specified by source',
      natureOfAlert: `${recallClass || 'Unclassified'} ${String(r.voluntary_mandated || 'Recall')}`.trim(),
      reasonForAlert: reason,
      regulatorySource: source.organization,
      sourceClassification: source.sourceClassification,
      publishedAt: pubDate,
      recommendedAction: r.status ? `Regulator status: ${String(r.status)}. Verify exact recall notice before dispensing or use.` : null,
      officialNotificationUrl: officialUrl,
      recallClass,
      status: String(r.status || 'Active'),
      verificationStatus: 'Verified from Official Source',
      publicationStatus: pubStatus,
      retrievedAt: now,
    });
  }

  PharmaNewsRepository.logProcessing(jobId, source.id, 'ingest', 'info', `Fetched ${rows.length} openFDA recall records (${created} new, ${dup} dup).`);
  return { fetched: rows.length, created, dup };
}

async function ingestOpenFdaApprovals(source: PharmaNewsSource, jobId: string, retries: number) {
  const url = `${source.endpointUrl}?search=submissions.submission_status:AP&limit=8`;
  const res = await fetchWithTimeout(url, retries);
  const data: any = await res.json();
  const rows: any[] = Array.isArray(data?.results) ? data.results : [];
  let created = 0;
  let dup = 0;
  const now = new Date().toISOString();

  for (const r of rows) {
    const appNo = String(r.application_number || '').trim();
    const sponsor = String(r.sponsor_name || 'Unknown sponsor').trim();
    const brand = r.products?.[0]?.brand_name ? String(r.products[0].brand_name) : '';
    const active = Array.isArray(r.products?.[0]?.active_ingredients)
      ? r.products[0].active_ingredients.map((i: any) => i.name).filter(Boolean).join(', ')
      : '';
    const latestSub = Array.isArray(r.submissions)
      ? [...r.submissions].sort((a: any, b: any) => String(b.submission_status_date || '').localeCompare(String(a.submission_status_date || '')))[0]
      : null;
    const pubDate = parseOpenFdaDate(latestSub?.submission_status_date);
    const officialUrl = appNo
      ? `https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=${encodeURIComponent(appNo.replace(/^[A-Z]+/i, ''))}`
      : 'https://www.accessdata.fda.gov/scripts/cder/daf/';

    const labelName = brand || active || appNo || 'FDA Application';
    const headline = `FDA Approval Record (${appNo || 'NDA/ANDA'}): ${labelName}`;
    const summary = `Sponsor: ${sponsor}. Active ingredient(s): ${active || 'Not specified'}. Latest submission action: ${latestSub?.submission_type || 'AP'} ${latestSub?.submission_status || 'Approved'}${latestSub?.submission_class_code_description ? ` (${latestSub.submission_class_code_description})` : ''}.`;
    const pubStatus = publicationPolicyStatus(source);

    const saved = PharmaNewsRepository.upsertArticleFromIngestion({
      headline,
      originalTitle: headline,
      summary,
      sourceId: source.id,
      sourceName: source.name,
      sourceClassification: source.sourceClassification,
      isOfficialGovernment: true,
      isBreaking: false,
      priority: 'normal',
      category: 'Drug Approvals',
      secondaryCategories: ['Regulatory Affairs'],
      region: 'United States',
      country: 'United States',
      organization: source.organization,
      publishedAt: pubDate,
      updatedAt: null,
      retrievedAt: now,
      originalUrl: officialUrl,
      urlAccessible: true,
      entities: extractPharmaEntities(`${labelName} ${active} ${sponsor}`),
      verificationStatus: 'Verified from Official Source',
      publicationStatus: pubStatus,
      createdBy: 'ingestion',
      tags: ['FDA', 'Drug Approval', appNo].filter(Boolean),
    });
    if (saved.created) created += 1;
    else if (saved.duplicate) dup += 1;

    PharmaNewsRepository.upsertRegulatoryUpdate({
      newsId: saved.article.id,
      regulatoryAuthority: source.organization,
      documentTitle: headline,
      documentType: 'Approval / Label Action',
      isDraft: false,
      publishedAt: pubDate,
      effectiveDate: pubDate,
      jurisdiction: 'United States',
      shortExplanation: summary,
      whoMayBeAffected: 'Prescribers, pharmacists, and patients using this product.',
      originalDocumentUrl: officialUrl,
      supersededReference: null,
      verificationStatus: 'Verified from Official Source',
      publicationStatus: pubStatus,
      retrievedAt: now,
    });
  }

  PharmaNewsRepository.logProcessing(jobId, source.id, 'ingest', 'info', `Fetched ${rows.length} openFDA approval records (${created} new, ${dup} dup).`);
  return { fetched: rows.length, created, dup };
}

async function ingestClinicalTrials(source: PharmaNewsSource, jobId: string, retries: number) {
  const query = encodeURIComponent('cancer OR diabetes OR nanoparticle OR vaccine OR biotechnology');
  const url = `${source.endpointUrl}?query.term=${query}&sort=LastUpdatePostDate:desc&pageSize=8&format=json`;
  const res = await fetchWithTimeout(url, retries);
  const data: any = await res.json();
  const studies: any[] = Array.isArray(data?.studies) ? data.studies : [];
  let created = 0;
  let dup = 0;
  const now = new Date().toISOString();

  for (const s of studies) {
    const p = s?.protocolSection || {};
    const nct = String(p?.identificationModule?.nctId || '').trim();
    if (!nct) continue;
    const title = String(p?.identificationModule?.briefTitle || p?.identificationModule?.officialTitle || nct).trim();
    const sponsor = p?.sponsorCollaboratorsModule?.leadSponsor?.name ? String(p.sponsorCollaboratorsModule.leadSponsor.name) : null;
    const phases: string[] = Array.isArray(p?.designModule?.phases) ? p.designModule.phases : [];
    const phase = phases.length > 0 ? phases.join(', ') : 'Not Applicable / Unspecified';
    const condition = (p?.conditionsModule?.conditions || []).slice(0, 3).join(', ') || 'Not specified';
    const intervention = (p?.armsInterventionsModule?.interventions || []).slice(0, 3).map((i: any) => i.name).filter(Boolean).join(', ') || 'Not specified';
    const recStatus = String(p?.statusModule?.overallStatus || 'UNKNOWN');
    const lastUpd = p?.statusModule?.lastUpdatePostDateStruct?.date
      ? parseOpenFdaDate(p.statusModule.lastUpdatePostDateStruct.date)
      : null;
    const country = (p?.contactsLocationsModule?.locations || [])[0]?.country || 'Global / Multi-site';
    const hasResults = Boolean(s?.hasResults);
    const officialUrl = `https://clinicaltrials.gov/study/${encodeURIComponent(nct)}`;

    const evidenceStage = hasResults
      ? 'Preliminary / Posted Results'
      : recStatus.toUpperCase() === 'COMPLETED'
      ? 'Completed (Awaiting Results)'
      : 'Registry Entry / Recruiting';

    const summary = `Registry status: ${recStatus} (${evidenceStage}). Phase: ${phase}. Condition: ${condition}. Intervention: ${intervention}. Sponsor: ${sponsor || 'Not specified'}. Note: Registration or recruitment does not imply efficacy or approval.`;
    const pubStatus = publicationPolicyStatus(source);

    const saved = PharmaNewsRepository.upsertArticleFromIngestion({
      headline: `${nct}: ${title.slice(0, 180)}`,
      originalTitle: title,
      summary,
      sourceId: source.id,
      sourceName: source.name,
      sourceClassification: 'Official Clinical Trial Registry',
      isOfficialGovernment: true,
      isBreaking: false,
      priority: 'normal',
      category: 'Clinical Trials',
      secondaryCategories: ['Research Updates'],
      region: country.toLowerCase().includes('india') ? 'India' : 'Global',
      country,
      organization: sponsor || source.organization,
      publishedAt: lastUpd,
      updatedAt: lastUpd,
      retrievedAt: now,
      originalUrl: officialUrl,
      urlAccessible: true,
      trialId: nct,
      entities: extractPharmaEntities(`${title} ${condition} ${intervention}`),
      verificationStatus: 'Published Research',
      publicationStatus: pubStatus,
      createdBy: 'ingestion',
      tags: ['Clinical Trial', nct, recStatus],
    });
    if (saved.created) created += 1;
    else if (saved.duplicate) dup += 1;

    PharmaNewsRepository.upsertClinicalTrial({
      newsId: saved.article.id,
      trialIdentifier: nct,
      title,
      sponsor,
      phase,
      condition,
      intervention,
      recruitmentStatus: recStatus,
      hasResults,
      evidenceStage,
      country,
      lastUpdatedAt: lastUpd,
      officialRegistryUrl: officialUrl,
      summary,
      publicationStatus: pubStatus,
      retrievedAt: now,
    });
  }

  PharmaNewsRepository.logProcessing(jobId, source.id, 'ingest', 'info', `Fetched ${studies.length} ClinicalTrials.gov records (${created} new, ${dup} dup).`);
  return { fetched: studies.length, created, dup };
}

async function ingestEuropePmc(source: PharmaNewsSource, jobId: string, retries: number) {
  const query = encodeURIComponent('(nanomedicine OR "drug delivery" OR pharmacovigilance OR "drug discovery") AND HAS_ABSTRACT:y');
  const url = `${source.endpointUrl}?query=${query}&format=json&pageSize=8&sort_date=y`;
  const res = await fetchWithTimeout(url, retries);
  const data: any = await res.json();
  const rows: any[] = Array.isArray(data?.resultList?.result) ? data.resultList.result : [];
  let created = 0;
  let dup = 0;
  const now = new Date().toISOString();

  for (const r of rows) {
    const title = stripHtml(String(r.title || ''));
    if (!title) continue;
    const pmid = r.pmid ? String(r.pmid) : undefined;
    const doi = r.doi ? String(r.doi) : undefined;
    const officialUrl = doi
      ? `https://doi.org/${doi}`
      : pmid
      ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
      : `https://europepmc.org/article/MED/${r.id || ''}`;
    const abstract = stripHtml(String(r.abstractText || r.journalTitle || title)).slice(0, 480);
    const pubDate = r.firstPublicationDate ? parseOpenFdaDate(r.firstPublicationDate) : null;
    const { category, secondary } = categorizePharmaNews(title, abstract, source.defaultCategory);

    const saved = PharmaNewsRepository.upsertArticleFromIngestion({
      headline: title.slice(0, 220),
      originalTitle: title,
      summary: `${r.journalTitle ? `[${r.journalTitle}] ` : ''}${abstract}`,
      sourceId: source.id,
      sourceName: source.name,
      sourceClassification: 'Peer-Reviewed Research',
      isOfficialGovernment: false,
      isBreaking: false,
      priority: 'normal',
      category,
      secondaryCategories: secondary,
      region: 'Global',
      country: 'Global',
      organization: r.journalTitle || 'Europe PMC',
      publishedAt: pubDate,
      updatedAt: null,
      retrievedAt: now,
      originalUrl: officialUrl,
      urlAccessible: true,
      author: r.authorString ? String(r.authorString).slice(0, 120) : undefined,
      doi,
      pmid,
      entities: extractPharmaEntities(`${title} ${abstract}`),
      verificationStatus: 'Published Research',
      publicationStatus: publicationPolicyStatus(source),
      createdBy: 'ingestion',
      tags: ['Peer-Reviewed', pmid ? `PMID:${pmid}` : 'Europe PMC'],
    });
    if (saved.created) created += 1;
    else if (saved.duplicate) dup += 1;
  }

  PharmaNewsRepository.logProcessing(jobId, source.id, 'ingest', 'info', `Fetched ${rows.length} Europe PMC articles (${created} new, ${dup} dup).`);
  return { fetched: rows.length, created, dup };
}

async function ingestOpenAlex(source: PharmaNewsSource, jobId: string, retries: number) {
  const url = `${source.endpointUrl}?search=pharmaceutical%20drug%20discovery&sort=publication_date:desc&per-page=6`;
  const res = await fetchWithTimeout(url, retries);
  const data: any = await res.json();
  const rows: any[] = Array.isArray(data?.results) ? data.results : [];
  let created = 0;
  let dup = 0;
  const now = new Date().toISOString();

  for (const r of rows) {
    const title = stripHtml(String(r.display_name || r.title || ''));
    if (!title) continue;
    const doi = r.doi ? String(r.doi).replace(/^https?:\/\/doi\.org\//i, '') : undefined;
    const link = String(r.doi || r.id || '').trim();
    if (!/^https?:\/\//i.test(link)) continue;
    const journal = r.primary_location?.source?.display_name || 'OpenAlex Indexed Journal';
    const pubDate = r.publication_date ? parseOpenFdaDate(r.publication_date) : null;
    const { category, secondary } = categorizePharmaNews(title, journal, source.defaultCategory);

    const saved = PharmaNewsRepository.upsertArticleFromIngestion({
      headline: title.slice(0, 220),
      originalTitle: title,
      summary: `Peer-reviewed publication indexed by OpenAlex (${journal}). Original metadata & full text available at source link.`,
      sourceId: source.id,
      sourceName: source.name,
      sourceClassification: 'Peer-Reviewed Research',
      isOfficialGovernment: false,
      isBreaking: false,
      priority: 'normal',
      category,
      secondaryCategories: secondary,
      region: 'Global',
      country: 'Global',
      organization: journal,
      publishedAt: pubDate,
      updatedAt: null,
      retrievedAt: now,
      originalUrl: link,
      doi,
      entities: extractPharmaEntities(title),
      verificationStatus: 'Published Research',
      publicationStatus: publicationPolicyStatus(source),
      createdBy: 'ingestion',
      tags: ['OpenAlex', 'Drug Discovery'],
    });
    if (saved.created) created += 1;
    else if (saved.duplicate) dup += 1;
  }

  PharmaNewsRepository.logProcessing(jobId, source.id, 'ingest', 'info', `Fetched ${rows.length} OpenAlex records (${created} new, ${dup} dup).`);
  return { fetched: rows.length, created, dup };
}

async function ingestCrossref(source: PharmaNewsSource, jobId: string, retries: number) {
  const url = `${source.endpointUrl}?query=nanomedicine+pharmaceutical+formulation&rows=6&sort=published&order=desc`;
  const res = await fetchWithTimeout(url, retries);
  const data: any = await res.json();
  const rows: any[] = Array.isArray(data?.message?.items) ? data.message.items : [];
  let created = 0;
  let dup = 0;
  const now = new Date().toISOString();

  for (const r of rows) {
    const title = stripHtml(String(Array.isArray(r.title) ? r.title[0] : r.title || ''));
    const doi = r.DOI ? String(r.DOI) : undefined;
    const link = doi ? `https://doi.org/${doi}` : String(r.URL || '');
    if (!title || !/^https?:\/\//i.test(link)) continue;
    const journal = Array.isArray(r['container-title']) ? String(r['container-title'][0] || 'Crossref') : 'Crossref';
    const dp = r.published?.['date-parts']?.[0];
    const pubDate = Array.isArray(dp) && dp[0]
      ? `${dp[0]}-${String(dp[1] || 1).padStart(2, '0')}-${String(dp[2] || 1).padStart(2, '0')}T00:00:00.000Z`
      : null;
    const { category, secondary } = categorizePharmaNews(title, journal, source.defaultCategory);

    const saved = PharmaNewsRepository.upsertArticleFromIngestion({
      headline: title.slice(0, 220),
      originalTitle: title,
      summary: `DOI bibliographic record from Crossref (${journal}). Follow the original DOI link to inspect full article details.`,
      sourceId: source.id,
      sourceName: source.name,
      sourceClassification: 'Peer-Reviewed Research',
      isOfficialGovernment: false,
      isBreaking: false,
      priority: 'normal',
      category,
      secondaryCategories: secondary,
      region: 'Global',
      country: 'Global',
      organization: journal,
      publishedAt: pubDate,
      updatedAt: null,
      retrievedAt: now,
      originalUrl: link,
      doi,
      entities: extractPharmaEntities(title),
      verificationStatus: 'Published Research',
      publicationStatus: publicationPolicyStatus(source),
      createdBy: 'ingestion',
      tags: ['Crossref', 'DOI'],
    });
    if (saved.created) created += 1;
    else if (saved.duplicate) dup += 1;
  }

  PharmaNewsRepository.logProcessing(jobId, source.id, 'ingest', 'info', `Fetched ${rows.length} Crossref records (${created} new, ${dup} dup).`);
  return { fetched: rows.length, created, dup };
}

async function ingestRssSource(source: PharmaNewsSource, jobId: string, retries: number) {
  const res = await fetchWithTimeout(source.endpointUrl, retries);
  const xml = await res.text();
  const items = parseRssOrAtomXml(xml).slice(0, 8);
  let created = 0;
  let dup = 0;
  const now = new Date().toISOString();

  for (const item of items) {
    const { category, secondary } = categorizePharmaNews(item.title, item.summary, source.defaultCategory);
    const isCritical = /\b(recall|warning|urgent|safety alert|class i|counterfeit|falsified|withdrawal)\b/i.test(
      `${item.title} ${item.summary}`
    );
    const isDraft = /\bdraft\b/i.test(item.title);
    const pubStatus = publicationPolicyStatus(source);
    const verStatus = initialVerificationStatus(source);

    const saved = PharmaNewsRepository.upsertArticleFromIngestion({
      headline: item.title,
      originalTitle: item.title,
      summary: item.summary,
      sourceId: source.id,
      sourceName: source.name,
      sourceClassification: source.sourceClassification,
      isOfficialGovernment:
        source.sourceClassification === 'Official Government Source' ||
        source.sourceClassification === 'Official Regulatory Source',
      isBreaking: isCritical,
      priority: isCritical ? 'high' : 'normal',
      category,
      secondaryCategories: secondary,
      region: source.region,
      country: source.country,
      organization: source.organization,
      publishedAt: item.publishedAt,
      updatedAt: null,
      retrievedAt: now,
      originalUrl: item.link,
      urlAccessible: true,
      entities: extractPharmaEntities(`${item.title} ${item.summary}`),
      verificationStatus: verStatus,
      publicationStatus: pubStatus,
      createdBy: 'ingestion',
      tags: [source.region, source.organization.split(' ')[0], isDraft ? 'Draft' : 'Feed'].filter(Boolean),
    });
    if (saved.created) created += 1;
    else if (saved.duplicate) dup += 1;

    if (category === 'Regulatory Affairs' || category === 'Government Notifications') {
      PharmaNewsRepository.upsertRegulatoryUpdate({
        newsId: saved.article.id,
        regulatoryAuthority: source.organization,
        documentTitle: item.title,
        documentType: isDraft ? 'Draft Guidance' : 'Notice / Circular',
        isDraft,
        publishedAt: item.publishedAt,
        effectiveDate: null,
        jurisdiction: source.country,
        shortExplanation: item.summary,
        whoMayBeAffected: 'Check original official regulatory notification for scope.',
        originalDocumentUrl: item.link,
        supersededReference: null,
        verificationStatus: verStatus,
        publicationStatus: pubStatus,
        retrievedAt: now,
      });
    } else if (category === 'Drug Safety' || category === 'Drug Recalls') {
      PharmaNewsRepository.upsertSafetyAlert({
        newsId: saved.article.id,
        alertKind: category === 'Drug Recalls' ? 'Product Recall' : 'Safety Communication',
        severity: isCritical ? 'high' : 'moderate',
        drugOrProductName: item.title.slice(0, 120),
        brandName: null,
        genericName: null,
        manufacturer: null,
        batchOrLotNumbers: [],
        affectedMarket: source.country,
        natureOfAlert: category === 'Drug Recalls' ? 'Recall Notice (verify official link)' : 'Precautionary Safety Communication',
        reasonForAlert: item.summary,
        regulatorySource: source.organization,
        sourceClassification: source.sourceClassification,
        publishedAt: item.publishedAt,
        recommendedAction: 'Consult the official notification link for exact regulator instructions.',
        officialNotificationUrl: item.link,
        recallClass: null,
        status: 'Published by Source',
        verificationStatus: verStatus,
        publicationStatus: pubStatus,
        retrievedAt: now,
      });
    }
  }

  PharmaNewsRepository.logProcessing(jobId, source.id, 'ingest', 'info', `Parsed ${items.length} RSS/Atom items (${created} new, ${dup} dup).`);
  return { fetched: items.length, created, dup };
}

export const PharmaNewsIngestionService = {
  async runIngestion(params: {
    sourceIds?: string[];
    triggeredBy: string;
    retryCount?: number;
  }): Promise<PharmaNewsIngestionJob> {
    const state = PharmaNewsRepository.getState();
    const retries = Math.min(3, Math.max(0, state.settings.maxRetriesPerSource || 1));
    const targets = state.sources.filter((s) => {
      if (params.sourceIds && params.sourceIds.length > 0) return params.sourceIds.includes(s.id);
      return s.enabled && s.liveSupported;
    });

    const job: PharmaNewsIngestionJob = {
      id: `pnjob_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      startedAt: new Date().toISOString(),
      completedAt: null,
      triggeredBy: params.triggeredBy,
      sourceIds: targets.map((t) => t.id),
      status: 'running',
      fetchedCount: 0,
      createdCount: 0,
      duplicateCount: 0,
      errorCount: 0,
      retryCount: params.retryCount || 0,
      errors: [],
    };
    PharmaNewsRepository.saveIngestionJob(job);

    for (const source of targets) {
      if (!source.liveSupported || source.adapterKey === 'manual') {
        PharmaNewsRepository.updateSourceHealth(source.id, 'skipped', 'Manual-only source (no public API/RSS).', 0);
        continue;
      }
      try {
        let stats = { fetched: 0, created: 0, dup: 0 };
        if (source.adapterKey === 'openfda_recalls') stats = await ingestOpenFdaRecalls(source, job.id, retries);
        else if (source.adapterKey === 'openfda_approvals') stats = await ingestOpenFdaApprovals(source, job.id, retries);
        else if (source.adapterKey === 'clinicaltrials_v2') stats = await ingestClinicalTrials(source, job.id, retries);
        else if (source.adapterKey === 'europepmc') stats = await ingestEuropePmc(source, job.id, retries);
        else if (source.adapterKey === 'openalex') stats = await ingestOpenAlex(source, job.id, retries);
        else if (source.adapterKey === 'crossref') stats = await ingestCrossref(source, job.id, retries);
        else if (source.adapterKey === 'rss_generic') stats = await ingestRssSource(source, job.id, retries);

        job.fetchedCount += stats.fetched;
        job.createdCount += stats.created;
        job.duplicateCount += stats.dup;
        PharmaNewsRepository.updateSourceHealth(source.id, 'ok', null, stats.fetched);
      } catch (e: any) {
        const msg = e?.name === 'AbortError' ? 'Request timed out (12s)' : e?.message || 'Unknown source error';
        job.errorCount += 1;
        job.errors.push({ sourceId: source.id, sourceName: source.name, message: msg });
        PharmaNewsRepository.updateSourceHealth(source.id, 'error', msg, 0);
        PharmaNewsRepository.logProcessing(job.id, source.id, 'ingest', 'error', msg);
      }
    }

    job.completedAt = new Date().toISOString();
    job.status =
      job.errorCount === 0
        ? 'completed'
        : job.fetchedCount > 0
        ? 'partial'
        : 'failed';
    PharmaNewsRepository.saveIngestionJob(job);
    return job;
  },
};
