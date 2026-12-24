import React, { useState, useEffect, useRef } from 'react';
import {
  RotateCcw,
  Maximize2,
  ZoomIn,
  ZoomOut,
  Eye,
  Layers,
  Sparkles,
  Download,
  Info,
  Dna,
} from 'lucide-react';
import { PDBStructureRef } from '../../types';

interface ProteinStructureViewerProps {
  pdbRef?: PDBStructureRef;
  proteinName?: string;
  onInitiateDocking?: (pdbId: string) => void;
}

export const ProteinStructureViewer: React.FC<ProteinStructureViewerProps> = ({
  pdbRef = {
    pdbId: '7VSI',
    title: 'Human SGLT2 in complex with Empagliflozin',
    resolution: '2.90 Å',
    method: 'Cryo-EM',
    organism: 'Homo sapiens',
    chains: ['A', 'B'],
    ligandBound: 'Empagliflozin',
    bindingSites: ['Glu99', 'Phe98', 'Gln457', 'His80', 'Trp291'],
    url: 'https://www.rcsb.org/structure/7VSI',
  },
  proteinName = 'Human SGLT2 (SLC5A2)',
  onInitiateDocking,
}) => {
  const [renderMode, setRenderMode] = useState<'ribbon' | 'sticks' | 'spheres' | 'surface'>('ribbon');
  const [colorScheme, setColorScheme] = useState<'chain' | 'secondary' | 'hydrophobicity' | 'pocket'>('pocket');
  const [rotationActive, setRotationActive] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [rotationAngle, setRotationAngle] = useState(0);
  const [elevationAngle, setElevationAngle] = useState(15);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [showPocketLabels, setShowPocketLabels] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Animation frame loop for continuous subtle rotation
  useEffect(() => {
    let animationFrameId: number;
    const animate = () => {
      if (rotationActive && !isDragging) {
        setRotationAngle((prev) => (prev + 0.4) % 360);
      }
      animationFrameId = requestAnimationFrame(animate);
    };
    animationFrameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrameId);
  }, [rotationActive, isDragging]);

  // Render 3D representation on HTML5 Canvas with mathematical projection
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    // Background gradient
    const bgGrad = ctx.createRadialGradient(width / 2, height / 2, 20, width / 2, height / 2, width / 1.8);
    bgGrad.addColorStop(0, '#0F172A');
    bgGrad.addColorStop(1, '#020617');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle background grid lines
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.2)';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const radY = (rotationAngle * Math.PI) / 180;
    const radX = (elevationAngle * Math.PI) / 180;

    // Generate pseudo-3D macromolecular backbone coordinates
    const pointsCount = 180;
    const helixSegments = 6;
    const points: Array<{ x: number; y: number; z: number; color: string; size: number; isPocket?: boolean; label?: string }> = [];

    for (let i = 0; i < pointsCount; i++) {
      const t = (i / pointsCount) * Math.PI * 2 * helixSegments;
      const r = 90 + Math.sin(i * 0.15) * 35;
      const h = ((i - pointsCount / 2) / pointsCount) * 260;

      // 3D coordinates in object space
      const rawX = Math.cos(t) * r + Math.sin(i * 0.08) * 25;
      const rawY = h + Math.cos(i * 0.12) * 20;
      const rawZ = Math.sin(t) * r;

      // Rotate Y (horizontal rotation)
      const x1 = rawX * Math.cos(radY) + rawZ * Math.sin(radY);
      const y1 = rawY;
      const z1 = -rawX * Math.sin(radY) + rawZ * Math.cos(radY);

      // Rotate X (vertical elevation)
      const x2 = x1;
      const y2 = y1 * Math.cos(radX) - z1 * Math.sin(radX);
      const z2 = y1 * Math.sin(radX) + z1 * Math.cos(radX);

      // Perspective projection
      const fov = 450;
      const scale = (fov / (fov + z2 + 250)) * zoomLevel;
      const projX = width / 2 + x2 * scale;
      const projY = height / 2 + y2 * scale;

      // Determine color scheme
      let col = '#38BDF8'; // Sky blue default
      const isPocketResidue = i > 75 && i < 105;
      let residueLabel = '';

      if (colorScheme === 'pocket' && isPocketResidue) {
        col = '#F43F5E'; // Rose for catalytic pocket
        if (i === 82) residueLabel = 'Glu99 (Na+)';
        if (i === 92) residueLabel = 'Gln457 (Glucose H-bond)';
        if (i === 98) residueLabel = 'Phe98 (Aromatic)';
      } else if (colorScheme === 'secondary') {
        col = i % 28 < 18 ? '#A855F7' : '#E2E8F0'; // Helix vs Loop
      } else if (colorScheme === 'hydrophobicity') {
        col = (i % 3 === 0) ? '#E11D48' : '#0284C7';
      } else if (colorScheme === 'chain') {
        col = i < pointsCount / 2 ? '#3B82F6' : '#10B981'; // Chain A vs B
      }

      points.push({
        x: projX,
        y: projY,
        z: z2,
        color: col,
        size: Math.max(1.8, (renderMode === 'spheres' ? 9 : renderMode === 'sticks' ? 4.5 : 3.2) * scale),
        isPocket: isPocketResidue,
        label: residueLabel,
      });
    }

    // Sort points by depth (Z-buffer painter's algorithm)
    const sortedPoints = [...points].sort((a, b) => b.z - a.z);

    // Draw backbone ribbon ribbons / connecting tubes
    if (renderMode === 'ribbon' || renderMode === 'sticks') {
      ctx.lineWidth = renderMode === 'ribbon' ? 4.5 * zoomLevel : 2 * zoomLevel;
      for (let i = 0; i < points.length - 1; i++) {
        const p1 = points[i];
        const p2 = points[i + 1];
        if (Math.abs(p1.x - p2.x) < 80 && Math.abs(p1.y - p2.y) < 80) {
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = p1.isPocket && colorScheme === 'pocket' ? 'rgba(244, 63, 94, 0.85)' : p1.color + 'aa';
          ctx.stroke();
        }
      }
    }

    // Draw atoms / spheres / surface contours
    sortedPoints.forEach((pt) => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();

      // Highlight pocket bound ligand in center
      if (pt.isPocket && colorScheme === 'pocket') {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Draw residue annotations if enabled
      if (showPocketLabels && pt.label && colorScheme === 'pocket') {
        ctx.font = '10px Inter, system-ui, sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(pt.label, pt.x + 8, pt.y - 4);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = '#F43F5E';
        ctx.fill();
      }
    });

    // Draw Co-Crystallized Ligand Core at active site
    const ligandX = width / 2 + Math.cos(radY) * 15 * zoomLevel;
    const ligandY = height / 2 + Math.sin(radX) * 12 * zoomLevel;
    ctx.beginPath();
    ctx.arc(ligandX, ligandY, 14 * zoomLevel, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(234, 179, 8, 0.4)';
    ctx.fill();
    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.font = 'bold 11px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#FDE047';
    ctx.fillText(`${pdbRef.ligandBound || 'Ligand'} Bound`, ligandX + 18, ligandY + 4);
  }, [rotationAngle, elevationAngle, zoomLevel, renderMode, colorScheme, showPocketLabels, pdbRef]);

  // Drag interaction handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    setRotationAngle((prev) => (prev + dx * 0.6) % 360);
    setElevationAngle((prev) => Math.max(-75, Math.min(75, prev - dy * 0.6)));
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleMouseUp = () => setIsDragging(false);

  return (
    <div className="bg-slate-950 rounded-2xl border border-slate-800 text-white overflow-hidden shadow-xl flex flex-col">
      {/* Top Controls Bar */}
      <div className="p-4 border-b border-slate-800/80 bg-slate-900/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 font-mono text-xs font-bold">
            {pdbRef.pdbId}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-white tracking-tight">{pdbRef.title}</span>
              <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 text-[10px] font-semibold border border-blue-500/30">
                {pdbRef.resolution} • {pdbRef.method}
              </span>
            </div>
            <span className="text-xs text-slate-400 block">{proteinName} ({pdbRef.organism})</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          {onInitiateDocking && (
            <button
              onClick={() => onInitiateDocking(pdbRef.pdbId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg shadow-md transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Dock Compound
            </button>
          )}
          <a
            href={pdbRef.url || `https://www.rcsb.org/structure/${pdbRef.pdbId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg border border-slate-700 transition"
          >
            RCSB PDB
          </a>
        </div>
      </div>

      {/* 3D Canvas Stage */}
      <div className="relative w-full h-[360px] sm:h-[440px] bg-slate-950 flex items-center justify-center select-none cursor-grab active:cursor-grabbing">
        <canvas
          ref={canvasRef}
          width={800}
          height={440}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className="w-full h-full object-contain"
        />

        {/* Overlay Floating Floating HUD Toolbars */}
        <div className="absolute top-3 left-3 bg-slate-900/85 backdrop-blur-md p-2 rounded-xl border border-slate-800 text-xs space-y-2">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Style</span>
            <div className="flex items-center gap-1">
              {(['ribbon', 'sticks', 'spheres', 'surface'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setRenderMode(mode)}
                  className={`px-2 py-1 rounded text-[11px] font-medium capitalize transition ${
                    renderMode === mode
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Color Scheme</span>
            <div className="flex items-center gap-1">
              {(['pocket', 'chain', 'secondary', 'hydrophobicity'] as const).map((scheme) => (
                <button
                  key={scheme}
                  onClick={() => setColorScheme(scheme)}
                  className={`px-2 py-1 rounded text-[11px] font-medium capitalize transition ${
                    colorScheme === scheme
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {scheme === 'pocket' ? 'Binding Pocket' : scheme}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Viewport Control Buttons Bottom Right */}
        <div className="absolute bottom-3 right-3 flex items-center gap-1.5 bg-slate-900/85 backdrop-blur-md p-1.5 rounded-xl border border-slate-800">
          <button
            onClick={() => setZoomLevel((z) => Math.min(2.5, z + 0.2))}
            title="Zoom In"
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={() => setZoomLevel((z) => Math.max(0.5, z - 0.2))}
            title="Zoom Out"
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={() => setRotationActive((r) => !r)}
            title={rotationActive ? 'Pause Auto-Rotation' : 'Start Auto-Rotation'}
            className={`p-1.5 rounded-lg transition ${
              rotationActive ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowPocketLabels((s) => !s)}
            title="Toggle Binding Site Labels"
            className={`p-1.5 rounded-lg transition ${
              showPocketLabels ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Binding Pocket & Structural Metrics Footer */}
      <div className="p-4 bg-slate-900/90 border-t border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div>
          <span className="text-[10px] text-slate-400 uppercase font-semibold block">Chains</span>
          <span className="font-semibold text-slate-200">{pdbRef.chains?.join(', ') || 'A, B'}</span>
        </div>
        <div>
          <span className="text-[10px] text-slate-400 uppercase font-semibold block">Bound Ligand</span>
          <span className="font-semibold text-amber-400">{pdbRef.ligandBound || 'None'}</span>
        </div>
        <div className="sm:col-span-2">
          <span className="text-[10px] text-slate-400 uppercase font-semibold block">Active Site Residues</span>
          <span className="font-mono text-slate-300 text-[11px]">
            {pdbRef.bindingSites?.join(' • ') || 'Glu99, Phe98, Gln457, His80, Trp291'}
          </span>
        </div>
      </div>
    </div>
  );
};
