import React, { useMemo, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Download,
  Code2,
  Check,
  AlertTriangle,
  ShieldCheck,
  Atom,
  Search,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  PharmacyNoteDiagram,
  PharmacyDiagramNode,
  PharmacyDiagramEdge,
  ChemicalMoleculeEmbed,
} from '../../types/pharmacyNotesTypes';
import { ChemicalStructureViewer } from '../compounds/ChemicalStructureViewer';
import { PharmacyNotesService } from '../../services/pharmacyNotesService';

interface ParsedGraph {
  nodes: PharmacyDiagramNode[];
  edges: PharmacyDiagramEdge[];
}

function parseMermaidFallback(syntax: string): ParsedGraph {
  const nodeMap = new Map<string, PharmacyDiagramNode>();
  const edges: PharmacyDiagramEdge[] = [];

  const cleanLabel = (raw: string): { id: string; label: string } => {
    const trimmed = raw.trim();
    const bracketMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\s*[\[({"]+([^\]})"]+)[\]})"]+/);
    if (bracketMatch) {
      return { id: bracketMatch[1], label: bracketMatch[2].trim() };
    }
    const idOnly = trimmed.replace(/[^A-Za-z0-9_.-]/g, '') || `N_${nodeMap.size + 1}`;
    return { id: idOnly, label: trimmed };
  };

  const lines = String(syntax || '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('flowchart') && !l.startsWith('graph') && !l.startsWith('%%'));

  for (const line of lines) {
    const edgeMatch = line.match(/^(.+?)\s*--?>\|?([^|]*)\|?\s*(.+)$/);
    if (edgeMatch) {
      const fromNode = cleanLabel(edgeMatch[1]);
      const toNode = cleanLabel(edgeMatch[3]);
      if (!nodeMap.has(fromNode.id)) nodeMap.set(fromNode.id, { id: fromNode.id, label: fromNode.label });
      if (!nodeMap.has(toNode.id)) nodeMap.set(toNode.id, { id: toNode.id, label: toNode.label });
      edges.push({
        from: fromNode.id,
        to: toNode.id,
        label: edgeMatch[2]?.trim() || undefined,
      });
    }
  }

  return { nodes: Array.from(nodeMap.values()), edges };
}

interface MermaidDiagramViewerProps {
  diagram: PharmacyNoteDiagram;
  onUpdateDiagram?: (updated: PharmacyNoteDiagram) => void;
  onDeleteDiagram?: (id: string) => void;
}

export const MermaidDiagramViewer: React.FC<MermaidDiagramViewerProps> = ({
  diagram,
  onUpdateDiagram,
  onDeleteDiagram,
}) => {
  const [zoom, setZoom] = useState(1);
  const [showCode, setShowCode] = useState(false);
  const [draftCode, setDraftCode] = useState(diagram.mermaidSyntax || '');

  const graph = useMemo<ParsedGraph>(() => {
    if (Array.isArray(diagram.nodes) && diagram.nodes.length > 0) {
      return { nodes: diagram.nodes, edges: diagram.edges || [] };
    }
    return parseMermaidFallback(draftCode || diagram.mermaidSyntax);
  }, [diagram.nodes, diagram.edges, diagram.mermaidSyntax, draftCode]);

  // Topological / layered hierarchical layout
  const layout = useMemo(() => {
    const nodes = graph.nodes;
    const edges = graph.edges;
    const inDegree = new Map<string, number>();
    const adj = new Map<string, string[]>();
    nodes.forEach((n) => {
      inDegree.set(n.id, 0);
      adj.set(n.id, []);
    });
    edges.forEach((e) => {
      if (adj.has(e.from) && inDegree.has(e.to)) {
        adj.get(e.from)!.push(e.to);
        inDegree.set(e.to, (inDegree.get(e.to) || 0) + 1);
      }
    });

    const layerOf = new Map<string, number>();
    const queue: string[] = [];
    nodes.forEach((n) => {
      if ((inDegree.get(n.id) || 0) === 0) {
        layerOf.set(n.id, 0);
        queue.push(n.id);
      }
    });

    let safety = 0;
    while (queue.length > 0 && safety < 200) {
      safety++;
      const cur = queue.shift()!;
      const curLayer = layerOf.get(cur) || 0;
      for (const next of adj.get(cur) || []) {
        const nextLayer = Math.max(layerOf.get(next) || 0, curLayer + 1);
        layerOf.set(next, nextLayer);
        queue.push(next);
      }
    }

    // Fallback linear layers for cyclic/disconnected nodes
    nodes.forEach((n, idx) => {
      if (!layerOf.has(n.id)) layerOf.set(n.id, Math.floor(idx / 2));
    });

    const layers: PharmacyDiagramNode[][] = [];
    nodes.forEach((n) => {
      const l = layerOf.get(n.id) || 0;
      if (!layers[l]) layers[l] = [];
      layers[l].push(n);
    });

    const boxW = 210;
    const boxH = 62;
    const colGap = 40;
    const rowGap = 64;
    const maxCols = Math.max(1, ...layers.map((l) => l?.length || 0));
    const width = Math.max(620, maxCols * (boxW + colGap) + 60);
    const height = Math.max(240, layers.length * (boxH + rowGap) + 40);

    const coords = new Map<string, { x: number; y: number; node: PharmacyDiagramNode }>();
    layers.forEach((layerNodes, rowIdx) => {
      if (!layerNodes) return;
      const totalRowWidth = layerNodes.length * boxW + (layerNodes.length - 1) * colGap;
      const startX = (width - totalRowWidth) / 2;
      const y = 26 + rowIdx * (boxH + rowGap);
      layerNodes.forEach((node, colIdx) => {
        coords.set(node.id, { x: startX + colIdx * (boxW + colGap), y, node });
      });
    });

    return { coords, width, height, boxW, boxH };
  }, [graph]);

  const handleSaveSyntax = () => {
    const reparsed = parseMermaidFallback(draftCode);
    onUpdateDiagram?.({
      ...diagram,
      mermaidSyntax: draftCode,
      nodes: reparsed.nodes.length > 0 ? reparsed.nodes : diagram.nodes,
      edges: reparsed.edges.length > 0 ? reparsed.edges : diagram.edges,
    });
    setShowCode(false);
  };

  const handleDownloadSvg = () => {
    const el = document.getElementById(`diagram-svg-${diagram.id}`);
    if (!el) return;
    const serializer = new XMLSerializer();
    const svgBlob = new Blob([serializer.serializeToString(el)], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(diagram.title || 'diagram').replace(/[^a-z0-9]/gi, '_').toLowerCase()}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
      {/* Header */}
      <div className="px-4 py-3 bg-slate-950/70 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono font-bold text-teal-300 bg-teal-500/10 border border-teal-500/30 px-2 py-0.5 rounded">
              {diagram.figureNumber || 'Figure'} • {diagram.diagramType}
            </span>
            {diagram.isValidatedStructure ? (
              <span className="text-[11px] font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                Validated Structure ({diagram.validationSource || 'PubChem'})
              </span>
            ) : (
              <span className="text-[11px] font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                Conceptual Illustration
              </span>
            )}
          </div>
          <h4 className="text-sm font-bold text-white mt-1.5">{diagram.title}</h4>
          {diagram.caption && <p className="text-xs text-slate-400 mt-0.5">{diagram.caption}</p>}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
            title="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono text-slate-400 w-10 text-center tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.75, Number((z + 0.15).toFixed(2))))}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
            title="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
            title="Reset zoom"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowCode(!showCode)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 border ${
              showCode
                ? 'bg-teal-500/20 border-teal-500/40 text-teal-300'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            Mermaid
          </button>
          <button
            type="button"
            onClick={handleDownloadSvg}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            SVG
          </button>
          {onDeleteDiagram && (
            <button
              type="button"
              onClick={() => onDeleteDiagram(diagram.id)}
              className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/60 border border-rose-800/50 text-rose-300"
              title="Remove diagram"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Interactive SVG Canvas */}
      <div className="p-4 bg-slate-950/50 overflow-auto max-h-[520px]">
        {graph.nodes.length === 0 ? (
          <pre className="text-xs font-mono text-slate-300 bg-slate-950 p-4 rounded-xl border border-slate-800 whitespace-pre-wrap">
            {diagram.mermaidSyntax}
          </pre>
        ) : (
          <div
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
              width: layout.width,
            }}
          >
            <svg
              id={`diagram-svg-${diagram.id}`}
              width={layout.width}
              height={layout.height}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              xmlns="http://www.w3.org/2000/svg"
              className="mx-auto"
            >
              <defs>
                <marker
                  id={`arrow-${diagram.id}`}
                  markerWidth="8"
                  markerHeight="8"
                  refX="7"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,0 L8,4 L0,8 Z" fill="#2dd4bf" />
                </marker>
              </defs>

              {/* Edges */}
              {graph.edges.map((edge, idx) => {
                const src = layout.coords.get(edge.from);
                const dst = layout.coords.get(edge.to);
                if (!src || !dst) return null;
                const x1 = src.x + layout.boxW / 2;
                const y1 = src.y + layout.boxH;
                const x2 = dst.x + layout.boxW / 2;
                const y2 = dst.y - 4;
                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2;
                return (
                  <g key={`${edge.from}-${edge.to}-${idx}`}>
                    <path
                      d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                      fill="none"
                      stroke="#2dd4bf"
                      strokeWidth="1.8"
                      markerEnd={`url(#arrow-${diagram.id})`}
                    />
                    {edge.label && (
                      <g>
                        <rect
                          x={midX - Math.min(80, edge.label.length * 3.4 + 8)}
                          y={midY - 10}
                          width={Math.min(160, edge.label.length * 6.8 + 16)}
                          height="18"
                          rx="4"
                          fill="#0f172a"
                          stroke="#334155"
                        />
                        <text
                          x={midX}
                          y={midY + 3}
                          textAnchor="middle"
                          fill="#99f6e4"
                          fontSize="10"
                          fontFamily="sans-serif"
                        >
                          {edge.label.slice(0, 24)}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Nodes */}
              {Array.from(layout.coords.values()).map(({ x, y, node }) => (
                <g key={node.id}>
                  <rect
                    x={x}
                    y={y}
                    width={layout.boxW}
                    height={layout.boxH}
                    rx="10"
                    fill="#1e293b"
                    stroke="#0d9488"
                    strokeWidth="1.5"
                  />
                  <text
                    x={x + layout.boxW / 2}
                    y={y + (node.sublabel ? 24 : 34)}
                    textAnchor="middle"
                    fill="#f8fafc"
                    fontSize="12"
                    fontWeight="600"
                    fontFamily="sans-serif"
                  >
                    {node.label.length > 26 ? `${node.label.slice(0, 24)}…` : node.label}
                  </text>
                  {node.sublabel && (
                    <text
                      x={x + layout.boxW / 2}
                      y={y + 44}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="10"
                      fontFamily="sans-serif"
                    >
                      {node.sublabel.length > 30 ? `${node.sublabel.slice(0, 28)}…` : node.sublabel}
                    </text>
                  )}
                </g>
              ))}
            </svg>
          </div>
        )}
      </div>

      {/* Editable Mermaid Syntax Panel */}
      {showCode && (
        <div className="p-4 border-t border-slate-800 bg-slate-950 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">
              Editable Mermaid Flowchart Syntax
            </span>
            {onUpdateDiagram && (
              <button
                type="button"
                onClick={handleSaveSyntax}
                className="px-3 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                Apply & Save Diagram
              </button>
            )}
          </div>
          <textarea
            value={draftCode}
            onChange={(e) => setDraftCode(e.target.value)}
            rows={6}
            className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-xs font-mono text-teal-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>
      )}

      {diagram.disclaimer && (
        <div className="px-4 py-2 bg-slate-950/80 border-t border-slate-800 text-[11px] text-slate-400">
          {diagram.disclaimer}
        </div>
      )}
    </div>
  );
};

interface ChemicalStructuresGridProps {
  structures: ChemicalMoleculeEmbed[];
  onAddStructure?: (mol: ChemicalMoleculeEmbed) => void;
  onRemoveStructure?: (name: string) => void;
  onOpenCompoundDb?: (compoundName: string) => void;
}

export const ChemicalStructuresGrid: React.FC<ChemicalStructuresGridProps> = ({
  structures,
  onAddStructure,
  onRemoveStructure,
  onOpenCompoundDb,
}) => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await PharmacyNotesService.lookupPubChem(query.trim());
      if (!res.found || !res.compound) {
        setErrorMsg(`No validated PubChem record found for "${query.trim()}".`);
      } else {
        onAddStructure?.(res.compound);
        setQuery('');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'PubChem lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {onAddStructure && (
        <form
          onSubmit={handleLookup}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search validated PubChem structure (e.g., Atropine, Metformin, Omeprazole)..."
              className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            Verify & Embed Structure
          </button>
        </form>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/60 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {structures.length === 0 ? (
        <div className="p-8 rounded-2xl border border-dashed border-slate-800 text-center text-xs text-slate-400">
          <Atom className="w-8 h-8 mx-auto text-slate-500 mb-2" />
          No chemical structures attached yet. Use the PubChem verifier above to embed validated 2D structures.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {structures.map((mol, idx) => {
            const mw = mol.molecularWeight ? parseFloat(String(mol.molecularWeight)) : undefined;
            return (
              <div key={`${mol.name}-${idx}`} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h5 className="text-sm font-bold text-white">{mol.name}</h5>
                      {mol.isValidatedPubChem || mol.pubchemCid ? (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          PubChem CID {mol.pubchemCid || 'Verified'}
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          Conceptual Model — Unverified SMILES
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{mol.mechanismRole}</p>
                    {mol.iupacName && (
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate max-w-md" title={mol.iupacName}>
                        IUPAC: {mol.iupacName}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {onOpenCompoundDb && (
                      <button
                        type="button"
                        onClick={() => onOpenCompoundDb(mol.name)}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-teal-300 font-semibold"
                      >
                        Compound DB
                      </button>
                    )}
                    {onRemoveStructure && (
                      <button
                        type="button"
                        onClick={() => onRemoveStructure(mol.name)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-slate-400 hover:text-rose-300"
                        title="Remove structure"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <ChemicalStructureViewer
                  smiles={mol.smiles}
                  compoundName={mol.name}
                  molecularFormula={mol.formula}
                  molecularWeight={Number.isFinite(mw) ? mw : undefined}
                  compact={true}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
