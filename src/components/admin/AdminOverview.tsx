import React from 'react';
import {
  Users,
  BookOpen,
  CheckSquare,
  HelpCircle,
  Pill,
  Newspaper,
  Microscope,
  ShieldAlert,
  Clock,
  TrendingUp,
  Award,
  Eye,
  Bookmark,
  Sparkles,
  ArrowUpRight,
  Send,
  UserCheck,
  CheckCircle2,
  Flame,
  CreditCard,
  Sliders,
  KeyRound,
  ClipboardList,
  RefreshCw,
  AlertCircle,
  Shield,
} from 'lucide-react';
import {
  NoteItem,
  MCQItem,
  DrugMonograph,
  PharmaNewsItem,
  ResearchItem,
  ContentSubmission,
  ReportItem,
  UserProfile,
  AdminDashboardMetrics,
} from '../../types';
import { SUBJECT_CATEGORIES } from '../../data/initialData';
import { systemControlService, SystemSettings } from '../../services/systemControlService';

interface AdminOverviewProps {
  notes?: NoteItem[];
  mcqs?: MCQItem[];
  drugs?: DrugMonograph[];
  news?: PharmaNewsItem[];
  research?: ResearchItem[];
  submissions?: ContentSubmission[];
  reports?: ReportItem[];
  users?: UserProfile[];
  questions?: any[];
  adminRole?: string;
  tasksSummary?: { total: number; pending: number };
  firebaseMetrics?: AdminDashboardMetrics | null;
  firebaseMetricsLoading?: boolean;
  firebaseMetricsError?: string | null;
  onRefreshFirebaseMetrics?: () => void;
  onNavigateTab: (tab: any) => void;
  onNavigateSystemSubTab?: (
    subTab: 'features' | 'lab3d' | 'broadcast' | 'ai-engine' | 'database' | 'roles' | 'gamification-payments' | 'ui-experience'
  ) => void;
}

export const AdminOverview: React.FC<AdminOverviewProps> = ({
  notes = [],
  mcqs = [],
  drugs = [],
  news = [],
  research = [],
  submissions = [],
  reports = [],
  users = [],
  adminRole = 'SUPER_ADMIN',
  tasksSummary,
  firebaseMetrics,
  firebaseMetricsLoading = false,
  firebaseMetricsError = null,
  onRefreshFirebaseMetrics,
  onNavigateTab,
  onNavigateSystemSubTab,
}) => {
  const [sysSettings, setSysSettings] = React.useState<SystemSettings>(systemControlService.getSettings());

  React.useEffect(() => {
    const unsub = systemControlService.subscribe((next) => setSysSettings(next));
    return unsub;
  }, []);

  const isMasterAdmin = adminRole === 'SUPER_ADMIN';
  const enabledModulesCount = Object.values(sysSettings.features).filter(Boolean).length;
  const totalModulesCount = Object.keys(sysSettings.features).length;
  const dailyMin = Math.min(...(sysSettings.gamification.dailyRewards || [50]));
  const dailyMax = Math.max(...(sysSettings.gamification.dailyRewards || [1000]));

  const pendingSubmissionsCount = (submissions || []).filter((s) => s.status === 'pending' || s.status === 'reviewing').length;
  const pendingReportsCount = (reports || []).filter((r) => r.status === 'pending' || r.status === 'reviewing').length;
  const activeUsersCount = (users || []).filter((u) => u.status !== 'suspended').length;

  // Calculate subject distribution across notes & MCQs
  const subjectCounts = SUBJECT_CATEGORIES.map((cat) => {
    const noteCount = (notes || []).filter((n) => n.subjectId === cat.id).length;
    const mcqCount = (mcqs || []).filter((m) => m.subjectId === cat.id).length;
    return {
      cat,
      total: noteCount + mcqCount,
      notes: noteCount,
      mcqs: mcqCount,
    };
  }).sort((a, b) => b.total - a.total);

  // Most viewed notes
  const topViewedNotes = [...(notes || [])].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);

  // Most bookmarked notes & drugs
  const topBookmarked = [
    ...(notes || []).map((n) => ({ title: n.title, type: 'Note', count: n.bookmarkCount || 0, id: n.id })),
    ...(drugs || []).map((d) => ({ title: d.genericName, type: 'Drug', count: d.views || 0, id: d.id })),
  ].sort((a, b) => b.count - a.count).slice(0, 5);

  // Recent 4 submissions
  const recentSubmissions = [...(submissions || [])]
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
    .slice(0, 4);

  // Recent 4 users
  const recentUsers = [...(users || [])]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* 0. Firebase Backend Live Telemetry */}
      {(firebaseMetrics || firebaseMetricsLoading || firebaseMetricsError) && (
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 text-white space-y-4 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Flame className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Firestore Backend Live Telemetry</h3>
                <p className="text-[11px] text-slate-400">
                  Real-time collection counts via <code className="text-slate-300">getAdminDashboard</code> Cloud Function
                </p>
              </div>
            </div>
            {onRefreshFirebaseMetrics && (
              <button
                type="button"
                onClick={onRefreshFirebaseMetrics}
                disabled={firebaseMetricsLoading}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 text-slate-200 transition cursor-pointer disabled:opacity-50 self-start sm:self-auto"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${firebaseMetricsLoading ? 'animate-spin' : ''}`} />
                <span>Refresh Telemetry</span>
              </button>
            )}
          </div>

          {firebaseMetricsLoading && !firebaseMetrics ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
              <div className="w-4 h-4 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
              <span>Aggregating live Firestore database metrics...</span>
            </div>
          ) : firebaseMetricsError ? (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{firebaseMetricsError}</span>
              </span>
              {onRefreshFirebaseMetrics && (
                <button
                  type="button"
                  onClick={onRefreshFirebaseMetrics}
                  className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          ) : firebaseMetrics ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Cloud Users</div>
                  <div className="text-xl font-bold text-white tabular-nums mt-0.5">{firebaseMetrics.totalUsers}</div>
                  <div className="text-[10px] text-emerald-400 mt-0.5">
                    {firebaseMetrics.activeUsers} Active · {firebaseMetrics.suspendedUsers} Suspended
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Educational Docs</div>
                  <div className="text-xl font-bold text-white tabular-nums mt-0.5">{firebaseMetrics.totalEducationalContent}</div>
                  <div className="text-[10px] text-sky-400 mt-0.5">
                    {firebaseMetrics.publishedContent} Published · {firebaseMetrics.draftContent} Drafts
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Pending Reviews</div>
                  <div className="text-xl font-bold text-amber-300 tabular-nums mt-0.5">{firebaseMetrics.pendingReviews}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">contentReviews queue</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Research Papers</div>
                  <div className="text-xl font-bold text-emerald-300 tabular-nums mt-0.5">{firebaseMetrics.totalResearchPapers}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {firebaseMetrics.pendingResearchUpdates} Pending updates
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Active Admins</div>
                  <div className="text-xl font-bold text-rose-300 tabular-nums mt-0.5">{firebaseMetrics.activeAdmins}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Verified profiles</div>
                </div>
              </div>

              {firebaseMetrics.recentAdminActivities && firebaseMetrics.recentAdminActivities.length > 0 && (
                <div className="pt-2 border-t border-slate-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-rose-400" />
                      <span>Latest Cloud Audit Events</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('security-logs')}
                      className="text-[11px] text-rose-400 hover:text-rose-300 font-semibold cursor-pointer"
                    >
                      Inspect All Logs →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {firebaseMetrics.recentAdminActivities.slice(0, 4).map((evt, i) => (
                      <div
                        key={evt.id || i}
                        className="px-3 py-2 rounded-lg bg-slate-950/80 border border-slate-800/80 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-bold text-slate-200">{evt.action}</span>
                          <span className="text-slate-500 ml-1.5 truncate">{evt.actorEmail || evt.actorUid}</span>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                            evt.result === 'SUCCESS'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {evt.result}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* 1. Core Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div
          onClick={() => onNavigateTab('users')}
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-blue-400 hover:shadow-xs transition cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Users</span>
            <Users className="w-4 h-4 text-blue-600 group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-2xl font-bold text-slate-800">{users.length}</p>
          <p className="text-[10px] text-emerald-600 font-semibold mt-0.5">{activeUsersCount} Active</p>
        </div>

        <div
          onClick={() => onNavigateTab('content')}
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-emerald-400 hover:shadow-xs transition cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Notes</span>
            <BookOpen className="w-4 h-4 text-emerald-600 group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-2xl font-bold text-slate-800">{(notes || []).length}</p>
          <p className="text-[10px] text-slate-500 mt-0.5">{(notes || []).filter((n) => n.isPublished).length} Published</p>
        </div>

        <div
          onClick={() => onNavigateTab('content')}
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-amber-400 hover:shadow-xs transition cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">MCQs</span>
            <CheckSquare className="w-4 h-4 text-amber-600 group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-2xl font-bold text-slate-800">{(mcqs || []).length}</p>
          <p className="text-[10px] text-slate-500 mt-0.5">{(mcqs || []).filter((m) => m.isPYQ).length} Board PYQs</p>
        </div>

        <div
          onClick={() => onNavigateTab('medicines')}
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-purple-400 hover:shadow-xs transition cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Monographs</span>
            <Pill className="w-4 h-4 text-purple-600 group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-2xl font-bold text-slate-800">{(drugs || []).length}</p>
          <p className="text-[10px] text-slate-500 mt-0.5">Clinical Monographs</p>
        </div>

        <div
          onClick={() => onNavigateTab('moderation')}
          className={`p-4 rounded-xl border transition cursor-pointer group ${
            pendingSubmissionsCount > 0
              ? 'bg-amber-50/70 border-amber-300 hover:border-amber-500 shadow-2xs'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">Pending Review</span>
            <Clock className="w-4 h-4 text-amber-600 group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-2xl font-bold text-amber-900">{pendingSubmissionsCount}</p>
          <p className="text-[10px] text-amber-700 font-semibold mt-0.5">Submissions queue</p>
        </div>

        <div
          onClick={() => onNavigateTab('reports')}
          className={`p-4 rounded-xl border transition cursor-pointer group ${
            pendingReportsCount > 0
              ? 'bg-rose-50/70 border-rose-300 hover:border-rose-500 shadow-2xs'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-800">Reports</span>
            <ShieldAlert className="w-4 h-4 text-rose-600 group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-2xl font-bold text-rose-900">{pendingReportsCount}</p>
          <p className="text-[10px] text-rose-700 font-semibold mt-0.5">Flagged items</p>
        </div>
      </div>

      {/* 2. Secondary Metrics (News & Research & Quick Alerts) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-gradient-to-br from-blue-900 to-indigo-900 text-white flex items-center justify-between shadow-sm">
          <div>
            <div className="flex items-center gap-2 text-blue-200 text-xs font-semibold uppercase tracking-wider">
              <Newspaper className="w-4 h-4" />
              <span>Pharma News</span>
            </div>
            <p className="text-2xl font-bold font-serif mt-1">{(news || []).length} Articles</p>
            <p className="text-xs text-blue-200 mt-0.5">{(news || []).filter((n) => n.isFeatured).length} Featured on Homepage</p>
          </div>
          <button
            onClick={() => onNavigateTab('content')}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
          >
            <span>Manage</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 rounded-xl bg-gradient-to-br from-teal-900 to-emerald-900 text-white flex items-center justify-between shadow-sm">
          <div>
            <div className="flex items-center gap-2 text-teal-200 text-xs font-semibold uppercase tracking-wider">
              <Microscope className="w-4 h-4" />
              <span>Pharma Research</span>
            </div>
            <p className="text-2xl font-bold font-serif mt-1">{(research || []).length} Papers</p>
            <p className="text-xs text-teal-200 mt-0.5">{(research || []).filter((r) => r.isFeatured).length} Spotlighted</p>
          </div>
          <button
            onClick={() => onNavigateTab('content')}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
          >
            <span>Manage</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {isMasterAdmin ? (
          <div className="p-4 rounded-xl bg-gradient-to-br from-purple-900 to-slate-900 text-white flex items-center justify-between shadow-sm">
            <div>
              <div className="flex items-center gap-2 text-purple-200 text-xs font-semibold uppercase tracking-wider">
                <Send className="w-4 h-4" />
                <span>Announcements</span>
              </div>
              <p className="text-2xl font-bold font-serif mt-1">Broadcaster</p>
              <p className="text-xs text-purple-200 mt-0.5">Send alerts &amp; updates to users</p>
            </div>
            <button
              onClick={() => onNavigateTab('broadcast')}
              className="px-3 py-1.5 rounded-lg bg-purple-500 hover:bg-purple-600 text-white text-xs font-bold transition flex items-center gap-1 shadow-xs cursor-pointer"
            >
              <span>Broadcast</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-gradient-to-br from-amber-900 to-slate-900 text-white flex items-center justify-between shadow-sm">
            <div>
              <div className="flex items-center gap-2 text-amber-200 text-xs font-semibold uppercase tracking-wider">
                <UserCheck className="w-4 h-4" />
                <span>Role Scope</span>
              </div>
              <p className="text-2xl font-bold font-serif mt-1">Sub-Admin</p>
              <p className="text-xs text-amber-200 mt-0.5">Read-only directory &amp; assigned tasks</p>
            </div>
            <button
              onClick={() => onNavigateTab('users')}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition flex items-center gap-1 shadow-xs cursor-pointer"
            >
              <span>Directory</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* 2.5 Live Operations: UI Controls, Game/Money Rewards, Payments, APIs & Sub-Admin Tasks */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {isMasterAdmin && (
          <>
            <div className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Game & Daily Rewards
                  </span>
                  <Flame className="w-4 h-4 text-amber-600" />
                </div>
                <p className="text-sm font-bold text-slate-900 mt-1">
                  Play with Money: {sysSettings.gamification.playWithMoneyEnabled ? 'Enabled' : 'Disabled'}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Stakes {sysSettings.gamification.playWithMoneyMinEntry}–{sysSettings.gamification.playWithMoneyMaxEntry}{' '}
                  · Daily {dailyMin}–{dailyMax} coins ({sysSettings.gamification.streakBonusMultiplier}x Day 7)
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onNavigateSystemSubTab
                    ? onNavigateSystemSubTab('gamification-payments')
                    : onNavigateTab('system-controls')
                }
                className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <span>Configure Games & Rewards</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Payment System
                  </span>
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-sm font-bold text-slate-900 mt-1 capitalize">
                  {sysSettings.paymentSettings.activeGateway} ·{' '}
                  {sysSettings.paymentSettings.testMode ? 'Sandbox' : 'Live'}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Currency: {sysSettings.paymentSettings.currency} · Fee:{' '}
                  {sysSettings.paymentSettings.platformFeePercentage}% · Payouts{' '}
                  {sysSettings.paymentSettings.payoutsEnabled ? 'On' : 'Paused'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('payments')}
                className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <span>Open Payment Suite</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    UI & API Keys
                  </span>
                  <Sliders className="w-4 h-4 text-indigo-600" />
                </div>
                <p className="text-sm font-bold text-slate-900 mt-1 tabular-nums">
                  {enabledModulesCount}/{totalModulesCount} Modules · 8 APIs
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Toggle UI switches, Search Grounding, PDF export, and external API keys.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onNavigateSystemSubTab
                      ? onNavigateSystemSubTab('ui-experience')
                      : onNavigateTab('system-controls')
                  }
                  className="flex-1 py-2 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer"
                >
                  UI Control
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('api-integrations')}
                  className="flex-1 py-2 px-2.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1 transition cursor-pointer"
                >
                  <KeyRound className="w-3 h-3" />
                  <span>API Keys</span>
                </button>
              </div>
            </div>
          </>
        )}

        <div className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col justify-between space-y-3">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Sub-Admin Governance
              </span>
              <ClipboardList className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-sm font-bold text-slate-900 mt-1 tabular-nums">
              {tasksSummary ? `${tasksSummary.pending} Pending / ${tasksSummary.total} Tasks` : 'Task Delegation'}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {isMasterAdmin
                ? 'Create limited Sub-Admins and assign & verify editorial tasks.'
                : 'Review assigned tasks and submit completion status updates.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('subadmins-tasks')}
            className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <span>{isMasterAdmin ? 'Manage Sub-Admins & Tasks' : 'Open My Assigned Tasks'}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 2.6 Knowledge Intelligence & Expansion Quick Banner */}
      {isMasterAdmin && (
        <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-indigo-950 p-4 rounded-xl border border-emerald-500/30 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <span>RxScholar Knowledge Expansion & Continuous Research Ingestion</span>
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  ACTIVE
                </span>
              </div>
              <p className="text-[11px] text-slate-300 mt-0.5">
                Live gap analysis, PubMed/Crossref DOI verification, automated topic expansion, and periodic intelligence reports.
              </p>
            </div>
          </div>

          <button
            onClick={() => onNavigateTab('knowledge-intelligence')}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition flex items-center gap-1.5 self-start sm:self-auto cursor-pointer shadow-2xs shrink-0"
          >
            <span>Open Knowledge Center</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3. Middle Section: Popular Subjects & Most Viewed/Bookmarked */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Subject Density Chart */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800 font-serif">Discipline Curriculum Density</h3>
              <p className="text-xs text-slate-500">Distribution of published study notes and practice MCQs</p>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 text-xs font-semibold">
              8 Disciplines
            </span>
          </div>

          <div className="space-y-3">
            {subjectCounts.map(({ cat, total, notes: nC, mcqs: mC }) => {
              const maxCount = Math.max(...subjectCounts.map((s) => s.total), 1);
              const pct = Math.round((total / maxCount) * 100);
              return (
                <div key={cat.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-800">{cat.name}</span>
                    <span className="text-slate-500">
                      {nC} Notes · {mC} MCQs ({total} total)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden flex">
                    <div
                      style={{ width: `${(nC / (total || 1)) * pct}%` }}
                      className="bg-emerald-600 h-full"
                      title="Notes"
                    />
                    <div
                      style={{ width: `${(mC / (total || 1)) * pct}%` }}
                      className="bg-amber-500 h-full"
                      title="MCQs"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Most Viewed & Most Bookmarked */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800 font-serif">Top Engagement Content</h3>
            <p className="text-xs text-slate-500">Most viewed lectures and frequently saved monographs</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Most Viewed */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5 pb-1 border-b border-slate-100">
                <Eye className="w-3.5 h-3.5 text-blue-600" />
                <span>Most Viewed Notes</span>
              </h4>
              <div className="space-y-2">
                {topViewedNotes.map((n, idx) => (
                  <div key={n.id} className="text-xs flex items-start gap-2">
                    <span className="font-mono text-slate-400 text-[11px] w-4 font-bold">{idx + 1}.</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-800 truncate" title={n.title}>
                        {n.title}
                      </p>
                      <p className="text-[10px] text-slate-400">{n.views || 0} views · {n.course}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Most Bookmarked */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5 pb-1 border-b border-slate-100">
                <Bookmark className="w-3.5 h-3.5 text-purple-600" />
                <span>Most Bookmarked</span>
              </h4>
              <div className="space-y-2">
                {topBookmarked.map((item, idx) => (
                  <div key={item.id} className="text-xs flex items-start gap-2">
                    <span className="font-mono text-slate-400 text-[11px] w-4 font-bold">{idx + 1}.</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-800 truncate" title={item.title}>
                        {item.title}
                      </p>
                      <p className="text-[10px] text-slate-400">{item.count} bookmarks · {item.type}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Bottom Section: Recent Submissions & Recent Registrations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Submissions */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800 font-serif">Recent Submissions</h3>
            <button
              onClick={() => onNavigateTab('moderation')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
            >
              <span>View all ({submissions.length})</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2">
            {recentSubmissions.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No recent submissions</p>
            ) : (
              recentSubmissions.map((sub) => (
                <div
                  key={sub.id}
                  onClick={() => onNavigateTab('moderation')}
                  className="p-3 rounded-xl border border-slate-100 hover:bg-slate-50 transition cursor-pointer flex items-center justify-between"
                >
                  <div className="min-w-0 flex-1 pr-3">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                        {sub.contentType}
                      </span>
                      <span className="text-[11px] text-slate-400">by {sub.userName}</span>
                    </div>
                    <p className="text-xs font-bold text-slate-800 truncate">{sub.title}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize shrink-0 ${
                      sub.status === 'published'
                        ? 'bg-emerald-100 text-emerald-800'
                        : sub.status === 'approved'
                        ? 'bg-blue-100 text-blue-800'
                        : sub.status === 'rejected'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {sub.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Registrations */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800 font-serif">Recent Registrations</h3>
            <button
              onClick={() => onNavigateTab('users')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1"
            >
              <span>View all users ({users.length})</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2">
            {recentUsers.map((u) => (
              <div
                key={u.uid}
                onClick={() => onNavigateTab('users')}
                className="p-3 rounded-xl border border-slate-100 hover:bg-slate-50 transition cursor-pointer flex items-center justify-between"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0">
                    {u.displayName.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">{u.displayName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-bold capitalize">
                    {u.role}
                  </span>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
