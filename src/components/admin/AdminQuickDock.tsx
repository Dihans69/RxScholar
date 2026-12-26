import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Box,
  Megaphone,
  UserCheck,
  RotateCcw,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  X,
  Layers,
  Sparkles,
  Eye,
  Check,
  RefreshCw,
} from 'lucide-react';
import {
  systemControlService,
  SystemSettings,
} from '../../services/systemControlService';
import { useAuth } from '../../context/AuthContext';
import { DbService } from '../../services/dbService';

interface AdminQuickDockProps {
  onOpenFullAdmin: () => void;
  onRefreshData?: () => void;
}

export const AdminQuickDock: React.FC<AdminQuickDockProps> = ({
  onOpenFullAdmin,
  onRefreshData,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [settings, setSettings] = useState<SystemSettings>(systemControlService.getSettings());
  const [activeTab, setActiveTab] = useState<'quick' | '3d' | 'broadcast'>('quick');
  const [reseedLoading, setReseedLoading] = useState(false);
  const [reseedPercent, setReseedPercent] = useState(0);
  const [reseedStatus, setReseedStatus] = useState('');
  const { user, switchDemoRole } = useAuth();

  useEffect(() => {
    const unsub = systemControlService.subscribe((newSettings) => {
      setSettings(newSettings);
    });
    return unsub;
  }, []);

  // Keyboard shortcut listener: Alt + A or Ctrl + Shift + A
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.altKey && e.key.toLowerCase() === 'a') || (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a')) {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleToggle = (key: keyof SystemSettings['features']) => {
    systemControlService.toggleFeature(key);
  };

  const handleToggle3DMaterial = () => {
    const nextMode = settings.lab3DConfig.defaultVisualizationMode === 'material' ? 'realistic' : 'material';
    systemControlService.update3DConfig({
      defaultVisualizationMode: nextMode,
      forceMaterialView: nextMode === 'material',
    });
  };

  const handleToggleDisclaimer = () => {
    systemControlService.update3DConfig({
      materialDisclaimerVisible: !settings.lab3DConfig.materialDisclaimerVisible,
    });
  };

  const handleQuickReseed = async () => {
    setReseedLoading(true);
    setReseedPercent(0);
    setReseedStatus('Starting...');
    try {
      const res = await DbService.seedAllContent((p) => {
        setReseedPercent(p.overallPercent);
        setReseedStatus(p.currentSectionLabel);
      });
      setReseedPercent(100);
      const synced = Object.values(res.results).filter((r) => r.status === 'synced').length;
      setReseedStatus(
        res.firebaseAuthActive ? `Done (${synced}/14 cloud)` : 'Done (local cache)'
      );
      if (onRefreshData) onRefreshData();
    } catch (e: any) {
      setReseedStatus(`Failed: ${e?.message || 'error'}`);
    } finally {
      setReseedLoading(false);
    }
  };

  return (
    <>
      {/* Floating Trigger Pill */}
      <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 select-none print:hidden">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={`flex items-center gap-2 px-3 py-2 rounded-full shadow-2xl transition-all border cursor-pointer ${
            isOpen
              ? 'bg-rose-600 text-white border-rose-500 scale-105'
              : 'bg-slate-900/90 hover:bg-slate-900 text-slate-200 border-slate-700/80 backdrop-blur-md hover:scale-105 hover:border-rose-500/50'
          }`}
          title="Toggle Admin Control Center (Shortcut: Alt+A)"
        >
          <div className="w-5 h-5 rounded-full bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400">
            <ShieldAlert className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold font-mono tracking-tight">Admin Controls</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-rose-500/20 text-rose-300 font-bold hidden sm:inline-block">
            Alt+A
          </span>
          {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Floating Flyout Panel */}
      {isOpen && (
        <div className="fixed bottom-16 right-4 z-40 w-96 max-w-[calc(100vw-2rem)] bg-slate-950/95 border border-slate-800 rounded-2xl shadow-2xl backdrop-blur-xl overflow-hidden animate-fade-in text-slate-100 flex flex-col max-h-[80vh]">
          {/* Header */}
          <div className="p-3.5 bg-gradient-to-r from-slate-900 to-slate-950 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-rose-600/30 border border-rose-500/40 flex items-center justify-center text-rose-400">
                <Sliders className="w-3.5 h-3.5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>Integrated Admin Controller</span>
                </h4>
                <p className="text-[10px] text-slate-400">Live system feature & 3D control</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={onOpenFullAdmin}
                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                title="Launch Full Screen Admin Dashboard"
              >
                <span>Console</span>
                <ExternalLink className="w-3 h-3" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Subtabs */}
          <div className="flex border-b border-slate-800/80 bg-slate-900/50 p-1 gap-1 text-[11px] font-semibold">
            {[
              { id: 'quick', label: 'Feature Toggles', icon: Sliders },
              { id: '3d', label: '3D & Materials', icon: Box },
              { id: 'broadcast', label: 'Broadcast', icon: Megaphone },
            ].map((t) => {
              const Icon = t.icon;
              const isSel = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id as any)}
                  className={`flex-1 py-1.5 px-2 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    isSel ? 'bg-slate-800 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab 1: Feature Toggles */}
          {activeTab === 'quick' && (
            <div className="p-3.5 space-y-3 overflow-y-auto custom-scrollbar">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Active Module Switchboard
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { key: 'lab3D', label: '3D Equipment Lab' },
                  { key: 'aiPharmacyNotes', label: 'AI Notes Gen' },
                  { key: 'aiWritingStudio', label: 'AI Studio Pro' },
                  { key: 'aiDetector', label: 'AI Plagiarism Det' },
                  { key: 'ddiAnalyzer', label: 'Prescription DDI' },
                  { key: 'chemicalStructures', label: 'Chemical SAR' },
                  { key: 'pharmacovigilance', label: 'Pharmacovigilance' },
                  { key: 'industrialPharmacy', label: 'Industrial Hub' },
                  { key: 'examPrep', label: 'GPAT/NIPER Prep' },
                  { key: 'flashcards', label: 'Flashcards' },
                  { key: 'qaForum', label: 'Q&A Forum' },
                  { key: 'pharmaFeed', label: 'Academic Feed' },
                ].map((item) => {
                  const isEnabled = settings.features[item.key as keyof SystemSettings['features']];
                  return (
                    <button
                      key={item.key}
                      onClick={() => handleToggle(item.key as any)}
                      className={`p-2 rounded-xl border text-left flex items-center justify-between transition cursor-pointer ${
                        isEnabled
                          ? 'bg-slate-900 border-emerald-500/40 text-slate-100 hover:border-emerald-400'
                          : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-700'
                      }`}
                    >
                      <span className="truncate pr-1 text-[11px] font-medium">{item.label}</span>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isEnabled ? 'bg-emerald-400' : 'bg-slate-600'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Quick Persona Impersonation */}
              <div className="pt-2 border-t border-slate-800">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-between">
                  <span>Impersonate Role:</span>
                  <span className="font-mono text-purple-400 font-bold capitalize">{user?.role || 'Guest'}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['student', 'pharmacist', 'faculty', 'super_admin'] as const).map((r) => (
                    <button
                      key={r}
                      onClick={() => switchDemoRole(r as any)}
                      className={`px-2 py-1 rounded-md text-[10px] font-semibold capitalize transition cursor-pointer ${
                        user?.role === r
                          ? 'bg-purple-600 text-white font-bold'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {r.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: 3D Lab & Material Controls */}
          {activeTab === '3d' && (
            <div className="p-3.5 space-y-3 overflow-y-auto custom-scrollbar text-xs">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                3D Laboratory Live Overrides
              </div>

              {/* Material View Toggle */}
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-bold text-white text-[11px]">Material View Mode</div>
                  <div className="text-[10px] text-slate-400">Color-coded compendial materials</div>
                </div>
                <button
                  onClick={handleToggle3DMaterial}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                    settings.lab3DConfig.defaultVisualizationMode === 'material'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {settings.lab3DConfig.defaultVisualizationMode === 'material' ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Disclaimer Banner Toggle */}
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-bold text-white text-[11px]">Representative Material Disclaimer</div>
                  <div className="text-[10px] text-slate-400">USP & ASME compliance banner</div>
                </div>
                <button
                  onClick={handleToggleDisclaimer}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                    settings.lab3DConfig.materialDisclaimerVisible
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {settings.lab3DConfig.materialDisclaimerVisible ? 'SHOWN' : 'HIDDEN'}
                </button>
              </div>

              {/* Auto Orbit & Shadows */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() =>
                    systemControlService.update3DConfig({
                      autoRotateDefault: !settings.lab3DConfig.autoRotateDefault,
                    })
                  }
                  className={`p-2 rounded-xl border text-center transition cursor-pointer ${
                    settings.lab3DConfig.autoRotateDefault
                      ? 'bg-sky-950/40 border-sky-500 text-sky-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="text-[10px] font-bold">Auto-Rotate</div>
                  <div className="text-[9px] font-mono">{settings.lab3DConfig.autoRotateDefault ? 'Enabled' : 'Disabled'}</div>
                </button>

                <button
                  onClick={() =>
                    systemControlService.update3DConfig({
                      sanitaryEmissiveHighlight: !settings.lab3DConfig.sanitaryEmissiveHighlight,
                    })
                  }
                  className={`p-2 rounded-xl border text-center transition cursor-pointer ${
                    settings.lab3DConfig.sanitaryEmissiveHighlight
                      ? 'bg-emerald-950/40 border-emerald-500 text-emerald-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="text-[10px] font-bold">Sanitary Glow</div>
                  <div className="text-[9px] font-mono">{settings.lab3DConfig.sanitaryEmissiveHighlight ? 'Enabled' : 'Disabled'}</div>
                </button>
              </div>
            </div>
          )}

          {/* Tab 3: Broadcast */}
          {activeTab === 'broadcast' && (
            <div className="p-3.5 space-y-3 overflow-y-auto custom-scrollbar text-xs">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Global Banner Notification
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                <span className="text-[11px] font-semibold text-slate-200">Broadcast Visible</span>
                <button
                  onClick={() =>
                    systemControlService.setBroadcast({ active: !settings.broadcast.active })
                  }
                  className={`px-3 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                    settings.broadcast.active
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {settings.broadcast.active ? 'ACTIVE' : 'INACTIVE'}
                </button>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px] text-slate-300 leading-relaxed italic">
                "{settings.broadcast.message}"
              </div>
            </div>
          )}

          {/* Bottom Fast Action Bar */}
          <div className="p-2.5 bg-slate-900/90 border-t border-slate-800 space-y-2">
            {(reseedLoading || reseedStatus) && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono text-emerald-300">
                  <span className="truncate">{reseedStatus}</span>
                  <span className="font-bold tabular-nums">{reseedPercent}%</span>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-150"
                    style={{ width: `${reseedPercent}%` }}
                  />
                </div>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <button
                disabled={reseedLoading}
                onClick={handleQuickReseed}
                className="flex-1 py-1.5 px-2 bg-slate-800 hover:bg-slate-700 text-emerald-400 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
              >
                {reseedLoading ? (
                  <div className="w-3 h-3 border-2 border-emerald-400/30 border-t-emerald-400 rounded-full animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                <span>{reseedLoading ? `Reseeding ${reseedPercent}%` : '1-Click Reseed DB'}</span>
              </button>

              <button
                onClick={() => {
                  systemControlService.resetToDefaults();
                }}
                className="py-1.5 px-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg text-[11px] font-semibold transition cursor-pointer"
                title="Reset System Controls to Default"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
