import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { jsPDF } from 'jspdf';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Beaker,
  CheckCircle2,
  Download,
  FileText,
  Flame,
  FlaskConical,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Thermometer,
  X,
  ZoomIn,
  ZoomOut,
  ArrowLeftRight,
  ArrowUpDown,
} from 'lucide-react';
import { ProposedRetrosynthesisStep } from '../../types';
import { enrichSynthesisStep } from '../../data/chemicalSynthesisRoutes';

export interface ChemicalSynthesisFlowchartProps {
  compoundName: string;
  formula?: string;
  smiles?: string;
  estimatedDifficulty?: string;
  overallYield?: string;
  startingMaterials: string[];
  steps: ProposedRetrosynthesisStep[];
  generalLabSafety?: string[];
  onGenerateAIRoute?: () => void;
  isGeneratingAIRoute?: boolean;
  className?: string;
}

interface FlowchartNodeData {
  id: string;
  kind: 'start' | 'step' | 'target';
  stepNumber?: number;
  title: string;
  subtitle: string;
  yieldLabel?: string;
  hazardLevel?: string;
  reagentsShort?: string;
  conditionsShort?: string;
  step?: ProposedRetrosynthesisStep;
}

const HAZARD_COLORS: Record<string, { fill: string; stroke: string; text: string; badgeBg: string }> = {
  'Pyrophoric/Cryogenic': {
    fill: '#fff1f2',
    stroke: '#e11d48',
    text: '#9f1239',
    badgeBg: '#ffe4e6',
  },
  High: {
    fill: '#fff7ed',
    stroke: '#ea580c',
    text: '#9a3412',
    badgeBg: '#ffedd5',
  },
  Moderate: {
    fill: '#fefce8',
    stroke: '#d97706',
    text: '#92400e',
    badgeBg: '#fef3c7',
  },
  Low: {
    fill: '#ecfdf5',
    stroke: '#059669',
    text: '#065f46',
    badgeBg: '#d1fae5',
  },
};

function truncateLabel(str: string, maxLen: number): string {
  const clean = (str || '').trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 1).trimEnd() + '…';
}

export const ChemicalSynthesisFlowchart: React.FC<ChemicalSynthesisFlowchartProps> = ({
  compoundName,
  formula,
  smiles,
  estimatedDifficulty,
  overallYield,
  startingMaterials,
  steps,
  generalLabSafety,
  onGenerateAIRoute,
  isGeneratingAIRoute = false,
  className = '',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  const [orientation, setOrientation] = useState<'horizontal' | 'vertical'>('horizontal');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [inspectorExpanded, setInspectorExpanded] = useState<boolean>(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  const enrichedSteps = useMemo(
    () => (steps || []).map((s) => enrichSynthesisStep(s)),
    [steps]
  );

  // Build graph nodes linearly + branch starting materials
  const nodesData: FlowchartNodeData[] = useMemo(() => {
    const list: FlowchartNodeData[] = [
      {
        id: 'node-start',
        kind: 'start',
        title: 'Starting Materials',
        subtitle: startingMaterials.length > 0 ? startingMaterials.join(' + ') : 'Commercially Available Precursors',
        hazardLevel: 'Moderate',
      },
    ];

    enrichedSteps.forEach((step, idx) => {
      const isLast = idx === enrichedSteps.length - 1;
      list.push({
        id: `node-step-${step.stepNumber}`,
        kind: isLast ? 'target' : 'step',
        stepNumber: step.stepNumber,
        title: step.reactionType,
        subtitle: isLast
          ? step.intermediateName || compoundName
          : step.intermediateName || `Intermediate ${step.stepNumber}`,
        yieldLabel: step.yieldEstimate || undefined,
        hazardLevel: step.hazardLevel || 'Moderate',
        reagentsShort: truncateLabel(step.reagents, 34),
        conditionsShort: truncateLabel(
          `${step.temperature || 'Ambient'} · ${step.solvent || ''}`.replace(/·\s*$/, ''),
          34
        ),
        step,
      });
    });

    return list;
  }, [enrichedSteps, startingMaterials, compoundName]);

  const selectedNode = useMemo(
    () => nodesData.find((n) => n.id === selectedNodeId) || null,
    [nodesData, selectedNodeId]
  );

  // Reset selected node if steps change cleanly
  useEffect(() => {
    if (selectedNodeId && !nodesData.some((n) => n.id === selectedNodeId)) {
      setSelectedNodeId(null);
    }
  }, [nodesData, selectedNodeId]);

  // Compute SVG canvas geometry for clean serialization & D3 zoom
  const layoutGeometry = useMemo(() => {
    const nodeW = orientation === 'horizontal' ? 236 : 310;
    const nodeH = orientation === 'horizontal' ? 116 : 96;
    const gapX = orientation === 'horizontal' ? 128 : 40;
    const gapY = orientation === 'horizontal' ? 40 : 88;
    const padX = 56;
    const padY = 64;

    const positions = nodesData.map((node, idx) => {
      if (orientation === 'horizontal') {
        return {
          node,
          x: padX + idx * (nodeW + gapX),
          y: padY + 24,
          w: nodeW,
          h: nodeH,
        };
      }
      return {
        node,
        x: padX + 110,
        y: padY + idx * (nodeH + gapY),
        w: nodeW,
        h: nodeH,
      };
    });

    const totalW =
      orientation === 'horizontal'
        ? Math.max(760, padX * 2 + nodesData.length * nodeW + Math.max(0, nodesData.length - 1) * gapX)
        : 620;
    const totalH =
      orientation === 'horizontal'
        ? 290
        : Math.max(420, padY * 2 + nodesData.length * nodeH + Math.max(0, nodesData.length - 1) * gapY);

    return { positions, totalW, totalH, nodeW, nodeH };
  }, [nodesData, orientation]);

  // Render D3 interactive synthesis flowchart
  useEffect(() => {
    if (!svgRef.current) return;
    const { positions, totalW, totalH } = layoutGeometry;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    svg
      .attr('viewBox', `0 0 ${totalW} ${totalH}`)
      .attr('width', '100%')
      .attr('height', '100%')
      .style('font-family', "'Plus Jakarta Sans', ui-sans-serif, system-ui, -apple-system, sans-serif");

    const defs = svg.append('defs');

    // Arrow marker
    const marker = defs
      .append('marker')
      .attr('id', 'synth-arrow-head')
      .attr('viewBox', '0 0 10 10')
      .attr('refX', 8)
      .attr('refY', 5)
      .attr('markerWidth', 7)
      .attr('markerHeight', 7)
      .attr('orient', 'auto-start-reverse');

    marker.append('path').attr('d', 'M 0 1.5 L 8.5 5 L 0 8.5 z').attr('fill', '#0284c7');

    // Subtle grid pattern
    const pattern = defs
      .append('pattern')
      .attr('id', 'synth-grid-pattern')
      .attr('width', 24)
      .attr('height', 24)
      .attr('patternUnits', 'userSpaceOnUse');
    pattern
      .append('path')
      .attr('d', 'M 24 0 L 0 0 0 24')
      .attr('fill', 'none')
      .attr('stroke', '#e2e8f0')
      .attr('stroke-width', 0.6)
      .attr('stroke-opacity', 0.55);

    // Canvas backdrop rect (ensures crisp SVG & PDF export background)
    svg
      .append('rect')
      .attr('class', 'synth-bg-rect')
      .attr('x', 0)
      .attr('y', 0)
      .attr('width', totalW)
      .attr('height', totalH)
      .attr('fill', '#ffffff');

    svg
      .append('rect')
      .attr('x', 0)
      .attr('y', 0)
      .attr('width', totalW)
      .attr('height', totalH)
      .attr('fill', 'url(#synth-grid-pattern)');

    // Root zoomable group
    const rootG = svg.append('g').attr('class', 'synth-zoom-layer');

    // Header label baked cleanly into canvas top-left
    rootG
      .append('text')
      .attr('x', 24)
      .attr('y', 30)
      .attr('fill', '#0f172a')
      .attr('font-size', '13px')
      .attr('font-weight', '700')
      .text(`Synthetic Route: ${compoundName}${formula ? ` (${formula})` : ''}`);

    rootG
      .append('text')
      .attr('x', 24)
      .attr('y', 48)
      .attr('fill', '#64748b')
      .attr('font-size', '10px')
      .attr('font-weight', '500')
      .text(
        `${enrichedSteps.length} reaction steps${overallYield ? ` · Overall yield: ${overallYield}` : ''}${
          estimatedDifficulty ? ` · ${estimatedDifficulty}` : ''
        } — Click any node to inspect reagents, conditions & safety`
      );

    // Setup Zoom behavior
    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.45, 2.4])
      .on('zoom', (event) => {
        rootG.attr('transform', event.transform.toString());
      });

    zoomBehaviorRef.current = zoom;
    svg.call(zoom);

    // Draw connecting edges between sequential nodes
    const edgesGroup = rootG.append('g').attr('class', 'synth-edges');
    for (let i = 0; i < positions.length - 1; i++) {
      const src = positions[i];
      const dst = positions[i + 1];

      const x1 = orientation === 'horizontal' ? src.x + src.w : src.x + src.w / 2;
      const y1 = orientation === 'horizontal' ? src.y + src.h / 2 : src.y + src.h;
      const x2 = orientation === 'horizontal' ? dst.x - 4 : dst.x + dst.w / 2;
      const y2 = orientation === 'horizontal' ? dst.y + dst.h / 2 : dst.y - 4;

      const pathData =
        orientation === 'horizontal'
          ? `M ${x1} ${y1} C ${x1 + 45} ${y1}, ${x2 - 45} ${y2}, ${x2} ${y2}`
          : `M ${x1} ${y1} C ${x1} ${y1 + 32}, ${x2} ${y2 - 32}, ${x2} ${y2}`;

      edgesGroup
        .append('path')
        .attr('d', pathData)
        .attr('fill', 'none')
        .attr('stroke', '#0284c7')
        .attr('stroke-width', 2)
        .attr('marker-end', 'url(#synth-arrow-head)');

      // Reaction step condition label along edge
      const stepForEdge = dst.node.step;
      if (stepForEdge) {
        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2;

        if (orientation === 'horizontal') {
          const pillW = 112;
          const labelG = edgesGroup
            .append('g')
            .attr('transform', `translate(${midX}, ${midY})`)
            .style('cursor', 'pointer')
            .on('click', (event: MouseEvent) => {
              event.stopPropagation();
              setSelectedNodeId(dst.node.id);
            });

          labelG
            .append('rect')
            .attr('x', -pillW / 2)
            .attr('y', -22)
            .attr('width', pillW)
            .attr('height', 16)
            .attr('rx', 4)
            .attr('fill', '#f0f9ff')
            .attr('stroke', '#bae6fd')
            .attr('stroke-width', 1);

          labelG
            .append('text')
            .attr('x', 0)
            .attr('y', -11)
            .attr('text-anchor', 'middle')
            .attr('fill', '#0369a1')
            .attr('font-size', '8.5px')
            .attr('font-weight', '600')
            .text(truncateLabel(stepForEdge.temperature || 'Ambient', 18));

          labelG
            .append('rect')
            .attr('x', -pillW / 2)
            .attr('y', 7)
            .attr('width', pillW)
            .attr('height', 16)
            .attr('rx', 4)
            .attr('fill', '#f8fafc')
            .attr('stroke', '#e2e8f0')
            .attr('stroke-width', 1);

          labelG
            .append('text')
            .attr('x', 0)
            .attr('y', 18)
            .attr('text-anchor', 'middle')
            .attr('fill', '#475569')
            .attr('font-size', '8px')
            .attr('font-weight', '500')
            .text(truncateLabel(stepForEdge.reagents, 19));
        } else {
          const labelG = edgesGroup
            .append('g')
            .attr('transform', `translate(${midX + 12}, ${midY})`)
            .style('cursor', 'pointer')
            .on('click', (event: MouseEvent) => {
              event.stopPropagation();
              setSelectedNodeId(dst.node.id);
            });

          labelG
            .append('rect')
            .attr('x', 0)
            .attr('y', -14)
            .attr('width', 200)
            .attr('height', 28)
            .attr('rx', 6)
            .attr('fill', '#f0f9ff')
            .attr('stroke', '#bae6fd')
            .attr('stroke-width', 1);

          labelG
            .append('text')
            .attr('x', 8)
            .attr('y', -2)
            .attr('fill', '#0369a1')
            .attr('font-size', '8.5px')
            .attr('font-weight', '700')
            .text(truncateLabel(stepForEdge.reagents, 32));

          labelG
            .append('text')
            .attr('x', 8)
            .attr('y', 9)
            .attr('fill', '#475569')
            .attr('font-size', '8px')
            .text(truncateLabel(`${stepForEdge.temperature || ''} · ${stepForEdge.solvent || ''}`, 34));
        }
      }
    }

    // Draw Interactive Nodes
    const nodesGroup = rootG.append('g').attr('class', 'synth-nodes');

    positions.forEach(({ node, x, y, w, h }) => {
      const isSelected = node.id === selectedNodeId;
      const hazardStyle = HAZARD_COLORS[node.hazardLevel || 'Moderate'] || HAZARD_COLORS.Moderate;

      let cardFill = '#ffffff';
      let cardStroke = '#cbd5e1';
      let accentBarFill = '#0284c7';

      if (node.kind === 'start') {
        cardFill = '#f8fafc';
        cardStroke = '#94a3b8';
        accentBarFill = '#475569';
      } else if (node.kind === 'target') {
        cardFill = '#ecfdf5';
        cardStroke = '#059669';
        accentBarFill = '#059669';
      } else {
        cardFill = '#ffffff';
        cardStroke = hazardStyle.stroke;
        accentBarFill = hazardStyle.stroke;
      }

      if (isSelected) {
        cardStroke = '#2563eb';
      }

      const gNode = nodesGroup
        .append('g')
        .attr('transform', `translate(${x}, ${y})`)
        .attr('role', 'button')
        .attr('tabindex', 0)
        .style('cursor', 'pointer')
        .on('click', (event: MouseEvent) => {
          event.stopPropagation();
          setSelectedNodeId(node.id);
        })
        .on('mouseenter', function () {
          d3.select(this).select('.node-card-frame').attr('stroke-width', 2.6);
        })
        .on('mouseleave', function () {
          d3.select(this)
            .select('.node-card-frame')
            .attr('stroke-width', isSelected ? 2.6 : 1.5);
        });

      // Selection halo
      if (isSelected) {
        gNode
          .append('rect')
          .attr('x', -4)
          .attr('y', -4)
          .attr('width', w + 8)
          .attr('height', h + 8)
          .attr('rx', 13)
          .attr('fill', 'none')
          .attr('stroke', '#3b82f6')
          .attr('stroke-width', 2)
          .attr('stroke-dasharray', '4,3');
      }

      // Card main rect
      gNode
        .append('rect')
        .attr('class', 'node-card-frame')
        .attr('width', w)
        .attr('height', h)
        .attr('rx', 10)
        .attr('fill', cardFill)
        .attr('stroke', cardStroke)
        .attr('stroke-width', isSelected ? 2.6 : 1.5);

      // Top thin accent bar inside header
      gNode
        .append('rect')
        .attr('x', 0)
        .attr('y', 0)
        .attr('width', w)
        .attr('height', 6)
        .attr('rx', 3)
        .attr('fill', accentBarFill);

      // Header metadata row
      const badgeLabel =
        node.kind === 'start'
          ? 'FEEDSTOCKS'
          : node.kind === 'target'
          ? `STEP ${node.stepNumber} · TARGET`
          : `STEP ${node.stepNumber}`;

      gNode
        .append('text')
        .attr('x', 12)
        .attr('y', 24)
        .attr('fill', accentBarFill)
        .attr('font-size', '9.5px')
        .attr('font-weight', '700')
        .attr('letter-spacing', '0.04em')
        .text(badgeLabel);

      if (node.yieldLabel) {
        gNode
          .append('text')
          .attr('x', w - 12)
          .attr('y', 24)
          .attr('text-anchor', 'end')
          .attr('fill', '#047857')
          .attr('font-size', '10px')
          .attr('font-weight', '700')
          .text(`Yield ${node.yieldLabel}`);
      } else if (node.kind === 'start') {
        gNode
          .append('text')
          .attr('x', w - 12)
          .attr('y', 24)
          .attr('text-anchor', 'end')
          .attr('fill', '#64748b')
          .attr('font-size', '9px')
          .attr('font-weight', '600')
          .text(`${startingMaterials.length} inputs`);
      }

      // Title
      gNode
        .append('text')
        .attr('x', 12)
        .attr('y', 43)
        .attr('fill', '#0f172a')
        .attr('font-size', '11.5px')
        .attr('font-weight', '700')
        .text(truncateLabel(node.title, orientation === 'horizontal' ? 28 : 40));

      // Intermediate / Product name
      gNode
        .append('text')
        .attr('x', 12)
        .attr('y', 60)
        .attr('fill', '#334155')
        .attr('font-size', '10px')
        .attr('font-weight', '600')
        .text(
          truncateLabel(
            node.kind === 'start' ? node.subtitle : `→ ${node.subtitle}`,
            orientation === 'horizontal' ? 32 : 44
          )
        );

      // Divider
      gNode
        .append('line')
        .attr('x1', 12)
        .attr('y1', 70)
        .attr('x2', w - 12)
        .attr('y2', 70)
        .attr('stroke', '#e2e8f0')
        .attr('stroke-width', 1);

      if (node.kind === 'start') {
        gNode
          .append('text')
          .attr('x', 12)
          .attr('y', 88)
          .attr('fill', '#64748b')
          .attr('font-size', '9.5px')
          .text('Click to inspect feedstock safety & prep');
      } else {
        gNode
          .append('text')
          .attr('x', 12)
          .attr('y', 86)
          .attr('fill', '#475569')
          .attr('font-size', '9px')
          .text(truncateLabel(node.conditionsShort || node.reagentsShort || '', orientation === 'horizontal' ? 34 : 46));

        if (orientation === 'horizontal') {
          // Hazard indicator + inspect prompt
          gNode
            .append('text')
            .attr('x', 12)
            .attr('y', 103)
            .attr('fill', hazardStyle.text)
            .attr('font-size', '9px')
            .attr('font-weight', '600')
            .text(`Hazard: ${node.hazardLevel || 'Moderate'}`);

          gNode
            .append('text')
            .attr('x', w - 12)
            .attr('y', 103)
            .attr('text-anchor', 'end')
            .attr('fill', '#2563eb')
            .attr('font-size', '9px')
            .attr('font-weight', '600')
            .text('Inspect →');
        }
      }
    });
  }, [layoutGeometry, orientation, selectedNodeId, compoundName, formula, overallYield, estimatedDifficulty, enrichedSteps.length, startingMaterials.length]);

  const handleZoomIn = () => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current).transition().duration(220).call(zoomBehaviorRef.current.scaleBy, 1.25);
  };

  const handleZoomOut = () => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current).transition().duration(220).call(zoomBehaviorRef.current.scaleBy, 0.8);
  };

  const handleResetZoom = () => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current).transition().duration(280).call(zoomBehaviorRef.current.transform, d3.zoomIdentity);
  };

  // Helper to build a clean standalone SVG string with identity zoom for high-res export
  const buildCleanExportSvgString = (): { svgString: string; width: number; height: number } | null => {
    if (!svgRef.current) return null;
    const { totalW, totalH } = layoutGeometry;
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
    clone.setAttribute('viewBox', `0 0 ${totalW} ${totalH}`);
    clone.setAttribute('width', String(totalW));
    clone.setAttribute('height', String(totalH));

    // Reset any active pan/zoom transform on the cloned group so full pathway exports intact
    const zoomLayer = clone.querySelector('.synth-zoom-layer');
    if (zoomLayer) {
      zoomLayer.removeAttribute('transform');
    }

    const serializer = new XMLSerializer();
    const rawSvg = serializer.serializeToString(clone);
    const svgString = rawSvg.startsWith('<?xml')
      ? rawSvg
      : `<?xml version="1.0" encoding="UTF-8"?>\n${rawSvg}`;

    return { svgString, width: totalW, height: totalH };
  };

  const handleExportSvg = () => {
    const built = buildCleanExportSvgString();
    if (!built) return;
    const blob = new Blob([built.svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${compoundName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_synthesis_flowchart.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setExportStatus('SVG downloaded for study materials');
    setTimeout(() => setExportStatus(null), 2600);
  };

  const handleExportHighResPdf = async () => {
    const built = buildCleanExportSvgString();
    if (!built) return;
    setIsExportingPdf(true);

    try {
      const { svgString, width, height } = built;
      const scale = 3; // 3x high-resolution DPI rasterization
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);

      const imgDataUrl = await new Promise<string>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = width * scale;
          canvas.height = height * scale;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(svgUrl);
            reject(new Error('Canvas 2D context unavailable'));
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.scale(scale, scale);
          ctx.drawImage(img, 0, 0, width, height);
          URL.revokeObjectURL(svgUrl);
          resolve(canvas.toDataURL('image/png', 1.0));
        };
        img.onerror = (err) => {
          URL.revokeObjectURL(svgUrl);
          reject(err);
        };
        img.src = svgUrl;
      });

      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const margin = 14;

      // Page 1: High-Res Synthesis Flowchart Study Sheet
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageW, 22, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text(`Chemical Synthesis Flowchart: ${compoundName}`, margin, 11);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(148, 163, 184);
      const subMeta = [
        formula ? `Formula: ${formula}` : null,
        estimatedDifficulty ? `Complexity: ${estimatedDifficulty}` : null,
        overallYield ? `Overall Yield: ${overallYield}` : null,
        `${enrichedSteps.length} Reaction Steps`,
      ]
        .filter(Boolean)
        .join('  |  ');
      doc.text(subMeta, margin, 17);

      // Fit high-res PNG proportionally inside printable area
      const maxDiagramW = pageW - margin * 2;
      const maxDiagramH = pageH - 58;
      const aspect = width / height;
      let renderW = maxDiagramW;
      let renderH = renderW / aspect;
      if (renderH > maxDiagramH) {
        renderH = maxDiagramH;
        renderW = renderH * aspect;
      }
      const xOffset = (pageW - renderW) / 2;
      const yOffset = 28;

      doc.setDrawColor(226, 232, 240);
      doc.rect(xOffset - 1, yOffset - 1, renderW + 2, renderH + 2);
      doc.addImage(imgDataUrl, 'PNG', xOffset, yOffset, renderW, renderH, undefined, 'FAST');

      // Starting materials & SMILES footer box
      const footerY = Math.max(yOffset + renderH + 7, pageH - 25);
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text(`Starting Feedstocks: ${startingMaterials.join(', ') || 'Commercially available precursors'}`, margin, footerY);
      if (smiles) {
        doc.setFont('courier', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text(`SMILES: ${smiles.slice(0, 110)}`, margin, footerY + 5);
      }

      // Page 2: Step-by-Step Reagents, Reaction Conditions & Safety Reference Sheet
      doc.addPage();
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageW, 18, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(`${compoundName} — Reagents, Reaction Conditions & Lab Safety Guide`, margin, 12);

      let cursorY = 26;
      enrichedSteps.forEach((step) => {
        if (cursorY > pageH - 36) {
          doc.addPage();
          cursorY = 18;
        }

        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(203, 213, 225);
        doc.roundedRect(margin, cursorY, pageW - margin * 2, 30, 2, 2, 'FD');

        doc.setTextColor(2, 132, 199);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.text(
          `Step ${step.stepNumber}: ${step.reactionType}${step.yieldEstimate ? `  (Yield: ${step.yieldEstimate})` : ''}`,
          margin + 4,
          cursorY + 6
        );

        doc.setTextColor(190, 18, 60);
        doc.setFontSize(8.5);
        doc.text(`Hazard: ${step.hazardLevel || 'Moderate'}`, pageW - margin - 4, cursorY + 6, {
          align: 'right',
        });

        doc.setTextColor(30, 41, 59);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        const line1 = doc.splitTextToSize(
          `Reagents & Solvent: ${step.reagents}${step.solvent ? ` | Solvent: ${step.solvent}` : ''}`,
          pageW - margin * 2 - 8
        );
        doc.text(line1[0] || '', margin + 4, cursorY + 12);

        const line2 = doc.splitTextToSize(
          `Conditions: ${step.reactionConditions || `${step.temperature || ''} ${step.duration || ''}`}`,
          pageW - margin * 2 - 8
        );
        doc.text(line2[0] || '', margin + 4, cursorY + 17.5);

        const safetyLine = doc.splitTextToSize(
          `Safety Precautions: ${(step.safetyPrecautions || []).join(' • ')}`,
          pageW - margin * 2 - 8
        );
        doc.setTextColor(124, 45, 18);
        doc.text(safetyLine.slice(0, 2), margin + 4, cursorY + 23);

        cursorY += 34;
      });

      doc.save(`${compoundName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_synthesis_study_guide.pdf`);
      setExportStatus('High-resolution PDF study guide exported');
      setTimeout(() => setExportStatus(null), 2800);
    } catch (err) {
      console.error('Failed to export high-res PDF:', err);
      setExportStatus('PDF export failed — try SVG export');
      setTimeout(() => setExportStatus(null), 3000);
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Step-to-step navigation inside inspector
  const currentSelectedIdx = selectedNode ? nodesData.findIndex((n) => n.id === selectedNode.id) : -1;
  const handleSelectPrev = () => {
    if (currentSelectedIdx > 0) setSelectedNodeId(nodesData[currentSelectedIdx - 1].id);
  };
  const handleSelectNext = () => {
    if (currentSelectedIdx >= 0 && currentSelectedIdx < nodesData.length - 1) {
      setSelectedNodeId(nodesData[currentSelectedIdx + 1].id);
    }
  };

  // Render inspector content (shared between docked sidebar and expanded modal)
  const renderInspectorBody = (node: FlowchartNodeData) => {
    if (node.kind === 'start') {
      return (
        <div className="space-y-4 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Commercially Available Feedstocks
            </span>
            <ul className="space-y-1.5">
              {startingMaterials.map((mat, i) => (
                <li key={i} className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{mat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              General Pre-Synthesis Laboratory Safety
            </span>
            <ul className="space-y-1.5 text-amber-950 dark:text-amber-200 leading-relaxed">
              {(generalLabSafety && generalLabSafety.length > 0
                ? generalLabSafety
                : [
                    'Inspect reagent grade, moisture content (Karl Fischer for anhydrous runs), and certificate of analysis prior to charging.',
                    'Verify fume hood face velocity (>100 fpm) and prepare appropriate quench baths before starting.',
                  ]
              ).map((tip, i) => (
                <li key={i} className="flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      );
    }

    const step = node.step;
    if (!step) return null;

    const hazard = step.hazardLevel || 'Moderate';
    const hazardBadgeClass =
      hazard === 'Pyrophoric/Cryogenic'
        ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-800'
        : hazard === 'High'
        ? 'bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950/70 dark:text-orange-200 dark:border-orange-800'
        : hazard === 'Low'
        ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800'
        : 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800';

    return (
      <div className="space-y-4 text-xs">
        {/* Step Overview Banner */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono font-bold text-sky-700 dark:text-sky-300">
              Step {step.stepNumber} · {node.kind === 'target' ? 'Final API Target' : 'Intermediate'}
            </span>
            {step.yieldEstimate && (
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                Estimated Yield: {step.yieldEstimate}
              </span>
            )}
          </div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
            {step.reactionType}
          </h4>
          {step.intermediateName && (
            <p className="text-slate-600 dark:text-slate-300">
              <strong className="text-slate-800 dark:text-slate-200">Product Formed:</strong>{' '}
              {step.intermediateName}
            </p>
          )}
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{step.description}</p>
        </div>

        {/* Specific Reagents & Solvents */}
        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
          <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
            <FlaskConical className="w-3.5 h-3.5 text-sky-600" />
            <span>Specific Reagents & Catalyst</span>
          </div>
          <div className="font-mono text-xs text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-800/70 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700">
            {step.reagents}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70">
              <span className="text-[10px] font-semibold uppercase text-slate-400 block">Solvent Medium</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{step.solvent || 'Anhydrous Medium'}</span>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70">
              <span className="text-[10px] font-semibold uppercase text-slate-400 block">Catalyst / Promoter</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{step.catalyst || 'Included in reagents'}</span>
            </div>
          </div>
        </div>

        {/* Reaction Conditions */}
        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2.5">
          <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
            <Thermometer className="w-3.5 h-3.5 text-indigo-600" />
            <span>Reaction Conditions & Workup</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70">
              <span className="text-[10px] font-semibold uppercase text-slate-400 block">Temperature</span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {step.temperature || 'Ambient'}
              </span>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70">
              <span className="text-[10px] font-semibold uppercase text-slate-400 block">Duration</span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {step.duration || '2–6 h'}
              </span>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70">
              <span className="text-[10px] font-semibold uppercase text-slate-400 block">Atmosphere</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {step.atmosphere || 'N2 Inert'}
              </span>
            </div>
          </div>

          {step.reactionConditions && (
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong className="text-slate-800 dark:text-slate-200">Protocol:</strong> {step.reactionConditions}
            </p>
          )}
          {step.workupAndPurification && (
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong className="text-slate-800 dark:text-slate-200">Workup & Purification:</strong>{' '}
              {step.workupAndPurification}
            </p>
          )}
          {step.mechanismSummary && (
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
              <strong className="text-slate-700 dark:text-slate-300">Mechanism Note:</strong>{' '}
              {step.mechanismSummary}
            </p>
          )}
        </div>

        {/* Safety Precautions & PPE */}
        <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/80 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold text-rose-900 dark:text-rose-200 uppercase tracking-wider text-[11px]">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span>Safety Precautions & PPE</span>
            </div>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${hazardBadgeClass}`}>
              {hazard === 'Pyrophoric/Cryogenic' ? 'Pyrophoric / Cryogenic' : `${hazard} Hazard`}
            </span>
          </div>

          <ul className="space-y-1.5 text-rose-950 dark:text-rose-200 leading-relaxed">
            {(step.safetyPrecautions || []).map((prec, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <Flame className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <span>{prec}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  };

  return (
    <div
      id="d3-chemical-synthesis-flowchart"
      className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden ${className}`}
    >
      {/* Top Toolbar */}
      <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-sky-700 dark:text-sky-400">D3 Chemical Synthesis Flowchart</span>
            {formula && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{formula}</span>
              </>
            )}
            {overallYield && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {overallYield}
                </span>
              </>
            )}
          </div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
            {compoundName} — Interactive Multi-Step Synthesis Pathway
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Orientation Switch */}
          <button
            type="button"
            onClick={() => setOrientation((prev) => (prev === 'horizontal' ? 'vertical' : 'horizontal'))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition whitespace-nowrap shrink-0 cursor-pointer"
            title="Switch flowchart layout orientation"
          >
            {orientation === 'horizontal' ? (
              <>
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>Vertical</span>
              </>
            ) : (
              <>
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Horizontal</span>
              </>
            )}
          </button>

          {/* Zoom Controls */}
          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
            <button
              type="button"
              onClick={handleZoomOut}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Zoom Out"
              aria-label="Zoom out flowchart"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetZoom}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition border-x border-slate-200 dark:border-slate-700 cursor-pointer"
              title="Reset Zoom"
              aria-label="Reset flowchart zoom"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Zoom In"
              aria-label="Zoom in flowchart"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Optional AI Route Regeneration */}
          {onGenerateAIRoute && (
            <button
              type="button"
              onClick={onGenerateAIRoute}
              disabled={isGeneratingAIRoute}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isGeneratingAIRoute ? 'Synthesizing…' : 'AI Synthesis Route'}</span>
            </button>
          )}

          {/* Export High-Resolution SVG */}
          <button
            type="button"
            onClick={handleExportSvg}
            disabled={enrichedSteps.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition whitespace-nowrap shrink-0 cursor-pointer"
            title="Download crisp vector SVG image for study materials"
          >
            <ImageIcon className="w-3.5 h-3.5 text-sky-600" />
            <span>Export SVG</span>
          </button>

          {/* Export High-Resolution PDF */}
          <button
            type="button"
            onClick={handleExportHighResPdf}
            disabled={enrichedSteps.length === 0 || isExportingPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white transition whitespace-nowrap shrink-0 cursor-pointer"
            title="Download high-resolution 300-DPI PDF diagram & safety sheet"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExportingPdf ? 'Rendering PDF…' : 'Export High-Res PDF'}</span>
          </button>
        </div>
      </div>

      {/* Export Status Notification Bar */}
      {exportStatus && (
        <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-950/50 border-b border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            {exportStatus}
          </span>
        </div>
      )}

      {/* Main Content Area: D3 Flowchart Canvas + Docked Expandable Inspector Sidebar */}
      <div className="flex flex-col lg:flex-row">
        {/* Interactive D3 SVG Viewport */}
        <div
          className={`flex-1 bg-white relative overflow-hidden ${
            orientation === 'horizontal' ? 'min-h-[300px] h-[340px]' : 'min-h-[420px] h-[480px]'
          }`}
          onClick={() => setSelectedNodeId(null)}
        >
          {enrichedSteps.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-3">
              <Beaker className="w-10 h-10 text-slate-400" />
              <p className="text-sm font-semibold text-slate-700">
                No synthesis steps loaded for {compoundName} yet.
              </p>
              {onGenerateAIRoute && (
                <button
                  type="button"
                  onClick={onGenerateAIRoute}
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500 transition"
                >
                  Generate Chemical Synthesis Route with AI
                </button>
              )}
            </div>
          ) : (
            <svg ref={svgRef} className="w-full h-full select-none cursor-grab active:cursor-grabbing" />
          )}

          {/* Quick Bottom Hint Strip */}
          {enrichedSteps.length > 0 && (
            <div className="px-4 py-2 bg-slate-50/95 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
              <span>
                Click any node to inspect reagents, conditions & safety precautions. Drag to pan, scroll to zoom.
              </span>
              {!selectedNode && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedNodeId(nodesData[1]?.id || nodesData[0]?.id || null);
                  }}
                  className="text-sky-700 font-semibold hover:underline cursor-pointer"
                >
                  Inspect Step 1 →
                </button>
              )}
            </div>
          )}
        </div>

        {/* Expandable Right Sidebar Node Inspector */}
        {selectedNode && !inspectorExpanded && (
          <aside className="w-full lg:w-[400px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col max-h-[540px]">
            <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400 block">
                  Step Node Inspector
                </span>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {selectedNode.title}
                </h4>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setInspectorExpanded(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 transition cursor-pointer"
                  title="Expand into full modal dialog"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>Expand</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                  aria-label="Close step inspector"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">{renderInspectorBody(selectedNode)}</div>

            <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={handleSelectPrev}
                disabled={currentSelectedIdx <= 0}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                Node {currentSelectedIdx + 1} / {nodesData.length}
              </span>
              <button
                type="button"
                onClick={handleSelectNext}
                disabled={currentSelectedIdx >= nodesData.length - 1}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 transition cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </aside>
        )}
      </div>

      {/* Expanded Full-Detail Modal View */}
      {selectedNode && inspectorExpanded && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setInspectorExpanded(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400 block">
                  {compoundName} · Synthesis Node Dossier
                </span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                  {selectedNode.title}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setInspectorExpanded(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 transition cursor-pointer"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Dock Sidebar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInspectorExpanded(false);
                    setSelectedNodeId(null);
                  }}
                  className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">{renderInspectorBody(selectedNode)}</div>

            <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={handleSelectPrev}
                disabled={currentSelectedIdx <= 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 disabled:opacity-40 transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Previous Step</span>
              </button>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                Node {currentSelectedIdx + 1} of {nodesData.length}
              </span>
              <button
                type="button"
                onClick={handleSelectNext}
                disabled={currentSelectedIdx >= nodesData.length - 1}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 disabled:opacity-40 transition cursor-pointer"
              >
                <span>Next Step</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
