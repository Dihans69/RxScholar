import React, { useMemo, useState } from 'react';
import { Bookmark, Box, ChevronRight, Search, ShieldAlert, Wrench, X } from 'lucide-react';
import { LAB_INSTRUMENTS_DATABASE } from '../../data/pharmaLabData';
import { ALL_3D_EQUIPMENT } from '../../data/equipment3dData';
import type { PharmaLabInstrumentRecord } from '../../types/pharmaLab';

// Lazily load existing 3D lab only when the user clicks to inspect a 3D model
const LazyLab3DMainView = React.lazy(() =>
  import('../pharma-lab-3d/Lab3DMainView').then((m) => ({ default: m.Lab3DMainView }))
);

interface Props {
  instruments: PharmaLabInstrumentRecord[];
  bookmarkedIds: string[];
  initialInstrumentId?: string | null;
  onToggleBookmark: (id: string) => void;
}

export const PharmaInstrumentLibrary: React.FC<Props> = ({
  instruments,
  bookmarkedIds,
  initialInstrumentId,
  onToggleBookmark,
}) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string>(initialInstrumentId || instruments[0]?.id || '');
  const [show3DModal, setShow3DModal] = useState(false);

  const categories = useMemo(
    () => Array.from(new Set(instruments.map((i) => i.category))),
    [instruments]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return instruments.filter((inst) => {
      if (categoryFilter !== 'all' && inst.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        inst.name.toLowerCase().includes(q) ||
        inst.abbreviation.toLowerCase().includes(q) ||
        inst.category.toLowerCase().includes(q) ||
        inst.principle.toLowerCase().includes(q)
      );
    });
  }, [instruments, query, categoryFilter]);

  const active = useMemo(
    () => instruments.find((i) => i.id === selectedId) || filtered[0] || null,
    [instruments, selectedId, filtered]
  );

  const linkedKb = useMemo(
    () => (active?.linkedLabKbId ? LAB_INSTRUMENTS_DATABASE.find((k) => k.id === active.linkedLabKbId) : undefined),
    [active]
  );

  const linked3D = useMemo(
    () => (active?.linked3dEquipmentId ? ALL_3D_EQUIPMENT.find((e) => e.id === active.linked3dEquipmentId) : undefined),
    [active]
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Sidebar list */}
        <div className="lg:col-span-4 space-y-3">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search 14 lab instruments..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Categories ({instruments.length})</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-[650px] overflow-y-auto">
            {filtered.map((inst) => {
              const isSelected = active?.id === inst.id;
              return (
                <button
                  key={inst.id}
                  type="button"
                  onClick={() => setSelectedId(inst.id)}
                  className={`w-full text-left px-3.5 py-3 flex items-center justify-between gap-2 transition-colors ${
                    isSelected ? 'bg-teal-50 dark:bg-teal-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {inst.abbreviation}
                      </span>
                      {inst.has3DModel && (
                        <Box className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                      )}
                      {bookmarkedIds.includes(inst.id) && (
                        <Bookmark className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{inst.name}</p>
                  </div>
                  <ChevronRight className={`w-4 h-4 shrink-0 ${isSelected ? 'text-teal-600' : 'text-slate-400'}`} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Detail view */}
        <div className="lg:col-span-8">
          {!active ? null : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                    {active.category}
                  </p>
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">{active.name}</h2>
                  {linkedKb && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Linked to existing Knowledge Base record: <span className="font-mono">{linkedKb.id}</span>
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {active.has3DModel && (
                    <button
                      type="button"
                      onClick={() => setShow3DModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium"
                    >
                      <Box className="w-3.5 h-3.5" />
                      Inspect 3D Model
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(active.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium ${
                      bookmarkedIds.includes(active.id)
                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${bookmarkedIds.includes(active.id) ? 'fill-current' : ''}`} />
                    {bookmarkedIds.includes(active.id) ? 'Saved' : 'Save'}
                  </button>
                </div>
              </div>

              {linked3D && (
                <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-800 dark:text-slate-100">Reused 3D Apparatus Record:</span>{' '}
                    <span className="text-slate-600 dark:text-slate-300">{linked3D.name}</span>
                  </div>
                  <span className="font-mono text-teal-700 dark:text-teal-400">id: {linked3D.id}</span>
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  Operating Principle
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{active.principle}</p>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Major Components & Functions
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {active.components.map((comp, i) => (
                    <div key={i} className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{comp.name}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{comp.function}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    Working Procedure
                  </h3>
                  <ol className="list-decimal pl-5 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                    {active.workingProcedure.map((s, i) => <li key={i}>{s}</li>)}
                  </ol>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    Pharmaceutical Applications
                  </h3>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                    {active.applications.map((a, i) => <li key={i}>{a}</li>)}
                  </ul>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    Calibration Concepts
                  </h3>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                    {active.calibrationConcepts.map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    Routine Maintenance
                  </h3>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                    {active.maintenance.map((m, i) => <li key={i}>{m}</li>)}
                  </ul>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400 mb-2 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5" /> Troubleshooting Matrix
                </h3>
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="text-left px-3 py-2 font-semibold">Symptom</th>
                        <th className="text-left px-3 py-2 font-semibold">Likely Cause</th>
                        <th className="text-left px-3 py-2 font-semibold">Corrective Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {active.troubleshooting.map((row, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-medium text-slate-900 dark:text-slate-100">{row.symptom}</td>
                          <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{row.cause}</td>
                          <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{row.action}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-lg p-3.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300 mb-1.5 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" /> Safety Precautions
                </h3>
                <ul className="list-disc pl-4 space-y-0.5 text-xs text-amber-900 dark:text-amber-200">
                  {active.safetyPrecautions.map((sp, i) => <li key={i}>{sp}</li>)}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Embedded 3D Equipment Inspector Modal */}
      {show3DModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-6xl h-[85vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                3D Equipment Lab — {active?.name}
              </div>
              <button
                type="button"
                onClick={() => setShow3DModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-3">
              <React.Suspense
                fallback={<div className="p-8 text-center text-sm text-slate-500">Loading 3D Equipment Lab...</div>}
              >
                <LazyLab3DMainView />
              </React.Suspense>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
