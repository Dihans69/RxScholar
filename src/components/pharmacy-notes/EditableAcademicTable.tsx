import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  Copy,
  Check,
  Download,
  Sparkles,
  Edit3,
  AlertTriangle,
  Table as TableIcon,
} from 'lucide-react';
import type { PharmacyNoteTable } from '../../types/pharmacyNotesTypes';

interface EditableAcademicTableProps {
  table: PharmacyNoteTable;
  onUpdateTable?: (updated: PharmacyNoteTable) => void;
  onDeleteTable?: (id: string) => void;
  onConvertToFlashcards?: (rows: Array<{ front: string; back: string }>) => void;
}

export const EditableAcademicTable: React.FC<EditableAcademicTableProps> = ({
  table,
  onUpdateTable,
  onDeleteTable,
  onConvertToFlashcards,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);

  const updateCell = (rowIdx: number, colIdx: number, val: string) => {
    const nextRows = table.rows.map((r, ri) =>
      ri === rowIdx ? r.map((c, ci) => (ci === colIdx ? val : c)) : r
    );
    onUpdateTable?.({ ...table, rows: nextRows });
  };

  const updateHeader = (colIdx: number, val: string) => {
    const nextHeaders = table.headers.map((h, hi) => (hi === colIdx ? val : h));
    onUpdateTable?.({ ...table, headers: nextHeaders });
  };

  const handleAddRow = () => {
    const blankRow = table.headers.map(() => '');
    onUpdateTable?.({ ...table, rows: [...table.rows, blankRow] });
    setIsEditing(true);
  };

  const handleDeleteRow = (rowIdx: number) => {
    const nextRows = table.rows.filter((_, idx) => idx !== rowIdx);
    onUpdateTable?.({ ...table, rows: nextRows });
  };

  const handleAddColumn = () => {
    const nextHeaders = [...table.headers, `Column ${table.headers.length + 1}`];
    const nextRows = table.rows.map((r) => [...r, '']);
    onUpdateTable?.({ ...table, headers: nextHeaders, rows: nextRows });
    setIsEditing(true);
  };

  const handleCopyMarkdown = () => {
    const sep = table.headers.map(() => '---').join(' | ');
    const md = [
      `| ${table.headers.join(' | ')} |`,
      `| ${sep} |`,
      ...table.rows.map((r) => `| ${r.join(' | ')} |`),
    ].join('\n');
    navigator.clipboard.writeText(md);
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 1800);
  };

  const handleExportCsv = () => {
    const escapeCsv = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;
    const csv = [
      table.headers.map(escapeCsv).join(','),
      ...table.rows.map((r) => r.map(escapeCsv).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(table.title || 'academic-table').replace(/[^a-z0-9]/gi, '_').toLowerCase()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCreateFlashcards = () => {
    if (!onConvertToFlashcards) return;
    const rows = table.rows
      .filter((r) => r.some((c) => c.trim()))
      .map((r) => ({
        front: `${table.title}: ${table.headers[0] || 'Item'} — ${r[0]}`,
        back: r
          .slice(1)
          .map((val, idx) => `${table.headers[idx + 1] || `Detail ${idx + 1}`}: ${val}`)
          .join(' | '),
      }));
    if (rows.length > 0) onConvertToFlashcards(rows);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
      {/* Header */}
      <div className="px-4 py-3 bg-slate-950/70 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono font-bold text-sky-300 bg-sky-500/10 border border-sky-500/30 px-2 py-0.5 rounded flex items-center gap-1">
              <TableIcon className="w-3 h-3" />
              {table.tableNumber || 'Table'}
            </span>
            {table.isIllustrativeOrEstimated && (
              <span className="text-[11px] font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                Illustrative Study Matrix
              </span>
            )}
          </div>
          {isEditing && onUpdateTable ? (
            <input
              type="text"
              value={table.title}
              onChange={(e) => onUpdateTable({ ...table, title: e.target.value })}
              className="mt-1.5 w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-sm font-bold text-white"
            />
          ) : (
            <h4 className="text-sm font-bold text-white mt-1">{table.title}</h4>
          )}
          {table.caption && <p className="text-xs text-slate-400 mt-0.5">{table.caption}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onUpdateTable && (
            <button
              type="button"
              onClick={() => setIsEditing(!isEditing)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 border ${
                isEditing
                  ? 'bg-teal-500 text-slate-950 border-teal-400 font-bold'
                  : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              {isEditing ? 'Done Editing' : 'Edit Cells'}
            </button>
          )}
          {onConvertToFlashcards && (
            <button
              type="button"
              onClick={handleCreateFlashcards}
              className="px-2.5 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/40 text-indigo-200 text-xs font-semibold flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              To Flashcards
            </button>
          )}
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1"
          >
            {copiedMd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            MD
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          {onDeleteTable && (
            <button
              type="button"
              onClick={() => onDeleteTable(table.id)}
              className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/60 border border-rose-800/50 text-rose-300"
              title="Delete table"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Table Body */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-950/60 border-b border-slate-800">
              {table.headers.map((header, hi) => (
                <th key={hi} className="px-3 py-2.5 font-bold text-teal-300 border-r border-slate-800/70 last:border-r-0">
                  {isEditing && onUpdateTable ? (
                    <input
                      type="text"
                      value={header}
                      onChange={(e) => updateHeader(hi, e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-teal-200 font-bold"
                    />
                  ) : (
                    header
                  )}
                </th>
              ))}
              {isEditing && onUpdateTable && <th className="w-10 px-2" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {table.rows.map((row, ri) => (
              <tr key={ri} className="hover:bg-slate-800/30 transition-colors">
                {table.headers.map((_, ci) => (
                  <td key={ci} className="px-3 py-2.5 text-slate-200 border-r border-slate-800/50 last:border-r-0 align-top">
                    {isEditing && onUpdateTable ? (
                      <textarea
                        rows={2}
                        value={row[ci] || ''}
                        onChange={(e) => updateCell(ri, ci, e.target.value)}
                        className="w-full min-w-[120px] bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
                      />
                    ) : (
                      <span className="whitespace-pre-wrap leading-relaxed">{row[ci] || '—'}</span>
                    )}
                  </td>
                ))}
                {isEditing && onUpdateTable && (
                  <td className="px-2 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(ri)}
                      className="p-1 text-rose-400 hover:text-rose-300"
                      title="Delete row"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer Controls */}
      <div className="px-4 py-2.5 bg-slate-950/60 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>{table.sourceNote ? `Source Note: ${table.sourceNote}` : 'Structured pharmaceutical comparison matrix'}</span>
        {onUpdateTable && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddRow}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              Add Row
            </button>
            <button
              type="button"
              onClick={handleAddColumn}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              Add Column
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
