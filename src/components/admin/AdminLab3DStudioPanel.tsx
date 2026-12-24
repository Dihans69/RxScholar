import React, { useState, useEffect } from 'react';
import {
  EquipmentItem3D,
  Lab3DAuditLog,
  Lab3DSettings,
  MaterialRecord,
} from '../../types/equipment3d';
import { lab3DBackendService } from '../../services/lab3dBackendService';
import { equipment3DService } from '../../services/equipment3dService';
import { Equipment3DViewer } from '../lab-3d/Equipment3DViewer';
import {
  Upload,
  Box,
  Settings,
  BarChart3,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Eye,
  Trash2,
  Plus,
} from 'lucide-react';

interface AdminLab3DStudioPanelProps {
  activeSubTab: 'models' | 'quizzes' | 'materials' | 'settings' | 'analytics';
  selectedEquipment: EquipmentItem3D | undefined;
  equipmentList: EquipmentItem3D[];
  onSelectEquipment: (id: string) => void;
  onStatusMessage: (msg: string) => void;
  readOnly?: boolean;
}

export const AdminLab3DStudioPanel: React.FC<AdminLab3DStudioPanelProps> = ({
  activeSubTab,
  selectedEquipment,
  equipmentList,
  onSelectEquipment,
  onStatusMessage,
  readOnly = false,
}) => {
  const [settings, setSettings] = useState<Lab3DSettings | null>(null);
  const [materials, setMaterials] = useState<MaterialRecord[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Quiz creator fields
  const [quizQuestion, setQuizQuestion] = useState('');
  const [quizOptA, setQuizOptA] = useState('');
  const [quizOptB, setQuizOptB] = useState('');
  const [quizOptC, setQuizOptC] = useState('');
  const [quizOptD, setQuizOptD] = useState('');
  const [quizCorrectIdx, setQuizCorrectIdx] = useState(0);
  const [quizExplanation, setQuizExplanation] = useState('');

  // Material creator fields
  const [newMatName, setNewMatName] = useState('');
  const [newMatUse, setNewMatUse] = useState('');
  const [newMatCompliance, setNewMatCompliance] = useState('');

  const refreshAdminOverview = async () => {
    setLoadingOverview(true);
    try {
      const ov = await lab3DBackendService.fetchAdminOverview();
      if (ov.settings) setSettings(ov.settings);
      if (ov.materials) setMaterials(ov.materials);
      if (ov.analytics) setAnalytics(ov.analytics);
      if (Array.isArray(ov.equipment) && ov.equipment.length > 0) {
        equipment3DService.hydrateFromServer(ov.equipment);
      }
    } catch (err: any) {
      onStatusMessage(err?.message || 'Unable to load 3D Lab Admin backend overview');
    } finally {
      setLoadingOverview(false);
    }
  };

  useEffect(() => {
    void refreshAdminOverview();
  }, []);

  const handleModelFileUpload = async (file: File) => {
    if (!selectedEquipment || readOnly) return;
    setUploadingAsset(true);
    try {
      const base64Content = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected 3D file'));
        reader.readAsDataURL(file);
      });

      const uploaded = await lab3DBackendService.upload3DModelAsset({
        fileName: file.name,
        mimeType: file.type,
        base64Content,
        equipmentId: selectedEquipment.id,
      });

      const updatedItem: EquipmentItem3D = {
        ...selectedEquipment,
        customModelUrl: uploaded.customModelUrl,
        modelFormat: uploaded.modelFormat as any,
      };
      await lab3DBackendService.saveAdminEquipment(updatedItem);
      equipment3DService.updateEquipment(selectedEquipment.id, {
        customModelUrl: uploaded.customModelUrl,
        modelFormat: uploaded.modelFormat as any,
      });
      onStatusMessage(
        `Uploaded ${uploaded.modelFormat.toUpperCase()} model "${file.name}" (${(uploaded.sizeBytes / 1024).toFixed(1)} KB) and bound to ${selectedEquipment.name}.`
      );
      void refreshAdminOverview();
    } catch (err: any) {
      onStatusMessage(err?.message || 'Failed to upload 3D model');
    } finally {
      setUploadingAsset(false);
    }
  };

  const handleSaveEquipmentPatch = async (patch: Partial<EquipmentItem3D>) => {
    if (!selectedEquipment || readOnly) return;
    const merged: EquipmentItem3D = { ...selectedEquipment, ...patch };
    equipment3DService.updateEquipment(selectedEquipment.id, patch);
    try {
      await lab3DBackendService.saveAdminEquipment(merged);
      onStatusMessage(`Saved configuration for "${selectedEquipment.name}".`);
    } catch (err: any) {
      onStatusMessage(err?.message || 'Saved locally (backend sync failed)');
    }
  };

  const handleAddQuizQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEquipment || readOnly) return;
    if (!quizQuestion.trim() || !quizOptA.trim() || !quizOptB.trim()) return;
    const options = [quizOptA, quizOptB, quizOptC || 'All of the above', quizOptD || 'None of the above'];
    const nextQuiz = [
      ...(selectedEquipment.quiz || []),
      {
        id: `q-${Date.now().toString(36)}`,
        question: quizQuestion.trim(),
        type: 'mcq' as const,
        options,
        correctIndex: quizCorrectIdx,
        explanation: quizExplanation.trim() || 'Grounded in pharmacopoeial and mechanical operating principles.',
      },
    ];
    await handleSaveEquipmentPatch({ quiz: nextQuiz });
    setQuizQuestion('');
    setQuizOptA('');
    setQuizOptB('');
    setQuizOptC('');
    setQuizOptD('');
    setQuizExplanation('');
  };

  const handleSaveSettings = async () => {
    if (!settings || readOnly) return;
    try {
      const saved = await lab3DBackendService.updateAdminSettings(settings);
      setSettings(saved);
      onStatusMessage('Saved global 3D Lab AI & Membership tier controls.');
    } catch (err: any) {
      onStatusMessage(err?.message || 'Failed to save 3D Lab settings');
    }
  };

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMatName.trim() || readOnly) return;
    try {
      const mat: MaterialRecord = {
        id: `mat-${Date.now().toString(36)}`,
        name: newMatName.trim(),
        type: 'metal',
        typicalPharmaUse: newMatUse.trim() || 'Product-contact hygienic assembly',
        physicalProperties: 'Verify datasheet for density, tensile yield, and thermal conductivity.',
        chemicalResistance: 'Resistant to CIP alkalis and aqueous drug solutions.',
        corrosionResistance: 'High passive film stability.',
        temperatureResistance: '-20°C to +150°C',
        cleanability: 'Smooth hygienic finish suitable for CIP cleaning.',
        pharmaContactCompliance: newMatCompliance.trim() || 'FDA 21 CFR / USP Class VI reference',
        advantages: ['Sanitary contact compatibility'],
        limitations: ['Verify halogen compatibility'],
        commonEquipment: [],
        references: ['ASME BPE / USP-NF'],
      };
      await lab3DBackendService.saveAdminMaterial(mat);
      setNewMatName('');
      setNewMatUse('');
      setNewMatCompliance('');
      onStatusMessage(`Added material profile "${mat.name}".`);
      void refreshAdminOverview();
    } catch (err: any) {
      onStatusMessage(err?.message || 'Failed to add material');
    }
  };

  if (activeSubTab === 'models' && selectedEquipment) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Box className="w-5 h-5 text-sky-400" />
              <span>3D CAD / GLB Model Manager: {selectedEquipment.name}</span>
            </h3>
            <p className="text-xs text-slate-400">
              Upload verified `.glb`, `.gltf`, `.obj`, `.stl`, or `.fbx` binaries (up to 50 MB) with automatic executable/script security scanning.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedEquipment.id}
              onChange={(e) => onSelectEquipment(e.target.value)}
              className="bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-xl px-3 py-2 font-semibold"
            >
              {equipmentList.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => setPreviewOpen((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{previewOpen ? 'Hide Preview' : 'Live 3D Preview'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="bg-slate-950/70 p-4 rounded-2xl border border-slate-800 space-y-3">
            <span className="font-bold text-sky-300 block">Upload External 3D File</span>
            <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-slate-700 hover:border-sky-500 rounded-2xl cursor-pointer transition-colors text-center gap-2">
              {uploadingAsset ? (
                <RefreshCw className="w-6 h-6 text-sky-400 animate-spin" />
              ) : (
                <Upload className="w-6 h-6 text-sky-400" />
              )}
              <span className="text-slate-200 font-semibold">
                {uploadingAsset ? 'Validating & Storing Asset...' : 'Choose .GLB / .GLTF / .OBJ / .STL / .FBX'}
              </span>
              <input
                type="file"
                accept=".glb,.gltf,.obj,.stl,.fbx"
                disabled={readOnly || uploadingAsset}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleModelFileUpload(f);
                }}
                className="hidden"
              />
            </label>
            {selectedEquipment.customModelUrl && (
              <div className="p-2.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-emerald-300 space-y-1">
                <div className="font-bold">Bound External Asset ({selectedEquipment.modelFormat || 'glb'})</div>
                <div className="font-mono text-[10px] break-all">{selectedEquipment.customModelUrl}</div>
                {!readOnly && (
                  <button
                    onClick={() => handleSaveEquipmentPatch({ customModelUrl: '', modelFormat: 'procedural' })}
                    className="text-rose-400 hover:underline text-[11px] font-semibold"
                  >
                    Revert to Procedural Educational Model
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="bg-slate-950/70 p-4 rounded-2xl border border-slate-800 space-y-3">
            <span className="font-bold text-amber-300 block">Access Tier &amp; Publishing Status</span>
            <div className="space-y-2">
              <label className="block text-slate-400">Membership Access Tier</label>
              <select
                disabled={readOnly}
                value={selectedEquipment.tier}
                onChange={(e) => handleSaveEquipmentPatch({ tier: e.target.value as any })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-slate-100"
              >
                <option value="free">Free Plan</option>
                <option value="premium">Premium Plan</option>
                <option value="research">Research / Pro Plan</option>
              </select>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-slate-300">Visible in Student 3D Lab</span>
              <input
                type="checkbox"
                disabled={readOnly}
                checked={selectedEquipment.isEnabled !== false}
                onChange={(e) => handleSaveEquipmentPatch({ isEnabled: e.target.checked })}
                className="accent-emerald-500 w-4 h-4"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-slate-300">Admin Verified / Approved</span>
              <input
                type="checkbox"
                disabled={readOnly}
                checked={selectedEquipment.isApproved !== false}
                onChange={(e) => handleSaveEquipmentPatch({ isApproved: e.target.checked })}
                className="accent-sky-500 w-4 h-4"
              />
            </div>
          </div>

          <div className="bg-slate-950/70 p-4 rounded-2xl border border-slate-800 space-y-3">
            <span className="font-bold text-cyan-300 block">3D Scale &amp; Node Mapping Check</span>
            <div>
              <label className="block text-slate-400 mb-1">Model Scale Multiplier</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                max="10"
                disabled={readOnly}
                value={selectedEquipment.modelScale ?? 1}
                onChange={(e) => handleSaveEquipmentPatch({ modelScale: parseFloat(e.target.value) || 1 })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-slate-100 font-mono"
              />
            </div>
            <p className="text-[11px] text-slate-400">
              {selectedEquipment.components.length} components mapped. Use the Components tab to match exact GLB <code className="text-sky-300">nodeName</code> strings.
            </p>
          </div>
        </div>

        {previewOpen && (
          <Equipment3DViewer
            equipment={selectedEquipment}
            activeMode="normal"
            onModeChange={() => {}}
            selectedComponentId={null}
            onSelectComponent={() => {}}
            compact
          />
        )}
      </div>
    );
  }

  if (activeSubTab === 'quizzes' && selectedEquipment) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-xl text-xs">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-bold text-white">Quiz &amp; Viva Bank Manager — {selectedEquipment.name}</h3>
            <p className="text-slate-400">{selectedEquipment.quiz?.length || 0} MCQs currently active</p>
          </div>
          <select
            value={selectedEquipment.id}
            onChange={(e) => onSelectEquipment(e.target.value)}
            className="bg-slate-950 border border-slate-700 text-slate-200 rounded-xl px-3 py-2 font-semibold"
          >
            {equipmentList.map((eq) => (
              <option key={eq.id} value={eq.id}>{eq.name}</option>
            ))}
          </select>
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto">
          {(selectedEquipment.quiz || []).map((q, idx) => (
            <div key={q.id} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-start justify-between gap-3">
              <div>
                <p className="font-bold text-slate-100">Q{idx + 1}. {q.question}</p>
                <p className="text-emerald-400 text-[11px] mt-0.5">Correct: {q.options[q.correctIndex]}</p>
              </div>
              {!readOnly && (
                <button
                  onClick={() =>
                    handleSaveEquipmentPatch({
                      quiz: (selectedEquipment.quiz || []).filter((item) => item.id !== q.id),
                    })
                  }
                  className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/40"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        {!readOnly && (
          <form onSubmit={handleAddQuizQuestion} className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
            <h4 className="font-bold text-sky-400 flex items-center gap-1.5">
              <Plus className="w-4 h-4" />
              <span>Add Assessment MCQ</span>
            </h4>
            <input
              type="text"
              required
              placeholder="Question prompt..."
              value={quizQuestion}
              onChange={(e) => setQuizQuestion(e.target.value)}
              className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-slate-100"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <input type="text" required placeholder="Option A" value={quizOptA} onChange={(e) => setQuizOptA(e.target.value)} className="p-2 bg-slate-900 border border-slate-700 rounded-xl text-slate-100" />
              <input type="text" required placeholder="Option B" value={quizOptB} onChange={(e) => setQuizOptB(e.target.value)} className="p-2 bg-slate-900 border border-slate-700 rounded-xl text-slate-100" />
              <input type="text" placeholder="Option C" value={quizOptC} onChange={(e) => setQuizOptC(e.target.value)} className="p-2 bg-slate-900 border border-slate-700 rounded-xl text-slate-100" />
              <input type="text" placeholder="Option D" value={quizOptD} onChange={(e) => setQuizOptD(e.target.value)} className="p-2 bg-slate-900 border border-slate-700 rounded-xl text-slate-100" />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={quizCorrectIdx}
                onChange={(e) => setQuizCorrectIdx(Number(e.target.value))}
                className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-slate-100"
              >
                <option value={0}>Correct: Option A</option>
                <option value={1}>Correct: Option B</option>
                <option value={2}>Correct: Option C</option>
                <option value={3}>Correct: Option D</option>
              </select>
              <input
                type="text"
                placeholder="Scientific explanation..."
                value={quizExplanation}
                onChange={(e) => setQuizExplanation(e.target.value)}
                className="flex-1 p-2 bg-slate-900 border border-slate-700 rounded-xl text-slate-100"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold">
                Save Question
              </button>
            </div>
          </form>
        )}
      </div>
    );
  }

  if (activeSubTab === 'materials') {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-xl text-xs">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-base font-bold text-white">Pharmaceutical Materials &amp; Metallurgy Registry ({materials.length})</h3>
          <button onClick={refreshAdminOverview} className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-200 flex items-center gap-1">
            <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-80 overflow-y-auto">
          {materials.map((m) => (
            <div key={m.id} className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-300">{m.name}</span>
                <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300">{m.type}</span>
              </div>
              <p className="text-slate-300 line-clamp-2">{m.typicalPharmaUse}</p>
              <p className="text-[10px] text-emerald-400 font-mono">{m.pharmaContactCompliance}</p>
            </div>
          ))}
        </div>

        {!readOnly && (
          <form onSubmit={handleCreateMaterial} className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-2">
            <input type="text" required placeholder="Material name (e.g. Hastelloy C-22)" value={newMatName} onChange={(e) => setNewMatName(e.target.value)} className="p-2 bg-slate-900 border border-slate-700 rounded-xl text-slate-100" />
            <input type="text" placeholder="Primary pharmaceutical use" value={newMatUse} onChange={(e) => setNewMatUse(e.target.value)} className="p-2 bg-slate-900 border border-slate-700 rounded-xl text-slate-100" />
            <div className="flex gap-2">
              <input type="text" placeholder="Compliance standard" value={newMatCompliance} onChange={(e) => setNewMatCompliance(e.target.value)} className="flex-1 p-2 bg-slate-900 border border-slate-700 rounded-xl text-slate-100" />
              <button type="submit" className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold">Add</button>
            </div>
          </form>
        )}
      </div>
    );
  }

  if (activeSubTab === 'settings') {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-xl text-xs">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Settings className="w-5 h-5 text-sky-400" />
            <span>Global 3D Lab Controls, AI Tutor &amp; Membership Quotas</span>
          </h3>
          {!readOnly && (
            <button onClick={handleSaveSettings} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold">
              Save Global Settings
            </button>
          )}
        </div>

        {!settings ? (
          <p className="text-slate-400">Loading 3D Lab settings...</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
              <label className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">Enable 3D Pharmaceutical Equipment Lab</span>
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={settings.labEnabled}
                  onChange={(e) => setSettings({ ...settings, labEnabled: e.target.checked })}
                  className="w-4 h-4 accent-emerald-500"
                />
              </label>
              <label className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">Enable Gemini 3D Lab AI Assistant</span>
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={settings.aiAssistantEnabled}
                  onChange={(e) => setSettings({ ...settings, aiAssistantEnabled: e.target.checked })}
                  className="w-4 h-4 accent-sky-500"
                />
              </label>
              <label className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">Show Educational Simulation Disclaimers</span>
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={settings.showIllustrativeSimulationBadge}
                  onChange={(e) => setSettings({ ...settings, showIllustrativeSimulationBadge: e.target.checked })}
                  className="w-4 h-4 accent-amber-500"
                />
              </label>
              <div>
                <label className="block text-slate-400 mb-1">Default Academic Explanation Level</label>
                <select
                  disabled={readOnly}
                  value={settings.defaultAcademicLevel}
                  onChange={(e) => setSettings({ ...settings, defaultAcademicLevel: e.target.value as any })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-slate-100"
                >
                  {['Beginner', 'Diploma', 'B.Pharm', 'M.Pharm', 'Research'].map((lvl) => (
                    <option key={lvl} value={lvl}>{lvl}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
              <span className="font-bold text-sky-300 block">Daily AI Assistant Query Quotas by Tier</span>
              {(['free', 'premium', 'research'] as const).map((tierKey) => (
                <div key={tierKey} className="flex items-center justify-between gap-3">
                  <span className="uppercase font-mono text-slate-300 w-24">{tierKey}</span>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    disabled={readOnly}
                    value={settings.tierAccessRules[tierKey]?.maxDailyAiQueries ?? 10}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        tierAccessRules: {
                          ...settings.tierAccessRules,
                          [tierKey]: {
                            ...settings.tierAccessRules[tierKey],
                            maxDailyAiQueries: Number(e.target.value) || 0,
                          },
                        },
                      })
                    }
                    className="w-28 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-slate-100 font-mono"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ANALYTICS & AUDIT LOGS
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-xl text-xs">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-emerald-400" />
          <span>3D Lab Usage Analytics, Model Load Errors &amp; Audit Trail</span>
        </h3>
        <button onClick={refreshAdminOverview} className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-200 flex items-center gap-1">
          <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {analytics ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            {[
              { label: 'Equipment Views', val: analytics.totalViews },
              { label: 'Parts Inspected', val: analytics.totalInspections },
              { label: 'Practical Runs', val: analytics.totalPracticalRuns },
              { label: 'Quizzes Submitted', val: analytics.totalQuizSubmissions },
              { label: 'Avg Quiz Score', val: `${analytics.avgQuizScorePercent}%` },
              { label: 'AI Queries', val: analytics.totalAiQueries },
            ].map((k) => (
              <div key={k.label} className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                <div className="text-lg font-extrabold text-white">{k.val}</div>
                <div className="text-[10px] text-slate-400">{k.label}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
              <span className="font-bold text-sky-400 block">Recent Admin Audit Logs</span>
              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {(analytics.recentAuditLogs || []).length === 0 ? (
                  <p className="text-slate-500">No admin changes recorded yet.</p>
                ) : (
                  (analytics.recentAuditLogs as Lab3DAuditLog[]).map((log) => (
                    <div key={log.id} className="p-2 rounded-lg bg-slate-900 border border-slate-800 flex items-start justify-between gap-2">
                      <div>
                        <span className="font-semibold text-slate-200">{log.summary}</span>
                        <div className="text-[10px] text-slate-400">{log.actorEmail || log.actorUid}</div>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 shrink-0">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
              <span className="font-bold text-amber-400 block">External 3D Asset Error Monitor</span>
              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {(analytics.recentModelErrors || []).length === 0 ? (
                  <div className="flex items-center gap-2 text-emerald-400 py-4">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Zero 3D model load errors reported.</span>
                  </div>
                ) : (
                  analytics.recentModelErrors.map((err: any) => (
                    <div key={err.id} className="p-2 rounded-lg bg-rose-950/30 border border-rose-500/30 text-rose-200">
                      <div className="font-bold flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                        <span>{err.equipmentId}</span>
                      </div>
                      <div className="text-[10px]">{err.detail}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="text-slate-400 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-sky-400" />
          <span>Sign in with Admin credentials to inspect server telemetry.</span>
        </div>
      )}
    </div>
  );
};
