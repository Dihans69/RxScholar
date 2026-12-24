import { describe, expect, it } from 'vitest';
import {
  deduplicatePapers,
  normalizeDoi,
  normalizeTitle,
} from '../../src/server/literatureSearchService';
import { computePRISMACounts } from '../../src/server/literatureRepository';
import {
  paperToWritingReference,
  serializeToEndNoteXml,
} from '../../src/services/literatureCenterService';
import {
  formatBibliographyEntry,
  parseBibtexContent,
  parseRisContent,
  serializeToBibtex,
  serializeToRis,
} from '../../src/utils/citationFormatter';
import type {
  LiteraturePaperRecord,
  LiteratureReviewProject,
} from '../../src/types/literatureCenter';
import type { CitationStyleKey } from '../../src/types/writingStudioTypes';

function makePaper(overrides: Partial<LiteraturePaperRecord>): LiteraturePaperRecord {
  const title = overrides.title || 'Liposomal doxorubicin cardiotoxicity evaluation';
  return {
    id: overrides.id || 'p1',
    title,
    normalizedTitle: normalizeTitle(title),
    authors: overrides.authors || ['Sharma A', 'Patel R'],
    affiliations: [],
    abstract: overrides.abstract || 'Randomized study evaluating cardiac safety.',
    journal: overrides.journal || 'International Journal of Pharmaceutics',
    publicationDate: overrides.publicationDate || '2024-05-01',
    publicationYear: overrides.publicationYear ?? 2024,
    volume: overrides.volume || '650',
    issue: overrides.issue || '2',
    pages: overrides.pages || '123-135',
    publicationType: ['Journal Article'],
    meshTerms: [],
    keywords: ['liposome', 'doxorubicin'],
    doi: overrides.doi,
    pmid: overrides.pmid,
    pmcId: overrides.pmcId,
    citationCount: overrides.citationCount ?? 12,
    isOpenAccess: overrides.isOpenAccess ?? false,
    oaStatus: overrides.oaStatus || 'abstract-available',
    oaLocations: [],
    sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/12345678/',
    sources: overrides.sources || ['pubmed'],
    sourceUrls: {},
    fieldProvenance: {},
    retrievedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Literature Center: Normalization & Deduplication', () => {
  it('normalizes DOIs and titles accurately', () => {
    expect(normalizeDoi('https://doi.org/10.1038/S41586-020-2649-2.')).toBe('10.1038/s41586-020-2649-2');
    expect(normalizeDoi('DOI: 10.1016/j.ijpharm.2024.123456 ')).toBe('10.1016/j.ijpharm.2024.123456');
    expect(normalizeTitle('A Study of Metformin: Phase III!')).toBe('a study of metformin phase iii');
  });

  it('merges exact DOI matches and preserves merged provenance', () => {
    const a = makePaper({ id: 'p1', doi: '10.1000/abc', pmid: '11111', sources: ['pubmed'], abstract: '' });
    const b = makePaper({
      id: 'p2',
      doi: 'https://doi.org/10.1000/ABC',
      sources: ['openalex'],
      abstract: 'Longer abstract from OpenAlex.',
      citationCount: 42,
    });
    const out = deduplicatePapers([a, b]);
    expect(out.duplicates).toHaveLength(1);
    expect(out.unified).toHaveLength(1);
    expect(out.unified[0].sources).toEqual(expect.arrayContaining(['pubmed', 'openalex']));
    expect(out.unified[0].abstract).toBe('Longer abstract from OpenAlex.');
    expect(out.unified[0].pmid).toBe('11111');
  });

  it('merges exact PMID and PMCID matches', () => {
    const a = makePaper({ id: 'p1', pmid: '22222', pmcId: 'PMC99999', sources: ['pubmed'] });
    const b = makePaper({ id: 'p2', pmid: '22222', sources: ['europepmc'], isOpenAccess: true });
    const c = makePaper({ id: 'p3', pmcId: 'PMC99999', sources: ['pmc'] });
    const out = deduplicatePapers([a, b, c]);
    expect(out.unified).toHaveLength(1);
    expect(out.duplicates).toHaveLength(2);
    expect(out.unified[0].isOpenAccess).toBe(true);
  });

  it('keeps identical titles from different authors and years separate', () => {
    const a = makePaper({ id: 'p1', title: 'Editorial', authors: ['Smith J'], publicationYear: 2021 });
    const b = makePaper({ id: 'p2', title: 'Editorial', authors: ['Jones K'], publicationYear: 2024 });
    const out = deduplicatePapers([a, b]);
    expect(out.unified).toHaveLength(2);
    expect(out.duplicates).toHaveLength(0);
  });

  it('merges same normalized title + first author surname + year', () => {
    const a = makePaper({ id: 'p1', title: 'Semaglutide Renal Outcomes', authors: ['Perkovic V', 'Tuttle K'], publicationYear: 2024 });
    const b = makePaper({ id: 'p2', title: 'Semaglutide Renal Outcomes.', authors: ['Perkovic, V.'], publicationYear: 2024, sources: ['crossref'] });
    const out = deduplicatePapers([a, b]);
    expect(out.unified).toHaveLength(1);
    expect(out.duplicates).toHaveLength(1);
  });
});

describe('Literature Center: PRISMA Flow Accounting', () => {
  it('computes exact PRISMA counts from actual screening and eligibility states', () => {
    const project: LiteratureReviewProject = {
      id: 'rev1',
      userId: 'u1',
      title: 'GLP-1 RA Review',
      topic: 'GLP-1',
      researchQuestion: 'Renal benefits?',
      objectives: '',
      researchArea: 'Pharmacology',
      reviewType: 'Systematic Review',
      dateRange: '2020-2025',
      inclusionCriteria: 'RCT',
      exclusionCriteria: 'Animal',
      searchStrategy: 'PubMed',
      selectedDatabases: ['pubmed'],
      multiReviewerEnabled: false,
      customColumns: [],
      recordsRemovedDuplicates: 3,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
      records: [
        {
          id: 'r1', paperId: 'p1', paperTitle: 'Study 1', authors: ['A'], year: 2024, journal: 'J1', sourceDatabase: 'pubmed',
          screeningStatus: 'exclude', exclusionReason: 'Animal study', reviewerDecisions: [], hasConflict: false,
          fullTextRetrieved: false, fullTextStatus: 'not-sought', fullTextExclusionReason: '',
          extraction: { objective: '', methodology: '', sampleSize: '', materials: '', mainFindings: '', limitations: '', researchGap: '', relevance: '', customFields: {} },
          reviewerNotes: '',
        },
        {
          id: 'r2', paperId: 'p2', paperTitle: 'Study 2', authors: ['B'], year: 2024, journal: 'J1', sourceDatabase: 'pubmed',
          screeningStatus: 'include', exclusionReason: '', reviewerDecisions: [], hasConflict: false,
          fullTextRetrieved: false, fullTextStatus: 'not-retrieved', fullTextExclusionReason: '',
          extraction: { objective: '', methodology: '', sampleSize: '', materials: '', mainFindings: '', limitations: '', researchGap: '', relevance: '', customFields: {} },
          reviewerNotes: '',
        },
        {
          id: 'r3', paperId: 'p3', paperTitle: 'Study 3', authors: ['C'], year: 2023, journal: 'J2', sourceDatabase: 'europepmc',
          screeningStatus: 'include', exclusionReason: '', reviewerDecisions: [], hasConflict: false,
          fullTextRetrieved: true, fullTextStatus: 'excluded', fullTextExclusionReason: 'Wrong endpoint',
          extraction: { objective: '', methodology: '', sampleSize: '', materials: '', mainFindings: '', limitations: '', researchGap: '', relevance: '', customFields: {} },
          reviewerNotes: '',
        },
        {
          id: 'r4', paperId: 'p4', paperTitle: 'Study 4', authors: ['D'], year: 2024, journal: 'J2', sourceDatabase: 'europepmc',
          screeningStatus: 'include', exclusionReason: '', reviewerDecisions: [], hasConflict: false,
          fullTextRetrieved: true, fullTextStatus: 'included', fullTextExclusionReason: '',
          extraction: { objective: '', methodology: '', sampleSize: '', materials: '', mainFindings: '', limitations: '', researchGap: '', relevance: '', customFields: {} },
          reviewerNotes: '',
        },
      ],
    };

    const prisma = computePRISMACounts(project);
    expect(prisma.recordsIdentified).toBe(7); // 4 + 3 duplicates
    expect(prisma.duplicatesRemoved).toBe(3);
    expect(prisma.recordsScreened).toBe(4);
    expect(prisma.recordsExcludedTitleAbstract).toBe(1);
    expect(prisma.reportsSoughtForRetrieval).toBe(3);
    expect(prisma.reportsNotRetrieved).toBe(1);
    expect(prisma.reportsAssessedEligibility).toBe(2);
    expect(prisma.reportsExcludedFullText).toBe(1);
    expect(prisma.exclusionReasonsBreakdown).toEqual({ 'Wrong endpoint': 1 });
    expect(prisma.studiesIncluded).toBe(1);
  });
});

describe('Literature Center: Citations & Reference Serialization', () => {
  const samplePaper = makePaper({
    id: 'cite1',
    title: 'Pharmacokinetics of Extended-Release Metformin',
    authors: ['Patel A', 'Kumar S'],
    journal: 'Journal of Controlled Release',
    publicationYear: 2024,
    volume: '365',
    issue: '1',
    pages: '100-112',
    doi: '10.1016/j.jconrel.2024.01.001',
    pmid: '38000001',
  });

  it('formats bibliography entries across all 10 required styles', () => {
    const ref = paperToWritingReference(samplePaper, 'u1');
    const styles: CitationStyleKey[] = [
      'Vancouver', 'APA7', 'Harvard', 'MLA', 'Chicago', 'IEEE', 'AMA', 'Nature', 'ACS', 'NLM',
    ];
    for (const style of styles) {
      const formatted = formatBibliographyEntry(ref, 1, style);
      expect(formatted).toContain('Metformin');
      expect(formatted).toContain('2024');
    }
  });

  it('round-trips RIS, BibTeX, and EndNote XML cleanly', () => {
    const ref = paperToWritingReference(samplePaper, 'u1');
    const ris = serializeToRis([ref]);
    const parsedRis = parseRisContent(ris);
    expect(parsedRis).toHaveLength(1);
    expect(parsedRis[0].doi).toBe('10.1016/j.jconrel.2024.01.001');

    const bib = serializeToBibtex([ref]);
    const parsedBib = parseBibtexContent(bib);
    expect(parsedBib).toHaveLength(1);
    expect(parsedBib[0].title).toContain('Metformin');

    const endnote = serializeToEndNoteXml([ref]);
    expect(endnote).toContain('<xml>');
    expect(endnote).toContain('<electronic-resource-num>10.1016/j.jconrel.2024.01.001</electronic-resource-num>');
  });
});
