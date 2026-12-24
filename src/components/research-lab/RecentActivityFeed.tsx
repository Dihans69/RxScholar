import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  FileText,
  BookOpen,
  BarChart3,
  FlaskConical,
  Atom,
  CheckCircle2,
  Clock,
  Filter,
  Search,
  Plus,
  ArrowRight,
  ExternalLink,
  Layers,
  Sparkles,
  RefreshCw,
  FolderGit2,
  FileCode,
  ShieldCheck,
  User,
  X,
  UploadCloud,
  Tag,
  Calendar,
} from 'lucide-react';
import { researchService } from '../../services/researchService';
import { ResearchActivityItem, ActivityType, ResearchProject } from '../../types';

interface RecentActivityFeedProps {
  onNavigateToProject?: (projectId: string) => void;
  onNavigateToLiterature?: (paperId: string) => void;
  onNavigateToAnalysis?: (datasetId: string) => void;
  onNavigateToELN?: (entryId: string) => void;
  onNavigateToFormulation?: (formulationId: string) => void;
  onNavigateToTarget?: (targetId: string) => void;
  selectedProjectId?: string;
  limit?: number;
  showHeader?: boolean;
  compact?: boolean;
}

export const RecentActivityFeed: React.FC<RecentActivityFeedProps> = ({
  onNavigateToProject,
  onNavigateToLiterature,
  onNavigateToAnalysis,
  onNavigateToELN,
  onNavigateToFormulation,
  onNavigateToTarget,
  selectedProjectId,
  limit,
  showHeader = true,
  compact = false,
}) => {
  const [activities, setActivities] = useState<ResearchActivityItem[]>([]);
  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [filterType, setFilterType] = useState<string>('all');
  const [projectFilter, setProjectFilter] = useState<string>(selectedProjectId || 'all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLogModalOpen, setIsLogModalOpen] = useState<boolean>(false);
  const [isLiveActive, setIsLiveActive] = useState<boolean>(true);

  // New activity form state
  const [newActivityTitle, setNewActivityTitle] = useState('');
  const [newActivityDesc, setNewActivityDesc] = useState('');
  const [newActivityType, setNewActivityType] = useState<ActivityType>('file_uploaded');
  const [newActivityProjectId, setNewActivityProjectId] = useState('');
  const [newActivityUserName, setNewActivityUserName] = useState('Dr. Elena Rostova');
  const [newActivityUserRole, setNewActivityUserRole] = useState('Lead Researcher');

  // Load activities and projects
  const loadData = () => {
    const list = researchService.getActivities();
    setActivities(list);
    const projs = researchService.getProjects();
    setProjects(projs);
    if (!newActivityProjectId && projs.length > 0) {
      setNewActivityProjectId(projs[0].id);
    }
  };

  useEffect(() => {
    loadData();
    // Subscribe to real-time activity events
    const unsubscribe = researchService.onActivity(() => {
      loadData();
    });
    return () => {
      unsubscribe();
    };
  }, []);

  // Update filter if selectedProjectId prop changes
  useEffect(() => {
    if (selectedProjectId) {
      setProjectFilter(selectedProjectId);
    }
  }, [selectedProjectId]);

  // Relative time formatter
  const formatTimeAgo = (timestampStr: string): string => {
    try {
      const now = Date.now();
      const then = new Date(timestampStr).getTime();
      const diffSec = Math.floor((now - then) / 1000);
      if (isNaN(diffSec) || diffSec < 0) return 'Just now';
      if (diffSec < 60) return `${diffSec}s ago`;
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return `${diffMin}m ago`;
      const diffHours = Math.floor(diffMin / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 7) return `${diffDays}d ago`;
      return new Date(timestampStr).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return 'Recently';
    }
  };

  // Activity icon and color mapping
  const getActivityMeta = (type: ActivityType) => {
    switch (type) {
      case 'file_uploaded':
        return {
          icon: <UploadCloud className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
          bgColor: 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300',
          label: 'File Uploaded',
        };
      case 'literature_saved':
      case 'literature_note_added':
        return {
          icon: <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
          bgColor: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300',
          label: 'Literature Saved',
        };
      case 'analysis_completed':
      case 'dataset_created':
        return {
          icon: <BarChart3 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
          bgColor: 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300',
          label: 'Analysis Run',
        };
      case 'eln_signed':
      case 'eln_entry_created':
        return {
          icon: <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
          bgColor: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300',
          label: 'ELN Record',
        };
      case 'formulation_created':
        return {
          icon: <FlaskConical className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
          bgColor: 'bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300',
          label: 'Formulation',
        };
      case 'docking_completed':
      case 'molecule_designed':
        return {
          icon: <Atom className="w-4 h-4 text-purple-600 dark:text-purple-400" />,
          bgColor: 'bg-purple-50 dark:bg-purple-950/50 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300',
          label: 'In Silico',
        };
      case 'task_completed':
        return {
          icon: <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400" />,
          bgColor: 'bg-green-50 dark:bg-green-950/50 border-green-200 dark:border-green-800 text-green-700 dark:text-green-300',
          label: 'Task Complete',
        };
      case 'project_created':
      case 'project_updated':
      default:
        return {
          icon: <FolderGit2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
          bgColor: 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300',
          label: 'Project Update',
        };
    }
  };

  // Filter activities
  const filteredActivities = useMemo(() => {
    let result = [...activities];

    // Project filter
    if (projectFilter !== 'all') {
      result = result.filter((a) => a.projectId === projectFilter);
    }

    // Type filter
    if (filterType !== 'all') {
      if (filterType === 'files') {
        result = result.filter((a) => a.type === 'file_uploaded' || a.itemType === 'file');
      } else if (filterType === 'literature') {
        result = result.filter(
          (a) => a.type === 'literature_saved' || a.type === 'literature_note_added' || a.itemType === 'paper'
        );
      } else if (filterType === 'analysis') {
        result = result.filter(
          (a) => a.type === 'analysis_completed' || a.type === 'dataset_created' || a.itemType === 'dataset'
        );
      } else if (filterType === 'eln') {
        result = result.filter(
          (a) => a.type === 'eln_signed' || a.type === 'eln_entry_created' || a.itemType === 'eln'
        );
      } else if (filterType === 'formulation') {
        result = result.filter((a) => a.type === 'formulation_created' || a.itemType === 'formulation');
      } else if (filterType === 'insilico') {
        result = result.filter(
          (a) => a.type === 'docking_completed' || a.type === 'molecule_designed' || a.itemType === 'molecule'
        );
      } else if (filterType === 'projects') {
        result = result.filter(
          (a) => a.type === 'project_created' || a.type === 'project_updated' || a.type === 'task_completed'
        );
      }
    }

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q) ||
          a.projectName?.toLowerCase().includes(q) ||
          a.user?.name.toLowerCase().includes(q)
      );
    }

    if (limit && limit > 0) {
      return result.slice(0, limit);
    }

    return result;
  }, [activities, projectFilter, filterType, searchQuery, limit]);

  // Handle clicking an activity jump link
  const handleJump = (activity: ResearchActivityItem) => {
    if (activity.itemType === 'paper' || activity.subTab === 'literature') {
      if (onNavigateToLiterature && activity.itemId) {
        onNavigateToLiterature(activity.itemId);
        return;
      }
    }
    if (activity.itemType === 'dataset' || activity.subTab === 'data-analysis') {
      if (onNavigateToAnalysis && activity.itemId) {
        onNavigateToAnalysis(activity.itemId);
        return;
      }
    }
    if (activity.itemType === 'eln' || activity.subTab === 'eln') {
      if (onNavigateToELN && activity.itemId) {
        onNavigateToELN(activity.itemId);
        return;
      }
    }
    if (activity.itemType === 'formulation' || activity.subTab === 'formulation') {
      if (onNavigateToFormulation && activity.itemId) {
        onNavigateToFormulation(activity.itemId);
        return;
      }
    }
    if (activity.itemType === 'target' || activity.subTab === 'targets') {
      if (onNavigateToTarget && (activity.targetId || activity.itemId)) {
        onNavigateToTarget(activity.targetId || activity.itemId || '');
        return;
      }
    }
    if (activity.projectId && onNavigateToProject) {
      onNavigateToProject(activity.projectId);
      return;
    }
  };

  // Submit manual activity log
  const handleCreateActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newActivityTitle.trim()) return;

    const proj = projects.find((p) => p.id === newActivityProjectId);

    researchService.addActivity({
      type: newActivityType,
      title: newActivityTitle.trim(),
      description: newActivityDesc.trim() || 'Custom scientific milestone or data update logged by researcher.',
      projectId: proj?.id,
      projectName: proj?.name,
      itemType:
        newActivityType === 'file_uploaded'
          ? 'file'
          : newActivityType === 'literature_saved'
          ? 'paper'
          : newActivityType === 'analysis_completed'
          ? 'dataset'
          : newActivityType === 'eln_signed'
          ? 'eln'
          : 'project',
      subTab:
        newActivityType === 'file_uploaded' || newActivityType === 'project_updated'
          ? 'projects'
          : newActivityType === 'literature_saved'
          ? 'literature'
          : newActivityType === 'analysis_completed'
          ? 'data-analysis'
          : newActivityType === 'eln_signed'
          ? 'eln'
          : 'projects',
      user: {
        name: newActivityUserName.trim() || 'Dr. Elena Rostova',
        role: newActivityUserRole.trim() || 'Researcher',
      },
    });

    setNewActivityTitle('');
    setNewActivityDesc('');
    setIsLogModalOpen(false);
  };

  // Summary counts
  const stats = useMemo(() => {
    return {
      total: activities.length,
      files: activities.filter((a) => a.type === 'file_uploaded').length,
      literature: activities.filter((a) => a.type === 'literature_saved' || a.type === 'literature_note_added').length,
      analyses: activities.filter((a) => a.type === 'analysis_completed' || a.type === 'dataset_created').length,
      eln: activities.filter((a) => a.type === 'eln_signed' || a.type === 'eln_entry_created').length,
    };
  }, [activities]);

  return (
    <div id="recent-activity-feed-container" className="flex flex-col w-full bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
      {/* Header Section */}
      {showHeader && (
        <div id="recent-activity-feed-header" className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-teal-500/10 dark:bg-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center border border-teal-500/20">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Real-Time Research Activity Feed
                </h3>
                {isLiveActive && (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    Live Sync
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tracking project updates, uploaded datasets, saved literature, and analysis runs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="refresh-activity-feed-btn"
              onClick={loadData}
              title="Refresh Activity Stream"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Refresh</span>
            </button>

            <button
              id="log-activity-modal-trigger-btn"
              onClick={() => setIsLogModalOpen(true)}
              className="px-3 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium flex items-center gap-1.5 transition-colors shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Update</span>
            </button>
          </div>
        </div>
      )}

      {/* Stats Ribbon */}
      {!compact && (
        <div id="activity-stats-ribbon" className="grid grid-cols-2 sm:grid-cols-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 divide-x divide-slate-200 dark:divide-slate-800 text-xs">
          <div className="p-3 text-center">
            <span className="block text-slate-400 dark:text-slate-500 font-medium">All Activities</span>
            <span className="text-base font-bold text-slate-800 dark:text-slate-200">{stats.total}</span>
          </div>
          <div className="p-3 text-center">
            <span className="block text-sky-600 dark:text-sky-400 font-medium">Files & Dossiers</span>
            <span className="text-base font-bold text-slate-800 dark:text-slate-200">{stats.files}</span>
          </div>
          <div className="p-3 text-center">
            <span className="block text-emerald-600 dark:text-emerald-400 font-medium">Literature Items</span>
            <span className="text-base font-bold text-slate-800 dark:text-slate-200">{stats.literature}</span>
          </div>
          <div className="p-3 text-center">
            <span className="block text-indigo-600 dark:text-indigo-400 font-medium">Analysis Runs</span>
            <span className="text-base font-bold text-slate-800 dark:text-slate-200">{stats.analyses}</span>
          </div>
        </div>
      )}

      {/* Controls & Filter Bar */}
      <div id="activity-feed-controls" className="p-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="activity-search-input"
            type="text"
            placeholder="Search recent activity, files, runs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-8 py-1.5 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 text-slate-900 dark:text-white placeholder-slate-400"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Project Selector & Type Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            id="activity-project-filter-select"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name.length > 28 ? p.name.slice(0, 28) + '...' : p.name}
              </option>
            ))}
          </select>

          {/* Filter Pills */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-xs overflow-x-auto">
            <button
              id="filter-act-all-btn"
              onClick={() => setFilterType('all')}
              className={`px-2.5 py-1 rounded-md transition-all font-medium whitespace-nowrap ${
                filterType === 'all'
                  ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All
            </button>
            <button
              id="filter-act-files-btn"
              onClick={() => setFilterType('files')}
              className={`px-2.5 py-1 rounded-md transition-all font-medium whitespace-nowrap ${
                filterType === 'files'
                  ? 'bg-white dark:bg-slate-700 text-sky-600 dark:text-sky-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Files
            </button>
            <button
              id="filter-act-lit-btn"
              onClick={() => setFilterType('literature')}
              className={`px-2.5 py-1 rounded-md transition-all font-medium whitespace-nowrap ${
                filterType === 'literature'
                  ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Literature
            </button>
            <button
              id="filter-act-analysis-btn"
              onClick={() => setFilterType('analysis')}
              className={`px-2.5 py-1 rounded-md transition-all font-medium whitespace-nowrap ${
                filterType === 'analysis'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Analysis
            </button>
            <button
              id="filter-act-eln-btn"
              onClick={() => setFilterType('eln')}
              className={`px-2.5 py-1 rounded-md transition-all font-medium whitespace-nowrap ${
                filterType === 'eln'
                  ? 'bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              ELN
            </button>
          </div>
        </div>
      </div>

      {/* Activity List Stream */}
      <div id="activity-feed-list" className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[560px] overflow-y-auto">
        {filteredActivities.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 mx-auto flex items-center justify-center mb-3">
              <Activity className="w-6 h-6" />
            </div>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              No matching activity records found
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-4">
              Try adjusting your filter parameters or log a new research milestone using the button above.
            </p>
            <button
              onClick={() => {
                setFilterType('all');
                setProjectFilter('all');
                setSearchQuery('');
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          filteredActivities.map((act) => {
            const meta = getActivityMeta(act.type);
            return (
              <div
                key={act.id}
                id={`activity-item-${act.id}`}
                className="p-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors flex items-start gap-3.5 group"
              >
                {/* Icon Badge */}
                <div
                  className={`mt-0.5 p-2 rounded-lg border shrink-0 ${meta.bgColor}`}
                  title={meta.label}
                >
                  {meta.icon}
                </div>

                {/* Content Body */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${meta.bgColor}`}>
                        {meta.label}
                      </span>
                      {act.projectName && (
                        <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 truncate max-w-[220px]">
                          {act.projectName}
                        </span>
                      )}
                    </div>

                    <span className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1 whitespace-nowrap">
                      <Clock className="w-3 h-3" />
                      {formatTimeAgo(act.timestamp)}
                    </span>
                  </div>

                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white mb-0.5 leading-snug">
                    {act.title}
                  </h4>

                  <p className="text-xs text-slate-600 dark:text-slate-400 mb-2 leading-relaxed">
                    {act.description}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/60">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <User className="w-3 h-3 text-slate-400" />
                      <span>{act.user?.name || 'Researcher'}</span>
                      {act.user?.role && <span className="text-slate-400">({act.user.role})</span>}
                    </div>

                    {/* Quick Jump Link */}
                    <button
                      id={`jump-activity-${act.id}-btn`}
                      onClick={() => handleJump(act)}
                      className="text-xs font-medium text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300 inline-flex items-center gap-1 group/btn transition-colors"
                    >
                      <span>
                        {act.itemType === 'paper'
                          ? 'View Paper'
                          : act.itemType === 'dataset'
                          ? 'Open Analysis'
                          : act.itemType === 'eln'
                          ? 'Open ELN'
                          : act.itemType === 'formulation'
                          ? 'Open Formulation'
                          : 'Open in Project'}
                      </span>
                      <ArrowRight className="w-3 h-3 transition-transform group-hover/btn:translate-x-0.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Manual Activity Log Modal */}
      {isLogModalOpen && (
        <div id="log-activity-modal" className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/70">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-teal-500/10 text-teal-600 dark:text-teal-400 rounded-lg">
                  <Plus className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Log Research Activity / Upload Update
                </h3>
              </div>
              <button
                id="close-log-activity-modal-btn"
                onClick={() => setIsLogModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateActivity} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Activity Type
                </label>
                <select
                  id="new-activity-type-select"
                  value={newActivityType}
                  onChange={(e) => setNewActivityType(e.target.value as ActivityType)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                >
                  <option value="file_uploaded">File Uploaded (PDB, FASTA, CSV, CCP4, PDF)</option>
                  <option value="literature_saved">Literature Saved to Project Library</option>
                  <option value="analysis_completed">Completed Data Analysis / Statistical Fit Run</option>
                  <option value="eln_signed">ELN Experiment Certified & Signed</option>
                  <option value="formulation_created">Formulation Batch Development</option>
                  <option value="docking_completed">In Silico Docking / Screening Complete</option>
                  <option value="project_updated">General Research Milestone Update</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Associated Research Project
                </label>
                <select
                  id="new-activity-project-select"
                  value={newActivityProjectId}
                  onChange={(e) => setNewActivityProjectId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Activity Headline <span className="text-red-500">*</span>
                </label>
                <input
                  id="new-activity-title-input"
                  type="text"
                  placeholder="e.g., In Vitro SGLT2 IC50 Assay Result Uploaded"
                  value={newActivityTitle}
                  onChange={(e) => setNewActivityTitle(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description & Scientific Outcomes
                </label>
                <textarea
                  id="new-activity-desc-textarea"
                  rows={3}
                  placeholder="e.g., Synthesized lead compound RX-701 series and confirmed binding affinity IC50 = 6.4 nM with zero cytotoxicity..."
                  value={newActivityDesc}
                  onChange={(e) => setNewActivityDesc(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Researcher Name
                  </label>
                  <input
                    id="new-activity-author-input"
                    type="text"
                    value={newActivityUserName}
                    onChange={(e) => setNewActivityUserName(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Role / Title
                  </label>
                  <input
                    id="new-activity-role-input"
                    type="text"
                    value={newActivityUserRole}
                    onChange={(e) => setNewActivityUserRole(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsLogModalOpen(false)}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  id="submit-new-activity-btn"
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium transition-colors shadow-sm"
                >
                  Post Activity Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
