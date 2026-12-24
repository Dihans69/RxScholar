import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileDown,
  Globe,
  History,
  Info,
  Loader2,
  RotateCcw,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  exportDeckToPdf,
  exportDeckToPptx,
  exportDeckToStandaloneHtml,
} from '../../services/pptxExportImportService';
import { PresentationClientService } from '../../services/presentationService';
import type {
  PresentationDocument,
  PresentationQualityReport,
  PresentationVersionSnapshot,
} from '../../types/presentationTypes';

export const QualityCheckModal: React.FC<{
  report: PresentationQualityReport;
  onJumpToSlide: (slideIndex: number) => void;
  onClose: () => void;
}> = ({ report, onJumpToSlide, onClose }) => (
  <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-teal-600 dark:text-teal-400" />
          <h3 className="font-bold text-slate-900 dark:text-slate-100">
            Presentation Quality & Readiness Check
          </h3>
        </div>
        <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 overflow-y-auto space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <div className="text-[11px] text-slate-500">Clarity Score</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-teal-600 dark:text-teal-400">
              {report.overallScore}/100
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <div className="text-[11px] text-slate-500">Total Slides</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {report.slideCount}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <div className="text-[11px] text-slate-500">Avg Words / Slide</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {report.averageWordsPerSlide}
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300">{report.summary}</p>

        <div className="space-y-2">
          {report.issues.length === 0 ? (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> All slides pass density, pacing, and citation checks.
            </div>
          ) : (
            report.issues.map((issue) => (
              <div
                key={issue.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    {issue.severity === 'warning' ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                    ) : (
                      <Info className="w-3.5 h-3.5 text-sky-500" />
                    )}
                    <span>{issue.message}</span>
                  </div>
                  {typeof issue.slideNumber === 'number' && (
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToSlide(issue.slideNumber! - 1);
                        onClose();
                      }}
                      className="text-[11px] font-semibold text-teal-600 hover:underline shrink-0 cursor-pointer"
                    >
                      Go to Slide {issue.slideNumber}
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{issue.suggestion}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  </div>
);

export const ExportCenterModal: React.FC<{
  deck: PresentationDocument;
  onExportPngSlide: () => void;
  onClose: () => void;
}> = ({ deck, onExportPngSlide, onClose }) => {
  const [busyFormat, setBusyFormat] = useState<string | null>(null);
  const [compatNotes, setCompatNotes] = useState<string[]>([]);

  const has3D = (deck.slides || []).some((s) => s.elements.some((e) => e.type === 'model3d'));
  const hasAnimations = (deck.slides || []).some((s) => (s.animations?.length || 0) > 0);

  const handlePptx = async () => {
    setBusyFormat('pptx');
    try {
      const res = await exportDeckToPptx(deck);
      setCompatNotes(res.compatibilityNotes);
      await PresentationClientService.logExport({
        presentationId: deck.id,
        format: 'pptx',
        slideCount: deck.slides.length,
        includedAnimations: hasAnimations,
        included3DSnapshots: has3D,
        compatibilityNotes: res.compatibilityNotes.join('; ') || 'Standard OOXML editable export',
      }).catch(() => {});
    } finally {
      setBusyFormat(null);
    }
  };

  const handlePdf = async () => {
    setBusyFormat('pdf');
    try {
      exportDeckToPdf(deck);
      await PresentationClientService.logExport({
        presentationId: deck.id,
        format: 'pdf',
        slideCount: deck.slides.length,
        includedAnimations: false,
        included3DSnapshots: has3D,
        compatibilityNotes: 'Print-ready PDF slide deck',
      }).catch(() => {});
    } finally {
      setBusyFormat(null);
    }
  };

  const handleHtml = async () => {
    setBusyFormat('html');
    try {
      exportDeckToStandaloneHtml(deck);
      await PresentationClientService.logExport({
        presentationId: deck.id,
        format: 'html',
        slideCount: deck.slides.length,
        includedAnimations: hasAnimations,
        included3DSnapshots: has3D,
        compatibilityNotes: 'Standalone interactive HTML deck',
      }).catch(() => {});
    } finally {
      setBusyFormat(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileDown className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            <h3 className="font-bold text-slate-900 dark:text-slate-100">
              Export & Compatibility Center
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1.5">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              Honest PowerPoint & 3D Compatibility Disclosure
            </div>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Exported <strong>.pptx</strong> files contain genuinely editable PowerPoint shapes, text boxes, comparison tables, native charts, speaker notes, and OOXML{' '}
              <code className="font-mono">&lt;p:transition&gt;</code> / <code className="font-mono">&lt;p:timing&gt;</code>{' '}
              entrance tags. Slides with interactive Three.js 3D viewports embed captured high-resolution snapshots inside PowerPoint and remain fully orbitable inside RxScholar Presenter Mode &amp; HTML export.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handlePptx}
              disabled={busyFormat !== null}
              className="p-3.5 rounded-xl border border-teal-500/40 bg-teal-50/40 dark:bg-teal-950/20 hover:border-teal-500 text-left space-y-1 cursor-pointer"
            >
              <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center justify-between">
                <span>Editable PowerPoint (.pptx)</span>
                {busyFormat === 'pptx' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 text-teal-600" />}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Editable shapes, tables, native charts, notes &amp; OOXML transitions.
              </p>
            </button>

            <button
              type="button"
              onClick={handlePdf}
              disabled={busyFormat !== null}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-left space-y-1 cursor-pointer"
            >
              <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center justify-between">
                <span>Print Slide Deck (.pdf)</span>
                {busyFormat === 'pdf' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Clean widescreen handout &amp; archive PDF with 3D snapshots.
              </p>
            </button>

            <button
              type="button"
              onClick={handleHtml}
              disabled={busyFormat !== null}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-left space-y-1 cursor-pointer"
            >
              <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center justify-between">
                <span>Interactive HTML Deck (.html)</span>
                <Globe className="w-4 h-4" />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Offline standalone browser slideshow with speaker notes.
              </p>
            </button>

            <button
              type="button"
              onClick={onExportPngSlide}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-left space-y-1 cursor-pointer"
            >
              <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center justify-between">
                <span>Current Slide Image (.png)</span>
                <Download className="w-4 h-4" />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                High-resolution raster export of the active slide.
              </p>
            </button>
          </div>

          {compatNotes.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-1">
              <div className="font-semibold text-amber-800 dark:text-amber-300">Export Notes</div>
              {compatNotes.map((n, i) => (
                <div key={i} className="text-[11px] text-amber-700 dark:text-amber-200">
                  · {n}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const VersionsAndShareModal: React.FC<{
  mode: 'versions' | 'share';
  deck: PresentationDocument;
  versions: PresentationVersionSnapshot[];
  onRestoreVersion: (versionId: string) => void;
  onToggleShare: (visibility: 'private' | 'shared') => void;
  onClose: () => void;
}> = ({ mode, deck, versions, onRestoreVersion, onToggleShare, onClose }) => {
  const [copied, setCopied] = useState(false);
  const shareUrl =
    deck.visibility === 'shared' && deck.shareToken
      ? `${window.location.origin}/?sharedPresentation=${deck.shareToken}`
      : '';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
            {mode === 'versions' ? <History className="w-4 h-4 text-teal-600" /> : <Share2 className="w-4 h-4 text-teal-600" />}
            <span>{mode === 'versions' ? 'Presentation Version History' : 'Share Presentation'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 text-xs space-y-3 max-h-[70vh] overflow-y-auto">
          {mode === 'versions' ? (
            versions.length === 0 ? (
              <p className="text-slate-500">No saved snapshots recorded yet.</p>
            ) : (
              versions.map((v) => (
                <div
                  key={v.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      v{v.versionNumber} · {v.label}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {new Date(v.createdAt).toLocaleString()} · {v.snapshot?.slides?.length || 0} slides
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRestoreVersion(v.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 text-white font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Restore
                  </button>
                </div>
              ))
            )
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    Visibility: {deck.visibility === 'shared' ? 'Shared Link Active' : 'Private to Owner'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    All presentations default to private unless you explicitly generate a share link.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleShare(deck.visibility === 'shared' ? 'private' : 'shared')}
                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                    deck.visibility === 'shared'
                      ? 'bg-rose-600 text-white'
                      : 'bg-teal-600 text-white'
                  }`}
                >
                  {deck.visibility === 'shared' ? 'Revoke Link' : 'Enable Link'}
                </button>
              </div>
              {shareUrl && (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(shareUrl);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" /> {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
