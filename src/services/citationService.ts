import { LiteraturePaper, CitationStyle } from '../types';

export class CitationService {
  /**
   * Format authors for Vancouver style (e.g. "Istvan ES, Deisenhofer J, Smith AB")
   */
  public static formatAuthorsVancouver(authors: string[]): string {
    if (!authors || authors.length === 0) return 'Anonymous';
    const formatted = authors.map((author) => {
      const clean = author.trim().replace(/\./g, '');
      if (clean.includes(',')) {
        const [last, first] = clean.split(',').map((s) => s.trim());
        const initials = first ? first.split(/\s+/).map((n) => n[0]).join('') : '';
        return `${last} ${initials}`.trim();
      }
      const parts = clean.split(/\s+/);
      if (parts.length === 1) return parts[0];
      const last = parts[parts.length - 1];
      const initials = parts.slice(0, -1).map((n) => n[0]).join('');
      return `${last} ${initials}`.trim();
    });

    if (formatted.length > 6) {
      return `${formatted.slice(0, 6).join(', ')}, et al.`;
    }
    return formatted.join(', ');
  }

  /**
   * Format authors for APA 7th style (e.g. "Istvan, E. S., & Deisenhofer, J.")
   */
  public static formatAuthorsAPA(authors: string[]): string {
    if (!authors || authors.length === 0) return 'Anonymous.';
    const formatted = authors.map((author) => {
      const clean = author.trim();
      if (clean.includes(',')) {
        return clean;
      }
      const parts = clean.split(/\s+/);
      if (parts.length === 1) return parts[0];
      const last = parts[parts.length - 1];
      const initials = parts.slice(0, -1).map((n) => `${n[0]}.`).join(' ');
      return `${last}, ${initials}`;
    });

    if (formatted.length === 1) return formatted[0];
    if (formatted.length === 2) return `${formatted[0]}, & ${formatted[1]}`;
    if (formatted.length <= 20) {
      return `${formatted.slice(0, -1).join(', ')}, & ${formatted[formatted.length - 1]}`;
    }
    return `${formatted.slice(0, 19).join(', ')}, ... ${formatted[formatted.length - 1]}`;
  }

  /**
   * Format authors for Harvard style (e.g. "Istvan, E.S. and Deisenhofer, J.")
   */
  public static formatAuthorsHarvard(authors: string[]): string {
    if (!authors || authors.length === 0) return 'Anonymous';
    const formatted = authors.map((author) => {
      const clean = author.trim().replace(/\./g, '');
      if (clean.includes(',')) {
        const [last, first] = clean.split(',').map((s) => s.trim());
        const initials = first ? first.split(/\s+/).map((n) => `${n[0]}.`).join('') : '';
        return `${last}, ${initials}`.trim();
      }
      const parts = clean.split(/\s+/);
      if (parts.length === 1) return parts[0];
      const last = parts[parts.length - 1];
      const initials = parts.slice(0, -1).map((n) => `${n[0]}.`).join('');
      return `${last}, ${initials}`;
    });

    if (formatted.length === 1) return formatted[0];
    if (formatted.length === 2) return `${formatted[0]} and ${formatted[1]}`;
    if (formatted.length > 3) return `${formatted[0]} et al.`;
    return `${formatted.slice(0, -1).join(', ')} and ${formatted[formatted.length - 1]}`;
  }

  /**
   * Generate formatted citation string
   */
  public static generateCitation(paper: LiteraturePaper, style: CitationStyle = 'vancouver'): string {
    const title = paper.title.endsWith('.') ? paper.title.slice(0, -1) : paper.title;
    const journal = paper.journal.trim();
    const year = paper.year;
    const vol = paper.volumeIssue ? paper.volumeIssue : '';
    const pages = paper.pages ? paper.pages : '';
    const doiClean = paper.doi ? paper.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '') : '';

    switch (style) {
      case 'vancouver': {
        const auth = this.formatAuthorsVancouver(paper.authors);
        let cit = `${auth}. ${title}. ${journal}. ${year}`;
        if (vol) cit += `;${vol}`;
        if (pages) cit += `:${pages}`;
        cit += '.';
        if (doiClean) cit += ` doi:${doiClean}`;
        return cit;
      }

      case 'apa': {
        const auth = this.formatAuthorsAPA(paper.authors);
        let cit = `${auth} (${year}). ${title}. ${journal}`;
        if (vol) cit += `, ${vol}`;
        if (pages) cit += `, ${pages}`;
        cit += '.';
        if (doiClean) {
          cit += ` https://doi.org/${doiClean}`;
        }
        return cit;
      }

      case 'harvard': {
        const auth = this.formatAuthorsHarvard(paper.authors);
        let cit = `${auth}, ${year}. ${title}. ${journal}`;
        if (vol) cit += `, ${vol}`;
        if (pages) cit += `, pp.${pages}`;
        cit += '.';
        if (doiClean) {
          cit += ` Available at: <https://doi.org/${doiClean}>.`;
        }
        return cit;
      }

      case 'chicago': {
        const auth = paper.authors.join(', ');
        let cit = `${auth}. "${title}." ${journal}`;
        if (vol) cit += ` ${vol}`;
        cit += ` (${year})`;
        if (pages) cit += `: ${pages}`;
        cit += '.';
        if (doiClean) cit += ` https://doi.org/${doiClean}.`;
        return cit;
      }

      case 'mla': {
        const auth = paper.authors.length > 2 ? `${paper.authors[0]}, et al` : paper.authors.join(', ');
        let cit = `${auth}. "${title}." ${journal}`;
        if (vol) cit += `, vol. ${vol}`;
        cit += `, ${year}`;
        if (pages) cit += `, pp. ${pages}`;
        cit += '.';
        return cit;
      }

      default:
        return `${paper.authors.join(', ')} (${year}). ${title}. ${journal}.`;
    }
  }

  /**
   * Generate BibTeX string for one or multiple papers
   */
  public static generateBibTeX(papers: LiteraturePaper | LiteraturePaper[]): string {
    const list = Array.isArray(papers) ? papers : [papers];
    return list
      .map((p) => {
        const firstAuthorLast = (p.authors[0] || 'Author')
          .split(/[\s,]+/)[0]
          .replace(/[^a-zA-Z]/g, '')
          .toLowerCase();
        const bibKey = `${firstAuthorLast}${p.year || 'year'}_${p.id.replace(/[^a-zA-Z0-9]/g, '')}`;
        const authorsBib = p.authors.join(' and ');
        const doiClean = p.doi ? p.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '') : '';

        return `@article{${bibKey},
  title = {${p.title}},
  author = {${authorsBib}},
  journal = {${p.journal}},
  year = {${p.year}},
  ${p.volumeIssue ? `volume = {${p.volumeIssue}},` : ''}
  ${p.pages ? `pages = {${p.pages}},` : ''}
  ${doiClean ? `doi = {${doiClean}},` : ''}
  ${p.pmid ? `note = {PMID: ${p.pmid}},` : ''}
  ${p.publisher ? `publisher = {${p.publisher}},` : ''}
  abstract = {${p.abstract.replace(/[\n\r]+/g, ' ')}}
}`;
      })
      .join('\n\n');
  }

  /**
   * Generate RIS format (compatible with EndNote, Zotero, Mendeley)
   */
  public static generateRIS(papers: LiteraturePaper | LiteraturePaper[]): string {
    const list = Array.isArray(papers) ? papers : [papers];
    return list
      .map((p) => {
        const doiClean = p.doi ? p.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '') : '';
        const lines = [
          'TY  - JOUR',
          `TI  - ${p.title}`,
          ...p.authors.map((a) => `AU  - ${a}`),
          `JO  - ${p.journal}`,
          `PY  - ${p.year}`,
          p.volumeIssue ? `VL  - ${p.volumeIssue}` : null,
          p.pages ? `SP  - ${p.pages}` : null,
          doiClean ? `DO  - ${doiClean}` : null,
          p.pmid ? `C1  - PMID: ${p.pmid}` : null,
          p.publisher ? `PB  - ${p.publisher}` : null,
          p.abstract ? `AB  - ${p.abstract.replace(/[\n\r]+/g, ' ')}` : null,
          `UR  - ${p.originalSourceUrl || (doiClean ? `https://doi.org/${doiClean}` : '')}`,
          'ER  - ',
        ].filter(Boolean);

        return lines.join('\n');
      })
      .join('\n\n');
  }

  /**
   * Export Literature Matrix to CSV format
   */
  public static exportMatrixToCSV(papers: LiteraturePaper[]): string {
    const headers = [
      'ID',
      'Title',
      'Authors',
      'Year',
      'Journal',
      'DOI',
      'PMID',
      'Objective / Aim',
      'Methodology',
      'Sample / Model',
      'Main Findings',
      'Limitations',
      'Research Gap',
    ];

    const escapeCsv = (val: string | number | undefined) => {
      if (val === undefined || val === null) return '""';
      const str = String(val).replace(/"/g, '""').replace(/\n/g, ' ');
      return `"${str}"`;
    };

    const rows = papers.map((p) => [
      escapeCsv(p.id),
      escapeCsv(p.title),
      escapeCsv(p.authors.join('; ')),
      escapeCsv(p.year),
      escapeCsv(p.journal),
      escapeCsv(p.doi),
      escapeCsv(p.pmid || ''),
      escapeCsv(p.objective || ''),
      escapeCsv(p.methodSummary || ''),
      escapeCsv(p.sampleModel || ''),
      escapeCsv(p.mainFindings || ''),
      escapeCsv(p.limitationsSummary || p.notesRecord?.limitations || ''),
      escapeCsv(p.researchGapSummary || p.notesRecord?.researchGaps || ''),
    ]);

    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }

  /**
   * Export Literature Matrix to Markdown Table
   */
  public static exportMatrixToMarkdown(papers: LiteraturePaper[]): string {
    const header = '| Authors & Year | Title & Journal | Objective | Method | Sample / Target | Main Findings | Limitations & Gap |\n| --- | --- | --- | --- | --- | --- | --- |';
    const rows = papers.map((p) => {
      const authYear = `**${p.authors[0] || 'Unknown'}${p.authors.length > 1 ? ' et al.' : ''}** (${p.year})`;
      const titleJournal = `*${p.title.slice(0, 60)}...*<br>_${p.journal}_ [DOI](${p.originalSourceUrl})`;
      const obj = (p.objective || p.abstract.slice(0, 100) + '...').replace(/\|/g, '-');
      const method = (p.methodSummary || 'Experimental').replace(/\|/g, '-');
      const sample = (p.sampleModel || 'Biological Model').replace(/\|/g, '-');
      const findings = (p.mainFindings || 'Positive outcomes reported').replace(/\|/g, '-');
      const limitsGap = `**Limits:** ${(p.limitationsSummary || 'See paper')}<br>**Gap:** ${(p.researchGapSummary || 'Future research needed')}`.replace(/\|/g, '-');

      return `| ${authYear} | ${titleJournal} | ${obj} | ${method} | ${sample} | ${findings} | ${limitsGap} |`;
    });

    return `# RxScholar Literature Comparison Matrix\n\nGenerated: ${new Date().toLocaleDateString()}\nTotal Papers: ${papers.length}\n\n${header}\n${rows.join('\n')}`;
  }

  /**
   * Download text as a file in the browser
   */
  public static downloadFile(content: string, filename: string, mimeType: string = 'text/plain;charset=utf-8') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
