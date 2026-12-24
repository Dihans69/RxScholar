import mammoth from 'mammoth';
import {
  AlignmentType,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { DocumentSection, RxDocument, WritingReference } from '../types/writingStudioTypes';
import {
  buildSectionsFromPlainText,
  compileDocumentMarkdown,
  countWordsFromText,
  formatBibliographyEntry,
  parseBibtexContent,
  parseRisContent,
  serializeToBibtex,
  serializeToRis,
  stripHtmlToText,
} from '../utils/citationFormatter';

export interface ImportedDocumentPayload {
  title: string;
  rawText: string;
  htmlContent?: string;
  sections: DocumentSection[];
  references: WritingReference[];
  detectedFormat: string;
  warnings: string[];
  csvHeaders?: string[];
  csvRows?: string[][];
}

export function sanitizeServerHtml(html: string): string {
  return (html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[\s\S]*?>/gi, '')
    .replace(/on\w+="[^"]*"/gi, '')
    .replace(/on\w+='[^']*'/gi, '')
    .replace(/javascript:/gi, '');
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parseCsvLines(csvText: string): { headers: string[]; rows: string[][] } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { headers: [], rows: [] };
  const splitLine = (line: string) =>
    line
      .split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/)
      .map((cell) => cell.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));
  return {
    headers: splitLine(lines[0]),
    rows: lines.slice(1).map(splitLine),
  };
}

export class DocumentExportImportService {
  public static async importUploadedFile(input: {
    fileName: string;
    mimeType?: string;
    contentBase64?: string;
    textContent?: string;
    ownerId?: string;
  }): Promise<ImportedDocumentPayload> {
    const fileName = String(input.fileName || 'imported-document.txt');
    const lower = fileName.toLowerCase();
    const ownerId = input.ownerId || 'local';
    const baseTitle = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Imported Manuscript';
    const warnings: string[] = [];

    const buffer = input.contentBase64
      ? Buffer.from(input.contentBase64.replace(/^data:[^;]+;base64,/, ''), 'base64')
      : Buffer.from(input.textContent || '', 'utf8');

    // 1. DOCX via mammoth
    if (lower.endsWith('.docx') || input.mimeType?.includes('wordprocessingml')) {
      const htmlRes = await mammoth.convertToHtml({ buffer });
      const textRes = await mammoth.extractRawText({ buffer });
      const safeHtml = sanitizeServerHtml(htmlRes.value || '');
      const rawText = (textRes.value || stripHtmlToText(safeHtml)).trim();
      if (!rawText) {
        warnings.push('The DOCX file contained no extractable paragraph text.');
      }
      if (htmlRes.messages?.length) {
        warnings.push(...htmlRes.messages.slice(0, 5).map((m) => m.message));
      }
      // Split by h1/h2 if present in HTML
      const headingSplits = safeHtml.split(/<(h1|h2)[^>]*>([\s\S]*?)<\/\1>/gi);
      const sections: DocumentSection[] = [];
      if (headingSplits.length >= 4) {
        let order = 1;
        if (headingSplits[0].trim()) {
          const introText = stripHtmlToText(headingSplits[0]);
          if (introText) {
            sections.push({
              id: `sec_docx_${order}`,
              title: 'Overview',
              content: introText,
              htmlContent: headingSplits[0],
              order: order++,
              originType: 'user-provided',
              status: 'draft',
              enabled: true,
              wordCount: countWordsFromText(introText),
            });
          }
        }
        for (let i = 1; i < headingSplits.length; i += 3) {
          const headingText = stripHtmlToText(headingSplits[i + 1] || '');
          const bodyHtml = headingSplits[i + 2] || '';
          const bodyText = stripHtmlToText(bodyHtml);
          if (headingText || bodyText) {
            sections.push({
              id: `sec_docx_${order}`,
              title: headingText || `Section ${order}`,
              content: bodyText,
              htmlContent: bodyHtml || `<p>${escapeHtml(bodyText)}</p>`,
              order: order++,
              originType: 'user-provided',
              status: bodyText ? 'draft' : 'not-started',
              enabled: true,
              wordCount: countWordsFromText(bodyText),
            });
          }
        }
      }
      return {
        title: baseTitle,
        rawText,
        htmlContent: safeHtml,
        sections: sections.length > 0 ? sections : buildSectionsFromPlainText(rawText),
        references: [],
        detectedFormat: 'docx',
        warnings,
      };
    }

    // 2. PDF via pdfjs-dist
    if (lower.endsWith('.pdf') || input.mimeType === 'application/pdf') {
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      const loadingTask = pdfjs.getDocument({
        data: new Uint8Array(buffer),
        useSystemFonts: true,
      });
      const pdf = await loadingTask.promise;
      const pageTexts: string[] = [];
      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        const strings = (content.items || [])
          .map((item: any) => (typeof item.str === 'string' ? item.str : ''))
          .filter(Boolean);
        const pageStr = strings.join(' ').replace(/\s+/g, ' ').trim();
        if (pageStr) pageTexts.push(pageStr);
      }
      const rawText = pageTexts.join('\n\n').trim();
      if (!rawText) {
        warnings.push(
          'No selectable text found in this PDF. It appears to be a scanned or image-only PDF without embedded OCR text.'
        );
      }
      const sections: DocumentSection[] =
        pageTexts.length > 0
          ? pageTexts.map((txt, idx) => ({
              id: `sec_pdf_${idx + 1}`,
              title: `PDF Page ${idx + 1}`,
              content: txt,
              htmlContent: `<p>${escapeHtml(txt)}</p>`,
              order: idx + 1,
              originType: 'user-provided',
              status: 'draft',
              enabled: true,
              wordCount: countWordsFromText(txt),
            }))
          : [
              {
                id: 'sec_pdf_empty',
                title: 'Imported PDF (No Extractable Text)',
                content: '',
                htmlContent: '<p>No selectable text was found in this PDF (image-only scan).</p>',
                order: 1,
                originType: 'user-provided',
                status: 'not-started',
                enabled: true,
                wordCount: 0,
              },
            ];
      return {
        title: baseTitle,
        rawText,
        sections,
        references: [],
        detectedFormat: 'pdf',
        warnings,
      };
    }

    const utfText = input.textContent !== undefined ? input.textContent : buffer.toString('utf8');

    // 3. RIS
    if (lower.endsWith('.ris')) {
      const refs = parseRisContent(utfText, ownerId);
      if (refs.length === 0) warnings.push('No valid RIS reference blocks (TY  - ... ER  -) were detected.');
      return {
        title: `${baseTitle} (RIS References)`,
        rawText: utfText,
        sections: [],
        references: refs,
        detectedFormat: 'ris',
        warnings,
      };
    }

    // 4. BibTeX
    if (lower.endsWith('.bib') || lower.endsWith('.bibtex')) {
      const refs = parseBibtexContent(utfText, ownerId);
      if (refs.length === 0) warnings.push('No valid BibTeX entries (@article{...}) were detected.');
      return {
        title: `${baseTitle} (BibTeX References)`,
        rawText: utfText,
        sections: [],
        references: refs,
        detectedFormat: 'bibtex',
        warnings,
      };
    }

    // 5. CSV Table Data
    if (lower.endsWith('.csv') || input.mimeType === 'text/csv') {
      const { headers, rows } = parseCsvLines(utfText);
      const mdTable =
        headers.length > 0
          ? `| ${headers.join(' | ')} |\n| ${headers.map(() => '---').join(' | ')} |\n${rows
              .map((r) => `| ${r.join(' | ')} |`)
              .join('\n')}`
          : utfText;
      return {
        title: baseTitle,
        rawText: utfText,
        sections: [
          {
            id: 'sec_csv_1',
            title: 'Imported Experimental / Research Table',
            content: mdTable,
            order: 1,
            originType: 'user-provided',
            status: 'draft',
            enabled: true,
            wordCount: countWordsFromText(mdTable),
            visuals:
              headers.length > 0
                ? [
                    {
                      id: `tbl_imp_${Date.now()}`,
                      type: 'table',
                      title: baseTitle,
                      caption: 'Imported from user CSV dataset.',
                      figureNumber: 'Table 1',
                      origin: 'user-uploaded',
                      tableHeaders: headers,
                      tableRows: rows,
                    },
                  ]
                : [],
          },
        ],
        references: [],
        detectedFormat: 'csv',
        warnings,
        csvHeaders: headers,
        csvRows: rows,
      };
    }

    // 6. Markdown / TXT / HTML
    if (lower.endsWith('.html') || lower.endsWith('.htm')) {
      const safeHtml = sanitizeServerHtml(utfText);
      const plain = stripHtmlToText(safeHtml);
      return {
        title: baseTitle,
        rawText: plain,
        htmlContent: safeHtml,
        sections: buildSectionsFromPlainText(plain),
        references: [],
        detectedFormat: 'html',
        warnings,
      };
    }

    return {
      title: baseTitle,
      rawText: utfText,
      sections: buildSectionsFromPlainText(utfText),
      references: [],
      detectedFormat: lower.endsWith('.md') ? 'markdown' : 'txt',
      warnings,
    };
  }

  public static async exportDocument(
    doc: RxDocument,
    format: 'docx' | 'txt' | 'md' | 'html' | 'ris' | 'bibtex'
  ): Promise<{
    fileName: string;
    mimeType: string;
    contentBase64?: string;
    textContent?: string;
  }> {
    const safeSlug = (doc.title || 'rxscholar-document')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 60) || 'rxscholar-document';

    if (format === 'ris') {
      const textContent = serializeToRis(doc.references || []);
      return { fileName: `${safeSlug}.ris`, mimeType: 'application/x-research-info-systems', textContent };
    }

    if (format === 'bibtex') {
      const textContent = serializeToBibtex(doc.references || []);
      return { fileName: `${safeSlug}.bib`, mimeType: 'application/x-bibtex', textContent };
    }

    if (format === 'md') {
      const textContent = compileDocumentMarkdown(doc);
      return { fileName: `${safeSlug}.md`, mimeType: 'text/markdown;charset=utf-8', textContent };
    }

    if (format === 'txt') {
      const textContent = stripHtmlToText(compileDocumentMarkdown(doc));
      return { fileName: `${safeSlug}.txt`, mimeType: 'text/plain;charset=utf-8', textContent };
    }

    if (format === 'html') {
      const sectionsHtml = (doc.sections || [])
        .filter((s) => s.enabled !== false)
        .map((s) => {
          const bodyHtml = s.htmlContent?.trim()
            ? sanitizeServerHtml(s.htmlContent)
            : `<p>${escapeHtml(s.content || '').replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br/>')}</p>`;
          const visualsHtml = (s.visuals || [])
            .map((v, idx) => {
              if (v.tableHeaders?.length && v.tableRows?.length) {
                return `<figure><table><thead><tr>${v.tableHeaders
                  .map((h) => `<th>${escapeHtml(h)}</th>`)
                  .join('')}</tr></thead><tbody>${v.tableRows
                  .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`)
                  .join('')}</tbody></table><figcaption>${escapeHtml(v.figureNumber || `Table ${idx + 1}`)}: ${escapeHtml(v.title)}${v.caption ? ` — ${escapeHtml(v.caption)}` : ''}</figcaption></figure>`;
              }
              return `<figure><figcaption>${escapeHtml(v.figureNumber || `Figure ${idx + 1}`)}: ${escapeHtml(v.title)}${v.caption ? ` — ${escapeHtml(v.caption)}` : ''}</figcaption></figure>`;
            })
            .join('');
          return `<section><h2>${escapeHtml(s.title)}</h2>${bodyHtml}${visualsHtml}</section>`;
        })
        .join('\n');

      const refsHtml =
        doc.references && doc.references.length > 0
          ? `<section><h2>References</h2><ol>${doc.references
              .map(
                (r, idx) =>
                  `<li>${escapeHtml(formatBibliographyEntry(r, idx + 1, doc.citationStyle || 'Vancouver', doc.customCitationFormat))}</li>`
              )
              .join('')}</ol></section>`
          : '';

      const htmlDoc = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><title>${escapeHtml(
        doc.title
      )}</title><style>body{font-family:Georgia,serif;max-width:800px;margin:40px auto;line-height:1.6;color:#111827;padding:0 24px}h1{font-size:24px;margin-bottom:6px}h2{font-size:18px;border-bottom:1px solid #e5e7eb;padding-bottom:4px;margin-top:24px}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{border:1px solid #d1d5db;padding:6px 8px;text-align:left;font-size:13px}figcaption{font-size:12px;color:#4b5563;font-style:italic}</style></head><body><h1>${escapeHtml(
        doc.title
      )}</h1>${doc.subtitle ? `<p><em>${escapeHtml(doc.subtitle)}</em></p>` : ''}${
        doc.metadata?.authors?.length ? `<p><strong>Authors:</strong> ${escapeHtml(doc.metadata.authors.join(', '))}</p>` : ''
      }${sectionsHtml}${refsHtml}</body></html>`;

      return { fileName: `${safeSlug}.html`, mimeType: 'text/html;charset=utf-8', textContent: htmlDoc };
    }

    // Real OOXML .docx generation via docx library
    const children: Array<Paragraph | Table> = [];
    children.push(
      new Paragraph({
        text: doc.title,
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.LEFT,
      })
    );
    if (doc.subtitle) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: doc.subtitle, italics: true, color: '475569' })],
        })
      );
    }
    if (doc.metadata?.authors?.length) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: 'Authors: ', bold: true }),
            new TextRun({ text: doc.metadata.authors.join(', ') }),
          ],
        })
      );
    }
    if (doc.metadata?.affiliation) {
      children.push(new Paragraph({ text: `Affiliation: ${doc.metadata.affiliation}` }));
    }

    if (doc.metadata?.showToc && doc.sections?.length) {
      children.push(new Paragraph({ text: 'Table of Contents', heading: HeadingLevel.HEADING_1 }));
      doc.sections
        .filter((s) => s.enabled !== false)
        .forEach((s, idx) => {
          children.push(new Paragraph({ text: `${idx + 1}. ${s.title}` }));
        });
    }

    for (const sec of (doc.sections || []).filter((s) => s.enabled !== false)) {
      children.push(new Paragraph({ text: sec.title, heading: HeadingLevel.HEADING_1 }));
      const plain = sec.content?.trim() ? sec.content : stripHtmlToText(sec.htmlContent || '');
      const paras = plain.split(/\n{2,}/).filter((p) => p.trim());
      if (paras.length === 0) {
        children.push(new Paragraph({ text: '' }));
      } else {
        for (const p of paras) {
          children.push(new Paragraph({ children: [new TextRun({ text: p.trim() })] }));
        }
      }

      if (sec.subsections?.length) {
        for (const sub of sec.subsections) {
          children.push(new Paragraph({ text: sub.title, heading: HeadingLevel.HEADING_2 }));
          const subText = sub.content?.trim() ? sub.content : stripHtmlToText(sub.htmlContent || '');
          children.push(new Paragraph({ text: subText }));
        }
      }

      if (sec.visuals?.length) {
        for (const [vIdx, v] of sec.visuals.entries()) {
          children.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `${v.figureNumber || (v.type === 'table' ? `Table ${vIdx + 1}` : `Figure ${vIdx + 1}`)}: ${v.title}`,
                  bold: true,
                }),
              ],
            })
          );
          if (v.tableHeaders?.length && v.tableRows?.length) {
            const headerRow = new TableRow({
              children: v.tableHeaders.map(
                (h) =>
                  new TableCell({
                    children: [new Paragraph({ children: [new TextRun({ text: h, bold: true })] })],
                  })
              ),
            });
            const bodyRows = v.tableRows.map(
              (r) =>
                new TableRow({
                  children: r.map(
                    (cell) =>
                      new TableCell({
                        children: [new Paragraph({ text: String(cell || '') })],
                      })
                  ),
                })
            );
            children.push(
              new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [headerRow, ...bodyRows],
              })
            );
          }
          if (v.caption) {
            children.push(
              new Paragraph({ children: [new TextRun({ text: v.caption, italics: true, color: '64748b' })] })
            );
          }
        }
      }
    }

    if (doc.references && doc.references.length > 0) {
      children.push(new Paragraph({ text: 'References', heading: HeadingLevel.HEADING_1 }));
      const style = doc.citationStyle || 'Vancouver';
      doc.references.forEach((ref, i) => {
        children.push(
          new Paragraph({
            text: formatBibliographyEntry(ref, i + 1, style, doc.customCitationFormat),
          })
        );
      });
    }

    const docxObj = new Document({
      sections: [
        {
          headers: doc.metadata?.headerText
            ? {
                default: new Header({
                  children: [new Paragraph({ text: doc.metadata.headerText, alignment: AlignmentType.RIGHT })],
                }),
              }
            : undefined,
          footers:
            doc.metadata?.footerText || doc.metadata?.showPageNumbers
              ? {
                  default: new Footer({
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          ...(doc.metadata?.footerText ? [new TextRun({ text: `${doc.metadata.footerText}  |  ` })] : []),
                          ...(doc.metadata?.showPageNumbers !== false
                            ? [new TextRun({ text: 'Page ' }), new TextRun({ children: [PageNumber.CURRENT] })]
                            : []),
                        ],
                      }),
                    ],
                  }),
                }
              : undefined,
          children,
        },
      ],
    });

    const buf = await Packer.toBuffer(docxObj);
    return {
      fileName: `${safeSlug}.docx`,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      contentBase64: buf.toString('base64'),
    };
  }
}
