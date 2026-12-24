import React, { useMemo, useRef, useState } from 'react';
import {
  Box,
  Camera,
  Eye,
  EyeOff,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react';
import { PresentationClientService } from '../../services/presentationService';
import type {
  Model3DKeyframe,
  Model3DSpec,
  Presentation3DModelItem,
  PresentationSlide,
  SlideElement,
} from '../../types/presentationTypes';

interface Model3DStudioPanelProps {
  deckTopic: string;
  slide: PresentationSlide;
  modelsCatalog: Presentation3DModelItem[];
  allowCustomUpload: boolean;
  onModelUploaded: (model: Presentation3DModelItem) => void;
  onUpdateSlide: (next: PresentationSlide) => void;
  onTriggerSnapshot: () => void;
  onTriggerResetCamera: () => void;
  playingKeyframes: boolean;
  onTogglePlayKeyframes: () => void;
}

export const Model3DStudioPanel: React.FC<Model3DStudioPanelProps> = ({
  deckTopic,
  slide,
  modelsCatalog,
  allowCustomUpload,
  onModelUploaded,
  onUpdateSlide,
  onTriggerSnapshot,
  onTriggerResetCamera,
  playingKeyframes,
  onTogglePlayKeyframes,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [explaining, setExplaining] = useState(false);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const modelElement: SlideElement | undefined = slide.elements.find((e) => e.type === 'model3d');
  const spec = modelElement?.model3dSpec;

  const activeCatalogItem = useMemo(
    () => modelsCatalog.find((m) => m.id === spec?.modelId),
    [modelsCatalog, spec?.modelId]
  );

  const filteredModels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return modelsCatalog.filter((m) => {
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (!q) return true;
      return m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q);
    });
  }, [modelsCatalog, search, categoryFilter]);

  const attachOrReplaceModel = (item: Presentation3DModelItem) => {
    const nextSpec: Model3DSpec = {
      modelId: item.id,
      modelName: item.name,
      format: item.format,
      sourceType: item.sourceType,
      authenticityLabel: item.authenticityLabel,
      proceduralType: item.proceduralType,
      fileUrl: item.fileUrl,
      autoRotate: spec?.autoRotate ?? true,
      cameraMode: spec?.cameraMode ?? 'perspective',
      lightingPreset: spec?.lightingPreset ?? 'studio-neutral',
      backgroundHex: spec?.backgroundHex ?? '#0F172A',
      wireframe: false,
      explodeFactor: 0,
      keyframes: [],
    };

    if (modelElement) {
      onUpdateSlide({
        ...slide,
        elements: slide.elements.map((e) =>
          e.id === modelElement.id ? { ...e, label: item.name, model3dSpec: nextSpec } : e
        ),
      });
    } else {
      const newEl: SlideElement = {
        id: `m3d_${Date.now()}`,
        type: 'model3d',
        label: item.name,
        x: 44,
        y: 20,
        w: 51,
        h: 66,
        rotation: 0,
        zIndex: 4,
        opacity: 1,
        model3dSpec: nextSpec,
      };
      onUpdateSlide({
        ...slide,
        elements: [...slide.elements, newEl],
      });
    }
    setAiExplanation(null);
  };

  const updateSpec = (patch: Partial<Model3DSpec>) => {
    if (!modelElement || !spec) return;
    onUpdateSlide({
      ...slide,
      elements: slide.elements.map((e) =>
        e.id === modelElement.id ? { ...e, model3dSpec: { ...spec, ...patch } } : e
      ),
    });
  };

  const toggleHideComponent = (compId: string) => {
    if (!spec) return;
    const current = new Set(spec.hiddenComponentIds || []);
    if (current.has(compId)) current.delete(compId);
    else current.add(compId);
    updateSpec({ hiddenComponentIds: Array.from(current) });
  };

  const handleUpload3D = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    const ext = file.name.split('.').pop()?.toLowerCase() as 'glb' | 'gltf' | 'obj' | 'stl' | undefined;
    if (!ext || !['glb', 'gltf', 'obj', 'stl'].includes(ext)) {
      setUploadError('Supported 3D formats: .glb, .gltf, .obj, .stl');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read 3D file'));
        reader.readAsDataURL(file);
      });
      const registered = await PresentationClientService.upload3DModel({
        name: file.name.replace(/\.[^.]+$/, ''),
        category: 'custom',
        format: ext,
        fileName: file.name,
        base64Content: dataUrl,
      });
      onModelUploaded(registered);
      attachOrReplaceModel(registered);
    } catch (err: any) {
      setUploadError(err?.message || '3D model upload failed.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleExplainComponent = async () => {
    if (!spec || !activeCatalogItem) return;
    const comp =
      activeCatalogItem.components.find((c) => c.id === spec.selectedComponentId) ||
      activeCatalogItem.components[0];
    if (!comp) return;
    setExplaining(true);
    try {
      const text = await PresentationClientService.explain3DComponent({
        modelName: activeCatalogItem.name,
        componentName: comp.name,
        componentDescription: comp.description,
        deckTopic,
      });
      setAiExplanation(`${comp.name}: ${text}`);
    } catch (err: any) {
      setAiExplanation(err?.message || 'Unable to generate component explanation right now.');
    } finally {
      setExplaining(false);
    }
  };

  const addKeyframe = () => {
    if (!spec) return;
    const kfs = spec.keyframes || [];
    const nextKf: Model3DKeyframe = {
      id: `kf_${Date.now()}`,
      timeMs: kfs.length * 1500,
      label: `Step ${kfs.length + 1}`,
      cameraPos: [3.2 - kfs.length * 0.4, 2.0 + kfs.length * 0.3, 3.6],
      targetPos: [0, 0, 0],
      rotationYDeg: (kfs.length * 90) % 360,
      explodeFactor: spec.explodeFactor,
      highlightedComponentId: spec.selectedComponentId,
    };
    updateSpec({ keyframes: [...kfs, nextKf] });
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Active Slide 3D Controls */}
      {spec ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {spec.modelName}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {spec.authenticityLabel === 'compendial-reference'
                  ? 'Compendial Equipment Reference'
                  : 'Conceptual Educational 3D'}{' '}
                · {spec.format.toUpperCase()}
              </div>
            </div>
            <button
              type="button"
              onClick={onTriggerResetCamera}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Reset Camera"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={spec.cameraMode}
              onChange={(e) => updateSpec({ cameraMode: e.target.value as any })}
              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]"
            >
              <option value="perspective">Perspective Cam</option>
              <option value="orthographic">Orthographic Cam</option>
            </select>

            <select
              value={spec.lightingPreset}
              onChange={(e) => updateSpec({ lightingPreset: e.target.value as any })}
              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]"
            >
              <option value="studio-neutral">Studio Lighting</option>
              <option value="clinical-bright">Clinical Bright</option>
              <option value="dark-obsidian">High-Contrast Lab</option>
            </select>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
              <span>Exploded View Separation</span>
              <span className="font-mono tabular-nums">{Math.round(spec.explodeFactor * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={spec.explodeFactor}
              onChange={(e) => updateSpec({ explodeFactor: Number(e.target.value) })}
              className="w-full accent-teal-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={spec.autoRotate}
                onChange={(e) => updateSpec({ autoRotate: e.target.checked })}
                className="accent-teal-600"
              />
              Auto-Orbit
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={spec.wireframe}
                onChange={(e) => updateSpec({ wireframe: e.target.checked })}
                className="accent-teal-600"
              />
              Wireframe
            </label>
            <label className="flex items-center gap-1.5 ml-auto">
              <span>BG</span>
              <input
                type="color"
                value={spec.backgroundHex || '#0F172A'}
                onChange={(e) => updateSpec({ backgroundHex: e.target.value })}
                className="w-6 h-5 rounded border border-slate-300 dark:border-slate-700 cursor-pointer"
              />
            </label>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onTriggerSnapshot}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white font-medium cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" /> Capture PPTX Snapshot
            </button>
          </div>
          {spec.snapshotDataUrl && (
            <p className="text-[10px] text-teal-600 dark:text-teal-400">
              High-res PNG snapshot attached for PowerPoint / PDF export.
            </p>
          )}

          {/* 3D Keyframe Timeline */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                3D Camera Keyframes ({spec.keyframes?.length || 0})
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={addKeyframe}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-[11px] font-medium cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Keyframe
                </button>
                {(spec.keyframes?.length || 0) > 0 && (
                  <button
                    type="button"
                    onClick={onTogglePlayKeyframes}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-teal-600 text-white text-[11px] font-medium cursor-pointer"
                  >
                    {playingKeyframes ? <Square className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
                    {playingKeyframes ? 'Stop' : 'Play'}
                  </button>
                )}
              </div>
            </div>
            {(spec.keyframes || []).length > 0 && (
              <div className="flex flex-wrap gap-1">
                {(spec.keyframes || []).map((kf) => (
                  <span
                    key={kf.id}
                    className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px]"
                  >
                    {kf.label} · {kf.rotationYDeg}°
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Components Inspector + AI Explainer */}
          {activeCatalogItem && activeCatalogItem.components.length > 0 && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Components ({activeCatalogItem.components.length})
                </span>
                <button
                  type="button"
                  onClick={handleExplainComponent}
                  disabled={explaining}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-medium cursor-pointer disabled:opacity-50"
                >
                  {explaining ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                  Explain Component
                </button>
              </div>
              <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                {activeCatalogItem.components.map((comp) => {
                  const isHidden = (spec.hiddenComponentIds || []).includes(comp.id);
                  const isSelected = spec.selectedComponentId === comp.id;
                  return (
                    <div
                      key={comp.id}
                      onClick={() => updateSpec({ selectedComponentId: comp.id })}
                      className={`flex items-center justify-between gap-2 px-2 py-1 rounded border cursor-pointer ${
                        isSelected
                          ? 'border-teal-500 bg-teal-50/40 dark:bg-teal-950/30'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <span className={`truncate ${isHidden ? 'line-through opacity-50' : ''}`}>
                        {comp.name}
                      </span>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          toggleHideComponent(comp.id);
                        }}
                        className="p-0.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        title={isHidden ? 'Show component' : 'Hide component'}
                      >
                        {isHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      </button>
                    </div>
                  );
                })}
              </div>
              {aiExplanation && (
                <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-[11px] text-slate-800 dark:text-slate-200 leading-relaxed">
                  {aiExplanation}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3 text-center text-slate-500 dark:text-slate-400">
          Pick any Pharmaceutical, Biotech, or Lab Equipment 3D model below to embed an interactive 3D stage onto this slide.
        </div>
      )}

      {/* Searchable 3D Catalog + Upload */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
            <Box className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>3D Library ({filteredModels.length})</span>
          </div>
          {allowCustomUpload && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".glb,.gltf,.obj,.stl"
                onChange={handleUpload3D}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-medium cursor-pointer"
              >
                {uploading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                Upload 3D
              </button>
            </>
          )}
        </div>

        {uploadError && <p className="text-[11px] text-rose-500">{uploadError}</p>}

        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <Search className="w-3 h-3 absolute left-2 top-2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search LNP, tablet, HPLC..."
              className="w-full pl-6 pr-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]"
          >
            <option value="all">All</option>
            <option value="pharmaceutical">Formulation</option>
            <option value="biology">Biotech</option>
            <option value="chemistry">Chemistry</option>
            <option value="lab-equipment">Lab Equip</option>
            <option value="custom">Uploaded</option>
          </select>
        </div>

        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {filteredModels.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => attachOrReplaceModel(item)}
              className={`w-full text-left p-2 rounded-lg border transition cursor-pointer ${
                spec?.modelId === item.id
                  ? 'border-teal-500 bg-teal-50/40 dark:bg-teal-950/30'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {item.name}
                </span>
                <span className="text-[10px] font-mono text-teal-600 dark:text-teal-400 shrink-0">
                  {item.format.toUpperCase()}
                </span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                {item.description}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
