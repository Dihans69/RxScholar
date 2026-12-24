import { jsPDF } from 'jspdf';
import { auth } from '../firebase/config';
import type {
  AIDetectorAdminConfig,
  AdminDetectorAnalytics,
  DetectorJob,
  DetectorProviderConfig,
  DocumentAnalysisMode,
  DocumentAnalysisReport,
  DocumentAnalysisRequest,
  DocumentExtractionResult,
  MembershipDetectorQuotaTier,
  PlagiarismCheckResult,
  WritingImprovementGoal,
  WritingImprovementResponse,
} from '../types/aiDetectorTypes';
import {
  DEFAULT_AI_DETECTOR_CONFIG,
  MANDATORY_AI_DETECTOR_DISCLAIMER,
} from '../data/aiDetectorPresets';

const ADMIN_SESSION_STORAGE_KEY = 'rxscholar_admin_session';

export interface DetectorUsageSummary {
  planId: 'free' | 'premium' | 'professional';
  tier: MembershipDetectorQuotaTier;
  dailyUsed: number;
  monthlyUsed: number;
  dailyRemaining: number;
  monthlyRemaining: number;
  rateLimitPerMinute: number;
}

export interface DetectorBootstrapPayload {
  actor: { uid: string; email?: string; isAdmin: boolean; planId: 'free' | 'premium' | 'professional' };
  config: AIDetectorAdminConfig;
  usage: DetectorUsageSummary;
  providers: Array<Partial<DetectorProviderConfig>>;
  reports: DocumentAnalysisReport[];
}

export interface AdminDetectorOverviewPayload {
  config: AIDetectorAdminConfig;
  providers: DetectorProviderConfig[];
  analytics: AdminDetectorAnalytics;
}

async function buildAuthHeaders(preferAdmin = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  const tryAdminToken = (): string | null => {
    try {
      const adminRaw =
        sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY) ||
        localStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
      if (adminRaw) {
        const parsed = JSON.parse(adminRaw);
        if (parsed?.token) return String(parsed.token);
      }
    } catch {
      // Ignore storage read issues
    }
    return null;
  };

  if (preferAdmin) {
    const adminToken = tryAdminToken();
    if (adminToken) {
      headers.Authorization = `Bearer ${adminToken}`;
      return headers;
    }
  }

  try {
    const user = auth.currentUser;
    if (user) {
      const idToken = await user.getIdToken();
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
        return headers;
      }
    }
  } catch {
    // Ignore Firebase token error
  }

  const fallbackAdmin = tryAdminToken();
  if (fallbackAdmin) {
    headers.Authorization = `Bearer ${fallbackAdmin}`;
  }

  return headers;
}

async function parseJsonOrThrow<T>(response: Response, fallbackMessage: string): Promise<T> {
  let payload: any = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || payload?.success === false) {
    const msg = payload?.error || payload?.message || `${fallbackMessage} (HTTP ${response.status})`;
    const err = new Error(msg) as Error & { status?: number; code?: string };
    err.status = response.status;
    err.code = payload?.code;
    throw err;
  }

  return payload as T;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export class AIDetectorService {
  // ----------------------------------------------------
  // BOOTSTRAP & QUOTA / COST HELPERS
  // ----------------------------------------------------
  public static async bootstrap(): Promise<DetectorBootstrapPayload> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch('/api/ai-detector/bootstrap', { method: 'GET', headers });
    return parseJsonOrThrow<DetectorBootstrapPayload>(res, 'Failed to load AI Writing Detector workspace');
  }

  public static calculateCost(params: {
    pageCount: number;
    wordCount: number;
    isOcr: boolean;
    analysisMode: DocumentAnalysisMode;
    userPlan?: string;
    monthlyAnalysesCount?: number;
    config?: AIDetectorAdminConfig;
  }): {
    amountINR: number;
    creditsRequired: number;
    isFreeTier: boolean;
    breakdown: { label: string; amountINR: number }[];
  } {
    const cfg = params.config || DEFAULT_AI_DETECTOR_CONFIG;
    const pricing = cfg.pricing;
    const plan = (params.userPlan || 'free') as 'free' | 'premium' | 'professional';
    const tier = cfg.membershipTiers[plan] || cfg.membershipTiers.free;

    return {
      amountINR: 0,
      creditsRequired: 0,
      isFreeTier: true,
      breakdown: [
        {
          label: `${tier.label} (${tier.dailyChecksLimit}/day, ${tier.maxWordsPerCheck.toLocaleString()} words/check)`,
          amountINR: pricing.baseFeeINR || 0,
        },
      ],
    };
  }

  // ----------------------------------------------------
  // REAL FILE UPLOAD & SERVER-SIDE EXTRACTION
  // ----------------------------------------------------
  public static async extractDocument(file: File): Promise<DocumentExtractionResult> {
    if (!file) {
      throw new Error('No document file was selected.');
    }
    const headers = await buildAuthHeaders(false);
    const buffer = await file.arrayBuffer();
    const contentBase64 = arrayBufferToBase64(buffer);

    const res = await fetch('/api/ai-detector/extract-document', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        fileSizeBytes: file.size,
        contentBase64,
      }),
    });

    const data = await parseJsonOrThrow<{ success: true; extraction: DocumentExtractionResult }>(
      res,
      'Document text extraction failed'
    );
    return data.extraction;
  }

  // ----------------------------------------------------
  // ANALYSIS RUNNER (SERVER-ONLY, REAL ENGINE)
  // ----------------------------------------------------
  public static async analyzeDocument(req: DocumentAnalysisRequest): Promise<DocumentAnalysisReport> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch('/api/ai-detector/analyze', {
      method: 'POST',
      headers,
      body: JSON.stringify(req),
    });
    const payload = await parseJsonOrThrow<{ success: true; report: DocumentAnalysisReport }>(
      res,
      'Failed to analyze document'
    );
    return payload.report;
  }

  public static async createJob(payload: {
    documentName: string;
    inputSource: 'paste' | 'upload' | 'writing-studio';
    analysisMode: DocumentAnalysisMode;
    wordCount: number;
    idempotencyKey?: string;
  }): Promise<{ job: DetectorJob; deduplicated: boolean }> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch('/api/ai-detector/jobs', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<{ success: true; job: DetectorJob; deduplicated: boolean }>(
      res,
      'Failed to create analysis job'
    );
  }

  public static async getJob(jobId: string): Promise<DetectorJob> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch(`/api/ai-detector/jobs/${encodeURIComponent(jobId)}`, {
      method: 'GET',
      headers,
    });
    const data = await parseJsonOrThrow<{ success: true; job: DetectorJob }>(res, 'Failed to fetch job');
    return data.job;
  }

  public static async cancelJob(jobId: string): Promise<DetectorJob> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch(`/api/ai-detector/jobs/${encodeURIComponent(jobId)}/cancel`, {
      method: 'POST',
      headers,
    });
    const data = await parseJsonOrThrow<{ success: true; job: DetectorJob }>(
      res,
      'Failed to cancel job'
    );
    return data.job;
  }

  // ----------------------------------------------------
  // SEPARATED SIMILARITY / PLAGIARISM CHECK
  // ----------------------------------------------------
  public static async runPlagiarismCheck(
    documentName: string,
    text: string
  ): Promise<PlagiarismCheckResult> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch('/api/ai-detector/plagiarism-check', {
      method: 'POST',
      headers,
      body: JSON.stringify({ documentName, text }),
    });
    const data = await parseJsonOrThrow<{ success: true; result: PlagiarismCheckResult }>(
      res,
      'Similarity / plagiarism check failed'
    );
    return data.result;
  }

  // ----------------------------------------------------
  // LEGITIMATE WRITING IMPROVEMENT ENGINE (DIFF-BASED)
  // ----------------------------------------------------
  public static async improveWritingQuality(options: {
    text: string;
    goal: WritingImprovementGoal;
    audience?: string;
  }): Promise<WritingImprovementResponse> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch('/api/ai-detector/improve-writing', {
      method: 'POST',
      headers,
      body: JSON.stringify(options),
    });
    return parseJsonOrThrow<WritingImprovementResponse>(
      res,
      'Failed to generate scholarly writing improvements'
    );
  }

  // ----------------------------------------------------
  // PRIVATE REPORT HISTORY & QUOTA
  // ----------------------------------------------------
  public static async listReports(): Promise<DocumentAnalysisReport[]> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch('/api/ai-detector/reports', { method: 'GET', headers });
    const data = await parseJsonOrThrow<{ success: true; reports: DocumentAnalysisReport[] }>(
      res,
      'Failed to load detection reports'
    );
    return data.reports || [];
  }

  public static async getReport(reportId: string): Promise<DocumentAnalysisReport> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch(`/api/ai-detector/reports/${encodeURIComponent(reportId)}`, {
      method: 'GET',
      headers,
    });
    const data = await parseJsonOrThrow<{ success: true; report: DocumentAnalysisReport }>(
      res,
      'Failed to load detection report'
    );
    return data.report;
  }

  public static async deleteReport(reportId: string): Promise<void> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch(`/api/ai-detector/reports/${encodeURIComponent(reportId)}`, {
      method: 'DELETE',
      headers,
    });
    await parseJsonOrThrow<{ success: true }>(res, 'Failed to delete detection report');
  }

  public static async getUsage(): Promise<DetectorUsageSummary> {
    const headers = await buildAuthHeaders(false);
    const res = await fetch('/api/ai-detector/usage', { method: 'GET', headers });
    const data = await parseJsonOrThrow<{ success: true; usage: DetectorUsageSummary }>(
      res,
      'Failed to load detector quota summary'
    );
    return data.usage;
  }

  // ----------------------------------------------------
  // ADMIN PANEL MANAGEMENT APIs
  // ----------------------------------------------------
  public static async adminGetOverview(): Promise<AdminDetectorOverviewPayload> {
    const headers = await buildAuthHeaders(true);
    const res = await fetch('/api/admin/ai-detector/overview', { method: 'GET', headers });
    return parseJsonOrThrow<AdminDetectorOverviewPayload>(
      res,
      'Failed to load AI Detector Admin overview'
    );
  }

  public static async adminUpdateConfig(
    patch: Partial<AIDetectorAdminConfig>
  ): Promise<AIDetectorAdminConfig> {
    const headers = await buildAuthHeaders(true);
    const res = await fetch('/api/admin/ai-detector/config', {
      method: 'PUT',
      headers,
      body: JSON.stringify(patch),
    });
    const data = await parseJsonOrThrow<{ success: true; config: AIDetectorAdminConfig }>(
      res,
      'Failed to update AI Detector settings'
    );
    return data.config;
  }

  public static async adminUpsertProvider(
    provider: Partial<DetectorProviderConfig> & { name: string }
  ): Promise<DetectorProviderConfig> {
    const headers = await buildAuthHeaders(true);
    const res = await fetch('/api/admin/ai-detector/providers', {
      method: 'POST',
      headers,
      body: JSON.stringify(provider),
    });
    const data = await parseJsonOrThrow<{ success: true; provider: DetectorProviderConfig }>(
      res,
      'Failed to save external detector provider'
    );
    return data.provider;
  }

  public static async adminTestProvider(providerId: string): Promise<{
    testResult: { ok: boolean; status: DetectorProviderConfig['connectionStatus']; message: string };
    provider: DetectorProviderConfig;
  }> {
    const headers = await buildAuthHeaders(true);
    const res = await fetch(
      `/api/admin/ai-detector/providers/${encodeURIComponent(providerId)}/test`,
      { method: 'POST', headers }
    );
    return parseJsonOrThrow<{
      success: true;
      testResult: { ok: boolean; status: DetectorProviderConfig['connectionStatus']; message: string };
      provider: DetectorProviderConfig;
    }>(res, 'Provider connection test failed');
  }

  public static async adminDeleteProvider(providerId: string): Promise<void> {
    const headers = await buildAuthHeaders(true);
    const res = await fetch(`/api/admin/ai-detector/providers/${encodeURIComponent(providerId)}`, {
      method: 'DELETE',
      headers,
    });
    await parseJsonOrThrow<{ success: true }>(res, 'Failed to delete provider');
  }

  public static async adminUpdateTier(
    planId: 'free' | 'premium' | 'professional',
    patch: Partial<MembershipDetectorQuotaTier>
  ): Promise<AIDetectorAdminConfig> {
    const headers = await buildAuthHeaders(true);
    const res = await fetch(`/api/admin/ai-detector/membership/${encodeURIComponent(planId)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(patch),
    });
    const data = await parseJsonOrThrow<{ success: true; config: AIDetectorAdminConfig }>(
      res,
      'Failed to update membership tier quota'
    );
    return data.config;
  }

  // ----------------------------------------------------
  // REAL PDF REPORT GENERATOR (jsPDF) — ALL 13 SECTIONS
  // ----------------------------------------------------
  public static exportReportToPdf(report: DocumentAnalysisReport): void {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 44;
    const maxWidth = pageWidth - margin * 2;
    let y = 52;

    const ensureSpace = (needed: number) => {
      if (y + needed > pageHeight - 54) {
        doc.addPage();
        y = 52;
      }
    };

    const writeHeading = (title: string) => {
      ensureSpace(26);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(title, margin, y);
      y += 6;
      doc.setDrawColor(203, 213, 225);
      doc.line(margin, y, pageWidth - margin, y);
      y += 14;
    };

    const writeParagraph = (text: string, fontSize = 9.5, bold = false, color: [number, number, number] = [51, 65, 85]) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(fontSize);
      doc.setTextColor(color[0], color[1], color[2]);
      const lines: string[] = doc.splitTextToSize(text, maxWidth);
      for (const line of lines) {
        ensureSpace(fontSize + 5);
        doc.text(line, margin, y);
        y += fontSize + 4;
      }
      y += 3;
    };

    // Title Banner
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 82, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(255, 255, 255);
    doc.text('RxScholar Linguistic Pattern & Writing Analysis Report', margin, 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(148, 163, 184);
    doc.text(report.estimatedRange?.label || 'Linguistic Pattern Analysis Report', margin, 56);
    y = 104;

    // 1-5: Metadata
    writeHeading('1. Document Metadata & Analysis Scope');
    writeParagraph(`Document Title: ${report.documentName}`, 9.5, true);
    writeParagraph(`Date / Time Analyzed: ${new Date(report.analyzedAt).toLocaleString()}`);
    writeParagraph(
      `Input Source: ${report.inputSource.toUpperCase()} | Document Category: ${report.analysisMode} | File Type: ${report.fileType}`
    );
    writeParagraph(
      `Word Count: ${report.wordCount.toLocaleString()} words | Character Count: ${report.charCount.toLocaleString()} chars | Pages: ${report.pageCount} | Extraction Status: ${report.extractionStatus.toUpperCase()}`
    );
    if (report.coverageNote) {
      writeParagraph(`Coverage Notice: ${report.coverageNote}`);
    }

    // 6-7: Analysis Method & External Provider Info
    writeHeading('2. Analysis Method & Provider Disclosure');
    writeParagraph(`Analysis Method: ${report.analysisMethod}`, 9.5, true);
    writeParagraph(`Active Analyzer / Engine: ${report.providerUsed}${report.modelVersion ? ` (${report.modelVersion})` : ''}`);
    if (report.hasCalibratedExternalProvider && report.externalProviderResult) {
      const ext = report.externalProviderResult;
      writeParagraph(
        `External Calibrated Provider Result: ${ext.providerName} (${ext.modelVersion}) — ${ext.scoreLabel}${
          ext.scoreValue !== undefined ? ` (${ext.scoreValue}%)` : ''
        }`
      );
      writeParagraph(`Calibration Note: ${ext.calibrationNote}`);
    } else {
      writeParagraph(
        'Calibrated External AI Authorship Detector: Not configured. Results below reflect deterministic linguistic statistics and qualitative structural observations rather than a verified AI authorship probability.'
      );
    }

    // 8: Overall Statistical & Linguistic Summary
    writeHeading('3. Overall Statistical & Linguistic Summary');
    writeParagraph(report.overallSummary);
    const m = report.computedMetrics;
    if (m) {
      writeParagraph(
        `Sentence Count: ${m.sentenceCount} | Paragraph Count: ${m.paragraphCount} | Mean Sentence Length: ${m.avgSentenceLength} words | StdDev: ${m.sentenceLengthStdDev} words (CV: ${m.sentenceLengthCV})`
      );
      writeParagraph(
        `Unique Words: ${m.uniqueWordCount} | Lexical Diversity (TTR): ${m.lexicalDiversityTTR} | Bigram Repeat Ratio: ${m.nGramRepetition.bigramRepeatRatio} | Trigram Repeat Ratio: ${m.nGramRepetition.trigramRepeatRatio}`
      );
      const p = m.punctuationDistribution;
      writeParagraph(
        `Punctuation Distribution — Periods: ${p.periods}, Commas: ${p.commas}, Semicolons: ${p.semicolons}, Colons: ${p.colons}, Parentheses: ${p.parentheses}, Questions: ${p.questions}`
      );
    }

    // 9: Section-by-Section Metrics & Observations
    writeHeading('4. Section-by-Section Metrics & Observations');
    for (const sec of report.sections || []) {
      writeParagraph(
        `${sec.sectionName} (${sec.wordCount} words) — Uniformity: ${sec.metrics.sentenceUniformity}/100 | Repetition: ${sec.metrics.lexicalRepetition}/100 | Transitions: ${sec.metrics.transitionPredictability}/100 | Variance: ${sec.metrics.naturalVariance}/100`,
        9.5,
        true
      );
      for (const obs of sec.summaryObservations || []) {
        writeParagraph(`• ${obs}`, 9);
      }
      writeParagraph(sec.detailedExplanation, 9);
    }

    // 10: Cross-Section Consistency Analysis
    if (report.consistencyReport) {
      writeHeading('5. Cross-Section Consistency Analysis');
      writeParagraph(
        `Consistency Level: ${report.consistencyReport.consistencyLevel} | Consistency Score: ${report.consistencyReport.consistencyScore}/100 | Sentence Length Spread: ${report.consistencyReport.sentenceLengthSpread} words | Vocab Diversity Spread: ${report.consistencyReport.vocabDiversitySpread}`
      );
      for (const obs of report.consistencyReport.stylisticShiftObservations || []) {
        writeParagraph(`• ${obs}`, 9);
      }
      for (const sim of (report.consistencyReport.sectionSimilarities || []).slice(0, 5)) {
        writeParagraph(
          `Pairwise Similarity (${sim.sectionATitle} vs ${sim.sectionBTitle}): ${sim.lexicalOverlapScore}% lexical overlap — ${sim.note}`,
          9
        );
      }
    }

    // 11: Repetition Findings
    writeHeading('6. Repetition & Transitional Pattern Findings');
    if (m?.repeatedSentences?.length) {
      writeParagraph(`Exact / Near-Duplicate Sentences (${m.repeatedSentences.length}):`, 9.5, true);
      for (const rs of m.repeatedSentences.slice(0, 6)) {
        writeParagraph(`• (${rs.count}x across ${rs.sectionTitles.join(', ')}) "${rs.text}"`, 9);
      }
    } else {
      writeParagraph('No exact or near-duplicate full sentences were detected.', 9);
    }
    if (m?.repeatedPhrases?.length) {
      writeParagraph(
        `Repeated Multi-Word Phrases: ${m.repeatedPhrases
          .slice(0, 8)
          .map((rp) => `"${rp.text}" (${rp.count}x)`)
          .join('; ')}`,
        9
      );
    }
    if (m?.genericTransitionsFound?.length) {
      writeParagraph(
        `Formulaic Transitions Observed: ${m.genericTransitionsFound
          .map((g) => `${g.phrase} (${g.count}x)`)
          .join(', ')}`,
        9
      );
    }

    // 12: Limitations
    writeHeading('7. Methodological Limitations & False-Positive Safeguards');
    for (const lim of report.limitations || []) {
      writeParagraph(`• ${lim}`, 9);
    }

    // 13: Mandatory Disclaimer
    writeHeading('8. Mandatory Academic & Ethical Disclaimer');
    ensureSpace(64);
    doc.setFillColor(254, 243, 199);
    doc.rect(margin, y - 4, maxWidth, 56, 'F');
    writeParagraph(report.mandatoryDisclaimer || MANDATORY_AI_DETECTOR_DISCLAIMER, 9.5, true, [120, 53, 15]);

    // Footer page numbers
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i += 1) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `RxScholar Writing Studio • Report ${report.id} • Page ${i} of ${pageCount}`,
        margin,
        pageHeight - 22
      );
    }

    const safeFileName = (report.documentName || 'rxscholar-report')
      .replace(/[^a-zA-Z0-9._-]+/g, '_')
      .slice(0, 60);
    doc.save(`${safeFileName}_Linguistic_Report.pdf`);
  }

  public static exportReportToTxt(report: DocumentAnalysisReport): string {
    const m = report.computedMetrics;
    const lines = [
      'RXSCHOLAR LINGUISTIC PATTERN & WRITING ANALYSIS REPORT',
      '======================================================',
      `Document Title: ${report.documentName}`,
      `Analyzed At: ${new Date(report.analyzedAt).toLocaleString()}`,
      `Input Source: ${report.inputSource} | Category: ${report.analysisMode} | Words: ${report.wordCount}`,
      `Analysis Method: ${report.analysisMethod} (${report.providerUsed})`,
      `Result Banner: ${report.estimatedRange?.label}`,
      '',
      'OVERALL SUMMARY',
      report.overallSummary,
      '',
      'COMPUTED STATISTICAL METRICS',
      m
        ? `Sentences: ${m.sentenceCount}, Paragraphs: ${m.paragraphCount}, Mean Sentence Length: ${m.avgSentenceLength}w (StdDev: ${m.sentenceLengthStdDev}w), Lexical Diversity TTR: ${m.lexicalDiversityTTR}`
        : 'N/A',
      '',
      'SECTIONS',
      ...(report.sections || []).map(
        (s) =>
          `- ${s.sectionName} (${s.wordCount}w): Uniformity ${s.metrics.sentenceUniformity}/100, Repetition ${s.metrics.lexicalRepetition}/100\n  ${s.summaryObservations.join(' ')}`
      ),
      '',
      'LIMITATIONS',
      ...(report.limitations || []).map((l) => `- ${l}`),
      '',
      'MANDATORY DISCLAIMER',
      report.mandatoryDisclaimer || MANDATORY_AI_DETECTOR_DISCLAIMER,
    ];
    return lines.join('\n');
  }
}
