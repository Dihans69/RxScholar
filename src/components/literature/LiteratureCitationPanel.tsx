import React, { useMemo, useState } from 'react';
import {
  Quote,
  Copy,
  Check,
  Download,
  Upload,
  AlertTriangle,
  Send,
} from 'lucide-react';
import type { LiteraturePaperRecord } from '../../types/literatureCenter';
import type { CitationStyleKey, WritingReference } from '../../types/writingStudioTypes';
import {
  formatBibliographyEntry,
  formatInTextCitation,
  parseBibtexContent,
  parseRisContent,
  serializeToBibtex,
  serializeToRis,
} from '../../utils/citationFormatter';
import {
  LiteratureCenterService,
  paperToWritingReference,
  serializeToEndNoteXml,
} from '../../services/literatureCenterService';

const STYLES: CitationStyleKey[] = [
  'Vancouver',
  'APA7',
  'Harvard',
  'MLA',
  'Chicago',
  'IEEE',
  'AMA',
  'Nature',
  'ACS',
  'NLM',
];

function downloadBlob(content: string, filename: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const LiteratureCitationPanel: React.FC<{
  papers: LiteraturePaperRecord[];
  defaultStyle?: CitationStyleKey;
  onImportPapers?: (papers: LiteraturePaperRecord[]) => void;
}> = ({ papers, defaultStyle = 'Vancouver', onImportPapers }) => {
  const [style, setStyle] = useState<CitationStyleKey>(defaultStyle);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [importText, setImportText] = useState('');
  const [identifierInput, setIdentifierInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);

  const refs: WritingReference[] = useMemo(
    () => papers.map((p) => paperToWritingReference(p)),
    [papers]
  );

  const fullBibliography = useMemo(
    () => refs.map((r, i) => formatBibliographyEntry(r, i + 1, style)).join('\n\n'),
    [refs, style]
  );

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard blocked
    }
  };

  const handleResolveAndImport = async () => {
    if (!identifierInput.trim()) return;
    setResolving(true);
    setStatusMsg(null);
    try {
      const res = await LiteratureCenterService.resolveIdentifier(identifierInput.trim());
      if (onImportPapers) onImportPapers([res.paper]);
      setStatusMsg(`Imported verified record: "${res.paper.title}".`);
      setIdentifierInput('');
    } catch (e: any) {
      setStatusMsg(e?.message || 'Identifier lookup failed.');
    } finally {
      setResolving(false);
    }
  };

  const handleParseImport = () => {
    if (!importText.trim()) return;
    const isBib = importText.trim().startsWith('@');
    const parsed = isBib ? parseBibtexContent(importText) : parseRisContent(importText);
    if (parsed.length === 0) {
      setStatusMsg('No valid RIS or BibTeX entries recognized.');
      return;
    }
    const mapped: LiteraturePaperRecord[] = parsed.map((r) => ({
      id: r.doi ? `doi_${r.doi.replace(/[^a-z0-9]/gi, '_').toLowerCase()}` : `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: r.title,
      normalizedTitle: r.title.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim(),
      authors: r.authors,
      affiliations: [],
      abstract: r.abstract || '',
      journal: r.journal || '',
      publicationDate: r.year ? String(r.year) : null,
      publicationYear: r.year ? Number(r.year) : null,
      volume: r.volume,
      issue: r.issue,
      pages: r.pages,
      publicationType: [r.type],
      meshTerms: [],
      keywords: r.tags || [],
      doi: r.doi,
      pmid: r.pmid,
      citationCount: null,
      isOpenAccess: false,
      oaStatus: r.abstract ? 'abstract-available' : 'metadata-only',
      oaLocations: r.url ? [{ provider: 'publisher', url: r.url, verifiedAccessible: false, label: 'Imported URL' }] : [],
      sourceUrl: r.url || (r.doi ? `https://doi.org/${r.doi}` : ''),
      sources: ['custom'],
      sourceUrls: {},
      fieldProvenance: {},
      retrievedAt: new Date().toISOString(),
    }));
    if (onImportPapers) onImportPapers(mapped);
    setStatusMsg(`Parsed and imported ${mapped.length} ${isBib ? 'BibTeX' : 'RIS'} reference(s).`);
    setImportText('');
  };

  const handleSendToWritingStudio = () => {
    try {
      const existingRaw = localStorage.getItem('rxscholar_literature_bridge_refs');
      const existing: WritingReference[] = existingRaw ? JSON.parse(existingRaw) : [];
      const seen = new Set(existing.map((e) => e.doi || e.pmid || e.title));
      const merged = [...existing, ...refs.filter((r) => !seen.has(r.doi || r.pmid || r.title))];
      localStorage.setItem('rxscholar_literature_bridge_refs', JSON.stringify(merged));
      setStatusMsg(
        `Queued ${refs.length} verified reference(s) for RxScholar Writing Studio. Open AI Writing Studio → Reference Manager to insert them.`
      );
    } catch {
      setStatusMsg('Could not queue references in browser storage.');
    }
  };

  const exportCsv = () => {
    const header = 'Title,Authors,Year,Journal,Volume,Issue,Pages,DOI,PMID,URL';
    const esc = (v?: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = refs.map((r) =>
      [r.title, r.authors.join('; '), r.year, r.journal, r.volume, r.issue, r.pages, r.doi, r.pmid, r.url]
        .map(esc)
        .join(',')
    );
    downloadBlob([header, ...rows].join('\n'), 'rxscholar-references.csv', 'text/csv;charset=utf-8');
  };

  return (
    <div className="space-y-6">
      {/* Header & Exports */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Quote className="w-4 h-4 text-sky-600" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Reference & Citation Engine ({refs.length} records)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value as CitationStyleKey)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
            >
              {STYLES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <button
              onClick={() => copyText('all', fullBibliography)}
              disabled={refs.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 font-semibold disabled:opacity-50"
            >
              {copiedId === 'all' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>Copy Bibliography</span>
            </button>

            <button
              onClick={handleSendToWritingStudio}
              disabled={refs.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-500 text-sky-700 dark:text-sky-300 font-semibold disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send to Writing Studio</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="text-slate-500 font-semibold mr-1">Export:</span>
          <button
            onClick={() => downloadBlob(serializeToRis(refs), 'rxscholar-references.ris')}
            disabled={refs.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Download className="w-3 h-3" /> RIS
          </button>
          <button
            onClick={() => downloadBlob(serializeToBibtex(refs), 'rxscholar-references.bib')}
            disabled={refs.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Download className="w-3 h-3" /> BibTeX
          </button>
          <button
            onClick={() => downloadBlob(serializeToEndNoteXml(refs), 'rxscholar-references.xml', 'application/xml')}
            disabled={refs.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Download className="w-3 h-3" /> EndNote XML
          </button>
          <button
            onClick={exportCsv}
            disabled={refs.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Download className="w-3 h-3" /> CSV
          </button>
          <button
            onClick={() => downloadBlob(JSON.stringify(refs, null, 2), 'rxscholar-references.json', 'application/json')}
            disabled={refs.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <Download className="w-3 h-3" /> JSON
          </button>
        </div>

        {statusMsg && (
          <div className="text-xs px-3 py-2 rounded-lg bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200">
            {statusMsg}
          </div>
        )}
      </div>

      {/* Import by DOI / PMID or RIS / BibTeX */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
          <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5" /> Import by DOI, PMID, or NCT ID
          </p>
          <div className="flex gap-2">
            <input
              value={identifierInput}
              onChange={(e) => setIdentifierInput(e.target.value)}
              placeholder="e.g. 10.1038/s41586-020-2649-2 or 33803610"
              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
            />
            <button
              onClick={handleResolveAndImport}
              disabled={resolving || !identifierInput.trim()}
              className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 font-semibold disabled:opacity-50"
            >
              {resolving ? 'Resolving...' : 'Lookup'}
            </button>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
          <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5" /> Paste RIS or BibTeX Entries
          </p>
          <div className="flex gap-2">
            <textarea
              rows={2}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="TY  - JOUR ... or @article{key, ...}"
              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-[11px]"
            />
            <button
              onClick={handleParseImport}
              disabled={!importText.trim()}
              className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 font-semibold disabled:opacity-50 h-fit"
            >
              Parse
            </button>
          </div>
        </div>
      </div>

      {/* Formatted Entries */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {refs.map((r, i) => {
          const bib = formatBibliographyEntry(r, i + 1, style);
          const inText = formatInTextCitation(r, i + 1, style);
          return (
            <div key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs">
              <div className="space-y-1 flex-1">
                <p className="text-slate-800 dark:text-slate-100 leading-relaxed">{bib}</p>
                <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-mono text-slate-500">
                  <span>In-text: {inText}</span>
                  {r.missingFields && r.missingFields.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                      <AlertTriangle className="w-3 h-3" />
                      Incomplete: {r.missingFields.join(', ')}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => copyText(`in_${r.id}`, inText)}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-semibold"
                >
                  {copiedId === `in_${r.id}` ? 'Copied' : 'In-text'}
                </button>
                <button
                  onClick={() => copyText(`bib_${r.id}`, bib)}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-semibold"
                >
                  {copiedId === `bib_${r.id}` ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          );
        })}
        {refs.length === 0 && (
          <p className="p-8 text-center text-xs text-slate-500">
            Save papers to your library or import by DOI / PMID / RIS / BibTeX to generate formatted citations.
          </p>
        )}
      </div>
    </div>
  );
};
