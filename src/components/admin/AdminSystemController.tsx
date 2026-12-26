import React, { useState, useEffect } from 'react';
import {
  Sliders,
  Layers,
  Sparkles,
  Shield,
  ShieldAlert,
  Megaphone,
  Database,
  Cpu,
  RefreshCw,
  Download,
  Upload,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Play,
  Eye,
  Settings,
  Flame,
  Check,
  X,
  ExternalLink,
  Info,
  Box,
  RotateCw,
  Search,
  BookOpen,
  FileText,
  Activity,
  HeartHandshake,
  DollarSign,
  UserCheck,
} from 'lucide-react';
import {
  systemControlService,
  SystemSettings,
  DEFAULT_SYSTEM_SETTINGS,
} from '../../services/systemControlService';
import { ALL_3D_EQUIPMENT } from '../../data/equipment3dData';
import { DbService, DbSeedProgress } from '../../services/dbService';
import { AdminDatabaseResetCenter } from './AdminDatabaseResetCenter';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';

export type SystemControlSubTab =
  | 'features'
  | 'lab3d'
  | 'broadcast'
  | 'ai-engine'
  | 'database'
  | 'roles'
  | 'gamification-payments'
  | 'ui-experience';

interface AdminSystemControllerProps {
  initialSubTab?: SystemControlSubTab;
  onSetStatusMessage?: (msg: string) => void;
  onRefreshData?: () => void;
  onNavigateToTab?: (tabId: string) => void;
}

export const AdminSystemController: React.FC<AdminSystemControllerProps> = ({
  initialSubTab,
  onSetStatusMessage,
  onRefreshData,
  onNavigateToTab,
}) => {
  const [settings, setSettings] = useState<SystemSettings>(systemControlService.getSettings());
  const [activeSubTab, setActiveSubTab] = useState<SystemControlSubTab>(initialSubTab || 'features');

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  // Broadcast editor draft state
  const [broadcastDraftMessage, setBroadcastDraftMessage] = useState(settings.broadcast.message);
  const [broadcastDraftLevel, setBroadcastDraftLevel] = useState(settings.broadcast.level);
  const [broadcastDraftDismissible, setBroadcastDraftDismissible] = useState(settings.broadcast.dismissible);

  // Disclaimer draft state
  const [disclaimerDraft, setDisclaimerDraft] = useState(settings.lab3DConfig.materialDisclaimerText);

  // Database operation states
  const [reseedLoading, setReseedLoading] = useState(false);
  const [reseedProgress, setReseedProgress] = useState<DbSeedProgress | null>(null);
  const [importJsonText, setImportJsonText] = useState('');
  const [showImportModal, setShowImportModal] = useState(false);

  // Current user role context
  const { user, switchDemoRole } = useAuth();

  useEffect(() => {
    const unsub = systemControlService.subscribe((newSettings) => {
      setSettings(newSettings);
      setBroadcastDraftMessage(newSettings.broadcast.message);
      setBroadcastDraftLevel(newSettings.broadcast.level);
      setBroadcastDraftDismissible(newSettings.broadcast.dismissible);
      setDisclaimerDraft(newSettings.lab3DConfig.materialDisclaimerText);
    });
    return unsub;
  }, []);

  const notify = (msg: string) => {
    if (onSetStatusMessage) onSetStatusMessage(msg);
  };

  const handleToggleFeature = (key: keyof SystemSettings['features']) => {
    const newVal = systemControlService.toggleFeature(key);
    notify(`Feature "${key}" has been ${newVal ? 'ENABLED' : 'DISABLED'}.`);
  };

  const handleEnableAllFeatures = () => {
    const allEnabled = Object.keys(settings.features).reduce((acc, k) => {
      acc[k as keyof SystemSettings['features']] = true;
      return acc;
    }, {} as SystemSettings['features']);
    systemControlService.updateFeatures(allEnabled);
    notify('All 18 platform modules and features have been enabled.');
  };

  const handleDisableAllNonCore = () => {
    const minimal = Object.keys(settings.features).reduce((acc, k) => {
      acc[k as keyof SystemSettings['features']] = k === 'lab3D' || k === 'drugMonographs';
      return acc;
    }, {} as SystemSettings['features']);
    systemControlService.updateFeatures(minimal);
    notify('Non-core modules have been disabled (Safe Minimal Mode).');
  };

  const handleSaveBroadcast = (activateNow: boolean = true) => {
    systemControlService.setBroadcast({
      active: activateNow,
      message: broadcastDraftMessage,
      level: broadcastDraftLevel,
      dismissible: broadcastDraftDismissible,
    });
    notify(
      activateNow
        ? 'Live announcement broadcast published to all active screens.'
        : 'Broadcast announcement disabled.'
    );
  };

  const handleSaveDisclaimer = () => {
    systemControlService.update3DConfig({
      materialDisclaimerText: disclaimerDraft,
    });
    notify('3D Laboratory educational material disclaimer updated.');
  };

  const handleExportBackup = async () => {
    const jsonStr = await systemControlService.exportAllDatabaseJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rxscholar-system-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('System database & configuration backup exported.');
  };

  const handleImportBackup = async () => {
    if (!importJsonText.trim()) return;
    const ok = await systemControlService.importDatabaseJSON(importJsonText);
    if (ok) {
      setShowImportModal(false);
      setImportJsonText('');
      notify('System configuration and database restored successfully.');
      if (onRefreshData) onRefreshData();
    } else {
      notify('Invalid JSON format. Restore aborted.');
    }
  };

  const handleTriggerReseed = async () => {
    setReseedLoading(true);
    try {
      const res = await DbService.seedAllContent((p) => setReseedProgress({ ...p }));
      if (onRefreshData) onRefreshData();
      const synced = Object.values(res.results).filter((r) => r.status === 'synced').length;
      const total = Object.keys(res.results).length;
      notify(
        synced === total
          ? `Full database re-seed 100% complete (${synced}/${total} sections synced to Firestore & local cache).`
          : `Database re-seed 100% complete (local cache restored; ${synced}/${total} synced to Firestore).`
      );
    } catch (err: any) {
      notify(`Re-seed failed: ${err?.message || 'Unknown error'}`);
    } finally {
      setReseedLoading(false);
    }
  };

  const featureMetadata: Array<{
    key: keyof SystemSettings['features'];
    title: string;
    description: string;
    tabId: string;
    category: '3D & Chemistry' | 'AI Intelligence' | 'Clinical & Practice' | 'Academic & Learning';
  }> = [
    {
      key: 'lab3D',
      title: '3D Equipment Laboratory',
      description: 'WebGL interactive 3D pharmaceutical machinery with material analysis & process kinematics',
      tabId: '3d-equipment-lab',
      category: '3D & Chemistry',
    },
    {
      key: 'chemicalStructures',
      title: 'Chemical Structures & SAR',
      description: 'Interactive SMILES 2D/3D structure visualizer, molecular weight, logP & pharmacophore SAR',
      tabId: 'structures',
      category: '3D & Chemistry',
    },
    {
      key: 'compoundsDatabase',
      title: 'Chemical Compound Database',
      description: 'APIs, excipients, compendial CAS database with 3D conformations',
      tabId: 'compounds',
      category: '3D & Chemistry',
    },
    {
      key: 'aiPharmacyNotes',
      title: 'AI Pharmacy Notes Generator',
      description: 'PCI 2024 regulation-aligned syllabus note synthesis with references & diagrams',
      tabId: 'pharmacy-notes',
      category: 'AI Intelligence',
    },
    {
      key: 'aiWritingStudio',
      title: 'AI Writing Studio & Research Pro',
      description: 'Clinical monograph editor, automated literature referencing, and journal formatting',
      tabId: 'writing-studio',
      category: 'AI Intelligence',
    },
    {
      key: 'aiDetector',
      title: 'AI Writing & Plagiarism Detector',
      description: 'Multi-metric lexical perplexity and burstiness analyzer for academic integrity',
      tabId: 'ai-detector',
      category: 'AI Intelligence',
    },
    {
      key: 'ddiAnalyzer',
      title: 'Prescription DDI Analyzer',
      description: 'Multi-drug interaction engine with CYP450 liver enzyme matrix and contraindication alerts',
      tabId: 'ddi',
      category: 'Clinical & Practice',
    },
    {
      key: 'medicinesDatabase',
      title: 'Commercial Medicine Database',
      description: 'Rx/OTC commercial formulations, dosage forms, manufacturers, and pack sizes',
      tabId: 'medicines',
      category: 'Clinical & Practice',
    },
    {
      key: 'drugMonographs',
      title: 'Drug Information Monographs',
      description: 'Compendial pharmacology, pharmacokinetics, indications, dosage, and black-box warnings',
      tabId: 'drugs',
      category: 'Clinical & Practice',
    },
    {
      key: 'pharmacovigilance',
      title: 'Pharmacovigilance & ADR Safety',
      description: 'Adverse event reporting, safety signals, post-market surveillance, and recall logs',
      tabId: 'pharmacovigilance',
      category: 'Clinical & Practice',
    },
    {
      key: 'industrialPharmacy',
      title: 'Industrial Pharmacy & GMP Hub',
      description: 'Cleanroom HVAC, tablet compression, packaging lines, and cGMP compliance check-sheets',
      tabId: 'industrial-pharmacy',
      category: 'Clinical & Practice',
    },
    {
      key: 'examPrep',
      title: 'Exam Prep Center (GPAT/NIPER)',
      description: 'Timed practice exams, question bank with compendial rationales, score analytics',
      tabId: 'exam-prep',
      category: 'Academic & Learning',
    },
    {
      key: 'flashcards',
      title: 'Flashcards & Spaced Repetition',
      description: 'Active recall decks with Leitner spaced repetition scheduling and mastery tracking',
      tabId: 'flashcards',
      category: 'Academic & Learning',
    },
    {
      key: 'qaForum',
      title: 'Q&A Academic Forum',
      description: 'Community case discussion forum with peer answers, upvotes, and moderator verifications',
      tabId: 'qa',
      category: 'Academic & Learning',
    },
    {
      key: 'researchLab',
      title: 'Research & Drug Discovery Lab',
      description: 'Biological targets, virtual screening, molecular docking, and formulation notebooks',
      tabId: 'research-lab',
      category: 'Academic & Learning',
    },
    {
      key: 'compendialGlossary',
      title: 'Compendial Glossary & Dictionary',
      description: 'A-Z USP/BP/IP pharmaceutical terminology, acronyms, and standard definitions',
      tabId: 'glossary',
      category: 'Academic & Learning',
    },
    {
      key: 'pharmaFeed',
      title: 'Personalized Academic Feed',
      description: 'Tailored research updates, clinical alerts, and daily high-yield pharmacy questions',
      tabId: 'feed',
      category: 'Academic & Learning',
    },
    {
      key: 'careerCenter',
      title: 'Pharma Career & Fellowship Center',
      description: 'Industry fellowships, residency listings, clinical research roles, and company guides',
      tabId: 'career-center',
      category: 'Clinical & Practice',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin bg-slate-900/90 p-2 rounded-2xl border border-slate-800">
        {[
          { id: 'features', label: 'Feature Switchboard', icon: Sliders, badge: 'All 18 Functions' },
          { id: 'gamification-payments', label: 'Game & Payments Control', icon: DollarSign, badge: settings.gamification?.playWithMoneyEnabled ? 'MONEY ACTIVE' : undefined },
          { id: 'ui-experience', label: 'UI Control', icon: Eye, badge: 'Display' },
          { id: 'lab3d', label: '3D Lab & Materials', icon: Box, badge: 'Deep Controls' },
          { id: 'broadcast', label: 'Broadcast & Banners', icon: Megaphone, badge: settings.broadcast.active ? 'ACTIVE' : undefined },
          { id: 'ai-engine', label: 'AI Engine & Sensitivity', icon: Cpu, badge: settings.aiEngineConfig.mode },
          { id: 'database', label: 'Data & Backup', icon: Database, badge: undefined },
          { id: 'roles', label: 'Role & User Simulator', icon: UserCheck, badge: user?.role || 'Guest' },
        ].map((tab) => {
          const Icon = tab.icon;
          const isSel = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-2 ${
                isSel
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-950/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold uppercase ${
                    tab.badge === 'ACTIVE'
                      ? 'bg-emerald-500 text-slate-950 animate-pulse'
                      : isSel
                      ? 'bg-rose-700 text-white'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 1. FEATURE SWITCHBOARD TAB */}
      {activeSubTab === 'features' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-rose-400" />
                  Live Platform Feature Switchboard
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Instantly toggle, enable, or disable any module or functional subsystem across RxScholar. Changes apply in real-time.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleEnableAllFeatures}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Enable All</span>
                </button>
                <button
                  onClick={handleDisableAllNonCore}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Minimal Mode</span>
                </button>
              </div>
            </div>

            {/* Feature Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-2">
              {featureMetadata.map((f) => {
                const isEnabled = settings.features[f.key];
                return (
                  <div
                    key={f.key}
                    className={`p-4 rounded-xl border transition-all ${
                      isEnabled
                        ? 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                        : 'bg-slate-950/30 border-rose-950/40 opacity-70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex-1 min-w-0">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                          {f.category}
                        </span>
                        <h4 className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                          <span>{f.title}</span>
                        </h4>
                      </div>

                      {/* Toggle Switch */}
                      <button
                        onClick={() => handleToggleFeature(f.key)}
                        role="switch"
                        aria-checked={isEnabled}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                          isEnabled ? 'bg-emerald-500' : 'bg-slate-700'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                            isEnabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed mb-3">
                      {f.description}
                    </p>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[10px]">
                      <span
                        className={`font-mono font-semibold px-2 py-0.5 rounded-full ${
                          isEnabled
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        }`}
                      >
                        {isEnabled ? '● Active' : '○ Disabled'}
                      </span>

                      {onNavigateToTab && (
                        <button
                          onClick={() => onNavigateToTab(f.tabId)}
                          className="text-slate-400 hover:text-white flex items-center gap-1 transition cursor-pointer"
                        >
                          <span>Open View</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2. 3D LAB & MATERIAL CONTROLS TAB */}
      {activeSubTab === 'lab3d' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
            <div className="border-b border-slate-800 pb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Box className="w-5 h-5 text-sky-400" />
                3D Pharmaceutical Equipment Laboratory Controller
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Configure default 3D rendering modes, Material View color-coded categorizations, compendial disclaimers, and camera kinematics.
              </p>
            </div>

            {/* Section 1: Default Visualization Mode */}
            <div className="space-y-3">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block">
                Default 3D Visualization Mode
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {[
                  { id: 'realistic', label: 'Realistic 3D', desc: 'Physically-based metallic shaders' },
                  { id: 'material', label: 'Material View', desc: 'Color-coded ASME metallurgy' },
                  { id: 'exploded', label: 'Exploded View', desc: 'Disassembled kinematic stack' },
                  { id: 'xray', label: 'X-Ray / Internal', desc: 'Semi-transparent housings' },
                  { id: 'schematic', label: 'Schematic', desc: 'High-contrast line geometry' },
                  { id: 'process', label: 'Process Flow', desc: 'Sequential pharmaceutical steps' },
                ].map((mode) => {
                  const isSel = settings.lab3DConfig.defaultVisualizationMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      onClick={() => {
                        systemControlService.update3DConfig({
                          defaultVisualizationMode: mode.id as any,
                        });
                        notify(`Default 3D visualization mode set to: ${mode.label}`);
                      }}
                      className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                        isSel
                          ? 'bg-sky-600/20 border-sky-500 text-white shadow-md shadow-sky-950/40'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      <div className="text-xs font-bold text-white mb-0.5">{mode.label}</div>
                      <div className="text-[10px] text-slate-400 leading-tight">{mode.desc}</div>
                      {isSel && (
                        <div className="mt-2 text-[9px] font-mono text-sky-400 font-bold">
                          ✓ ACTIVE DEFAULT
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Material View & Educational Disclaimer */}
            <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
                <div>
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                    <span>Material View & Compendial Educational Disclaimer</span>
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Controls whether the standardized 'Typical/representative material — verify against specific manufacturer model.' educational disclaimer is visible to students and regulatory auditors.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-300 font-medium">Show Disclaimer:</span>
                  <button
                    onClick={() => {
                      const next = !settings.lab3DConfig.materialDisclaimerVisible;
                      systemControlService.update3DConfig({ materialDisclaimerVisible: next });
                      notify(`3D Material View disclaimer banner is now ${next ? 'SHOWN' : 'HIDDEN'}.`);
                    }}
                    role="switch"
                    aria-checked={settings.lab3DConfig.materialDisclaimerVisible}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                      settings.lab3DConfig.materialDisclaimerVisible ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                        settings.lab3DConfig.materialDisclaimerVisible ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Disclaimer Text Editor */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-300">
                  Disclaimer Banner Copy (Displayed at top of 3D Material Mode)
                </label>
                <div className="flex gap-2">
                  <textarea
                    rows={2}
                    value={disclaimerDraft}
                    onChange={(e) => setDisclaimerDraft(e.target.value)}
                    className="flex-1 p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-hidden focus:border-sky-500"
                  />
                  <button
                    onClick={handleSaveDisclaimer}
                    className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-xl self-end transition cursor-pointer"
                  >
                    Save Copy
                  </button>
                </div>
              </div>

              {/* Live Preview of Disclaimer Banner */}
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-start gap-2.5">
                <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <span className="font-bold text-[10px] uppercase tracking-wider block text-amber-400 mb-0.5">
                    Live Banner Preview (Material View Mode):
                  </span>
                  <span className="text-[11px] leading-relaxed italic">{disclaimerDraft}</span>
                </div>
              </div>
            </div>

            {/* Section 3: 3D Viewport Physics & Kinematics */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Rotation & Hover Settings */}
              <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-4">
                <h4 className="text-xs font-bold text-white">Viewport Physics & Auto-Orbit</h4>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">Auto-Rotate Models by Default:</span>
                  <input
                    type="checkbox"
                    checked={settings.lab3DConfig.autoRotateDefault}
                    onChange={(e) => {
                      systemControlService.update3DConfig({ autoRotateDefault: e.target.checked });
                      notify(`Auto-rotate default set to: ${e.target.checked ? 'ON' : 'OFF'}`);
                    }}
                    className="w-4 h-4 accent-sky-500 rounded cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>Auto-Rotation Speed:</span>
                    <span className="font-mono text-sky-400 font-bold">{settings.lab3DConfig.rotationSpeed}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.2"
                    max="3.0"
                    step="0.2"
                    value={settings.lab3DConfig.rotationSpeed}
                    onChange={(e) => {
                      systemControlService.update3DConfig({ rotationSpeed: parseFloat(e.target.value) });
                    }}
                    className="w-full accent-sky-500 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">Smart Component Hover Raycasting:</span>
                  <input
                    type="checkbox"
                    checked={settings.lab3DConfig.componentHoverInspectionEnabled}
                    onChange={(e) => {
                      systemControlService.update3DConfig({ componentHoverInspectionEnabled: e.target.checked });
                      notify(`Component hover raycasting set to: ${e.target.checked ? 'ENABLED' : 'DISABLED'}`);
                    }}
                    className="w-4 h-4 accent-sky-500 rounded cursor-pointer"
                  />
                </div>
              </div>

              {/* Exploded Stacking & Highlights */}
              <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-4">
                <h4 className="text-xs font-bold text-white">Exploded View & Sanitary Highlight</h4>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>Exploded Displacement Multiplier:</span>
                    <span className="font-mono text-sky-400 font-bold">{settings.lab3DConfig.explodedOffsetMultiplier}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="2.5"
                    step="0.1"
                    value={settings.lab3DConfig.explodedOffsetMultiplier}
                    onChange={(e) => {
                      systemControlService.update3DConfig({ explodedOffsetMultiplier: parseFloat(e.target.value) });
                    }}
                    className="w-full accent-sky-500 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">Sanitary Pharma Contact Glow:</span>
                  <input
                    type="checkbox"
                    checked={settings.lab3DConfig.sanitaryEmissiveHighlight}
                    onChange={(e) => {
                      systemControlService.update3DConfig({ sanitaryEmissiveHighlight: e.target.checked });
                      notify(`Sanitary contact glow set to: ${e.target.checked ? 'ENABLED' : 'DISABLED'}`);
                    }}
                    className="w-4 h-4 accent-sky-500 rounded cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">Directional Shadow Mapping:</span>
                  <input
                    type="checkbox"
                    checked={settings.lab3DConfig.shadowsEnabled}
                    onChange={(e) => {
                      systemControlService.update3DConfig({ shadowsEnabled: e.target.checked });
                      notify(`Shadow mapping set to: ${e.target.checked ? 'ENABLED' : 'DISABLED'}`);
                    }}
                    className="w-4 h-4 accent-sky-500 rounded cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Quick Model Selector to Jump into 3D Lab */}
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300 block">
                Compendial Equipment Models ({ALL_3D_EQUIPMENT.length} Registered)
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_3D_EQUIPMENT.map((eq) => (
                  <button
                    key={eq.id}
                    onClick={() => {
                      systemControlService.update3DConfig({ activeLabModelId: eq.id });
                      if (onNavigateToTab) onNavigateToTab('3d-equipment-lab');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium border border-slate-700/60 flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <span>{eq.name}</span>
                    <span className="text-[10px] text-slate-500 font-mono">({eq.components?.length || 0} pts)</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. BROADCAST & EMERGENCY ANNOUNCEMENTS TAB */}
      {activeSubTab === 'broadcast' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
            <div className="border-b border-slate-800 pb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-amber-400" />
                Live Broadcast & Emergency Alert Publisher
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Publish instantaneous announcements, maintenance alerts, or clinical warnings that appear prominently at the top of all user screens.
              </p>
            </div>

            {/* Live Status Pill */}
            <div className="flex items-center justify-between p-4 rounded-xl bg-slate-950 border border-slate-800">
              <div>
                <span className="text-xs font-bold text-white block">Current Broadcast State:</span>
                <span className="text-xs text-slate-400">
                  {settings.broadcast.active
                    ? 'Active banner currently visible to all platform users.'
                    : 'No global broadcast banner is currently displayed.'}
                </span>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-mono font-bold border ${
                  settings.broadcast.active
                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30 animate-pulse'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}
              >
                {settings.broadcast.active ? '● LIVE ACTIVE' : '○ INACTIVE'}
              </span>
            </div>

            {/* Broadcast Editor Form */}
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">
                  Announcement Message Content
                </label>
                <textarea
                  rows={3}
                  value={broadcastDraftMessage}
                  onChange={(e) => setBroadcastDraftMessage(e.target.value)}
                  placeholder="Enter important alert message for students, faculty, and clinical users..."
                  className="w-full p-3 bg-slate-950 border border-slate-700 rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-hidden focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">
                    Alert Urgency Level
                  </label>
                  <select
                    value={broadcastDraftLevel}
                    onChange={(e) => setBroadcastDraftLevel(e.target.value as any)}
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-200 focus:outline-hidden focus:border-amber-500"
                  >
                    <option value="info">🔵 Informational (Blue/Cyan)</option>
                    <option value="success">🟢 Operational / Success (Emerald)</option>
                    <option value="warning">🟡 Scheduled Maintenance / Warning (Amber)</option>
                    <option value="critical">🔴 Critical Clinical Alert / Emergency (Rose)</option>
                  </select>
                </div>

                <div className="flex items-center gap-3 pt-6">
                  <input
                    type="checkbox"
                    id="broadcast-dismissible"
                    checked={broadcastDraftDismissible}
                    onChange={(e) => setBroadcastDraftDismissible(e.target.checked)}
                    className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                  />
                  <label htmlFor="broadcast-dismissible" className="text-xs text-slate-300 cursor-pointer">
                    Allow users to dismiss the banner
                  </label>
                </div>
              </div>

              {/* Live Preview */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  Live Banner Preview:
                </span>
                <div
                  className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                    broadcastDraftLevel === 'critical'
                      ? 'bg-rose-950/50 border-rose-500/50 text-rose-200'
                      : broadcastDraftLevel === 'warning'
                      ? 'bg-amber-950/50 border-amber-500/50 text-amber-200'
                      : broadcastDraftLevel === 'success'
                      ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                      : 'bg-sky-950/50 border-sky-500/50 text-sky-200'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Megaphone className="w-4 h-4 shrink-0" />
                    <span className="font-medium">{broadcastDraftMessage || 'No text entered...'}</span>
                  </div>
                  {broadcastDraftDismissible && (
                    <span className="text-[10px] text-slate-400 hover:text-white cursor-pointer">
                      ✕
                    </span>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => handleSaveBroadcast(true)}
                  className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-amber-950/40 transition cursor-pointer flex items-center gap-2"
                >
                  <Megaphone className="w-4 h-4" />
                  <span>Publish Broadcast Now</span>
                </button>

                {settings.broadcast.active && (
                  <button
                    onClick={() => handleSaveBroadcast(false)}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl border border-slate-700 transition cursor-pointer flex items-center gap-2"
                  >
                    <X className="w-4 h-4" />
                    <span>Deactivate Banner</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. AI ENGINE & DETECTION SENSITIVITY TAB */}
      {activeSubTab === 'ai-engine' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
            <div className="border-b border-slate-800 pb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Cpu className="w-5 h-5 text-indigo-400" />
                AI Intelligence & Detector Engine Configuration
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Configure processing modes for AI Pharmacy Notes, AI Writing Studio, and AI Plagiarism Detection sensitivity thresholds.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* AI Processing Mode */}
              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
                <h4 className="text-xs font-bold text-white">AI Generation Routing Mode</h4>
                <div className="space-y-2">
                  {[
                    { id: 'hybrid', label: 'Hybrid Mode (Recommended)', desc: 'Fast local compendial cache with live server API fallback' },
                    { id: 'gemini-live', label: 'Full Gemini AI Live API', desc: 'Direct live LLM calls for all notes & research' },
                    { id: 'deterministic-mock', label: 'Deterministic Offline Engine', desc: 'Pre-computed compendial notes (Zero API calls)' },
                  ].map((m) => (
                    <label
                      key={m.id}
                      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                        settings.aiEngineConfig.mode === m.id
                          ? 'bg-indigo-950/30 border-indigo-500 text-white'
                          : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:bg-slate-800'
                      }`}
                    >
                      <input
                        type="radio"
                        name="aiMode"
                        checked={settings.aiEngineConfig.mode === m.id}
                        onChange={() => {
                          systemControlService.updateAIEngineConfig({ mode: m.id as any });
                          notify(`AI Generation Mode updated to: ${m.label}`);
                        }}
                        className="mt-0.5 accent-indigo-500"
                      />
                      <div>
                        <div className="text-xs font-bold text-white">{m.label}</div>
                        <div className="text-[11px] text-slate-400">{m.desc}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* AI Sensitivity & Thresholds */}
              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-4">
                <h4 className="text-xs font-bold text-white">AI Writing Detector Sensitivity</h4>
                <div className="space-y-2">
                  {[
                    { id: 'lenient', label: 'Lenient (60% Threshold)', desc: 'Allows mild AI-assisted phrasing with lower false alarms' },
                    { id: 'balanced', label: 'Balanced (40% Standard)', desc: 'Default academic threshold for university theses' },
                    { id: 'strict', label: 'Strict (20% Regulatory)', desc: 'High sensitivity for peer-reviewed journal submissions' },
                  ].map((s) => (
                    <label
                      key={s.id}
                      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                        settings.aiEngineConfig.detectorSensitivity === s.id
                          ? 'bg-rose-950/30 border-rose-500 text-white'
                          : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:bg-slate-800'
                      }`}
                    >
                      <input
                        type="radio"
                        name="detectorSensitivity"
                        checked={settings.aiEngineConfig.detectorSensitivity === s.id}
                        onChange={() => {
                          systemControlService.updateAIEngineConfig({ detectorSensitivity: s.id as any });
                          notify(`AI Detector sensitivity set to: ${s.label}`);
                        }}
                        className="mt-0.5 accent-rose-500"
                      />
                      <div>
                        <div className="text-xs font-bold text-white">{s.label}</div>
                        <div className="text-[11px] text-slate-400">{s.desc}</div>
                      </div>
                    </label>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-slate-200 font-bold block">Bypass Studio Paywall</span>
                    <span className="text-[11px] text-slate-400">Allow free unlimited AI words for testing</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.aiEngineConfig.bypassStudioPaywall}
                    onChange={(e) => {
                      systemControlService.updateAIEngineConfig({ bypassStudioPaywall: e.target.checked });
                      notify(`Studio paywall bypass set to: ${e.target.checked ? 'ENABLED' : 'DISABLED'}`);
                    }}
                    className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. DATABASE & BACKUP TAB */}
      {activeSubTab === 'database' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
            <div className="border-b border-slate-800 pb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Database className="w-5 h-5 text-emerald-400" />
                Database Pipeline, Reseed & Snapshots
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Full administrative backup, snapshot export/import, cache purge, and standard compendial dataset restoration.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* 1. Reseed Database */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between space-y-3">
                <div>
                  <RefreshCw className="w-6 h-6 text-emerald-400 mb-2" />
                  <h4 className="text-xs font-bold text-white">Full Database Reseed</h4>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Repopulate clinical notes, MCQs, drug monographs, and chemical compounds with latest standards.
                  </p>
                </div>
                <button
                  disabled={reseedLoading}
                  onClick={handleTriggerReseed}
                  className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {reseedLoading ? (
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {reseedLoading ? `Reseeding ${reseedProgress?.overallPercent ?? 0}%` : 'Reseed All'}
                  </span>
                </button>
              </div>

              {/* 2. Export Backup */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between space-y-3">
                <div>
                  <Download className="w-6 h-6 text-sky-400 mb-2" />
                  <h4 className="text-xs font-bold text-white">Export Database Backup</h4>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Download full JSON snapshot including local cache, settings, and study progress.
                  </p>
                </div>
                <button
                  onClick={handleExportBackup}
                  className="w-full py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .json</span>
                </button>
              </div>

              {/* 3. Import Backup */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between space-y-3">
                <div>
                  <Upload className="w-6 h-6 text-amber-400 mb-2" />
                  <h4 className="text-xs font-bold text-white">Restore Snapshot</h4>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Restore previously exported system state and custom content configuration.
                  </p>
                </div>
                <button
                  onClick={() => setShowImportModal(true)}
                  className="w-full py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Restore from JSON</span>
                </button>
              </div>

              {/* 4. Purge Cache */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col justify-between space-y-3">
                <div>
                  <Trash2 className="w-6 h-6 text-rose-400 mb-2" />
                  <h4 className="text-xs font-bold text-white">Purge Client Cache</h4>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Clear stale offline IndexedDB caches, session storage, and reset to defaults.
                  </p>
                </div>
                <button
                  onClick={() => {
                    if (confirm('Clear client cache and reset local session?')) {
                      systemControlService.purgeAllClientCache();
                      notify('Client storage purged.');
                      window.location.reload();
                    }
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Purge Cache</span>
                </button>
              </div>
            </div>

            {/* Per-Section Independent Database Reset & Live Progress Center */}
            <div className="pt-4 border-t border-slate-800 space-y-3">
              <div>
                <h4 className="text-sm font-bold text-white">
                  Per-Section Database Reset & Live Progress
                </h4>
                <p className="text-[11px] text-slate-400">
                  Reset or re-seed any individual section independently with live task percentages and transparent local vs. Firestore sync status.
                </p>
              </div>
              <AdminDatabaseResetCenter
                onRefreshData={onRefreshData}
                onSetStatusMessage={onSetStatusMessage}
              />
            </div>
          </div>
        </div>
      )}

      {/* 6. ROLE & USER SIMULATOR TAB */}
      {activeSubTab === 'roles' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
            <div className="border-b border-slate-800 pb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-purple-400" />
                Live User Role & Permissions Simulator
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Instantly switch roles in 1 click to test features, permissions, and views from the perspective of different user personas.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {[
                { role: 'student', title: 'Pharmacy Student', desc: 'Standard access to notes, flashcards, MCQs, and exam prep modules' },
                { role: 'pharmacist', title: 'Licensed Pharmacist', desc: 'Access to clinical DDI matrix, ADR reporting, and monograph monographs' },
                { role: 'faculty', title: 'Academic Faculty / Professor', desc: 'Course management, syllabus curriculum, and question generation tools' },
                { role: 'moderator', title: 'Content Moderator', desc: 'Submissions review, reporting queues, and user flagged content moderation' },
                { role: 'admin', title: 'Platform Administrator', desc: 'Full platform management, syllabus editing, and broadcast notifications' },
                { role: 'super_admin', title: 'Master Super Administrator', desc: 'Complete unrestricted control over security, accounts, payments, and 3D simulation' },
              ].map((item) => {
                const isActiveRole = user?.role === item.role;
                return (
                  <div
                    key={item.role}
                    className={`p-4 rounded-xl border transition ${
                      isActiveRole
                        ? 'bg-purple-950/40 border-purple-500 text-white shadow-lg shadow-purple-950/40'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <h4 className="text-xs font-bold text-white capitalize">{item.title}</h4>
                      {isActiveRole ? (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-bold border border-purple-500/30">
                          Active Persona
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[11px] text-slate-400 mb-3 leading-relaxed">{item.desc}</p>
                    <button
                      disabled={isActiveRole}
                      onClick={() => {
                        switchDemoRole(item.role as UserRole);
                        notify(`Switched active test persona to: ${item.title}`);
                      }}
                      className={`w-full py-1.5 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        isActiveRole
                          ? 'bg-purple-600 text-white'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      {isActiveRole ? 'Currently Active' : `Impersonate ${item.title}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* GAMIFICATION & PAYMENTS SUBTAB */}
      {activeSubTab === 'gamification-payments' && (
        <div className="space-y-6">
          {/* Game Features: Play with Money & Daily Rewards */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Flame className="w-5 h-5 text-amber-400" />
                  Gamification & Monetization Controls
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Manage interactive competitive quiz modes, cash stakes, daily login reward schedules, and engagement streak incentives.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-300 font-medium">Play with Money:</span>
                <button
                  onClick={() => {
                    const current = settings.gamification?.playWithMoneyEnabled || false;
                    systemControlService.updateGamification({ playWithMoneyEnabled: !current });
                    notify(`Play with Money feature has been ${!current ? 'ACTIVATED' : 'DEACTIVATED'}.`);
                  }}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition ${
                    settings.gamification?.playWithMoneyEnabled
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/40'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {settings.gamification?.playWithMoneyEnabled ? 'ENABLED (LIVE CASH)' : 'DISABLED'}
                </button>
              </div>
            </div>

            {/* Money Quizzes Parameters */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Minimum Entry Stake ($ / ₹)
                </label>
                <input
                  type="number"
                  min={1}
                  value={settings.gamification?.playWithMoneyMinEntry || 5}
                  onChange={(e) => {
                    const val = parseInt(e.target.value) || 1;
                    systemControlService.updateGamification({ playWithMoneyMinEntry: val });
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-slate-200"
                />
                <p className="text-[11px] text-slate-500 mt-1">Lowest buy-in required for cash tournaments.</p>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Maximum Entry Stake ($ / ₹)
                </label>
                <input
                  type="number"
                  min={5}
                  value={settings.gamification?.playWithMoneyMaxEntry || 50}
                  onChange={(e) => {
                    const val = parseInt(e.target.value) || 50;
                    systemControlService.updateGamification({ playWithMoneyMaxEntry: val });
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-slate-200"
                />
                <p className="text-[11px] text-slate-500 mt-1">Highest allowed bet or tournament buy-in.</p>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  7-Day Streak Bonus Multiplier
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={1.0}
                  max={5.0}
                  value={settings.gamification?.streakBonusMultiplier || 1.5}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value) || 1.5;
                    systemControlService.updateGamification({ streakBonusMultiplier: val });
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-slate-200"
                />
                <p className="text-[11px] text-slate-500 mt-1">Multiplier applied when user reaches Day 7.</p>
              </div>
            </div>

            {/* Daily Reward Amounts (Day 1 - Day 7) */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
              <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Daily Login Reward Amounts (Day 1 to Day 7 Coins)
              </h4>
              <p className="text-xs text-slate-400">
                Configure exact RxCoins/Credit rewards granted to students upon daily streak check-in.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2 pt-2">
                {(settings.gamification?.dailyRewards || [50, 100, 150, 200, 300, 500, 1000]).map((amount, idx) => (
                  <div key={idx} className="bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-center">
                    <span className="text-[10px] text-slate-400 font-bold block mb-1">Day {idx + 1}</span>
                    <input
                      type="number"
                      min={0}
                      value={amount}
                      onChange={(e) => {
                        const newAmount = parseInt(e.target.value) || 0;
                        const currentRewards = [...(settings.gamification?.dailyRewards || [50, 100, 150, 200, 300, 500, 1000])];
                        currentRewards[idx] = newAmount;
                        systemControlService.updateGamification({ dailyRewards: currentRewards });
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded p-1 text-center font-bold text-amber-400 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Additional Game Toggles */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl">
                <div>
                  <h5 className="text-xs font-bold text-slate-200">Daily Spin Wheel</h5>
                  <p className="text-[11px] text-slate-400">Allow users to spin for bonus study tokens.</p>
                </div>
                <button
                  onClick={() => {
                    const current = settings.gamification?.spinWheelEnabled ?? true;
                    systemControlService.updateGamification({ spinWheelEnabled: !current });
                  }}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition ${
                    settings.gamification?.spinWheelEnabled ?? true
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {settings.gamification?.spinWheelEnabled ?? true ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl">
                <div>
                  <h5 className="text-xs font-bold text-slate-200">Leaderboard Cash Prizes</h5>
                  <p className="text-[11px] text-slate-400">Award cash prizes to top 3 weekly pharmacy exam scorers.</p>
                </div>
                <button
                  onClick={() => {
                    const current = settings.gamification?.leaderboardPrizesEnabled ?? true;
                    systemControlService.updateGamification({ leaderboardPrizesEnabled: !current });
                  }}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition ${
                    settings.gamification?.leaderboardPrizesEnabled ?? true
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {settings.gamification?.leaderboardPrizesEnabled ?? true ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          </div>

          {/* Payment System Configuration */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-emerald-400" />
                  Payment Gateway & Financial Settlement Config
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Adjust active gateways, settlement currencies, platform take-rates, deposit limits, and withdrawal permissions.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Environment Mode:</span>
                <button
                  onClick={() => {
                    const current = settings.paymentSettings?.testMode ?? true;
                    systemControlService.updatePaymentSettings({ testMode: !current });
                    notify(`Payment system switched to ${!current ? 'TEST (SANDBOX)' : 'LIVE PRODUCTION'} mode.`);
                  }}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition ${
                    settings.paymentSettings?.testMode ?? true
                      ? 'bg-amber-600 text-white'
                      : 'bg-emerald-600 text-white shadow-md shadow-emerald-950/40'
                  }`}
                >
                  {settings.paymentSettings?.testMode ?? true ? 'TEST (SANDBOX)' : 'LIVE PRODUCTION'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Active Payment Processor
                </label>
                <select
                  value={settings.paymentSettings?.activeGateway || 'stripe'}
                  onChange={(e) => {
                    systemControlService.updatePaymentSettings({ activeGateway: e.target.value as any });
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-slate-200"
                >
                  <option value="stripe">Stripe (Global Credit/Debit)</option>
                  <option value="razorpay">Razorpay (UPI / NetBanking / Cards)</option>
                  <option value="both">Dual Gateway (Auto-route by region)</option>
                </select>
                <p className="text-[11px] text-slate-500 mt-1">Processor used during checkout and deposits.</p>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Settlement Currency
                </label>
                <select
                  value={settings.paymentSettings?.currency || 'USD'}
                  onChange={(e) => {
                    systemControlService.updatePaymentSettings({ currency: e.target.value as any });
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-slate-200"
                >
                  <option value="USD">USD ($) — United States Dollar</option>
                  <option value="INR">INR (₹) — Indian Rupee</option>
                  <option value="EUR">EUR (€) — Euro</option>
                  <option value="GBP">GBP (£) — British Pound</option>
                </select>
                <p className="text-[11px] text-slate-500 mt-1">Default denomination displayed to users.</p>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Platform Commission Fee (%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={25}
                  value={settings.paymentSettings?.platformFeePercentage ?? 2.5}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value) || 0;
                    systemControlService.updatePaymentSettings({ platformFeePercentage: val });
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-xs text-slate-200"
                />
                <p className="text-[11px] text-slate-500 mt-1">Take-rate retained on tournament pots.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl">
                <div>
                  <h5 className="text-xs font-bold text-slate-200">Withdrawals & Payouts</h5>
                  <p className="text-[11px] text-slate-400">Allow users to withdraw earnings to connected bank accounts.</p>
                </div>
                <button
                  onClick={() => {
                    const current = settings.paymentSettings?.payoutsEnabled ?? true;
                    systemControlService.updatePaymentSettings({ payoutsEnabled: !current });
                  }}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition ${
                    settings.paymentSettings?.payoutsEnabled ?? true
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {settings.paymentSettings?.payoutsEnabled ?? true ? 'ENABLED' : 'PAUSED'}
                </button>
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl">
                <div>
                  <h5 className="text-xs font-bold text-slate-200">Auto-Refund on Dispute</h5>
                  <p className="text-[11px] text-slate-400">Automatically freeze questioned funds and issue credit.</p>
                </div>
                <button
                  onClick={() => {
                    const current = settings.paymentSettings?.autoRefundOnDispute ?? true;
                    systemControlService.updatePaymentSettings({ autoRefundOnDispute: !current });
                  }}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition ${
                    settings.paymentSettings?.autoRefundOnDispute ?? true
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {settings.paymentSettings?.autoRefundOnDispute ?? true ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* UI MASTER CONTROL SUBTAB */}
      {activeSubTab === 'ui-experience' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
            <div className="border-b border-slate-800 pb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Eye className="w-5 h-5 text-indigo-400" />
                Global UI & Interaction Experience Controls
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Full administrative control over frontend features, study tools, real-time widgets, and compliance visual badges.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center justify-between p-4 bg-slate-950 border border-slate-800 rounded-xl">
                <div>
                  <h4 className="text-xs font-bold text-slate-100 flex items-center gap-2">
                    <Search className="w-4 h-4 text-indigo-400" />
                    Google Search Grounding in Global Search
                  </h4>
                  <p className="text-xs text-slate-400 mt-1">
                    Allows students to query real-time medical news and clinical alerts alongside local database.
                  </p>
                </div>
                <button
                  onClick={() => {
                    const current = settings.uiControls?.showSearchGrounding ?? true;
                    systemControlService.updateUiControls({ showSearchGrounding: !current });
                    notify(`Search Grounding UI widget ${!current ? 'ENABLED' : 'DISABLED'}.`);
                  }}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                    settings.uiControls?.showSearchGrounding ?? true
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {settings.uiControls?.showSearchGrounding ?? true ? 'ACTIVE' : 'HIDDEN'}
                </button>
              </div>

              <div className="flex items-center justify-between p-4 bg-slate-950 border border-slate-800 rounded-xl">
                <div>
                  <h4 className="text-xs font-bold text-slate-100 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-emerald-400" />
                    Pharmacopoeia Compliance Badges
                  </h4>
                  <p className="text-xs text-slate-400 mt-1">
                    Renders USP, BP, and IP compendial compliance status badges on MedicineDatabaseView monographs.
                  </p>
                </div>
                <button
                  onClick={() => {
                    const current = settings.uiControls?.showPharmacopoeiaBadges ?? true;
                    systemControlService.updateUiControls({ showPharmacopoeiaBadges: !current });
                    notify(`Pharmacopoeia Compliance badges ${!current ? 'ENABLED' : 'DISABLED'}.`);
                  }}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                    settings.uiControls?.showPharmacopoeiaBadges ?? true
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {settings.uiControls?.showPharmacopoeiaBadges ?? true ? 'ACTIVE' : 'HIDDEN'}
                </button>
              </div>

              <div className="flex items-center justify-between p-4 bg-slate-950 border border-slate-800 rounded-xl">
                <div>
                  <h4 className="text-xs font-bold text-slate-100 flex items-center gap-2">
                    <Download className="w-4 h-4 text-purple-400" />
                    Student Notes PDF Export Button
                  </h4>
                  <p className="text-xs text-slate-400 mt-1">
                    Permits students to download structured study notes as formatted print-ready PDFs.
                  </p>
                </div>
                <button
                  onClick={() => {
                    const current = settings.uiControls?.allowStudentNotesPdfExport ?? true;
                    systemControlService.updateUiControls({ allowStudentNotesPdfExport: !current });
                    notify(`PDF Export feature ${!current ? 'ENABLED' : 'DISABLED'}.`);
                  }}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                    settings.uiControls?.allowStudentNotesPdfExport ?? true
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {settings.uiControls?.allowStudentNotesPdfExport ?? true ? 'ACTIVE' : 'HIDDEN'}
                </button>
              </div>

              <div className="flex items-center justify-between p-4 bg-slate-950 border border-slate-800 rounded-xl">
                <div>
                  <h4 className="text-xs font-bold text-slate-100 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-cyan-400" />
                    Bookmarks Drag-and-Drop Reordering
                  </h4>
                  <p className="text-xs text-slate-400 mt-1">
                    Enables manual drag-and-drop sequencing of saved study items in BookmarksView.
                  </p>
                </div>
                <button
                  onClick={() => {
                    const current = settings.uiControls?.allowBookmarksReorder ?? true;
                    systemControlService.updateUiControls({ allowBookmarksReorder: !current });
                    notify(`Bookmarks Reorder ${!current ? 'ENABLED' : 'DISABLED'}.`);
                  }}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                    settings.uiControls?.allowBookmarksReorder ?? true
                      ? 'bg-cyan-600 text-white'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {settings.uiControls?.allowBookmarksReorder ?? true ? 'ACTIVE' : 'HIDDEN'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Snapshot Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Upload className="w-4 h-4 text-amber-400" />
                Restore Snapshot from JSON
              </h4>
              <button
                onClick={() => setShowImportModal(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <textarea
              rows={8}
              value={importJsonText}
              onChange={(e) => setImportJsonText(e.target.value)}
              placeholder="Paste previously exported backup JSON here..."
              className="w-full p-3 bg-slate-950 border border-slate-700 rounded-xl font-mono text-xs text-slate-200 placeholder-slate-600 focus:outline-hidden focus:border-amber-500"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={handleImportBackup}
                disabled={!importJsonText.trim()}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold rounded-xl disabled:opacity-50"
              >
                Execute Restore
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
