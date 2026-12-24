import React, { useState, useMemo } from 'react';
import * as d3 from 'd3';
import {
  DDIAnalysisResult,
  DDIInteractionPair,
  DDIMedicineSummary,
  DDIInteractionSeverity,
} from '../../types';
import {
  Grid,
  ShieldAlert,
  AlertTriangle,
  Activity,
  CheckCircle2,
  ArrowUpDown,
  Filter,
  Sparkles,
} from 'lucide-react';

interface DDIInteractionMatrixProps {
  analysis: DDIAnalysisResult;
  onSelectPair: (pair: DDIInteractionPair) => void;
}

export const DDIInteractionMatrix: React.FC<DDIInteractionMatrixProps> = ({
  analysis,
  onSelectPair,
}) => {
  const [hoveredCell, setHoveredCell] = useState<{ rowId: string; colId: string } | null>(null);
  const [sortMode, setSortMode] = useState<'cluster' | 'severity' | 'name'>('cluster');
  const [filterSeverity, setFilterSeverity] = useState<'All' | 'Major+' | 'Contraindicated'>('All');

  const medicines = analysis.analyzedMedicines;
  const interactions = analysis.interactions;

  // Build matrix lookup map: key = `${medA.id}+${medB.id}`
  const matrixMap = useMemo(() => {
    const map = new Map<string, DDIInteractionPair>();
    interactions.forEach((pair) => {
      map.set(`${pair.medicineA.id}+${pair.medicineB.id}`, pair);
      map.set(`${pair.medicineB.id}+${pair.medicineA.id}`, pair);
    });
    return map;
  }, [interactions]);

  // Count interactions per medicine
  const interactionCountMap = useMemo(() => {
    const counts = new Map<string, { total: number; severe: number }>();
    medicines.forEach((m) => {
      const medPairs = interactions.filter(
        (p) => p.medicineA.id === m.id || p.medicineB.id === m.id
      );
      const severe = medPairs.filter(
        (p) => p.severity === 'Contraindicated' || p.severity === 'Major'
      ).length;
      counts.set(m.id, { total: medPairs.length, severe });
    });
    return counts;
  }, [medicines, interactions]);

  // Sorted Medicines list
  const sortedMedicines = useMemo(() => {
    const list = [...medicines];
    if (sortMode === 'cluster') {
      list.sort((a, b) => {
        const classA = a.drugClass || '';
        const classB = b.drugClass || '';
        if (classA !== classB) return classA.localeCompare(classB);
        return a.name.localeCompare(b.name);
      });
    } else if (sortMode === 'severity') {
      list.sort((a, b) => {
        const sevA = interactionCountMap.get(a.id)?.severe || 0;
        const sevB = interactionCountMap.get(b.id)?.severe || 0;
        if (sevA !== sevB) return sevB - sevA;
        return (interactionCountMap.get(b.id)?.total || 0) - (interactionCountMap.get(a.id)?.total || 0);
      });
    } else {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [medicines, sortMode, interactionCountMap]);

  return (
    <div
      id="ddi-matrix-container"
      className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 md:p-6 shadow-xs space-y-4"
    >
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Grid className="w-4 h-4 text-emerald-600" />
            D3 Interaction Matrix & Pairwise Heatmap
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Cross-tabulated {medicines.length} × {medicines.length} clinical safety matrix with cluster ordering and crosshair highlighting.
          </p>
        </div>

        {/* Sorting & Filter buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs font-medium">
            <span className="text-[10px] uppercase font-bold text-slate-400 px-2">Sort:</span>
            <button
              onClick={() => setSortMode('cluster')}
              className={`px-2.5 py-1 rounded-md transition ${
                sortMode === 'cluster'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Cluster
            </button>
            <button
              onClick={() => setSortMode('severity')}
              className={`px-2.5 py-1 rounded-md transition ${
                sortMode === 'severity'
                  ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-2xs font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Severity
            </button>
            <button
              onClick={() => setSortMode('name')}
              className={`px-2.5 py-1 rounded-md transition ${
                sortMode === 'name'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              A-Z
            </button>
          </div>
        </div>
      </div>

      {/* Matrix Table with Crosshair Highlighting */}
      <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
        <table className="w-full text-left border-collapse min-w-[540px]">
          <thead>
            <tr>
              <th className="p-3 text-[11px] font-bold text-slate-400 uppercase bg-slate-50 dark:bg-slate-800/80 border-b border-r border-slate-200 dark:border-slate-800">
                Therapy / Interacting
              </th>
              {sortedMedicines.map((med) => {
                const isCrosshairCol = hoveredCell?.colId === med.id;
                return (
                  <th
                    key={med.id}
                    className={`p-2.5 text-xs font-bold border-b border-r border-slate-200 dark:border-slate-800 text-center max-w-[130px] truncate transition-colors ${
                      isCrosshairCol
                        ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200'
                    }`}
                    title={`${med.name} (${med.drugClass})`}
                  >
                    <div className="truncate">{med.name}</div>
                    <div className="text-[9px] font-normal text-slate-400 truncate">
                      {med.drugClass.split('/')[0]}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sortedMedicines.map((rowMed) => {
              const isCrosshairRow = hoveredCell?.rowId === rowMed.id;
              return (
                <tr key={rowMed.id}>
                  <td
                    className={`p-3 text-xs font-bold border-b border-r border-slate-200 dark:border-slate-800 whitespace-nowrap transition-colors ${
                      isCrosshairRow
                        ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'bg-slate-50/50 dark:bg-slate-800/40 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <div>{rowMed.name}</div>
                    <div className="text-[10px] font-mono font-normal text-slate-400">
                      {rowMed.drugClass.split('/')[0]}
                    </div>
                  </td>

                  {sortedMedicines.map((colMed) => {
                    const isSelf = rowMed.id === colMed.id;
                    const pair = matrixMap.get(`${rowMed.id}+${colMed.id}`);
                    const isCellHovered =
                      hoveredCell?.rowId === rowMed.id && hoveredCell?.colId === colMed.id;

                    if (isSelf) {
                      return (
                        <td
                          key={colMed.id}
                          className="p-2.5 text-center bg-slate-100/60 dark:bg-slate-800/50 border-b border-r border-slate-200 dark:border-slate-800 text-slate-300 dark:text-slate-600 font-mono text-xs select-none"
                        >
                          —
                        </td>
                      );
                    }

                    if (!pair) {
                      return (
                        <td
                          key={colMed.id}
                          onMouseEnter={() => setHoveredCell({ rowId: rowMed.id, colId: colMed.id })}
                          onMouseLeave={() => setHoveredCell(null)}
                          className={`p-2.5 text-center border-b border-r border-slate-200 dark:border-slate-800 text-slate-400 text-xs transition-colors ${
                            isCrosshairRow || hoveredCell?.colId === colMed.id
                              ? 'bg-slate-50 dark:bg-slate-800/40'
                              : ''
                          }`}
                        >
                          <span
                            className="inline-block w-1.5 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700"
                            title="No major interaction identified"
                          />
                        </td>
                      );
                    }

                    const getCellBadge = () => {
                      switch (pair.severity) {
                        case 'Contraindicated':
                          return 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300 dark:border-rose-800 font-bold';
                        case 'Major':
                          return 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300 border-orange-300 dark:border-orange-800 font-bold';
                        case 'Moderate':
                          return 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border-blue-300 dark:border-blue-800 font-medium';
                        default:
                          return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 font-medium';
                      }
                    };

                    return (
                      <td
                        key={colMed.id}
                        onMouseEnter={() => setHoveredCell({ rowId: rowMed.id, colId: colMed.id })}
                        onMouseLeave={() => setHoveredCell(null)}
                        onClick={() => onSelectPair(pair)}
                        className={`p-2 text-center border-b border-r border-slate-200 dark:border-slate-800 cursor-pointer transition-all ${
                          isCellHovered
                            ? 'scale-105 z-10 shadow-md ring-2 ring-blue-500 bg-white dark:bg-slate-900'
                            : isCrosshairRow || hoveredCell?.colId === colMed.id
                            ? 'bg-slate-50/80 dark:bg-slate-800/50'
                            : ''
                        }`}
                        title={`${pair.severity}: ${pair.clinicalConsequence}`}
                      >
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] border ${getCellBadge()}`}
                        >
                          {pair.severity}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Matrix Legend */}
      <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
        <div className="flex items-center gap-3">
          <span className="text-slate-400 text-[11px] font-semibold">Severity Scale:</span>
          <span className="flex items-center gap-1 text-rose-600 font-semibold text-[11px]">
            <span className="w-2 h-2 rounded-full bg-rose-600" /> Contraindicated
          </span>
          <span className="flex items-center gap-1 text-orange-600 font-semibold text-[11px]">
            <span className="w-2 h-2 rounded-full bg-orange-600" /> Major
          </span>
          <span className="flex items-center gap-1 text-blue-600 font-semibold text-[11px]">
            <span className="w-2 h-2 rounded-full bg-blue-600" /> Moderate
          </span>
          <span className="text-slate-400 text-[11px]">— No Interaction</span>
        </div>
        <span className="text-[11px] text-slate-400">Click any cell to inspect detailed pharmacology</span>
      </div>
    </div>
  );
};
