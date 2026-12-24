import React, { useState, useEffect } from 'react';
import {
  Bookmark,
  BookOpen,
  Pill,
  CheckSquare,
  Newspaper,
  Microscope,
  Trash2,
  ArrowRight,
  GripVertical,
  ChevronUp,
  ChevronDown,
  Sparkles,
  Check,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { NoteItem, DrugMonograph, BookmarkItem } from '../../types';
import { systemControlService } from '../../services/systemControlService';

interface BookmarksViewProps {
  notes: NoteItem[];
  drugs: DrugMonograph[];
  onOpenNote: (note: NoteItem) => void;
  onOpenDrug: (drug: DrugMonograph) => void;
  onNavigateTab: (tabId: string) => void;
}

export const BookmarksView: React.FC<BookmarksViewProps> = ({
  notes,
  drugs,
  onOpenNote,
  onOpenDrug,
  onNavigateTab,
}) => {
  const { bookmarks, removeBookmark, clearAllBookmarks, reorderBookmarks } = useAuth();
  const [filterType, setFilterType] = useState<string>('all');
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [reorderedFeedback, setReorderedFeedback] = useState(false);
  const [allowReorder, setAllowReorder] = useState<boolean>(
    systemControlService.getSettings().uiControls?.allowBookmarksReorder ?? true
  );

  useEffect(() => {
    return systemControlService.subscribe((s) => {
      setAllowReorder(s.uiControls?.allowBookmarksReorder ?? true);
    });
  }, []);

  const filteredBookmarks = bookmarks.filter((b) => {
    if (filterType === 'all') return true;
    return b.itemType === filterType;
  });

  const getIcon = (type: string) => {
    switch (type) {
      case 'note':
        return <BookOpen className="w-4 h-4 text-emerald-600" />;
      case 'drug':
      case 'medicine':
        return <Pill className="w-4 h-4 text-teal-600" />;
      case 'mcq':
        return <CheckSquare className="w-4 h-4 text-amber-600" />;
      case 'news':
        return <Newspaper className="w-4 h-4 text-blue-600" />;
      case 'research':
        return <Microscope className="w-4 h-4 text-purple-600" />;
      default:
        return <Bookmark className="w-4 h-4 text-slate-600" />;
    }
  };

  const handleOpenItem = (b: BookmarkItem) => {
    if (b.itemType === 'note') {
      const found = notes.find((n) => n.id === b.itemId);
      if (found) {
        onOpenNote(found);
      } else {
        onNavigateTab('notes');
      }
    } else if (b.itemType === 'drug' || b.itemType === 'medicine') {
      const found = drugs.find((d) => d.id === b.itemId);
      if (found) {
        onOpenDrug(found);
      } else {
        onNavigateTab('drugs');
      }
    } else if (b.itemType === 'mcq') {
      onNavigateTab('mcqs');
    } else if (b.itemType === 'news') {
      onNavigateTab('news');
    } else if (b.itemType === 'research') {
      onNavigateTab('research');
    }
  };

  // Drag and Drop handlers
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index.toString());
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = async (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === targetIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }

    const newItems = [...bookmarks];
    const [moved] = newItems.splice(draggedIndex, 1);
    newItems.splice(targetIndex, 0, moved);

    setDraggedIndex(null);
    setDragOverIndex(null);

    await reorderBookmarks(newItems);
    setReorderedFeedback(true);
    setTimeout(() => setReorderedFeedback(false), 2000);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  // Keyboard / button accessible move
  const handleMove = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= bookmarks.length) return;

    const newItems = [...bookmarks];
    const [moved] = newItems.splice(index, 1);
    newItems.splice(targetIndex, 0, moved);

    await reorderBookmarks(newItems);
    setReorderedFeedback(true);
    setTimeout(() => setReorderedFeedback(false), 2000);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 uppercase tracking-wider mb-1">
            <Bookmark className="w-4 h-4 text-emerald-600" />
            <span>Personal Study Library</span>
          </div>
          <h1 className="text-2xl font-bold font-serif text-slate-900">
            Saved Articles & Bookmarks
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Reorder items by dragging or clicking arrows to organize your personalized curriculum sequence.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {reorderedFeedback && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold animate-fade-in">
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span>Order Saved</span>
            </div>
          )}

          {bookmarks.length > 0 && (
            <button
              onClick={clearAllBookmarks}
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1.5 self-start md:self-auto cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Library</span>
            </button>
          )}
        </div>
      </div>

      {/* Drag & Drop Reordering Prompt Ribbon */}
      {bookmarks.length > 1 && filterType === 'all' && (
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 flex items-center justify-between gap-3 text-xs text-emerald-950 font-medium">
          <div className="flex items-center gap-2">
            <GripVertical className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              <strong>Drag & Drop Reordering Enabled:</strong> Grab the vertical handle on any card to reposition it, or use the Up/Down arrow buttons.
            </span>
          </div>
          <span className="text-[11px] font-bold text-emerald-800 bg-emerald-200/60 px-2 py-0.5 rounded-md shrink-0">
            {bookmarks.length} Items
          </span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
        {[
          { id: 'all', label: `All (${bookmarks.length})` },
          { id: 'note', label: 'Notes' },
          { id: 'drug', label: 'Drugs' },
          { id: 'mcq', label: 'MCQs' },
          { id: 'news', label: 'News' },
          { id: 'research', label: 'Research' },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFilterType(f.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              filterType === f.id
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Bookmarks List with Drag & Drop */}
      {filteredBookmarks.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Bookmark className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-700 font-serif">Your saved library is empty</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Click the bookmark icon on any note, MCQ, or drug monograph to save it for quick revision.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredBookmarks.map((b, idx) => {
            const isDragging = draggedIndex === idx;
            const isDragOver = dragOverIndex === idx;

            return (
              <div
                key={b.id || `${b.itemId}_${idx}`}
                draggable={allowReorder && filterType === 'all'}
                onDragStart={(e) => allowReorder && handleDragStart(e, idx)}
                onDragOver={(e) => allowReorder && handleDragOver(e, idx)}
                onDrop={(e) => allowReorder && handleDrop(e, idx)}
                onDragEnd={handleDragEnd}
                onClick={() => handleOpenItem(b)}
                className={`bg-white rounded-xl p-3.5 sm:p-4 border transition-all cursor-pointer flex items-center justify-between gap-3 group select-none ${
                  isDragging
                    ? 'opacity-40 border-dashed border-emerald-500 scale-[0.98]'
                    : isDragOver
                    ? 'border-2 border-emerald-500 bg-emerald-50/30 shadow-md'
                    : 'border-slate-200 hover:border-emerald-300 hover:shadow-xs'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* Drag Handle */}
                  {allowReorder && filterType === 'all' && (
                    <div
                      className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-grab active:cursor-grabbing transition"
                      title="Drag to reorder"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <GripVertical className="w-4 h-4" />
                    </div>
                  )}

                  {/* Icon */}
                  <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                    {getIcon(b.itemType)}
                  </div>

                  {/* Content details */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[10px] text-slate-400">
                      <span className="font-bold uppercase text-slate-700 tracking-wider">{b.itemType}</span>
                      {b.itemSubject && (
                        <>
                          <span>•</span>
                          <span className="truncate">{b.itemSubject}</span>
                        </>
                      )}
                      <span>•</span>
                      <span>
                        {new Date(b.savedAt || (b as any).createdAt || Date.now()).toLocaleDateString()}
                      </span>
                    </div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition mt-0.5 truncate">
                      {b.itemTitle}
                    </h3>
                  </div>
                </div>

                {/* Actions: Reorder Buttons & Trash */}
                <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                  {filterType === 'all' && (
                    <div className="flex items-center gap-0.5 bg-slate-50 border border-slate-200 rounded-lg p-0.5">
                      <button
                        onClick={() => handleMove(idx, 'up')}
                        disabled={idx === 0}
                        className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent transition cursor-pointer"
                        title="Move Up"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleMove(idx, 'down')}
                        disabled={idx === bookmarks.length - 1}
                        className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent transition cursor-pointer"
                        title="Move Down"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <button
                    onClick={() => removeBookmark(b.itemId)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    title="Remove from saved"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <div className="pl-1">
                    <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-600 transition" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
