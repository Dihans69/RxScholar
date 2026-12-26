import React, { useEffect, useRef, useState } from 'react';
import { Box, Camera, Loader2, Maximize2, Ruler, Upload } from 'lucide-react';
import { DiscoveryAiClient } from '../../services/discoveryAiService';

interface Molecular3DLabViewProps {
  initialPdbId?: string;
  initialAlphaFoldId?: string;
}

export const Molecular3DLabView: React.FC<Molecular3DLabViewProps> = ({
  initialPdbId = '1M17',
  initialAlphaFoldId = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<any>(null);
  const selectedAtomsRef = useRef<any[]>([]);

  const [source, setSource] = useState<'rcsb' | 'alphafold'>(initialAlphaFoldId && !initialPdbId ? 'alphafold' : 'rcsb');
  const [identifier, setIdentifier] = useState(initialPdbId || initialAlphaFoldId || '1M17');
  const [rep, setRep] = useState<'cartoon' | 'stick' | 'sphere' | 'ballstick'>('cartoon');
  const [showSurface, setShowSurface] = useState(false);
  const [highlightResi, setHighlightResi] = useState('');
  const [measureMode, setMeasureMode] = useState(false);
  const [distanceText, setDistanceText] = useState<string | null>(null);
  const [structureKind, setStructureKind] = useState<'experimental' | 'predicted' | 'uploaded'>('experimental');
  const [loadedText, setLoadedText] = useState<{ content: string; format: 'pdb' | 'cif' | 'sdf'; label: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyRender = async (data: { content: string; format: 'pdb' | 'cif' | 'sdf' }) => {
    if (!containerRef.current) return;
    const $3Dmol = await import('3dmol');
    containerRef.current.innerHTML = '';
    const viewer = $3Dmol.createViewer(containerRef.current, { backgroundColor: '0x0f172a' });
    viewerRef.current = viewer;
    selectedAtomsRef.current = [];
    setDistanceText(null);

    viewer.addModel(data.content, data.format);
    if (rep === 'cartoon') {
      viewer.setStyle({}, { cartoon: { color: 'spectrum' } });
      viewer.setStyle({ hetflag: true }, { stick: { colorscheme: 'greenCarbon' } });
    } else if (rep === 'stick') {
      viewer.setStyle({}, { stick: { colorscheme: 'Jmol' } });
    } else if (rep === 'sphere') {
      viewer.setStyle({}, { sphere: { scale: 0.75, colorscheme: 'Jmol' } });
    } else {
      viewer.setStyle({}, { stick: { radius: 0.14 }, sphere: { scale: 0.25 } });
    }

    if (highlightResi.trim()) {
      const nums = highlightResi
        .split(/[\s,;]+/)
        .map((x) => Number(x))
        .filter((n) => Number.isFinite(n) && n > 0);
      if (nums.length > 0) {
        viewer.addStyle({ resi: nums }, { stick: { color: 'orange', radius: 0.25 } });
        viewer.addSurface($3Dmol.SurfaceType.VDW, { opacity: 0.45, color: '#f59e0b' }, { resi: nums });
      }
    }

    if (showSurface) {
      viewer.addSurface($3Dmol.SurfaceType.SAS, { opacity: 0.55, color: '#38bdf8' }, {});
    }

    if (measureMode) {
      viewer.setClickable({}, true, (atom: any) => {
        selectedAtomsRef.current.push(atom);
        viewer.addSphere({ center: { x: atom.x, y: atom.y, z: atom.z }, radius: 0.4, color: '#f43f5e' });
        if (selectedAtomsRef.current.length === 2) {
          const [a, b] = selectedAtomsRef.current;
          const dist = Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
          viewer.addLine({ start: a, end: b, color: '#f43f5e', dashed: true });
          setDistanceText(`${a.resn}${a.resi}:${a.atom} ↔ ${b.resn}${b.resi}:${b.atom} = ${dist.toFixed(2)} Å`);
          selectedAtomsRef.current = [];
        }
        viewer.render();
      });
    }

    viewer.zoomTo();
    viewer.render();
  };

  const handleLoadRemote = async () => {
    if (!identifier.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await DiscoveryAiClient.fetchStructure(source, identifier.trim(), 'pdb');
      setStructureKind(res.structureKind);
      const next = { content: res.content, format: res.format, label: `${source.toUpperCase()}: ${identifier.trim().toUpperCase()}` };
      setLoadedText(next);
    } catch (e: any) {
      setError(e?.message || 'Failed to load 3D structure.');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadFile = async (file?: File | null) => {
    if (!file) return;
    const text = await file.text();
    const ext = file.name.toLowerCase().endsWith('.cif') ? 'cif' : file.name.toLowerCase().endsWith('.sdf') ? 'sdf' : 'pdb';
    setStructureKind('uploaded');
    setLoadedText({ content: text, format: ext, label: file.name });
  };

  useEffect(() => {
    if (loadedText) {
      applyRender(loadedText);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadedText, rep, showSurface, highlightResi, measureMode]);

  useEffect(() => {
    handleLoadRemote();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSnapshot = () => {
    if (!viewerRef.current) return;
    const dataUrl = viewerRef.current.pngURI();
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${(loadedText?.label || 'structure').replace(/[^a-z0-9]+/gi, '_')}.png`;
    a.click();
  };

  const handleFullscreen = () => {
    containerRef.current?.requestFullscreen?.();
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Box className="h-5 w-5 text-teal-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Molecular 3D Laboratory</h2>
              <p className="text-xs text-slate-500">
                Interactive 3Dmol.js viewer for experimental RCSB PDB structures, predicted AlphaFold models, and local PDB/mmCIF/SDF files.
              </p>
            </div>
          </div>
          <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
            structureKind === 'experimental'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
              : structureKind === 'predicted'
              ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300'
              : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300'
          }`}>
            {structureKind === 'experimental' ? 'Experimental Structure' : structureKind === 'predicted' ? 'Predicted Model (AlphaFold DB)' : 'User Uploaded'}
          </span>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <select value={source} onChange={(e) => setSource(e.target.value as any)} className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <option value="rcsb">RCSB PDB (Experimental)</option>
            <option value="alphafold">AlphaFold DB (Predicted)</option>
          </select>
          <input
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder={source === 'rcsb' ? 'PDB ID (e.g., 1M17)' : 'UniProt Acc (e.g., P00533)'}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono w-44"
          />
          <button onClick={handleLoadRemote} disabled={loading} className="px-3.5 py-2 rounded-xl bg-teal-600 text-white font-semibold inline-flex items-center gap-1.5">
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Load'}
          </button>
          <label className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
            <Upload className="h-3.5 w-3.5" /> Local PDB/CIF/SDF
            <input type="file" accept=".pdb,.cif,.mmcif,.sdf" className="hidden" onChange={(e) => handleUploadFile(e.target.files?.[0])} />
          </label>
          <button onClick={handleSnapshot} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 inline-flex items-center gap-1">
            <Camera className="h-3.5 w-3.5" /> PNG
          </button>
          <button onClick={handleFullscreen} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 inline-flex items-center gap-1">
            <Maximize2 className="h-3.5 w-3.5" /> Fullscreen
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {(['cartoon', 'stick', 'ballstick', 'sphere'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRep(r)}
              className={`px-2.5 py-1 rounded-lg font-semibold border ${
                rep === r ? 'bg-slate-900 text-white dark:bg-teal-600 border-slate-900' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              {r === 'ballstick' ? 'Ball & Stick' : r}
            </button>
          ))}
          <button
            onClick={() => setShowSurface(!showSurface)}
            className={`px-2.5 py-1 rounded-lg font-semibold border ${showSurface ? 'bg-sky-600 text-white border-sky-600' : 'border-slate-300 dark:border-slate-700'}`}
          >
            Surface
          </button>
          <button
            onClick={() => setMeasureMode(!measureMode)}
            className={`px-2.5 py-1 rounded-lg font-semibold border inline-flex items-center gap-1 ${measureMode ? 'bg-rose-600 text-white border-rose-600' : 'border-slate-300 dark:border-slate-700'}`}
          >
            <Ruler className="h-3.5 w-3.5" /> Measure Distance
          </button>
          <input
            value={highlightResi}
            onChange={(e) => setHighlightResi(e.target.value)}
            placeholder="Highlight residues (e.g., 745,790,855)"
            className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 w-56"
          />
        </div>

        {distanceText && (
          <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-1.5 text-xs font-mono text-rose-800 dark:text-rose-200">
            Measured distance: {distanceText}
          </div>
        )}
        {error && <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 p-2.5 text-xs text-rose-700 dark:text-rose-300">{error}</div>}
      </div>

      <div
        ref={containerRef}
        className="w-full h-[520px] rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-950 overflow-hidden relative"
      />
    </div>
  );
};
