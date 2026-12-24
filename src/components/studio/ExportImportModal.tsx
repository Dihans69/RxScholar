import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Loader2,
  Printer,
  Upload,
} from 'lucide-react';
import type { RxDocument } from '../../types/writingStudioTypes';
import { WritingStudioClientService } from '../../services/writingStudioFirestoreService';
import { compileDocumentMarkdown } from '../../utils/citationFormatter';

interface ExportImportViewProps {
  document: RxDocument;
  onUpdateDocument: (updated: RxDocument) => void;
  onCreateImportedDocument?: (importedDoc: RxDocument) => void;
}

export const ExportImportModal: React.FC<ExportImportViewProps> = ({
  document: doc,
  onUpdateDocument,
  onCreateImportedDocument,
}) => {
  const [downloading, setDownloading] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const previewMarkdown = useMemo(() => compileDocumentMarkdown(doc), [doc]);

  const triggerDownload = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExport = async (format: 'docx' | 'txt' | 'md' | 'html' | 'ris' | 'bibtex') => {
    setDownloading(format);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await WritingStudioClientService.exportFile(doc, format);
      if (res.contentBase64) {
        const binary = atob(res.contentBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        triggerDownload(new Blob([bytes], { type: res.mimeType }), res.fileName);
      } else if (res.textContent !== undefined) {
        triggerDownload(new Blob([res.textContent], { type: res.mimeType }), res.fileName);
      }
      setStatusMsg(`Exported ${res.fileName} cleanly.`);
    } catch (err: any) {
      setErrorMsg(err?.message || `Export failed for ${format}.`);
    } finally {
      setDownloading(null);
    }
  };

  const handleImportUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const isBinary = /\.(docx|pdf)$/i.test(file.name);
      const payload: any = { fileName: file.name, mimeType: file.type };
      if (isBinary) {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
        payload.contentBase64 = btoa(bin);
      } else {
        payload.textContent = await file.text();
      }
      const imported = await WritingStudioClientService.importFile(payload);
      if (imported.references?.length && imported.sections.length === 0) {
        onUpdateDocument({
          ...doc,
          references: [...(doc.references || []), ...imported.references],
          updatedAt: new Date().toISOString(),
        });
        setStatusMsg(`Imported ${imported.references.length} references into "${doc.title}".`);
      } else {
        const nextDoc = await WritingStudioClientService.createDocument({
          title: imported.title,
          docCategory: doc.docCategory,
          docType: doc.docType,
          topic: imported.title,
          sections: imported.sections,
          references: imported.references,
          rawMarkdownContent: imported.rawText,
          contentHtml: imported.htmlContent || '',
        });
        if (onCreateImportedDocument) onCreateImportedDocument(nextDoc);
        setStatusMsg(
          `Imported ${file.name} (${imported.detectedFormat.toUpperCase()}). ${imported.warnings?.join(' ') || ''}`
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'File import failed.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 font-serif flex items-center gap-2">
            <Download className="w-5 h-5 text-blue-600" />
            <span>Export, Print Preview & Document Import</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Generate genuine OOXML Word (.docx), printable PDF, HTML, Markdown, TXT, RIS, and BibTeX packages — preserving tables, TOC, figures, and bibliography.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".docx,.pdf,.txt,.md,.html,.csv,.ris,.bib,.bibtex"
            onChange={handleImportUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={importing}
            onClick={() => fileRef.current?.click()}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            Import File into Studio
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">{errorMsg}</div>
      )}

      {/* Export Actions Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
        {[
          { fmt: 'docx', label: 'Word (.docx)', desc: 'OOXML Manuscript' },
          { fmt: 'pdf', label: 'Print / PDF', desc: 'Clean Print Layout' },
          { fmt: 'html', label: 'HTML (.html)', desc: 'Formatted Web Doc' },
          { fmt: 'md', label: 'Markdown (.md)', desc: 'Structured Text' },
          { fmt: 'txt', label: 'Plain Text (.txt)', desc: 'Unformatted Copy' },
          { fmt: 'ris', label: 'RIS Citations', desc: 'Reference Interchange' },
          { fmt: 'bibtex', label: 'BibTeX (.bib)', desc: 'LaTeX Bibliography' },
        ].map((item) => (
          <button
            key={item.fmt}
            type="button"
            disabled={downloading === item.fmt}
            onClick={() => (item.fmt === 'pdf' ? window.print() : handleExport(item.fmt as any))}
            className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40 text-left transition cursor-pointer flex flex-col justify-between gap-2"
          >
            <div className="font-bold text-slate-900 flex items-center justify-between">
              <span>{item.label}</span>
              {downloading === item.fmt ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
              ) : item.fmt === 'pdf' ? (
                <Printer className="w-3.5 h-3.5 text-slate-500" />
              ) : (
                <Download className="w-3.5 h-3.5 text-blue-600" />
              )}
            </div>
            <span className="text-[11px] text-slate-500">{item.desc}</span>
          </button>
        ))}
      </div>

      {/* Live Print/Manuscript Preview */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Eye className="w-4 h-4 text-blue-600" />
            Compiled Manuscript Export Preview
          </span>
          <span className="text-[11px] text-slate-500">
            Citation Style: <strong>{doc.citationStyle || 'Vancouver'}</strong>
          </span>
        </div>
        <pre className="whitespace-pre-wrap font-serif text-xs text-slate-800 bg-slate-50 p-5 rounded-xl border border-slate-200 max-h-[480px] overflow-y-auto leading-relaxed">
          {previewMarkdown}
        </pre>
      </div>
    </div>
  );
};
