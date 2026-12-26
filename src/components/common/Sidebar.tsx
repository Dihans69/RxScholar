import React, { useState, useEffect } from 'react';
import {
  Home,
  BookOpen,
  CheckSquare,
  HelpCircle,
  Pill,
  Newspaper,
  Microscope,
  Compass,
  Bookmark,
  User,
  Shield,
  X,
  Sparkles,
  ChevronUp,
  ChevronDown,
  Sun,
  Moon,
  LogIn,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useMasterConfig } from '../../context/MasterConfigContext';
import { AdminSession, UserRole } from '../../types';
import { adminAuthService } from '../../services/adminAuthService';
import { AdSlotRenderer } from '../ads/AdSlotRenderer';

const isSafeLogoUrl = (url?: string): boolean => {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  openAuthModal?: () => void;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  openAuthModal,
  onCloseMobile,
}) => {
  const { user, bookmarks, switchDemoRole } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { config: masterConfig, getFeatureByTab } = useMasterConfig();
  const [roleSwitcherOpen, setRoleSwitcherOpen] = useState(false);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(adminAuthService.getSession());

  useEffect(() => {
    return adminAuthService.subscribe(setAdminSession);
  }, []);

  const handleNav = (tabId: string) => {
    setActiveTab(tabId);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const getInitials = (name?: string) => {
    if (!name) return 'RX';
    const parts = name.split(' ');
    if (parts.length > 1) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const learningLinks = [
    { id: 'home', label: 'Home', icon: '🏠' },
    { id: 'pharmacy-notes', label: 'AI Pharmacy Notes', icon: '⚡', badge: 'Syllabus' },
    { id: 'ai-detector', label: 'AI Writing Detector', icon: '🔍', badge: 'Detector' },
    { id: 'writing-studio', label: 'AI Writing Studio', icon: '✍️', badge: 'Pro' },
    { id: 'ppt-maker', label: 'PPT & Slide Maker', icon: '📽️', badge: 'PPTX' },
    { id: 'feed', label: 'Personalized Stream', icon: '✨', badge: 'For You' },
    { id: 'my-rxscholar', label: 'My RxScholar', icon: '📊', badge: 'Dashboard' },
    { id: 'exam-prep', label: 'Exam Prep Center', icon: '🎓', badge: 'GPAT/NIPER' },
    { id: 'explore', label: 'Explore Subjects', icon: '🧭' },
    { id: 'notes', label: 'Clinical Notes', icon: '📚' },
    { id: 'clinical-cases', label: 'Clinical Case Studies', icon: '🩺', badge: 'Cases' },
    { id: 'flashcards', label: 'Flashcards', icon: '🗂️', badge: 'Recall' },
    { id: 'mcqs', label: 'MCQs & Tests', icon: '📝' },
    { id: 'qa', label: 'Q&A Forum', icon: '❓' },
  ];

  const discoverLinks = [
    { id: 'structures', label: 'Chemical Structures & SAR', icon: '⚛️', badge: 'Interactive' },
    { id: 'glossary', label: 'Compendial Glossary', icon: '📖', badge: 'A-Z' },
    { id: 'compounds', label: 'Compound Database', icon: '🧪', badge: 'Chemical' },
    { id: 'medicines', label: 'Medicine Database', icon: '💊', badge: 'Rx/OTC' },
    { id: 'ai-compound', label: 'AI Compound Lab', icon: '🤖', badge: 'SAR/3D' },
    { id: 'drug-interactions', label: 'Drug Interactions DB', icon: '⚡', badge: 'DDI' },
    { id: 'ddi', label: 'Prescription DDI Analyzer', icon: '🔍' },
    { id: 'drugs', label: 'Drug Info Monographs', icon: '📋' },
  ];

  const researchIndustryLinks = [
    { id: 'discovery-ai', label: 'Discovery AI', icon: '🧬', badge: 'AI LAB' },
    { id: '3d-equipment-lab', label: 'Pharmaceutical Equipment Lab', icon: '🧊', badge: '3D LAB' },
    { id: 'research-academy', label: 'Research Academy', icon: '🎓', badge: 'Roadmap' },
    { id: 'research-lab', label: 'Research Lab', icon: '🔬', badge: 'Research' },
    { id: 'drug-lab', label: 'Drug Lab', icon: '💊', badge: 'Discovery' },
    { id: 'pharmacovigilance', label: 'Pharmacovigilance Center', icon: '🛡️', badge: 'Safety/ADR' },
    { id: 'industrial-pharmacy', label: 'Industrial Pharmacy', icon: '🏭', badge: 'GMP / QA' },
    { id: 'pharma-lab', label: 'Pharma Lab & SST', icon: '⚙️', badge: 'Instruments' },
    { id: 'news', label: 'Pharma News & Alerts', icon: '📰' },
    { id: 'research', label: 'Literature & Papers', icon: '📄' },
  ];

  const careerNetworkLinks = [
    { id: 'career-center', label: 'Career & Fellowships', icon: '💼', badge: 'Jobs' },
    { id: 'companies', label: 'Pharma Company DB', icon: '🏢', badge: 'Profiles' },
    { id: 'events', label: 'Conferences & Events', icon: '📅', badge: 'CPD' },
  ];

  const applyNavOverrides = <T extends { id: string; label: string; icon: string; badge?: string }>(items: T[]): T[] => {
    const navByTab = new Map(
      masterConfig.navigation
        .filter((n) => n.location === 'sidebar')
        .map((n) => [n.destinationTab, n])
    );
    return items
      .filter((item) => {
        const nav = navByTab.get(item.id);
        if (nav && (!nav.enabled || !nav.visible)) return false;
        const feat = getFeatureByTab(item.id);
        if (feat && (!feat.enabled || !feat.visible)) return false;
        return true;
      })
      .map((item) => {
        const nav = navByTab.get(item.id);
        const feat = getFeatureByTab(item.id);
        return {
          ...item,
          label: nav?.label || item.label,
          icon: nav?.icon || item.icon,
          badge: feat?.maintenanceMode ? 'Maint' : nav?.badge ?? item.badge,
        };
      });
  };

  const visibleLearningLinks = applyNavOverrides(learningLinks);
  const visibleDiscoverLinks = applyNavOverrides(discoverLinks);
  const visibleResearchLinks = applyNavOverrides(researchIndustryLinks);
  const visibleCareerLinks = applyNavOverrides(careerNetworkLinks);

  const customSidebarLinks = masterConfig.navigation
    .filter(
      (n) =>
        n.location === 'sidebar' &&
        n.enabled &&
        n.visible &&
        n.destinationTab.startsWith('custom-page:')
    )
    .sort((a, b) => a.order - b.order);

  const accountLinks: Array<{ id: string; label: string; icon: string; count?: number; badge?: string; badgeColor?: string }> = [
    ...(adminSession
      ? [{ id: 'admin', label: 'Admin Control Center', icon: '🛡️', badge: adminSession.role === 'SUB_ADMIN' ? 'Sub-Admin' : 'Master Admin', badgeColor: 'bg-rose-500/30 text-rose-300 border-rose-400/30' }]
      : []),
    { id: 'saved', label: 'Saved Library', icon: '🔖', count: bookmarks.length },
    { id: 'profile', label: 'My Profile', icon: '👤' },
  ];

  return (
    <aside className="w-64 bg-[#0F172A] text-white flex flex-col h-full border-r border-slate-800 shrink-0 select-none">
      {/* Brand Header */}
      <div className="p-5 flex items-center justify-between border-b border-slate-800/80">
        <button
          onClick={() => handleNav('home')}
          className="flex items-center gap-3 text-left group focus:outline-hidden"
        >
          {isSafeLogoUrl(masterConfig.branding.logoLightUrl) ? (
            <img
              src={masterConfig.branding.logoLightUrl}
              alt={masterConfig.appIdentity.appDisplayName}
              className="w-9 h-9 rounded-lg object-contain bg-slate-900 border border-slate-700"
            />
          ) : (
            <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center font-bold text-base text-white shadow-md shadow-blue-600/30 group-hover:bg-blue-500 transition">
              {masterConfig.branding.logoText || 'Rx'}
            </div>
          )}
          <div>
            <span className="text-lg font-bold tracking-tight text-white flex items-center gap-1">
              {masterConfig.appIdentity.appDisplayName || 'RxScholar'}
            </span>
            <span className="block text-[10px] text-slate-400 font-medium tracking-wide truncate max-w-[140px]">
              {masterConfig.appIdentity.tagline || 'High-Yield Pharmacy'}
            </span>
          </div>
        </button>

        {onCloseMobile && (
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 px-3 py-4 space-y-6 overflow-y-auto custom-scrollbar">
        {/* Learning Group */}
        <div>
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-3">
            Learning
          </div>
          <div className="space-y-1">
            {visibleLearningLinks.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`sidebar-nav-${item.id}`}
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-xs shadow-blue-600/20'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-sm">{item.icon}</span>
                    <span>{item.label}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Discover & Chemical Sciences Group */}
        <div>
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-3">
            Discover & Chemistry
          </div>
          <div className="space-y-1">
            {visibleDiscoverLinks.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`sidebar-nav-${item.id}`}
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-xs shadow-blue-600/20'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-sm">{item.icon}</span>
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold border border-blue-400/20">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Research & Industry Group */}
        <div>
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-3">
            Research & Industry
          </div>
          <div className="space-y-1">
            {visibleResearchLinks.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`sidebar-nav-${item.id}`}
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-xs shadow-blue-600/20'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-sm">{item.icon}</span>
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-400/20">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Career & Network Group */}
        <div>
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-3">
            Careers & Events
          </div>
          <div className="space-y-1">
            {visibleCareerLinks.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`sidebar-nav-${item.id}`}
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-xs shadow-blue-600/20'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-sm">{item.icon}</span>
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold border border-purple-400/20">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Published Pages from Master Page Builder */}
        {customSidebarLinks.length > 0 && (
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-3">
              Resources
            </div>
            <div className="space-y-1">
              {customSidebarLinks.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleNav(item.destinationTab)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:bg-slate-800/80 hover:text-white transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-sm">{item.icon || '📄'}</span>
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold border border-amber-400/20">
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Account & Management Group */}
        <div>
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-3">
            Workspace
          </div>
          <div className="space-y-1">
            {accountLinks.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`sidebar-nav-${item.id}`}
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-xs shadow-blue-600/20'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-sm">{item.icon}</span>
                    <span>{item.label}</span>
                  </div>
                  {item.count !== undefined && item.count > 0 && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-800 text-blue-400'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                  {item.badge && (
                    <span
                      className={`text-[9px] uppercase px-1.5 py-0.5 rounded font-bold border ${
                        item.badgeColor || 'bg-purple-500/30 text-purple-200 border-purple-400/30'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Compact Sidebar Advertisement Card */}
        <div className="pt-2">
          <AdSlotRenderer
            placement="sidebar-card"
            currentTab={activeTab}
            onNavigateTab={handleNav}
          />
        </div>
      </nav>

      {/* User Profile & Theme Tile at bottom */}
      <div className="p-3 border-t border-slate-800 relative bg-[#0F172A] space-y-2">
        {/* Quick Theme Toggle Row */}
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-800/60 border border-slate-700/50">
          <div className="flex items-center gap-2 text-slate-300">
            {isDark ? (
              <Moon className="w-3.5 h-3.5 text-indigo-400" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span className="text-[11px] font-medium text-slate-300">
              {isDark ? 'Dark Mode' : 'Light Mode'}
            </span>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Toggle theme, current is ${isDark ? 'Dark' : 'Light'}`}
            className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 transition cursor-pointer"
          >
            {isDark ? 'Light' : 'Dark'}
          </button>
        </div>

        {roleSwitcherOpen && (
          <div className="absolute bottom-full left-3 right-3 mb-2 bg-slate-800 border border-slate-700 rounded-xl p-2 shadow-2xl z-50 animate-fade-in space-y-1">
            {openAuthModal && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setRoleSwitcherOpen(false);
                    if (onCloseMobile) onCloseMobile();
                    openAuthModal();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 flex items-center gap-2 transition cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Sign In / Verified Login</span>
                </button>
                <div className="border-t border-slate-700/70 my-1" />
              </>
            )}
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 py-1 flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-amber-400" />
              <span>Switch Test Role</span>
            </div>
            {(['student', 'pharmacist', 'faculty'] as UserRole[]).map((r) => (
              <button
                key={r}
                onClick={() => {
                  switchDemoRole(r);
                  setRoleSwitcherOpen(false);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between capitalize transition cursor-pointer ${
                  user?.role === r
                    ? 'bg-blue-600 text-white font-bold'
                    : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                <span>{r.replace('_', ' ')}</span>
                {user?.role === r && (
                  <span className="text-[10px] text-blue-200">Active</span>
                )}
              </button>
            ))}
          </div>
        )}

        <div
          onClick={() => setRoleSwitcherOpen(!roleSwitcherOpen)}
          className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-800 cursor-pointer transition"
          title="Click to sign in or switch preview role"
        >
          <div className={`w-8 h-8 rounded-full border flex items-center justify-center text-xs font-bold shrink-0 ${
            adminSession
              ? 'bg-rose-500/30 border-rose-400/40 text-rose-200'
              : 'bg-blue-500/30 border-blue-400/40 text-blue-200'
          }`}>
            {adminSession ? getInitials(adminSession.displayName) : getInitials(user?.displayName)}
          </div>
          <div className="flex-1 overflow-hidden min-w-0">
            <p className="text-xs font-semibold text-slate-200 truncate">
              {adminSession ? adminSession.displayName : user?.displayName || 'Guest Scholar'}
            </p>
            <p className="text-[10px] text-slate-400 capitalize truncate flex items-center gap-1">
              <span className={`w-1.5 h-1.5 rounded-full inline-block ${adminSession ? 'bg-rose-400' : 'bg-emerald-400'}`}></span>
              {adminSession
                ? `${adminSession.role === 'SUB_ADMIN' ? 'Sub-Admin' : 'Master Admin'}`
                : `${user?.role || 'Guest'} Role`}
            </p>
          </div>
          <div className="text-slate-400 hover:text-slate-200">
            {roleSwitcherOpen ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};
