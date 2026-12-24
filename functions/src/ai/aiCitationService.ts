import { AIGroundingCitation } from '../types';

export interface SourcePaperInput {
  id?: string;
  paperId?: string;
  pmid?: string;
  doi?: string;
  title: string;
  abstract?: string;
  authors?: string[];
  journal?: string;
  publicationDate?: string;
  publicationYear?: number;
  sourceURL?: string;
  fullTextAvailability?: 'available' | 'restricted' | 'unknown' | string;
  fullTextUrl?: string;
  verificationStatus?: string;
  keywords?: string[];
  meshTerms?: string[];
}

export function buildCitationsFromPapers(
  papers: SourcePaperInput[],
  claimedPmids?: string[]
): AIGroundingCitation[] {
  const allowedByPmid = new Map<string, SourcePaperInput>();
  for (const p of papers) {
    if (p.pmid) allowedByPmid.set(String(p.pmid).trim(), p);
  }

  const selectedPapers =
    Array.isArray(claimedPmids) && claimedPmids.length > 0
      ? claimedPmids
          .map((pmid) => allowedByPmid.get(String(pmid).trim()))
          .filter((p): p is SourcePaperInput => Boolean(p))
      : papers;

  const finalList = selectedPapers.length > 0 ? selectedPapers : papers;

  return finalList.map((p) => {
    const evidenceType: AIGroundingCitation['evidenceType'] =
      p.fullTextAvailability === 'available' && p.fullTextUrl
        ? 'full_text'
        : p.abstract && p.abstract.trim().length > 20
        ? 'abstract_only'
        : 'metadata_only';

    return {
      paperId: p.paperId || p.id || (p.pmid ? `pubmed_${p.pmid}` : undefined),
      pmid: p.pmid || undefined,
      doi: p.doi || undefined,
      title: p.title,
      journal: p.journal || undefined,
      publicationYear: p.publicationYear,
      sourceUrl: p.sourceURL || (p.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/` : undefined),
      verificationStatus: p.verificationStatus || 'Unverified',
      evidenceType,
    };
  });
}

/**
 * Strictly audits AI-returned citations/PMIDs/DOIs against the verified input papers.
 * Prevents hallucinated PMIDs, DOIs, or fabricated source attribution from ever entering stored content.
 */
export function verifyAndSanitizeCitations(
  aiReturnedCitations: unknown,
  sourcePapers: SourcePaperInput[]
): {
  verifiedCitations: AIGroundingCitation[];
  rejectedCount: number;
  warnings: string[];
  sourceBasis: 'abstract_only_backed' | 'paper_backed' | 'educational_synthesis';
} {
  if (sourcePapers.length === 0) {
    return {
      verifiedCitations: [],
      rejectedCount: Array.isArray(aiReturnedCitations) ? aiReturnedCitations.length : 0,
      warnings: ['No primary PubMed/DOI research papers were supplied; generated as structured educational synthesis only.'],
      sourceBasis: 'educational_synthesis',
    };
  }

  const byPmid = new Map<string, SourcePaperInput>();
  const byDoi = new Map<string, SourcePaperInput>();
  const byPaperId = new Map<string, SourcePaperInput>();

  for (const p of sourcePapers) {
    if (p.pmid) byPmid.set(String(p.pmid).trim(), p);
    if (p.doi) byDoi.set(String(p.doi).trim().toLowerCase(), p);
    const pid = p.paperId || p.id;
    if (pid) byPaperId.set(String(pid).trim(), p);
  }

  const warnings: string[] = [];
  let rejectedCount = 0;
  const matchedMap = new Map<string, AIGroundingCitation>();

  if (Array.isArray(aiReturnedCitations)) {
    for (const raw of aiReturnedCitations) {
      if (!raw || typeof raw !== 'object') {
        rejectedCount += 1;
        continue;
      }
      const item = raw as Record<string, unknown>;
      const pmid = typeof item.pmid === 'string' ? item.pmid.trim() : '';
      const doi = typeof item.doi === 'string' ? item.doi.trim().toLowerCase() : '';
      const paperId = typeof item.paperId === 'string' ? item.paperId.trim() : '';

      const match =
        (pmid && byPmid.get(pmid)) ||
        (doi && byDoi.get(doi)) ||
        (paperId && byPaperId.get(paperId)) ||
        null;

      if (!match) {
        rejectedCount += 1;
        warnings.push(
          `Rejected unverified citation not present in input source set (pmid=${pmid || 'none'}, doi=${doi || 'none'}).`
        );
        continue;
      }

      const key = match.paperId || match.id || match.pmid || match.doi || match.title;
      const baseCitation = buildCitationsFromPapers([match])[0];
      matchedMap.set(key, {
        ...baseCitation,
        citedClaim: typeof item.citedClaim === 'string' ? item.citedClaim.slice(0, 300) : undefined,
      });
    }
  }

  // Always anchor to verified input papers if AI omitted structured citation list
  if (matchedMap.size === 0) {
    for (const base of buildCitationsFromPapers(sourcePapers)) {
      const key = base.paperId || base.pmid || base.doi || base.title;
      matchedMap.set(key, base);
    }
  }

  const verifiedCitations = Array.from(matchedMap.values());
  const allFullText = sourcePapers.every((p) => p.fullTextAvailability === 'available' && Boolean(p.fullTextUrl));

  return {
    verifiedCitations,
    rejectedCount,
    warnings,
    sourceBasis: allFullText ? 'paper_backed' : 'abstract_only_backed',
  };
}

export function determinePaperSourceBasis(paper: SourcePaperInput): {
  sourceBasis: 'abstract_only' | 'full_text_verified' | 'metadata_only';
  depthNote: string;
} {
  if (paper.fullTextAvailability === 'available' && paper.fullTextUrl) {
    return {
      sourceBasis: 'full_text_verified',
      depthNote: 'Analysis grounded in available PubMed metadata, abstract, and verified PMC full-text reference.',
    };
  }
  if (paper.abstract && paper.abstract.trim().length > 25) {
    return {
      sourceBasis: 'abstract_only',
      depthNote:
        'Abstract-only analysis: Full-text article is restricted or unavailable via public E-utilities. Quantitative details not in the abstract are explicitly omitted rather than inferred.',
    };
  }
  return {
    sourceBasis: 'metadata_only',
    depthNote:
      'Metadata-only record: Abstract text is unavailable in the source record. Analysis is strictly limited to bibliographic metadata.',
  };
}
