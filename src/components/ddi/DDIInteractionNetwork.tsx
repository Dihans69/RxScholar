import React, { useState, useMemo } from 'react';
import { DDIAnalysisResult, DDIInteractionPair, DDIMedicineSummary, DDIInteractionSeverity } from '../../types';
import { Zap, ShieldAlert, AlertTriangle, Activity, ZoomIn, ZoomOut, RefreshCw, Info } from 'lucide-react';

interface DDIInteractionNetworkProps {
  analysis: DDIAnalysisResult;
  onSelectPair?: (pair: DDIInteractionPair) => void;
  onSelectMedicine?: (medicineId: string) => void;
}

export const DDIInteractionNetwork: React.FC<DDIInteractionNetworkProps> = ({
  analysis,
  onSelectPair,
  onSelectMedicine,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState<DDIInteractionPair | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1.0);

  const medicines = analysis.analyzedMedicines;
  const interactions = analysis.interactions;

  // Node Positions Calculation (Circular Layout in 600x600 SVG canvas)
  const canvasSize = 600;
  const center = canvasSize / 2;
  const radius = Math.min(220, (canvasSize / 2) - 60);

  const nodePositions = useMemo(() => {
    const map = new Map<string, { x: number; y: number; med: DDIMedicineSummary }>();
    const count = medicines.length;

    medicines.forEach((med, idx) => {
      const angle = (idx / count) * 2 * Math.PI - Math.PI / 2;
      const x = center + radius * Math.cos(angle);
      const y = center + radius * Math.sin(angle);
      map.set(med.id, { x, y, med });
    });

    return map;
  }, [medicines, center, radius]);

  // Determine Severity Color
  const getSeverityEdgeColor = (severity: DDIInteractionSeverity) => {
    switch (severity) {
      case 'Contraindicated':
        return '#e11d48'; // Rose-600
      case 'Major':
        return '#ea580c'; // Orange-600
      case 'Moderate':
        return '#2563eb'; // Blue-600
      case 'Minor':
        return '#64748b'; // Slate-500
      default:
        return '#cbd5e1';
    }
  };

  const getSeverityStrokeWidth = (severity: DDIInteractionSeverity) => {
    switch (severity) {
      case 'Contraindicated':
        return 4;
      case 'Major':
        return 3;
      case 'Moderate':
        return 2;
      default:
        return 1.5;
    }
  };

  // Connected Medicine IDs for highlighted node
  const activeFocusId = hoveredNodeId || selectedNodeId;
  const connectedMedicineIds = useMemo(() => {
    if (!activeFocusId) return new Set<string>();
    const set = new Set<string>();
    set.add(activeFocusId);
    interactions.forEach((pair) => {
      if (pair.medicineA.id === activeFocusId) set.add(pair.medicineB.id);
      if (pair.medicineB.id === activeFocusId) set.add(pair.medicineA.id);
    });
    return set;
  }, [activeFocusId, interactions]);

  return (
    <div
      id="ddi-network-container"
      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 md:p-6 shadow-xs space-y-4"
    >
      {/* Header & Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Zap className="w-4 h-4 text-emerald-600" />
            Interactive Polypharmacy Interaction Network
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Hover over nodes or interaction lines to trace pharmacokinetic & pharmacodynamic connections.
          </p>
        </div>

        {/* Severity Color Legend */}
        <div className="flex items-center gap-2 flex-wrap text-[11px] font-semibold">
          <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
            Contraindicated
          </span>
          <span className="flex items-center gap-1 text-orange-600 dark:text-orange-400">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-600" />
            Major
          </span>
          <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
            Moderate
          </span>
          <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
            Minor
          </span>
        </div>
      </div>

      {/* Main SVG Graph Container */}
      <div className="relative w-full flex items-center justify-center bg-slate-50/60 dark:bg-slate-950/40 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden min-h-[440px]">
        {/* Controls Overlay */}
        <div className="absolute top-3 right-3 flex items-center gap-1 p-1 rounded-lg bg-white/90 dark:bg-slate-800/90 shadow-sm border border-slate-200 dark:border-slate-700 z-10">
          <button
            onClick={() => setZoomLevel((z) => Math.min(z + 0.15, 1.6))}
            className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setZoomLevel((z) => Math.max(z - 0.15, 0.7))}
            className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              setZoomLevel(1.0);
              setSelectedNodeId(null);
              setHoveredNodeId(null);
              setHoveredEdge(null);
            }}
            className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
            title="Reset Network"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Hovered Edge Info Tooltip */}
        {hoveredEdge && (
          <div className="absolute bottom-3 left-3 right-3 md:left-auto md:right-3 md:max-w-md p-3.5 rounded-xl bg-white/95 dark:bg-slate-900/95 shadow-xl border border-slate-200 dark:border-slate-700 z-20 backdrop-blur-md animate-in fade-in">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold text-white ${
                    hoveredEdge.severity === 'Contraindicated'
                      ? 'bg-rose-600'
                      : hoveredEdge.severity === 'Major'
                      ? 'bg-orange-600'
                      : hoveredEdge.severity === 'Moderate'
                      ? 'bg-blue-600'
                      : 'bg-slate-500'
                  }`}
                >
                  {hoveredEdge.severity}
                </span>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {hoveredEdge.medicineA.name} + {hoveredEdge.medicineB.name}
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed mb-2">
              {hoveredEdge.clinicalConsequence}
            </p>
            {onSelectPair && (
              <button
                onClick={() => onSelectPair(hoveredEdge)}
                className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
              >
                Inspect Clinical Monograph & Management →
              </button>
            )}
          </div>
        )}

        {/* SVG Network Graph */}
        <svg
          viewBox={`0 0 ${canvasSize} ${canvasSize}`}
          className="w-full max-w-[560px] h-auto transition-transform duration-300 select-none"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          {/* Subtle Background Radial Concentric Guides */}
          <circle cx={center} cy={center} r={radius * 0.4} fill="none" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 3" className="dark:stroke-slate-800" />
          <circle cx={center} cy={center} r={radius * 0.75} fill="none" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 3" className="dark:stroke-slate-800" />
          <circle cx={center} cy={center} r={radius} fill="none" stroke="#cbd5e1" strokeWidth="1.5" className="dark:stroke-slate-700" />

          {/* Central Hub Icon / Logo */}
          <circle cx={center} cy={center} r="28" fill="#10b981" fillOpacity="0.1" stroke="#10b981" strokeWidth="1.5" />
          <text
            x={center}
            y={center - 4}
            textAnchor="middle"
            fontSize="10"
            fontWeight="bold"
            fill="#059669"
            className="dark:fill-emerald-400 font-mono"
          >
            Rx-DDI
          </text>
          <text
            x={center}
            y={center + 10}
            textAnchor="middle"
            fontSize="8"
            fontWeight="bold"
            fill="#64748b"
            className="dark:fill-slate-400"
          >
            {interactions.length} Pairs
          </text>

          {/* Interaction Links / Edges */}
          {interactions.map((pair) => {
            const posA = nodePositions.get(pair.medicineA.id);
            const posB = nodePositions.get(pair.medicineB.id);
            if (!posA || !posB) return null;

            const isHighlighted =
              !activeFocusId ||
              pair.medicineA.id === activeFocusId ||
              pair.medicineB.id === activeFocusId;

            const isHovered = hoveredEdge?.id === pair.id;
            const strokeColor = getSeverityEdgeColor(pair.severity);
            const strokeWidth = getSeverityStrokeWidth(pair.severity) * (isHovered ? 1.8 : 1);

            return (
              <g key={pair.id} className="cursor-pointer">
                {/* Invisible Wider Hit Area for Hovering */}
                <line
                  x1={posA.x}
                  y1={posA.y}
                  x2={posB.x}
                  y2={posB.y}
                  stroke="transparent"
                  strokeWidth="16"
                  onMouseEnter={() => setHoveredEdge(pair)}
                  onMouseLeave={() => setHoveredEdge(null)}
                  onClick={() => onSelectPair && onSelectPair(pair)}
                />

                {/* Visible Styled Line */}
                <line
                  x1={posA.x}
                  y1={posA.y}
                  x2={posB.x}
                  y2={posB.y}
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeOpacity={isHighlighted ? (isHovered ? 1 : 0.85) : 0.15}
                  strokeDasharray={pair.severity === 'Contraindicated' ? 'none' : 'none'}
                  className="transition-all duration-200"
                />

                {/* Pulsing indicator for contraindicated pairs */}
                {pair.severity === 'Contraindicated' && isHighlighted && (
                  <circle
                    cx={(posA.x + posB.x) / 2}
                    cy={(posA.y + posB.y) / 2}
                    r="4"
                    fill="#e11d48"
                    className="animate-pulse"
                  />
                )}
              </g>
            );
          })}

          {/* Medicine Nodes */}
          {Array.from(nodePositions.values()).map(({ x, y, med }) => {
            const isDimmed = activeFocusId && !connectedMedicineIds.has(med.id);
            const isSelected = selectedNodeId === med.id;
            const isHovered = hoveredNodeId === med.id;

            return (
              <g
                key={med.id}
                transform={`translate(${x}, ${y})`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredNodeId(med.id)}
                onMouseLeave={() => setHoveredNodeId(null)}
                onClick={() => {
                  setSelectedNodeId(selectedNodeId === med.id ? null : med.id);
                  if (onSelectMedicine) onSelectMedicine(med.id);
                }}
              >
                {/* Node Outer Halo on Focus */}
                {(isSelected || isHovered) && (
                  <circle r="26" fill="#10b981" fillOpacity="0.2" className="animate-pulse" />
                )}

                {/* Node Body */}
                <circle
                  r="20"
                  fill="#ffffff"
                  stroke={isSelected || isHovered ? '#059669' : '#0f172a'}
                  strokeWidth={isSelected || isHovered ? 3 : 2}
                  opacity={isDimmed ? 0.25 : 1}
                  className="dark:fill-slate-900 dark:stroke-slate-300 transition-all duration-200"
                />

                {/* Node Icon / Initial */}
                <text
                  textAnchor="middle"
                  dy="4"
                  fontSize="10"
                  fontWeight="bold"
                  fill="#0f172a"
                  opacity={isDimmed ? 0.25 : 1}
                  className="dark:fill-slate-100 font-mono pointer-events-none"
                >
                  {med.name.slice(0, 2).toUpperCase()}
                </text>

                {/* Medicine Name Label */}
                <text
                  textAnchor="middle"
                  dy="34"
                  fontSize="9.5"
                  fontWeight="600"
                  fill="#1e293b"
                  opacity={isDimmed ? 0.2 : 1}
                  className="dark:fill-slate-200 pointer-events-none"
                >
                  {med.name.length > 14 ? `${med.name.slice(0, 12)}…` : med.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
