import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Search,
  Bookmark,
  Highlighter,
  Trash2,
  Upload,
  AlertTriangle,
  Download,
  Loader2,
  FileText,
  Printer,
} from 'lucide-react';
import type {
  UserPaperAnnotation,
  UserPaperLibraryEntry,
  UserReadingProgress,
} from '../../types/literatureCenter';
import { LiteratureCenterService } from '../../services/literatureCenterService';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface LiteraturePdfReaderProps {
  entry: UserPaperLibraryEntry;
  initialProgress?: UserReadingProgress;
  isAuthenticated: boolean;
  onEntryUpdated: (entry: UserPaperLibraryEntry) => void;
  onProgressUpdated: (progress: UserReadingProgress) => void;
  onExtractedTextReady?: (text: string) => void;
  onClose?: () => void;
}

const HIGHLIGHT_STYLES: Record<UserPaperAnnotation['color'], string> = {
  yellow: 'bg-amber-200/70 dark:bg-amber-700/40 text-amber-950 dark:text-amber-100',
  green: 'bg-emerald-200/70 dark:bg-emerald-700/40 text-emerald-950 dark:text-emerald-100',
  blue: 'bg-sky-200/70 dark:bg-sky-700/40 text-sky-950 dark:text-sky-100',
  pink: 'bg-rose-200/70 dark:bg-rose-700/40 text-rose-950 dark:text-rose-100',
};

export const LiteraturePdfReader: React.FC<LiteraturePdfReaderProps> = ({
  entry,
  initialProgress,
  isAuthenticated,
  onEntryUpdated,
  onProgressUpdated,
  onExtractedTextReady,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pageNum, setPageNum] = useState(initialProgress?.lastPage || 1);
  const [numPages, setNumPages] = useState(entry.uploadedPdf?.pageCount || 0);
  const [scale, setScale] = useState(1.2);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pageTextMap, setPageTextMap] = useState<Record<number, string>>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [searchHits, setSearchHits] = useState<number[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [bookmarkedPages, setBookmarkedPages] = useState<number[]>(initialProgress?.bookmarkedPages || []);

  // Annotations
  const [annotations, setAnnotations] = useState<UserPaperAnnotation[]>([]);
  const [hlText, setHlText] = useState('');
  const [hlComment, setHlComment] = useState('');
  const [hlColor, setHlColor] = useState<UserPaperAnnotation['color']>('yellow');
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const currentVersion = entry.uploadedPdf?.versionHash || 'external';

  const loadAnnotations = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await LiteratureCenterService.getAnnotations(entry.paperId);
      setAnnotations(res.items || []);
    } catch {
      // Non-fatal
    }
  }, [entry.paperId, isAuthenticated]);

  useEffect(() => {
    loadAnnotations();
  }, [loadAnnotations]);

  // Load user-uploaded PDF blob if available
  useEffect(() => {
    let active = true;
    let urlToRevoke: string | null = null;
    if (!entry.uploadedPdf?.hasLocalBlob || !isAuthenticated) {
      setPdfDoc(null);
      return;
    }
    setLoadingPdf(true);
    setPdfError(null);
    LiteratureCenterService.fetchUserPdfBlob(entry.paperId)
      .then(async (blob) => {
        if (!active) return;
        urlToRevoke = URL.createObjectURL(blob);
        setPdfBlobUrl(urlToRevoke);
        const ab = await blob.arrayBuffer();
        const doc = await pdfjsLib.getDocument({ data: ab }).promise;
        if (!active) return;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        const targetPage = Math.min(doc.numPages, Math.max(1, initialProgress?.lastPage || 1));
        setPageNum(targetPage);

        // Extract text per page (capped at 40 pages to keep UI responsive)
        const texts: Record<number, string> = {};
        const maxExtract = Math.min(doc.numPages, 40);
        for (let i = 1; i <= maxExtract; i++) {
          const p = await doc.getPage(i);
          const tc = await p.getTextContent();
          texts[i] = tc.items.map((it: any) => it.str || '').join(' ').trim();
        }
        if (active) {
          setPageTextMap(texts);
          const combined = Object.values(texts).join('\n\n');
          if (combined && onExtractedTextReady) onExtractedTextReady(combined);
        }
      })
      .catch((err: any) => {
        if (!active) return;
        setPdfError(err?.message || 'Unable to render PDF. Ensure file is valid and unencrypted.');
      })
      .finally(() => {
        if (active) setLoadingPdf(false);
      });
    return () => {
      active = false;
      if (urlToRevoke) URL.revokeObjectURL(urlToRevoke);
    };
  }, [entry.paperId, entry.uploadedPdf?.versionHash, isAuthenticated]);

  // Render active page to canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    pdfDoc.getPage(pageNum).then((page) => {
      if (cancelled || !canvasRef.current) return;
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      canvas.height = viewport.height;
      canvas.width = viewport.width;
      page.render({ canvasContext: ctx, viewport, canvas } as any);
    });
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNum, scale]);

  // Persist reading progress
  useEffect(() => {
    if (!pdfDoc || !isAuthenticated || numPages <= 0) return;
    const t = setTimeout(() => {
      LiteratureCenterService.updateProgress(entry.paperId, {
        lastPage: pageNum,
        totalPages: numPages,
        pdfVersion: currentVersion,
        bookmarkedPages,
      })
        .then((res) => onProgressUpdated(res.progress))
        .catch(() => {});
    }, 500);
    return () => clearTimeout(t);
  }, [pageNum, numPages, bookmarkedPages, pdfDoc, isAuthenticated, entry.paperId, currentVersion]);

  const handleUploadLocalPdf = async (file: File) => {
    if (!isAuthenticated) {
      setStatusMsg('Sign in to attach and persist a personal PDF.');
      return;
    }
    if (file.type !== 'application/pdf') {
      setStatusMsg('Only valid PDF files are accepted.');
      return;
    }
    setUploading(true);
    setStatusMsg(null);
    setPdfError(null);
    try {
      const ab = await file.arrayBuffer();
      let extractedText = '';
      let pageCount: number | null = null;
      try {
        const doc = await pdfjsLib.getDocument({ data: ab.slice(0) }).promise;
        pageCount = doc.numPages;
        const chunks: string[] = [];
        const max = Math.min(doc.numPages, 30);
        for (let i = 1; i <= max; i++) {
          const p = await doc.getPage(i);
          const tc = await p.getTextContent();
          chunks.push(`[Page ${i}] ` + tc.items.map((it: any) => it.str || '').join(' '));
        }
        extractedText = chunks.join('\n\n');
      } catch {
        setStatusMsg('PDF loaded with extraction warning (possibly scanned or encrypted).');
      }
      const reader = new FileReader();
      const base64Data: string = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read PDF file'));
        reader.readAsDataURL(file);
      });
      const res = await LiteratureCenterService.uploadPdf(entry.paperId, {
        fileName: file.name,
        base64Data,
        extractedText,
        pageCount,
      });
      onEntryUpdated(res.entry);
      setStatusMsg(`Attached "${file.name}" (${res.entry.uploadedPdf?.extractionStatus}).`);
    } catch (e: any) {
      setPdfError(e?.message || 'PDF upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSearch = () => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) {
      setSearchHits([]);
      return;
    }
    const hits = Object.entries(pageTextMap)
      .filter(([, text]) => text.toLowerCase().includes(q))
      .map(([p]) => Number(p));
    setSearchHits(hits);
    if (hits.length > 0) setPageNum(hits[0]);
  };

  const toggleBookmarkPage = () => {
    setBookmarkedPages((prev) =>
      prev.includes(pageNum) ? prev.filter((p) => p !== pageNum) : [...prev, pageNum].sort((a, b) => a - b)
    );
  };

  const handleAddAnnotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated || (!hlText.trim() && !hlComment.trim())) return;
    const res = await LiteratureCenterService.addAnnotation({
      paperId: entry.paperId,
      pdfVersion: currentVersion,
      pageNumber: pageNum,
      color: hlColor,
      highlightText: hlText.trim(),
      comment: hlComment.trim(),
      tags: [],
    });
    setAnnotations((prev) => [res.annotation, ...prev]);
    setHlText('');
    setHlComment('');
  };

  const handleDeleteAnnotation = async (id: string) => {
    await LiteratureCenterService.deleteAnnotation(id);
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
  };

  const versionMismatchCount = annotations.filter(
    (a) => a.pdfVersion !== currentVersion && a.pdfVersion !== 'default'
  ).length;

  const oaPdfUrl = entry.paper.oaLocations.find((l) => l.pdfUrl)?.pdfUrl;

  return (
    <div
      ref={containerRef}
      className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col ${
        isFullscreen ? 'fixed inset-2 z-50 shadow-2xl' : ''
      }`}
    >
      {/* Toolbar */}
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50 dark:bg-slate-950">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="w-4 h-4 text-sky-600 shrink-0" />
          <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[260px]">
            {entry.uploadedPdf?.fileName || entry.paper.title}
          </span>
          {numPages > 0 && (
            <span className="font-mono tabular-nums text-slate-500 shrink-0">
              Page {pageNum}/{numPages}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {pdfDoc && (
            <>
              <button
                onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Previous page"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
                className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Next page"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setScale((s) => Math.max(0.6, Number((s - 0.2).toFixed(1))))}
                className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[11px] px-1">{Math.round(scale * 100)}%</span>
              <button
                onClick={() => setScale((s) => Math.min(2.6, Number((s + 0.2).toFixed(1))))}
                className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setScale(1.1)}
                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-semibold"
              >
                Fit Width
              </button>
              <button
                onClick={toggleBookmarkPage}
                className={`p-1.5 rounded border ${
                  bookmarkedPages.includes(pageNum)
                    ? 'border-sky-500 text-sky-600 bg-sky-50 dark:bg-sky-950/50'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
                title="Bookmark page"
              >
                <Bookmark className="w-3.5 h-3.5" fill={bookmarkedPages.includes(pageNum) ? 'currentColor' : 'none'} />
              </button>
              {pdfBlobUrl && (
                <>
                  <a
                    href={pdfBlobUrl}
                    download={entry.uploadedPdf?.fileName || 'paper.pdf'}
                    className="p-1.5 rounded border border-slate-200 dark:border-slate-700"
                    title="Download PDF"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                  <button
                    onClick={() => {
                      const iframe = document.createElement('iframe');
                      iframe.style.display = 'none';
                      iframe.src = pdfBlobUrl;
                      document.body.appendChild(iframe);
                      iframe.onload = () => iframe.contentWindow?.print();
                    }}
                    className="p-1.5 rounded border border-slate-200 dark:border-slate-700"
                    title="Print PDF"
                  >
                    <Printer className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </>
          )}

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Uploading...' : entry.uploadedPdf ? 'Replace PDF' : 'Upload Personal PDF'}</span>
            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadLocalPdf(f);
              }}
            />
          </label>

          <button
            onClick={() => setIsFullscreen((v) => !v)}
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700"
            title="Toggle fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          {onClose && (
            <button onClick={onClose} className="px-2 py-1 text-xs font-semibold text-slate-500 hover:text-slate-900">
              Close
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2 text-xs bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 border-b border-sky-200 dark:border-sky-900">
          {statusMsg}
        </div>
      )}

      {versionMismatchCount > 0 && (
        <div className="px-4 py-2 text-xs bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-b border-amber-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            {versionMismatchCount} annotation(s) belong to an earlier PDF version hash and are kept flagged rather than silently shifted.
          </span>
        </div>
      )}

      {/* Body Split: Canvas + Annotations Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-[520px]">
        {/* Reader Pane */}
        <div className="lg:col-span-8 bg-slate-100 dark:bg-slate-950 p-4 overflow-auto flex flex-col items-center gap-3">
          {pdfDoc && (
            <div className="w-full max-w-2xl flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  placeholder="Search inside extracted PDF text..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <button
                onClick={handleSearch}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950"
              >
                Find
              </button>
              {searchHits.length > 0 && (
                <div className="flex items-center gap-1 text-[11px] font-mono">
                  <span>Hits:</span>
                  {searchHits.slice(0, 6).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPageNum(p)}
                      className={`px-1.5 py-0.5 rounded ${p === pageNum ? 'bg-sky-600 text-white' : 'bg-white dark:bg-slate-800'}`}
                    >
                      p.{p}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {loadingPdf && (
            <div className="py-20 flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Rendering PDF & extracting page text via PDF.js...</span>
            </div>
          )}

          {pdfError && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 text-xs text-rose-700 dark:text-rose-300 max-w-lg">
              {pdfError}
            </div>
          )}

          {pdfDoc && !loadingPdf && (
            <canvas ref={canvasRef} className="shadow-lg rounded bg-white max-w-full" />
          )}

          {!pdfDoc && !loadingPdf && (
            <div className="py-16 px-6 text-center space-y-3 max-w-md">
              <FileText className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                No personal PDF attached yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Upload a legally obtained PDF to render, search, extract text, highlight, and save reading progress directly inside RxScholar.
                {oaPdfUrl && ' Or open the discovered legitimate open-access PDF link below.'}
              </p>
              {oaPdfUrl && (
                <a
                  href={oaPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 text-white text-xs font-semibold"
                >
                  Open Verified Open-Access PDF
                </a>
              )}
            </div>
          )}

          {entry.uploadedPdf && (
            <p className="text-[11px] font-mono text-slate-500">
              Status: {entry.uploadedPdf.extractionStatus} · {entry.uploadedPdf.extractionNote}
            </p>
          )}
        </div>

        {/* Highlights, Comments & Bookmarks Sidebar */}
        <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 p-4 space-y-4 overflow-y-auto max-h-[680px]">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-2">
              <Highlighter className="w-3.5 h-3.5" />
              <span>Annotations & Page Notes ({annotations.length})</span>
            </h3>

            <form onSubmit={handleAddAnnotation} className="space-y-2 text-xs">
              <textarea
                rows={2}
                value={hlText}
                onChange={(e) => setHlText(e.target.value)}
                placeholder="Paste excerpt or highlighted quote from this page..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <textarea
                rows={2}
                value={hlComment}
                onChange={(e) => setHlComment(e.target.value)}
                placeholder="Your comment or observation..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {(['yellow', 'green', 'blue', 'pink'] as const).map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setHlColor(c)}
                      className={`w-5 h-5 rounded-full border-2 ${
                        c === 'yellow'
                          ? 'bg-amber-300'
                          : c === 'green'
                            ? 'bg-emerald-300'
                            : c === 'blue'
                              ? 'bg-sky-300'
                              : 'bg-rose-300'
                      } ${hlColor === c ? 'border-slate-900 dark:border-white' : 'border-transparent'}`}
                      title={`Highlight color: ${c}`}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={!isAuthenticated || (!hlText.trim() && !hlComment.trim())}
                  className="px-3 py-1 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 font-semibold disabled:opacity-50"
                >
                  Save p.{pageNum}
                </button>
              </div>
            </form>
          </div>

          {bookmarkedPages.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Bookmarked Pages</p>
              <div className="flex flex-wrap gap-1.5">
                {bookmarkedPages.map((p) => (
                  <button
                    key={p}
                    onClick={() => setPageNum(p)}
                    className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11px] hover:bg-sky-100"
                  >
                    p.{p}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            {annotations.map((ann) => (
              <div key={ann.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[11px]">
                  <button
                    onClick={() => setPageNum(ann.pageNumber)}
                    className="font-mono font-bold text-sky-700 dark:text-sky-400 hover:underline"
                  >
                    Page {ann.pageNumber}
                  </button>
                  <button
                    onClick={() => handleDeleteAnnotation(ann.id)}
                    className="text-slate-400 hover:text-rose-600"
                    title="Delete annotation"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                {ann.highlightText && (
                  <p className={`p-2 rounded text-[11px] leading-snug ${HIGHLIGHT_STYLES[ann.color]}`}>
                    “{ann.highlightText}”
                  </p>
                )}
                {ann.comment && <p className="text-slate-700 dark:text-slate-300">{ann.comment}</p>}
                {ann.pdfVersion !== currentVersion && ann.pdfVersion !== 'default' && (
                  <p className="text-[10px] font-mono text-amber-700">From PDF v:{ann.pdfVersion}</p>
                )}
              </div>
            ))}
            {annotations.length === 0 && (
              <p className="text-xs text-slate-400">No annotations saved for this paper yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
