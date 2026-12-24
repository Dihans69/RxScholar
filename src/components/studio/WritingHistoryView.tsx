import React, { useEffect, useState } from 'react';
import { Clock, History, Loader2, RotateCcw, FileText, ArrowRightLeft } from 'lucide-react';
import type { RxDocument, WritingVersionSnapshot } from '../../types/writingStudioTypes';
import { WritingStudioClientService } from '../../services/writingStudioFirestoreService';
import { stripHtmlToText } from '../../utils/citationFormatter';

interface WritingHistoryViewProps {
  activeDocument: RxDocument | null;
  documents: RxDocument[];
  onSelectDocument: (doc: RxDocument) => void;
  onRestoredDocument: (doc: RxDocument) => void;
}

export const WritingHistoryView: React.FC<WritingHistoryViewProps> = ({
  activeDocument,
  documents,
  onSelectDocument,
  onRestoredDocument,
}) => {
  const [selectedDocId, setSelectedDocId] = useState<string>(activeDocument?.id || documents[0]?.id || '');
  const [versions, setVersions] = useState<WritingVersionSnapshot[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedVersion, setSelectedVersion] = useState<WritingVersionSnapshot | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (activeDocument?.id && !selectedDocId) setSelectedDocId(activeDocument.id);
  }, [activeDocument?.id]);

  const loadHistory = async (docId: string) => {
    if (!docId) return;
    setLoading(true);
    setNotice(null);
    try {
      const list = await WritingStudioClientService.listVersions(docId);
      setVersions(list);
      setSelectedVersion(list[0] || null);
    } catch (err: any) {
      setNotice(err?.message || 'Version history unavailable offline.');
      setVersions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory(selectedDocId);
  }, [selectedDocId]);

  const targetDoc = documents.find((d) => d.id === selectedDocId) || activeDocument;

  const handleRestore = async (ver: WritingVersionSnapshot) => {
    if (!selectedDocId) return;
    setRestoring(true);
    try {
      const restored = await WritingStudioClientService.restoreVersion(selectedDocId, ver.id);
      onRestoredDocument(restored);
      setNotice(`Restored revision "${ver.label}" (pre-restore backup saved automatically).`);
      await loadHistory(selectedDocId);
    } catch (err: any) {
      setNotice(err?.message || 'Restore failed.');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 font-serif flex items-center gap-2">
            <History className="w-5 h-5 text-blue-600" />
            <span>Writing History & Version Snapshots</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Inspect timestamped auto-saves, checkpoints, and pre-AI backups. Restore any revision without losing your current work.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Select document history"
            value={selectedDocId}
            onChange={(e) => {
              setSelectedDocId(e.target.value);
              const found = documents.find((d) => d.id === e.target.value);
              if (found) onSelectDocument(found);
            }}
            className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white max-w-xs"
          >
            {documents.filter((d) => !d.isDeleted).map((d) => (
              <option key={d.id} value={d.id}>
                {d.title} (Rev v{d.revisionNumber || 1})
              </option>
            ))}
          </select>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-200 text-xs text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading version snapshots…
        </div>
      ) : versions.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-200 text-xs text-slate-500">
          <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          No server snapshots recorded for this document yet. Click <strong>Save Version</strong> inside the editor to record checkpoints.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-2">
            {versions.map((ver) => (
              <div
                key={ver.id}
                onClick={() => setSelectedVersion(ver)}
                className={`p-4 rounded-xl border bg-white transition cursor-pointer flex items-start justify-between gap-3 ${
                  selectedVersion?.id === ver.id
                    ? 'border-blue-600 ring-1 ring-blue-500/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 truncate">{ver.label}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-medium">
                      {ver.snapshotType}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">{ver.changeSummary}</p>
                  <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                    Rev v{ver.revisionNumber} · {ver.wordCount} words · {new Date(ver.createdAt).toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={restoring}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRestore(ver);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Restore
                </button>
              </div>
            ))}
          </div>

          <div className="lg:col-span-7">
            {selectedVersion ? (
              <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <div className="text-xs text-slate-500 flex items-center gap-1.5">
                      <ArrowRightLeft className="w-3.5 h-3.5 text-blue-600" />
                      Snapshot Comparison against Current Draft ({targetDoc?.title})
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">{selectedVersion.label}</h3>
                  </div>
                  <button
                    type="button"
                    disabled={restoring}
                    onClick={() => handleRestore(selectedVersion)}
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restore This Snapshot
                  </button>
                </div>

                <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                  {selectedVersion.sections.map((sec, idx) => {
                    const currentSec = targetDoc?.sections.find((s) => s.id === sec.id || s.title === sec.title);
                    const snapText = stripHtmlToText(sec.content || sec.htmlContent || '');
                    const curText = stripHtmlToText(currentSec?.content || currentSec?.htmlContent || '');
                    const changed = snapText.trim() !== curText.trim();
                    return (
                      <div key={sec.id || idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800">{sec.title}</span>
                          <span className={changed ? 'text-amber-700 font-semibold' : 'text-slate-400'}>
                            {changed ? 'Modified since snapshot' : 'Unchanged'}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                          <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                            <div className="font-semibold text-slate-500 mb-1">Snapshot ({sec.wordCount}w)</div>
                            <p className="text-slate-700 whitespace-pre-wrap line-clamp-6">{snapText || 'Empty'}</p>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                            <div className="font-semibold text-slate-500 mb-1">Current ({currentSec?.wordCount || 0}w)</div>
                            <p className="text-slate-700 whitespace-pre-wrap line-clamp-6">{curText || 'Section removed or empty'}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
