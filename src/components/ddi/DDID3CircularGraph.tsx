import React, { useRef, useEffect, useState, useMemo } from 'react';
import * as d3 from 'd3';
import {
  DDIAnalysisResult,
  DDIInteractionPair,
  DDIMedicineSummary,
  DDIInteractionSeverity,
} from '../../types';
import {
  Zap,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ShieldAlert,
  AlertTriangle,
  Info,
  Layers,
  Sparkles,
  Filter,
} from 'lucide-react';

interface DDID3CircularGraphProps {
  analysis: DDIAnalysisResult;
  onSelectPair?: (pair: DDIInteractionPair) => void;
  onSelectMedicine?: (medicineId: string) => void;
}

interface ClusteredMedicineNode {
  id: string;
  name: string;
  drugClass: string;
  cluster: string;
  clusterColor: string;
  angle: number;
  x: number;
  y: number;
  interactionCount: number;
  maxSeverity: DDIInteractionSeverity | 'None';
  raw: DDIMedicineSummary;
}

const CLUSTER_PALETTE = [
  '#0284c7', // Sky-600
  '#10b981', // Emerald-500
  '#8b5cf6', // Violet-500
  '#f59e0b', // Amber-500
  '#ec4899', // Pink-500
  '#14b8a6', // Teal-500
  '#6366f1', // Indigo-500
  '#f97316', // Orange-500
];

export const DDID3CircularGraph: React.FC<DDID3CircularGraphProps> = ({
  analysis,
  onSelectPair,
  onSelectMedicine,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // User Interaction State
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredPair, setHoveredPair] = useState<DDIInteractionPair | null>(null);
  const [severityFilter, setSeverityFilter] = useState<'All' | 'Major+' | 'Contraindicated'>('All');
  const [groupByCluster, setGroupByCluster] = useState<boolean>(true);

  const medicines = analysis.analyzedMedicines;
  const interactions = analysis.interactions;

  // Filtered interactions by severity
  const filteredInteractions = useMemo(() => {
    if (severityFilter === 'Contraindicated') {
      return interactions.filter((p) => p.severity === 'Contraindicated');
    }
    if (severityFilter === 'Major+') {
      return interactions.filter(
        (p) => p.severity === 'Contraindicated' || p.severity === 'Major'
      );
    }
    return interactions;
  }, [interactions, severityFilter]);

  // Determine clusters from drug classes or organ systems
  const { nodes, clusters } = useMemo(() => {
    const clusterMap = new Map<string, string>();
    const uniqueClusters: string[] = Array.from(
      new Set<string>(
        medicines.map((m) => {
          const parts = m.drugClass.split('/');
          const c = parts[0]?.trim() || 'General';
          return c;
        })
      )
    );

    uniqueClusters.forEach((c: string, idx) => {
      clusterMap.set(c, CLUSTER_PALETTE[idx % CLUSTER_PALETTE.length]);
    });

    // Sort medicines: if grouped, order by cluster then by name
    const sortedMeds = [...medicines].sort((a, b) => {
      if (groupByCluster) {
        const clusterA = a.drugClass.split('/')[0]?.trim() || '';
        const clusterB = b.drugClass.split('/')[0]?.trim() || '';
        if (clusterA !== clusterB) return clusterA.localeCompare(clusterB);
      }
      return a.name.localeCompare(b.name);
    });

    const count = sortedMeds.length;
    const radius = 230;

    const computedNodes: ClusteredMedicineNode[] = sortedMeds.map((med, idx) => {
      const cluster = med.drugClass.split('/')[0]?.trim() || 'General';
      const clusterColor = clusterMap.get(cluster) || '#0284c7';
      const angle = (idx / count) * 2 * Math.PI - Math.PI / 2;
      const x = radius * Math.cos(angle);
      const y = radius * Math.sin(angle);

      // Count interactions
      const medInteractions = interactions.filter(
        (p) => p.medicineA.id === med.id || p.medicineB.id === med.id
      );

      let maxSev: DDIInteractionSeverity | 'None' = 'None';
      if (medInteractions.some((p) => p.severity === 'Contraindicated')) {
        maxSev = 'Contraindicated';
      } else if (medInteractions.some((p) => p.severity === 'Major')) {
        maxSev = 'Major';
      } else if (medInteractions.some((p) => p.severity === 'Moderate')) {
        maxSev = 'Moderate';
      } else if (medInteractions.length > 0) {
        maxSev = 'Minor';
      }

      return {
        id: med.id,
        name: med.name,
        drugClass: med.drugClass,
        cluster,
        clusterColor,
        angle,
        x,
        y,
        interactionCount: medInteractions.length,
        maxSeverity: maxSev,
        raw: med,
      };
    });

    return {
      nodes: computedNodes,
      clusters: uniqueClusters.map((c) => ({
        name: c,
        color: clusterMap.get(c) || '#0284c7',
        count: computedNodes.filter((n) => n.cluster === c).length,
      })),
    };
  }, [medicines, interactions, groupByCluster]);

  // Lookup map for nodes
  const nodeMap = useMemo(() => {
    const map = new Map<string, ClusteredMedicineNode>();
    nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [nodes]);

  // Active focus
  const activeFocusId = hoveredNodeId || selectedNodeId;
  const connectedNodeIds = useMemo(() => {
    if (!activeFocusId) return new Set<string>();
    const set = new Set<string>();
    set.add(activeFocusId);
    filteredInteractions.forEach((p) => {
      if (p.medicineA.id === activeFocusId) set.add(p.medicineB.id);
      if (p.medicineB.id === activeFocusId) set.add(p.medicineA.id);
    });
    return set;
  }, [activeFocusId, filteredInteractions]);

  // Severity color mapping
  const getSeverityColor = (sev: DDIInteractionSeverity) => {
    switch (sev) {
      case 'Contraindicated':
        return '#e11d48'; // Rose-600
      case 'Major':
        return '#f97316'; // Orange-500
      case 'Moderate':
        return '#2563eb'; // Blue-600
      default:
        return '#64748b'; // Slate-500
    }
  };

  const getSeverityStrokeWidth = (sev: DDIInteractionSeverity) => {
    switch (sev) {
      case 'Contraindicated':
        return 3.5;
      case 'Major':
        return 2.5;
      case 'Moderate':
        return 1.8;
      default:
        return 1.2;
    }
  };

  // Render D3 SVG graph
  useEffect(() => {
    if (!svgRef.current) return;

    const width = 640;
    const height = 640;
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    svg.attr('viewBox', `-${width / 2} -${height / 2} ${width} ${height}`);

    const g = svg.append('g').attr('class', 'main-d3-canvas');

    // Zoom behavior
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.6, 2.5])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoom as any);

    // Defs for gradients & filters
    const defs = svg.append('defs');

    // Glow filter for Contraindicated chords
    const filter = defs.append('filter').attr('id', 'd3-glow').attr('x', '-50%').attr('y', '-50%').attr('width', '200%').attr('height', '200%');
    filter.append('feGaussianBlur').attr('stdDeviation', '3.5').attr('result', 'coloredBlur');
    const feMerge = filter.append('feMerge');
    feMerge.append('feMergeNode').attr('in', 'coloredBlur');
    feMerge.append('feMergeNode').attr('in', 'SourceGraphic');

    // Outer cluster ring arcs (if grouped)
    if (groupByCluster && clusters.length > 1) {
      const clusterGroup = g.append('g').attr('class', 'cluster-ring-arcs');
      const outerRadius = 248;
      const innerRadius = 242;

      // Group consecutive nodes of each cluster
      let currentAngleStart = -Math.PI / 2;
      const angleStep = (2 * Math.PI) / nodes.length;

      clusters.forEach((cluster) => {
        const clusterNodes = nodes.filter((n) => n.cluster === cluster.name);
        if (clusterNodes.length === 0) return;

        const startAngle = clusterNodes[0].angle - angleStep / 2.2;
        const endAngle = clusterNodes[clusterNodes.length - 1].angle + angleStep / 2.2;

        const arcGen = d3
          .arc()
          .innerRadius(innerRadius)
          .outerRadius(outerRadius)
          .startAngle(startAngle + Math.PI / 2)
          .endAngle(endAngle + Math.PI / 2);

        clusterGroup
          .append('path')
          .attr('d', arcGen as any)
          .attr('fill', cluster.color)
          .attr('opacity', 0.85)
          .attr('stroke', '#ffffff')
          .attr('stroke-width', 1);
      });
    }

    // Concentric guide circles
    const guideGroup = g.append('g').attr('class', 'guide-circles').attr('opacity', 0.25);
    [80, 150, 230].forEach((r) => {
      guideGroup
        .append('circle')
        .attr('r', r)
        .attr('fill', 'none')
        .attr('stroke', '#94a3b8')
        .attr('stroke-dasharray', '3 3')
        .attr('stroke-width', 0.8);
    });

    // Draw interaction chord links
    const linksGroup = g.append('g').attr('class', 'interaction-chords');

    filteredInteractions.forEach((pair) => {
      const nodeA = nodeMap.get(pair.medicineA.id);
      const nodeB = nodeMap.get(pair.medicineB.id);
      if (!nodeA || !nodeB) return;

      const isConnectedToFocus =
        !activeFocusId || nodeA.id === activeFocusId || nodeB.id === activeFocusId;
      const isHoveredEdge =
        hoveredPair &&
        ((hoveredPair.medicineA.id === nodeA.id && hoveredPair.medicineB.id === nodeB.id) ||
          (hoveredPair.medicineA.id === nodeB.id && hoveredPair.medicineB.id === nodeA.id));

      const strokeColor = getSeverityColor(pair.severity);
      const strokeWidth = getSeverityStrokeWidth(pair.severity);

      // Bezier curve passing toward center
      // Pull tension towards origin (0, 0)
      const pathString = `M ${nodeA.x} ${nodeA.y} Q 0 0 ${nodeB.x} ${nodeB.y}`;

      const path = linksGroup
        .append('path')
        .attr('d', pathString)
        .attr('fill', 'none')
        .attr('stroke', strokeColor)
        .attr('stroke-width', isHoveredEdge ? strokeWidth + 2.5 : strokeWidth)
        .attr('opacity', isConnectedToFocus ? (isHoveredEdge ? 1 : 0.75) : 0.08)
        .attr('stroke-linecap', 'round')
        .style('cursor', 'pointer')
        .style('transition', 'opacity 0.2s, stroke-width 0.2s');

      if (pair.severity === 'Contraindicated' && isConnectedToFocus) {
        path.attr('filter', 'url(#d3-glow)');
      }

      path
        .on('mouseenter', () => {
          setHoveredPair(pair);
        })
        .on('mouseleave', () => {
          setHoveredPair(null);
        })
        .on('click', () => {
          if (onSelectPair) onSelectPair(pair);
        });
    });

    // Draw Nodes
    const nodesGroup = g.append('g').attr('class', 'medicine-nodes');

    nodes.forEach((node) => {
      const isFocused = node.id === activeFocusId;
      const isConnected = !activeFocusId || connectedNodeIds.has(node.id);

      const nodeG = nodesGroup
        .append('g')
        .attr('transform', `translate(${node.x}, ${node.y})`)
        .attr('opacity', isConnected ? 1 : 0.2)
        .style('cursor', 'pointer');

      // Outer Halo for severe interactions
      if (node.maxSeverity === 'Contraindicated') {
        nodeG
          .append('circle')
          .attr('r', 13)
          .attr('fill', 'none')
          .attr('stroke', '#e11d48')
          .attr('stroke-width', 2)
          .attr('stroke-dasharray', '2 2')
          .attr('opacity', 0.8);
      } else if (node.maxSeverity === 'Major') {
        nodeG
          .append('circle')
          .attr('r', 12)
          .attr('fill', 'none')
          .attr('stroke', '#f97316')
          .attr('stroke-width', 1.5)
          .attr('opacity', 0.7);
      }

      // Main Node Circle
      nodeG
        .append('circle')
        .attr('r', isFocused ? 9 : 7)
        .attr('fill', node.clusterColor)
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 2)
        .attr('filter', isFocused ? 'drop-shadow(0 0 6px rgba(0,0,0,0.3))' : 'none');

      // Interaction count badge inside circle
      if (node.interactionCount > 0) {
        nodeG
          .append('text')
          .attr('text-anchor', 'middle')
          .attr('dy', '0.3em')
          .attr('font-size', '8px')
          .attr('font-weight', 'bold')
          .attr('fill', '#ffffff')
          .text(node.interactionCount);
      }

      // Radial Text Label
      const isRightSide = node.x >= 0;
      const labelDistance = 16;
      const labelX = isRightSide ? labelDistance : -labelDistance;
      const textAnchor = isRightSide ? 'start' : 'end';

      const text = nodeG
        .append('text')
        .attr('x', labelX)
        .attr('dy', '0.32em')
        .attr('text-anchor', textAnchor)
        .attr('font-size', isFocused ? '12px' : '10.5px')
        .attr('font-weight', isFocused ? '700' : '500')
        .attr('fill', isFocused ? '#0f172a' : '#334155')
        .text(node.name);

      // Node Event Listeners
      nodeG
        .on('mouseenter', () => {
          setHoveredNodeId(node.id);
        })
        .on('mouseleave', () => {
          setHoveredNodeId(null);
        })
        .on('click', () => {
          setSelectedNodeId((prev) => (prev === node.id ? null : node.id));
          if (onSelectMedicine) onSelectMedicine(node.id);
        });
    });

    // Central HUD circle
    const centerG = g.append('g').attr('class', 'center-hud');
    const hudRadius = 55;

    centerG
      .append('circle')
      .attr('r', hudRadius)
      .attr('fill', '#ffffff')
      .attr('stroke', '#e2e8f0')
      .attr('stroke-width', 1.5)
      .attr('filter', 'drop-shadow(0 2px 8px rgba(0,0,0,0.06))');

    if (activeFocusId) {
      const activeNode = nodeMap.get(activeFocusId);
      if (activeNode) {
        centerG
          .append('text')
          .attr('text-anchor', 'middle')
          .attr('y', -14)
          .attr('font-size', '10px')
          .attr('font-weight', '700')
          .attr('fill', activeNode.clusterColor)
          .text(activeNode.name.length > 12 ? activeNode.name.slice(0, 11) + '…' : activeNode.name);

        centerG
          .append('text')
          .attr('text-anchor', 'middle')
          .attr('y', 4)
          .attr('font-size', '16px')
          .attr('font-weight', '800')
          .attr('fill', '#0f172a')
          .text(`${activeNode.interactionCount}`);

        centerG
          .append('text')
          .attr('text-anchor', 'middle')
          .attr('y', 18)
          .attr('font-size', '8.5px')
          .attr('fill', '#64748b')
          .text('Interactions');

        centerG
          .append('text')
          .attr('text-anchor', 'middle')
          .attr('y', 30)
          .attr('font-size', '7.5px')
          .attr('font-weight', '600')
          .attr('fill', activeNode.maxSeverity === 'Contraindicated' ? '#e11d48' : '#f97316')
          .text(activeNode.maxSeverity !== 'None' ? activeNode.maxSeverity : 'No severe alerts');
      }
    } else {
      centerG
        .append('text')
        .attr('text-anchor', 'middle')
        .attr('y', -10)
        .attr('font-size', '18px')
        .attr('font-weight', '800')
        .attr('fill', '#0f172a')
        .text(`${filteredInteractions.length}`);

      centerG
        .append('text')
        .attr('text-anchor', 'middle')
        .attr('y', 6)
        .attr('font-size', '9px')
        .attr('font-weight', '600')
        .attr('fill', '#64748b')
        .text('Interaction Pairs');

      centerG
        .append('text')
        .attr('text-anchor', 'middle')
        .attr('y', 20)
        .attr('font-size', '7.5px')
        .attr('fill', '#94a3b8')
        .text('Hover any node');
    }
  }, [nodes, filteredInteractions, activeFocusId, connectedNodeIds, hoveredPair, groupByCluster, clusters]);

  const handleResetZoom = () => {
    if (!svgRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.transition().duration(400).call(d3.zoom().transform as any, d3.zoomIdentity);
    setSelectedNodeId(null);
    setHoveredNodeId(null);
    setHoveredPair(null);
  };

  return (
    <div
      ref={containerRef}
      className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 md:p-6 shadow-xs space-y-4"
    >
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Zap className="w-4 h-4 text-emerald-600" />
            D3 Circular Dependency Graph & Cluster Bundling
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Interactive D3 chord cluster showing polypharmacy interaction arcs, cluster groupings, and severity cascades.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Severity Filter */}
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs font-medium">
            <button
              onClick={() => setSeverityFilter('All')}
              className={`px-2.5 py-1 rounded-md transition ${
                severityFilter === 'All'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              All ({interactions.length})
            </button>
            <button
              onClick={() => setSeverityFilter('Major+')}
              className={`px-2.5 py-1 rounded-md transition ${
                severityFilter === 'Major+'
                  ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-2xs font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Major+
            </button>
            <button
              onClick={() => setSeverityFilter('Contraindicated')}
              className={`px-2.5 py-1 rounded-md transition ${
                severityFilter === 'Contraindicated'
                  ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-2xs font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Contraindicated
            </button>
          </div>

          {/* Grouping Toggle */}
          <button
            onClick={() => setGroupByCluster(!groupByCluster)}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition flex items-center gap-1.5 ${
              groupByCluster
                ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600'
            }`}
            title="Cluster nodes by therapeutic category"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{groupByCluster ? 'Cluster Grouped' : 'Equal Distribution'}</span>
          </button>

          {/* Reset Zoom */}
          <button
            onClick={handleResetZoom}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            title="Reset View"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* SVG Container with Tooltip Overlays */}
      <div className="relative w-full flex items-center justify-center bg-slate-50/50 dark:bg-slate-950/40 rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden min-h-[520px]">
        <svg
          ref={svgRef}
          className="w-full max-w-[640px] h-[520px] select-none"
          style={{ cursor: 'grab' }}
        />

        {/* Hovered Chord Interaction Popover */}
        {hoveredPair && (
          <div className="absolute bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md p-4 rounded-xl bg-white/95 dark:bg-slate-900/95 shadow-xl border border-slate-200 dark:border-slate-800 backdrop-blur-md z-20 animate-in fade-in space-y-2">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                <span>{hoveredPair.medicineA.name}</span>
                <span className="text-slate-400">↔</span>
                <span>{hoveredPair.medicineB.name}</span>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                  hoveredPair.severity === 'Contraindicated'
                    ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950 dark:text-rose-300'
                    : hoveredPair.severity === 'Major'
                    ? 'bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950 dark:text-orange-300'
                    : 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950 dark:text-blue-300'
                }`}
              >
                {hoveredPair.severity}
              </span>
            </div>

            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {hoveredPair.clinicalConsequence}
            </p>

            <div className="text-[11px] text-slate-500 bg-slate-50 dark:bg-slate-800/60 p-2 rounded-lg">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Management:</span>{' '}
              {hoveredPair.managementRecommendation}
            </div>

            {onSelectPair && (
              <button
                onClick={() => onSelectPair(hoveredPair)}
                className="w-full mt-1 py-1.5 text-center text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                View Complete Clinical Monograph →
              </button>
            )}
          </div>
        )}
      </div>

      {/* Cluster Legend Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
            Therapeutic Clusters:
          </span>
          {clusters.map((c) => (
            <div key={c.name} className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 text-[11px]">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
              <span>{c.name} ({c.count})</span>
            </div>
          ))}
        </div>

        {/* Severity Legend */}
        <div className="flex items-center gap-3 text-[11px] font-medium ml-auto">
          <span className="flex items-center gap-1 text-rose-600">
            <span className="w-2 h-2 rounded-full bg-rose-600" />
            Contraindicated
          </span>
          <span className="flex items-center gap-1 text-orange-600">
            <span className="w-2 h-2 rounded-full bg-orange-600" />
            Major
          </span>
          <span className="flex items-center gap-1 text-blue-600">
            <span className="w-2 h-2 rounded-full bg-blue-600" />
            Moderate
          </span>
        </div>
      </div>
    </div>
  );
};
