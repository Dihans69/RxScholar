import {
  EDUCATIONAL_COMPARISON_MATRIX,
  LINGUISTIC_ONLY_BANNER_LABEL,
  MANDATORY_AI_DETECTOR_DISCLAIMER,
  PLAGIARISM_UNCONFIGURED_NOTICE,
  STANDARD_DETECTOR_LIMITATIONS,
} from '../data/aiDetectorPresets';
import type {
  AIDetectorAdminConfig,
  CalibratedExternalProviderResult,
  ComputedLinguisticMetrics,
  ConfidenceLevel,
  CrossSectionConsistencyReport,
  DetectorProviderConfig,
  DocumentAnalysisRequest,
  DocumentAnalysisReport,
  DocumentExtractionResult,
  ExtractedDocumentChunk,
  HighlightedSpan,
  HumanVsAiComparison,
  MixedWritingDetail,
  PlagiarismCheckResult,
  PunctuationDistribution,
  QualityImprovementSuggestion,
  RepeatedSegmentLocation,
  SectionAnalysis,
  SectionSimilarityPair,
  WritingAnalysisEstimateCategory,
  WritingImprovementGoal,
  WritingImprovementResponse,
  WritingImprovementSegmentDiff,
  WritingPatternReport,
} from '../types/aiDetectorTypes';
import { IntegrationConfigService } from './integrationConfigService';

const GENERIC_TRANSITIONS = [
  'furthermore',
  'moreover',
  'additionally',
  'consequently',
  'in conclusion',
  'in addition',
  'on the other hand',
  'it is worth noting',
  'it should be noted',
  'as a result',
  'in summary',
  'to summarize',
  'notably',
  'importantly',
  'specifically',
  'conversely',
  'nevertheless',
  'nonetheless',
  'therefore',
];

const FORMULAIC_OPENERS = [
  'in recent years',
  'over the past decade',
  'a growing body of',
  'plays a crucial role',
  'plays a pivotal role',
  'is a testament to',
  'in today\'s rapidly evolving',
  'further studies are warranted',
  'sheds light on',
  'delve into',
  'underscore the importance',
  'multifaceted nature',
  'pave the way for',
];

const SCIENTIFIC_TECHNICAL_TERMS = [
  'bioavailability',
  'pharmacokinetics',
  'pharmacodynamics',
  'solubility',
  'chromatography',
  'hplc',
  'spectrophotometry',
  'spectroscopy',
  'assay',
  'liposomal',
  'liposomes',
  'nanoparticle',
  'nanoparticles',
  'dissolution',
  'receptors',
  'receptor',
  'formulation',
  'excipient',
  'stability',
  'encapsulation',
  'polydispersity',
  'zeta potential',
  'clearance',
  'half-life',
  'therapeutic',
  'cytotoxicity',
  'in vivo',
  'in vitro',
  'p-value',
  'standard deviation',
  'phosphatidylcholine',
  'cholesterol',
  'sonication',
  'ic50',
  'auc',
  'cmax',
  'tmax',
  'metabolism',
  'hepatotoxicity',
  'cardiovascular',
  'antimicrobial',
];

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'as', 'is', 'was', 'were', 'are', 'be', 'been', 'being', 'this', 'that',
  'these', 'those', 'it', 'its', 'they', 'their', 'which', 'who', 'whom', 'can', 'could',
  'may', 'might', 'will', 'would', 'shall', 'should', 'has', 'have', 'had', 'do', 'does',
  'did', 'not', 'no', 'nor', 'than', 'then', 'so', 'such', 'into', 'over', 'after', 'between',
]);

function countWords(text: string): number {
  const m = text.match(/[A-Za-z0-9\u00C0-\u024F'-]+/g);
  return m ? m.length : 0;
}

function tokenizeWords(text: string): string[] {
  return (text.match(/[A-Za-z0-9\u00C0-\u024F'-]+/g) || []).map((w) => w.toLowerCase());
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface SentenceToken {
  text: string;
  start: number;
  end: number;
  wordCount: number;
  words: string[];
}

export function splitSentencesWithOffsets(text: string): SentenceToken[] {
  const results: SentenceToken[] = [];
  if (!text || !text.trim()) return results;

  // Protect common scientific/academic abbreviations from splitting
  const abbrevPattern = /\b(?:et al|e\.g|i\.e|vs|Dr|Prof|Fig|Eq|Ref|Vol|No|St|approx|min|max|hr|hrs|sec|p)\./gi;
  const protectedRanges: Array<[number, number]> = [];
  let abMatch: RegExpExecArray | null;
  while ((abMatch = abbrevPattern.exec(text)) !== null) {
    protectedRanges.push([abMatch.index, abMatch.index + abMatch[0].length]);
  }

  let cursor = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const isEndPunct = ch === '.' || ch === '!' || ch === '?';
    const isNewlineBreak = ch === '\n' && text[i + 1] === '\n';

    if (isEndPunct) {
      // Skip decimal numbers like 4.8 or 0.05
      if (ch === '.' && /\d/.test(text[i - 1] || '') && /\d/.test(text[i + 1] || '')) {
        continue;
      }
      // Skip protected abbreviations
      const inAbbrev = protectedRanges.some(([s, e]) => i >= s && i < e);
      if (inAbbrev) continue;

      const nextCh = text[i + 1];
      if (!nextCh || /\s|["')\]\n]/.test(nextCh)) {
        const rawSlice = text.slice(cursor, i + 1);
        const trimmed = rawSlice.trim();
        if (trimmed.length >= 4 && countWords(trimmed) >= 2) {
          const leadingWs = rawSlice.length - rawSlice.trimStart().length;
          const start = cursor + leadingWs;
          const end = start + trimmed.length;
          results.push({
            text: trimmed,
            start,
            end,
            wordCount: countWords(trimmed),
            words: tokenizeWords(trimmed),
          });
        }
        cursor = i + 1;
      }
    } else if (isNewlineBreak) {
      const rawSlice = text.slice(cursor, i);
      const trimmed = rawSlice.trim();
      if (trimmed.length >= 10 && countWords(trimmed) >= 3) {
        const leadingWs = rawSlice.length - rawSlice.trimStart().length;
        const start = cursor + leadingWs;
        const end = start + trimmed.length;
        results.push({
          text: trimmed,
          start,
          end,
          wordCount: countWords(trimmed),
          words: tokenizeWords(trimmed),
        });
      }
      cursor = i + 2;
    }
  }

  if (cursor < text.length) {
    const rawSlice = text.slice(cursor);
    const trimmed = rawSlice.trim();
    if (trimmed.length >= 4 && countWords(trimmed) >= 2) {
      const leadingWs = rawSlice.length - rawSlice.trimStart().length;
      const start = cursor + leadingWs;
      const end = start + trimmed.length;
      results.push({
        text: trimmed,
        start,
        end,
        wordCount: countWords(trimmed),
        words: tokenizeWords(trimmed),
      });
    }
  }

  return results;
}

interface ParsedSection {
  id: string;
  title: string;
  text: string;
  startOffset: number;
  endOffset: number;
}

const KNOWN_ACADEMIC_HEADINGS = new Set([
  'abstract',
  'introduction',
  'background',
  'literature review',
  'related work',
  'materials and methods',
  'methodology',
  'methods',
  'experimental',
  'experimental procedures',
  'case presentation',
  'results',
  'results and discussion',
  'discussion',
  'conclusion',
  'conclusions',
  'references',
  'acknowledgements',
]);

export function parseDocumentSections(text: string): ParsedSection[] {
  const lines = text.split('\n');
  const headingMarkers: Array<{ lineIdx: number; charOffset: number; title: string }> = [];

  let offset = 0;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    const cleanedHeading = trimmed
      .replace(/^#{1,4}\s+/, '')
      .replace(/^\d+(?:\.\d+)*\.?\s+/, '')
      .replace(/:$/, '')
      .trim();
    const wordCount = countWords(cleanedHeading);
    const isMarkdownHeading = /^#{1,4}\s+\S/.test(trimmed);
    const isNumberedHeading = /^\d+(?:\.\d+)*\.?\s+[A-Z]/.test(trimmed) && wordCount <= 8 && !/[.?!]$/.test(trimmed);
    const isKnownHeading =
      KNOWN_ACADEMIC_HEADINGS.has(cleanedHeading.toLowerCase()) && wordCount <= 6 && trimmed.length <= 70;

    if ((isMarkdownHeading || isNumberedHeading || isKnownHeading) && cleanedHeading.length >= 3) {
      headingMarkers.push({ lineIdx: i, charOffset: offset, title: cleanedHeading });
    }
    offset += raw.length + 1;
  }

  if (headingMarkers.length >= 2) {
    const sections: ParsedSection[] = [];
    if (headingMarkers[0].charOffset > 40) {
      const preText = text.slice(0, headingMarkers[0].charOffset).trim();
      if (countWords(preText) >= 15) {
        sections.push({
          id: 'sec-0',
          title: 'Opening & Abstract / Preamble',
          text: preText,
          startOffset: 0,
          endOffset: headingMarkers[0].charOffset,
        });
      }
    }
    for (let i = 0; i < headingMarkers.length; i++) {
      const start = headingMarkers[i].charOffset;
      const end = i + 1 < headingMarkers.length ? headingMarkers[i + 1].charOffset : text.length;
      const rawBody = text.slice(start, end);
      const firstNewline = rawBody.indexOf('\n');
      const bodyOnly = firstNewline >= 0 ? rawBody.slice(firstNewline + 1).trim() : rawBody.trim();
      if (countWords(bodyOnly) >= 8) {
        sections.push({
          id: `sec-${sections.length + 1}`,
          title: headingMarkers[i].title,
          text: bodyOnly,
          startOffset: firstNewline >= 0 ? start + firstNewline + 1 : start,
          endOffset: end,
        });
      }
    }
    if (sections.length >= 1) return sections;
  }

  // Fallback: group real paragraphs into coherent sections
  const paragraphs: Array<{ text: string; start: number; end: number }> = [];
  const paraRegex = /[^\n]+(?:\n(?!\s*\n)[^\n]+)*/g;
  let match: RegExpExecArray | null;
  while ((match = paraRegex.exec(text)) !== null) {
    if (match[0].trim().length > 0) {
      paragraphs.push({
        text: match[0].trim(),
        start: match.index,
        end: match.index + match[0].length,
      });
    }
  }

  if (paragraphs.length <= 1) {
    return [
      {
        id: 'sec-1',
        title: 'Submitted Passage',
        text: text.trim(),
        startOffset: 0,
        endOffset: text.length,
      },
    ];
  }

  // Group into 2..5 segments preserving real boundaries
  const targetBuckets = paragraphs.length >= 8 ? 4 : paragraphs.length >= 4 ? 3 : 2;
  const perBucket = Math.ceil(paragraphs.length / targetBuckets);
  const grouped: ParsedSection[] = [];
  for (let i = 0; i < paragraphs.length; i += perBucket) {
    const slice = paragraphs.slice(i, i + perBucket);
    const sOffset = slice[0].start;
    const eOffset = slice[slice.length - 1].end;
    const combined = text.slice(sOffset, eOffset).trim();
    const num = grouped.length + 1;
    grouped.push({
      id: `sec-${num}`,
      title: `Section ${num} (Paragraphs ${i + 1}–${i + slice.length})`,
      text: combined,
      startOffset: sOffset,
      endOffset: eOffset,
    });
  }
  return grouped;
}

function jaccardSimilarity(tokensA: string[], tokensB: string[]): number {
  const setA = new Set(tokensA.filter((w) => !STOP_WORDS.has(w) && w.length > 2));
  const setB = new Set(tokensB.filter((w) => !STOP_WORDS.has(w) && w.length > 2));
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const w of setA) {
    if (setB.has(w)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function findSectionForOffset(sections: ParsedSection[], offset: number): ParsedSection {
  return (
    sections.find((s) => offset >= s.startOffset && offset <= s.endOffset) ||
    sections[0]
  );
}

export class AIDetectorEngine {
  /**
   * Real extraction for PDF, DOCX, TXT, and Markdown uploads.
   * Rejects corrupted, unsupported, or unreadable files honestly—never fabricates text.
   */
  public static async extractDocumentFromUpload(
    input: {
      fileName: string;
      mimeType?: string;
      fileSizeBytes?: number;
      contentBase64?: string;
      textContent?: string;
    },
    config?: AIDetectorAdminConfig
  ): Promise<DocumentExtractionResult> {
    const fileName = String(input.fileName || '').trim();
    if (!fileName) {
      throw new Error('File name is required.');
    }

    const lower = fileName.toLowerCase();
    const ext = lower.includes('.') ? lower.split('.').pop() || '' : '';
    const allowedExts = config?.supportedFileTypes || ['pdf', 'docx', 'txt', 'md'];

    if (!ext || !allowedExts.includes(ext)) {
      throw new Error(
        `Unsupported file format ".${ext || 'unknown'}". Supported formats: ${allowedExts
          .map((e) => e.toUpperCase())
          .join(', ')}.`
      );
    }

    const buffer = input.contentBase64
      ? Buffer.from(input.contentBase64.replace(/^data:[^;]+;base64,/, ''), 'base64')
      : Buffer.from(input.textContent || '', 'utf8');

    const actualSize = input.fileSizeBytes ?? buffer.length;
    if (buffer.length === 0) {
      throw new Error(`Uploaded file "${fileName}" is empty (0 bytes).`);
    }
    if (config && actualSize > config.maxFileSizeBytes) {
      throw new Error(
        `File size ${(actualSize / (1024 * 1024)).toFixed(2)} MB exceeds maximum allowed ${(
          config.maxFileSizeBytes /
          (1024 * 1024)
        ).toFixed(1)} MB.`
      );
    }

    const warnings: string[] = [];

    // 1. Plain Text & Markdown
    if (ext === 'txt' || ext === 'md' || ext === 'markdown') {
      const rawUtf = input.textContent !== undefined ? input.textContent : buffer.toString('utf8');
      if (rawUtf.includes('\x00')) {
        throw new Error(`File "${fileName}" contains binary null bytes and does not appear to be valid UTF-8 text.`);
      }
      const cleaned = rawUtf.replace(/^\uFEFF/, '').trim();
      if (!cleaned) {
        throw new Error(`File "${fileName}" contained no readable text.`);
      }
      const parsedSections = parseDocumentSections(cleaned);
      const chunks: ExtractedDocumentChunk[] = parsedSections.map((s) => ({
        id: s.id,
        label: s.title,
        wordCount: countWords(s.text),
        text: s.text,
      }));
      const wc = countWords(cleaned);
      return {
        documentName: fileName,
        fileType: ext === 'md' || ext === 'markdown' ? 'text/markdown' : 'text/plain',
        fileSizeBytes: actualSize,
        pageCount: Math.max(1, Math.ceil(wc / 300)),
        wordCount: wc,
        charCount: cleaned.length,
        extractionStatus: 'complete',
        extractionMethod: ext === 'md' || ext === 'markdown' ? 'markdown' : 'plain-text',
        isOcrExtracted: false,
        fullText: cleaned,
        chunks,
        warnings,
      };
    }

    // 2. DOCX via mammoth
    if (ext === 'docx') {
      // ZIP/DOCX files start with PK (0x50 0x4B)
      if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
        throw new Error(
          `Corrupted or invalid DOCX file "${fileName}". Expected ZIP/OpenXML signature (PK), received invalid binary bytes.`
        );
      }
      try {
        const mammoth = await import('mammoth');
        const textRes = await mammoth.extractRawText({ buffer });
        const htmlRes = await mammoth.convertToHtml({ buffer });
        const fullText = (textRes.value || '').trim();
        if (!fullText) {
          throw new Error(
            `No extractable text found in DOCX file "${fileName}". If the document contains only embedded images, please copy/paste text directly.`
          );
        }
        if (htmlRes.messages && htmlRes.messages.length > 0) {
          warnings.push(
            ...htmlRes.messages
              .slice(0, 4)
              .map((m) => `DOCX conversion note: ${m.message}`)
          );
        }
        const parsedSections = parseDocumentSections(fullText);
        const chunks: ExtractedDocumentChunk[] = parsedSections.map((s) => ({
          id: s.id,
          label: s.title,
          wordCount: countWords(s.text),
          text: s.text,
        }));
        const wc = countWords(fullText);
        return {
          documentName: fileName,
          fileType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          fileSizeBytes: actualSize,
          pageCount: Math.max(1, Math.ceil(wc / 300)),
          wordCount: wc,
          charCount: fullText.length,
          extractionStatus: 'complete',
          extractionMethod: 'mammoth-docx',
          isOcrExtracted: false,
          fullText,
          chunks,
          warnings,
        };
      } catch (err: any) {
        throw new Error(
          err?.message?.startsWith('No extractable') || err?.message?.startsWith('Corrupted')
            ? err.message
            : `Failed to parse DOCX file "${fileName}": ${err?.message || 'Corrupted OpenXML archive.'}`
        );
      }
    }

    // 3. PDF via pdfjs-dist
    if (ext === 'pdf') {
      const header = buffer.slice(0, 5).toString('ascii');
      if (!header.startsWith('%PDF-')) {
        throw new Error(
          `Corrupted or invalid PDF file "${fileName}". Missing standard %PDF- file header.`
        );
      }
      try {
        const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
        const loadingTask = pdfjs.getDocument({
          data: new Uint8Array(buffer),
          useSystemFonts: true,
        });
        const pdf = await loadingTask.promise;
        const maxPages = config?.maxPages || 120;
        const pagesToRead = Math.min(pdf.numPages, maxPages);
        if (pdf.numPages > maxPages) {
          warnings.push(
            `PDF has ${pdf.numPages} pages; extracted first ${maxPages} pages per administrator limit.`
          );
        }

        const chunks: ExtractedDocumentChunk[] = [];
        const pageTexts: string[] = [];
        let blankPages = 0;

        for (let p = 1; p <= pagesToRead; p++) {
          const page = await pdf.getPage(p);
          const content = await page.getTextContent();
          const strings = (content.items || [])
            .map((item: any) => (typeof item.str === 'string' ? item.str : ''))
            .filter(Boolean);
          const pageText = strings.join(' ').replace(/\s+/g, ' ').trim();
          if (pageText.length > 0) {
            pageTexts.push(pageText);
            chunks.push({
              id: `pdf-page-${p}`,
              label: `Page ${p}`,
              pageNumber: p,
              wordCount: countWords(pageText),
              text: pageText,
            });
          } else {
            blankPages++;
          }
        }

        const fullText = pageTexts.join('\n\n').trim();
        if (!fullText) {
          throw new Error(
            `No selectable text could be extracted from "${fileName}" (${pdf.numPages} page(s)). It appears to be a scanned or image-only PDF without an embedded text layer.`
          );
        }

        const isPartial = blankPages > 0 || pdf.numPages > maxPages;
        if (blankPages > 0) {
          warnings.push(
            `${blankPages} of ${pagesToRead} PDF page(s) contained no selectable text (likely scanned images or figures) and were excluded from extraction.`
          );
        }

        return {
          documentName: fileName,
          fileType: 'application/pdf',
          fileSizeBytes: actualSize,
          pageCount: pdf.numPages,
          wordCount: countWords(fullText),
          charCount: fullText.length,
          extractionStatus: isPartial ? 'partial' : 'complete',
          extractionMethod: 'pdfjs-text',
          isOcrExtracted: false,
          fullText,
          chunks,
          warnings,
        };
      } catch (err: any) {
        if (
          err?.message?.includes('No selectable text') ||
          err?.message?.includes('Corrupted')
        ) {
          throw err;
        }
        throw new Error(
          `Failed to read PDF "${fileName}": ${err?.message || 'Corrupted or encrypted PDF structure.'}`
        );
      }
    }

    throw new Error(`Unsupported file extension: .${ext}`);
  }

  /**
   * Computes authentic linguistic & statistical metrics strictly from input text.
   */
  public static computeLinguisticMetrics(
    text: string,
    parsedSections: ParsedSection[]
  ): {
    metrics: ComputedLinguisticMetrics;
    sentences: SentenceToken[];
    highlightedSpans: HighlightedSpan[];
    citationsCount: number;
    citationDensity: 'none' | 'low' | 'moderate' | 'heavy';
    technicalTermsDetected: string[];
    technicalDensityScore: number;
  } {
    const sentences = splitSentencesWithOffsets(text);
    const words = tokenizeWords(text);
    const totalWords = Math.max(1, words.length);

    const paragraphs = text
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    const paragraphWordCounts = paragraphs.map((p) => countWords(p));
    const pMean =
      paragraphWordCounts.reduce((a, b) => a + b, 0) / Math.max(1, paragraphWordCounts.length);
    const pVar =
      paragraphWordCounts.reduce((acc, w) => acc + Math.pow(w - pMean, 2), 0) /
      Math.max(1, paragraphWordCounts.length);

    const sLengths = sentences.map((s) => s.wordCount);
    const sMean = sLengths.reduce((a, b) => a + b, 0) / Math.max(1, sLengths.length);
    const sVar =
      sLengths.reduce((acc, l) => acc + Math.pow(l - sMean, 2), 0) / Math.max(1, sLengths.length);
    const sStdDev = Math.sqrt(sVar);
    const sCV = sMean > 0 ? sStdDev / sMean : 0;

    const uniqueWords = new Set(words);
    const ttr = uniqueWords.size / totalWords;

    // 2-gram and 3-gram repetition ratios
    const bigramCounts = new Map<string, number>();
    const trigramCounts = new Map<string, number>();
    for (let i = 0; i < words.length - 1; i++) {
      const bg = `${words[i]} ${words[i + 1]}`;
      bigramCounts.set(bg, (bigramCounts.get(bg) || 0) + 1);
      if (i < words.length - 2) {
        const tg = `${words[i]} ${words[i + 1]} ${words[i + 2]}`;
        trigramCounts.set(tg, (trigramCounts.get(tg) || 0) + 1);
      }
    }
    const repeatedBigrams = Array.from(bigramCounts.values()).filter((c) => c > 1).length;
    const repeatedTrigrams = Array.from(trigramCounts.values()).filter((c) => c > 1).length;
    const bigramRepeatRatio = bigramCounts.size > 0 ? repeatedBigrams / bigramCounts.size : 0;
    const trigramRepeatRatio = trigramCounts.size > 0 ? repeatedTrigrams / trigramCounts.size : 0;

    const topRepeatedNGrams = Array.from(trigramCounts.entries())
      .filter(([phrase, count]) => count >= 2 && phrase.split(' ').some((w) => !STOP_WORDS.has(w)))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([phrase, count]) => ({ phrase, count }));

    // Exact / near-duplicate sentences
    const repeatedSentences: RepeatedSegmentLocation[] = [];
    const seenSentenceMap = new Map<string, Array<{ idx: number; token: SentenceToken }>>();
    sentences.forEach((s, idx) => {
      const norm = s.words.join(' ');
      if (s.wordCount >= 5) {
        const list = seenSentenceMap.get(norm) || [];
        list.push({ idx, token: s });
        seenSentenceMap.set(norm, list);
      }
    });
    for (const [, occurrences] of seenSentenceMap.entries()) {
      if (occurrences.length >= 2) {
        repeatedSentences.push({
          text: occurrences[0].token.text,
          count: occurrences.length,
          kind: 'exact-sentence',
          sectionTitles: Array.from(
            new Set(occurrences.map((o) => findSectionForOffset(parsedSections, o.token.start).title))
          ),
          locations: occurrences.map((o) => {
            const sec = findSectionForOffset(parsedSections, o.token.start);
            return {
              sectionIndex: parsedSections.indexOf(sec),
              charOffset: o.token.start,
              snippet: o.token.text.slice(0, 120),
            };
          }),
        });
      }
    }

    // Near-duplicate sentences check (Jaccard >= 0.80)
    const pairedNearDup = new Set<number>();
    for (let i = 0; i < sentences.length && i < 160; i++) {
      if (sentences[i].wordCount < 7 || pairedNearDup.has(i)) continue;
      const matches: Array<{ idx: number; token: SentenceToken }> = [{ idx: i, token: sentences[i] }];
      for (let j = i + 1; j < sentences.length && j < 160; j++) {
        if (sentences[j].wordCount < 7 || pairedNearDup.has(j)) continue;
        if (sentences[i].words.join(' ') === sentences[j].words.join(' ')) continue;
        if (jaccardSimilarity(sentences[i].words, sentences[j].words) >= 0.8) {
          matches.push({ idx: j, token: sentences[j] });
          pairedNearDup.add(j);
        }
      }
      if (matches.length >= 2) {
        pairedNearDup.add(i);
        repeatedSentences.push({
          text: sentences[i].text,
          count: matches.length,
          kind: 'near-duplicate-sentence',
          sectionTitles: Array.from(
            new Set(matches.map((m) => findSectionForOffset(parsedSections, m.token.start).title))
          ),
          locations: matches.map((m) => {
            const sec = findSectionForOffset(parsedSections, m.token.start);
            return {
              sectionIndex: parsedSections.indexOf(sec),
              charOffset: m.token.start,
              snippet: m.token.text.slice(0, 120),
            };
          }),
        });
      }
    }

    // Repeated paragraphs
    const repeatedParagraphs: RepeatedSegmentLocation[] = [];
    const paraMap = new Map<string, Array<{ idx: number; text: string }>>();
    paragraphs.forEach((p, idx) => {
      if (countWords(p) >= 12) {
        const key = tokenizeWords(p).join(' ');
        const arr = paraMap.get(key) || [];
        arr.push({ idx, text: p });
        paraMap.set(key, arr);
      }
    });
    for (const [, list] of paraMap.entries()) {
      if (list.length >= 2) {
        repeatedParagraphs.push({
          text: list[0].text.slice(0, 180),
          count: list.length,
          kind: 'repeated-paragraph',
          sectionTitles: list.map((l) => `Paragraph ${l.idx + 1}`),
          locations: list.map((l) => ({
            sectionIndex: l.idx,
            charOffset: Math.max(0, text.indexOf(l.text)),
            snippet: l.text.slice(0, 120),
          })),
        });
      }
    }

    // Repeated 4-word phrases
    const fourGramLocations = new Map<string, number[]>();
    for (let i = 0; i <= words.length - 4; i++) {
      const slice = words.slice(i, i + 4);
      if (slice.filter((w) => !STOP_WORDS.has(w)).length < 2) continue;
      const phrase = slice.join(' ');
      if (!fourGramLocations.has(phrase)) fourGramLocations.set(phrase, []);
      fourGramLocations.get(phrase)!.push(i);
    }
    const repeatedPhrases: RepeatedSegmentLocation[] = Array.from(fourGramLocations.entries())
      .filter(([, idxs]) => idxs.length >= 2)
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 8)
      .map(([phrase, idxs]) => {
        const regex = new RegExp(escapeRegex(phrase), 'gi');
        const locs: Array<{ sectionIndex: number; charOffset: number; snippet: string }> = [];
        const titles = new Set<string>();
        let m: RegExpExecArray | null;
        while ((m = regex.exec(text)) !== null && locs.length < 5) {
          const sec = findSectionForOffset(parsedSections, m.index);
          titles.add(sec.title);
          locs.push({
            sectionIndex: parsedSections.indexOf(sec),
            charOffset: m.index,
            snippet: text.slice(Math.max(0, m.index - 25), m.index + phrase.length + 25),
          });
        }
        return {
          text: phrase,
          count: idxs.length,
          kind: 'repeated-phrase',
          sectionTitles: Array.from(titles),
          locations: locs,
        };
      });

    // Transitions & formulaic openers counts + offsets
    const lowerText = text.toLowerCase();
    const genericTransitionsFound: Array<{ phrase: string; count: number }> = [];
    for (const phrase of GENERIC_TRANSITIONS) {
      const regex = new RegExp(`\\b${escapeRegex(phrase)}\\b`, 'gi');
      const matches = text.match(regex);
      if (matches && matches.length > 0) {
        genericTransitionsFound.push({ phrase, count: matches.length });
      }
    }
    genericTransitionsFound.sort((a, b) => b.count - a.count);

    const formulaicOpenersFound: Array<{ phrase: string; count: number }> = [];
    for (const phrase of FORMULAIC_OPENERS) {
      const regex = new RegExp(`\\b${escapeRegex(phrase)}\\b`, 'gi');
      const matches = text.match(regex);
      if (matches && matches.length > 0) {
        formulaicOpenersFound.push({ phrase, count: matches.length });
      }
    }

    // Punctuation distribution
    const punctuationDistribution: PunctuationDistribution = {
      periods: (text.match(/\./g) || []).length,
      commas: (text.match(/,/g) || []).length,
      semicolons: (text.match(/;/g) || []).length,
      colons: (text.match(/:/g) || []).length,
      questions: (text.match(/\?/g) || []).length,
      exclamations: (text.match(/!/g) || []).length,
      emDashes: (text.match(/[—–]/g) || []).length,
      parentheses: (text.match(/\(/g) || []).length,
    };

    // Academic citations & technical nomenclature check
    const citations =
      text.match(
        /(\[\s*\d+(?:\s*[-–,]\s*\d+)*\s*\]|\([A-Z][A-Za-z-]+(?:\s+et\s+al\.?)?(?:,\s*|\s+)\d{4}[a-z]?\)|doi:\s*10\.\d{4,9}\/[^\s]+)/g
      ) || [];
    const citationsCount = citations.length;
    const citationRatePer500 = (citationsCount / totalWords) * 500;
    const citationDensity =
      citationRatePer500 >= 4 || citationsCount >= 10
        ? 'heavy'
        : citationRatePer500 >= 1.5 || citationsCount >= 3
        ? 'moderate'
        : citationsCount > 0
        ? 'low'
        : 'none';

    const technicalTermsDetected = SCIENTIFIC_TECHNICAL_TERMS.filter((t) =>
      lowerText.includes(t.toLowerCase())
    );
    const measurementsMatches =
      text.match(/\b\d+(?:\.\d+)?\s*(?:±\s*\d+(?:\.\d+)?\s*)?(?:mg|µg|ug|mL|L|nm|°C|rpm|mV|min|hrs|h|pH|%)\b/g) || [];
    const technicalDensityScore = Math.min(
      100,
      Math.round(technicalTermsDetected.length * 6 + Math.min(40, measurementsMatches.length * 4))
    );

    // Interactive highlighted spans mapped cleanly onto original text
    const highlightedSpans: HighlightedSpan[] = [];
    const usedRanges: Array<[number, number]> = [];
    const overlapsExisting = (s: number, e: number) =>
      usedRanges.some(([us, ue]) => Math.max(s, us) < Math.min(e, ue));

    sentences.forEach((sent, idx) => {
      const sec = findSectionForOffset(parsedSections, sent.start);
      const sentLower = sent.text.toLowerCase();

      // 1) Repeated exact/near-duplicate sentence
      const isRepeatedSent = repeatedSentences.some((rs) =>
        rs.locations.some((l) => Math.abs(l.charOffset - sent.start) < 5)
      );
      if (isRepeatedSent && !overlapsExisting(sent.start, sent.end)) {
        usedRanges.push([sent.start, sent.end]);
        highlightedSpans.push({
          id: `hl-rep-${idx}`,
          start: sent.start,
          end: sent.end,
          text: sent.text,
          sentenceIndex: idx,
          sectionId: sec.id,
          category: 'repetitive-language',
          reason: 'Exact or near-duplicate sentence structure repeated elsewhere in the manuscript.',
          suggestion: 'Consolidate or vary phrasing if duplication was unintended.',
        });
        return;
      }

      // 2) Formulaic academic cliché or multiple generic transitions
      const matchedTrans = GENERIC_TRANSITIONS.filter((t) =>
        new RegExp(`\\b${escapeRegex(t)}\\b`, 'i').test(sentLower)
      );
      const matchedOpener = FORMULAIC_OPENERS.filter((f) =>
        new RegExp(`\\b${escapeRegex(f)}\\b`, 'i').test(sentLower)
      );

      if ((matchedTrans.length > 0 || matchedOpener.length > 0) && !overlapsExisting(sent.start, sent.end)) {
        usedRanges.push([sent.start, sent.end]);
        const phrases = [...matchedTrans, ...matchedOpener].join('", "');
        highlightedSpans.push({
          id: `hl-trans-${idx}`,
          start: sent.start,
          end: sent.end,
          text: sent.text,
          sentenceIndex: idx,
          sectionId: sec.id,
          category: 'generic-transition',
          reason: `Contains generic transition or formulaic phrasing ("${phrases}") associated with high-predictability prose.`,
          suggestion: 'Replace boilerplate signposting with content-specific logical connection.',
        });
        return;
      }

      // 3) Consecutive uniform sentence length pattern (3+ adjacent sentences within +/- 2 words of mean)
      if (
        idx >= 1 &&
        idx + 1 < sentences.length &&
        Math.abs(sent.wordCount - sentences[idx - 1].wordCount) <= 2 &&
        Math.abs(sent.wordCount - sentences[idx + 1].wordCount) <= 2 &&
        sent.wordCount >= 14 &&
        sent.wordCount <= 26 &&
        !overlapsExisting(sent.start, sent.end)
      ) {
        usedRanges.push([sent.start, sent.end]);
        highlightedSpans.push({
          id: `hl-unif-${idx}`,
          start: sent.start,
          end: sent.end,
          text: sent.text,
          sentenceIndex: idx,
          sectionId: sec.id,
          category: 'uniform-sentence-pattern',
          reason: `Uniform cadence cluster (${sent.wordCount} words alongside neighboring ${sentences[idx - 1].wordCount} and ${sentences[idx + 1].wordCount}-word sentences).`,
          suggestion: 'Consider varying sentence length or combining/splitting clauses for natural rhythm.',
        });
        return;
      }

      // 4) Structural repetition (identical first two words across adjacent sentences)
      if (
        idx >= 1 &&
        sent.words.length >= 2 &&
        sentences[idx - 1].words.length >= 2 &&
        sent.words[0] === sentences[idx - 1].words[0] &&
        sent.words[1] === sentences[idx - 1].words[1] &&
        !overlapsExisting(sent.start, sent.end)
      ) {
        usedRanges.push([sent.start, sent.end]);
        highlightedSpans.push({
          id: `hl-struct-${idx}`,
          start: sent.start,
          end: sent.end,
          text: sent.text,
          sentenceIndex: idx,
          sectionId: sec.id,
          category: 'structural-repetition',
          reason: `Repeated sentence opener ("${sent.words[0]} ${sent.words[1]}...") matching preceding sentence.`,
          suggestion: 'Vary sentence opening structure to improve flow.',
        });
        return;
      }

      // 5) Distinctive empirical/technical specificity (positive marker)
      const hasNumericData = /\b\d+(?:\.\d+)?\s*(?:±|%|mg|µg|mL|nm|°C|rpm|p\s*[<>=])/.test(sent.text);
      if (hasNumericData && !overlapsExisting(sent.start, sent.end)) {
        usedRanges.push([sent.start, sent.end]);
        highlightedSpans.push({
          id: `hl-emp-${idx}`,
          start: sent.start,
          end: sent.end,
          text: sent.text,
          sentenceIndex: idx,
          sectionId: sec.id,
          category: 'distinctive-empirical-detail',
          reason: 'Contains concrete empirical measurements or experimental specificity.',
        });
      }
    });

    return {
      metrics: {
        sentenceCount: sentences.length,
        paragraphCount: paragraphs.length,
        avgSentenceLength: Number(sMean.toFixed(1)),
        sentenceLengthStdDev: Number(sStdDev.toFixed(1)),
        sentenceLengthCV: Number(sCV.toFixed(2)),
        minSentenceLength: sLengths.length ? Math.min(...sLengths) : 0,
        maxSentenceLength: sLengths.length ? Math.max(...sLengths) : 0,
        paragraphLengthStats: {
          minWords: paragraphWordCounts.length ? Math.min(...paragraphWordCounts) : 0,
          maxWords: paragraphWordCounts.length ? Math.max(...paragraphWordCounts) : 0,
          meanWords: Number(pMean.toFixed(1)),
          stdDevWords: Number(Math.sqrt(pVar).toFixed(1)),
        },
        uniqueWordCount: uniqueWords.size,
        lexicalDiversityTTR: Number(ttr.toFixed(3)),
        nGramRepetition: {
          bigramRepeatRatio: Number(bigramRepeatRatio.toFixed(3)),
          trigramRepeatRatio: Number(trigramRepeatRatio.toFixed(3)),
          topRepeatedNGrams,
        },
        punctuationDistribution,
        repeatedSentences,
        repeatedParagraphs,
        repeatedPhrases,
        genericTransitionsFound,
        formulaicOpenersFound,
      },
      sentences,
      highlightedSpans,
      citationsCount,
      citationDensity,
      technicalTermsDetected,
      technicalDensityScore,
    };
  }

  /**
   * Analyzes text & builds a complete, scientifically responsible report.
   */
  public static async analyzeDocument(
    req: DocumentAnalysisRequest,
    options?: {
      config?: AIDetectorAdminConfig;
      calibratedProvider?: DetectorProviderConfig | null;
      externalProviderRunner?: (
        provider: DetectorProviderConfig,
        text: string
      ) => Promise<CalibratedExternalProviderResult | null>;
    }
  ): Promise<DocumentAnalysisReport> {
    const startTime = performance.now();
    const config = options?.config;
    const text = String(req.extractedText || '').trim();
    const totalWords = countWords(text);
    const minWords = config?.minWordCount ?? 50;
    const recommendedWords = config?.recommendedWordCount ?? 250;

    if (!text || totalWords < 10) {
      throw new Error(
        `Submitted text has ${totalWords} word(s), which is below the minimum 10 words required for basic linguistic tokenization.`
      );
    }

    const shortTextLimitationApplied = totalWords < recommendedWords;
    const parsedSections = parseDocumentSections(text);
    const {
      metrics,
      sentences,
      highlightedSpans,
      citationsCount,
      citationDensity,
      technicalTermsDetected,
      technicalDensityScore,
    } = this.computeLinguisticMetrics(text, parsedSections);

    // Academic tolerance adjustment (do not penalize formal science, citations, protocols)
    const isAcademicMode = ['research-paper', 'review-article', 'case-report', 'thesis', 'synopsis', 'journal-article'].includes(
      req.analysisMode
    );
    const academicToleranceApplied =
      req.academicContext?.citationHeavyTolerance !== false &&
      (isAcademicMode || citationDensity === 'moderate' || citationDensity === 'heavy' || technicalDensityScore >= 30);

    // Build real section-by-section breakdown + cross-section consistency
    const sections: SectionAnalysis[] = [];
    const consistencyProfiles: CrossSectionConsistencyReport['sectionProfiles'] = [];

    for (const sec of parsedSections) {
      const secSentences = splitSentencesWithOffsets(sec.text);
      const secWords = tokenizeWords(sec.text);
      const secWc = secWords.length || countWords(sec.text);
      const sLens = secSentences.map((s) => s.wordCount);
      const secMean = sLens.reduce((a, b) => a + b, 0) / Math.max(1, sLens.length);
      const secVar = sLens.reduce((acc, l) => acc + Math.pow(l - secMean, 2), 0) / Math.max(1, sLens.length);
      const secStd = Math.sqrt(secVar);
      const secTtr = secWc > 0 ? new Set(secWords).size / secWc : 0;

      const secLower = sec.text.toLowerCase();
      const transHits = GENERIC_TRANSITIONS.reduce((acc, t) => {
        const m = secLower.match(new RegExp(`\\b${escapeRegex(t)}\\b`, 'gi'));
        return acc + (m ? m.length : 0);
      }, 0);
      const openerHits = FORMULAIC_OPENERS.reduce((acc, f) => {
        const m = secLower.match(new RegExp(`\\b${escapeRegex(f)}\\b`, 'gi'));
        return acc + (m ? m.length : 0);
      }, 0);

      const transRatePer100 = secWc > 0 ? ((transHits + openerHits) / secWc) * 100 : 0;
      const sentenceUniformity = Math.max(
        5,
        Math.min(95, Math.round(100 - Math.min(85, secStd * 7.5)))
      );
      const lexicalRepetition = Math.max(
        5,
        Math.min(95, Math.round((1 - Math.min(0.9, secTtr)) * 110))
      );
      const transitionPredictability = Math.max(
        5,
        Math.min(95, Math.round(transRatePer100 * 28))
      );

      // Apply false-positive protection for formal citations / methods / empirical numbers
      const secCitations = (sec.text.match(/(\[\s*\d+(?:\s*[-–,]\s*\d+)*\s*\]|\([A-Z][A-Za-z-]+(?:,\s*|\s+)\d{4}\))/g) || []).length;
      const secCitDensity: 'none' | 'low' | 'moderate' | 'heavy' =
        secCitations >= 5 ? 'heavy' : secCitations >= 2 ? 'moderate' : secCitations > 0 ? 'low' : 'none';

      const penaltyMitigation = academicToleranceApplied && (secCitDensity !== 'none' || technicalDensityScore > 30) ? 12 : 0;
      const compositeRegularity = Math.max(
        0,
        Math.round(
          sentenceUniformity * 0.4 +
            lexicalRepetition * 0.25 +
            transitionPredictability * 0.35 -
            penaltyMitigation
        )
      );

      const characteristicLevel: 'low' | 'moderate' | 'high' | 'mixed' =
        compositeRegularity >= 65 ? 'high' : compositeRegularity >= 42 ? 'moderate' : 'low';

      const formalityMarkers =
        (sec.text.match(/\b(demonstrated|evaluated|observed|respectively|significantly|consequently|furthermore|administered)\b/gi) || [])
          .length;
      const formalityIndex = Math.min(100, Math.round((formalityMarkers / Math.max(1, secWc)) * 1200));

      consistencyProfiles.push({
        sectionId: sec.id,
        sectionName: sec.title,
        avgSentenceLength: Number(secMean.toFixed(1)),
        lexicalDiversityTTR: Number(secTtr.toFixed(2)),
        formalityIndex,
        transitionRatePer100Words: Number(transRatePer100.toFixed(2)),
      });

      const observations: string[] = [
        `Word count: ${secWc} words across ${secSentences.length} sentence(s).`,
        `Sentence cadence: mean ${secMean.toFixed(1)} words/sentence (StdDev ${secStd.toFixed(1)}).`,
        `Lexical diversity (TTR): ${secTtr.toFixed(2)}.`,
      ];
      if (transHits > 0) {
        observations.push(`Generic transition markers occurred ${transHits} time(s) (${transRatePer100.toFixed(1)} per 100 words).`);
      }
      if (secCitations > 0) {
        observations.push(`${secCitations} academic citation pattern(s) recognized and normalized.`);
      }

      sections.push({
        id: sec.id,
        sectionName: sec.title,
        wordCount: secWc,
        startOffset: sec.startOffset,
        endOffset: sec.endOffset,
        characteristicLevel,
        confidence: secWc < 80 ? 'insufficient' : secWc < 200 ? 'low' : 'moderate',
        estimatedRange:
          characteristicLevel === 'high'
            ? 'Elevated Uniformity / Formulaic Patterns'
            : characteristicLevel === 'moderate'
            ? 'Moderate Pattern Regularity'
            : 'High Natural Variance',
        summaryObservations: observations,
        detailedExplanation:
          secWc < minWords
            ? `Section length (${secWc} words) is brief, limiting reliability of statistical variance metrics.`
            : characteristicLevel === 'high'
            ? `Shows relatively even sentence length (StdDev ${secStd.toFixed(1)}) and higher transition/phrase regularity.`
            : characteristicLevel === 'moderate'
            ? `Shows balanced formal academic regularity with standard variance.`
            : `Shows broad sentence length burstiness and context-specific phrasing.`,
        metrics: {
          sentenceUniformity,
          lexicalRepetition,
          transitionPredictability,
          naturalVariance: Math.max(5, 100 - compositeRegularity),
          citationDensity: secCitDensity,
          avgSentenceLength: Number(secMean.toFixed(1)),
          sentenceStdDev: Number(secStd.toFixed(1)),
          lexicalDiversityTTR: Number(secTtr.toFixed(2)),
        },
        sampleExcerpt: sec.text.slice(0, 200),
      });
    }

    // Cross-section consistency & pairwise section similarity
    const meanLengths = consistencyProfiles.map((p) => p.avgSentenceLength);
    const ttrValues = consistencyProfiles.map((p) => p.lexicalDiversityTTR);
    const formalityValues = consistencyProfiles.map((p) => p.formalityIndex);

    const spread = (arr: number[]) =>
      arr.length >= 2 ? Number((Math.max(...arr) - Math.min(...arr)).toFixed(2)) : 0;

    const sentenceLengthSpread = spread(meanLengths);
    const vocabDiversitySpread = spread(ttrValues);
    const formalitySpread = spread(formalityValues);

    const stylisticShiftObservations: string[] = [];
    if (consistencyProfiles.length < 2) {
      stylisticShiftObservations.push(
        'Single passage provided; cross-section comparison requires multiple headings or paragraph blocks.'
      );
    } else {
      if (sentenceLengthSpread > 6) {
        stylisticShiftObservations.push(
          `Notable sentence-length shift (${sentenceLengthSpread.toFixed(1)} words/sentence spread) across sections.`
        );
      } else {
        stylisticShiftObservations.push(
          `Sentence cadence stays tightly consistent (${sentenceLengthSpread.toFixed(1)} words/sentence spread) across sections.`
        );
      }
      if (formalitySpread >= 25) {
        stylisticShiftObservations.push(
          `Formality and transition rate diverge significantly across sections (formality index spread: ${formalitySpread}).`
        );
      }
    }

    const sectionSimilarities: SectionSimilarityPair[] = [];
    for (let i = 0; i < parsedSections.length; i++) {
      for (let j = i + 1; j < parsedSections.length; j++) {
        const wA = tokenizeWords(parsedSections[i].text);
        const wB = tokenizeWords(parsedSections[j].text);
        const overlap = Math.round(jaccardSimilarity(wA, wB) * 100);
        const setB = new Set(wB.filter((w) => !STOP_WORDS.has(w) && w.length > 4));
        const sharedKeyPhrases = Array.from(
          new Set(wA.filter((w) => setB.has(w)))
        ).slice(0, 6);
        sectionSimilarities.push({
          sectionAId: parsedSections[i].id,
          sectionATitle: parsedSections[i].title,
          sectionBId: parsedSections[j].id,
          sectionBTitle: parsedSections[j].title,
          lexicalOverlapScore: overlap,
          sharedKeyPhrases,
          note:
            overlap >= 35
              ? 'Elevated vocabulary overlap between these sections (review for repetitive framing).'
              : 'Normal domain-topical overlap.',
        });
      }
    }

    const consistencyScore = Math.max(
      10,
      Math.min(100, Math.round(100 - sentenceLengthSpread * 4 - formalitySpread * 0.5))
    );
    const consistencyLevel: CrossSectionConsistencyReport['consistencyLevel'] =
      parsedSections.length >= 2 && (sentenceLengthSpread > 7 || formalitySpread >= 30)
        ? 'mixed-style-shifts'
        : consistencyScore >= 72
        ? 'consistent'
        : 'moderately-varied';

    const consistencyReport: CrossSectionConsistencyReport = {
      consistencyLevel,
      consistencyScore,
      formalitySpread,
      sentenceLengthSpread,
      vocabDiversitySpread,
      sectionProfiles: consistencyProfiles,
      stylisticShiftObservations,
      sectionSimilarities,
    };

    // Overall statistical metrics synthesis (NO invented AI probability percentages!)
    const rawUniformity = Math.round(
      Math.max(
        5,
        Math.min(
          95,
          100 - Math.min(80, metrics.sentenceLengthStdDev * 7) + metrics.genericTransitionsFound.length * 3
        )
      )
    );
    const uniformityScore = academicToleranceApplied
      ? Math.max(5, rawUniformity - 10)
      : rawUniformity;

    const totalTransCount = metrics.genericTransitionsFound.reduce((a, b) => a + b.count, 0);
    const transitionPredictabilityScore = Math.min(
      100,
      Math.round((totalTransCount / Math.max(1, metrics.sentenceCount)) * 120)
    );

    const patternReport: WritingPatternReport = {
      uniformityMetric: {
        score: uniformityScore,
        level:
          uniformityScore >= 68
            ? 'high-uniformity'
            : uniformityScore >= 42
            ? 'moderate-uniformity'
            : 'natural-variation',
        description: `Computed sentence length StdDev is ${metrics.sentenceLengthStdDev} words (CV ${metrics.sentenceLengthCV}).`,
      },
      sentenceLengthVariance: {
        score: Math.min(100, Math.round((metrics.sentenceLengthStdDev / 12) * 100)),
        meanLength: metrics.avgSentenceLength,
        stdDeviation: metrics.sentenceLengthStdDev,
        description: `Across ${metrics.sentenceCount} sentences, lengths range from ${metrics.minSentenceLength} to ${metrics.maxSentenceLength} words (mean ${metrics.avgSentenceLength}, StdDev ${metrics.sentenceLengthStdDev}).`,
      },
      vocabularyRepetition: {
        score: Math.min(100, Math.round(metrics.nGramRepetition.trigramRepeatRatio * 400 + (1 - metrics.lexicalDiversityTTR) * 50)),
        lexicalDiversityTTR: metrics.lexicalDiversityTTR,
        description: `${metrics.uniqueWordCount} unique tokens out of ${totalWords} total words (TTR: ${metrics.lexicalDiversityTTR}). Trigram repetition ratio: ${(
          metrics.nGramRepetition.trigramRepeatRatio * 100
        ).toFixed(1)}%.`,
        repetitivePhrasesFound: metrics.repeatedPhrases.map((p) => `${p.text} (×${p.count})`),
      },
      transitionPredictability: {
        score: transitionPredictabilityScore,
        commonTransitionsFound: metrics.genericTransitionsFound.map((t) => `${t.phrase} (×${t.count})`),
        description:
          metrics.genericTransitionsFound.length > 0
            ? `Detected ${totalTransCount} total occurrences of formal transitional connectors across ${metrics.sentenceCount} sentences.`
            : 'No frequent generic transitional connectors flagged.',
      },
      stylisticConsistency: {
        score: consistencyScore,
        description: stylisticShiftObservations.join(' '),
      },
      naturalPersonalTraits: [
        ...(metrics.sentenceLengthStdDev >= 7
          ? [
              {
                trait: 'Varied Sentence Length Cadence',
                evidence: `Standard deviation of ${metrics.sentenceLengthStdDev} words spans ${metrics.minSentenceLength}–${metrics.maxSentenceLength} words.`,
              },
            ]
          : []),
        ...(technicalTermsDetected.length > 0
          ? [
              {
                trait: 'Domain-Specific Scientific Nomenclature',
                evidence: `Recognized specialized terms (${technicalTermsDetected.slice(0, 5).join(', ')}).`,
              },
            ]
          : []),
        ...(metrics.punctuationDistribution.parentheses + metrics.punctuationDistribution.semicolons + metrics.punctuationDistribution.emDashes >= 3
          ? [
              {
                trait: 'Asymmetric Analytical Punctuation',
                evidence: `Uses parentheticals (${metrics.punctuationDistribution.parentheses}), semicolons (${metrics.punctuationDistribution.semicolons}), and dashes (${metrics.punctuationDistribution.emDashes}).`,
              },
            ]
          : []),
      ],
      citationHeavyAdjustment: {
        detectedCitationDensity: citationDensity,
        citationCount: citationsCount,
        falsePositiveRiskMitigated: academicToleranceApplied,
        notes:
          citationsCount > 0
            ? `Recognized ${citationsCount} citation pattern(s) (${citationDensity} density). Academic normalization prevents penalizing standard literature references.`
            : 'No formal citation markers detected; academic domain framing still respected where selected.',
      },
      technicalSectionAdjustment: {
        technicalDensityScore,
        technicalTermsDetected,
        domainContext: req.analysisMode.replace('-', ' '),
        notes:
          technicalTermsDetected.length > 0
            ? `Detected ${technicalTermsDetected.length} specialized terminology family matches; domain nomenclature is never flagged as repetitive AI style.`
            : 'Standard academic vocabulary baseline.',
      },
    };

    // External calibrated provider invocation ONLY if explicitly configured & active
    let externalProviderResult: CalibratedExternalProviderResult | null = null;
    if (options?.calibratedProvider && options.calibratedProvider.isEnabled && options.calibratedProvider.isCalibrated && options.externalProviderRunner) {
      externalProviderResult = await options.externalProviderRunner(options.calibratedProvider, text);
    }

    const hasCalibratedExternalProvider = Boolean(externalProviderResult);

    // Optional AI-assisted qualitative linguistic observation refinement (STRICTLY NO SCORES)
    let aiQualitativeSummary: string | null = null;
    let modelUsed: string | undefined = undefined;
    if (
      req.useAiObservations !== false &&
      config?.allowAiAssistedQualitativeObservations !== false &&
      totalWords >= minWords &&
      IntegrationConfigService.isGeminiAvailable()
    ) {
      try {
        const client = IntegrationConfigService.getGeminiClient();
        const activeModel = config?.activeAiModel || 'gemini-4-hydrogen';
        const prompt = `You are a scientific linguistic editor. Review these ALREADY COMPUTED metrics for a ${req.analysisMode} text (${totalWords} words):
- Mean sentence length: ${metrics.avgSentenceLength} words (StdDev: ${metrics.sentenceLengthStdDev})
- Lexical diversity (TTR): ${metrics.lexicalDiversityTTR}
- Generic transitions count: ${totalTransCount}
- Repeated phrases count: ${metrics.repeatedPhrases.length}
- Academic citation count: ${citationsCount}
- Consistency across sections: ${consistencyLevel}

Excerpt:
"""
${text.slice(0, 6000)}
"""

Write a concise, objective 2-sentence qualitative observation about sentence rhythm, transitions, and clarity.
STRICT PROHIBITIONS:
- Do NOT output any percentage, probability, likelihood score, or verdict claiming AI authorship or human authorship.
- Treat this strictly as descriptive linguistic stylometry.
Return plain text (2 sentences max).`;

        const resp = await client.models.generateContent({
          model: activeModel,
          contents: prompt,
        });
        const candidate = (resp.text || '').trim();
        // Safeguard: strip if model accidentally wrote a percentage
        if (candidate && !/\b\d{1,3}\s*%\s*(ai|human|generated)/i.test(candidate)) {
          aiQualitativeSummary = candidate;
          modelUsed = activeModel;
        }
      } catch {
        // Qualitative observation is optional; deterministic report proceeds cleanly
      }
    }

    // Category classification (descriptive linguistic summary unless short or calibrated provider present)
    let estimateCategory: WritingAnalysisEstimateCategory = 'linguistic-pattern-summary';
    let estimateCategoryLabel = 'Linguistic Pattern Profile (No Authorship Claim)';
    let confidenceLevel: ConfidenceLevel = shortTextLimitationApplied ? 'low' : 'moderate';

    if (totalWords < minWords || sentences.length < 3) {
      estimateCategory = 'insufficient-length';
      estimateCategoryLabel = 'Short Passage — Limited Statistical Sample';
      confidenceLevel = 'insufficient';
    } else if (hasCalibratedExternalProvider && externalProviderResult) {
      estimateCategory = uniformityScore >= 68 ? 'possibly-ai-assisted' : 'mixed-collaborative';
      estimateCategoryLabel = `Calibrated External Result: ${externalProviderResult.scoreLabel}`;
      confidenceLevel = 'moderate';
    } else if (consistencyLevel === 'mixed-style-shifts') {
      estimateCategory = 'mixed-collaborative';
      estimateCategoryLabel = 'Mixed Writing Patterns Across Sections';
    } else if (uniformityScore >= 68 && totalTransCount >= 3) {
      estimateCategory = 'possibly-ai-assisted';
      estimateCategoryLabel = 'Elevated Uniformity & Predictable Transition Patterns';
    } else if (uniformityScore < 42 && metrics.sentenceLengthStdDev >= 6.5) {
      estimateCategory = 'likely-human';
      estimateCategoryLabel = 'Varied Syntactic & Empirical Pattern Profile';
    }

    const overallSummary = [
      `Evaluated ${totalWords} words across ${metrics.sentenceCount} sentences and ${metrics.paragraphCount} paragraph(s) (${metrics.avgSentenceLength} words/sentence mean, StdDev ${metrics.sentenceLengthStdDev}, TTR ${metrics.lexicalDiversityTTR}).`,
      shortTextLimitationApplied
        ? `Notice: Passage contains fewer than the recommended ${recommendedWords} words; statistical pattern indicators have wider natural variance on short samples.`
        : consistencyLevel === 'mixed-style-shifts'
        ? 'Detected measurable stylistic and sentence-length shifts between document sections.'
        : uniformityScore >= 68
        ? 'Observed relatively uniform sentence lengths and recurring transitional connectives.'
        : 'Observed varied sentence pacing and authentic lexical distribution.',
      aiQualitativeSummary ? aiQualitativeSummary : '',
    ]
      .filter(Boolean)
      .join(' ');

    const humanVsAiComparison: HumanVsAiComparison = {
      humanCharacteristics: [
        {
          trait: 'Sentence Cadence Spread',
          description: 'Natural variation across short and extended sentences.',
          observedEvidence: `Measured StdDev of ${metrics.sentenceLengthStdDev} words (${metrics.minSentenceLength}–${metrics.maxSentenceLength} words).`,
        },
        ...(technicalTermsDetected.length > 0
          ? [
              {
                trait: 'Technical & Empirical Anchoring',
                description: 'Domain nomenclature and numerical units preserved without penalty.',
                observedEvidence: `${technicalTermsDetected.length} scientific terms detected.`,
              },
            ]
          : []),
      ],
      aiCharacteristics: [
        {
          trait: 'Recurring Transitional Signposts',
          description: 'Formal paragraph connectors that increase rhetorical predictability.',
          observedEvidence:
            metrics.genericTransitionsFound.length > 0
              ? metrics.genericTransitionsFound
                  .slice(0, 5)
                  .map((t) => `${t.phrase} (×${t.count})`)
                  .join(', ')
              : 'Minimal generic transitions detected.',
        },
      ],
      comparisonTraits: EDUCATIONAL_COMPARISON_MATRIX,
    };

    const mixedWritingDetail: MixedWritingDetail = {
      isMixed: consistencyLevel === 'mixed-style-shifts',
      mixedProbability:
        consistencyLevel === 'mixed-style-shifts'
          ? 'high'
          : consistencyLevel === 'moderately-varied'
          ? 'moderate'
          : 'low',
      detectedComposition: stylisticShiftObservations.join(' '),
      humanAuthoredSegmentsEstimate: hasCalibratedExternalProvider
        ? 'See calibrated external provider report'
        : 'Not estimated (authorship attribution requires validated calibration)',
      aiAssistedSegmentsEstimate: hasCalibratedExternalProvider
        ? 'See calibrated external provider report'
        : 'Not estimated (linguistic patterns only)',
      disclaimer: MANDATORY_AI_DETECTOR_DISCLAIMER,
    };

    // Actionable suggestions built directly from real highlighted spans
    const qualityImprovements: QualityImprovementSuggestion[] = [];
    const transHl = highlightedSpans.find((h) => h.category === 'generic-transition');
    if (transHl) {
      qualityImprovements.push({
        id: 'sug-trans-1',
        category: 'academic-flow',
        title: 'Vary Formulaic Transitional Connectors',
        originalSnippet: transHl.text,
        improvedSuggestion:
          'Use the Open Writing Improvement Workbench button to generate side-by-side transitions grounded in the preceding data rather than generic adverbs.',
        rationale: transHl.reason,
        ethicalNotice: 'Legitimate editorial refinement for scholarly clarity and flow.',
      });
    }
    const unifHl = highlightedSpans.find((h) => h.category === 'uniform-sentence-pattern');
    if (unifHl) {
      qualityImprovements.push({
        id: 'sug-unif-1',
        category: 'variation',
        title: 'Break Up Uniform Consecutive Sentence Lengths',
        originalSnippet: unifHl.text,
        improvedSuggestion:
          'Select this excerpt in the Writing Improvement Assistant to vary clause cadence while preserving every citation and numerical figure.',
        rationale: unifHl.reason,
        ethicalNotice: 'Improves readability and rhetorical pacing.',
      });
    }
    if (metrics.repeatedSentences.length > 0 || metrics.repeatedPhrases.length > 0) {
      qualityImprovements.push({
        id: 'sug-rep-1',
        category: 'repetition',
        title: 'Consolidate Repeated Phrases & Clauses',
        originalSnippet:
          metrics.repeatedSentences[0]?.text ||
          metrics.repeatedPhrases[0]?.text ||
          sentences[0]?.text ||
          text.slice(0, 140),
        improvedSuggestion:
          'Review repeated segments in the Repetition tab and trim redundant restatements across sections.',
        rationale: 'Eliminating unintended repetition tightens manuscript conciseness.',
        ethicalNotice: 'Standard peer-review editorial refinement.',
      });
    }

    const processingTimeMs = Math.max(1, parseFloat((performance.now() - startTime).toFixed(2)));
    const retentionDays = config?.privacyRetentionDays ?? 30;
    const rawRetained = Boolean(config?.retainRawSubmittedText);

    return {
      id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId: req.userId || 'anonymous',
      documentId: req.documentId,
      inputSource: req.inputSource || 'paste',
      documentName: req.documentName || 'Untitled_Submission.txt',
      fileType: req.fileType || 'text/plain',
      fileSizeBytes: req.fileSizeBytes || Buffer.byteLength(text, 'utf8'),
      pageCount: Math.max(1, req.pageCount || 1),
      wordCount: totalWords,
      charCount: text.length,
      isOcrExtracted: Boolean(req.isOcrExtracted),
      extractionStatus: req.extractionStatus || 'complete',
      coverageNote: req.coverageNote,
      ocrNotice: req.isOcrExtracted
        ? 'Source text includes OCR-derived text; typographical artifacts may affect linguistic metrics.'
        : undefined,
      analysisMode: req.analysisMode,
      selectedSectionsOnly: Boolean(req.selectedSectionsOnly),
      analyzedSectionLabels: req.analyzedSectionLabels,
      extractedText: text,
      rawTextRetained: rawRetained,
      retentionPolicyDays: retentionDays,
      retentionNotice: rawRetained
        ? `Summary report metadata retained for ${retentionDays} days under workspace policy.`
        : `Privacy-minimal storage: Full raw submitted text is NOT persisted in database history; only computed linguistic metrics, section breakdowns, and report summaries are retained for up to ${retentionDays} days.`,
      unreadableSectionsNotice: req.coverageNote,
      shortTextLimitationApplied,
      analysisMethod: hasCalibratedExternalProvider
        ? 'statistical-plus-calibrated-provider'
        : modelUsed
        ? 'statistical-plus-ai-observations'
        : 'statistical-linguistic-only',
      providerUsed: hasCalibratedExternalProvider && externalProviderResult
        ? externalProviderResult.providerName
        : 'RxScholar Deterministic Statistical & Linguistic Analyzer',
      modelVersion: modelUsed || 'stylometry-v2.0',
      hasCalibratedExternalProvider,
      externalProviderResult,
      estimateCategory,
      estimateCategoryLabel,
      estimatedRange: hasCalibratedExternalProvider && externalProviderResult
        ? {
            minPercent: externalProviderResult.scoreValue,
            maxPercent: externalProviderResult.scoreValue,
            hasCalibratedScore: true,
            label: externalProviderResult.scoreLabel,
            explanation: externalProviderResult.calibrationNote,
          }
        : {
            hasCalibratedScore: false,
            label: LINGUISTIC_ONLY_BANNER_LABEL,
            explanation:
              'Deterministic linguistic and statistical stylometry measures structural variance, TTR, n-gram repetition, and transitional patterns without assigning an uncalibrated AI probability percentage.',
          },
      confidenceLevel,
      overallSummary,
      importantNotice: MANDATORY_AI_DETECTOR_DISCLAIMER,
      mandatoryDisclaimer: MANDATORY_AI_DETECTOR_DISCLAIMER,
      computedMetrics: metrics,
      highlightedSpans,
      consistencyReport,
      sections,
      patternReport,
      humanVsAiComparison,
      mixedWritingDetail,
      qualityImprovements,
      limitations: [
        ...(shortTextLimitationApplied
          ? [
              `Short-Text Sample Limitation: Submitted ${totalWords} words is under the recommended ${recommendedWords}-word minimum for stable stylometric inference.`,
            ]
          : []),
        ...(req.extractionStatus === 'partial'
          ? [
              req.coverageNote ||
                'Partial Document Coverage: Only selectable text portions of the uploaded file were analyzed.',
            ]
          : []),
        ...STANDARD_DETECTOR_LIMITATIONS,
      ],
      analyzedAt: new Date().toISOString(),
      processingTimeMs,
    };
  }

  /**
   * Separated Plagiarism / Similarity Checker.
   * Never fabricates external matches when no similarity provider is connected.
   */
  public static async runPlagiarismCheck(params: {
    documentName: string;
    text: string;
    similarityProvider?: DetectorProviderConfig | null;
    externalSimilarityRunner?: (
      provider: DetectorProviderConfig,
      text: string
    ) => Promise<PlagiarismCheckResult>;
  }): Promise<PlagiarismCheckResult> {
    const cleanText = String(params.text || '').trim();
    const wc = countWords(cleanText);
    const parsed = parseDocumentSections(cleanText);
    const { metrics } = this.computeLinguisticMetrics(cleanText, parsed);

    const internalNotes: string[] = [];
    if (metrics.repeatedSentences.length > 0) {
      internalNotes.push(
        `Detected ${metrics.repeatedSentences.length} repeated or near-duplicate sentence group(s) within this manuscript itself.`
      );
    }
    if (metrics.repeatedParagraphs.length > 0) {
      internalNotes.push(
        `Detected ${metrics.repeatedParagraphs.length} duplicated paragraph(s) within this manuscript itself.`
      );
    }

    const provider = params.similarityProvider;
    if (!provider || !provider.isEnabled || provider.connectionStatus === 'unconfigured' || !provider.endpointUrl) {
      return {
        id: `plag_${Date.now()}`,
        documentName: params.documentName,
        wordCount: wc,
        providerConfigured: false,
        status: 'not_configured',
        matchedSources: [],
        internalSelfOverlapNotes: internalNotes,
        notice: PLAGIARISM_UNCONFIGURED_NOTICE,
        limitations: [
          'AI linguistic pattern detection and external plagiarism/source similarity checking are independent processes.',
          'RxScholar does not fabricate web or journal similarity percentages when no external similarity index API is connected.',
          'Configure an external similarity API in Settings → API & Integrations to enable cross-corpus matching.',
        ],
        checkedAt: new Date().toISOString(),
      };
    }

    if (params.externalSimilarityRunner) {
      return params.externalSimilarityRunner(provider, cleanText);
    }

    return {
      id: `plag_${Date.now()}`,
      documentName: params.documentName,
      wordCount: wc,
      providerConfigured: false,
      providerName: provider.name,
      status: 'not_configured',
      matchedSources: [],
      internalSelfOverlapNotes: internalNotes,
      notice: PLAGIARISM_UNCONFIGURED_NOTICE,
      limitations: ['External similarity API runner not attached.'],
      checkedAt: new Date().toISOString(),
    };
  }

  /**
   * Legitimate Academic Writing Improvement Workbench (Side-by-Side Diffs, 10 Editorial Goals).
   * Strictly rejects detector-evasion prompts and preserves scientific meaning, numbers & citations.
   */
  public static async improveWritingWithDiff(params: {
    text: string;
    goal: WritingImprovementGoal;
    audience?: string;
    activeModel?: string;
  }): Promise<WritingImprovementResponse> {
    const rawText = String(params.text || '').trim();
    if (!rawText) {
      throw new Error('Input text is required for writing improvement.');
    }

    const normalizedGoal = String(params.goal || 'improve-clarity').toLowerCase();
    if (/bypass|evade|undetectable|fool|spoof|humanize/i.test(normalizedGoal)) {
      throw new Error(
        'Writing improvement assistant only supports legitimate scholarly clarity, grammar, repetition, and flow enhancements.'
      );
    }

    const preservedCitations = Array.from(
      new Set(
        rawText.match(
          /(\[\s*\d+(?:\s*[-–,]\s*\d+)*\s*\]|\([A-Z][A-Za-z-]+(?:\s+et\s+al\.?)?(?:,\s*|\s+)\d{4}[a-z]?\))/g
        ) || []
      )
    );
    const preservedTechnicalTerms = SCIENTIFIC_TECHNICAL_TERMS.filter((t) =>
      rawText.toLowerCase().includes(t.toLowerCase())
    );

    const audience = params.audience || 'Academic Peer-Review';
    const sentences = splitSentencesWithOffsets(rawText).slice(0, 12);

    if (IntegrationConfigService.isGeminiAvailable()) {
      try {
        const client = IntegrationConfigService.getGeminiClient();
        const model = params.activeModel || 'gemini-4-hydrogen';
        const prompt = `You are an expert academic scientific editor. Improve the text for the requested legitimate editorial goal while STRICTLY preserving every scientific fact, numerical measurement, unit, chemical name, and citation marker (${preservedCitations.join(', ') || 'all citations'}).

EDITORIAL GOAL: ${params.goal}
AUDIENCE: ${audience}

INPUT TEXT:
"""
${rawText.slice(0, 7000)}
"""

STRICT RULES:
1. Do NOT invent data, alter numbers/units, remove citations, or soften scientific meaning.
2. Do NOT introduce intentional errors or obfuscations.
3. Return sentence-by-sentence or clause-by-clause diffs so the user can accept/reject individually.

Return ONLY valid JSON:
{
  "improvedText": "complete revised text",
  "segments": [
    {
      "originalText": "original sentence or clause",
      "suggestedText": "improved sentence or clause",
      "reason": "brief editorial rationale (e.g. removed redundant filler, clarified active subject)"
    }
  ],
  "changesSummary": ["change 1", "change 2", "change 3"],
  "readabilityImprovement": "1-sentence summary of clarity and structural gains"
}`;

        const resp = await client.models.generateContent({
          model,
          contents: prompt,
          config: { responseMimeType: 'application/json' },
        });
        const parsed = JSON.parse(resp.text || '{}');
        const segments: WritingImprovementSegmentDiff[] = Array.isArray(parsed.segments) && parsed.segments.length > 0
          ? parsed.segments.map((s: any, idx: number) => ({
              id: `seg_${idx + 1}`,
              originalText: String(s.originalText || ''),
              suggestedText: String(s.suggestedText || s.originalText || ''),
              reason: String(s.reason || 'Clarity and flow refinement'),
              status: 'pending' as const,
            }))
          : [
              {
                id: 'seg_1',
                originalText: rawText,
                suggestedText: String(parsed.improvedText || rawText),
                reason: `Editorial refinement (${params.goal})`,
                status: 'pending' as const,
              },
            ];

        return {
          improvedText: String(parsed.improvedText || rawText),
          goal: params.goal,
          audience,
          segments,
          changesSummary: Array.isArray(parsed.changesSummary)
            ? parsed.changesSummary.map(String)
            : ['Enhanced clarity, flow, and academic precision while preserving empirical terminology.'],
          readabilityImprovement: String(
            parsed.readabilityImprovement || 'Improved scholarly readability while preserving citations and technical figures.'
          ),
          preservedTechnicalTerms,
          preservedCitations,
          ethicalDisclaimer:
            'Legitimate editorial revision designed to improve grammar, clarity, repetition, and scholarly readability.',
          modelUsed: model,
        };
      } catch {
        // Fall through to deterministic editorial engine below
      }
    }

    // Deterministic editorial transformer (preserves all numbers, units, and citations)
    const deterministicSegments: WritingImprovementSegmentDiff[] = (
      sentences.length > 0
        ? sentences
        : [{ text: rawText, start: 0, end: rawText.length, wordCount: countWords(rawText), words: [] }]
    ).map((sent, idx) => {
      let revised = sent.text;
      let reason = 'Retained original phrasing (already clear and well-structured).';

      if (/\b(?:it is worth noting that|it should be noted that)\s*/i.test(revised)) {
        revised = revised.replace(/\b(?:it is worth noting that|it should be noted that)\s*/gi, 'Notably, ');
        reason = 'Removed wordy anticipatory filler phrase while retaining core claim.';
      }
      if (/\bplays a (?:crucial|pivotal|vital) role in\b/i.test(revised)) {
        revised = revised.replace(/\bplays a (?:crucial|pivotal|vital) role in\b/gi, 'is central to');
        reason = 'Replaced overused cliché with concise academic verb phrasing.';
      }
      if (/^Furthermore,\s+/i.test(revised) && idx > 0) {
        revised = revised.replace(/^Furthermore,\s+/i, 'In parallel, ');
        reason = 'Diversified recurring "Furthermore" transition to vary paragraph flow.';
      } else if (/^Moreover,\s+/i.test(revised) && idx > 0) {
        revised = revised.replace(/^Moreover,\s+/i, 'Extending this observation, ');
        reason = 'Substituted generic "Moreover" connector with specific logical bridge.';
      } else if (/^In conclusion,\s+/i.test(revised)) {
        revised = revised.replace(/^In conclusion,\s+/i, 'Collectively, ');
        reason = 'Replaced formulaic closing signpost with analytical synthesis.';
      } else if (/\bfurther studies are warranted to\b/i.test(revised)) {
        revised = revised.replace(/\bfurther studies are warranted to\b/gi, 'additional investigation is needed to');
        reason = 'Refined boilerplate closing phrasing.';
      } else if (/\bin order to\b/i.test(revised)) {
        revised = revised.replace(/\bin order to\b/gi, 'to');
        reason = 'Tightened wordy prepositional construction ("in order to" → "to").';
      }

      return {
        id: `seg_${idx + 1}`,
        originalText: sent.text,
        suggestedText: revised,
        reason,
        status: 'pending' as const,
      };
    });

    const improvedText = deterministicSegments.map((s) => s.suggestedText).join(' ');
    const editedCount = deterministicSegments.filter((s) => s.originalText !== s.suggestedText).length;

    return {
      improvedText,
      goal: params.goal,
      audience,
      segments: deterministicSegments,
      changesSummary:
        editedCount > 0
          ? [
              `Refined ${editedCount} sentence(s) for goal "${params.goal}".`,
              'Removed boilerplate fillers and repetitive transition adverbs.',
              'Preserved all empirical figures, scientific terms, and academic citations.',
            ]
          : [
              'Evaluated sentence structure and academic register.',
              'Existing phrasing already demonstrates clean conciseness with preserved terminology.',
            ],
      readabilityImprovement: `Completed deterministic ${params.goal} editorial pass across ${deterministicSegments.length} sentence(s).`,
      preservedTechnicalTerms,
      preservedCitations,
      ethicalDisclaimer:
        'Legitimate editorial revision designed to improve grammar, clarity, repetition, and scholarly readability.',
      modelUsed: 'deterministic-editorial-v2',
    };
  }
}
