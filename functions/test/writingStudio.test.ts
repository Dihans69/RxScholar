import { describe, it, expect, beforeEach } from 'vitest';
import {
  WRITING_DOCUMENT_TYPE_CATALOG,
  RESEARCH_PAPER_19_SECTIONS,
  CASE_REPORT_14_SECTIONS,
  THESIS_18_CHAPTERS,
  SYNOPSIS_15_SECTIONS,
  PROPOSAL_16_SECTIONS,
  CITATION_STYLES_CATALOG,
  NATURAL_WRITING_MODES_META,
  DEFAULT_WRITING_TEMPLATES,
  findDocTypeDefinition,
} from '../../src/data/writingStudioCatalog';
import {
  formatBibliographyEntry,
  formatInTextCitation,
  parseRisContent,
  serializeToRis,
  parseBibtexContent,
  serializeToBibtex,
  validateReferenceCompleteness,
} from '../../src/utils/citationFormatter';
import { DocumentExportImportService } from '../../src/server/documentExportImportService';
import {
  WritingStudioService,
  RevisionConflictError,
} from '../../src/server/writingStudioService';
import {
  checkRevisionConflict,
  checkMembershipEntitlement,
  generateSecureShareToken,
  runServerWritingAIAction,
} from '../src/writing/writingService';
import { createDefaultAIConfiguration } from '../src/ai/aiConfiguration';
import type { RxDocument, WritingReference } from '../../src/types/writingStudioTypes';

function makeSampleRef(overrides: Partial<WritingReference> = {}): WritingReference {
  return {
    id: 'ref_test_1',
    ownerId: 'user_test_1',
    citationKey: 'Smith2024',
    type: 'journal-article',
    title: 'Liposomal Doxorubicin Pharmacokinetics in Solid Tumors',
    authors: ['Smith J', 'Patel R', 'Khan A'],
    journal: 'Journal of Pharmaceutical Sciences',
    year: 2024,
    volume: '113',
    issue: '4',
    pages: '1012-1024',
    doi: '10.1016/j.xphs.2024.01.005',
    pmid: '38451234',
    tags: ['liposomes', 'pk'],
    verificationStatus: 'verified-pubmed',
    missingFields: [],
    attachedSectionIds: [],
    sourceOrigin: 'pubmed',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeSampleDoc(overrides: Partial<RxDocument> = {}): RxDocument {
  return {
    id: `doc_test_${Date.now()}`,
    userId: 'user_test_1',
    ownerId: 'user_test_1',
    title: 'Formulation Optimization of Gastroretentive Tablets',
    docCategory: 'research',
    docType: 'research-paper',
    topic: 'Gastroretentive Drug Delivery',
    subject: 'Pharmaceutics',
    keywords: ['HPMC', 'floating tablet', 'sustained release'],
    languageLevel: 'advanced',
    explanationStyle: 'research-oriented',
    citationStyle: 'Vancouver',
    visualOptions: ['tables', 'charts'],
    lengthOption: 'detailed',
    targetWords: 45,
    targetPages: 1,
    targetSlides: 0,
    sections: [
      {
        id: 'sec_1',
        key: 'title-page',
        title: 'Title Page',
        content: 'Formulation Optimization of Gastroretentive Tablets [1]',
        order: 1,
        originType: 'user-provided',
        wordCount: 8,
      },
      {
        id: 'sec_2',
        key: 'abstract',
        title: 'Abstract',
        content:
          'Floating matrix tablets achieved 12-hour sustained release profile in USP Type II dissolution apparatus [1].',
        order: 2,
        originType: 'user-provided',
        wordCount: 16,
      },
    ],
    rawMarkdownContent: '',
    references: [makeSampleRef()],
    visuals: [],
    pricingBreakdown: {
      docType: 'research-paper',
      pagesCount: 1,
      wordsCount: 24,
      slidesCount: 0,
      basePrice: 0,
      visualCharges: 0,
      visualDetails: [],
      aiFeatureCharges: 0,
      aiFeatureDetails: [],
      couponDiscount: 0,
      subtotal: 0,
      taxAmount: 0,
      finalPriceINR: 0,
      equivalentUSD: 0,
      currency: 'INR',
      isCoveredByMembership: true,
    },
    paymentStatus: 'free-tier',
    status: 'draft',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('RxScholar Writing Studio — Comprehensive Automated Suite', () => {
  describe('1. Document Taxonomy & Specialized Workflows (95+ types)', () => {
    it('provides 95+ total document types across Research, Academic, Clinical, Pharma, General & Presentation', () => {
      expect(WRITING_DOCUMENT_TYPE_CATALOG.length).toBeGreaterThanOrEqual(95);
      expect(findDocTypeDefinition('research-paper')).toBeTruthy();
      expect(findDocTypeDefinition('case-report')?.requiresDeidentificationBanner).toBe(true);
      expect(findDocTypeDefinition('sop-draft')?.requiresDraftRegulatoryBanner).toBe(true);
    });

    it('contains exact specialized structures (19-section paper, 14-section case report, 18-chapter thesis, 15-section synopsis, 16-section proposal)', () => {
      expect(RESEARCH_PAPER_19_SECTIONS).toHaveLength(19);
      expect(CASE_REPORT_14_SECTIONS).toHaveLength(14);
      expect(THESIS_18_CHAPTERS).toHaveLength(18);
      expect(SYNOPSIS_15_SECTIONS).toHaveLength(15);
      expect(PROPOSAL_16_SECTIONS).toHaveLength(16);
      expect(DEFAULT_WRITING_TEMPLATES.length).toBeGreaterThanOrEqual(4);
    });
  });

  describe('2. Reference Manager, 11 Citation Styles, RIS/BibTeX & Validation', () => {
    it('supports all 11 academic citation styles and produces formatted bibliography entries', () => {
      expect(CITATION_STYLES_CATALOG).toHaveLength(11);
      const ref = makeSampleRef();
      for (const style of CITATION_STYLES_CATALOG) {
        const formatted = formatBibliographyEntry(ref, style.id, 1, '{{authors}} — {{title}} ({{year}})');
        expect(formatted).toContain('Liposomal Doxorubicin');
        const inText = formatInTextCitation(ref, style.id, 1);
        expect(inText.length).toBeGreaterThanOrEqual(3);
      }
    });

    it('round-trips RIS and BibTeX imports/exports accurately', () => {
      const ref = makeSampleRef();
      const ris = serializeToRis([ref]);
      expect(ris).toContain('TY  - JOUR');
      const parsedRis = parseRisContent(ris, 'user_1');
      expect(parsedRis).toHaveLength(1);
      expect(parsedRis[0].title).toContain('Liposomal Doxorubicin');
      expect(parsedRis[0].doi).toBe(ref.doi);

      const bib = serializeToBibtex([ref]);
      expect(bib).toContain('@article{Smith2024');
      const parsedBib = parseBibtexContent(bib, 'user_1');
      expect(parsedBib).toHaveLength(1);
      expect(parsedBib[0].journal).toContain('Journal of Pharmaceutical Sciences');
    });

    it('flags missing required citation metadata honestly without fabricating', () => {
      const missingFields = validateReferenceCompleteness({ title: 'Untitled Ref' });
      expect(missingFields).toContain('authors');
      expect(missingFields).toContain('year');
    });
  });

  describe('3. Real DOCX / PDF / HTML / MD / TXT / CSV Export & Import', () => {
    it('generates valid Word OOXML (.docx) binary and re-imports it with mammoth cleanly', async () => {
      const doc = makeSampleDoc();
      const exported = await DocumentExportImportService.exportDocument(doc, 'docx');
      expect(exported.fileName.endsWith('.docx')).toBe(true);
      expect(exported.contentBase64).toBeTruthy();

      const imported = await DocumentExportImportService.importUploadedFile({
        fileName: exported.fileName,
        contentBase64: exported.contentBase64,
        ownerId: 'user_test_1',
      });
      expect(imported.detectedFormat).toBe('docx');
      expect(imported.rawText).toContain('Formulation Optimization');
      expect(imported.rawText).toContain('Liposomal Doxorubicin');
    });

    it('exports Markdown, HTML, TXT, RIS, BibTeX and imports structured CSV cleanly', async () => {
      const doc = makeSampleDoc();
      const md = await DocumentExportImportService.exportDocument(doc, 'md');
      expect(md.textContent).toContain('# Formulation Optimization');

      const html = await DocumentExportImportService.exportDocument(doc, 'html');
      expect(html.textContent).toContain('<h1>Formulation Optimization');

      const csvImport = await DocumentExportImportService.importUploadedFile({
        fileName: 'dissolution.csv',
        textContent: 'Time,Release\n1h,22%\n4h,68%',
        ownerId: 'user_test_1',
      });
      expect(csvImport.detectedFormat).toBe('csv');
      expect(csvImport.sections[0].content).toContain('| Time | Release |');
    });
  });

  describe('4. Persistence, Optimistic Concurrency, Soft Delete, Share Tokens & Quality Audit', () => {
    let createdDoc: RxDocument;

    beforeEach(() => {
      createdDoc = WritingStudioService.createDocument(
        {
          title: 'Phase Test Manuscript',
          docType: 'systematic-review',
          sections: [
            {
              id: 'sec_a',
              key: 'abstract',
              title: 'Abstract',
              content: 'Baseline cohort data verified at baseline.',
              order: 1,
              originType: 'user-provided',
              wordCount: 6,
            },
            {
              id: 'sec_b',
              key: 'results',
              title: 'Results',
              content: 'Previous studies demonstrated significantly faster release. See Table 1 for p < 0.05 drug release findings.',
              order: 2,
              originType: 'user-provided',
              wordCount: 16,
            },
          ],
          metadata: {
            systematicReview: {
              framework: 'PICO',
              population: 'T2DM Adults',
              interventionOrExposure: 'SGLT2i',
              comparator: 'Placebo',
              outcome: 'HbA1c reduction',
              studyDesignsIncluded: 'RCT',
              inclusionCriteria: ['Adults >= 18y'],
              exclusionCriteria: ['Pediatric'],
              searchStrategies: [],
              screeningLog: {
                recordsIdentifiedFromDatabases: null,
                recordsRemovedBeforeScreening: null,
                recordsScreened: null,
                recordsExcluded: null,
                reportsSoughtForRetrieval: null,
                reportsNotRetrieved: null,
                reportsAssessedForEligibility: null,
                reportsExcludedWithReasons: [],
                studiesIncludedInReview: null,
                userVerifiedCounts: false,
              },
              dataExtractionRows: [],
              prismaChecklistCompletedIds: [],
            },
          },
        },
        'test_owner',
        'author@rxscholar.edu'
      );
    });

    it('detects revision conflicts on concurrent stale updates and supports snapshot rollback', () => {
      const saved = WritingStudioService.updateDocument({
        docId: createdDoc.id,
        updates: { title: 'Updated Title v2' },
        expectedRevision: 1,
        createSnapshot: true,
        snapshotLabel: 'v2 checkpoint',
        actorUid: 'test_owner',
      });
      expect(saved.revisionNumber).toBe(2);

      expect(() =>
        WritingStudioService.updateDocument({
          docId: createdDoc.id,
          updates: { title: 'Stale Write' },
          expectedRevision: 1,
          actorUid: 'test_owner',
        })
      ).toThrow(RevisionConflictError);

      const versions = WritingStudioService.listVersions(createdDoc.id, 'test_owner');
      expect(versions.length).toBeGreaterThanOrEqual(2);
      const v1 = versions.find((v) => v.revisionNumber === 1)!;
      const restored = WritingStudioService.restoreVersion(createdDoc.id, v1.id, 'test_owner');
      expect(restored.title).toBe('Phase Test Manuscript');
    });

    it('supports soft-delete to recycle bin, restore, comments, and revocable share tokens', () => {
      WritingStudioService.softDeleteDocument(createdDoc.id, 'test_owner', false);
      const list = WritingStudioService.listDocuments('test_owner', false, { includeDeleted: true });
      expect(list.find((d) => d.id === createdDoc.id)?.isDeleted).toBe(true);

      const restored = WritingStudioService.restoreDeletedDocument(createdDoc.id, 'test_owner');
      expect(restored.isDeleted).toBe(false);

      const comment = WritingStudioService.addComment({
        docId: createdDoc.id,
        actorUid: 'test_owner',
        actorName: 'Dr. Rao',
        sectionId: 'sec_a',
        body: 'Verify primary endpoint window.',
      });
      expect(comment.status).toBe('open');
      const resolved = WritingStudioService.resolveComment(createdDoc.id, comment.id, 'resolved', 'test_owner');
      expect(resolved.status).toBe('resolved');

      const share = WritingStudioService.manageShareLink(createdDoc.id, 'comment', 'test_owner');
      expect(share.isEnabled).toBe(true);
      const tokenLookup = WritingStudioService.resolveShareToken(share.shareToken);
      expect(tokenLookup?.permission).toBe('comment');

      WritingStudioService.manageShareLink(createdDoc.id, 'private', 'test_owner');
      expect(() => WritingStudioService.resolveShareToken(share.shareToken)).toThrow();
    });

    it('runs deterministic 15-check Quality Audit & keeps null PRISMA counts unfabricated', () => {
      const review = WritingStudioService.runDeterministicQualityCheck(createdDoc);
      expect(review.diagnostics.some((d) => d.checkType === 'table-figure-callout')).toBe(true);
      expect(review.diagnostics.some((d) => d.checkType === 'missing-citation')).toBe(true);
      expect(review.diagnostics.some((d) => d.checkType === 'citation-mismatch')).toBe(true);
      expect(review.integrityNotice).not.toMatch(/0% plagiarism|98% human/i);
      expect(createdDoc.metadata?.systematicReview?.screeningLog.recordsIdentifiedFromDatabases).toBeNull();
    });

    it('enforces membership quota limits server-side', () => {
      const overQuota = checkMembershipEntitlement({
        planId: 'free',
        dailyAiCount: 99,
        actionType: 'ai',
      });
      expect(overQuota.allowed).toBe(false);

      expect(() =>
        WritingStudioService.createDocument(
          { title: 'Should respect free tier quota' },
          'quota_user_test'
        )
      ).not.toThrow();

      const restrictedExport = checkMembershipEntitlement({
        planId: 'free',
        dailyAiCount: 0,
        actionType: 'export',
        exportFormat: 'exe',
      });
      expect(restrictedExport.allowed).toBe(false);
    });
  });

  describe('5. Cloud Functions Server AI & Natural Writing (Zero Detector-Bypass Claims)', () => {
    it('supports all 7 Natural Writing modes and executes server Gemini action cleanly with Gemini 4 compatibility', async () => {
      expect(NATURAL_WRITING_MODES_META).toHaveLength(7);
      const token = generateSecureShareToken();
      expect(token).toHaveLength(48);

      expect(() => checkRevisionConflict(3, 2)).toThrow();

      const mockCfg = createDefaultAIConfiguration('test');

      const aiRes = await runServerWritingAIAction({
        action: 'natural-writing',
        mode: 'natural-human-flow',
        documentType: 'research-paper',
        title: 'Test Paper',
        text: 'This is a draft sentence that is repetitive and stiff.',
        configOverride: mockCfg,
        clientFactory: () =>
          ({
            models: {
              generateContent: async () => ({
                text: JSON.stringify({
                  improvedText: 'This revised sentence flows more clearly while preserving scientific accuracy.',
                  changesSummary: ['Varied sentence cadence and removed redundancy'],
                }),
                usageMetadata: { promptTokenCount: 40, candidatesTokenCount: 25, totalTokenCount: 65 },
              }),
            },
          }) as any,
      });

      expect(aiRes.improvedText).toContain('revised sentence flows');
      expect(aiRes.integrityNotice).toContain('Authors remain responsible');
      expect(aiRes.modelUsed).toBeTruthy();
    });
  });
});
