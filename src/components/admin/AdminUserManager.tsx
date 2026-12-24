import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  Shield,
  ShieldCheck,
  UserCheck,
  UserX,
  Trash2,
  Edit2,
  Eye,
  Award,
  BookOpen,
  CheckSquare,
  Bookmark,
  Calendar,
  Mail,
  GraduationCap,
  X,
  AlertCircle,
  Download,
  Lock,
  KeyRound,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { UserProfile, UserRole, FirestoreUserDoc } from '../../types';
import { DbService } from '../../services/dbService';
import { adminAuthService } from '../../services/adminAuthService';
import { firebaseCloudFunctions } from '../../firebase/cloudFunctionsClient';
import { timestampToIso } from '../../firebase/collections';

interface AdminUserManagerProps {
  users?: UserProfile[];
  adminRole?: string;
  authProvider?: 'firebase' | 'express';
  canManageUsers?: boolean;
  onRefreshUsers?: () => void;
  onSubAdminUpdated?: () => void;
  onSetStatusMessage: (msg: string) => void;
}

const SUB_ADMIN_PERMISSION_OPTIONS = [
  { id: 'notes_review', label: 'Notes & Curriculum Review' },
  { id: 'content_moderation', label: 'Submission Moderation' },
  { id: 'pharmacovigilance_verify', label: 'Reports & Pharmacovigilance' },
  { id: 'monograph_review', label: 'Monograph Reference Check' },
];

export const AdminUserManager: React.FC<AdminUserManagerProps> = ({
  users = [],
  adminRole = 'SUB_ADMIN',
  authProvider,
  canManageUsers,
  onRefreshUsers,
  onSubAdminUpdated,
  onSetStatusMessage,
}) => {
  const isFirebaseMode = authProvider === 'firebase' && (adminRole === 'SUPER_ADMIN' || canManageUsers === true);
  const isMainAdmin = adminRole === 'SUPER_ADMIN' || canManageUsers === true;

  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [isEditingRole, setIsEditingRole] = useState(false);
  const [targetNewRole, setTargetNewRole] = useState<UserRole>('student');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Firebase Cloud Function paginated state
  const [cloudUsers, setCloudUsers] = useState<UserProfile[]>([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudTotalCount, setCloudTotalCount] = useState<number>(0);
  const [cloudNextCursor, setCloudNextCursor] = useState<string | null>(null);

  const [issuedCredentialsBanner, setIssuedCredentialsBanner] = useState<{
    username: string;
    password?: string;
    displayName: string;
  } | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    type: 'suspend' | 'disable' | 'delete';
    user: UserProfile;
  } | null>(null);

  // Sub-Admin assignment fields (Main Admin only)
  const [subAdminUsername, setSubAdminUsername] = useState('');
  const [subAdminDepartment, setSubAdminDepartment] = useState('Content & Task Moderation');
  const [subAdminPassword, setSubAdminPassword] = useState('');
  const [subAdminPermissions, setSubAdminPermissions] = useState<string[]>([
    'notes_review',
    'content_moderation',
  ]);

  const mapFirestoreUser = (docUser: FirestoreUserDoc): UserProfile => ({
    uid: docUser.uid,
    displayName: docUser.displayName || 'Pharmacy Scholar',
    email: docUser.email || '',
    photoURL: docUser.photoURL || undefined,
    role:
      docUser.role === 'user' || !docUser.role
        ? 'student'
        : (docUser.role as UserRole),
    status: docUser.accountStatus === 'active' ? 'active' : 'suspended',
    accountStatus: docUser.accountStatus,
    membership: docUser.membership,
    institution: docUser.institution,
    specialization: docUser.specialization,
    yearOfStudy: docUser.yearOfStudy,
    bio: docUser.bio,
    savedItemIds: docUser.savedItemIds || [],
    mcqsCompletedCount: docUser.mcqsCompletedCount || 0,
    mcqsCorrectCount: docUser.mcqsCorrectCount || 0,
    reputationPoints: docUser.reputationPoints || 0,
    createdAt: timestampToIso(docUser.createdAt) || new Date().toISOString(),
    lastActiveAt: timestampToIso(docUser.lastLoginAt) || undefined,
  });

  const loadCloudUsers = async (append = false, cursorUid?: string) => {
    if (!isFirebaseMode) return;
    setCloudLoading(true);
    setCloudError(null);
    try {
      const res = await firebaseCloudFunctions.getUserManagementList({
        pageSize: 25,
        cursorUid: append ? cursorUid : undefined,
        search: searchTerm.trim() || undefined,
        roleFilter,
        statusFilter,
      });
      const mapped = (res.users || []).map(mapFirestoreUser);
      setCloudUsers((prev) => (append ? [...prev, ...mapped] : mapped));
      setCloudTotalCount(res.totalCount ?? mapped.length);
      setCloudNextCursor(res.nextCursorUid || null);
    } catch (err: any) {
      setCloudError(err?.message || 'Failed to fetch Firestore user list.');
    } finally {
      setCloudLoading(false);
    }
  };

  useEffect(() => {
    if (isFirebaseMode) {
      loadCloudUsers(false);
    }
  }, [isFirebaseMode, roleFilter, statusFilter]);

  const activeSourceUsers = isFirebaseMode ? cloudUsers : users || [];

  // Filtered users
  const filteredUsers = activeSourceUsers.filter((u) => {
    const matchesSearch =
      !searchTerm.trim() ||
      u.displayName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.institution && u.institution.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (u.specialization && u.specialization.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'suspended'
        ? u.status === 'suspended' || u.accountStatus === 'suspended'
        : statusFilter === 'disabled'
        ? u.accountStatus === 'disabled'
        : u.status !== 'suspended' && u.accountStatus !== 'disabled');

    return matchesSearch && matchesRole && matchesStatus;
  });

  const openUserModal = (u: UserProfile, startInSubAdminMode = false) => {
    setActionError(null);
    setSelectedUser(u);
    const emailPrefix = (u.email.split('@')[0] || u.displayName || 'user')
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '_');
    setSubAdminUsername(`subadmin_${emailPrefix}`);
    setSubAdminDepartment('Content & Task Moderation');
    setSubAdminPassword('');
    setSubAdminPermissions(['notes_review', 'content_moderation']);

    if (startInSubAdminMode && isMainAdmin) {
      setTargetNewRole('sub-admin');
      setIsEditingRole(true);
    } else {
      setTargetNewRole(u.role);
      setIsEditingRole(false);
    }
  };

  const toggleSubAdminPermission = (permId: string) => {
    setSubAdminPermissions((prev) =>
      prev.includes(permId) ? prev.filter((p) => p !== permId) : [...prev, permId]
    );
  };

  const handleRoleChange = async (user: UserProfile, newRole: UserRole) => {
    if (!isMainAdmin) {
      setActionError('Access denied: Only authorized administrators can modify user roles.');
      return;
    }

    setActionError(null);
    setActionLoading(true);
    try {
      if (newRole === 'sub-admin') {
        if (subAdminPassword.trim() && subAdminPassword.trim().length < 6) {
          setActionError('Sub-Admin console password must be at least 6 characters.');
          setActionLoading(false);
          return;
        }

        const assignRes = await adminAuthService.assignUserAsSubAdmin({
          userId: user.uid,
          email: user.email,
          displayName: user.displayName,
          username: subAdminUsername.trim() || undefined,
          password: subAdminPassword.trim() || undefined,
          department: subAdminDepartment.trim() || 'Content & Task Moderation',
          assignedPermissions:
            subAdminPermissions.length > 0 ? subAdminPermissions : ['notes_review'],
        });

        if (!assignRes.success) {
          setActionError(assignRes.error || 'Failed to provision Sub-Admin access.');
          setActionLoading(false);
          return;
        }

        await DbService.updateUserRole(user.uid, 'sub-admin');
        setIssuedCredentialsBanner({
          username: assignRes.subAdmin?.username || subAdminUsername,
          password: assignRes.generatedPassword || undefined,
          displayName: user.displayName,
        });
        onSetStatusMessage(
          `${user.displayName} assigned as restricted Sub-Admin (@${assignRes.subAdmin?.username || subAdminUsername}).`
        );
        onSubAdminUpdated?.();
      } else {
        if (user.role === 'sub-admin') {
          await adminAuthService.revokeUserSubAdmin({
            email: user.email,
            userId: user.uid,
          });
          onSubAdminUpdated?.();
        }
        await DbService.updateUserRole(user.uid, newRole);
        onSetStatusMessage(`User role updated to ${newRole.toUpperCase()}.`);
      }

      setIsEditingRole(false);
      if (selectedUser && selectedUser.uid === user.uid) {
        setSelectedUser({ ...selectedUser, role: newRole });
      }
      onRefreshUsers?.();
      if (isFirebaseMode) await loadCloudUsers(false);
    } catch (err: any) {
      setActionError(err.message || 'Failed to update user role.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmToggleSuspend = async (user: UserProfile, explicitStatus?: 'active' | 'suspended' | 'disabled') => {
    if (!isMainAdmin) return;
    const isCurrentlyInactive = user.status === 'suspended' || user.accountStatus === 'disabled';
    const nextStatus = explicitStatus || (isCurrentlyInactive ? 'active' : 'suspended');
    setActionError(null);
    setActionLoading(true);
    try {
      if (isFirebaseMode) {
        await firebaseCloudFunctions.updateUserStatus({
          targetUid: user.uid,
          accountStatus: nextStatus,
          reason: `Administrator action (${nextStatus})`,
        });
        await loadCloudUsers(false);
      } else {
        await DbService.toggleSuspendUser(user.uid, nextStatus !== 'active');
        onRefreshUsers?.();
      }
      onSetStatusMessage(`User account updated to ${nextStatus}.`);
      if (selectedUser && selectedUser.uid === user.uid) {
        setSelectedUser({
          ...selectedUser,
          status: nextStatus === 'active' ? 'active' : 'suspended',
          accountStatus: nextStatus,
        });
      }
      setConfirmAction(null);
    } catch (err: any) {
      setActionError(err.message || 'Failed to update user status.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDeleteUser = async (user: UserProfile) => {
    if (!isMainAdmin) return;
    setActionError(null);
    setActionLoading(true);
    try {
      if (isFirebaseMode) {
        await firebaseCloudFunctions.updateUserStatus({
          targetUid: user.uid,
          accountStatus: 'disabled',
          reason: 'Account disabled by administrator',
        });
        await loadCloudUsers(false);
        onSetStatusMessage(`User "${user.displayName}" disabled via Firebase Cloud Function.`);
      } else {
        if (user.role === 'sub-admin') {
          await adminAuthService.revokeUserSubAdmin({ email: user.email, userId: user.uid });
          onSubAdminUpdated?.();
        }
        await DbService.deleteUser(user.uid);
        onSetStatusMessage(`User "${user.displayName}" deleted from database.`);
        onRefreshUsers?.();
      }
      if (selectedUser?.uid === user.uid) {
        setSelectedUser(null);
      }
      setConfirmAction(null);
    } catch (err: any) {
      setActionError(err.message || 'Failed to delete user.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleExportUsersCSV = () => {
    const headers = [
      'UID',
      'Display Name',
      'Email',
      'Role',
      'Status',
      'Institution',
      'Specialization',
      'MCQs Completed',
      'Reputation Points',
      'Joined Date',
    ];
    const rows = filteredUsers.map((u) => [
      u.uid,
      `"${(u.displayName || '').replace(/"/g, '""')}"`,
      `"${(u.email || '').replace(/"/g, '""')}"`,
      u.role,
      u.status || 'active',
      `"${(u.institution || '').replace(/"/g, '""')}"`,
      `"${(u.specialization || u.yearOfStudy || '').replace(/"/g, '""')}"`,
      String(u.mcqsCompletedCount || 0),
      String(u.reputationPoints || 0),
      u.createdAt || '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rxscholar-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onSetStatusMessage(`Exported ${filteredUsers.length} user records to CSV.`);
  };

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'super_admin':
      case 'admin':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-bold inline-flex items-center gap-1">
            <Shield className="w-3 h-3" /> {role === 'super_admin' ? 'Main Admin' : 'Admin'}
          </span>
        );
      case 'sub-admin':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold inline-flex items-center gap-1">
            <UserCheck className="w-3 h-3" /> Sub-Admin
          </span>
        );
      case 'faculty':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[11px] font-bold inline-flex items-center gap-1">
            <GraduationCap className="w-3 h-3" /> Faculty
          </span>
        );
      case 'contributor':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[11px] font-bold inline-flex items-center gap-1">
            <BookOpen className="w-3 h-3" /> Contributor
          </span>
        );
      case 'pharmacist':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold inline-flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" /> Pharmacist
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
            Student
          </span>
        );
    }
  };

  const subAdminsCount = activeSourceUsers.filter((u) => u.role === 'sub-admin').length;
  const suspendedCount = activeSourceUsers.filter(
    (u) => u.status === 'suspended' || u.accountStatus === 'suspended' || u.accountStatus === 'disabled'
  ).length;

  return (
    <div className="space-y-5">
      {/* Header controls & stats */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-slate-200">
        <div>
          <h3 className="text-base font-bold text-slate-800 font-serif flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            <span>User Management &amp; Role Governance</span>
          </h3>
          <p className="text-xs text-slate-500">
            {isFirebaseMode
              ? 'Live Firestore user directory powered by getUserManagementList & updateUserStatus Cloud Functions.'
              : isMainAdmin
              ? 'Manage platform members, assign restricted Sub-Admin roles, and govern account status.'
              : 'Read-only directory view of platform scholars, pharmacists, and faculty members.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold tabular-nums">
            {isFirebaseMode ? cloudTotalCount : activeSourceUsers.length} Total · {subAdminsCount} Sub-Admins ·{' '}
            {suspendedCount} Restricted
          </div>
          {isFirebaseMode && (
            <button
              type="button"
              disabled={cloudLoading}
              onClick={() => loadCloudUsers(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${cloudLoading ? 'animate-spin' : ''}`} />
              <span>Sync Firestore</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportUsersCSV}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Role-Based Access Indicator */}
      {!isMainAdmin && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Read-Only Directory (Sub-Admin Access)</p>
            <p className="text-amber-800/90 mt-0.5">
              Role assignment, Sub-Admin delegation, account suspension, and user deletion require Main Admin clearance. You can inspect user profiles below.
            </p>
          </div>
        </div>
      )}

      {/* Firebase Error Banner */}
      {cloudError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{cloudError}</span>
          </span>
          <button
            type="button"
            onClick={() => loadCloudUsers(false)}
            className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Error Banner */}
      {actionError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{actionError}</span>
          </span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-rose-500 hover:text-rose-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Newly Provisioned Sub-Admin Credentials Banner */}
      {issuedCredentialsBanner && isMainAdmin && (
        <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-950 text-xs flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">
                Sub-Admin Role Assigned: {issuedCredentialsBanner.displayName}
              </p>
              <p className="text-indigo-800">
                Console Username:{' '}
                <code className="px-1.5 py-0.5 rounded bg-white border border-indigo-200 font-mono font-bold">
                  {issuedCredentialsBanner.username}
                </code>
                {issuedCredentialsBanner.password && (
                  <>
                    {' '}· Temporary Password:{' '}
                    <code className="px-1.5 py-0.5 rounded bg-white border border-indigo-200 font-mono font-bold">
                      {issuedCredentialsBanner.password}
                    </code>
                  </>
                )}
              </p>
              <p className="text-[11px] text-indigo-700">
                Strict restrictions applied: NO_API_KEYS, NO_FINANCIALS, NO_ADMIN_CREDENTIALS, NO_SYSTEM_TOGGLES.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIssuedCredentialsBanner(null)}
            className="text-indigo-500 hover:text-indigo-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search and Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && isFirebaseMode) {
                loadCloudUsers(false);
              }
            }}
            placeholder="Search by name, email, institution..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white text-slate-900"
          />
        </div>

        <div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white text-slate-900 font-medium"
          >
            <option value="all">All Roles (All Privileges)</option>
            <option value="user">Standard Users</option>
            <option value="student">Students</option>
            <option value="pharmacist">Licensed Pharmacists</option>
            <option value="contributor">Content Contributors</option>
            <option value="faculty">Faculty &amp; Professors</option>
            <option value="sub-admin">Sub-Admins (Delegated)</option>
            <option value="admin">Platform Administrators</option>
          </select>
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white text-slate-900 font-medium"
          >
            <option value="all">All Account Statuses</option>
            <option value="active">Active Only</option>
            <option value="suspended">Suspended Only</option>
            {isFirebaseMode && <option value="disabled">Disabled Only</option>}
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-3">User / Identity</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Academic Institution</th>
                <th className="px-4 py-3 text-center">MCQ Stats</th>
                <th className="px-4 py-3 text-center">Reputation</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cloudLoading && filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    Loading user directory from Firestore...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    No matching users found for this filter.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isSuspended = u.status === 'suspended' || u.accountStatus === 'suspended' || u.accountStatus === 'disabled';
                  const accuracy =
                    u.mcqsCompletedCount && u.mcqsCompletedCount > 0
                      ? Math.round(((u.mcqsCorrectCount || 0) / u.mcqsCompletedCount) * 100)
                      : 0;
                  const canAssignSubAdmin =
                    isMainAdmin &&
                    u.role !== 'sub-admin' &&
                    u.role !== 'admin' &&
                    u.role !== 'super_admin';

                  return (
                    <tr
                      key={u.uid}
                      className={`hover:bg-slate-50/80 transition ${
                        isSuspended ? 'bg-rose-50/30 text-slate-500' : ''
                      }`}
                    >
                      {/* Name & Email */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-slate-800 text-white font-bold text-xs flex items-center justify-center shrink-0">
                            {u.displayName.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">{u.displayName}</p>
                            <p className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                              <Mail className="w-3 h-3 text-slate-400" />
                              <span>{u.email}</span>
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Role */}
                      <td className="px-4 py-3 whitespace-nowrap">{getRoleBadge(u.role)}</td>

                      {/* Institution & Specialization */}
                      <td className="px-4 py-3">
                        <p className="text-slate-800 font-medium truncate max-w-xs">
                          {u.institution || '—'}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate max-w-xs">
                          {u.specialization || u.yearOfStudy || 'General Pharmacy'}
                        </p>
                      </td>

                      {/* MCQ Stats */}
                      <td className="px-4 py-3 text-center">
                        <span className="font-bold text-slate-800">
                          {u.mcqsCompletedCount || 0}
                        </span>
                        <span className="text-[10px] text-slate-400 ml-1">
                          ({accuracy}%)
                        </span>
                      </td>

                      {/* Reputation */}
                      <td className="px-4 py-3 text-center font-mono font-bold text-amber-600">
                        {u.reputationPoints || 0} pts
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        {u.accountStatus === 'disabled' ? (
                          <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 font-bold text-[10px]">
                            Disabled
                          </span>
                        ) : isSuspended ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px]">
                            Suspended
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                            Active
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openUserModal(u, false)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer"
                            title={isMainAdmin ? 'View User & Manage Role' : 'View Read-Only Profile'}
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {canAssignSubAdmin && (
                            <button
                              type="button"
                              onClick={() => openUserModal(u, true)}
                              className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                              title="Assign Sub-Admin Role"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Make Sub-Admin</span>
                            </button>
                          )}

                          {isMainAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => setConfirmAction({ type: 'suspend', user: u })}
                                className={`p-1.5 rounded-lg transition cursor-pointer ${
                                  isSuspended
                                    ? 'text-emerald-600 hover:bg-emerald-50'
                                    : 'text-amber-600 hover:bg-amber-50'
                                }`}
                                title={isSuspended ? 'Reactivate User' : 'Suspend Account'}
                              >
                                {isSuspended ? (
                                  <UserCheck className="w-4 h-4" />
                                ) : (
                                  <UserX className="w-4 h-4" />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => setConfirmAction({ type: 'delete', user: u })}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                title="Delete User Record"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {isFirebaseMode && cloudNextCursor && (
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Showing {cloudUsers.length} of {cloudTotalCount} Firestore user records
            </span>
            <button
              type="button"
              onClick={() => loadCloudUsers(true, cloudNextCursor)}
              disabled={cloudLoading}
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${cloudLoading ? 'animate-spin' : ''}`} />
              <span>{cloudLoading ? 'Loading...' : 'Load More Users'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Inline Confirmation Modal (Main Admin Only) */}
      {confirmAction && isMainAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-5 border border-slate-200 space-y-4">
            <div className="flex items-center gap-2.5 text-slate-900">
              <AlertCircle
                className={`w-5 h-5 ${
                  confirmAction.type === 'delete' ? 'text-rose-600' : 'text-amber-600'
                }`}
              />
              <h4 className="font-bold text-sm">
                {confirmAction.type === 'delete'
                  ? isFirebaseMode
                    ? 'Confirm Account Disable'
                    : 'Confirm User Deletion'
                  : confirmAction.user.status === 'suspended' || confirmAction.user.accountStatus === 'disabled'
                  ? 'Confirm Account Reactivation'
                  : 'Confirm Account Suspension'}
              </h4>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {confirmAction.type === 'delete'
                ? isFirebaseMode
                  ? `Disable Firestore & Auth login access for "${confirmAction.user.displayName}" (${confirmAction.user.email})? This can be reversed later by an authorized admin.`
                  : `Permanently delete user "${confirmAction.user.displayName}" (${confirmAction.user.email})? This action cannot be undone.`
                : confirmAction.user.status === 'suspended' || confirmAction.user.accountStatus === 'disabled'
                ? `Reactivate account access for "${confirmAction.user.displayName}"?`
                : `Suspend account access for "${confirmAction.user.displayName}"?`}
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                disabled={actionLoading}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={() =>
                  confirmAction.type === 'delete'
                    ? handleConfirmDeleteUser(confirmAction.user)
                    : handleConfirmToggleSuspend(confirmAction.user)
                }
                className={`px-3.5 py-1.5 rounded-lg text-white text-xs font-bold cursor-pointer disabled:opacity-50 ${
                  confirmAction.type === 'delete'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                {actionLoading ? 'Processing...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Details Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="p-5 bg-gradient-to-r from-slate-900 to-blue-950 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-500 text-white font-bold text-base flex items-center justify-center">
                  {selectedUser.displayName.charAt(0)}
                </div>
                <div>
                  <h3 className="font-bold text-base font-serif">{selectedUser.displayName}</h3>
                  <p className="text-xs text-blue-200">{selectedUser.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 overflow-y-auto flex-1 custom-scrollbar">
              {/* Role & Status Row */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    Assigned Role &amp; Privileges
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {getRoleBadge(selectedUser.role)}
                    <span className="text-xs text-slate-500 font-mono">UID: {selectedUser.uid}</span>
                  </div>
                </div>

                {isMainAdmin ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingRole(!isEditingRole)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1.5 transition cursor-pointer shrink-0"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>{isEditingRole ? 'Close Role Editor' : 'Change Role'}</span>
                  </button>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-slate-200/80 text-slate-600 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0">
                    <Lock className="w-3 h-3" /> Read-Only
                  </span>
                )}
              </div>

              {/* Role Edit Panel (Main Admin Only) */}
              {isMainAdmin && isEditingRole && (
                <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 space-y-3 animate-fade-in">
                  <h4 className="text-xs font-bold text-blue-900">
                    Select New Role Permission (Main Admin Control):
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(
                      ['student', 'pharmacist', 'contributor', 'faculty', 'sub-admin', 'admin'] as UserRole[]
                    ).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setTargetNewRole(r)}
                        className={`p-2 rounded-lg text-xs font-bold capitalize transition border cursor-pointer ${
                          targetNewRole === r
                            ? r === 'sub-admin'
                              ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                              : 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>

                  {/* Sub-Admin Access & Restriction Configuration */}
                  {targetNewRole === 'sub-admin' && (
                    <div className="p-3.5 rounded-xl bg-white border border-amber-300 space-y-3 text-xs">
                      <div className="flex items-center gap-1.5 text-amber-900 font-bold">
                        <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                        <span>Sub-Admin Restricted Console Access</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Console Username
                          </label>
                          <input
                            type="text"
                            value={subAdminUsername}
                            onChange={(e) => setSubAdminUsername(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono text-xs text-slate-900 bg-slate-50"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Department / Scope
                          </label>
                          <input
                            type="text"
                            value={subAdminDepartment}
                            onChange={(e) => setSubAdminDepartment(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-900 bg-slate-50"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Sub-Admin Console Password (Optional — auto-generates if blank)
                        </label>
                        <input
                          type="password"
                          value={subAdminPassword}
                          onChange={(e) => setSubAdminPassword(e.target.value)}
                          placeholder="Minimum 6 characters or leave blank for auto-generated"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-900 bg-slate-50"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Allowed Task Scopes
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {SUB_ADMIN_PERMISSION_OPTIONS.map((opt) => (
                            <label
                              key={opt.id}
                              className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={subAdminPermissions.includes(opt.id)}
                                onChange={() => toggleSubAdminPermission(opt.id)}
                                className="rounded border-slate-300 text-amber-600"
                              />
                              <span>{opt.label}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-[10px] text-rose-800">
                        <strong>Enforced Restrictions:</strong> Sub-Admins receive read-only directory &amp; task-specific access only. System UI switches, payment gateways, API keys, and Main Admin credentials remain strictly blocked.
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingRole(false)}
                      className="px-3 py-1 text-xs text-slate-600 hover:bg-slate-200/60 rounded-md font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={
                        actionLoading ||
                        (targetNewRole === selectedUser.role && targetNewRole !== 'sub-admin')
                      }
                      onClick={() => handleRoleChange(selectedUser, targetNewRole)}
                      className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-xs transition disabled:opacity-50 cursor-pointer"
                    >
                      {actionLoading
                        ? 'Saving...'
                        : targetNewRole === 'sub-admin'
                        ? 'Assign Sub-Admin Role'
                        : 'Save Role'}
                    </button>
                  </div>
                </div>
              )}

              {/* Academic Details */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Institution</span>
                  <p className="font-bold text-slate-800 mt-0.5">
                    {selectedUser.institution || 'Not Provided'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">
                    Specialization / Level
                  </span>
                  <p className="font-bold text-slate-800 mt-0.5">
                    {selectedUser.specialization || selectedUser.yearOfStudy || 'General'}
                  </p>
                </div>
              </div>

              {/* Bio */}
              {selectedUser.bio && (
                <div>
                  <span className="text-xs font-bold text-slate-700 block mb-1">Academic Bio</span>
                  <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200 leading-relaxed">
                    {selectedUser.bio}
                  </p>
                </div>
              )}

              {/* Activity & Performance Metrics */}
              <div>
                <span className="text-xs font-bold text-slate-700 block mb-2">
                  Platform Activity Metrics
                </span>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                    <Award className="w-5 h-5 text-amber-600 mx-auto mb-1" />
                    <p className="text-base font-bold text-amber-900">
                      {selectedUser.reputationPoints || 0}
                    </p>
                    <p className="text-[10px] text-amber-700 font-semibold">Reputation Pts</p>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <CheckSquare className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
                    <p className="text-base font-bold text-emerald-900">
                      {selectedUser.mcqsCompletedCount || 0}
                    </p>
                    <p className="text-[10px] text-emerald-700 font-semibold">MCQs Solved</p>
                  </div>
                  <div className="p-3 rounded-xl bg-purple-50 border border-purple-200">
                    <Bookmark className="w-5 h-5 text-purple-600 mx-auto mb-1" />
                    <p className="text-base font-bold text-purple-900">
                      {selectedUser.savedItemIds?.length || 0}
                    </p>
                    <p className="text-[10px] text-purple-700 font-semibold">Saved Items</p>
                  </div>
                </div>
              </div>

              {/* Registration timestamp */}
              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-3 border-t border-slate-100">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Joined: {new Date(selectedUser.createdAt).toLocaleDateString()}</span>
                </span>
                <span className="capitalize font-semibold text-slate-600">
                  Account status: {selectedUser.status || 'active'}
                </span>
              </div>
            </div>

            {/* Modal Footer actions */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
              {isMainAdmin ? (
                <button
                  type="button"
                  onClick={() => setConfirmAction({ type: 'suspend', user: selectedUser })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    selectedUser.status === 'suspended' || selectedUser.accountStatus === 'disabled'
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                  }`}
                >
                  {selectedUser.status === 'suspended' || selectedUser.accountStatus === 'disabled' ? (
                    <UserCheck className="w-4 h-4" />
                  ) : (
                    <UserX className="w-4 h-4" />
                  )}
                  <span>
                    {selectedUser.status === 'suspended' || selectedUser.accountStatus === 'disabled'
                      ? 'Reactivate Account'
                      : 'Suspend Account'}
                  </span>
                </button>
              ) : (
                <span className="text-[11px] text-slate-500 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" /> Read-only view
                </span>
              )}

              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
