import { pubmedClient } from './pubmedClient';
import { parsePubMedXmlArticles } from './pubmedParser';
import type { PubMedArticleRecord } from '../../types';

export interface ESummaryMeta {
  pmid: string;
  pubDate?: string;
  epubDate?: string;
  pmcId?: string;
  hasFullTextPmc?: boolean;
}

export async function fetchPubMedSummaries(pmids: string[]): Promise<Record<string, ESummaryMeta>> {
  const cleanPmids = Array.from(new Set(pmids.map((id) => String(id).trim()).filter(Boolean))).slice(0, 100);
  if (cleanPmids.length === 0) return {};

  const { json } = await pubmedClient.requestJson<any>('esummary.fcgi', {
    db: 'pubmed',
    id: cleanPmids.join(','),
    retmode: 'json',
  });

  const result = json?.result || {};
  const map: Record<string, ESummaryMeta> = {};

  for (const pmid of cleanPmids) {
    const entry = result[pmid];
    if (!entry || typeof entry !== 'object') continue;
    const articleIds = Array.isArray(entry.articleids) ? entry.articleids : [];
    const pmcEntry = articleIds.find((a: any) => String(a?.idtype || '').toLowerCase() === 'pmc');
    const pmcId = pmcEntry?.value ? String(pmcEntry.value).toUpperCase() : undefined;
    map[pmid] = {
      pmid,
      pubDate: typeof entry.pubdate === 'string' ? entry.pubdate : undefined,
      epubDate: typeof entry.epubdate === 'string' ? entry.epubdate : undefined,
      pmcId,
      hasFullTextPmc: Boolean(pmcId && /^PMC\d+$/i.test(pmcId)),
    };
  }

  return map;
}

/**
 * ELink: retrieve PMC full-text linkouts or related PubMed citations
 */
export async function fetchPmcLinkoutPmids(pmids: string[]): Promise<Set<string>> {
  const cleanPmids = Array.from(new Set(pmids.map((id) => String(id).trim()).filter(Boolean))).slice(0, 100);
  const matched = new Set<string>();
  if (cleanPmids.length === 0) return matched;

  try {
    const { json } = await pubmedClient.requestJson<any>('elink.fcgi', {
      dbfrom: 'pubmed',
      db: 'pmc',
      id: cleanPmids.join(','),
      retmode: 'json',
    });
    const linksets = Array.isArray(json?.linksets) ? json.linksets : [];
    for (const ls of linksets) {
      const ids = Array.isArray(ls?.ids) ? ls.ids : [];
      const linksetdbs = Array.isArray(ls?.linksetdbs) ? ls.linksetdbs : [];
      const hasPmcLink = linksetdbs.some(
        (dbItem: any) =>
          String(dbItem?.dbto || '').toLowerCase() === 'pmc' &&
          Array.isArray(dbItem?.links) &&
          dbItem.links.length > 0
      );
      if (hasPmcLink && ids.length > 0) {
        for (const id of ids) {
          matched.add(String(id).trim());
        }
      }
    }
  } catch {
    // Non-fatal: PMC presence in EFetch XML ArticleIdList remains authoritative
  }
  return matched;
}

export async function fetchRelatedPubMedIds(pmid: string, limit = 8): Promise<string[]> {
  const cleanPmid = String(pmid || '').trim();
  if (!cleanPmid) return [];

  const { json } = await pubmedClient.requestJson<any>('elink.fcgi', {
    dbfrom: 'pubmed',
    db: 'pubmed',
    linkname: 'pubmed_pubmed',
    id: cleanPmid,
    retmode: 'json',
  });

  const linksets = Array.isArray(json?.linksets) ? json.linksets : [];
  const related: string[] = [];
  for (const ls of linksets) {
    const dbs = Array.isArray(ls?.linksetdbs) ? ls.linksetdbs : [];
    for (const dbItem of dbs) {
      const links = Array.isArray(dbItem?.links) ? dbItem.links : [];
      for (const linkId of links) {
        const strId = String(linkId).trim();
        if (strId && strId !== cleanPmid && !related.includes(strId)) {
          related.push(strId);
          if (related.length >= limit) return related;
        }
      }
    }
  }
  return related;
}

export async function fetchPubMedArticlesByPmids(
  pmids: string[],
  options?: { verifyPmcLinkouts?: boolean }
): Promise<PubMedArticleRecord[]> {
  const cleanPmids = Array.from(new Set(pmids.map((id) => String(id).trim()).filter(Boolean)));
  if (cleanPmids.length === 0) return [];

  const linkoutPmcPmids = options?.verifyPmcLinkouts
    ? await fetchPmcLinkoutPmids(cleanPmids)
    : new Set<string>();

  const chunks: string[][] = [];
  for (let i = 0; i < cleanPmids.length; i += 25) {
    chunks.push(cleanPmids.slice(i, i + 25));
  }

  const allArticles: PubMedArticleRecord[] = [];
  for (const chunk of chunks) {
    const { text } = await pubmedClient.requestText(
      'efetch.fcgi',
      {
        db: 'pubmed',
        id: chunk.join(','),
        retmode: 'xml',
      },
      { timeoutMs: 25000 }
    );
    const parsed = parsePubMedXmlArticles(text, linkoutPmcPmids);
    allArticles.push(...parsed);
  }

  // Preserve requested PMID order
  const byPmid = new Map(allArticles.map((a) => [a.pmid, a]));
  return cleanPmids.map((id) => byPmid.get(id)).filter((item): item is PubMedArticleRecord => Boolean(item));
}
