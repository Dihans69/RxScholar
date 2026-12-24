import type { CitationStyleKey, DocumentSection, RxDocument, WritingReference } from '../types/writingStudioTypes';

export function formatAuthorsShort(authors: string[] | undefined, maxBeforeEtAl = 2): string {
  const list = (authors || []).map((a) => a.trim()).filter(Boolean);
  if (list.length === 0) return 'Unknown Author';
  if (list.length === 1) return list[0];
  if (list.length <= maxBeforeEtAl) return list.join(', ');
  return `${list[0]} et al.`;
}

export function formatInTextCitation(
  ref: WritingReference,
  indexNumber: number,
  style: CitationStyleKey = 'Vancouver'
): string {
  const firstAuthor = (ref.authors?.[0] || 'Anon').split(',')[0].split(' ').slice(-1)[0] || 'Anon';
  const year = ref.year || 'n.d.';
  switch (style) {
    case 'Vancouver':
    case 'AMA':
    case 'Nature':
    case 'ACS':
    case 'NLM':
      return `[${indexNumber}]`;
    case 'IEEE':
      return `[${indexNumber}]`;
    case 'APA7':
      return `(${firstAuthor}${ref.authors && ref.authors.length > 1 ? ' et al.' : ''}, ${year})`;
    case 'Harvard':
      return `(${firstAuthor}${ref.authors && ref.authors.length > 1 ? ' et al.' : ''} ${year})`;
    case 'MLA':
      return `(${firstAuthor}${ref.pages ? ` ${ref.pages}` : ''})`;
    case 'Chicago':
      return `(${firstAuthor} ${year})`;
    case 'Custom':
    default:
      return `[${ref.citationKey || indexNumber}]`;
  }
}

export function formatBibliographyEntry(
  ref: WritingReference,
  indexNumber: number,
  style: CitationStyleKey = 'Vancouver',
  customTemplate?: string
): string {
  const authors = (ref.authors && ref.authors.length > 0 ? ref.authors : ['Unknown Author']).join(', ');
  const shortAuthors =
    ref.authors && ref.authors.length > 6
      ? `${ref.authors.slice(0, 6).join(', ')}, et al.`
      : authors;
  const title = (ref.title || 'Untitled reference').replace(/\.+$/, '');
  const journal = ref.journal || ref.publisher || 'Source';
  const year = ref.year || 'n.d.';
  const volIssue = ref.volume ? `${ref.volume}${ref.issue ? `(${ref.issue})` : ''}` : '';
  const pages = ref.pages ? `:${ref.pages}` : '';
  const doiPart = ref.doi ? ` doi:${ref.doi.replace(/^https?:\/\/doi\.org\//i, '')}.` : '';
  const pmidPart = ref.pmid ? ` PMID:${ref.pmid}.` : '';
  const urlPart = !ref.doi && ref.url ? ` Available from: ${ref.url}.` : '';

  switch (style) {
    case 'Vancouver':
    case 'NLM':
      return `${indexNumber}. ${shortAuthors}. ${title}. ${journal}. ${year}${volIssue ? `;${volIssue}` : ''}${pages}.${doiPart}${pmidPart}${urlPart}`;
    case 'AMA':
      return `${indexNumber}. ${shortAuthors}. ${title}. ${journal}. ${year}${volIssue ? `;${volIssue}` : ''}${pages}.${doiPart}`;
    case 'IEEE':
      return `[${indexNumber}] ${shortAuthors}, "${title}," ${journal}, ${volIssue ? `vol. ${ref.volume}, ` : ''}${ref.issue ? `no. ${ref.issue}, ` : ''}${ref.pages ? `pp. ${ref.pages}, ` : ''}${year}.${doiPart}`;
    case 'Nature':
      return `${indexNumber}. ${shortAuthors} ${title}. ${journal} ${ref.volume || ''}, ${ref.pages || ''} (${year}).${doiPart}`;
    case 'ACS':
      return `(${indexNumber}) ${shortAuthors} ${title}. ${journal} ${year}, ${ref.volume || ''}${ref.issue ? ` (${ref.issue})` : ''}, ${ref.pages || ''}.${doiPart}`;
    case 'APA7':
      return `${authors} (${year}). ${title}. ${journal}${ref.volume ? `, ${ref.volume}` : ''}${ref.issue ? `(${ref.issue})` : ''}${ref.pages ? `, ${ref.pages}` : ''}.${ref.doi ? ` https://doi.org/${ref.doi.replace(/^https?:\/\/doi\.org\//i, '')}` : ref.url ? ` ${ref.url}` : ''}`;
    case 'Harvard':
      return `${authors} (${year}) '${title}', ${journal}${ref.volume ? `, ${ref.volume}` : ''}${ref.issue ? `(${ref.issue})` : ''}${ref.pages ? `, pp. ${ref.pages}` : ''}.${doiPart}`;
    case 'MLA':
      return `${authors}. "${title}." ${journal}${ref.volume ? `, vol. ${ref.volume}` : ''}${ref.issue ? `, no. ${ref.issue}` : ''}, ${year}${ref.pages ? `, pp. ${ref.pages}` : ''}.${doiPart}`;
    case 'Chicago':
      return `${authors}. "${title}." ${journal} ${ref.volume || ''}${ref.issue ? `, no. ${ref.issue}` : ''} (${year})${ref.pages ? `: ${ref.pages}` : ''}.${doiPart}`;
    case 'Custom': {
      if (customTemplate && customTemplate.trim()) {
        return customTemplate
          .replace(/\{\{index\}\}/g, String(indexNumber))
          .replace(/\{\{authors\}\}/g, authors)
          .replace(/\{\{title\}\}/g, title)
          .replace(/\{\{journal\}\}/g, journal)
          .replace(/\{\{year\}\}/g, String(year))
          .replace(/\{\{volume\}\}/g, ref.volume || '')
          .replace(/\{\{issue\}\}/g, ref.issue || '')
          .replace(/\{\{pages\}\}/g, ref.pages || '')
          .replace(/\{\{doi\}\}/g, ref.doi || '')
          .replace(/\{\{pmid\}\}/g, ref.pmid || '');
      }
      return `[${indexNumber}] ${authors} (${year}). ${title}. ${journal}.${doiPart}`;
    }
    default:
      return `${indexNumber}. ${shortAuthors}. ${title}. ${journal}. ${year}.${doiPart}`;
  }
}

export function validateReferenceCompleteness(ref: Partial<WritingReference>): string[] {
  const missing: string[] = [];
  if (!ref.title?.trim()) missing.push('title');
  if (!ref.authors || ref.authors.length === 0) missing.push('authors');
  if (!ref.year) missing.push('year');
  if (ref.type === 'journal-article' && !ref.journal?.trim()) missing.push('journal');
  if (ref.type === 'journal-article' && !ref.doi?.trim() && !ref.pmid?.trim() && !ref.url?.trim()) {
    missing.push('doi/pmid/url');
  }
  return missing;
}

export function makeCitationKey(authors: string[], year?: string | number, title?: string): string {
  const surname = (authors?.[0] || 'Ref').replace(/[^a-zA-Z]/g, '').slice(0, 8) || 'Ref';
  const y = String(year || new Date().getFullYear()).slice(0, 4);
  const word = (title || 'Study').replace(/[^a-zA-Z0-9\s]/g, '').split(/\s+/).find((w) => w.length > 3) || 'Doc';
  return `${surname}${y}${word.slice(0, 6)}`;
}

export function parseRisContent(risText: string, ownerId = 'local'): WritingReference[] {
  const records: WritingReference[] = [];
  const blocks = risText.split(/\r?\nER\s*-\s*/i);
  const now = new Date().toISOString();

  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    let ty = 'JOUR';
    let title = '';
    const authors: string[] = [];
    let journal = '';
    let year = '';
    let volume = '';
    let issue = '';
    let sp = '';
    let ep = '';
    let doi = '';
    let pmid = '';
    let url = '';
    let abstract = '';
    const tags: string[] = [];

    for (const line of lines) {
      const m = line.match(/^([A-Z0-9]{2})\s*-\s*(.*)$/);
      if (!m) continue;
      const [, tag, valRaw] = m;
      const val = valRaw.trim();
      if (!val) continue;
      if (tag === 'TY') ty = val.toUpperCase();
      else if (tag === 'TI' || tag === 'T1') title = title || val;
      else if (tag === 'AU' || tag === 'A1') authors.push(val);
      else if (tag === 'JO' || tag === 'JF' || tag === 'T2') journal = journal || val;
      else if (tag === 'PY' || tag === 'Y1') year = year || val.slice(0, 4);
      else if (tag === 'VL') volume = val;
      else if (tag === 'IS') issue = val;
      else if (tag === 'SP') sp = val;
      else if (tag === 'EP') ep = val;
      else if (tag === 'DO') doi = val.replace(/^https?:\/\/doi\.org\//i, '');
      else if (tag === 'AN' || tag === 'PMID') pmid = val.replace(/\D/g, '');
      else if (tag === 'UR') url = val;
      else if (tag === 'AB' || tag === 'N2') abstract = val;
      else if (tag === 'KW') tags.push(val);
    }

    if (!title && authors.length === 0) continue;
    const typeMap: Record<string, WritingReference['type']> = {
      JOUR: 'journal-article',
      BOOK: 'book',
      CHAP: 'book-chapter',
      CONF: 'conference',
      ELEC: 'website',
      PAT: 'patent',
      THES: 'thesis',
    };
    const pages = sp && ep ? `${sp}-${ep}` : sp || '';
    const refType = typeMap[ty] || 'journal-article';
    const partial: Partial<WritingReference> = {
      type: refType,
      title: title || 'Imported RIS Reference',
      authors,
      journal,
      year,
      volume,
      issue,
      pages,
      doi,
      pmid,
      url,
      abstract,
      tags,
    };
    const missingFields = validateReferenceCompleteness(partial);
    records.push({
      id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ownerId,
      citationKey: makeCitationKey(authors, year, title),
      type: refType,
      title: title || 'Imported RIS Reference',
      authors,
      journal: journal || undefined,
      year: year || undefined,
      volume: volume || undefined,
      issue: issue || undefined,
      pages: pages || undefined,
      doi: doi || undefined,
      pmid: pmid || undefined,
      url: url || undefined,
      abstract: abstract || undefined,
      tags,
      verificationStatus: doi ? 'verified-crossref' : pmid ? 'verified-pubmed' : missingFields.length > 0 ? 'incomplete' : 'user-entered',
      missingFields,
      attachedSectionIds: [],
      sourceOrigin: 'ris',
      createdAt: now,
      updatedAt: now,
    });
  }
  return records;
}

export function serializeToRis(refs: WritingReference[]): string {
  const typeRev: Record<WritingReference['type'], string> = {
    'journal-article': 'JOUR',
    book: 'BOOK',
    'book-chapter': 'CHAP',
    conference: 'CONF',
    guideline: 'RPRT',
    website: 'ELEC',
    patent: 'PAT',
    thesis: 'THES',
    other: 'GEN',
  };
  return refs
    .map((r) => {
      const lines: string[] = [];
      lines.push(`TY  - ${typeRev[r.type] || 'JOUR'}`);
      lines.push(`TI  - ${r.title}`);
      (r.authors || []).forEach((a) => lines.push(`AU  - ${a}`));
      if (r.journal) lines.push(`JO  - ${r.journal}`);
      if (r.year) lines.push(`PY  - ${r.year}`);
      if (r.volume) lines.push(`VL  - ${r.volume}`);
      if (r.issue) lines.push(`IS  - ${r.issue}`);
      if (r.pages) {
        const [sp, ep] = r.pages.split('-');
        if (sp) lines.push(`SP  - ${sp.trim()}`);
        if (ep) lines.push(`EP  - ${ep.trim()}`);
      }
      if (r.doi) lines.push(`DO  - ${r.doi}`);
      if (r.pmid) lines.push(`AN  - ${r.pmid}`);
      if (r.url) lines.push(`UR  - ${r.url}`);
      if (r.abstract) lines.push(`AB  - ${r.abstract}`);
      (r.tags || []).forEach((t) => lines.push(`KW  - ${t}`));
      lines.push('ER  - ');
      return lines.join('\n');
    })
    .join('\n\n');
}

export function parseBibtexContent(bibText: string, ownerId = 'local'): WritingReference[] {
  const records: WritingReference[] = [];
  const entryRegex = /@([a-zA-Z]+)\s*\{\s*([^,\s]+)\s*,([\s\S]*?)\n\s*\}(?=\s*@|\s*$)/g;
  const now = new Date().toISOString();
  let match: RegExpExecArray | null;

  while ((match = entryRegex.exec(bibText)) !== null) {
    const [, rawType, citeKey, body] = match;
    const fields: Record<string, string> = {};
    const fieldRegex = /([a-zA-Z0-9_-]+)\s*=\s*(?:\{([\s\S]*?)\}|"([\s\S]*?)"|(\d+))\s*,?/g;
    let fMatch: RegExpExecArray | null;
    while ((fMatch = fieldRegex.exec(body)) !== null) {
      const key = fMatch[1].toLowerCase();
      const val = (fMatch[2] ?? fMatch[3] ?? fMatch[4] ?? '').replace(/\s+/g, ' ').trim();
      fields[key] = val;
    }
    const authors = (fields.author || '')
      .split(/\s+and\s+/i)
      .map((a) => a.trim())
      .filter(Boolean);
    const typeNorm = rawType.toLowerCase();
    const refType: WritingReference['type'] =
      typeNorm === 'book'
        ? 'book'
        : typeNorm === 'incollection' || typeNorm === 'inbook'
        ? 'book-chapter'
        : typeNorm === 'inproceedings'
        ? 'conference'
        : typeNorm === 'phdthesis' || typeNorm === 'mastersthesis'
        ? 'thesis'
        : typeNorm === 'misc'
        ? 'website'
        : 'journal-article';

    const partial: Partial<WritingReference> = {
      type: refType,
      title: fields.title || 'Imported BibTeX Entry',
      authors,
      journal: fields.journal || fields.booktitle || fields.publisher,
      year: fields.year,
      volume: fields.volume,
      issue: fields.number,
      pages: fields.pages?.replace(/--/g, '-'),
      doi: fields.doi?.replace(/^https?:\/\/doi\.org\//i, ''),
      pmid: fields.pmid,
      url: fields.url,
    };
    const missingFields = validateReferenceCompleteness(partial);
    records.push({
      id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ownerId,
      citationKey: citeKey || makeCitationKey(authors, fields.year, fields.title),
      type: refType,
      title: partial.title || 'Imported BibTeX Entry',
      authors,
      journal: partial.journal,
      year: partial.year,
      volume: partial.volume,
      issue: partial.issue,
      pages: partial.pages,
      doi: partial.doi,
      pmid: partial.pmid,
      url: partial.url,
      abstract: fields.abstract,
      tags: fields.keywords ? fields.keywords.split(/[,;]/).map((s) => s.trim()).filter(Boolean) : [],
      verificationStatus: partial.doi ? 'verified-crossref' : partial.pmid ? 'verified-pubmed' : missingFields.length > 0 ? 'incomplete' : 'user-entered',
      missingFields,
      attachedSectionIds: [],
      sourceOrigin: 'bibtex',
      createdAt: now,
      updatedAt: now,
    });
  }
  return records;
}

export function serializeToBibtex(refs: WritingReference[]): string {
  const mapType: Record<WritingReference['type'], string> = {
    'journal-article': 'article',
    book: 'book',
    'book-chapter': 'incollection',
    conference: 'inproceedings',
    guideline: 'techreport',
    website: 'misc',
    patent: 'misc',
    thesis: 'phdthesis',
    other: 'misc',
  };
  return refs
    .map((r, idx) => {
      const bType = mapType[r.type] || 'article';
      const key = r.citationKey || `ref${idx + 1}`;
      const lines = [`@${bType}{${key},`];
      lines.push(`  title = {${r.title}},`);
      if (r.authors?.length) lines.push(`  author = {${r.authors.join(' and ')}},`);
      if (r.journal) lines.push(`  journal = {${r.journal}},`);
      if (r.year) lines.push(`  year = {${r.year}},`);
      if (r.volume) lines.push(`  volume = {${r.volume}},`);
      if (r.issue) lines.push(`  number = {${r.issue}},`);
      if (r.pages) lines.push(`  pages = {${r.pages}},`);
      if (r.doi) lines.push(`  doi = {${r.doi}},`);
      if (r.pmid) lines.push(`  pmid = {${r.pmid}},`);
      if (r.url) lines.push(`  url = {${r.url}},`);
      lines.push(`}`);
      return lines.join('\n');
    })
    .join('\n\n');
}

export function stripHtmlToText(html: string): string {
  return (html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<\/(p|h1|h2|h3|h4|li|tr|div)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function countWordsFromText(text: string): number {
  const clean = stripHtmlToText(text).trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

export function compileDocumentMarkdown(doc: RxDocument): string {
  const parts: string[] = [];
  parts.push(`# ${doc.title}`);
  if (doc.subtitle) parts.push(`*${doc.subtitle}*`);
  if (doc.metadata?.authors?.length) parts.push(`**Authors:** ${doc.metadata.authors.join(', ')}`);
  if (doc.metadata?.affiliation) parts.push(`**Affiliation:** ${doc.metadata.affiliation}`);
  parts.push('');

  if (doc.metadata?.showToc && doc.sections?.length) {
    parts.push('## Table of Contents');
    doc.sections
      .filter((s) => s.enabled !== false)
      .forEach((s, idx) => {
        parts.push(`${idx + 1}. ${s.title}`);
      });
    parts.push('');
  }

  (doc.sections || [])
    .filter((s) => s.enabled !== false)
    .forEach((s) => {
      parts.push(`## ${s.title}`);
      const body = s.content?.trim() ? s.content : stripHtmlToText(s.htmlContent || '');
      parts.push(body || '');
      if (s.subsections?.length) {
        s.subsections.forEach((sub) => {
          parts.push(`### ${sub.title}`);
          parts.push(sub.content || stripHtmlToText(sub.htmlContent || ''));
        });
      }
      if (s.visuals?.length) {
        s.visuals.forEach((v, vIdx) => {
          if (v.tableHeaders?.length && v.tableRows?.length) {
            parts.push(`\n**${v.figureNumber || `Table ${vIdx + 1}`}: ${v.title}**`);
            parts.push(`| ${v.tableHeaders.join(' | ')} |`);
            parts.push(`| ${v.tableHeaders.map(() => '---').join(' | ')} |`);
            v.tableRows.forEach((row) => parts.push(`| ${row.join(' | ')} |`));
            if (v.caption) parts.push(`*${v.caption}*`);
          } else {
            parts.push(`\n**${v.figureNumber || `Figure ${vIdx + 1}`}: ${v.title}**`);
            if (v.caption) parts.push(`*${v.caption}*`);
          }
        });
      }
      parts.push('');
    });

  if (doc.references && doc.references.length > 0) {
    const style = doc.citationStyle || 'Vancouver';
    parts.push('## References');
    doc.references.forEach((ref, i) => {
      parts.push(formatBibliographyEntry(ref, i + 1, style, doc.customCitationFormat));
    });
  }
  return parts.join('\n');
}

export function buildSectionsFromPlainText(rawText: string): DocumentSection[] {
  const lines = rawText.split(/\r?\n/);
  const sections: DocumentSection[] = [];
  let currentTitle = 'Imported Content';
  let currentBuf: string[] = [];

  const flush = () => {
    const text = currentBuf.join('\n').trim();
    if (!text && sections.length > 0) return;
    const idx = sections.length + 1;
    sections.push({
      id: `sec_imp_${idx}_${Date.now()}`,
      title: currentTitle,
      content: text,
      htmlContent: `<p>${text.replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br/>')}</p>`,
      order: idx,
      originType: 'user-provided',
      status: text ? 'draft' : 'not-started',
      enabled: true,
      wordCount: countWordsFromText(text),
    });
  };

  for (const line of lines) {
    const hMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      if (currentBuf.join('').trim() || sections.length > 0) {
        flush();
      }
      currentTitle = hMatch[2].trim();
      currentBuf = [];
    } else {
      currentBuf.push(line);
    }
  }
  flush();
  return sections;
}
