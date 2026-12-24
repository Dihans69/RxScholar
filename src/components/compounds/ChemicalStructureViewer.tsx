import React, { useEffect, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  Download,
  Copy,
  Check,
  Maximize2,
  Atom,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
// @ts-ignore
import SmilesDrawer from 'smiles-drawer';

interface ChemicalStructureViewerProps {
  smiles: string;
  compoundName: string;
  molecularFormula?: string;
  molecularWeight?: number;
  inchi?: string;
  inchiKey?: string;
  className?: string;
  interactive?: boolean;
  compact?: boolean;
}

export const ChemicalStructureViewer: React.FC<ChemicalStructureViewerProps> = ({
  smiles,
  compoundName,
  molecularFormula,
  molecularWeight,
  inchi,
  inchiKey,
  className = '',
  interactive = true,
  compact = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0); // in degrees
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [renderError, setRenderError] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Render the SMILES onto the canvas
  useEffect(() => {
    if (!canvasRef.current || !smiles) return;

    setRenderError(false);
    const canvas = canvasRef.current;
    const width = compact ? 260 : 420;
    const height = compact ? 200 : 320;

    canvas.width = width;
    canvas.height = height;

    try {
      // Configuration for SmilesDrawer
      const options = {
        width: width,
        height: height,
        bondThickness: compact ? 1.4 : 1.8,
        bondLength: compact ? 14 : 18,
        shortBondLength: 0.85,
        bondSpacing: 0.18 * 16,
        atomVisualization: 'default',
        isomeric: true,
        padding: 24,
        compactDrawing: compact,
      };

      const drawer = new SmilesDrawer.Drawer(options);

      SmilesDrawer.parse(
        smiles,
        (tree: any) => {
          try {
            drawer.draw(tree, canvas, 'light');
          } catch (drawErr) {
            console.warn('SmilesDrawer draw error:', drawErr);
            setRenderError(true);
          }
        },
        (parseErr: any) => {
          console.warn('SmilesDrawer parse error:', parseErr);
          setRenderError(true);
        }
      );
    } catch (e) {
      console.warn('SmilesDrawer initialization error:', e);
      setRenderError(true);
    }
  }, [smiles, compact]);

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.2, 2.5));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.2, 0.6));
  const handleRotateCw = () => setRotation((prev) => (prev + 90) % 360);
  const handleRotateCcw = () => setRotation((prev) => (prev - 90 + 360) % 360);
  const handleReset = () => {
    setZoom(1);
    setRotation(0);
  };

  const handleCopy = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleDownloadImage = () => {
    if (!canvasRef.current) return;
    try {
      const dataUrl = canvasRef.current.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${compoundName.toLowerCase().replace(/[^a-z0-9]/g, '_')}_2D_structure.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (e) {
      console.error('Failed to export chemical structure image:', e);
    }
  };

  return (
    <div
      ref={containerRef}
      id={`structure-viewer-${compoundName.replace(/\s+/g, '-').toLowerCase()}`}
      className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs flex flex-col ${
        isFullscreen ? 'fixed inset-4 z-50 shadow-2xl flex flex-col justify-between' : ''
      } ${className}`}
    >
      {/* Top Header Controls */}
      <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold text-xs">
            <Atom className="w-3.5 h-3.5" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              2D Chemical Structure
            </span>
            {molecularFormula && (
              <span className="ml-2 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/60">
                {molecularFormula}
              </span>
            )}
          </div>
        </div>

        {interactive && (
          <div className="flex items-center gap-1">
            <button
              onClick={handleZoomIn}
              className="p-1 rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              title="Zoom In (+)"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={handleZoomOut}
              className="p-1 rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              title="Zoom Out (-)"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={handleRotateCw}
              className="p-1 rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              title="Rotate 90° Clockwise"
              aria-label="Rotate clockwise"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              onClick={handleReset}
              className="p-1 rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition text-[11px] font-medium"
              title="Reset View"
              aria-label="Reset zoom and rotation"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <div className="w-px h-4 bg-slate-300 dark:bg-slate-700 mx-1" />
            <button
              onClick={handleDownloadImage}
              className="p-1 rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              title="Download High-Res 2D Structure Image (PNG)"
              aria-label="Download image"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="p-1 rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              title={isFullscreen ? 'Exit Fullscreen' : 'Expand Structure'}
              aria-label="Toggle fullscreen"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Main Canvas Canvas Stage */}
      <div className="relative flex-1 min-h-[220px] flex items-center justify-center p-4 bg-white dark:bg-slate-900/60 overflow-hidden select-none">
        {/* Subtle grid pattern background */}
        <div className="absolute inset-0 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] dark:bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none opacity-60" />

        <div
          className="relative transition-transform duration-200 ease-out flex items-center justify-center"
          style={{
            transform: `scale(${zoom}) rotate(${rotation}deg)`,
          }}
        >
          <canvas
            ref={canvasRef}
            className="max-w-full h-auto bg-transparent filter dark:invert dark:hue-rotate-180 transition"
          />
        </div>

        {renderError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/90 dark:bg-slate-900/90 p-4 text-center">
            <Atom className="w-10 h-10 text-slate-400 mb-2 animate-pulse" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              2D Structure Model
            </p>
            <p className="text-[11px] font-mono text-slate-500 mt-1 max-w-xs break-all">
              {smiles}
            </p>
          </div>
        )}

        {/* Floating Quick Badges */}
        {molecularWeight && (
          <div className="absolute bottom-3 left-3 bg-white/90 dark:bg-slate-800/90 backdrop-blur-xs border border-slate-200 dark:border-slate-700 text-[10px] font-mono text-slate-600 dark:text-slate-400 px-2 py-1 rounded-md shadow-2xs">
            MW: <strong className="text-slate-800 dark:text-slate-200">{molecularWeight.toFixed(2)}</strong> g/mol
          </div>
        )}
      </div>

      {/* Chemical Identifiers & Copy Buttons Bar */}
      {interactive && (
        <div className="px-4 py-3 bg-slate-50/80 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-700/80 space-y-2 text-xs">
          {/* SMILES */}
          <div className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 shrink-0">
                SMILES:
              </span>
              <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 truncate select-all">
                {smiles}
              </span>
            </div>
            <button
              onClick={() => handleCopy(smiles, 'smiles')}
              className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1 transition shrink-0"
              title="Copy SMILES string to clipboard"
            >
              {copiedField === 'smiles' ? (
                <>
                  <Check className="w-3 h-3 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 text-slate-400" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          {/* InChIKey (if available) */}
          {inchiKey && (
            <div className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 shrink-0">
                  InChIKey:
                </span>
                <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 truncate select-all">
                  {inchiKey}
                </span>
              </div>
              <button
                onClick={() => handleCopy(inchiKey, 'inchikey')}
                className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1 transition shrink-0"
                title="Copy InChIKey to clipboard"
              >
                {copiedField === 'inchikey' ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 text-slate-400" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
