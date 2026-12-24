import { adminDb } from '../firebaseAdmin';
import { normalizeDoi, normalizeTitleForMatch } from '../integrations/pubmed/pubmedParser';
import type { PubMedArticleRecord } from '../types';

export interface DuplicateMatchResult {
  isDuplicate: boolean;
  reason: 'pmid' | 'doi' | 'title_journal' | null;
  existingPaperId: string | null;
}

export async function checkDuplicatePaper(
  candidate: Pick<PubMedArticleRecord, 'pmid' | 'doi' | 'normalizedDoi' | 'title' | 'journal'>,
  inBatchSeen?: {
    pmids: Map<string, string>;
    dois: Map<string, string>;
    titleJournals: Map<string, string>;
  }
): Promise<DuplicateMatchResult> {
  const cleanPmid = String(candidate.pmid || '').trim();
  const cleanDoi = candidate.normalizedDoi || normalizeDoi(candidate.doi);
  const normTitle = normalizeTitleForMatch(candidate.title);
  const normJournal = normalizeTitleForMatch(candidate.journal);
  const titleJournalKey = normTitle.length >= 12 && normJournal.length >= 3 ? `${normTitle}::${normJournal}` : '';

  // 0. Check within current batch first
  if (inBatchSeen) {
    if (cleanPmid && inBatchSeen.pmids.has(cleanPmid)) {
      return {
        isDuplicate: true,
        reason: 'pmid',
        existingPaperId: inBatchSeen.pmids.get(cleanPmid) || null,
      };
    }
    if (cleanDoi && inBatchSeen.dois.has(cleanDoi)) {
      return {
        isDuplicate: true,
        reason: 'doi',
        existingPaperId: inBatchSeen.dois.get(cleanDoi) || null,
      };
    }
    if (titleJournalKey && inBatchSeen.titleJournals.has(titleJournalKey)) {
      return {
        isDuplicate: true,
        reason: 'title_journal',
        existingPaperId: inBatchSeen.titleJournals.get(titleJournalKey) || null,
      };
    }
  }

  // 1. Primary check: PMID
  if (cleanPmid) {
    const pmidSnap = await adminDb
      .collection('researchPapers')
      .where('pmid', '==', cleanPmid)
      .limit(1)
      .get();
    if (!pmidSnap.empty) {
      return {
        isDuplicate: true,
        reason: 'pmid',
        existingPaperId: pmidSnap.docs[0].id,
      };
    }
  }

  // 2. Secondary check: Normalized DOI (check both normalizedDoi and raw doi for legacy records)
  if (cleanDoi) {
    const normDoiSnap = await adminDb
      .collection('researchPapers')
      .where('normalizedDoi', '==', cleanDoi)
      .limit(1)
      .get();
    if (!normDoiSnap.empty) {
      return {
        isDuplicate: true,
        reason: 'doi',
        existingPaperId: normDoiSnap.docs[0].id,
      };
    }
    const rawDoiSnap = await adminDb
      .collection('researchPapers')
      .where('doi', '==', cleanDoi)
      .limit(1)
      .get();
    if (!rawDoiSnap.empty) {
      return {
        isDuplicate: true,
        reason: 'doi',
        existingPaperId: rawDoiSnap.docs[0].id,
      };
    }
  }

  // 3. Fallback check: Careful validated normalized title + journal
  if (titleJournalKey) {
    const titleCandidates = await adminDb
      .collection('researchPapers')
      .where('title', '==', candidate.title.trim())
      .limit(5)
      .get();
    for (const docSnap of titleCandidates.docs) {
      const data = docSnap.data();
      if (
        normalizeTitleForMatch(data.title) === normTitle &&
        normalizeTitleForMatch(data.journal) === normJournal
      ) {
        return {
          isDuplicate: true,
          reason: 'title_journal',
          existingPaperId: docSnap.id,
        };
      }
    }
  }

  return {
    isDuplicate: false,
    reason: null,
    existingPaperId: null,
  };
}

export async function annotateDuplicateArticles(
  articles: PubMedArticleRecord[]
): Promise<PubMedArticleRecord[]> {
  if (articles.length === 0) return [];

  const pmids = Array.from(new Set(articles.map((a) => a.pmid).filter(Boolean)));
  const dois = Array.from(
    new Set(articles.map((a) => a.normalizedDoi || normalizeDoi(a.doi)).filter(Boolean))
  );

  const pmidToId = new Map<string, string>();
  const doiToId = new Map<string, string>();

  // Firestore 'in' queries allow up to 30 values per query
  for (let i = 0; i < pmids.length; i += 30) {
    const chunk = pmids.slice(i, i + 30);
    const snap = await adminDb.collection('researchPapers').where('pmid', 'in', chunk).get();
    for (const d of snap.docs) {
      const pmidVal = String(d.data().pmid || '').trim();
      if (pmidVal) pmidToId.set(pmidVal, d.id);
    }
  }

  for (let i = 0; i < dois.length; i += 30) {
    const chunk = dois.slice(i, i + 30);
    const snap = await adminDb.collection('researchPapers').where('normalizedDoi', 'in', chunk).get();
    for (const d of snap.docs) {
      const doiVal = normalizeDoi(d.data().normalizedDoi || d.data().doi);
      if (doiVal) doiToId.set(doiVal, d.id);
    }
  }

  return articles.map((article) => {
    const existingByPmid = article.pmid ? pmidToId.get(article.pmid) : undefined;
    if (existingByPmid) {
      return {
        ...article,
        alreadyImported: true,
        existingPaperId: existingByPmid,
        duplicateReason: 'pmid' as const,
      };
    }
    const cleanDoi = article.normalizedDoi || normalizeDoi(article.doi);
    const existingByDoi = cleanDoi ? doiToId.get(cleanDoi) : undefined;
    if (existingByDoi) {
      return {
        ...article,
        alreadyImported: true,
        existingPaperId: existingByDoi,
        duplicateReason: 'doi' as const,
      };
    }
    return {
      ...article,
      alreadyImported: false,
      existingPaperId: null,
      duplicateReason: null,
    };
  });
}
