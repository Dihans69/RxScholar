import React, { useMemo, useState } from 'react';
import {
  Archive,
  BookOpen,
  Copy,
  Edit3,
  FolderOpen,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
  Check,
} from 'lucide-react';
import type { RxDocument, WritingCategoryTaxonomy } from '../../types/writingStudioTypes';
import { getDocTypeMeta } from '../../data/writingStudioPresets';
import { WritingStudioClientService } from '../../services/writingStudioFirestoreService';
import { StudioService } from '../../services/studioService';

interface MyDocumentsLibraryViewProps {
  documents: RxDocument[];
  onSelectDocument: (doc: RxDocument) => void;
  onCreateNew: () => void;
  onRefreshDocs: () => void;
}

export const MyDocumentsLibraryView: React.FC<MyDocumentsLibraryViewProps> = ({
  documents,
  onSelectDocument,
  onCreateNew,
  onRefreshDocs,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'active' | 'archived' | 'trash'>('active');
  const [categoryFilter, setCategoryFilter] = useState<'all' | WritingCategoryTaxonomy>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'title' | 'words'>('updated');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const filteredDocs = useMemo(() => {
    const list = documents.filter((doc) => {
      if (viewMode === 'trash' && !doc.isDeleted) return false;
      if (viewMode === 'archived' && (doc.isDeleted || !doc.isArchived)) return false;
      if (viewMode === 'active' && (doc.isDeleted || doc.isArchived)) return false;

      const matchesSearch =
        !searchQuery.trim() ||
        doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (doc.topic || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (doc.subject || '').toLowerCase().includes(searchQuery.toLowerCase());

      const matchesCategory = categoryFilter === 'all' || doc.docCategory === categoryFilter;
      return matchesSearch && matchesCategory;
    });

    return list.sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'words') return (b.targetWords || 0) - (a.targetWords || 0);
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
    });
  }, [documents, viewMode, searchQuery, categoryFilter, sortBy]);

  const handleRenameSubmit = async (doc: RxDocument) => {
    const clean = renameValue.trim();
    if (!clean) {
      setRenamingId(null);
      return;
    }
    try {
      await WritingStudioClientService.saveDocument(doc.id, { title: clean }, { expectedRevision: doc.revisionNumber });
    } catch {
      StudioService.upsertDocument({ ...doc, title: clean });
    }
    setRenamingId(null);
    setStatusNotice(`Renamed document to "${clean}".`);
    onRefreshDocs();
  };

  const handleToggleArchive = async (e: React.MouseEvent, doc: RxDocument) => {
    e.stopPropagation();
    const nextArchived = !doc.isArchived;
    try {
      await WritingStudioClientService.saveDocument(doc.id, { isArchived: nextArchived });
    } catch {
      StudioService.upsertDocument({ ...doc, isArchived: nextArchived });
    }
    setStatusNotice(nextArchived ? `Moved "${doc.title}" to Archive.` : `Restored "${doc.title}" from Archive.`);
    onRefreshDocs();
  };

  const handleToggleStar = async (e: React.MouseEvent, doc: RxDocument) => {
    e.stopPropagation();
    const nextStar = !doc.isStarred;
    try {
      await WritingStudioClientService.saveDocument(doc.id, { isStarred: nextStar });
    } catch {
      StudioService.upsertDocument({ ...doc, isStarred: nextStar });
    }
    onRefreshDocs();
  };

  const handleDuplicate = async (e: React.MouseEvent, doc: RxDocument) => {
    e.stopPropagation();
    try {
      await WritingStudioClientService.createDocument({
        ...doc,
        id: undefined,
        title: `${doc.title} (Copy)`,
        revisionNumber: 1,
        isArchived: false,
        isDeleted: false,
      });
    } catch {
      StudioService.duplicateDocument(doc.id);
    }
    setStatusNotice(`Duplicated "${doc.title}".`);
    onRefreshDocs();
  };

  const handleDeleteAction = async (e: React.MouseEvent, doc: RxDocument, permanent: boolean) => {
    e.stopPropagation();
    try {
      await WritingStudioClientService.deleteDocument(doc.id, permanent);
    } catch {
      if (permanent) StudioService.deleteDocument(doc.id);
      else StudioService.upsertDocument({ ...doc, isDeleted: true, deletedAt: new Date().toISOString() });
    }
    setConfirmDeleteId(null);
    setStatusNotice(permanent ? `Permanently deleted "${doc.title}".` : `Moved "${doc.title}" to Recycle Bin.`);
    onRefreshDocs();
  };

  const handleRestoreFromTrash = async (e: React.MouseEvent, doc: RxDocument) => {
    e.stopPropagation();
    try {
      await WritingStudioClientService.restoreDocument(doc.id);
    } catch {
      StudioService.upsertDocument({ ...doc, isDeleted: false, deletedAt: null });
    }
    setStatusNotice(`Restored "${doc.title}" from Recycle Bin.`);
    onRefreshDocs();
  };

  const counts = useMemo(
    () => ({
      active: documents.filter((d) => !d.isDeleted && !d.isArchived).length,
      archived: documents.filter((d) => !d.isDeleted && d.isArchived).length,
      trash: documents.filter((d) => d.isDeleted).length,
    }),
    [documents]
  );

  return (
    <div className="space-y-5 pb-12">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 font-serif">My Documents & Recycle Bin</h2>
          <p className="text-xs text-slate-500 mt-1">
            Organize research papers, clinical case reports, theses, regulatory drafts, and study notes.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition flex items-center gap-2 cursor-pointer self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Document</span>
        </button>
      </div>

      {statusNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-center justify-between">
          <span>{statusNotice}</span>
          <button type="button" onClick={() => setStatusNotice(null)} className="text-blue-600 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Sub-view Switcher & Filters */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'active', label: `Active (${counts.active})`, icon: FolderOpen },
            { id: 'archived', label: `Archived (${counts.archived})`, icon: Archive },
            { id: 'trash', label: `Recycle Bin (${counts.trash})`, icon: Trash2 },
          ].map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition cursor-pointer ${
                  viewMode === m.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="tabular-nums">{m.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2 flex-1 max-w-2xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, topic, or discipline..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:outline-hidden focus:border-blue-500"
            />
          </div>

          <select
            aria-label="Filter category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as any)}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-700"
          >
            <option value="all">All Categories</option>
            <option value="research">Research Documents</option>
            <option value="academic">Academic & Thesis</option>
            <option value="clinical">Clinical & Healthcare</option>
            <option value="pharma">Pharma Industry & QA</option>
            <option value="general">General & Formal</option>
            <option value="presentation">Presentations</option>
          </select>

          <select
            aria-label="Sort documents"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-700"
          >
            <option value="updated">Sort: Last Updated</option>
            <option value="title">Sort: Title (A–Z)</option>
            <option value="words">Sort: Word Count</option>
          </select>
        </div>
      </div>

      {/* Document Cards Grid */}
      {filteredDocs.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-slate-200 space-y-3">
          <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-700">
            {viewMode === 'trash' ? 'Recycle Bin is Empty' : viewMode === 'archived' ? 'No Archived Documents' : 'No Matching Documents'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {viewMode === 'active'
              ? 'Create a new manuscript, import an existing file, or clear filters to browse your documents.'
              : 'Items moved here can be restored or permanently removed anytime.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDocs.map((doc) => {
            const meta = getDocTypeMeta(doc.docType);
            const wordCount = doc.sections?.reduce((sum, s) => sum + (s.wordCount || 0), 0) || doc.targetWords || 0;
            const pageCount = Math.max(1, Math.ceil(wordCount / 350));
            const formattedDate = new Date(doc.updatedAt || doc.createdAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });

            return (
              <div
                key={doc.id}
                onClick={() => {
                  if (renamingId !== doc.id && !doc.isDeleted) onSelectDocument(doc);
                }}
                className={`bg-white rounded-2xl p-5 border border-slate-200 hover:border-blue-300 hover:shadow-sm transition flex flex-col justify-between space-y-4 ${
                  doc.isDeleted ? '' : 'cursor-pointer'
                } group`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 flex items-center gap-1.5 truncate">
                      <span>{meta.icon}</span>
                      <span className="truncate">{meta.label}</span>
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handleToggleStar(e, doc)}
                        className={`p-1 rounded hover:bg-amber-50 cursor-pointer ${doc.isStarred ? 'text-amber-500' : 'text-slate-300'}`}
                        title="Star document"
                      >
                        <Star className="w-3.5 h-3.5 fill-current" />
                      </button>
                      <span className="text-[11px] text-slate-400 tabular-nums">{formattedDate}</span>
                    </div>
                  </div>

                  {renamingId === doc.id ? (
                    <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRenameSubmit(doc);
                        }}
                        className="flex-1 px-2 py-1 text-xs border border-blue-400 rounded-lg focus:outline-hidden"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => handleRenameSubmit(doc)}
                        className="p-1 bg-blue-600 text-white rounded-lg cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div>
                      <h3 className="font-bold text-sm text-slate-900 font-serif line-clamp-2 group-hover:text-blue-600 transition">
                        {doc.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                        {doc.subject || meta.category} · Rev v{doc.revisionNumber || 1}
                      </p>
                    </div>
                  )}
                </div>

                {/* Inline Confirmation Bar if user clicked delete */}
                {confirmDeleteId === doc.id ? (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs space-y-2"
                  >
                    <p className="font-semibold text-rose-900">
                      {doc.isDeleted ? 'Permanently delete forever?' : 'Move this document to Recycle Bin?'}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => handleDeleteAction(e, doc, Boolean(doc.isDeleted))}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-slate-500 font-medium tabular-nums">
                      <span>{pageCount}p</span>
                      <span>·</span>
                      <span>{wordCount.toLocaleString()} words</span>
                    </div>

                    <div className="flex items-center gap-1">
                      {doc.isDeleted ? (
                        <>
                          <button
                            type="button"
                            onClick={(e) => handleRestoreFromTrash(e, doc)}
                            className="px-2 py-1 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Restore
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(doc.id);
                            }}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                            title="Delete permanently"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRenamingId(doc.id);
                              setRenameValue(doc.title);
                            }}
                            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                            title="Rename"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDuplicate(e, doc)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"
                            title="Duplicate"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleToggleArchive(e, doc)}
                            className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg cursor-pointer"
                            title={doc.isArchived ? 'Unarchive' : 'Archive'}
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(doc.id);
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                            title="Move to Recycle Bin"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
