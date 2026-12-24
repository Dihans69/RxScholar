import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookMarked,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  History,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  DocumentSection,
  RxDocument,
  WritingReference,
} from '../../types/writingStudioTypes';
import { findDocTypeDefinition } from '../../data/writingStudioCatalog';
import { StudioService } from '../../services/studioService';
import { WritingStudioClientService } from '../../services/writingStudioFirestoreService';
import { countWordsFromText } from '../../utils/citationFormatter';
import { RichDocumentEditor, SaveStatusState } from './RichDocumentEditor';
import { ReferenceManagerView } from './ReferenceManagerView';
import { WritingAIAssistantPanel } from './WritingAIAssistantPanel';
import { QualityReviewPanel } from './QualityReviewPanel';
import { VisualsAndChartsAssistant } from './VisualsAndChartsAssistant';
import { CollaborationShareModal } from './CollaborationShareModal';
import { WritingHistoryView } from './WritingHistoryView';
import { ExportImportModal } from './ExportImportModal';

export type WorkspaceToolMode =
  | 'editor'
  | 'references'
  | 'ai'
  | 'quality'
  | 'visuals'
  | 'comments'
  | 'history'
  | 'export';

interface DocumentWorkspaceEditorProps {
  document: RxDocument;
  allDocuments?: RxDocument[];
  onUpdateDocument: (doc: RxDocument) => void;
  onCreatedImportedDocument?: (doc: RxDocument) => void;
  onNavigateTab: (tabId: string) => void;
  globalReferences?: WritingReference[];
  onRefreshGlobalReferences?: (refs: WritingReference[]) => void;
  initialSectionId?: string;
  initialToolMode?: WorkspaceToolMode;
}

export const DocumentWorkspaceEditor: React.FC<DocumentWorkspaceEditorProps> = ({
  document: doc,
  allDocuments = [],
  onUpdateDocument,
  onCreatedImportedDocument,
  onNavigateTab,
  globalReferences = [],
  onRefreshGlobalReferences,
  initialSectionId,
  initialToolMode = 'editor',
}) => {
  const [activeSectionId, setActiveSectionId] = useState<string>(
    initialSectionId || doc.sections[0]?.id || 'sec-1'
  );
  const [toolMode, setToolMode] = useState<WorkspaceToolMode>(initialToolMode);
  const [outlineOpen, setOutlineOpen] = useState<boolean>(true);
  const [mobileOutlineOpen, setMobileOutlineOpen] = useState<boolean>(false);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);

  // Strict server-verified persistence state
  const [saveStatus, setSaveStatus] = useState<SaveStatusState>(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline-queued' : 'saved'
  );
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(doc.lastSavedAt || doc.updatedAt || null);
  const [conflictRevision, setConflictRevision] = useState<number | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const latestDocRef = useRef<RxDocument>(doc);
  const revisionRef = useRef<number>(doc.revisionNumber || 1);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyRef = useRef<boolean>(false);

  // Sync section & revision state when switching active document
  useEffect(() => {
    latestDocRef.current = doc;
    revisionRef.current = doc.revisionNumber || 1;
    setLastSavedAt(doc.lastSavedAt || doc.updatedAt || null);
    if (initialSectionId && doc.sections.some((s) => s.id === initialSectionId)) {
      setActiveSectionId(initialSectionId);
    } else if (!doc.sections.some((s) => s.id === activeSectionId)) {
      setActiveSectionId(doc.sections[0]?.id || 'sec-1');
    }
  }, [doc.id, initialSectionId]);

  useEffect(() => {
    setToolMode(initialToolMode);
  }, [initialToolMode]);

  const docTypeDef = useMemo(() => findDocTypeDefinition(doc.docType), [doc.docType]);

  const persistToBackend = useCallback(
    async (
      targetDoc: RxDocument,
      options?: { createSnapshot?: boolean; label?: string; snapshotType?: 'auto' | 'manual' | 'pre-replace' }
    ) => {
      setSaveStatus('saving');
      setSaveErrorMessage(null);
      try {
        const res = await WritingStudioClientService.saveDocument(
          targetDoc.id,
          {
            title: targetDoc.title,
            subtitle: targetDoc.subtitle,
            citationStyle: targetDoc.citationStyle,
            customCitationFormat: targetDoc.customCitationFormat,
            sections: targetDoc.sections,
            contentHtml: targetDoc.contentHtml,
            references: targetDoc.references,
            metadata: targetDoc.metadata,
            visuals: targetDoc.visuals,
            qualityReview: targetDoc.qualityReview,
            targetWords: targetDoc.targetWords,
            targetPages: targetDoc.targetPages,
            status: targetDoc.status,
          },
          {
            expectedRevision: revisionRef.current,
            createSnapshot: options?.createSnapshot,
            snapshotLabel: options?.label,
            snapshotType: options?.snapshotType || 'auto',
          }
        );
        revisionRef.current = res.revisionNumber;
        dirtyRef.current = false;
        setConflictRevision(null);
        setLastSavedAt(res.document.lastSavedAt || new Date().toISOString());
        setSaveStatus('saved');
        latestDocRef.current = { ...targetDoc, revisionNumber: res.revisionNumber };
        onUpdateDocument({ ...targetDoc, revisionNumber: res.revisionNumber, lastSavedAt: res.document.lastSavedAt });
      } catch (err: any) {
        if (err?.code === 'REVISION_CONFLICT') {
          setSaveStatus('conflict');
          setConflictRevision(err.currentRevision || null);
          setSaveErrorMessage(err.message);
        } else if (typeof navigator !== 'undefined' && (!navigator.onLine || String(err?.message).includes('Offline'))) {
          setSaveStatus('offline-queued');
          setSaveErrorMessage('Offline: queued locally and waiting for connection.');
        } else {
          setSaveStatus('failed');
          setSaveErrorMessage(err?.message || 'Save failed on server.');
        }
      }
    },
    [onUpdateDocument]
  );

  // Schedule debounced autosave (1.8s) on edits
  const handleDocumentChange = useCallback(
    (updated: RxDocument, triggerAutosave = true) => {
      const normalizedSections = updated.sections.map((s) => ({
        ...s,
        wordCount: typeof s.wordCount === 'number' ? s.wordCount : countWordsFromText(s.content || ''),
      }));
      const totalWords = normalizedSections.reduce((acc, s) => acc + (s.wordCount || 0), 0);
      const nextDoc: RxDocument = {
        ...updated,
        sections: normalizedSections,
        targetWords: totalWords,
        targetPages: Math.max(1, Math.ceil(totalWords / 350)),
        updatedAt: new Date().toISOString(),
      };

      latestDocRef.current = nextDoc;
      StudioService.upsertDocument(nextDoc);
      onUpdateDocument(nextDoc);

      if (triggerAutosave) {
        dirtyRef.current = true;
        setSaveStatus(isOffline ? 'offline-queued' : 'unsaved');
        if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = setTimeout(() => {
          persistToBackend(latestDocRef.current, { createSnapshot: false });
        }, 1800);
      }
    },
    [isOffline, onUpdateDocument, persistToBackend]
  );

  const handleExplicitSave = useCallback(
    async (createSnapshot = true, label?: string) => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      await persistToBackend(latestDocRef.current, {
        createSnapshot,
        label: label || `Manual Checkpoint (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`,
        snapshotType: 'manual',
      });
    },
    [persistToBackend]
  );

  const handleResolveConflictReload = useCallback(async () => {
    try {
      const boot = await WritingStudioClientService.bootstrap();
      const fresh = boot.documents.find((d) => d.id === doc.id);
      if (fresh) {
        revisionRef.current = fresh.revisionNumber || 1;
        latestDocRef.current = fresh;
        dirtyRef.current = false;
        setConflictRevision(null);
        setSaveErrorMessage(null);
        setSaveStatus('saved');
        onUpdateDocument(fresh);
        setInlineNotice(`Loaded latest server revision v${fresh.revisionNumber || 1}.`);
      }
    } catch (err: any) {
      setSaveErrorMessage(err?.message || 'Unable to reload latest revision.');
    }
  }, [doc.id, onUpdateDocument]);

  // Network online/offline listeners + offline queue auto-flush
  useEffect(() => {
    const onOnline = async () => {
      setIsOffline(false);
      const res = await WritingStudioClientService.flushOfflineQueue();
      if (res.synced.includes(doc.id)) {
        setSaveStatus('saved');
        setSaveErrorMessage(null);
        setInlineNotice('Offline edits synced to server.');
      } else if (res.conflicts.includes(doc.id)) {
        setSaveStatus('conflict');
        setSaveErrorMessage('Offline edit conflicted with a newer server revision.');
      }
    };
    const onOffline = () => {
      setIsOffline(true);
      if (dirtyRef.current) setSaveStatus('offline-queued');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [doc.id]);

  // Warn user before closing tab when unsaved changes exist
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current || saveStatus === 'unsaved' || saveStatus === 'saving' || saveStatus === 'failed') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [saveStatus]);

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, []);

  const handleAddSection = () => {
    const newId = `sec_${Date.now()}`;
    const nextSec: DocumentSection = {
      id: newId,
      title: 'New Section',
      content: '',
      htmlContent: '<p></p>',
      order: doc.sections.length + 1,
      originType: 'user-provided',
      status: 'not-started',
      wordCount: 0,
      isCustomUserSection: true,
    };
    handleDocumentChange({ ...doc, sections: [...doc.sections, nextSec] }, true);
    setActiveSectionId(newId);
    setToolMode('editor');
  };

  const handleDeleteSection = (secId: string) => {
    if (doc.sections.length <= 1) {
      setInlineNotice('A document must keep at least one section.');
      return;
    }
    const filtered = doc.sections.filter((s) => s.id !== secId).map((s, i) => ({ ...s, order: i + 1 }));
    handleDocumentChange({ ...doc, sections: filtered }, true);
    if (activeSectionId === secId) {
      setActiveSectionId(filtered[0]?.id || '');
    }
  };

  const handleInsertCitationIntoSection = (inText: string, ref: WritingReference) => {
    const existingRefs = doc.references || [];
    const hasRef = existingRefs.some((r) => r.id === ref.id);
    const nextRefs = hasRef ? existingRefs : [...existingRefs, ref];
    const updatedSections = doc.sections.map((s) => {
      if (s.id !== activeSectionId) return s;
      const nextContent = s.content ? `${s.content} ${inText}` : inText;
      const nextHtml = s.htmlContent
        ? s.htmlContent.replace(/<\/p>$/i, ` ${inText}</p>`)
        : `<p>${nextContent}</p>`;
      return {
        ...s,
        content: nextContent,
        htmlContent: nextHtml,
        wordCount: countWordsFromText(nextContent),
      };
    });
    handleDocumentChange({ ...doc, references: nextRefs, sections: updatedSections }, true);
    setInlineNotice(`Inserted citation ${inText} into active section.`);
    setToolMode('editor');
  };

  const activeSection = doc.sections.find((s) => s.id === activeSectionId) || doc.sections[0];
  const totalWords = doc.sections.reduce((acc, s) => acc + (s.wordCount || countWordsFromText(s.content || '')), 0);

  return (
    <div className="space-y-4 pb-12">
      {/* Document Title & Workspace Tool Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-bold uppercase tracking-wider text-[10px]">
                {docTypeDef?.label || doc.docType.replace(/-/g, ' ')}
              </span>
              <span>Rev v{doc.revisionNumber || revisionRef.current}</span>
              <span>•</span>
              <span>{totalWords} words</span>
              <span>•</span>
              <span>{doc.citationStyle || 'Vancouver'}</span>
            </div>
            <input
              type="text"
              aria-label="Document title"
              value={doc.title}
              onChange={(e) => handleDocumentChange({ ...doc, title: e.target.value }, true)}
              className="mt-1 w-full text-lg font-bold text-slate-900 font-serif bg-transparent border-b border-transparent hover:border-slate-300 focus:border-blue-500 focus:outline-hidden truncate"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'editor', label: 'Editor', icon: Edit3 },
                { id: 'references', label: `Refs (${doc.references?.length || 0})`, icon: BookMarked },
                { id: 'ai', label: 'AI Assistant', icon: Sparkles },
                { id: 'quality', label: 'Quality Audit', icon: ShieldCheck },
                { id: 'visuals', label: 'Tables & Charts', icon: BarChart3 },
                { id: 'comments', label: 'Comments & Share', icon: Share2 },
                { id: 'history', label: 'History', icon: History },
                { id: 'export', label: 'Export / Import', icon: Download },
              ] as const
            ).map((btn) => {
              const Icon = btn.icon;
              const active = toolMode === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setToolMode(btn.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Clinical / Regulatory Safety Notices */}
        {(doc.docCategory === 'clinical' || docTypeDef?.requiresDeidentificationBanner) && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-[11px] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>Clinical De-identification &amp; Non-Diagnostic Notice:</strong> Remove all patient identifiers (names, DOB, MRN) before sharing. AI drafting aids require clinician verification and are not diagnostic directives.
            </span>
          </div>
        )}
        {(doc.docCategory === 'pharma' || docTypeDef?.requiresDraftRegulatoryBanner) && (
          <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-950 text-[11px] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-sky-700 shrink-0" />
            <span>
              <strong>QA / Regulatory Draft Aid:</strong> Generated SOPs, validation drafts, and CTD templates are structured working drafts and require official QA, QP, and regulatory sign-off before GxP use.
            </span>
          </div>
        )}

        {inlineNotice && (
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              {inlineNotice}
            </span>
            <button
              type="button"
              onClick={() => setInlineNotice(null)}
              className="text-emerald-700 hover:text-emerald-900 font-bold px-1.5 cursor-pointer"
            >
              ×
            </button>
          </div>
        )}
      </div>

      {/* Main Content Area by Tool Mode */}
      {toolMode === 'editor' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Mobile Outline Toggle */}
          <div className="lg:hidden flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setMobileOutlineOpen(!mobileOutlineOpen)}
              className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <FileText className="w-4 h-4 text-blue-600" />
              <span>Sections ({doc.sections.length}) — Active: {activeSection?.title}</span>
            </button>
            <button
              type="button"
              onClick={handleAddSection}
              className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>

          {/* Left Section Outline Sidebar (Collapsible on Desktop & Toggleable on Mobile) */}
          {(outlineOpen || mobileOutlineOpen) && (
            <aside
              className={`${
                mobileOutlineOpen ? 'block' : 'hidden'
              } lg:block lg:col-span-3 bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-3 lg:sticky lg:top-20`}
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  Sections ({doc.sections.length})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleAddSection}
                    className="px-2 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutlineOpen(false)}
                    className="hidden lg:inline-flex p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    title="Collapse outline"
                  >
                    <PanelLeftClose className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-0.5">
                {doc.sections.map((sec, idx) => {
                  const isActive = sec.id === activeSectionId;
                  return (
                    <div
                      key={sec.id}
                      className={`group rounded-xl border p-2 transition flex items-center justify-between gap-2 ${
                        isActive
                          ? 'border-blue-600 bg-blue-50/70 text-blue-950'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSectionId(sec.id);
                          setMobileOutlineOpen(false);
                        }}
                        className="flex-1 min-w-0 text-left flex items-center gap-2 cursor-pointer"
                      >
                        <span className="w-5 h-5 rounded-md bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                          {idx + 1}
                        </span>
                        <span className="text-xs font-semibold truncate">{sec.title}</span>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-[10px] text-slate-500 font-mono">{sec.wordCount || 0}w</span>
                        {doc.sections.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSection(sec.id)}
                            className="p-1 text-slate-300 hover:text-rose-600 opacity-0 group-hover:opacity-100 transition cursor-pointer"
                            title="Delete section"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Jump to Specialized Builders */}
              {(doc.docType === 'research-paper' ||
                doc.docType === 'case-report' ||
                doc.docType === 'systematic-review' ||
                doc.docType.includes('thesis') ||
                doc.docType.includes('dissertation') ||
                doc.docType.includes('synopsis') ||
                doc.docType.includes('proposal')) && (
                <button
                  type="button"
                  onClick={() => {
                    if (doc.docType === 'case-report') onNavigateTab('case-report-writer');
                    else if (doc.docType === 'systematic-review') onNavigateTab('review-writer');
                    else if (doc.docType.includes('thesis') || doc.docType.includes('dissertation')) onNavigateTab('thesis-writer');
                    else if (doc.docType.includes('synopsis') || doc.docType.includes('proposal')) onNavigateTab('synopsis-writer');
                    else onNavigateTab('research-writer');
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Open Specialized Structuring View</span>
                </button>
              )}
            </aside>
          )}

          {/* Main Rich Editor */}
          <div className={outlineOpen ? 'lg:col-span-9 min-w-0' : 'lg:col-span-12 min-w-0'}>
            {!outlineOpen && (
              <button
                type="button"
                onClick={() => setOutlineOpen(true)}
                className="mb-2 hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <PanelLeftOpen className="w-3.5 h-3.5" /> Show Outline ({doc.sections.length})
              </button>
            )}

            <RichDocumentEditor
              document={doc}
              activeSectionId={activeSectionId}
              onSelectSection={setActiveSectionId}
              onUpdateDocument={(updated, triggerAutosave) =>
                handleDocumentChange(updated, triggerAutosave !== false)
              }
              onExplicitSave={handleExplicitSave}
              saveStatus={saveStatus}
              saveErrorMessage={saveErrorMessage}
              lastSavedAt={lastSavedAt}
              isOffline={isOffline}
              conflictRevision={conflictRevision}
              onResolveConflictReload={handleResolveConflictReload}
              onTriggerSectionAI={() => setToolMode('ai')}
            />
          </div>
        </div>
      )}

      {toolMode === 'references' && (
        <ReferenceManagerView
          activeDocument={doc}
          globalReferences={globalReferences}
          onRefreshGlobalReferences={onRefreshGlobalReferences || (() => {})}
          onUpdateDocument={(updated) => handleDocumentChange(updated, true)}
          onInsertCitationIntoSection={handleInsertCitationIntoSection}
        />
      )}

      {toolMode === 'ai' && (
        <WritingAIAssistantPanel
          activeDocument={doc}
          activeSectionId={activeSectionId}
          onUpdateDocument={(updated) => handleDocumentChange(updated, true)}
          onSaveBackupSnapshot={async (label) => {
            await persistToBackend(latestDocRef.current, {
              createSnapshot: true,
              label,
              snapshotType: 'pre-replace',
            });
          }}
        />
      )}

      {toolMode === 'quality' && (
        <QualityReviewPanel
          document={doc}
          onUpdateDocument={(updated) => handleDocumentChange(updated, true)}
          onJumpToSection={(secId) => {
            setActiveSectionId(secId);
            setToolMode('editor');
          }}
        />
      )}

      {toolMode === 'visuals' && (
        <VisualsAndChartsAssistant
          document={doc}
          activeSectionId={activeSectionId}
          onUpdateDocument={(updated) => handleDocumentChange(updated, true)}
        />
      )}

      {toolMode === 'comments' && (
        <CollaborationShareModal
          document={doc}
          onUpdateDocument={(updated) => handleDocumentChange(updated, false)}
        />
      )}

      {toolMode === 'history' && (
        <WritingHistoryView
          activeDocument={doc}
          documents={allDocuments.length > 0 ? allDocuments : [doc]}
          onSelectDocument={() => {}}
          onRestoredDocument={(restored) => {
            revisionRef.current = restored.revisionNumber || revisionRef.current + 1;
            onUpdateDocument(restored);
            setToolMode('editor');
            setInlineNotice('Restored selected document snapshot cleanly.');
          }}
        />
      )}

      {toolMode === 'export' && (
        <ExportImportModal
          document={doc}
          onUpdateDocument={(updated) => handleDocumentChange(updated, true)}
          onCreateImportedDocument={onCreatedImportedDocument}
        />
      )}
    </div>
  );
};
