import React, { useMemo, useRef, useState, useCallback, useEffect } from 'react';
import { scaleLinear } from 'd3';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Download,
  Image as ImageIcon,
  Layers,
  Tag,
  Activity,
  Scissors,
} from 'lucide-react';
import { decimateForChart } from '../../../lib/chromatogramEngine';
import {
  downloadSvgElement,
  rasterizeSvgToPngDataUrl,
} from '../../../lib/chromatogramExport';
import type { DetectedPeak, SignalPoint } from '../../../types/chromatogram';

export interface OverlaySeries {
  id: string;
  label: string;
  color: string;
  dash?: string;
  points: SignalPoint[];
}

export interface InteractiveChromatogramViewerProps {
  title?: string;
  subtitle?: string;
  rawPoints?: SignalPoint[];
  processedPoints?: SignalPoint[];
  baselinePoints?: SignalPoint[];
  peaks?: DetectedPeak[];
  overlays?: OverlaySeries[];
  selectedPeakId?: string | null;
  onSelectPeak?: (peakId: string) => void;
  onSvgReady?: (svgEl: SVGSVGElement | null) => void;
  onChartClickIndex?: (idx: number, point: SignalPoint) => void;
  responseUnit?: string;
  height?: number;
  showControls?: boolean;
  isSimulation?: boolean;
  clickHint?: string;
  exportFilename?: string;
}

const MARGIN = { top: 24, right: 24, bottom: 48, left: 68 };

export const InteractiveChromatogramViewer: React.FC<InteractiveChromatogramViewerProps> = ({
  title,
  subtitle,
  rawPoints = [],
  processedPoints = [],
  baselinePoints = [],
  peaks = [],
  overlays = [],
  selectedPeakId = null,
  onSelectPeak,
  onSvgReady,
  onChartClickIndex,
  responseUnit = 'mAU',
  height = 380,
  showControls = true,
  isSimulation = false,
  clickHint,
  exportFilename = 'chromatogram',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(860);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [showRaw, setShowRaw] = useState(false);
  const [showBaseline, setShowBaseline] = useState(true);
  const [showAreas, setShowAreas] = useState(true);
  const [showBoundaries, setShowBoundaries] = useState(true);
  const [showLabels, setShowLabels] = useState(true);

  const [xDomain, setXDomain] = useState<[number, number] | null>(null);
  const [yDomain, setYDomain] = useState<[number, number] | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{ t: number; y: number; px: number; py: number } | null>(null);

  const dragRef = useRef<{ startX: number; domain: [number, number] } | null>(null);

  const activeSeries = processedPoints.length > 0 ? processedPoints : rawPoints;

  useEffect(() => {
    if (onSvgReady) onSvgReady(svgRef.current);
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const nextW = Math.floor(entries[0]?.contentRect?.width || 860);
      if (nextW > 200) setWidth(nextW);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Compute full data extents
  const fullExtents = useMemo(() => {
    const allPts: SignalPoint[] = [...activeSeries];
    if (showRaw && rawPoints.length > 0) allPts.push(...rawPoints.slice(0, 1500));
    overlays.forEach((o) => allPts.push(...o.points));
    if (allPts.length === 0) {
      return { x: [0, 10] as [number, number], y: [0, 100] as [number, number] };
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of allPts) {
      if (p.t < minX) minX = p.t;
      if (p.t > maxX) maxX = p.t;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const padY = Math.max((maxY - minY) * 0.12, 1e-3);
    return {
      x: [minX, maxX > minX ? maxX : minX + 1] as [number, number],
      y: [minY - padY * 0.35, maxY + padY] as [number, number],
    };
  }, [activeSeries, rawPoints, showRaw, overlays]);

  // Reset zoom whenever the primary series length/range shifts dramatically
  const seriesSig = `${activeSeries.length}:${activeSeries[0]?.t?.toFixed(3)}:${activeSeries[activeSeries.length - 1]?.t?.toFixed(3)}`;
  useEffect(() => {
    setXDomain(null);
    setYDomain(null);
  }, [seriesSig]);

  const effectiveX = xDomain || fullExtents.x;
  const effectiveY = yDomain || fullExtents.y;

  const innerW = Math.max(120, width - MARGIN.left - MARGIN.right);
  const chartHeight = isFullscreen ? Math.max(520, window.innerHeight - 200) : height;
  const innerH = Math.max(120, chartHeight - MARGIN.top - MARGIN.bottom);

  const xScale = useMemo(
    () => scaleLinear().domain(effectiveX).range([0, innerW]),
    [effectiveX, innerW]
  );
  const yScale = useMemo(
    () => scaleLinear().domain(effectiveY).range([innerH, 0]),
    [effectiveY, innerH]
  );

  const pathOf = useCallback(
    (pts: SignalPoint[]) => {
      if (pts.length === 0) return '';
      const visible = pts.filter((p) => p.t >= effectiveX[0] - 0.5 && p.t <= effectiveX[1] + 0.5);
      const sampled = decimateForChart(visible.length > 0 ? visible : pts, 1400);
      return sampled
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${xScale(p.t).toFixed(2)},${yScale(p.y).toFixed(2)}`)
        .join(' ');
    },
    [effectiveX, xScale, yScale]
  );

  const areaPathForPeak = useCallback(
    (peak: DetectedPeak) => {
      if (activeSeries.length === 0) return '';
      const s = Math.max(0, peak.startIdx);
      const e = Math.min(activeSeries.length - 1, peak.endIdx);
      if (e <= s) return '';
      const seg = activeSeries.slice(s, e + 1);
      const sampledSeg = decimateForChart(seg, 240);
      const top = sampledSeg
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${xScale(p.t).toFixed(2)},${yScale(p.y).toFixed(2)}`)
        .join(' ');
      const blPts =
        peak.baselinePoints && peak.baselinePoints.length >= 2
          ? [...peak.baselinePoints].reverse()
          : [
              { t: activeSeries[e].t, y: baselinePoints[e]?.y ?? activeSeries[e].y },
              { t: activeSeries[s].t, y: baselinePoints[s]?.y ?? activeSeries[s].y },
            ];
      const bot = blPts
        .map((p) => `L${xScale(p.t).toFixed(2)},${yScale(p.y).toFixed(2)}`)
        .join(' ');
      return `${top} ${bot} Z`;
    },
    [activeSeries, baselinePoints, xScale, yScale]
  );

  const handleZoom = (factor: number) => {
    const [x0, x1] = effectiveX;
    const span = x1 - x0;
    const center = (x0 + x1) / 2;
    const nextSpan = Math.max(
      (fullExtents.x[1] - fullExtents.x[0]) * 0.01,
      Math.min(fullExtents.x[1] - fullExtents.x[0], span * factor)
    );
    setXDomain([center - nextSpan / 2, center + nextSpan / 2]);
  };

  const handleReset = () => {
    setXDomain(null);
    setYDomain(null);
  };

  const handleFitY = () => {
    const vis = activeSeries.filter((p) => p.t >= effectiveX[0] && p.t <= effectiveX[1]);
    if (vis.length === 0) return;
    let mn = Infinity, mx = -Infinity;
    for (const p of vis) {
      if (p.y < mn) mn = p.y;
      if (p.y > mx) mx = p.y;
    }
    const pad = Math.max((mx - mn) * 0.12, 1e-3);
    setYDomain([mn - pad * 0.3, mx + pad]);
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    if (!e.ctrlKey && !e.shiftKey) return;
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.25 : 0.8;
    handleZoom(factor);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 || onChartClickIndex) return;
    dragRef.current = { startX: e.clientX, domain: effectiveX };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const localX = e.clientX - rect.left - MARGIN.left;
    const localY = e.clientY - rect.top - MARGIN.top;

    if (dragRef.current) {
      const dxPx = e.clientX - dragRef.current.startX;
      const [d0, d1] = dragRef.current.domain;
      const dt = -(dxPx / innerW) * (d1 - d0);
      setXDomain([d0 + dt, d1 + dt]);
      return;
    }

    if (localX >= 0 && localX <= innerW && localY >= 0 && localY <= innerH && activeSeries.length > 0) {
      const targetT = xScale.invert(localX);
      // Binary search nearest point
      let lo = 0, hi = activeSeries.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (activeSeries[mid].t < targetT) lo = mid + 1;
        else hi = mid;
      }
      const pt = activeSeries[lo];
      if (pt) {
        setHoverInfo({ t: pt.t, y: pt.y, px: xScale(pt.t), py: yScale(pt.y) });
      }
    } else {
      setHoverInfo(null);
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onChartClickIndex || activeSeries.length === 0 || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const localX = e.clientX - rect.left - MARGIN.left;
    if (localX < 0 || localX > innerW) return;
    const targetT = xScale.invert(localX);
    let lo = 0, hi = activeSeries.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (activeSeries[mid].t < targetT) lo = mid + 1;
      else hi = mid;
    }
    onChartClickIndex(lo, activeSeries[lo]);
  };

  const handleExportSvg = () => {
    if (svgRef.current) downloadSvgElement(svgRef.current, `${exportFilename}.svg`);
  };

  const handleExportPng = async () => {
    if (!svgRef.current) return;
    const url = await rasterizeSvgToPngDataUrl(svgRef.current, 2);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportFilename}.png`;
    a.click();
  };

  const xTicks = xScale.ticks(8);
  const yTicks = yScale.ticks(6);

  return (
    <div
      ref={containerRef}
      className={`rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 overflow-hidden ${
        isFullscreen ? 'fixed inset-4 z-50 flex flex-col shadow-2xl' : ''
      }`}
    >
      {/* Top Toolbar */}
      {(title || showControls) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              {title && (
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {title}
                </h3>
              )}
              {isSimulation && (
                <span className="text-[10px] uppercase tracking-wider font-mono font-semibold text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700/70 px-1.5 py-0.5 rounded">
                  Educational Simulation
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{subtitle}</p>
            )}
          </div>

          {showControls && (
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => handleZoom(0.65)}
                title="Zoom in"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleZoom(1.45)}
                title="Zoom out"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleFitY}
                title="Fit Y axis to visible window"
                className="px-2 py-1 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Fit Y
              </button>
              <button
                type="button"
                onClick={handleReset}
                title="Reset view"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-1" />

              {rawPoints.length > 0 && processedPoints.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowRaw((v) => !v)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-lg border transition ${
                    showRaw
                      ? 'border-amber-500/60 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Raw
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowBaseline((v) => !v)}
                className={`px-2 py-1 text-[11px] font-medium rounded-lg border flex items-center gap-1 transition ${
                  showBaseline
                    ? 'border-sky-500/60 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                }`}
              >
                <Activity className="w-3 h-3" /> Baseline
              </button>
              <button
                type="button"
                onClick={() => setShowAreas((v) => !v)}
                className={`px-2 py-1 text-[11px] font-medium rounded-lg border flex items-center gap-1 transition ${
                  showAreas
                    ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                }`}
              >
                <Layers className="w-3 h-3" /> Area
              </button>
              <button
                type="button"
                onClick={() => setShowBoundaries((v) => !v)}
                className={`px-2 py-1 text-[11px] font-medium rounded-lg border flex items-center gap-1 transition ${
                  showBoundaries
                    ? 'border-indigo-500/60 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                }`}
              >
                <Scissors className="w-3 h-3" /> Bounds
              </button>
              <button
                type="button"
                onClick={() => setShowLabels((v) => !v)}
                className={`px-2 py-1 text-[11px] font-medium rounded-lg border flex items-center gap-1 transition ${
                  showLabels
                    ? 'border-teal-500/60 bg-teal-500/10 text-teal-700 dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                }`}
              >
                <Tag className="w-3 h-3" /> Labels
              </button>

              <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-1" />

              <button
                type="button"
                onClick={handleExportSvg}
                title="Export SVG"
                className="px-2 py-1 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
              >
                <Download className="w-3 h-3" /> SVG
              </button>
              <button
                type="button"
                onClick={handleExportPng}
                title="Export PNG"
                className="px-2 py-1 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
              >
                <ImageIcon className="w-3 h-3" /> PNG
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen((v) => !v)}
                title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          )}
        </div>
      )}

      {clickHint && (
        <div className="px-4 py-1.5 text-xs bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-200 border-b border-sky-200 dark:border-sky-900">
          {clickHint}
        </div>
      )}

      {/* Plot SVG */}
      <div className="relative bg-white dark:bg-slate-950/60 select-none">
        {activeSeries.length === 0 && overlays.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 text-sm"
            style={{ height: chartHeight }}
          >
            <Activity className="w-8 h-8 mb-2 opacity-50" />
            No chromatographic signal loaded yet. Upload a CSV/XLSX/TXT/JSON file or load a simulation.
          </div>
        ) : (
          <svg
            ref={svgRef}
            width={width}
            height={chartHeight}
            viewBox={`0 0 ${width} ${chartHeight}`}
            className={`w-full block ${onChartClickIndex ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
            onWheel={handleWheel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => {
              dragRef.current = null;
              setHoverInfo(null);
            }}
            onClick={handleSvgClick}
          >
            <rect x={0} y={0} width={width} height={chartHeight} fill="#ffffff" />
            <defs>
              <clipPath id="chrom-plot-clip">
                <rect x={0} y={0} width={innerW} height={innerH} />
              </clipPath>
            </defs>

            <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
              {/* Grid lines */}
              {yTicks.map((t) => (
                <line
                  key={`gy-${t}`}
                  x1={0}
                  x2={innerW}
                  y1={yScale(t)}
                  y2={yScale(t)}
                  stroke="#e2e8f0"
                  strokeWidth={1}
                />
              ))}
              {xTicks.map((t) => (
                <line
                  key={`gx-${t}`}
                  x1={xScale(t)}
                  x2={xScale(t)}
                  y1={0}
                  y2={innerH}
                  stroke="#f1f5f9"
                  strokeWidth={1}
                />
              ))}

              <g clipPath="url(#chrom-plot-clip)">
                {/* Peak Area Shading */}
                {showAreas &&
                  peaks.map((pk) => {
                    const isSel = pk.id === selectedPeakId;
                    const fill = isSel
                      ? 'rgba(14, 165, 233, 0.30)'
                      : pk.isOverlapping
                      ? 'rgba(245, 158, 11, 0.18)'
                      : 'rgba(16, 185, 129, 0.16)';
                    return (
                      <path
                        key={`area-${pk.id}`}
                        d={areaPathForPeak(pk)}
                        fill={fill}
                        stroke="none"
                        className={onSelectPeak ? 'cursor-pointer' : ''}
                        onClick={(ev) => {
                          if (!onSelectPeak) return;
                          ev.stopPropagation();
                          onSelectPeak(pk.id);
                        }}
                      />
                    );
                  })}

                {/* Global Baseline Curve */}
                {showBaseline && baselinePoints.length > 0 && (
                  <path
                    d={pathOf(baselinePoints)}
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth={1.3}
                    strokeDasharray="5,4"
                    opacity={0.85}
                  />
                )}

                {/* Raw Signal Reference Overlay */}
                {showRaw && rawPoints.length > 0 && (
                  <path
                    d={pathOf(rawPoints)}
                    fill="none"
                    stroke="#d97706"
                    strokeWidth={1.1}
                    strokeDasharray="2,2"
                    opacity={0.75}
                  />
                )}

                {/* Primary Chromatogram Signal */}
                {activeSeries.length > 0 && (
                  <path
                    d={pathOf(activeSeries)}
                    fill="none"
                    stroke="#0f172a"
                    strokeWidth={1.7}
                  />
                )}

                {/* Multi-Chromatogram Overlays */}
                {overlays.map((ov) => (
                  <path
                    key={`ov-${ov.id}`}
                    d={pathOf(ov.points)}
                    fill="none"
                    stroke={ov.color}
                    strokeWidth={1.5}
                    strokeDasharray={ov.dash}
                    opacity={0.9}
                  />
                ))}

                {/* Integration Boundaries & Apex Markers */}
                {showBoundaries &&
                  peaks.map((pk) => {
                    const isSel = pk.id === selectedPeakId;
                    const sx = xScale(pk.startTimeMin);
                    const ex = xScale(pk.endTimeMin);
                    const ax = xScale(pk.retentionTimeMin);
                    const ay = yScale(pk.apexResponse);
                    const sy = yScale(baselinePoints[pk.startIdx]?.y ?? pk.baselineAtApex);
                    const ey = yScale(baselinePoints[pk.endIdx]?.y ?? pk.baselineAtApex);
                    const strokeColor = isSel ? '#0284c7' : pk.isOverlapping ? '#d97706' : '#059669';
                    return (
                      <g key={`bnd-${pk.id}`}>
                        <line x1={sx} x2={sx} y1={sy - 10} y2={sy + 10} stroke={strokeColor} strokeWidth={isSel ? 2 : 1.3} />
                        <line x1={ex} x2={ex} y1={ey - 10} y2={ey + 10} stroke={strokeColor} strokeWidth={isSel ? 2 : 1.3} />
                        <circle
                          cx={ax}
                          cy={ay}
                          r={isSel ? 5 : 3.5}
                          fill={strokeColor}
                          stroke="#fff"
                          strokeWidth={1.2}
                          className={onSelectPeak ? 'cursor-pointer' : ''}
                          onClick={(ev) => {
                            if (!onSelectPeak) return;
                            ev.stopPropagation();
                            onSelectPeak(pk.id);
                          }}
                        />
                      </g>
                    );
                  })}

                {/* Peak Labels */}
                {showLabels &&
                  peaks.map((pk) => {
                    const isSel = pk.id === selectedPeakId;
                    const ax = xScale(pk.retentionTimeMin);
                    const ay = yScale(pk.apexResponse);
                    if (ax < 0 || ax > innerW) return null;
                    return (
                      <g
                        key={`lbl-${pk.id}`}
                        transform={`translate(${ax},${Math.max(14, ay - 10)})`}
                        className={onSelectPeak ? 'cursor-pointer' : ''}
                        onClick={(ev) => {
                          if (!onSelectPeak) return;
                          ev.stopPropagation();
                          onSelectPeak(pk.id);
                        }}
                      >
                        <text
                          textAnchor="middle"
                          fontSize={isSel ? 11 : 10}
                          fontWeight={isSel ? 700 : 600}
                          fontFamily="ui-monospace, monospace"
                          fill={isSel ? '#0369a1' : '#0f172a'}
                        >
                          {pk.label} ({pk.retentionTimeMin.toFixed(2)})
                        </text>
                      </g>
                    );
                  })}

                {/* Hover Crosshair */}
                {hoverInfo && (
                  <g pointerEvents="none">
                    <line
                      x1={hoverInfo.px}
                      x2={hoverInfo.px}
                      y1={0}
                      y2={innerH}
                      stroke="#64748b"
                      strokeDasharray="3,3"
                      strokeWidth={0.9}
                    />
                    <circle cx={hoverInfo.px} cy={hoverInfo.py} r={3.5} fill="#0284c7" />
                  </g>
                )}
              </g>

              {/* Axes */}
              <line x1={0} x2={innerW} y1={innerH} y2={innerH} stroke="#334155" strokeWidth={1.2} />
              <line x1={0} x2={0} y1={0} y2={innerH} stroke="#334155" strokeWidth={1.2} />

              {xTicks.map((t) => (
                <g key={`xt-${t}`} transform={`translate(${xScale(t)},${innerH})`}>
                  <line y2={5} stroke="#334155" />
                  <text y={18} textAnchor="middle" fontSize={11} fontFamily="ui-monospace, monospace" fill="#475569">
                    {Number(t.toFixed(2))}
                  </text>
                </g>
              ))}
              {yTicks.map((t) => (
                <g key={`yt-${t}`} transform={`translate(0,${yScale(t)})`}>
                  <line x2={-5} stroke="#334155" />
                  <text x={-8} dy="0.32em" textAnchor="end" fontSize={11} fontFamily="ui-monospace, monospace" fill="#475569">
                    {Math.abs(t) >= 1000 ? t.toExponential(1) : Number(t.toFixed(1))}
                  </text>
                </g>
              ))}

              <text
                x={innerW / 2}
                y={innerH + 38}
                textAnchor="middle"
                fontSize={12}
                fontWeight={600}
                fill="#1e293b"
              >
                Retention Time (min)
              </text>
              <text
                transform={`translate(-52,${innerH / 2}) rotate(-90)`}
                textAnchor="middle"
                fontSize={12}
                fontWeight={600}
                fill="#1e293b"
              >
                Detector Response ({responseUnit})
              </text>
            </g>
          </svg>
        )}

        {/* Live Cursor Readout */}
        {hoverInfo && (
          <div className="pointer-events-none absolute top-2 right-3 px-2.5 py-1 rounded-lg bg-slate-900/90 text-white text-[11px] font-mono tabular-nums shadow">
            t = {hoverInfo.t.toFixed(3)} min · y = {hoverInfo.y.toFixed(3)} {responseUnit}
          </div>
        )}
      </div>

      {/* Legend Footer */}
      {(overlays.length > 0 || showControls) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex flex-wrap items-center gap-3">
            {activeSeries.length > 0 && (
              <span className="flex items-center gap-1.5">
                <span className="w-4 h-0.5 bg-slate-900 dark:bg-slate-100 inline-block" /> Signal
              </span>
            )}
            {showBaseline && baselinePoints.length > 0 && (
              <span className="flex items-center gap-1.5">
                <span className="w-4 border-t border-dashed border-sky-600 inline-block" /> Baseline
              </span>
            )}
            {overlays.map((ov) => (
              <span key={`lg-${ov.id}`} className="flex items-center gap-1.5">
                <span
                  className="w-4 border-t-2 inline-block"
                  style={{ borderColor: ov.color, borderStyle: ov.dash ? 'dashed' : 'solid' }}
                />
                {ov.label}
              </span>
            ))}
          </div>
          <span className="font-mono">
            Drag to pan · Ctrl/Shift + Wheel to zoom · {activeSeries.length.toLocaleString()} pts
          </span>
        </div>
      )}
    </div>
  );
};
