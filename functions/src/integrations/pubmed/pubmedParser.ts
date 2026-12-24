import { XMLParser } from 'fast-xml-parser';
import type { FullTextAvailability, PubMedArticleRecord } from '../../types';

const pubmedXmlParser = new XMLParser({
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

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  oct: '10',
  nov: '11',
  dec: '12',
};

export function normalizeDoi(doi?: string | null): string {
  if (!doi || typeof doi !== 'string') return '';
  return doi
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .toLowerCase();
}

export function normalizeTitleForMatch(title?: string | null): string {
  if (!title || typeof title !== 'string') return '';
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractXmlText(node: unknown): string {
  if (node === null || node === undefined) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) {
    return node
      .map((item) => extractXmlText(item))
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  if (typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    if (typeof obj['#text'] === 'string' || typeof obj['#text'] === 'number') {
      const baseText = String(obj['#text']);
      const childParts = Object.entries(obj)
        .filter(([k]) => k !== '#text' && !k.startsWith('@_'))
        .map(([, v]) => extractXmlText(v))
        .filter(Boolean);
      return [baseText, ...childParts].join(' ').replace(/\s+/g, ' ').trim();
    }
    return Object.entries(obj)
      .filter(([k]) => !k.startsWith('@_'))
      .map(([, v]) => extractXmlText(v))
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return '';
}

function parsePubDateNode(pubDateNode: any): { publicationDate: string; publicationYear: number } {
  const yearMatch =
    extractXmlText(pubDateNode?.Year) ||
    extractXmlText(pubDateNode?.MedlineDate).match(/\b(19|20)\d{2}\b/)?.[0] ||
    '';
  const publicationYear = Number.parseInt(yearMatch, 10) || 0;
  if (!publicationYear) {
    return { publicationDate: '', publicationYear: 0 };
  }

  const rawMonth = extractXmlText(pubDateNode?.Month);
  let month = '01';
  if (/^\d{1,2}$/.test(rawMonth)) {
    const mNum = Math.min(12, Math.max(1, Number.parseInt(rawMonth, 10)));
    month = String(mNum).padStart(2, '0');
  } else if (rawMonth) {
    month = MONTH_MAP[rawMonth.slice(0, 3).toLowerCase()] || '01';
  }

  const rawDay = extractXmlText(pubDateNode?.Day);
  const day = /^\d{1,2}$/.test(rawDay)
    ? String(Math.min(31, Math.max(1, Number.parseInt(rawDay, 10)))).padStart(2, '0')
    : '01';

  return {
    publicationDate: `${publicationYear}-${month}-${day}`,
    publicationYear,
  };
}

function parseReceivedDate(historyNode: any): string | null {
  const entries = Array.isArray(historyNode?.PubMedPubDate)
    ? historyNode.PubMedPubDate
    : historyNode?.PubMedPubDate
    ? [historyNode.PubMedPubDate]
    : [];
  const preferred =
    entries.find((e: any) => e?.['@_PubStatus'] === 'entrez') ||
    entries.find((e: any) => e?.['@_PubStatus'] === 'pubmed') ||
    entries[0];
  if (!preferred) return null;
  const parsed = parsePubDateNode(preferred);
  return parsed.publicationDate || null;
}

/**
 * Full-text availability must strictly reflect verifiable PMC open-access availability
 * or verified external linkout metadata — NEVER inferred solely from abstract existence.
 */
export function resolveFullTextAvailability(params: {
  pmcId?: string;
  doi?: string;
  hasVerifiedPmcLinkout?: boolean;
}): { fullTextAvailability: FullTextAvailability; fullTextUrl?: string } {
  const cleanPmc = (params.pmcId || '').trim();
  if (cleanPmc && /^PMC\d+$/i.test(cleanPmc)) {
    return {
      fullTextAvailability: 'available',
      fullTextUrl: `https://pmc.ncbi.nlm.nih.gov/articles/${cleanPmc.toUpperCase()}/`,
    };
  }
  if (params.hasVerifiedPmcLinkout) {
    return {
      fullTextAvailability: 'available',
    };
  }
  const cleanDoi = normalizeDoi(params.doi);
  if (cleanDoi) {
    return {
      fullTextAvailability: 'restricted',
      fullTextUrl: `https://doi.org/${cleanDoi}`,
    };
  }
  return {
    fullTextAvailability: 'unknown',
    fullTextUrl: undefined,
  };
}

export function parsePubMedXmlArticles(
  xmlText: string,
  linkoutPmcPmids?: Set<string>
): PubMedArticleRecord[] {
  if (!xmlText || !xmlText.trim()) return [];
  const parsed = pubmedXmlParser.parse(xmlText);
  const rawList = parsed?.PubmedArticleSet?.PubmedArticle;
  const articles = Array.isArray(rawList) ? rawList : rawList ? [rawList] : [];
  const results: PubMedArticleRecord[] = [];

  for (const raw of articles) {
    const medline = raw?.MedlineCitation;
    const article = medline?.Article;
    if (!medline || !article) continue;

    const pmid = extractXmlText(medline.PMID).trim();
    if (!pmid) continue;

    const title = extractXmlText(article.ArticleTitle).replace(/\s+/g, ' ').trim();
    if (!title) continue;

    // Extract structured or plain abstract strictly from NCBI XML
    const abstractNodes = article?.Abstract?.AbstractText;
    let abstract = '';
    if (Array.isArray(abstractNodes)) {
      abstract = abstractNodes
        .map((sec: any) => {
          const label = typeof sec?.['@_Label'] === 'string' ? sec['@_Label'].trim() : '';
          const txt = extractXmlText(sec);
          if (!txt) return '';
          return label ? `${label}: ${txt}` : txt;
        })
        .filter(Boolean)
        .join('\n');
    } else if (abstractNodes) {
      abstract = extractXmlText(abstractNodes);
    }

    // Extract authors
    const rawAuthors = Array.isArray(article?.AuthorList?.Author)
      ? article.AuthorList.Author
      : article?.AuthorList?.Author
      ? [article.AuthorList.Author]
      : [];
    const authors: string[] = rawAuthors
      .map((author: any) => {
        if (author?.CollectiveName) return extractXmlText(author.CollectiveName);
        const last = extractXmlText(author?.LastName);
        const fore = extractXmlText(author?.ForeName || author?.Initials);
        return [fore, last].filter(Boolean).join(' ').trim();
      })
      .filter(Boolean);

    // Journal & Publication Date
    const journal =
      extractXmlText(article?.Journal?.Title) ||
      extractXmlText(article?.Journal?.ISOAbbreviation) ||
      '';
    const { publicationDate, publicationYear } = parsePubDateNode(
      article?.Journal?.JournalIssue?.PubDate
    );
    const receivedAt = parseReceivedDate(raw?.PubmedData?.History);

    // Identifiers
    const rawIds = Array.isArray(raw?.PubmedData?.ArticleIdList?.ArticleId)
      ? raw.PubmedData.ArticleIdList.ArticleId
      : raw?.PubmedData?.ArticleIdList?.ArticleId
      ? [raw.PubmedData.ArticleIdList.ArticleId]
      : [];
    let doi = '';
    let pmcId = '';
    for (const idItem of rawIds) {
      const idType = String(idItem?.['@_IdType'] || '').toLowerCase();
      const val = extractXmlText(idItem).trim();
      if (idType === 'doi' && val) doi = val;
      if (idType === 'pmc' && val) pmcId = val.toUpperCase();
    }
    const normalizedDoi = normalizeDoi(doi);

    // Article types
    const rawPubTypes = Array.isArray(article?.PublicationTypeList?.PublicationType)
      ? article.PublicationTypeList.PublicationType
      : article?.PublicationTypeList?.PublicationType
      ? [article.PublicationTypeList.PublicationType]
      : [];
    const articleTypes: string[] = rawPubTypes.map((pt: any) => extractXmlText(pt)).filter(Boolean);

    // Keywords & MeSH terms
    const rawKeywords = Array.isArray(medline?.KeywordList?.Keyword)
      ? medline.KeywordList.Keyword
      : medline?.KeywordList?.Keyword
      ? [medline.KeywordList.Keyword]
      : [];
    const keywordsOnly: string[] = rawKeywords.map((kw: any) => extractXmlText(kw)).filter(Boolean);

    const rawMesh = Array.isArray(medline?.MeshHeadingList?.MeshHeading)
      ? medline.MeshHeadingList.MeshHeading
      : medline?.MeshHeadingList?.MeshHeading
      ? [medline.MeshHeadingList.MeshHeading]
      : [];
    const meshTerms: string[] = rawMesh
      .map((m: any) => extractXmlText(m?.DescriptorName))
      .filter(Boolean);

    const keywords = Array.from(new Set([...keywordsOnly, ...meshTerms])).slice(0, 20);

    const { fullTextAvailability, fullTextUrl } = resolveFullTextAvailability({
      pmcId,
      doi,
      hasVerifiedPmcLinkout: linkoutPmcPmids?.has(pmid),
    });

    const retrievalStatus =
      title && abstract && journal ? 'retrieved' : title ? 'partial' : 'failed';

    results.push({
      pmid,
      doi,
      normalizedDoi,
      pmcId,
      title,
      abstract,
      authors,
      journal,
      publicationDate,
      publicationYear,
      receivedAt,
      articleTypes,
      keywords,
      meshTerms,
      source: 'pubmed',
      sourceURL: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
      fullTextAvailability,
      fullTextUrl,
      retrievalStatus,
    });
  }

  return results;
}
