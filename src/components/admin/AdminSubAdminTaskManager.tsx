import React, { useState, useEffect } from 'react';
import {
  Users,
  CheckSquare,
  Plus,
  Clock,
  AlertCircle,
  Shield,
  Trash2,
  Edit3,
  Calendar,
  CheckCircle,
  Filter,
  Lock,
  ArrowRight,
  UserCheck,
} from 'lucide-react';
import { adminAuthService } from '../../services/adminAuthService';
import { AdminSession, SubAdminTaskItem, SubAdminAccountItem } from '../../types';

interface Props {
  session: AdminSession;
}

export const AdminSubAdminTaskManager: React.FC<Props> = ({ session }) => {
  const isMasterAdmin = session.role === 'SUPER_ADMIN';

  const [subAdmins, setSubAdmins] = useState<SubAdminAccountItem[]>([]);
  const [tasks, setTasks] = useState<SubAdminTaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'tasks' | 'subadmins'>('tasks');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'in_progress' | 'completed' | 'verified'>('all');

  // Modal states
  const [showCreateSubAdminModal, setShowCreateSubAdminModal] = useState(false);
  const [showCreateTaskModal, setShowCreateTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<SubAdminTaskItem | null>(null);

  // New Sub-Admin Form
  const [newSubAdmin, setNewSubAdmin] = useState({
    username: '',
    email: '',
    displayName: '',
    password: '',
    department: 'Curriculum Notes & Syllabus Review',
    permissions: ['notes_review', 'content_moderation'],
  });

  // New Task Form
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    assignedToSubAdminId: '',
    priority: 'medium' as 'low' | 'medium' | 'high' | 'urgent',
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
    category: 'Content Audit',
  });

  // Task Update Form (for completion notes & status)
  const [taskUpdateData, setTaskUpdateData] = useState({
    status: 'completed' as SubAdminTaskItem['status'],
    completionNotes: '',
  });

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [adminsData, tasksData] = await Promise.all([
        adminAuthService.getSubAdmins(),
        adminAuthService.getSubAdminTasks(),
      ]);
      setSubAdmins(adminsData || []);
      setTasks(tasksData || []);
      if (adminsData && adminsData.length > 0 && !newTask.assignedToSubAdminId) {
        setNewTask((prev) => ({ ...prev, assignedToSubAdminId: adminsData[0].id }));
      }
    } catch {
      setErrorMsg('Failed to load sub-admin data.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSubAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubAdmin.username || !newSubAdmin.email || !newSubAdmin.password) {
      setErrorMsg('Please fill out all required credentials.');
      return;
    }

    try {
      const res = await adminAuthService.createSubAdmin({
        username: newSubAdmin.username,
        email: newSubAdmin.email,
        displayName: newSubAdmin.displayName || newSubAdmin.username,
        password: newSubAdmin.password,
        department: newSubAdmin.department,
        assignedPermissions: newSubAdmin.permissions,
      });

      if (res.success) {
        setSuccessMsg(`Sub-Admin "${newSubAdmin.username}" created successfully with restricted role.`);
        setShowCreateSubAdminModal(false);
        setNewSubAdmin({
          username: '',
          email: '',
          displayName: '',
          password: '',
          department: 'Curriculum Notes & Syllabus Review',
          permissions: ['notes_review', 'content_moderation'],
        });
        loadData();
        setTimeout(() => setSuccessMsg(''), 4000);
      } else {
        setErrorMsg(res.error || 'Failed to create Sub-Admin.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error creating Sub-Admin.');
    }
  };

  const handleDeleteSubAdmin = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to deactivate and remove Sub-Admin "${name}"?`)) return;
    try {
      const res = await adminAuthService.deleteSubAdmin(id);
      if (res.success) {
        setSuccessMsg(`Sub-Admin "${name}" removed.`);
        loadData();
        setTimeout(() => setSuccessMsg(''), 3000);
      } else {
        setErrorMsg(res.error || 'Failed to delete Sub-Admin.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error deleting Sub-Admin.');
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.title || !newTask.description || !newTask.assignedToSubAdminId) {
      setErrorMsg('Please specify task title, description, and assign to a Sub-Admin.');
      return;
    }

    try {
      const res = await adminAuthService.createSubAdminTask(newTask);
      if (res.success) {
        setSuccessMsg('Task assigned successfully.');
        setShowCreateTaskModal(false);
        setNewTask({
          title: '',
          description: '',
          assignedToSubAdminId: subAdmins[0]?.id || '',
          priority: 'medium',
          dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
          category: 'Content Audit',
        });
        loadData();
        setTimeout(() => setSuccessMsg(''), 4000);
      } else {
        setErrorMsg(res.error || 'Failed to create task.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error assigning task.');
    }
  };

  const handleUpdateTaskStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;

    try {
      const res = await adminAuthService.updateSubAdminTask(editingTask.id, {
        status: taskUpdateData.status,
        completionNotes: taskUpdateData.completionNotes,
      });

      if (res.success) {
        setSuccessMsg('Task progress updated.');
        setEditingTask(null);
        loadData();
        setTimeout(() => setSuccessMsg(''), 3000);
      } else {
        setErrorMsg(res.error || 'Failed to update task.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error updating task.');
    }
  };

  const handleDeleteTask = async (taskId: string, title: string) => {
    if (!confirm(`Delete task "${title}"?`)) return;
    try {
      const res = await adminAuthService.deleteSubAdminTask(taskId);
      if (res.success) {
        setSuccessMsg('Task removed.');
        loadData();
        setTimeout(() => setSuccessMsg(''), 3000);
      } else {
        setErrorMsg(res.error || 'Failed to delete task.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error deleting task.');
    }
  };

  const filteredTasks = tasks.filter((t) => {
    if (statusFilter === 'all') return true;
    return t.status === statusFilter;
  });

  return (
    <div className="space-y-6">
      {/* Top Header & Tab Toggle */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-400" />
            <h2 className="text-lg font-bold text-slate-100">Sub-Admin Governance & Task Assignment</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            {isMasterAdmin
              ? 'As Main Admin, you can create Sub-Admin delegates, enforce security restrictions, and allocate research verification tasks.'
              : 'Sub-Admin Workspace: Review your assigned duties, update resolution statuses, and submit completion reports.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Sub-Admin limitation tabs */}
          <div className="flex bg-slate-950 p-1 rounded border border-slate-800">
            <button
              onClick={() => setActiveTab('tasks')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors ${
                activeTab === 'tasks' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isMasterAdmin ? `Tasks (${tasks.length})` : `My Assigned Tasks (${tasks.length})`}
            </button>
            {isMasterAdmin && (
              <button
                onClick={() => setActiveTab('subadmins')}
                className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors ${
                  activeTab === 'subadmins' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sub-Admins ({subAdmins.length})
              </button>
            )}
          </div>

          {isMasterAdmin && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowCreateTaskModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Assign Task
              </button>
              <button
                onClick={() => setShowCreateSubAdminModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded transition-colors"
              >
                <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                New Sub-Admin
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="bg-emerald-950/40 border border-emerald-800/60 rounded-lg p-3 flex items-center gap-2 text-xs text-emerald-300">
          <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="bg-rose-950/40 border border-rose-800/60 rounded-lg p-3 flex items-center gap-2 text-xs text-rose-300">
          <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Strict Limitations Summary Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <Shield className="w-5 h-5 text-indigo-400 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
              Enforced Sub-Admin Security Boundaries & Limitations
            </h4>
            <p className="text-xs text-slate-400 mt-1">
              By architectural design, Sub-Admins cannot access financial payment keys, modify system API credentials, alter master passwords, or toggle global UI features.
            </p>
            <div className="flex flex-wrap gap-2 mt-2">
              <span className="text-[10px] px-2 py-0.5 rounded bg-rose-950/80 text-rose-300 border border-rose-800/80 font-mono">
                RESTRICTION: NO API KEYS
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-rose-950/80 text-rose-300 border border-rose-800/80 font-mono">
                RESTRICTION: NO FINANCIALS & STRIPE/RAZORPAY
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-rose-950/80 text-rose-300 border border-rose-800/80 font-mono">
                RESTRICTION: NO MASTER CREDENTIALS EDIT
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-rose-950/80 text-rose-300 border border-rose-800/80 font-mono">
                RESTRICTION: NO GLOBAL UI SWITCHES
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* TAB 1: Tasks View */}
      {activeTab === 'tasks' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="flex items-center justify-between gap-4 bg-slate-900/60 border border-slate-800 p-3 rounded-lg">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Filter className="w-3.5 h-3.5" />
              <span>Filter Status:</span>
              {(['all', 'pending', 'in_progress', 'completed', 'verified'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2 py-0.5 rounded capitalize text-[11px] font-medium transition-colors ${
                    statusFilter === st
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>

            <span className="text-xs text-slate-400">
              Showing {filteredTasks.length} of {tasks.length} tasks
            </span>
          </div>

          {/* Tasks List */}
          {filteredTasks.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-10 text-center">
              <CheckSquare className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <p className="text-xs text-slate-400">No tasks found matching filter criteria.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {filteredTasks.map((task) => {
                const isOverdue = new Date(task.dueDate).getTime() < Date.now() && task.status !== 'completed';
                const priorityColors = {
                  urgent: 'bg-rose-950 text-rose-300 border-rose-800',
                  high: 'bg-amber-950 text-amber-300 border-amber-800',
                  medium: 'bg-indigo-950 text-indigo-300 border-indigo-800',
                  low: 'bg-slate-800 text-slate-300 border-slate-700',
                };
                const statusColors = {
                  pending: 'bg-amber-950/80 text-amber-300 border-amber-800',
                  in_progress: 'bg-blue-950/80 text-blue-300 border-blue-800',
                  completed: 'bg-emerald-950/80 text-emerald-300 border-emerald-800',
                  verified: 'bg-purple-950/80 text-purple-300 border-purple-800',
                };

                return (
                  <div
                    key={task.id}
                    className="bg-slate-900 border border-slate-800 rounded-lg p-4 hover:border-slate-700 transition-colors"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${
                              priorityColors[task.priority]
                            }`}
                          >
                            {task.priority} Priority
                          </span>
                          <span
                            className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${
                              statusColors[task.status]
                            }`}
                          >
                            {task.status.replace('_', ' ')}
                          </span>
                          <span className="text-[10px] text-slate-400 px-2 py-0.5 bg-slate-800 rounded border border-slate-700">
                            {task.category}
                          </span>
                          <span className="text-[11px] text-slate-400 flex items-center gap-1 ml-auto md:ml-0">
                            <Clock className="w-3 h-3" />
                            Due: {task.dueDate} {isOverdue && <span className="text-rose-400 font-bold">(Overdue)</span>}
                          </span>
                        </div>

                        <h3 className="text-sm font-bold text-slate-100 mt-2">{task.title}</h3>
                        <p className="text-xs text-slate-300 mt-1 leading-relaxed">{task.description}</p>

                        {task.completionNotes && (
                          <div className="mt-3 bg-slate-950 border border-slate-800 p-2.5 rounded text-xs text-slate-300">
                            <span className="text-[11px] font-semibold text-emerald-400 block mb-0.5">
                              Sub-Admin Completion Report:
                            </span>
                            {task.completionNotes}
                          </div>
                        )}

                        <div className="mt-3 text-[11px] text-slate-400 flex items-center gap-4">
                          <span>
                            Assigned to: <strong className="text-slate-200">{task.assignedToUsername}</strong>
                          </span>
                          <span>
                            Created by: <strong className="text-slate-300">{task.createdBy}</strong>
                          </span>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-2 self-end md:self-start flex-shrink-0">
                        <button
                          onClick={() => {
                            setEditingTask(task);
                            setTaskUpdateData({
                              status: task.status,
                              completionNotes: task.completionNotes || '',
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded transition-colors"
                        >
                          <Edit3 className="w-3 h-3 text-indigo-400" />
                          Update Progress
                        </button>

                        {isMasterAdmin && (
                          <button
                            onClick={() => handleDeleteTask(task.id, task.title)}
                            className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                            title="Delete Task"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Sub-Admins Directory (Main Admin Only) */}
      {activeTab === 'subadmins' && isMasterAdmin && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {subAdmins.map((admin) => (
            <div key={admin.id} className="bg-slate-900 border border-slate-800 rounded-lg p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-indigo-950 border border-indigo-800 flex items-center justify-center font-bold text-indigo-300">
                      {admin.displayName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-100">{admin.displayName}</h3>
                      <p className="text-xs text-slate-400 font-mono">@{admin.username}</p>
                    </div>
                  </div>

                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                    SUB_ADMIN
                  </span>
                </div>

                <div className="mt-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-300">
                    <span className="text-slate-400">Department:</span>
                    <span className="font-medium">{admin.department}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span className="text-slate-400">Email:</span>
                    <span className="font-mono">{admin.email}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span className="text-slate-400">Active Tasks:</span>
                    <span className="font-bold text-indigo-400">{admin.tasksCount || 0}</span>
                  </div>
                </div>

                {/* Limitations */}
                <div className="mt-3 pt-3 border-t border-slate-800">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                    Enforced Account Limitations:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {admin.limitations?.map((lim) => (
                      <span key={lim} className="text-[9px] px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-900 font-mono">
                        {lim}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {isMasterAdmin && (
                <div className="mt-4 pt-3 border-t border-slate-800 flex justify-end">
                  <button
                    onClick={() => handleDeleteSubAdmin(admin.id, admin.username)}
                    className="inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300 font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove Sub-Admin
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* CREATE SUB-ADMIN MODAL */}
      {showCreateSubAdminModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-400" />
              Create New Sub-Admin Account
            </h3>
            <p className="text-xs text-slate-400">
              Sub-Admins have strict limitations: they cannot modify payment keys, API credentials, or root system switches.
            </p>

            <form onSubmit={handleCreateSubAdmin} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Username *</label>
                <input
                  type="text"
                  required
                  value={newSubAdmin.username}
                  onChange={(e) => setNewSubAdmin({ ...newSubAdmin, username: e.target.value })}
                  placeholder="e.g. subadmin_editor"
                  className="w-full bg-slate-950 border border-slate-700 text-xs px-3 py-2 text-slate-200 rounded font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Display Name *</label>
                <input
                  type="text"
                  required
                  value={newSubAdmin.displayName}
                  onChange={(e) => setNewSubAdmin({ ...newSubAdmin, displayName: e.target.value })}
                  placeholder="e.g. Dr. Jordan Bell"
                  className="w-full bg-slate-950 border border-slate-700 text-xs px-3 py-2 text-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={newSubAdmin.email}
                  onChange={(e) => setNewSubAdmin({ ...newSubAdmin, email: e.target.value })}
                  placeholder="jordan.bell@rxscholar.edu"
                  className="w-full bg-slate-950 border border-slate-700 text-xs px-3 py-2 text-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Temporary Password *</label>
                <input
                  type="password"
                  required
                  value={newSubAdmin.password}
                  onChange={(e) => setNewSubAdmin({ ...newSubAdmin, password: e.target.value })}
                  placeholder="Minimum 6 characters"
                  className="w-full bg-slate-950 border border-slate-700 text-xs px-3 py-2 text-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Department / Working Group</label>
                <input
                  type="text"
                  value={newSubAdmin.department}
                  onChange={(e) => setNewSubAdmin({ ...newSubAdmin, department: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 text-xs px-3 py-2 text-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateSubAdminModal(false)}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded"
                >
                  Create Sub-Admin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ASSIGN TASK MODAL */}
      {showCreateTaskModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-lg w-full p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-indigo-400" />
              Assign Task to Sub-Admin
            </h3>

            <form onSubmit={handleCreateTask} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Task Title *</label>
                <input
                  type="text"
                  required
                  value={newTask.title}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                  placeholder="e.g. Audit USP Monograph Dissolution criteria"
                  className="w-full bg-slate-950 border border-slate-700 text-xs px-3 py-2 text-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Assign to Sub-Admin *</label>
                <select
                  value={newTask.assignedToSubAdminId}
                  onChange={(e) => setNewTask({ ...newTask, assignedToSubAdminId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 text-xs px-3 py-2 text-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  {subAdmins.map((admin) => (
                    <option key={admin.id} value={admin.id}>
                      {admin.displayName} (@{admin.username}) — {admin.department}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">Priority</label>
                  <select
                    value={newTask.priority}
                    onChange={(e) => setNewTask({ ...newTask, priority: e.target.value as any })}
                    className="w-full bg-slate-950 border border-slate-700 text-xs px-3 py-2 text-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1">Due Date</label>
                  <input
                    type="date"
                    required
                    value={newTask.dueDate}
                    onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 text-xs px-3 py-2 text-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Detailed Description & Criteria *</label>
                <textarea
                  rows={4}
                  required
                  value={newTask.description}
                  onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                  placeholder="Outline the exact deliverables, chapter references, and validation steps expected..."
                  className="w-full bg-slate-950 border border-slate-700 text-xs px-3 py-2 text-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 leading-relaxed"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateTaskModal(false)}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded"
                >
                  Assign Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UPDATE TASK MODAL */}
      {editingTask && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Edit3 className="w-4 h-4 text-indigo-400" />
              Update Task Progress: {editingTask.title}
            </h3>

            <form onSubmit={handleUpdateTaskStatus} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Status</label>
                <select
                  value={taskUpdateData.status}
                  onChange={(e) => setTaskUpdateData({ ...taskUpdateData, status: e.target.value as any })}
                  className="w-full bg-slate-950 border border-slate-700 text-xs px-3 py-2 text-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed (Awaiting Verification)</option>
                  {isMasterAdmin && <option value="verified">Verified & Closed (Main Admin)</option>}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Completion Notes / Action Report</label>
                <textarea
                  rows={4}
                  value={taskUpdateData.completionNotes}
                  onChange={(e) => setTaskUpdateData({ ...taskUpdateData, completionNotes: e.target.value })}
                  placeholder="Document actions taken, references verified, or reasons for status change..."
                  className="w-full bg-slate-950 border border-slate-700 text-xs px-3 py-2 text-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded"
                >
                  Save Progress
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
