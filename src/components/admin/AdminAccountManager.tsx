import React, { useState, useEffect } from 'react';
import {
  Users,
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  Plus,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  Copy,
  Check,
  Smartphone,
  Sliders,
  Flame,
} from 'lucide-react';
import { adminAuthService } from '../../services/adminAuthService';
import { firebaseCloudFunctions } from '../../firebase/cloudFunctionsClient';
import { timestampToIso } from '../../firebase/collections';
import {
  AdminAccount,
  AdminSession,
  AdminProfileDoc,
  AdminPermissionKey,
  AdminPermissionsMap,
  ALL_ADMIN_PERMISSIONS,
  DEFAULT_ADMIN_PERMISSIONS,
  DEFAULT_SUPER_ADMIN_PERMISSIONS,
} from '../../types';

interface AdminAccountManagerProps {
  currentSession: AdminSession;
}

const PERMISSION_LABELS: Record<AdminPermissionKey, string> = {
  manageUsers: 'Manage Users',
  manageContent: 'Manage Content',
  manageEquipment: 'Manage Equipment',
  manageResearch: 'Manage Research',
  manageMemberships: 'Manage Memberships',
  manageSystemSettings: 'Manage System Settings',
  viewAuditLogs: 'View Audit Logs',
  manageIntegrations: 'Manage External Integrations',
  manageIntegrationSecrets: 'Replace Integration Secrets & Delete',
  manageAIModels: 'Manage AI Models',
  manageAIPrompts: 'Manage AI Prompts & Versions',
  manageAIConfigurations: 'Manage AI Configurations & Policies',
  manageAIUsage: 'Manage AI Usage & Quotas',
  manageResearchAnalysis: 'Manage AI Research Analysis',
  manageGeneratedContent: 'Manage AI Generated Content',
  approveAIContent: 'Approve AI Generated Content',
  publishAIContent: 'Publish AI Generated Content',
  manageWritingStudio: 'Manage Writing Studio Controls',
  manageDocumentTypes: 'Manage Writing Document Types',
  manageTemplates: 'Manage Writing Templates',
  manageWritingPrompts: 'Manage Writing AI Prompts',
  manageAIWritingSettings: 'Manage Writing AI Settings',
  manageWritingMembership: 'Manage Writing Memberships & Limits',
  viewWritingAnalytics: 'View Writing Studio Analytics',
  manageWritingContent: 'Moderate Writing Studio Documents',
  managePharmacyNotes: 'Manage AI Pharmacy Notes Console',
  managePharmacyCatalogue: 'Manage Pharmacy Academic Catalogue',
  managePharmacyTemplates: 'Manage Pharmacy Note Templates',
  managePharmacyPrompts: 'Manage Pharmacy AI Prompts',
  managePharmacyAISettings: 'Manage Pharmacy AI Models & Limits',
  managePharmacySources: 'Manage Pharmacy Trusted Sources',
  managePharmacyMembership: 'Manage Pharmacy Membership & Quotas',
  viewPharmacyAnalytics: 'View Pharmacy Notes Analytics',
  publishPharmacyNotes: 'Publish & Moderate Pharmacy Notes',
  manageAcademyContent: 'Manage Research Academy Content',
  manageAcademySettings: 'Manage Research Academy Settings',
  viewAcademyAnalytics: 'View Research Academy Analytics',
  manageResearchLab: 'Manage Research Lab Workspace',
  manageDrugLab: 'Manage Drug Lab Workspace',
  manageDrugDataSources: 'Manage Drug Lab Data Sources',
  manageComputationalServices: 'Manage Computational Services',
  manageResearchContent: 'Manage Research Lab Content',
  manageResearchSettings: 'Manage Research Lab Settings',
  managePVReports: 'Manage Pharmacovigilance Reports',
  managePVReviewer: 'Review Pharmacovigilance Cases',
  managePVMedicalReview: 'Perform PV Medical Review',
  managePVSafetyAlerts: 'Manage PV Safety Alerts',
  managePVTerminology: 'Manage PV Terminology',
  managePVSettings: 'Manage PV Settings',
  viewPVAuditLogs: 'View PV Audit Logs',
  exportPVPatientData: 'Export PV Patient Data',
  manageIndustrialContent: 'Manage Industrial Pharmacy Content',
  manageIndustrialEquipment: 'Manage Industrial Equipment Links',
  manageIndustrialSettings: 'Manage Industrial Hub Settings',
  viewIndustrialAnalytics: 'View Industrial Hub Analytics',
  approveIndustrialContent: 'Approve & Publish Industrial Content',
  managePharmaLabContent: 'Manage Pharma Lab Content & Topics',
  managePharmaLabSettings: 'Manage Pharma Lab Settings & AI',
  manageSSTMethods: 'Manage HPLC SST Methods & Draft Criteria',
  approveSSTCriteria: 'Approve HPLC SST Methods & Criteria Versions',
  reviewSSTAnalyses: 'Review & Sign Off HPLC SST Analyses',
  manageSSTSettings: 'Manage HPLC SST Settings & AI Prompts',
  manageChromatogramContent: 'Manage Chromatogram Learning Content & Datasets',
  reviewChromatogramAnalyses: 'Review Chromatogram Analyses & Peak Edits',
  transferChromatogramToSST: 'Transfer Chromatogram Data to Phase 2 SST',
  manageChromatogramSettings: 'Manage Chromatogram Analyzer Settings & Limits',
  manageGCMethods: 'Manage GC Methods & Draft Criteria',
  approveGCCriteria: 'Approve GC Methods & Acceptance Criteria',
  reviewGCAnalyses: 'Review & Sign Off GC Analyses & SST',
  manageHPTLCMethods: 'Manage HPTLC Methods & Draft Criteria',
  approveHPTLCCriteria: 'Approve HPTLC Methods & Acceptance Criteria',
  reviewHPTLCAnalyses: 'Review & Sign Off HPTLC Plates & SST',
  managePhase4Settings: 'Manage GC & HPTLC Module Settings & Quotas',
  manageDissolutionMethods: 'Create & Manage Dissolution Methods & Templates',
  approveDissolutionCriteria: 'Approve Dissolution Acceptance Criteria (Q Value)',
  reviewDissolutionAnalyses: 'Review & Lock Dissolution Testing Evaluations',
  manageDissolutionSettings: 'Manage Dissolution Module Settings & Quotas',
  managePharmaSuiteContent: 'Manage Pharma Lab Suite (Phases 6–15) Content',
  reviewPharmaSuiteRecords: 'Review Pharma Lab Suite Records & OOS/QA',
  approvePharmaSuiteRecords: 'Approve Pharma Lab Methods, SOPs & Specs',
  managePharmaSuiteSettings: 'Manage Pharma Lab Suite Settings & AI Quotas',
  managePharmaNews: 'Manage & Curate Pharmaceutical News & Alerts',
  approvePharmaNews: 'Approve, Publish & Retract Pharma News & Safety Alerts',
  managePharmaNewsSettings: 'Manage Pharma News Sources, Ingestion & AI Settings',
  manageLiteratureProviders: 'Manage Literature Database Providers & APIs',
  manageLiteratureSettings: 'Manage Literature Center Quotas & Settings',
  reviewLiteratureDuplicates: 'Review Literature Duplicate Matches',
  manageDiscoveryAI: 'Manage Discovery AI Workspaces, Quotas & Agent Settings',
  manageDiscoveryProviders: 'Configure & Test Discovery AI External Compute Workers',
  manageDataIntegrity: 'Manage Global Duplicate Detection Policies & Reversible Merges',
  reviewDuplicateRecords: 'Review & Resolve Duplicate File, Paper & Compound Matches',
};

export const AdminAccountManager: React.FC<AdminAccountManagerProps> = ({ currentSession }) => {
  const isFirebaseSession = currentSession.authProvider === 'firebase';
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [firebaseAdmins, setFirebaseAdmins] = useState<AdminProfileDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // New Admin Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<'SUPER_ADMIN' | 'ADMIN' | 'MODERATOR'>('ADMIN');
  const [newFbRole, setNewFbRole] = useState<'admin' | 'super_admin'>('admin');
  const [newFbPermissions, setNewFbPermissions] = useState<AdminPermissionsMap>({ ...DEFAULT_ADMIN_PERMISSIONS });
  const [newPassword, setNewPassword] = useState('');
  const [createSubmitting, setCreateSubmitting] = useState(false);

  // Edit Permissions Modal (Firebase mode)
  const [editingPermissionsAdmin, setEditingPermissionsAdmin] = useState<AdminProfileDoc | null>(null);
  const [draftPermissions, setDraftPermissions] = useState<AdminPermissionsMap>({ ...DEFAULT_ADMIN_PERMISSIONS });
  const [permSubmitting, setPermSubmitting] = useState(false);

  // Inline confirmation modal (replaces window.confirm)
  const [confirmToggleTarget, setConfirmToggleTarget] = useState<{
    uid: string;
    label: string;
    currentlyActive: boolean;
    mode: 'firebase' | 'express';
  } | null>(null);
  const [toggleSubmitting, setToggleSubmitting] = useState(false);

  // Change Password Modal (Express mode)
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [changeNewPassword, setChangeNewPassword] = useState('');
  const [changePasswordSubmitting, setChangePasswordSubmitting] = useState(false);

  // 2FA Setup Modal (Express mode)
  const [show2FAModal, setShow2FAModal] = useState(false);
  const [setup2FAData, setSetup2FAData] = useState<{
    secret: string;
    otpauthUrl: string;
    recoveryCodes: string[];
  } | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [twoFASubmitting, setTwoFASubmitting] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // 2FA Disable Modal (Express mode)
  const [showDisable2FAModal, setShowDisable2FAModal] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableSubmitting, setDisableSubmitting] = useState(false);

  const fetchAccounts = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      if (isFirebaseSession) {
        const res = await firebaseCloudFunctions.listAdminProfiles();
        setFirebaseAdmins(res.admins || []);
      } else {
        const data = await adminAuthService.getAdminAccounts();
        setAccounts(data);
      }
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load administrator profiles.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, [isFirebaseSession]);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (isFirebaseSession) {
      if (!newEmail.trim() || !newDisplayName.trim()) {
        setMessage({ type: 'error', text: 'Email and Display Name are required for Firebase Admin provisioning.' });
        return;
      }
      if (newPassword.trim() && newPassword.trim().length < 10) {
        setMessage({ type: 'error', text: 'Initial password for new Auth user must be at least 10 characters.' });
        return;
      }
      setCreateSubmitting(true);
      try {
        const res = await firebaseCloudFunctions.createAdmin({
          email: newEmail.trim(),
          displayName: newDisplayName.trim(),
          adminRole: newFbRole,
          permissions: newFbRole === 'super_admin' ? DEFAULT_SUPER_ADMIN_PERMISSIONS : newFbPermissions,
          initialPassword: newPassword.trim() || undefined,
        });
        setShowCreateModal(false);
        setNewEmail('');
        setNewDisplayName('');
        setNewPassword('');
        setNewFbPermissions({ ...DEFAULT_ADMIN_PERMISSIONS });
        setMessage({
          type: 'success',
          text: `Firebase Admin '${res.adminProfile.email}' provisioned (${res.adminProfile.adminRole}).`,
        });
        await fetchAccounts();
      } catch (err: any) {
        setMessage({ type: 'error', text: err?.message || 'Failed to create Firebase admin.' });
      } finally {
        setCreateSubmitting(false);
      }
      return;
    }

    if (!newUsername.trim() || !newPassword.trim()) {
      setMessage({ type: 'error', text: 'Username and initial password are required.' });
      return;
    }
    setCreateSubmitting(true);

    const res = await adminAuthService.createAdminAccount({
      username: newUsername.trim(),
      email: newEmail.trim(),
      displayName: newDisplayName.trim() || newUsername.trim(),
      role: newRole,
      initialPassword: newPassword,
    });

    setCreateSubmitting(false);
    if (res.success) {
      setShowCreateModal(false);
      setNewUsername('');
      setNewEmail('');
      setNewDisplayName('');
      setNewPassword('');
      setMessage({ type: 'success', text: `Administrator account '${newUsername}' created successfully.` });
      fetchAccounts();
    } else {
      setMessage({ type: 'error', text: res.error || 'Failed to create administrator account.' });
    }
  };

  const handleConfirmToggleStatus = async () => {
    if (!confirmToggleTarget) return;
    setToggleSubmitting(true);
    setMessage(null);

    try {
      if (confirmToggleTarget.mode === 'firebase') {
        const reactivate = !confirmToggleTarget.currentlyActive;
        await firebaseCloudFunctions.deactivateAdmin(confirmToggleTarget.uid, reactivate);
        setMessage({
          type: 'success',
          text: `Administrator '${confirmToggleTarget.label}' is now ${reactivate ? 'active' : 'disabled'}.`,
        });
      } else {
        const nextActive = !confirmToggleTarget.currentlyActive;
        const res = await adminAuthService.updateAdminAccount(confirmToggleTarget.uid, {
          isActive: nextActive,
        });
        if (!res.success) {
          throw new Error(res.error || 'Failed to update account.');
        }
        setMessage({
          type: 'success',
          text: `Account '${confirmToggleTarget.label}' is now ${nextActive ? 'active' : 'suspended'}.`,
        });
      }
      setConfirmToggleTarget(null);
      await fetchAccounts();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Failed to update administrator status.' });
    } finally {
      setToggleSubmitting(false);
    }
  };

  const handleChangeFirebaseAdminRole = async (admin: AdminProfileDoc, nextRole: 'admin' | 'super_admin') => {
    setMessage(null);
    try {
      await firebaseCloudFunctions.updateAdminRole(admin.uid, nextRole);
      setMessage({ type: 'success', text: `Updated '${admin.email}' role to ${nextRole}.` });
      await fetchAccounts();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Failed to update administrator role.' });
    }
  };

  const handleSavePermissions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPermissionsAdmin) return;
    setPermSubmitting(true);
    setMessage(null);
    try {
      await firebaseCloudFunctions.updateAdminPermissions(editingPermissionsAdmin.uid, draftPermissions);
      setMessage({
        type: 'success',
        text: `Updated granular permissions for '${editingPermissionsAdmin.email}'.`,
      });
      setEditingPermissionsAdmin(null);
      await fetchAccounts();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Failed to update permissions.' });
    } finally {
      setPermSubmitting(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword || !changeNewPassword) {
      setMessage({ type: 'error', text: 'Both current and new passwords are required.' });
      return;
    }
    setChangePasswordSubmitting(true);
    setMessage(null);

    const res = await adminAuthService.changePassword(oldPassword, changeNewPassword);
    setChangePasswordSubmitting(false);

    if (res.success) {
      setShowChangePasswordModal(false);
      setOldPassword('');
      setChangeNewPassword('');
      setMessage({ type: 'success', text: 'Administrator password updated successfully.' });
    } else {
      setMessage({ type: 'error', text: res.error || 'Failed to change password.' });
    }
  };

  const handleStart2FASetup = async () => {
    const setup = await adminAuthService.setup2FA();
    if (setup) {
      setSetup2FAData(setup);
      setShow2FAModal(true);
      setVerificationCode('');
    } else {
      setMessage({ type: 'error', text: 'Failed to generate 2FA credentials.' });
    }
  };

  const handleConfirm2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setup2FAData || verificationCode.length !== 6) {
      return;
    }
    setTwoFASubmitting(true);
    const res = await adminAuthService.enable2FA(
      setup2FAData.secret,
      verificationCode.trim(),
      setup2FAData.recoveryCodes
    );
    setTwoFASubmitting(false);

    if (res.success) {
      setShow2FAModal(false);
      setMessage({ type: 'success', text: 'Two-Factor Authentication activated successfully on your account!' });
      fetchAccounts();
    } else {
      setMessage({
        type: 'error',
        text: res.error || 'Invalid 6-digit code. Please verify against your authenticator app.',
      });
    }
  };

  const handleDisable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disablePassword) return;
    setDisableSubmitting(true);
    const res = await adminAuthService.disable2FA(disablePassword);
    setDisableSubmitting(false);

    if (res.success) {
      setShowDisable2FAModal(false);
      setDisablePassword('');
      setMessage({ type: 'success', text: 'Two-Factor Authentication disabled.' });
      fetchAccounts();
    } else {
      setMessage({ type: 'error', text: res.error || 'Incorrect password.' });
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  return (
    <div id="admin-accounts-manager-panel" className="space-y-6">
      {/* Alert banner */}
      {message && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between gap-3 text-xs font-medium border ${
            message.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {message.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400" />
            )}
            <span>{message.text}</span>
          </div>
          <button onClick={() => setMessage(null)} className="text-slate-400 hover:text-white cursor-pointer">
            ×
          </button>
        </div>
      )}

      {/* Current Admin Security Card */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-600 to-indigo-800 flex items-center justify-center text-white shadow-lg shadow-indigo-950/50">
              {isFirebaseSession ? <Flame className="w-6 h-6 text-amber-300" /> : <ShieldCheck className="w-6 h-6" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white">{currentSession.displayName}</h2>
                <span className="text-[11px] px-2 py-0.5 rounded-full font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                  {currentSession.role}
                </span>
                {isFirebaseSession && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                    Firebase Auth Claims
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Logged in as <code className="text-slate-300">{currentSession.email || `@${currentSession.username}`}</code> • Session expires in{' '}
                {Math.max(0, Math.round((new Date(currentSession.expiresAt).getTime() - Date.now()) / 60000))} min
              </p>
            </div>
          </div>

          {!isFirebaseSession && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowChangePasswordModal(true)}
                id="admin-change-my-password-btn"
                className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition-colors cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                <span>Change Password</span>
              </button>

              {currentSession.is2FAEnabled ? (
                <button
                  onClick={() => setShowDisable2FAModal(true)}
                  id="admin-manage-2fa-btn"
                  className="flex items-center gap-2 px-3 py-2 bg-emerald-950/40 hover:bg-emerald-900/40 text-emerald-300 text-xs font-semibold rounded-xl border border-emerald-800/40 transition-colors cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>2FA Protected (Manage)</span>
                </button>
              ) : (
                <button
                  onClick={handleStart2FASetup}
                  id="admin-enable-2fa-btn"
                  className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white text-xs font-semibold rounded-xl shadow-sm transition-all cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Enable 2FA (TOTP)</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Security checklist */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
            <div className="text-slate-400 mb-1 font-semibold uppercase tracking-wider text-[10px]">
              Authentication Verification
            </div>
            <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isFirebaseSession ? 'Firebase ID Token + Custom Claims' : 'PBKDF2 SHA-256 (100k Iterations)'}</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
            <div className="text-slate-400 mb-1 font-semibold uppercase tracking-wider text-[10px]">
              Privilege Enforcement
            </div>
            <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isFirebaseSession ? 'Server-Side adminProfiles Guard' : currentSession.is2FAEnabled ? 'RFC 6238 TOTP Active' : 'Role Verified'}</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
            <div className="text-slate-400 mb-1 font-semibold uppercase tracking-wider text-[10px]">
              Session Safeguards
            </div>
            <div className="flex items-center gap-1.5 text-slate-200 font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
              <span>30m Inactivity &amp; Server Audit Logging</span>
            </div>
          </div>
        </div>
      </div>

      {/* Administrator Accounts Management (SUPER_ADMIN only) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center text-slate-300 border border-slate-700">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                {isFirebaseSession ? 'Firebase Administrator Profiles' : 'Administrator Accounts Directory'}
              </h3>
              <p className="text-xs text-slate-400">
                {isFirebaseSession
                  ? 'Manage Cloud Functions admins, custom claims, granular permissions, and deactivation.'
                  : 'Grant or revoke backend administrative access credentials.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchAccounts}
              disabled={loading}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors cursor-pointer"
              title="Refresh accounts"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={() => setShowCreateModal(true)}
              id="admin-create-account-btn"
              className="flex items-center gap-1.5 px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Administrator</span>
            </button>
          </div>
        </div>

        {loadError && (
          <div className="m-4 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{loadError}</span>
            </span>
            <button
              type="button"
              onClick={fetchAccounts}
              className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Accounts Table */}
        <div className="overflow-x-auto">
          {isFirebaseSession ? (
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/80 text-slate-400 uppercase font-semibold text-[11px] tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Administrator</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Granular Permissions</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Last Login</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      Loading Firebase administrator profiles...
                    </td>
                  </tr>
                ) : firebaseAdmins.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No Firestore adminProfiles records found yet.
                    </td>
                  </tr>
                ) : (
                  firebaseAdmins.map((admin) => {
                    const isSelf = admin.uid === currentSession.firebaseUid || admin.uid === currentSession.adminId;
                    const enabledPermsCount = ALL_ADMIN_PERMISSIONS.filter((k) => admin.permissions?.[k]).length;
                    const lastLoginIso = timestampToIso(admin.lastLoginAt);
                    return (
                      <tr key={admin.uid} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-100 flex items-center gap-2">
                            <span>{admin.displayName}</span>
                            {isSelf && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                                You
                              </span>
                            )}
                          </div>
                          <div className="text-slate-400 font-mono text-[11px]">{admin.email}</div>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            disabled={isSelf}
                            value={admin.adminRole}
                            onChange={(e) =>
                              handleChangeFirebaseAdminRole(admin, e.target.value as 'admin' | 'super_admin')
                            }
                            className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200 disabled:opacity-60"
                          >
                            <option value="admin">admin</option>
                            <option value="super_admin">super_admin</option>
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-[11px] text-slate-300 font-mono tabular-nums">
                            {admin.adminRole === 'super_admin'
                              ? `All (${ALL_ADMIN_PERMISSIONS.length}/${ALL_ADMIN_PERMISSIONS.length})`
                              : `${enabledPermsCount}/${ALL_ADMIN_PERMISSIONS.length} active`}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {admin.status === 'active' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-400">
                              <XCircle className="w-3.5 h-3.5" />
                              Disabled
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-400 font-mono text-[11px]">
                          {lastLoginIso ? new Date(lastLoginIso).toLocaleString() : 'Never'}
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                          {admin.adminRole !== 'super_admin' && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPermissionsAdmin(admin);
                                setDraftPermissions({
                                  ...DEFAULT_ADMIN_PERMISSIONS,
                                  ...(admin.permissions || {}),
                                });
                              }}
                              className="text-xs px-2.5 py-1 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Sliders className="w-3 h-3" />
                              <span>Permissions</span>
                            </button>
                          )}
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmToggleTarget({
                                  uid: admin.uid,
                                  label: admin.email,
                                  currentlyActive: admin.status === 'active',
                                  mode: 'firebase',
                                })
                              }
                              className={`text-xs px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                                admin.status === 'active'
                                  ? 'text-rose-400 border-rose-500/30 hover:bg-rose-950/30'
                                  : 'text-emerald-400 border-emerald-500/30 hover:bg-emerald-950/30'
                              }`}
                            >
                              {admin.status === 'active' ? 'Deactivate' : 'Reactivate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/80 text-slate-400 uppercase font-semibold text-[11px] tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Administrator</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">2FA</th>
                  <th className="py-3 px-4">Last Login</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {accounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4">
                      <div>
                        <div className="font-semibold text-slate-100 flex items-center gap-2">
                          <span>{acc.displayName}</span>
                          {acc.id === currentSession.adminId && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                              You
                            </span>
                          )}
                        </div>
                        <div className="text-slate-400 font-mono text-[11px]">
                          @{acc.username} {acc.email && `• ${acc.email}`}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          acc.role === 'SUPER_ADMIN'
                            ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                            : acc.role === 'ADMIN'
                            ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        {acc.role}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {acc.isActive ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-400">
                          <XCircle className="w-3.5 h-3.5" />
                          Suspended
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {acc.is2FAEnabled ? (
                        <span className="text-emerald-400 font-medium">Enabled</span>
                      ) : (
                        <span className="text-slate-500">Disabled</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-400 font-mono text-[11px]">
                      {acc.lastLoginAt ? new Date(acc.lastLoginAt).toLocaleString() : 'Never'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {acc.id !== currentSession.adminId && (
                        <button
                          onClick={() =>
                            setConfirmToggleTarget({
                              uid: acc.id,
                              label: acc.username,
                              currentlyActive: acc.isActive,
                              mode: 'express',
                            })
                          }
                          className={`text-xs px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                            acc.isActive
                              ? 'text-rose-400 border-rose-500/30 hover:bg-rose-950/30'
                              : 'text-emerald-400 border-emerald-500/30 hover:bg-emerald-950/30'
                          }`}
                        >
                          {acc.isActive ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Inline Confirmation Modal (replaces window.confirm) */}
      {confirmToggleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-rose-400" />
              <span>
                {confirmToggleTarget.currentlyActive ? 'Confirm Admin Deactivation' : 'Confirm Admin Reactivation'}
              </span>
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Are you sure you want to {confirmToggleTarget.currentlyActive ? 'deactivate' : 'reactivate'} administrator{' '}
              <strong>{confirmToggleTarget.label}</strong>?
              {confirmToggleTarget.currentlyActive && confirmToggleTarget.mode === 'firebase'
                ? ' All custom claims and refresh tokens will be revoked immediately.'
                : ''}
            </p>
            <div className="flex gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setConfirmToggleTarget(null)}
                className="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={toggleSubmitting}
                onClick={handleConfirmToggleStatus}
                className="flex-1 py-2 px-4 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {toggleSubmitting ? 'Processing...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Edit Granular Permissions (Firebase mode) */}
      {editingPermissionsAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Sliders className="w-4 h-4 text-rose-400" />
                <span>Permissions: {editingPermissionsAdmin.displayName}</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingPermissionsAdmin(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSavePermissions} className="space-y-3 text-xs">
              <div className="space-y-2">
                {ALL_ADMIN_PERMISSIONS.map((permKey) => (
                  <label
                    key={permKey}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer"
                  >
                    <span className="text-slate-200 font-medium">{PERMISSION_LABELS[permKey]}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(draftPermissions[permKey])}
                      onChange={(e) =>
                        setDraftPermissions((prev) => ({
                          ...prev,
                          [permKey]: e.target.checked,
                        }))
                      }
                      className="rounded border-slate-600 text-rose-600 focus:ring-rose-500"
                    />
                  </label>
                ))}
              </div>

              <div className="flex gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingPermissionsAdmin(null)}
                  className="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={permSubmitting}
                  className="flex-1 py-2 px-4 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {permSubmitting ? 'Saving...' : 'Save Permissions'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Create Admin Account */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-rose-400" />
                <span>{isFirebaseSession ? 'Provision Firebase Administrator' : 'Create Administrator Account'}</span>
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="space-y-4 text-xs">
              {!isFirebaseSession && (
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="e.g. jdoe_admin"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Full Display Name
                </label>
                <input
                  type="text"
                  required={isFirebaseSession}
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder="e.g. Dr. Jane Doe"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Administrative Email
                </label>
                <input
                  type="email"
                  required={isFirebaseSession}
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="admin@rxscholar.org"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              {isFirebaseSession ? (
                <>
                  <div>
                    <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Firebase Admin Role
                    </label>
                    <select
                      value={newFbRole}
                      onChange={(e) => setNewFbRole(e.target.value as 'admin' | 'super_admin')}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
                    >
                      <option value="admin">admin (Scoped by granular permissions)</option>
                      <option value="super_admin">super_admin (Full system &amp; admin management)</option>
                    </select>
                  </div>

                  {newFbRole === 'admin' && (
                    <div>
                      <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                        Granular Permissions
                      </label>
                      <div className="grid grid-cols-1 gap-1.5">
                        {ALL_ADMIN_PERMISSIONS.map((permKey) => (
                          <label
                            key={permKey}
                            className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer"
                          >
                            <span className="text-slate-200">{PERMISSION_LABELS[permKey]}</span>
                            <input
                              type="checkbox"
                              checked={Boolean(newFbPermissions[permKey])}
                              onChange={(e) =>
                                setNewFbPermissions((prev) => ({
                                  ...prev,
                                  [permKey]: e.target.checked,
                                }))
                              }
                              className="rounded border-slate-600 text-rose-600 focus:ring-rose-500"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Initial Password (Optional if user exists in Firebase Auth)
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 10 chars if provisioning new Auth account"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Role Authorization Tier
                    </label>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as any)}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
                    >
                      <option value="ADMIN">ADMIN (Full Content &amp; Moderation)</option>
                      <option value="SUPER_ADMIN">SUPER_ADMIN (Payment, Accounts, Master Config)</option>
                      <option value="MODERATOR">MODERATOR (Content Verification Only)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Initial Secure Password
                    </label>
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••••••••••"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Must be at least 8 characters. Will be hashed using PBKDF2.
                    </p>
                  </div>
                </>
              )}

              <div className="flex gap-2 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting}
                  className="flex-1 py-2 px-4 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {createSubmitting ? 'Creating...' : 'Provision Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Change Password */}
      {showChangePasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-400" />
                <span>Change Administrator Password</span>
              </h3>
              <button onClick={() => setShowChangePasswordModal(false)} className="text-slate-400 hover:text-white">
                ✕
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Current Master Password
                </label>
                <input
                  type="password"
                  required
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  placeholder="••••••••••••••••"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  New Secure Password
                </label>
                <input
                  type="password"
                  required
                  value={changeNewPassword}
                  onChange={(e) => setChangeNewPassword(e.target.value)}
                  placeholder="••••••••••••••••"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex gap-2 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowChangePasswordModal(false)}
                  className="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={changePasswordSubmitting}
                  className="flex-1 py-2 px-4 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-semibold disabled:opacity-50"
                >
                  {changePasswordSubmitting ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: 2FA Setup */}
      {show2FAModal && setup2FAData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-400" />
                <span>Configure Two-Factor Authentication</span>
              </h3>
              <button onClick={() => setShow2FAModal(false)} className="text-slate-400 hover:text-white">
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <p className="text-slate-300">
                Scan this secret key or enter it manually into your authenticator app (such as Google Authenticator, Authy, or 1Password):
              </p>

              {/* Secret display */}
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl">
                <div className="text-[11px] text-slate-400 mb-1">Secret Key (Base32):</div>
                <div className="flex items-center justify-between gap-2 font-mono text-rose-400 font-bold tracking-wider text-sm">
                  <span>{setup2FAData.secret}</span>
                  <button
                    onClick={() => copyToClipboard(setup2FAData.secret)}
                    className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-300 hover:text-white transition-colors"
                    title="Copy Secret"
                  >
                    {copiedSecret ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Backup codes */}
              <div>
                <div className="font-semibold text-slate-300 mb-1.5">Emergency Recovery Codes:</div>
                <div className="grid grid-cols-2 gap-1.5 p-2.5 bg-slate-950 border border-slate-800 rounded-xl font-mono text-[11px] text-slate-400">
                  {setup2FAData.recoveryCodes.map((code, idx) => (
                    <div key={idx}>• {code}</div>
                  ))}
                </div>
                <p className="text-[10px] text-slate-500 mt-1">
                  Save these codes in a safe location. They allow recovery if you lose access to your device.
                </p>
              </div>

              {/* Verification input */}
              <form onSubmit={handleConfirm2FA} className="pt-2 border-t border-slate-800 space-y-3">
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    Enter 6-Digit Code to Confirm
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="123456"
                    className="w-full py-2 px-3 bg-slate-950 border border-slate-700 rounded-xl text-center font-mono text-base tracking-widest text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShow2FAModal(false)}
                    className="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={twoFASubmitting || verificationCode.length !== 6}
                    className="flex-1 py-2 px-4 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-semibold disabled:opacity-50"
                  >
                    {twoFASubmitting ? 'Verifying...' : 'Activate 2FA'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Disable 2FA */}
      {showDisable2FAModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-400" />
                <span>Disable Two-Factor Authentication</span>
              </h3>
              <button onClick={() => setShowDisable2FAModal(false)} className="text-slate-400 hover:text-white">
                ✕
              </button>
            </div>

            <form onSubmit={handleDisable2FA} className="space-y-4 text-xs">
              <p className="text-slate-400">
                Confirm your master password to deactivate Two-Factor Authentication on your account:
              </p>
              <div>
                <input
                  type="password"
                  required
                  value={disablePassword}
                  onChange={(e) => setDisablePassword(e.target.value)}
                  placeholder="Master password"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDisable2FAModal(false)}
                  className="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={disableSubmitting}
                  className="flex-1 py-2 px-4 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-semibold disabled:opacity-50"
                >
                  {disableSubmitting ? 'Verifying...' : 'Disable 2FA'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
