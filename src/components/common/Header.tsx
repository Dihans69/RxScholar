import React, { useState, useEffect } from 'react';
import {
  Search,
  Bookmark,
  Bell,
  User,
  PlusCircle,
  Menu,
  Sparkles,
  ChevronDown,
  LogOut,
  Shield,
  Moon,
  Sun,
  Layers,
  Clock,
  LogIn,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { adminAuthService } from '../../services/adminAuthService';
import { AdminSession, UserRole } from '../../types';

interface HeaderProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  openSearch: () => void;
  openCommandPalette?: () => void;
  openSubmitModal: () => void;
  openNotifications: () => void;
  openAuthModal: () => void;
  onToggleSidebar?: () => void;
  unreadNotificationsCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  setCurrentTab,
  openSearch,
  openCommandPalette,
  openSubmitModal,
  openNotifications,
  openAuthModal,
  onToggleSidebar,
  unreadNotificationsCount = 2,
}) => {
  const { user, logout, bookmarks, switchDemoRole } = useAuth();
  const { theme, isDark, toggleTheme } = useTheme();
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(adminAuthService.getSession());

  useEffect(() => {
    return adminAuthService.subscribe(setAdminSession);
  }, []);

  return (
    <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-4 sm:px-6 lg:px-8 shrink-0 z-30 transition-colors duration-200">
      {/* Left: Mobile Menu Button + Search Bar */}
      <div className="flex items-center gap-3 flex-1 max-w-xl">
        {onToggleSidebar && (
          <button
            onClick={onToggleSidebar}
            className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            aria-label="Toggle sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        <div className="relative w-full">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500">
            <Search className="w-4 h-4" />
          </span>
          <input
            type="text"
            readOnly
            onClick={openCommandPalette || openSearch}
            placeholder="Search projects, saved literature, targets, ELN, drugs... (Ctrl+K)"
            className="w-full pl-10 pr-10 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 border-none rounded-full text-xs sm:text-sm text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 transition-all cursor-pointer"
          />
          <button
            type="button"
            onClick={openCommandPalette || openSearch}
            className="hidden sm:inline-flex items-center absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 dark:text-slate-400 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-700 shadow-2xs hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
          >
            ⌘K
          </button>
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1.5 sm:gap-3 ml-4">
        {/* Show Admin Console link ONLY when already authenticated via the unified Login modal */}
        {adminSession && (
          <button
            onClick={() => setCurrentTab('admin')}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              currentTab === 'admin'
                ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-rose-600 dark:hover:text-rose-400'
            }`}
            title="Return to Admin Control Center"
          >
            <Shield className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            <span className="hidden sm:inline font-bold">Admin Console</span>
          </button>
        )}

        {/* Flashcards Quick Link */}
        <button
          onClick={() => setCurrentTab('flashcards')}
          className={`hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            currentTab === 'flashcards'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
          title="Flashcards & Spaced Repetition"
        >
          <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>Flashcards</span>
        </button>

        {/* Global Persistent Theme Toggle Switch */}
        <button
          id="header-theme-toggle"
          type="button"
          role="switch"
          aria-checked={isDark}
          aria-label={`Current theme is ${isDark ? 'Dark Mode' : 'Light Mode'}. Click to toggle.`}
          title={`Switch to ${isDark ? 'Light' : 'Dark'} mode (persists across sessions)`}
          onClick={toggleTheme}
          className={`relative inline-flex items-center gap-1.5 p-1 sm:px-2 sm:py-1 rounded-full border text-xs font-medium transition-all duration-200 cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-emerald-500/50 ${
            isDark
              ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700/80 hover:border-slate-600 shadow-2xs'
              : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200/80 hover:border-slate-300 shadow-2xs'
          }`}
        >
          <div className="flex items-center gap-1">
            <span
              className={`flex items-center justify-center w-5 h-5 rounded-full transition-all duration-200 ${
                !isDark
                  ? 'bg-amber-400 text-slate-900 shadow-xs scale-100'
                  : 'text-slate-400 hover:text-slate-200 scale-90'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
            </span>
            <span
              className={`flex items-center justify-center w-5 h-5 rounded-full transition-all duration-200 ${
                isDark
                  ? 'bg-indigo-600 text-white shadow-xs scale-100'
                  : 'text-slate-400 hover:text-slate-600 scale-90'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
            </span>
          </div>
          <span className="hidden sm:inline-block text-[11px] font-semibold tracking-tight capitalize select-none text-slate-700 dark:text-slate-200 pr-0.5">
            {isDark ? 'Dark' : 'Light'}
          </span>
        </button>

        {/* Bookmarks */}
        <button
          onClick={() => setCurrentTab('saved')}
          className={`relative p-2 rounded-lg text-slate-500 dark:text-slate-300 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ${
            currentTab === 'saved' ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40' : ''
          }`}
          title="Saved Library"
        >
          <Bookmark className="w-5 h-5" />
          {bookmarks.length > 0 && (
            <span className="absolute -top-0.5 -right-0.5 px-1.5 py-0.2 min-w-[16px] h-4 bg-emerald-600 text-white rounded-full text-[9px] font-bold flex items-center justify-center border-2 border-white dark:border-slate-900">
              {bookmarks.length}
            </span>
          )}
        </button>

        {/* Notifications */}
        <button
          onClick={openNotifications}
          className="relative p-2 rounded-lg text-slate-500 dark:text-slate-300 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Notifications & Study Intervals"
        >
          <Bell className="w-5 h-5" />
          {unreadNotificationsCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-white dark:border-slate-900 animate-pulse"></span>
          )}
        </button>

        {/* Post / Contribute Content Button */}
        <button
          onClick={openSubmitModal}
          className="hidden sm:flex items-center gap-1.5 bg-emerald-600 dark:bg-emerald-500 text-white px-3.5 py-2 rounded-lg text-xs font-semibold hover:bg-emerald-700 dark:hover:bg-emerald-600 transition-colors shadow-xs shadow-emerald-600/20"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Post Content</span>
        </button>

        {/* Unified Sign In Button when on Guest or Demo Preview Account */}
        {!adminSession && (!user || user.uid.startsWith('demo-')) && (
          <button
            id="header-signin-btn"
            onClick={openAuthModal}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer"
            title="Sign in, register, or access verified account login"
          >
            <LogIn className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Sign In</span>
          </button>
        )}

        {/* User / Profile button */}
        {user ? (
          <div className="relative">
            <button
              onClick={() => setUserDropdownOpen(!userDropdownOpen)}
              className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <div className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs ${
                adminSession
                  ? 'bg-rose-100 dark:bg-rose-950 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300'
                  : 'bg-emerald-100 dark:bg-emerald-950 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              }`}>
                {adminSession
                  ? (adminSession.displayName?.[0] || 'A').toUpperCase()
                  : user.displayName ? user.displayName[0].toUpperCase() : 'U'}
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
            </button>

            {userDropdownOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 py-1.5 z-50 animate-fade-in">
                <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {adminSession ? adminSession.displayName : user.displayName}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 capitalize truncate">
                    {adminSession
                      ? `${adminSession.role === 'SUB_ADMIN' ? 'Sub-Admin' : 'Master Admin'} (@${adminSession.username})`
                      : `${user.role} Account${user.uid.startsWith('demo-') ? ' · Preview' : ''}`}
                  </p>
                </div>

                <button
                  onClick={() => {
                    setCurrentTab('profile');
                    setUserDropdownOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 font-medium cursor-pointer"
                >
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  <span>My Profile & Progress</span>
                </button>

                <button
                  onClick={() => {
                    openAuthModal();
                    setUserDropdownOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 font-medium cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{user.uid.startsWith('demo-') ? 'Verified Account Sign In' : 'Switch Account'}</span>
                </button>

                {adminSession && (
                  <button
                    onClick={() => {
                      setCurrentTab('admin');
                      setUserDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 font-bold cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5 text-rose-500" />
                    <span>Admin Control Center</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    setCurrentTab('flashcards');
                    setUserDropdownOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-2 font-medium cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Flashcard Study Decks</span>
                </button>

                <div className="border-t border-slate-100 dark:border-slate-800 my-1"></div>

                <button
                  type="button"
                  onClick={() => {
                    toggleTheme();
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between font-medium cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    {isDark ? (
                      <Sun className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <Moon className="w-3.5 h-3.5 text-indigo-500" />
                    )}
                    <span>Theme</span>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    {isDark ? 'Dark Mode' : 'Light Mode'}
                  </span>
                </button>

                <div className="border-t border-slate-100 dark:border-slate-800 my-1"></div>

                <button
                  onClick={async () => {
                    if (adminSession) {
                      await adminAuthService.logout();
                    }
                    await logout();
                    setUserDropdownOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 font-medium cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            onClick={openAuthModal}
            className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer"
          >
            Sign In
          </button>
        )}
      </div>
    </header>
  );
};

