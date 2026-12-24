import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  Check,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileUp,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import type { CitationStyleKey, RxDocument, WritingReference } from '../../types/writingStudioTypes';
import { CITATION_STYLES_CATALOG } from '../../data/writingStudioCatalog';
import { WritingStudioClientService } from '../../services/writingStudioFirestoreService';
import {
  formatBibliographyEntry,
  formatInTextCitation,
  makeCitationKey,
  parseBibtexContent,
  parseRisContent,
  serializeToBibtex,
  serializeToRis,
  validateReferenceCompleteness,
} from '../../utils/citationFormatter';

interface ReferenceManagerViewProps {
  activeDocument: RxDocument | null;
  globalReferences: WritingReference[];
  onRefreshGlobalReferences: (refs: WritingReference[]) => void;
  onUpdateDocument: (updated: RxDocument) => void;
  onInsertCitationIntoSection?: (inText: string, ref: WritingReference) => void;
}

export const ReferenceManagerView: React.FC<ReferenceManagerViewProps> = ({
  activeDocument,
  globalReferences,
  onRefreshGlobalReferences,
  onUpdateDocument,
  onInsertCitationIntoSection,
}) => {
  const [subTab, setSubTab] = useState<'attached' | 'search' | 'lookup' | 'import' | 'manual'>('attached');
  const [citationStyle, setCitationStyle] = useState<CitationStyleKey>(
    activeDocument?.citationStyle || 'Vancouver'
  );
  const [customFormat, setCustomFormat] = useState(activeDocument?.customCitationFormat || '');

  // Lookup & Search state
  const [identifierInput, setIdentifierInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [dbQuery, setDbQuery] = useState('');
  const [selectedSources, setSelectedSources] = useState<Array<'pubmed' | 'openalex' | 'europepmc'>>(['pubmed', 'openalex', 'europepmc']);
  const [dbResults, setDbResults] = useState<any[]>([]);
  const [dbSearching, setDbSearching] = useState(false);

  // Import state
  const [importText, setImportText] = useState('');

  // Manual entry state
  const [manualTitle, setManualTitle] = useState('');
  const [manualAuthors, setManualAuthors] = useState('');
  const [manualJournal, setManualJournal] = useState('');
  const [manualYear, setManualYear] = useState('');
  const [manualDoi, setManualDoi] = useState('');
  const [manualPmid, setManualPmid] = useState('');
  const [manualType, setManualType] = useState<WritingReference['type']>('journal-article');
  const [manualTags, setManualTags] = useState('');

  // Safety & feedback state
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [queuedBridgeCount, setQueuedBridgeCount] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('rxscholar_literature_bridge_refs');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.length : 0;
    } catch {
      return 0;
    }
  });

  const handleImportFromLiteratureBridge = () => {
    try {
      const raw = localStorage.getItem('rxscholar_literature_bridge_refs');
      const queued: WritingReference[] = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(queued) || queued.length === 0) {
        setQueuedBridgeCount(0);
        setStatusMsg('No queued references found from Literature Center.');
        return;
      }
      const existingGlobalKeys = new Set(
        globalReferences.map((r) => (r.doi || r.pmid || r.title).toLowerCase())
      );
      const uniqueGlobal = queued.filter(
        (r) => !existingGlobalKeys.has((r.doi || r.pmid || r.title).toLowerCase())
      );
      onRefreshGlobalReferences([...uniqueGlobal, ...globalReferences]);

      if (activeDocument) {
        const existingDocKeys = new Set(
          attachedRefs.map((r) => (r.doi || r.pmid || r.title).toLowerCase())
        );
        const uniqueDoc = queued.filter(
          (r) => !existingDocKeys.has((r.doi || r.pmid || r.title).toLowerCase())
        );
        if (uniqueDoc.length > 0) {
          onUpdateDocument({
            ...activeDocument,
            references: [...attachedRefs, ...uniqueDoc],
            updatedAt: new Date().toISOString(),
          });
        }
      }
      localStorage.removeItem('rxscholar_literature_bridge_refs');
      setQueuedBridgeCount(0);
      setStatusMsg(
        `Imported ${queued.length} reference(s) from Literature Center (${uniqueGlobal.length} new in global library).`
      );
    } catch {
      setErrorMsg('Failed to read queued references from browser storage.');
    }
  };

  const attachedRefs = activeDocument?.references || [];

  const handleStyleChange = (nextStyle: CitationStyleKey) => {
    setCitationStyle(nextStyle);
    if (activeDocument) {
      onUpdateDocument({
        ...activeDocument,
        citationStyle: nextStyle,
        customCitationFormat: customFormat,
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const attachReferenceToDoc = (ref: WritingReference) => {
    if (!activeDocument) return;
    const exists = attachedRefs.some(
      (r) =>
        r.id === ref.id ||
        (ref.doi && r.doi?.toLowerCase() === ref.doi.toLowerCase()) ||
        (ref.pmid && r.pmid === ref.pmid)
    );
    if (exists) {
      setStatusMsg(`Reference "${ref.citationKey}" is already attached to this document.`);
      return;
    }
    const nextRefs = [...attachedRefs, ref];
    onUpdateDocument({ ...activeDocument, references: nextRefs, updatedAt: new Date().toISOString() });
    setStatusMsg(`Attached "${ref.citationKey}" to "${activeDocument.title}".`);
  };

  const handleLookupIdentifier = async () => {
    const val = identifierInput.trim();
    if (!val) return;
    setLookupLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const payload = /^10\.\d{4,9}\//i.test(val)
        ? { doi: val }
        : /^\d+$/.test(val)
        ? { pmid: val }
        : { url: val };
      const ref = await WritingStudioClientService.lookupReference(payload);
      onRefreshGlobalReferences([ref, ...globalReferences.filter((r) => r.id !== ref.id)]);
      attachReferenceToDoc(ref);
      setIdentifierInput('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not resolve identifier from Crossref or PubMed.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSearchDatabases = async () => {
    if (!dbQuery.trim()) return;
    setDbSearching(true);
    setErrorMsg(null);
    try {
      const res = await WritingStudioClientService.searchDatabases(dbQuery.trim(), selectedSources);
      setDbResults(res.results || []);
      if (res.warnings?.length) setStatusMsg(res.warnings.join(' | '));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Database search failed.');
    } finally {
      setDbSearching(false);
    }
  };

  const handleAddSearchResult = async (item: any) => {
    const missingFields = validateReferenceCompleteness({
      type: 'journal-article',
      title: item.title,
      authors: item.authors,
      journal: item.journal,
      year: item.year,
      doi: item.doi,
      pmid: item.pmid,
      url: item.url,
    });
    const saved = await WritingStudioClientService.saveReference({
      type: 'journal-article',
      title: item.title,
      authors: item.authors || [],
      journal: item.journal,
      year: item.year,
      doi: item.doi,
      pmid: item.pmid,
      pmcid: item.pmcid,
      url: item.url,
      abstract: item.abstract,
      verificationStatus:
        item.source === 'pubmed'
          ? 'verified-pubmed'
          : item.source === 'openalex'
          ? 'verified-openalex'
          : item.source === 'europepmc'
          ? 'verified-europepmc'
          : 'verified-crossref',
      sourceOrigin: item.source,
      missingFields,
    }).catch(() => null);

    const refObj: WritingReference = saved || {
      id: `ref_${Date.now()}`,
      ownerId: 'local',
      citationKey: makeCitationKey(item.authors || [], item.year, item.title),
      type: 'journal-article',
      title: item.title,
      authors: item.authors || [],
      journal: item.journal,
      year: item.year,
      doi: item.doi,
      pmid: item.pmid,
      url: item.url,
      abstract: item.abstract,
      tags: [],
      verificationStatus: 'verified-pubmed',
      missingFields,
      attachedSectionIds: [],
      sourceOrigin: item.source,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    onRefreshGlobalReferences([refObj, ...globalReferences]);
    attachReferenceToDoc(refObj);
  };

  const handleParseImport = async () => {
    if (!importText.trim()) return;
    setErrorMsg(null);
    const isBib = importText.trim().startsWith('@');
    const parsed = isBib ? parseBibtexContent(importText) : parseRisContent(importText);
    if (parsed.length === 0) {
      setErrorMsg('No valid RIS (TY  - ... ER  -) or BibTeX (@article{...}) entries detected.');
      return;
    }
    const persisted: WritingReference[] = [];
    for (const r of parsed) {
      const saved = await WritingStudioClientService.saveReference(r).catch(() => r);
      persisted.push(saved);
    }
    onRefreshGlobalReferences([...persisted, ...globalReferences]);
    if (activeDocument) {
      onUpdateDocument({
        ...activeDocument,
        references: [...attachedRefs, ...persisted],
        updatedAt: new Date().toISOString(),
      });
    }
    setImportText('');
    setStatusMsg(`Imported ${persisted.length} reference(s) into library and active document.`);
    setSubTab('attached');
  };

  const handleAddManual = async () => {
    if (!manualTitle.trim()) {
      setErrorMsg('Reference title is required.');
      return;
    }
    const authors = manualAuthors.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
    const tags = manualTags.split(',').map((s) => s.trim()).filter(Boolean);
    const payload: Partial<WritingReference> = {
      type: manualType,
      title: manualTitle.trim(),
      authors,
      journal: manualJournal.trim() || undefined,
      year: manualYear.trim() || undefined,
      doi: manualDoi.trim() || undefined,
      pmid: manualPmid.trim() || undefined,
      tags,
      sourceOrigin: 'manual',
    };
    const saved = await WritingStudioClientService.saveReference(payload).catch(() => ({
      id: `ref_${Date.now()}`,
      ownerId: 'local',
      citationKey: makeCitationKey(authors, manualYear, manualTitle),
      type: manualType,
      title: manualTitle.trim(),
      authors,
      journal: manualJournal.trim(),
      year: manualYear.trim(),
      doi: manualDoi.trim(),
      pmid: manualPmid.trim(),
      tags,
      verificationStatus: 'user-entered' as const,
      missingFields: validateReferenceCompleteness(payload),
      attachedSectionIds: [],
      sourceOrigin: 'manual' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
    onRefreshGlobalReferences([saved, ...globalReferences]);
    attachReferenceToDoc(saved);
    setManualTitle('');
    setManualAuthors('');
    setManualDoi('');
    setManualPmid('');
    setSubTab('attached');
  };

  const isReferenceCitedInDoc = (ref: WritingReference, idx: number): boolean => {
    if (!activeDocument) return false;
    const allText = activeDocument.sections.map((s) => s.content || '').join(' ');
    return (
      allText.includes(`[${idx + 1}]`) ||
      allText.includes(ref.citationKey) ||
      (ref.doi ? allText.includes(ref.doi) : false)
    );
  };

  const handleConfirmRemove = (refId: string) => {
    if (!activeDocument) return;
    onUpdateDocument({
      ...activeDocument,
      references: attachedRefs.filter((r) => r.id !== refId),
      updatedAt: new Date().toISOString(),
    });
    setConfirmRemoveId(null);
    setStatusMsg('Reference detached from document.');
  };

  const handleDownloadBib = (fmt: 'ris' | 'bib') => {
    const content = fmt === 'ris' ? serializeToRis(attachedRefs) : serializeToBibtex(attachedRefs);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `references.${fmt}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Header & Style Selector */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 font-serif flex items-center gap-2">
            <BookMarked className="w-5 h-5 text-blue-600" />
            <span>Reference Manager & Literature Verification</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Look up real DOIs/PMIDs via Crossref & PubMed, search OpenAlex & Europe PMC, attach sources, and format in 11 styles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Citation Style"
            value={citationStyle}
            onChange={(e) => handleStyleChange(e.target.value as CitationStyleKey)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white font-semibold"
          >
            {CITATION_STYLES_CATALOG.map((cs) => (
              <option key={cs.id} value={cs.id}>
                Style: {cs.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => handleDownloadBib('ris')}
            disabled={attachedRefs.length === 0}
            className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            RIS
          </button>
          <button
            type="button"
            onClick={() => handleDownloadBib('bib')}
            disabled={attachedRefs.length === 0}
            className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            BibTeX
          </button>
          {queuedBridgeCount > 0 && (
            <button
              type="button"
              onClick={handleImportFromLiteratureBridge}
              className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <BookMarked className="w-3.5 h-3.5" />
              Import Queued from Literature Center ({queuedBridgeCount})
            </button>
          )}
        </div>
      </div>

      {citationStyle === 'Custom' && (
        <div className="bg-white rounded-xl p-3 border border-slate-200 flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700 shrink-0">Custom Format Template:</span>
          <input
            type="text"
            value={customFormat}
            onChange={(e) => {
              setCustomFormat(e.target.value);
              if (activeDocument) onUpdateDocument({ ...activeDocument, customCitationFormat: e.target.value });
            }}
            placeholder="[{{index}}] {{authors}} ({{year}}). {{title}}. {{journal}}. {{doi}}"
            className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg font-mono text-xs"
          />
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">{errorMsg}</div>
      )}
      {statusMsg && (
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900">{statusMsg}</div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'attached', label: `Attached Bibliography (${attachedRefs.length})` },
          { id: 'search', label: 'Search PubMed / OpenAlex / Europe PMC' },
          { id: 'lookup', label: 'Add by DOI / PMID / URL' },
          { id: 'import', label: 'Import RIS / BibTeX' },
          { id: 'manual', label: 'Add Manual Reference' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as any)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
              subTab === t.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. Attached Bibliography */}
      {subTab === 'attached' && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3">
          {attachedRefs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No references attached to <strong>{activeDocument?.title || 'current document'}</strong> yet. Use <strong>Search Databases</strong> or <strong>Add by DOI / PMID</strong> above.
            </div>
          ) : (
            attachedRefs.map((ref, idx) => {
              const formatted = formatBibliographyEntry(ref, idx + 1, citationStyle, customFormat);
              const inText = formatInTextCitation(ref, idx + 1, citationStyle);
              const cited = isReferenceCitedInDoc(ref, idx);
              return (
                <div key={ref.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 flex-1 min-w-[220px]">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="font-mono font-bold text-slate-800">{ref.citationKey}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded font-semibold ${
                            ref.verificationStatus === 'incomplete'
                              ? 'bg-amber-100 text-amber-800'
                              : ref.verificationStatus === 'user-entered'
                              ? 'bg-slate-200 text-slate-700'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {ref.verificationStatus}
                        </span>
                        {cited && <span className="text-blue-700 font-semibold">Cited in manuscript</span>}
                      </div>
                      <p className="text-xs text-slate-800 leading-relaxed">{formatted}</p>
                      {ref.missingFields?.length > 0 && (
                        <div className="text-[11px] text-amber-700 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Incomplete metadata: missing {ref.missingFields.join(', ')}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {onInsertCitationIntoSection && (
                        <button
                          type="button"
                          onClick={() => onInsertCitationIntoSection(inText, ref)}
                          className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Insert {inText}
                        </button>
                      )}
                      {confirmRemoveId === ref.id ? (
                        <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg text-[11px]">
                          <span className="text-rose-800 font-semibold">
                            {cited ? 'In use! Detach?' : 'Detach?'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleConfirmRemove(ref.id)}
                            className="px-1.5 py-0.5 bg-rose-600 text-white rounded font-semibold cursor-pointer"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(null)}
                            className="px-1.5 py-0.5 bg-white border border-slate-300 rounded cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(ref.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Remove from document"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 2. Search Databases */}
      {subTab === 'search' && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={dbQuery}
              onChange={(e) => setDbQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSearchDatabases();
              }}
              placeholder="Search live literature (e.g. liposomal doxorubicin cardiotoxicity, semaglutide PK)..."
              className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
            <button
              type="button"
              disabled={dbSearching}
              onClick={handleSearchDatabases}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {dbSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              Search Databases
            </button>
          </div>

          <div className="flex flex-wrap gap-3 text-xs">
            {(['pubmed', 'openalex', 'europepmc'] as const).map((src) => (
              <label key={src} className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={selectedSources.includes(src)}
                  onChange={(e) => {
                    if (e.target.checked) setSelectedSources([...selectedSources, src]);
                    else setSelectedSources(selectedSources.filter((s) => s !== src));
                  }}
                />
                {src === 'pubmed' ? 'PubMed / NCBI' : src === 'openalex' ? 'OpenAlex' : 'Europe PMC'}
              </label>
            ))}
          </div>

          <div className="space-y-2.5 max-h-[460px] overflow-y-auto">
            {dbResults.map((item) => (
              <div key={item.externalId} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold text-blue-700 uppercase">
                      {item.source} {item.year ? `· ${item.year}` : ''} {item.pmid ? `· PMID ${item.pmid}` : ''} {item.doi ? `· DOI ${item.doi}` : ''}
                    </div>
                    <h4 className="text-xs font-bold text-slate-900 mt-0.5">{item.title}</h4>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {(item.authors || []).slice(0, 4).join(', ')} — <em>{item.journal}</em>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddSearchResult(item)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    + Attach
                  </button>
                </div>
                {item.abstract && (
                  <p className="text-[11px] text-slate-500 line-clamp-2">{item.abstract}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. DOI / PMID Lookup */}
      {subTab === 'lookup' && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3">
          <div className="text-xs font-semibold text-slate-800">
            Resolve Authentic Metadata via DOI, PubMed PMID, or Journal URL
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={identifierInput}
              onChange={(e) => setIdentifierInput(e.target.value)}
              placeholder="e.g. 10.1016/j.ijpharm.2023.123456 or PMID 38123456"
              className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
            <button
              type="button"
              disabled={lookupLoading}
              onClick={handleLookupIdentifier}
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {lookupLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
              Verify & Attach
            </button>
          </div>
        </div>
      )}

      {/* 4. Import RIS / BibTeX */}
      {subTab === 'import' && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-800">Paste RIS or BibTeX Records</span>
            <label className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold cursor-pointer inline-flex items-center gap-1">
              <FileUp className="w-3.5 h-3.5" />
              Upload .ris / .bib
              <input
                type="file"
                accept=".ris,.bib,.bibtex,.txt"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setImportText(await f.text());
                }}
                className="hidden"
              />
            </label>
          </div>
          <textarea
            rows={7}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={'TY  - JOUR\nTI  - Liposomal formulation stability\nAU  - Sharma, R\nJO  - Int J Pharm\nPY  - 2024\nDO  - 10.1016/example\nER  - '}
            className="w-full p-3 text-xs font-mono border border-slate-200 rounded-xl"
          />
          <button
            type="button"
            onClick={handleParseImport}
            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
          >
            Parse & Attach References
          </button>
        </div>
      )}

      {/* 5. Manual Reference Entry */}
      {subTab === 'manual' && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={manualType}
              onChange={(e) => setManualType(e.target.value as any)}
              className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
            >
              <option value="journal-article">Journal Article</option>
              <option value="book">Book / Pharmacopoeia</option>
              <option value="book-chapter">Book Chapter</option>
              <option value="guideline">Regulatory Guideline (ICH/FDA/WHO)</option>
              <option value="conference">Conference Proceeding</option>
              <option value="thesis">Thesis / Dissertation</option>
              <option value="patent">Patent</option>
              <option value="website">Website / Database</option>
            </select>
            <input
              type="text"
              value={manualYear}
              onChange={(e) => setManualYear(e.target.value)}
              placeholder="Publication Year (e.g. 2025)"
              className="px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>
          <input
            type="text"
            value={manualTitle}
            onChange={(e) => setManualTitle(e.target.value)}
            placeholder="Full Title *"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl"
          />
          <input
            type="text"
            value={manualAuthors}
            onChange={(e) => setManualAuthors(e.target.value)}
            placeholder="Authors (comma-separated, e.g. Patel A, Kumar S)"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={manualJournal}
              onChange={(e) => setManualJournal(e.target.value)}
              placeholder="Journal / Publisher"
              className="px-3 py-2 border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={manualDoi}
              onChange={(e) => setManualDoi(e.target.value)}
              placeholder="DOI (optional)"
              className="px-3 py-2 border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={manualPmid}
              onChange={(e) => setManualPmid(e.target.value)}
              placeholder="PMID (optional)"
              className="px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>
          <input
            type="text"
            value={manualTags}
            onChange={(e) => setManualTags(e.target.value)}
            placeholder="Tags / Collection (comma-separated)"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl"
          />
          <button
            type="button"
            onClick={handleAddManual}
            className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold cursor-pointer"
          >
            Save & Attach Reference
          </button>
        </div>
      )}
    </div>
  );
};
