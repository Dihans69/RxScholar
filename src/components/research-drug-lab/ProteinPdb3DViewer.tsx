import React, { useEffect, useRef, useState } from 'react';
import { Box, Eye, RefreshCw } from 'lucide-react';

interface ProteinPdb3DViewerProps {
  pdbId?: string;
  alphaFoldId?: string;
  proteinName: string;
}

export const ProteinPdb3DViewer: React.FC<ProteinPdb3DViewerProps> = ({
  pdbId,
  alphaFoldId,
  proteinName,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<any>(null);
  const [style, setStyle] = useState<'cartoon' | 'stick' | 'sphere'>('cartoon');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadedLabel, setLoadedLabel] = useState<string>('');

  const loadStructure = async () => {
    if (!containerRef.current) return;
    if (!pdbId && !alphaFoldId) {
      setError('No PDB ID or AlphaFold accession provided for this record.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const $3Dmol = await import('3dmol');
      if (!containerRef.current) return;
      containerRef.current.innerHTML = '';

      const viewer = $3Dmol.createViewer(containerRef.current, {
        backgroundColor: '0x0f172a',
      });
      viewerRef.current = viewer;

      let structureText = '';
      let format: 'pdb' | 'cif' = 'pdb';

      if (pdbId) {
        const res = await fetch(`https://files.rcsb.org/download/${encodeURIComponent(pdbId)}.pdb`);
        if (!res.ok) throw new Error(`RCSB PDB (${pdbId}) returned ${res.status}`);
        structureText = await res.text();
        format = 'pdb';
        setLoadedLabel(`RCSB PDB: ${pdbId}`);
      } else if (alphaFoldId) {
        const res = await fetch(`https://alphafold.ebi.ac.uk/files/${encodeURIComponent(alphaFoldId)}-model_v4.cif`);
        if (!res.ok) throw new Error(`AlphaFold (${alphaFoldId}) returned ${res.status}`);
        structureText = await res.text();
        format = 'cif';
        setLoadedLabel(`AlphaFold: ${alphaFoldId}`);
      }

      viewer.addModel(structureText, format);
      if (style === 'cartoon') {
        viewer.setStyle({}, { cartoon: { color: 'spectrum' } });
      } else if (style === 'stick') {
        viewer.setStyle({}, { stick: { radius: 0.15 } });
      } else {
        viewer.setStyle({}, { sphere: { scale: 0.5 } });
      }
      viewer.zoomTo();
      viewer.render();
    } catch (err: any) {
      setError(err?.message || 'Unable to load 3D macromolecular coordinates.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStructure();
    return () => {
      try {
        viewerRef.current?.clear?.();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [pdbId, alphaFoldId]);

  useEffect(() => {
    const v = viewerRef.current;
    if (!v) return;
    try {
      if (style === 'cartoon') {
        v.setStyle({}, { cartoon: { color: 'spectrum' } });
      } else if (style === 'stick') {
        v.setStyle({}, { stick: { radius: 0.15 } });
      } else {
        v.setStyle({}, { sphere: { scale: 0.5 } });
      }
      v.render();
    } catch {
      // Ignore style re-render error
    }
  }, [style]);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-white overflow-hidden">
      <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Box className="w-4 h-4 text-sky-400" />
          <span className="font-semibold truncate max-w-xs">{proteinName}</span>
          {loadedLabel && (
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-800 text-sky-300 border border-slate-700">
              {loadedLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {(['cartoon', 'stick', 'sphere'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStyle(s)}
              className={`px-2 py-1 rounded text-[11px] font-medium capitalize cursor-pointer ${
                style === s ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {s}
            </button>
          ))}
          <button
            type="button"
            onClick={loadStructure}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            title="Reload structure"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="relative w-full h-[360px]">
        <div ref={containerRef} className="w-full h-full" />
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 text-xs text-slate-300">
            Fetching 3D coordinates via RCSB PDB / AlphaFold...
          </div>
        )}
        {error && !loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 p-6 text-center text-xs text-slate-400 space-y-2">
            <Eye className="w-6 h-6 text-slate-500" />
            <p>{error}</p>
          </div>
        )}
      </div>
    </div>
  );
};
