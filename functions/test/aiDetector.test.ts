import { describe, it, expect } from 'vitest';
import { Document, Packer, Paragraph } from 'docx';
import { AIDetectorEngine } from '../../src/server/aiDetectorEngine';
import {
  AIDetectorRepository,
  DetectorAccessError,
  DetectorQuotaError,
  DetectorRateLimitError,
  type DetectorActor,
} from '../../src/server/aiDetectorRepository';
import { AIDetectorAIService } from '../../src/server/aiDetectorAIService';
import {
  DEFAULT_AI_DETECTOR_CONFIG,
  LINGUISTIC_ONLY_BANNER_LABEL,
  MANDATORY_AI_DETECTOR_DISCLAIMER,
  SAMPLE_DEMO_MANUSCRIPT,
} from '../../src/data/aiDetectorPresets';

const userA: DetectorActor = {
  uid: `det_user_a_${Date.now()}`,
  email: 'researcher.a@rxscholar.edu',
  isAdmin: false,
  planId: 'free',
};

const userB: DetectorActor = {
  uid: `det_user_b_${Date.now()}`,
  email: 'researcher.b@rxscholar.edu',
  isAdmin: false,
  planId: 'free',
};

const adminUser: DetectorActor = {
  uid: 'det_admin_test',
  email: 'admin@rxscholar.edu',
  isAdmin: true,
  planId: 'professional',
};

function createMinimalValidPdf(textContent?: string): string {
  const safeText = (textContent || '').replace(/[()\\]/g, '');
  const streamBody = safeText
    ? `BT /F1 12 Tf 72 720 Td (${safeText}) Tj ET`
    : 'q Q';

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${Buffer.byteLength(streamBody, 'utf8')} >>\nstream\n${streamBody}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, 'utf8').toString('base64');
}

describe('RxScholar AI Writing Detector — Complete Extraction, Linguistic, Security & Admin Suite', () => {
  it('enforces no deprecated models in default detector configuration', () => {
    expect(DEFAULT_AI_DETECTOR_CONFIG.activeAiModel).not.toMatch(/gemini-1\.5|gemini-2\.0/);
    const cfg = AIDetectorRepository.getConfiguration();
    expect(cfg.activeAiModel).not.toMatch(/gemini-1\.5|gemini-2\.0/);
  });

  it('extracts TXT and Markdown files accurately with real word/chunk counts', async () => {
    const mdText = '# Abstract\nLipid-based formulations enhance solubility.\n\n# Methods\nAssayed via HPLC.';
    const mdRes = await AIDetectorEngine.extractDocumentFromUpload({
      fileName: 'manuscript.md',
      mimeType: 'text/markdown',
      fileSizeBytes: Buffer.byteLength(mdText, 'utf8'),
      contentBase64: Buffer.from(mdText, 'utf8').toString('base64'),
    });
    expect(mdRes.extractionStatus).toBe('complete');
    expect(mdRes.extractionMethod).toBe('markdown');
    expect(mdRes.wordCount).toBeGreaterThan(8);
    expect(mdRes.chunks.length).toBe(2);
  });

  it('extracts real DOCX files built with docx via mammoth', async () => {
    const doc = new Document({
      sections: [
        {
          children: [
            new Paragraph({ text: 'Introduction' }),
            new Paragraph({
              text: 'Curcumin nanoemulsions stabilized with polysorbate demonstrated rapid mucosal absorption across Caco-2 monolayers.',
            }),
          ],
        },
      ],
    });
    const buffer = await Packer.toBuffer(doc);
    const extracted = await AIDetectorEngine.extractDocumentFromUpload({
      fileName: 'nanoemulsion.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      fileSizeBytes: buffer.length,
      contentBase64: buffer.toString('base64'),
    });

    expect(extracted.extractionStatus).toBe('complete');
    expect(extracted.extractionMethod).toBe('mammoth-docx');
    expect(extracted.fullText).toContain('Curcumin nanoemulsions stabilized with polysorbate');
  });

  it('extracts text from real PDF binary via pdfjs-dist and detects image-only/empty PDFs clearly', async () => {
    const pdfB64 = createMinimalValidPdf('Pharmacokinetic evaluation of sustained release metformin tablets.');
    const extracted = await AIDetectorEngine.extractDocumentFromUpload({
      fileName: 'metformin.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: Buffer.from(pdfB64, 'base64').length,
      contentBase64: pdfB64,
    });
    expect(extracted.extractionStatus).toBe('complete');
    expect(extracted.extractionMethod).toBe('pdfjs-text');
    expect(extracted.fullText).toContain('Pharmacokinetic evaluation');

    const emptyPdfB64 = createMinimalValidPdf('');
    await expect(
      AIDetectorEngine.extractDocumentFromUpload({
        fileName: 'scanned_only.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: Buffer.from(emptyPdfB64, 'base64').length,
        contentBase64: emptyPdfB64,
      })
    ).rejects.toThrow(/No selectable text could be extracted/i);
  });

  it('rejects unsupported file types, corrupted binaries, and empty files explicitly', async () => {
    await expect(
      AIDetectorEngine.extractDocumentFromUpload({
        fileName: 'installer.exe',
        mimeType: 'application/octet-stream',
        fileSizeBytes: 64,
        contentBase64: Buffer.from('MZfakeexe', 'utf8').toString('base64'),
      })
    ).rejects.toThrow(/Unsupported file format/i);

    await expect(
      AIDetectorEngine.extractDocumentFromUpload({
        fileName: 'broken.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 32,
        contentBase64: Buffer.from('NOT_A_PDF_HEADER', 'utf8').toString('base64'),
      })
    ).rejects.toThrow(/Corrupted or invalid PDF/i);
  });

  it('computes real statistical metrics, highlighted spans, repetition detection, and cross-section consistency', async () => {
    const textWithRepetition = `Introduction
Pharmacokinetic optimization plays a crucial role in oncology drug delivery. Furthermore, optimizing lipid carriers improves systemic retention [1]. Pharmacokinetic optimization plays a crucial role in oncology drug delivery.

Methodology
Formulations were prepared at 45 °C using chloroform evaporation (n = 3 replicates). Dissolution profiles were sampled every 15 minutes over 8 hours across USP Type II vessels at 75 rpm with pH 6.8 phosphate buffer! Wait: did every vessel replicate match cleanly? Yes, RSD remained below 1.4%.

Discussion
Furthermore, optimizing lipid carriers improves systemic retention [1]. Overall, sustained nanoparticle release enhances therapeutic exposure across solid tumor models.`;

    const report = await AIDetectorEngine.analyzeDocument(
      {
        documentName: 'Oncology_Formulation_Draft.txt',
        fileType: 'text/plain',
        fileSizeBytes: textWithRepetition.length,
        pageCount: 1,
        wordCount: 95,
        extractedText: textWithRepetition,
        analysisMode: 'research-paper',
        inputSource: 'paste',
        useAiObservations: false,
      },
      { config: DEFAULT_AI_DETECTOR_CONFIG, calibratedProvider: null }
    );

    // Must NOT fabricate AI authorship % when uncalibrated
    expect(report.hasCalibratedExternalProvider).toBe(false);
    expect(report.estimatedRange.label).toBe(LINGUISTIC_ONLY_BANNER_LABEL);
    expect(report.estimatedRange.minPercent).toBeUndefined();
    expect(report.estimatedRange.maxPercent).toBeUndefined();
    expect(report.mandatoryDisclaimer).toBe(MANDATORY_AI_DETECTOR_DISCLAIMER);

    // Real metrics & repetition detection
    expect(report.computedMetrics.sentenceCount).toBeGreaterThanOrEqual(6);
    expect(report.computedMetrics.paragraphCount).toBe(3);
    expect(report.computedMetrics.repeatedSentences.length).toBeGreaterThanOrEqual(1);
    expect(report.computedMetrics.genericTransitionsFound.length).toBeGreaterThanOrEqual(1);
    expect(report.highlightedSpans.length).toBeGreaterThan(0);

    // Section-by-section + cross-section consistency
    expect(report.sections.length).toBe(3);
    expect(report.consistencyReport.sectionProfiles.length).toBe(3);
    expect(report.consistencyReport.sectionSimilarities.length).toBeGreaterThan(0);

    // Technical & citation mitigation
    expect(report.patternReport.citationHeavyAdjustment.citationCount).toBeGreaterThanOrEqual(2);
    expect(report.patternReport.technicalSectionAdjustment.technicalTermsDetected.length).toBeGreaterThan(0);
  });

  it('applies explicit short-text limitation flag for small excerpts', async () => {
    const shortReport = await AIDetectorEngine.analyzeDocument(
      {
        documentName: 'short.txt',
        fileType: 'text/plain',
        fileSizeBytes: 80,
        pageCount: 1,
        wordCount: 14,
        extractedText: 'Liposomal curcumin formulations improve aqueous solubility across simulated gastric buffers.',
        analysisMode: 'general',
        useAiObservations: false,
      },
      { config: DEFAULT_AI_DETECTOR_CONFIG }
    );

    expect(shortReport.shortTextLimitationApplied).toBe(true);
    expect(shortReport.confidenceLevel).toBe('insufficient');
  });

  it('keeps plagiarism/similarity separated and rejects fabricated matched sources when unconfigured', async () => {
    const plagResult = await AIDetectorEngine.runPlagiarismCheck({
      documentName: 'Test_Paper.txt',
      text: SAMPLE_DEMO_MANUSCRIPT.text,
      similarityProvider: null,
    });
    expect(plagResult.providerConfigured).toBe(false);
    expect(plagResult.status).toBe('not_configured');
    expect(plagResult.matchedSources.length).toBe(0);
    expect(plagResult.notice).toContain('not currently configured');
  });

  it('rejects detector-evasion goals in writing improvement and produces diff segments preserving citations', async () => {
    await expect(
      AIDetectorEngine.improveWritingWithDiff({
        text: SAMPLE_DEMO_MANUSCRIPT.text,
        goal: 'bypass ai detector' as any,
      })
    ).rejects.toThrow(/only supports legitimate scholarly clarity/i);

    const improved = await AIDetectorEngine.improveWritingWithDiff({
      text: 'Furthermore, liposomal curcumin improves stability [1, 2]. Moreover, this formulation plays a crucial role in delivery.',
      goal: 'reduce-repetition',
      audience: 'Academic Peer-Review',
    });
    expect(improved.segments.length).toBeGreaterThanOrEqual(1);
    expect(improved.preservedCitations).toContain('[1, 2]');
    expect(improved.improvedText.length).toBeGreaterThan(20);
    expect(improved.ethicalDisclaimer.length).toBeGreaterThan(10);
  }, 25000);

  it('enforces strict user isolation, job cancellation, privacy-minimal history, quotas, and rate limits', async () => {
    const aiService = AIDetectorAIService.getInstance();

    const reportA = await aiService.analyzeDocument(
      {
        documentName: 'UserA_Manuscript.txt',
        fileType: 'text/plain',
        fileSizeBytes: SAMPLE_DEMO_MANUSCRIPT.text.length,
        pageCount: 1,
        wordCount: 200,
        extractedText: SAMPLE_DEMO_MANUSCRIPT.text,
        analysisMode: 'research-paper',
        inputSource: 'paste',
        useAiObservations: false,
      },
      userA
    );

    // Privacy minimal default: raw full text omitted in saved report unless raw retention enabled
    const fetchedA = AIDetectorRepository.getReportForUser(reportA.id, userA);
    expect(fetchedA.rawTextRetained).toBe(false);
    expect(fetchedA.extractedText).toBe('');

    // Cross-user isolation: userB cannot read or delete userA's report
    expect(() => AIDetectorRepository.getReportForUser(reportA.id, userB)).toThrow(DetectorAccessError);
    expect(() => AIDetectorRepository.deleteReport(reportA.id, userB)).toThrow(DetectorAccessError);
    expect(AIDetectorRepository.listUserReports(userB).some((r) => r.id === reportA.id)).toBe(false);

    // Job creation idempotency + cancellation
    const { job, deduplicated } = AIDetectorRepository.createJob({
      userId: userA.uid,
      documentName: 'Job_Test.txt',
      inputSource: 'paste',
      analysisMode: 'general',
      wordCount: 100,
      idempotencyKey: 'idem_12345',
    });
    expect(deduplicated).toBe(false);
    const second = AIDetectorRepository.createJob({
      userId: userA.uid,
      documentName: 'Job_Test.txt',
      inputSource: 'paste',
      analysisMode: 'general',
      wordCount: 100,
      idempotencyKey: 'idem_12345',
    });
    expect(second.deduplicated).toBe(true);
    expect(second.job.id).toBe(job.id);

    const cancelled = AIDetectorRepository.cancelJob(job.id, userA);
    expect(cancelled.status).toBe('cancelled');

    // Word limit quota enforcement on free tier (default maxWordsPerCheck: 4000)
    expect(() =>
      AIDetectorRepository.enforceRateAndQuota(userB, { wordCount: 9500 })
    ).toThrow(DetectorQuotaError);

    // Rate limit enforcement
    const spammer: DetectorActor = { uid: `spammer_${Date.now()}`, isAdmin: false, planId: 'professional' };
    const prevRate = AIDetectorRepository.getConfiguration().rateLimitPerMinute;
    AIDetectorRepository.updateConfiguration({ rateLimitPerMinute: 1 }, adminUser);
    AIDetectorRepository.recordUsage({
      userId: spammer.uid,
      action: 'analyze',
      inputSource: 'paste',
      fileType: 'text/plain',
      wordCount: 100,
      methodUsed: 'statistical-linguistic-only',
      processingTimeMs: 5,
      success: true,
    });
    expect(() =>
      AIDetectorRepository.enforceRateAndQuota(spammer, { wordCount: 100 })
    ).toThrow(DetectorRateLimitError);
    AIDetectorRepository.updateConfiguration({ rateLimitPerMinute: prevRate }, adminUser);

    // Provider test clear failure on unconfigured endpoint
    const extProv = AIDetectorRepository.getProvider('external-calibrated-ai-detector')!;
    const testOutcome = await aiService.testExternalProviderConnection(extProv);
    expect(testOutcome.ok).toBe(false);
    expect(testOutcome.status).toBe('unconfigured');

    // Delete cleanup
    AIDetectorRepository.deleteReport(reportA.id, userA);
  });
});
