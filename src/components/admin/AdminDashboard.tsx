import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  RotateCcw,
  BarChart3,
  Layers,
  FileCheck2,
  AlertTriangle,
  Users,
  Layout,
  Megaphone,
  CheckCircle2,
  LogOut,
  Clock,
  KeyRound,
  Shield,
  ArrowLeft,
  Lock,
  Atom,
  Pill,
  DollarSign,
  BookOpen,
  Receipt,
  UserCheck,
  Sliders,
  Sparkles,
  Flame,
  Eye,
  Key,
  Menu,
  X,
  ClipboardList,
  Globe,
  MonitorSmartphone,
  Database,
  Brain,
  Activity,
  GraduationCap,
  FlaskConical,
  Factory,
  Search,
  Palette,
  DatabaseBackup,
  History,
  Wrench,
  Workflow,
  ToggleLeft,
  Navigation,
  LayoutTemplate,
  Bot,
  Rocket,
  HeartPulse,
  Radio,
} from 'lucide-react';
import {
  NoteItem,
  MCQItem,
  QuestionItem,
  DrugMonograph,
  PharmaNewsItem,
  ResearchItem,
  ContentSubmission,
  ReportItem,
  AdminSession,
  UserProfile,
  AdminDashboardMetrics,
  AdminPermissionKey,
} from '../../types';
import { DbService } from '../../services/dbService';
import { adminAuthService } from '../../services/adminAuthService';
import { firebaseCloudFunctions } from '../../firebase/cloudFunctionsClient';

// Sub-components
import { AuthModal } from '../auth/AuthModal';
import { AdminSecurityActivityLog } from './AdminSecurityActivityLog';
import { AdminAccountManager } from './AdminAccountManager';
import { AdminOverview } from './AdminOverview';
import { AdminContentManager } from './AdminContentManager';
import { AdminModerationQueue } from './AdminModerationQueue';
import { AdminReportsManager } from './AdminReportsManager';
import { AdminUserManager } from './AdminUserManager';
import { AdminHomepageManager } from './AdminHomepageManager';
import { AdminBroadcastManager } from './AdminBroadcastManager';
import { CompoundManager } from './CompoundManager';
import { MedicineManager } from './MedicineManager';
import { AdminWritingPricingManager } from '../studio/AdminWritingPricingManager';
import { AdminPaymentManager } from './AdminPaymentManager';
import { AdminSyllabusManager } from './AdminSyllabusManager';
import { PharmacyNotesService } from '../../services/pharmacyNotesService';
import { StudioService } from '../../services/studioService';
import { ALL_3D_EQUIPMENT } from '../../data/equipment3dData';
import { AdminContentCompletenessModal } from '../lab-3d/AdminContentCompletenessModal';
import {
  AdminSystemController,
  SystemControlSubTab,
} from './AdminSystemController';
import { AdminEquipmentComponentManager } from './AdminEquipmentComponentManager';
import { AdminKnowledgeManagementCenter } from './AdminKnowledgeManagementCenter';
import { AdminApiIntegrationsManager } from './AdminApiIntegrationsManager';
import { AdminSubAdminTaskManager } from './AdminSubAdminTaskManager';
import { AdminAdsManager } from './AdminAdsManager';
import { PubMedResearchManager } from './pubmed/PubMedResearchManager';
import { AdminAIControlCenter } from './ai/AdminAIControlCenter';
import { ContentGenerationManager } from './ai/ContentGenerationManager';
import { UsageAndCostManager } from './ai/UsageAndCostManager';
import { AdminWritingStudioManager } from './writing/AdminWritingStudioManager';
import { AdminPharmacyNotesManager } from './AdminPharmacyNotesManager';
import { AdminPresentationStudioManager } from './AdminPresentationStudioManager';
import { AdminResearchAcademyManager } from './AdminResearchAcademyManager';
import { AdminResearchDrugLabManager } from './AdminResearchDrugLabManager';
import { AdminPharmacovigilanceManager } from './AdminPharmacovigilanceManager';
import { AdminIndustrialPharmacyManager } from './AdminIndustrialPharmacyManager';
import { AdminPharmaLabManager } from './AdminPharmaLabManager';
import { AdminSSTManager } from './AdminSSTManager';
import { AdminChromatogramManager } from './AdminChromatogramManager';
import { AdminGcHptlcManager } from './AdminGcHptlcManager';
import { AdminDissolutionManager } from './AdminDissolutionManager';
import { AdminPharmaSuiteManager } from './AdminPharmaSuiteManager';
import { AdminPharmaNewsManager } from './AdminPharmaNewsManager';
import { AdminLiteratureManager } from './AdminLiteratureManager';
import { AdminDiscoveryAIManager } from './AdminDiscoveryAIManager';
import { AdminDataIntegrityManager } from './AdminDataIntegrityManager';
import { MasterControlCenter, MasterControlSection } from './master/MasterControlCenter';
import { SetupWelcomeBanner } from './master/SetupWelcomeBanner';
import { AdminDatabaseResetCenter } from './AdminDatabaseResetCenter';
import { systemControlService, SystemSettings } from '../../services/systemControlService';

interface AdminDashboardProps {
  notes: NoteItem[];
  mcqs: MCQItem[];
  questions?: QuestionItem[];
  drugs: DrugMonograph[];
  news: PharmaNewsItem[];
  research: ResearchItem[];
  submissions: ContentSubmission[];
  onRefreshData: () => void;
  onExit?: () => void;
}

type AdminTab =
  | 'system-controls'
  | 'overview'
  | 'knowledge-intelligence'
  | 'security-logs'
  | 'accounts'
  | 'subadmins-tasks'
  | 'api-integrations'
  | 'payments'
  | 'syllabus'
  | 'compounds'
  | 'medicines'
  | '3d-equipment'
  | 'studio-pricing'
  | 'content'
  | 'moderation'
  | 'reports'
  | 'users'
  | 'homepage'
  | 'broadcast'
  | 'ads'
  | 'pubmed-research'
  | 'ai-control-center'
  | 'ai-content-generator'
  | 'ai-usage-cost'
  | 'writing-studio'
  | 'pharmacy-notes-admin'
  | 'ppt-studio-admin'
  | 'research-academy-admin'
  | 'research-drug-lab-admin'
  | 'pv-center-admin'
  | 'industrial-pharmacy-admin'
  | 'pharma-lab-admin'
  | 'hplc-sst-admin'
  | 'chromatogram-admin'
  | 'gc-hptlc-admin'
  | 'dissolution-admin'
  | 'pharma-suite-admin'
  | 'pharma-news-admin'
  | 'literature-admin'
  | 'discovery-ai-admin'
  | 'data-integrity-admin'
  | MasterControlSection;

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  notes,
  mcqs,
  questions = [],
  drugs,
  news,
  research,
  submissions,
  onRefreshData,
  onExit,
}) => {
  const [adminSession, setAdminSession] = useState<AdminSession | null>(adminAuthService.getSession());
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [systemSubTab, setSystemSubTab] = useState<SystemControlSubTab>('features');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [adminSearch, setAdminSearch] = useState('');
  const [systemSettings, setSystemSettings] = useState<SystemSettings>(systemControlService.getSettings());
  const [tasksSummary, setTasksSummary] = useState<{ total: number; pending: number }>({ total: 0, pending: 0 });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [sessionMinutesLeft, setSessionMinutesLeft] = useState<number>(30);

  // Firebase Cloud Functions dashboard telemetry
  const [firebaseMetrics, setFirebaseMetrics] = useState<AdminDashboardMetrics | null>(null);
  const [firebaseMetricsLoading, setFirebaseMetricsLoading] = useState<boolean>(false);
  const [firebaseMetricsError, setFirebaseMetricsError] = useState<string | null>(null);

  // Privileged confirmation modal for DB reseed
  const [showSeedModal, setShowSeedModal] = useState(false);
  const [seedUnlocked, setSeedUnlocked] = useState(false);
  const [seedPassword, setSeedPassword] = useState('');
  const [seedLoading, setSeedLoading] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);

  // Subscribe to system settings
  useEffect(() => {
    const unsub = systemControlService.subscribe((next) => setSystemSettings(next));
    return unsub;
  }, []);

  // Subscribe to authentication changes and validate restored session against backend
  useEffect(() => {
    const unsubscribe = adminAuthService.subscribe((session) => {
      setAdminSession(session);
    });
    if (adminAuthService.getSession()) {
      adminAuthService.checkSession().catch(() => {
        // Handled cleanly inside checkSession()
      });
    }
    return unsubscribe;
  }, []);

  // Session expiry countdown ticker
  useEffect(() => {
    if (!adminSession) return;
    const updateCountdown = () => {
      const exp = new Date(adminSession.expiresAt).getTime();
      const diff = Math.max(0, Math.round((exp - Date.now()) / 60000));
      setSessionMinutesLeft(diff);
      if (diff <= 0) {
        adminAuthService.logout();
      }
    };
    updateCountdown();
    const interval = setInterval(updateCountdown, 30000);
    return () => clearInterval(interval);
  }, [adminSession]);

  // Load Reports & Users
  const loadReports = async () => {
    try {
      const reps = await DbService.getReports();
      setReports(reps || []);
    } catch (e) {
      console.error('Failed to load reports:', e);
    }
  };

  const loadUsers = async () => {
    try {
      const u = await DbService.getUsers();
      setUsers(u || []);
    } catch (e) {
      console.error('Failed to load users:', e);
    }
  };

  const loadTasksSummary = async () => {
    try {
      const tasks = await adminAuthService.getSubAdminTasks();
      const total = (tasks || []).length;
      const pending = (tasks || []).filter((t) => t.status === 'pending' || t.status === 'in_progress').length;
      setTasksSummary({ total, pending });
    } catch {
      // ignore summary fetch error
    }
  };

  const loadFirebaseMetrics = useCallback(async () => {
    if (!adminSession || adminSession.authProvider !== 'firebase') return;
    setFirebaseMetricsLoading(true);
    setFirebaseMetricsError(null);
    try {
      const res = await firebaseCloudFunctions.getAdminDashboard();
      if (res?.metrics) {
        setFirebaseMetrics(res.metrics);
      }
    } catch (err: any) {
      setFirebaseMetricsError(err?.message || 'Failed to load Firestore backend telemetry.');
    } finally {
      setFirebaseMetricsLoading(false);
    }
  }, [adminSession]);

  useEffect(() => {
    if (adminSession) {
      loadReports();
      loadUsers();
      loadTasksSummary();
      if (adminSession.authProvider === 'firebase') {
        loadFirebaseMetrics();
      }
      if (
        adminSession.role === 'SUB_ADMIN' &&
        !['overview', 'subadmins-tasks', 'content', 'moderation', 'reports', 'users', 'syllabus', 'compounds', 'medicines'].includes(activeTab)
      ) {
        setActiveTab('subadmins-tasks');
      }
    }
  }, [activeTab, adminSession, loadFirebaseMetrics]);

  const showStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleLogout = async () => {
    await adminAuthService.logout();
    if (onExit) onExit();
  };

  const handleExecuteSeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!seedPassword) return;

    setSeedLoading(true);
    setSeedError(null);

    const isVerified = await adminAuthService.reauthenticate(seedPassword);
    if (!isVerified) {
      setSeedError('Incorrect administrator password. Action aborted.');
      setSeedLoading(false);
      return;
    }

    setSeedPassword('');
    setSeedUnlocked(true);
    setSeedLoading(false);
  };

  // Master Admin Credentials Editing State
  const [showEditCredentialsModal, setShowEditCredentialsModal] = useState(false);
  const [editCurrentPassword, setEditCurrentPassword] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [editConfirmPassword, setEditConfirmPassword] = useState('');
  const [editCredentialsLoading, setEditCredentialsLoading] = useState(false);
  const [editCredentialsError, setEditCredentialsError] = useState<string | null>(null);
  const [editCredentialsSuccess, setEditCredentialsSuccess] = useState(false);

  const handleUpdateMasterCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditCredentialsError(null);

    if (!editCurrentPassword) {
      setEditCredentialsError('Current password is required to authorize changes.');
      return;
    }

    if (editNewPassword && editNewPassword.length < 6) {
      setEditCredentialsError('New password must be at least 6 characters.');
      return;
    }

    if (editNewPassword && editNewPassword !== editConfirmPassword) {
      setEditCredentialsError('New password and confirmation do not match.');
      return;
    }

    setEditCredentialsLoading(true);
    try {
      const res = await adminAuthService.updateMasterCredentials({
        currentPassword: editCurrentPassword,
        newUsername: editUsername.trim() || undefined,
        newDisplayName: editDisplayName.trim() || undefined,
        newPassword: editNewPassword.trim() || undefined,
      });

      if (res.success) {
        setEditCredentialsSuccess(true);
        showStatus('Master administrator credentials successfully updated.');
        setTimeout(() => {
          setShowEditCredentialsModal(false);
          setEditCurrentPassword('');
          setEditNewPassword('');
          setEditConfirmPassword('');
          setEditCredentialsSuccess(false);
        }, 1800);
      } else {
        setEditCredentialsError(res.error || 'Failed to update master administrator credentials.');
      }
    } catch (err: any) {
      setEditCredentialsError(err.message || 'Error occurred while updating credentials.');
    } finally {
      setEditCredentialsLoading(false);
    }
  };

  // If NOT authenticated as administrator, show the unified Sign In flow
  if (!adminSession) {
    return (
      <AuthModal
        isOpen
        inline
        adminOnly
        onAdminLoginSuccess={(session) => setAdminSession(session)}
        onClose={onExit || (() => { window.location.hash = ''; })}
      />
    );
  }

  // Strictly enforce that only authenticated accounts with authorized admin roles can access the Admin Panel
  if (!['SUPER_ADMIN', 'ADMIN', 'SUB_ADMIN'].includes(adminSession.role)) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full p-8 rounded-2xl bg-slate-900 border border-rose-500/40 text-center text-white shadow-2xl">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold font-serif mb-2">Access Restricted</h2>
          <p className="text-xs text-slate-400 mb-6 leading-relaxed">
            Only authenticated administrator accounts are authorized to access the RxScholar Administration Console.
          </p>
          <div className="flex gap-3">
            <button
              onClick={handleLogout}
              className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition"
            >
              Sign Out
            </button>
            {onExit && (
              <button
                onClick={onExit}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
              >
                Exit Console
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const isSuperAdmin = adminSession.role === 'SUPER_ADMIN';
  const isFirebaseSession = adminSession.authProvider === 'firebase';
  const canManageUsers =
    isSuperAdmin || (isFirebaseSession && adminSession.permissions?.manageUsers === true);
  const canManageContent =
    isSuperAdmin || (isFirebaseSession && adminSession.permissions?.manageContent === true);

  const pendingSubmissionsCount = (submissions || []).filter(
    (s) => s.status === 'submitted' || s.status === 'pending' || s.status === 'reviewing'
  ).length;

  const pendingReportsCount = (reports || []).filter(
    (r) => r.status === 'pending' || r.status === 'reviewing'
  ).length;

  const enabledModulesCount = Object.values(systemSettings.features).filter(Boolean).length;
  const totalModulesCount = Object.keys(systemSettings.features).length;

  type NavItem = {
    id: string;
    tab: AdminTab;
    subTab?: SystemControlSubTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
    superAdminOnly?: boolean;
    requiredPermission?: AdminPermissionKey;
  };

  type NavGroup = {
    title: string;
    items: NavItem[];
  };

  const subAdminAllowedTabs = new Set<AdminTab>([
    'overview',
    'subadmins-tasks',
    'content',
    'moderation',
    'reports',
    'users',
    'syllabus',
    'compounds',
    'medicines',
  ]);

  const tabPermissionMap: Partial<Record<AdminTab, AdminPermissionKey>> = {
    'knowledge-intelligence': 'manageResearch',
    'pubmed-research': 'manageResearch',
    'ai-control-center': 'manageAIConfigurations',
    'ai-content-generator': 'manageGeneratedContent',
    'ai-usage-cost': 'manageAIUsage',
    'security-logs': 'viewAuditLogs',
    users: 'manageUsers',
    'system-controls': 'manageSystemSettings',
    'api-integrations': 'manageIntegrations',
    payments: 'manageMemberships',
    'studio-pricing': 'manageMemberships',
    '3d-equipment': 'manageEquipment',
    homepage: 'manageSystemSettings',
    broadcast: 'manageSystemSettings',
    ads: 'manageSystemSettings',
    content: 'manageContent',
    moderation: 'manageContent',
    reports: 'manageContent',
    syllabus: 'manageContent',
    compounds: 'manageContent',
    medicines: 'manageContent',
    'writing-studio': 'manageWritingStudio',
    'pharmacy-notes-admin': 'managePharmacyNotes',
    'ppt-studio-admin': 'manageWritingStudio',
    'research-academy-admin': 'manageAcademyContent',
    'research-drug-lab-admin': 'manageResearchLab',
    'pv-center-admin': 'managePVReports',
    'industrial-pharmacy-admin': 'manageIndustrialContent',
    'pharma-lab-admin': 'managePharmaLabContent',
    'hplc-sst-admin': 'manageSSTMethods',
    'chromatogram-admin': 'manageChromatogramSettings',
    'gc-hptlc-admin': 'managePhase4Settings',
    'dissolution-admin': 'manageDissolutionSettings',
    'pharma-suite-admin': 'managePharmaSuiteSettings',
    'pharma-news-admin': 'managePharmaNewsSettings',
    'literature-admin': 'manageLiteratureProviders',
    'discovery-ai-admin': 'manageDiscoveryAI',
    'data-integrity-admin': 'manageDataIntegrity',
  };

  const canAccessTab = (tab: AdminTab): boolean => {
    if (isSuperAdmin) return true;
    if (isFirebaseSession && adminSession.role === 'ADMIN') {
      if (tab === 'accounts') return false;
      if (tab === 'overview' || tab === 'subadmins-tasks') return true;
      if (tab === 'ai-control-center') {
        return (
          adminSession.permissions?.manageAIConfigurations === true ||
          adminSession.permissions?.manageAIModels === true ||
          adminSession.permissions?.manageAIPrompts === true
        );
      }
      if (tab === 'ai-content-generator') {
        return (
          adminSession.permissions?.manageGeneratedContent === true ||
          adminSession.permissions?.approveAIContent === true ||
          adminSession.permissions?.publishAIContent === true
        );
      }
      if (tab === 'writing-studio') {
        return (
          adminSession.permissions?.manageWritingStudio === true ||
          adminSession.permissions?.manageDocumentTypes === true ||
          adminSession.permissions?.manageTemplates === true ||
          adminSession.permissions?.manageWritingPrompts === true ||
          adminSession.permissions?.manageAIWritingSettings === true ||
          adminSession.permissions?.manageWritingMembership === true ||
          adminSession.permissions?.viewWritingAnalytics === true ||
          adminSession.permissions?.manageWritingContent === true
        );
      }
      if (tab === 'pharmacy-notes-admin') {
        return (
          adminSession.permissions?.managePharmacyNotes === true ||
          adminSession.permissions?.managePharmacyCatalogue === true ||
          adminSession.permissions?.managePharmacyTemplates === true ||
          adminSession.permissions?.managePharmacyPrompts === true ||
          adminSession.permissions?.managePharmacyAISettings === true ||
          adminSession.permissions?.managePharmacySources === true ||
          adminSession.permissions?.managePharmacyMembership === true ||
          adminSession.permissions?.viewPharmacyAnalytics === true ||
          adminSession.permissions?.publishPharmacyNotes === true
        );
      }
      if (tab === 'research-academy-admin') {
        return (
          adminSession.permissions?.manageAcademyContent === true ||
          adminSession.permissions?.manageAcademySettings === true ||
          adminSession.permissions?.viewAcademyAnalytics === true
        );
      }
      if (tab === 'research-drug-lab-admin') {
        return (
          adminSession.permissions?.manageResearchLab === true ||
          adminSession.permissions?.manageDrugLab === true ||
          adminSession.permissions?.manageDrugDataSources === true ||
          adminSession.permissions?.manageComputationalServices === true ||
          adminSession.permissions?.manageResearchContent === true ||
          adminSession.permissions?.manageResearchSettings === true
        );
      }
      if (tab === 'pv-center-admin') {
        return (
          adminSession.permissions?.managePVReports === true ||
          adminSession.permissions?.managePVReviewer === true ||
          adminSession.permissions?.managePVMedicalReview === true ||
          adminSession.permissions?.managePVSafetyAlerts === true ||
          adminSession.permissions?.managePVTerminology === true ||
          adminSession.permissions?.managePVSettings === true ||
          adminSession.permissions?.viewPVAuditLogs === true ||
          adminSession.permissions?.exportPVPatientData === true
        );
      }
      if (tab === 'industrial-pharmacy-admin') {
        return (
          adminSession.permissions?.manageIndustrialContent === true ||
          adminSession.permissions?.manageIndustrialEquipment === true ||
          adminSession.permissions?.manageIndustrialSettings === true ||
          adminSession.permissions?.viewIndustrialAnalytics === true ||
          adminSession.permissions?.approveIndustrialContent === true
        );
      }
      if (tab === 'pharma-lab-admin') {
        return (
          adminSession.permissions?.managePharmaLabContent === true ||
          adminSession.permissions?.managePharmaLabSettings === true ||
          adminSession.permissions?.manageContent === true
        );
      }
      if (tab === 'hplc-sst-admin') {
        return (
          adminSession.permissions?.manageSSTMethods === true ||
          adminSession.permissions?.approveSSTCriteria === true ||
          adminSession.permissions?.reviewSSTAnalyses === true ||
          adminSession.permissions?.manageSSTSettings === true
        );
      }
      if (tab === 'chromatogram-admin') {
        return (
          adminSession.permissions?.manageChromatogramContent === true ||
          adminSession.permissions?.reviewChromatogramAnalyses === true ||
          adminSession.permissions?.transferChromatogramToSST === true ||
          adminSession.permissions?.manageChromatogramSettings === true
        );
      }
      if (tab === 'gc-hptlc-admin') {
        return (
          adminSession.permissions?.manageGCMethods === true ||
          adminSession.permissions?.approveGCCriteria === true ||
          adminSession.permissions?.reviewGCAnalyses === true ||
          adminSession.permissions?.manageHPTLCMethods === true ||
          adminSession.permissions?.approveHPTLCCriteria === true ||
          adminSession.permissions?.reviewHPTLCAnalyses === true ||
          adminSession.permissions?.managePhase4Settings === true
        );
      }
      if (tab === 'dissolution-admin') {
        return (
          adminSession.permissions?.manageDissolutionMethods === true ||
          adminSession.permissions?.approveDissolutionCriteria === true ||
          adminSession.permissions?.reviewDissolutionAnalyses === true ||
          adminSession.permissions?.manageDissolutionSettings === true
        );
      }
      if (tab === 'pharma-suite-admin') {
        return (
          adminSession.permissions?.managePharmaSuiteContent === true ||
          adminSession.permissions?.reviewPharmaSuiteRecords === true ||
          adminSession.permissions?.approvePharmaSuiteRecords === true ||
          adminSession.permissions?.managePharmaSuiteSettings === true
        );
      }
      if (tab === 'pharma-news-admin') {
        return (
          adminSession.permissions?.managePharmaNews === true ||
          adminSession.permissions?.approvePharmaNews === true ||
          adminSession.permissions?.managePharmaNewsSettings === true
        );
      }
      if (tab === 'literature-admin') {
        return (
          adminSession.permissions?.manageLiteratureProviders === true ||
          adminSession.permissions?.manageLiteratureSettings === true ||
          adminSession.permissions?.reviewLiteratureDuplicates === true
        );
      }
      if (tab.startsWith('master-')) {
        return adminSession.permissions?.manageSystemSettings === true;
      }
      const perm = tabPermissionMap[tab];
      return perm ? adminSession.permissions?.[perm] === true : false;
    }
    return subAdminAllowedTabs.has(tab);
  };

  const navGroups: NavGroup[] = [
    {
      title: 'Master Control Center',
      items: [
        { id: 'master-setup-wizard', tab: 'master-setup-wizard', label: 'Initial Setup Wizard', icon: Rocket, superAdminOnly: true, requiredPermission: 'manageSystemSettings' },
        { id: 'master-setup-health', tab: 'master-setup-health', label: 'Setup & Health Centre', icon: HeartPulse, superAdminOnly: true, requiredPermission: 'manageSystemSettings' },
        { id: 'master-sync-monitor', tab: 'master-sync-monitor', label: 'Propagation & Sync Monitor', icon: Radio, superAdminOnly: true, requiredPermission: 'manageSystemSettings' },
        { id: 'master-identity', tab: 'master-identity', label: 'Identity & Theme Designer', icon: Palette, superAdminOnly: true, requiredPermission: 'manageSystemSettings' },
        { id: 'master-features', tab: 'master-features', label: 'Feature Registry', icon: ToggleLeft, superAdminOnly: true, requiredPermission: 'manageSystemSettings' },
        { id: 'master-settings', tab: 'master-settings', label: 'Universal Settings', icon: Sliders, superAdminOnly: true, requiredPermission: 'manageSystemSettings' },
        { id: 'master-pages', tab: 'master-pages', label: 'Visual Page Builder & CMS', icon: LayoutTemplate, superAdminOnly: true, requiredPermission: 'manageSystemSettings' },
        { id: 'master-navigation', tab: 'master-navigation', label: 'Navigation Manager', icon: Navigation, superAdminOnly: true, requiredPermission: 'manageSystemSettings' },
        { id: 'master-safety', tab: 'master-safety', label: 'Safety & Comms Services', icon: ShieldAlert, superAdminOnly: true, requiredPermission: 'manageSystemSettings' },
        { id: 'master-ai-prompts', tab: 'master-ai-prompts', label: 'AI Models & Prompts', icon: Bot, superAdminOnly: true, requiredPermission: 'manageSystemSettings' },
        { id: 'master-workflows', tab: 'master-workflows', label: 'Workflow Automation', icon: Workflow, superAdminOnly: true, requiredPermission: 'manageSystemSettings' },
        { id: 'master-roles', tab: 'master-roles', label: 'Custom Admin Roles', icon: ShieldCheck, superAdminOnly: true, requiredPermission: 'manageSystemSettings' },
        { id: 'master-monitoring', tab: 'master-monitoring', label: 'Live Monitoring & Audit', icon: Activity, superAdminOnly: true, requiredPermission: 'manageSystemSettings' },
        { id: 'master-versions', tab: 'master-versions', label: 'Versions & Rollback', icon: History, superAdminOnly: true, requiredPermission: 'manageSystemSettings' },
        { id: 'master-backups', tab: 'master-backups', label: 'Backup & Recovery', icon: DatabaseBackup, superAdminOnly: true, requiredPermission: 'manageSystemSettings' },
        { id: 'master-capabilities', tab: 'master-capabilities', label: 'Capability Tracker', icon: Wrench, superAdminOnly: true, requiredPermission: 'manageSystemSettings' },
      ],
    },
    {
      title: 'Executive & Audit',
      items: [
        { id: 'overview', tab: 'overview', label: 'Overview & Metrics', icon: BarChart3 },
        {
          id: 'knowledge-intelligence',
          tab: 'knowledge-intelligence',
          label: 'Content Gap Audit',
          icon: Sparkles,
          superAdminOnly: true,
          requiredPermission: 'manageResearch',
        },
        {
          id: 'security-logs',
          tab: 'security-logs',
          label: 'Security & Audit Logs',
          icon: Shield,
          superAdminOnly: true,
          requiredPermission: 'viewAuditLogs',
        },
      ],
    },
    {
      title: 'Team, Users & Tasks',
      items: [
        {
          id: 'subadmins-tasks',
          tab: 'subadmins-tasks',
          label: isSuperAdmin ? 'Sub-Admins & Tasks' : 'My Assigned Tasks',
          icon: ClipboardList,
          badge: tasksSummary.pending > 0 ? tasksSummary.pending : undefined,
        },
        {
          id: 'users',
          tab: 'users',
          label: canManageUsers ? 'User Management' : 'User Management (Read-Only)',
          icon: Users,
          badge:
            isFirebaseSession && firebaseMetrics?.totalUsers
              ? firebaseMetrics.totalUsers
              : users.length > 0
              ? users.length
              : undefined,
          requiredPermission: 'manageUsers',
        },
        {
          id: 'accounts',
          tab: 'accounts',
          label: isFirebaseSession ? 'Firebase Admin Accounts' : 'Admin Accounts & 2FA',
          icon: UserCheck,
          superAdminOnly: true,
        },
      ],
    },
    {
      title: 'UI, Games & Payments',
      items: [
        {
          id: 'sys-features',
          tab: 'system-controls',
          subTab: 'features',
          label: 'Module Switchboard',
          icon: Sliders,
          badge: `${enabledModulesCount}/${totalModulesCount}`,
          superAdminOnly: true,
          requiredPermission: 'manageSystemSettings',
        },
        {
          id: 'sys-gamification',
          tab: 'system-controls',
          subTab: 'gamification-payments',
          label: 'Play with Money & Rewards',
          icon: Flame,
          badge: systemSettings.gamification.playWithMoneyEnabled ? 'ON' : undefined,
          superAdminOnly: true,
          requiredPermission: 'manageSystemSettings',
        },
        {
          id: 'sys-ui',
          tab: 'system-controls',
          subTab: 'ui-experience',
          label: 'UI Experience Control',
          icon: Eye,
          superAdminOnly: true,
          requiredPermission: 'manageSystemSettings',
        },
        {
          id: 'payments',
          tab: 'payments',
          label: 'Payment System & Orders',
          icon: Receipt,
          superAdminOnly: true,
          requiredPermission: 'manageMemberships',
        },
        {
          id: 'studio-pricing',
          tab: 'studio-pricing',
          label: 'Studio Pricing & Plans',
          icon: DollarSign,
          superAdminOnly: true,
          requiredPermission: 'manageMemberships',
        },
      ],
    },
    {
      title: 'Settings',
      items: [
        {
          id: 'api-integrations',
          tab: 'api-integrations',
          label: 'API & Integrations',
          icon: Key,
          badge: '13+',
          superAdminOnly: true,
          requiredPermission: 'manageIntegrations',
        },
        {
          id: '3d-equipment',
          tab: '3d-equipment',
          label: '3D Lab Management',
          icon: Layers,
          badge: ALL_3D_EQUIPMENT.length,
          superAdminOnly: true,
          requiredPermission: 'manageEquipment',
        },
        {
          id: 'homepage',
          tab: 'homepage',
          label: 'Homepage Curator',
          icon: Layout,
          superAdminOnly: true,
          requiredPermission: 'manageSystemSettings',
        },
        {
          id: 'broadcast',
          tab: 'broadcast',
          label: 'Global Broadcasts',
          icon: Megaphone,
          superAdminOnly: true,
          requiredPermission: 'manageSystemSettings',
        },
        {
          id: 'ads',
          tab: 'ads',
          label: 'Advertisements & Networks',
          icon: MonitorSmartphone,
          superAdminOnly: true,
          requiredPermission: 'manageSystemSettings',
        },
      ],
    },
    {
      title: 'Research Management',
      items: [
        {
          id: 'pubmed-research',
          tab: 'pubmed-research',
          label: 'PubMed Research',
          icon: Database,
          requiredPermission: 'manageResearch',
        },
        {
          id: 'research-academy-admin',
          tab: 'research-academy-admin',
          label: 'Research Academy CMS',
          icon: GraduationCap,
          requiredPermission: 'manageAcademyContent',
        },
        {
          id: 'research-drug-lab-admin',
          tab: 'research-drug-lab-admin',
          label: 'Research & Drug Lab CMS',
          icon: FlaskConical,
          requiredPermission: 'manageResearchLab',
        },
        {
          id: 'pv-center-admin',
          tab: 'pv-center-admin',
          label: 'Pharmacovigilance CMS',
          icon: Shield,
          requiredPermission: 'managePVReports',
        },
        {
          id: 'industrial-pharmacy-admin',
          tab: 'industrial-pharmacy-admin',
          label: 'Industrial Pharmacy CMS',
          icon: Factory,
          requiredPermission: 'manageIndustrialContent',
        },
        {
          id: 'pharma-lab-admin',
          tab: 'pharma-lab-admin',
          label: 'Pharma Lab CMS',
          icon: FlaskConical,
          requiredPermission: 'managePharmaLabContent',
        },
        {
          id: 'hplc-sst-admin',
          tab: 'hplc-sst-admin',
          label: 'SST Management',
          icon: Activity,
          requiredPermission: 'manageSSTMethods',
        },
        {
          id: 'chromatogram-admin',
          tab: 'chromatogram-admin',
          label: 'Chromatogram Analyzer',
          icon: Activity,
          requiredPermission: 'manageChromatogramSettings',
        },
        {
          id: 'gc-hptlc-admin',
          tab: 'gc-hptlc-admin',
          label: 'GC & HPTLC Mgmt',
          icon: Layers,
          requiredPermission: 'managePhase4Settings',
        },
        {
          id: 'dissolution-admin',
          tab: 'dissolution-admin',
          label: 'Dissolution Testing',
          icon: Activity,
          requiredPermission: 'manageDissolutionSettings',
        },
        {
          id: 'pharma-suite-admin',
          tab: 'pharma-suite-admin',
          label: 'Phases 6–15 Suite',
          icon: FlaskConical,
          requiredPermission: 'managePharmaSuiteSettings',
        },
        {
          id: 'pharma-news-admin',
          tab: 'pharma-news-admin',
          label: 'News & Alerts Center',
          icon: Globe,
          requiredPermission: 'managePharmaNewsSettings',
        },
        {
          id: 'literature-admin',
          tab: 'literature-admin',
          label: 'Literature & Papers Center',
          icon: BookOpen,
          requiredPermission: 'manageLiteratureProviders',
        },
        {
          id: 'discovery-ai-admin',
          tab: 'discovery-ai-admin',
          label: 'Discovery AI Manager',
          icon: Sparkles,
          requiredPermission: 'manageDiscoveryAI',
        },
        {
          id: 'data-integrity-admin',
          tab: 'data-integrity-admin',
          label: 'Data Integrity & Duplicates',
          icon: Shield,
          requiredPermission: 'manageDataIntegrity',
        },
      ],
    },
    {
      title: 'AI Management',
      items: [
        {
          id: 'ai-control-center',
          tab: 'ai-control-center',
          label: 'AI Control Center',
          icon: Brain,
          requiredPermission: 'manageAIConfigurations',
        },
        {
          id: 'ai-content-generator',
          tab: 'ai-content-generator',
          label: 'AI Content & Review',
          icon: Sparkles,
          requiredPermission: 'manageGeneratedContent',
        },
        {
          id: 'ai-usage-cost',
          tab: 'ai-usage-cost',
          label: 'AI Usage & Quotas',
          icon: Activity,
          requiredPermission: 'manageAIUsage',
        },
        {
          id: 'writing-studio',
          tab: 'writing-studio',
          label: 'Writing Studio Management',
          icon: BookOpen,
          badge: '95+',
          requiredPermission: 'manageWritingStudio',
        },
        {
          id: 'pharmacy-notes-admin',
          tab: 'pharmacy-notes-admin',
          label: 'AI Pharmacy Notes Studio',
          icon: Sparkles,
          requiredPermission: 'managePharmacyNotes',
        },
        {
          id: 'ppt-studio-admin',
          tab: 'ppt-studio-admin',
          label: 'PPT & Slide Maker Studio',
          icon: MonitorSmartphone,
          requiredPermission: 'manageWritingStudio',
        },
      ],
    },
    {
      title: 'Academic Databases',
      items: [
        {
          id: 'content',
          tab: 'content',
          label: 'Content Management',
          icon: Layers,
          badge: notes.length + mcqs.length + drugs.length + news.length + research.length,
          requiredPermission: 'manageContent',
        },
        {
          id: 'moderation',
          tab: 'moderation',
          label: 'Moderation Queue',
          icon: FileCheck2,
          badge: pendingSubmissionsCount > 0 ? pendingSubmissionsCount : undefined,
          requiredPermission: 'manageContent',
        },
        {
          id: 'reports',
          tab: 'reports',
          label: 'Content Reports',
          icon: AlertTriangle,
          badge: pendingReportsCount > 0 ? pendingReportsCount : undefined,
          requiredPermission: 'manageContent',
        },
        {
          id: 'syllabus',
          tab: 'syllabus',
          label: 'Pharmacy Syllabus',
          icon: BookOpen,
          requiredPermission: 'manageContent',
        },
        {
          id: 'compounds',
          tab: 'compounds',
          label: 'Compound DB',
          icon: Atom,
          requiredPermission: 'manageContent',
        },
        {
          id: 'medicines',
          tab: 'medicines',
          label: 'Medicine DB',
          icon: Pill,
          requiredPermission: 'manageContent',
        },
      ],
    },
  ];

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        const q = adminSearch.trim().toLowerCase();
        if (q && !item.label.toLowerCase().includes(q) && !group.title.toLowerCase().includes(q) && !item.tab.toLowerCase().includes(q)) {
          return false;
        }
        if (isSuperAdmin) return true;
        if (isFirebaseSession && adminSession.role === 'ADMIN') {
          if (item.tab === 'accounts' || item.tab === 'api-integrations') return false;
          return canAccessTab(item.tab);
        }
        return !item.superAdminOnly && subAdminAllowedTabs.has(item.tab);
      }),
    }))
    .filter((group) => group.items.length > 0);

  const handleSelectNavItem = (item: NavItem) => {
    setActiveTab(item.tab);
    if (item.subTab) {
      setSystemSubTab(item.subTab);
    }
    setMobileNavOpen(false);
  };

  const activeLabel =
    visibleGroups
      .flatMap((g) => g.items)
      .find((item) => item.tab === activeTab && (!item.subTab || item.subTab === systemSubTab))?.label ||
    'Overview & Metrics';

  return (
    <div id="admin-dashboard-root" className="space-y-5 pb-16 animate-fade-in">
      {/* Top Security Header & Session Bar */}
      <div className="bg-slate-950 text-white rounded-2xl p-5 border border-slate-800 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              className="lg:hidden p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white"
              aria-label="Toggle admin navigation"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-1">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span className="font-semibold text-slate-200">
                  {isSuperAdmin
                    ? isFirebaseSession
                      ? 'Super Admin — Firebase Cloud Control'
                      : 'Main Admin — Full System Control'
                    : isFirebaseSession
                    ? 'Firebase Admin — Permission-Scoped Access'
                    : 'Sub-Admin — Limited Read-Only / Task Access'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-300">
                  {adminSession.email || `@${adminSession.username}`}
                </span>
                <span aria-hidden="true">·</span>
                <span className="flex items-center gap-1 tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <span>{sessionMinutesLeft}m left</span>
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                RxScholar Administration Console
              </h1>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            {isSuperAdmin && (
              <button
                onClick={() => {
                  setEditCurrentPassword('');
                  setEditUsername(adminSession.username);
                  setEditDisplayName(adminSession.displayName);
                  setEditNewPassword('');
                  setEditConfirmPassword('');
                  setEditCredentialsError(null);
                  setEditCredentialsSuccess(false);
                  setShowEditCredentialsModal(true);
                }}
                id="admin-edit-credentials-btn"
                className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition text-amber-300 cursor-pointer whitespace-nowrap"
                title="Edit Master Administrator Credentials"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                <span>Edit Credentials</span>
              </button>
            )}

            {isSuperAdmin && (
              <button
                onClick={() => {
                  setSeedPassword('');
                  setSeedError(null);
                  setSeedUnlocked(isFirebaseSession);
                  setShowSeedModal(true);
                }}
                id="admin-reseed-data-btn"
                className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition text-emerald-400 cursor-pointer whitespace-nowrap"
                title="Restore standard curriculum datasets"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Re-Seed DB</span>
              </button>
            )}

            <button
              onClick={handleLogout}
              id="admin-logout-btn"
              className="px-3 py-2 rounded-lg bg-rose-950/60 hover:bg-rose-900/60 border border-rose-800/60 text-xs font-semibold flex items-center gap-1.5 transition text-rose-300 cursor-pointer whitespace-nowrap"
              title="Invalidate session and lock console"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>

            {onExit && (
              <button
                onClick={onExit}
                id="admin-exit-console-btn"
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Exit Console</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Context & Quick Status Strip */}
        <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-slate-400">
            Admin Console <span className="mx-1.5 text-slate-600">/</span>{' '}
            <span className="text-white font-semibold">{activeLabel}</span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-slate-300 tabular-nums">
            <span>
              Users: <strong className="text-white">{users.length}</strong>
            </span>
            <span>
              Tasks Pending: <strong className="text-amber-300">{tasksSummary.pending}</strong>
            </span>
            {isSuperAdmin && (
              <>
                <span>
                  Play with Money:{' '}
                  <strong className={systemSettings.gamification.playWithMoneyEnabled ? 'text-emerald-400' : 'text-slate-400'}>
                    {systemSettings.gamification.playWithMoneyEnabled ? 'ON' : 'OFF'}
                  </strong>
                </span>
                <span className="capitalize">
                  Gateway:{' '}
                  <strong className="text-white">
                    {systemSettings.paymentSettings.activeGateway} ({systemSettings.paymentSettings.testMode ? 'Sandbox' : 'Live'})
                  </strong>
                </span>
                <span>
                  UI Modules:{' '}
                  <strong className="text-white">
                    {enabledModulesCount}/{totalModulesCount}
                  </strong>
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Sub-Admin Limitation Notice */}
      {adminSession.role === 'SUB_ADMIN' && (
        <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-800/60 text-amber-200 text-xs flex items-start gap-3">
          <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold uppercase tracking-wider text-amber-300">
              Sub-Admin Restricted Workspace (Role Limitations Active)
            </p>
            <p className="text-amber-200/80 mt-0.5">
              System UI switches, Financial/Payment gateways, API keys, and Master Administrator credentials are strictly locked and managed exclusively by the Main Admin. Focus on your assigned tasks and academic content moderation.
            </p>
          </div>
        </div>
      )}

      {/* Status Alert Banner */}
      {statusMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-700/50 text-emerald-300 text-xs font-semibold flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Categorized 2-Column Enterprise Console Layout */}
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* Left Categorized Navigation Sidebar */}
        <aside
          className={`${
            mobileNavOpen ? 'block' : 'hidden'
          } lg:block w-full lg:w-64 shrink-0 bg-slate-950 border border-slate-800 rounded-2xl p-3 space-y-5 lg:sticky lg:top-4 max-h-[82vh] overflow-y-auto`}
        >
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={adminSearch}
              onChange={(e) => setAdminSearch(e.target.value)}
              placeholder="Search all controls..."
              className="w-full pl-8 pr-7 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-hidden focus:border-rose-500/60"
            />
            {adminSearch && (
              <button
                type="button"
                onClick={() => setAdminSearch('')}
                className="absolute right-2 top-2 text-slate-500 hover:text-white cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {visibleGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {group.title}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    activeTab === item.tab && (!item.subTab || item.subTab === systemSubTab);
                  return (
                    <button
                      key={item.id}
                      id={`admin-tab-${item.id}`}
                      type="button"
                      onClick={() => handleSelectNavItem(item)}
                      className={`w-full px-3 py-2 rounded-lg text-xs font-medium transition flex items-center justify-between gap-2 cursor-pointer ${
                        isActive
                          ? 'bg-rose-600 text-white font-semibold'
                          : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span
                          className={`text-[11px] font-mono tabular-nums shrink-0 ${
                            isActive ? 'text-rose-100' : 'text-slate-400'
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
          ))}

          {!isSuperAdmin && (
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-[11px] text-slate-400 space-y-1">
              <div className="flex items-center gap-1.5 text-amber-400 font-semibold">
                <Lock className="w-3.5 h-3.5" />
                <span>Restricted Modules Locked</span>
              </div>
              <p className="leading-relaxed">
                UI Controls, Games & Payments, API Keys, and Admin Credentials require Main Admin clearance.
              </p>
            </div>
          )}
        </aside>

        {/* Main Admin Workspace Content with Strict Render-Time RBAC */}
        <div className="flex-1 min-w-0 w-full space-y-5">
          {!canAccessTab(activeTab) && (
            <div className="p-6 rounded-2xl bg-slate-900 border border-rose-500/40 text-slate-200 space-y-3">
              <div className="flex items-center gap-2.5 text-rose-400 font-bold text-sm">
                <Lock className="w-5 h-5" />
                <span>Restricted Configuration — Elevated Clearance Required</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                This system configuration module requires explicit Super Admin or granular permission clearance. Your current session is scoped to authorized permissions only.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                Return to Overview
              </button>
            </div>
          )}

          {activeTab === 'system-controls' && canAccessTab('system-controls') && (
            <AdminSystemController
              initialSubTab={systemSubTab}
              onSetStatusMessage={showStatus}
              onRefreshData={onRefreshData}
              onNavigateToTab={() => {
                if (onExit) onExit();
              }}
            />
          )}

          {activeTab === 'overview' && (
            <>
              {canAccessTab('master-setup-wizard') && (
                <SetupWelcomeBanner
                  onStartSetup={() => setActiveTab('master-setup-wizard')}
                  onViewOverview={() => setActiveTab('master-setup-health')}
                />
              )}
              <AdminOverview
              notes={notes}
              mcqs={mcqs}
              questions={questions}
              drugs={drugs}
              news={news}
              research={research}
              submissions={submissions}
              reports={reports}
              users={users}
              adminRole={adminSession.role}
              tasksSummary={tasksSummary}
              firebaseMetrics={isFirebaseSession ? firebaseMetrics : undefined}
              firebaseMetricsLoading={isFirebaseSession ? firebaseMetricsLoading : false}
              firebaseMetricsError={isFirebaseSession ? firebaseMetricsError : null}
              onRefreshFirebaseMetrics={isFirebaseSession ? loadFirebaseMetrics : undefined}
              onNavigateTab={(tab) => {
                const aliasMap: Record<string, AdminTab> = {
                  notes: 'content',
                  mcqs: 'content',
                  news: 'content',
                  research: 'content',
                  submissions: 'moderation',
                  drugs: 'medicines',
                };
                const target = aliasMap[tab] || (tab as AdminTab);
                if (!canAccessTab(target)) {
                  showStatus('Access restricted: Insufficient administrator privileges for that module.');
                  return;
                }
                setActiveTab(target);
              }}
              onNavigateSystemSubTab={(sub) => {
                if (!canAccessTab('system-controls')) return;
                setSystemSubTab(sub);
                setActiveTab('system-controls');
              }}
            />
            </>
          )}

          {activeTab === 'knowledge-intelligence' && canAccessTab('knowledge-intelligence') && (
            <AdminKnowledgeManagementCenter />
          )}

          {activeTab === 'pubmed-research' && canAccessTab('pubmed-research') && (
            <PubMedResearchManager />
          )}

          {activeTab === 'ai-control-center' && canAccessTab('ai-control-center') && (
            <AdminAIControlCenter
              onStatusMessage={showStatus}
              onNavigateToIntegrations={
                canAccessTab('api-integrations') ? () => setActiveTab('api-integrations') : undefined
              }
            />
          )}

          {activeTab === 'ai-content-generator' && canAccessTab('ai-content-generator') && (
            <ContentGenerationManager onStatusMessage={showStatus} />
          )}

          {activeTab === 'ai-usage-cost' && canAccessTab('ai-usage-cost') && (
            <UsageAndCostManager onStatusMessage={showStatus} />
          )}

          {activeTab === 'writing-studio' && canAccessTab('writing-studio') && (
            <AdminWritingStudioManager session={adminSession} onStatusMessage={showStatus} />
          )}

          {activeTab === 'pharmacy-notes-admin' && canAccessTab('pharmacy-notes-admin') && (
            <AdminPharmacyNotesManager onStatusMessage={showStatus} />
          )}

          {activeTab === 'ppt-studio-admin' && canAccessTab('ppt-studio-admin') && (
            <AdminPresentationStudioManager onStatusMessage={showStatus} />
          )}

          {activeTab === 'research-academy-admin' && canAccessTab('research-academy-admin') && (
            <AdminResearchAcademyManager onStatusMessage={showStatus} />
          )}

          {activeTab === 'research-drug-lab-admin' && canAccessTab('research-drug-lab-admin') && (
            <AdminResearchDrugLabManager
              onStatusMessage={showStatus}
              onNavigateToIntegrations={
                canAccessTab('api-integrations') ? () => setActiveTab('api-integrations') : undefined
              }
            />
          )}

          {activeTab === 'pv-center-admin' && canAccessTab('pv-center-admin') && (
            <AdminPharmacovigilanceManager
              onStatusMessage={showStatus}
              onNavigateToIntegrations={
                canAccessTab('api-integrations') ? () => setActiveTab('api-integrations') : undefined
              }
            />
          )}

          {activeTab === 'industrial-pharmacy-admin' && canAccessTab('industrial-pharmacy-admin') && (
            <AdminIndustrialPharmacyManager />
          )}
          {activeTab === 'pharma-lab-admin' && canAccessTab('pharma-lab-admin') && (
            <AdminPharmaLabManager />
          )}
          {activeTab === 'hplc-sst-admin' && canAccessTab('hplc-sst-admin') && (
            <AdminSSTManager />
          )}
          {activeTab === 'chromatogram-admin' && canAccessTab('chromatogram-admin') && (
            <AdminChromatogramManager />
          )}
          {activeTab === 'gc-hptlc-admin' && canAccessTab('gc-hptlc-admin') && (
            <AdminGcHptlcManager />
          )}
          {activeTab === 'dissolution-admin' && canAccessTab('dissolution-admin') && (
            <AdminDissolutionManager />
          )}
          {activeTab === 'pharma-suite-admin' && canAccessTab('pharma-suite-admin') && (
            <AdminPharmaSuiteManager />
          )}
          {activeTab === 'pharma-news-admin' && canAccessTab('pharma-news-admin') && (
            <AdminPharmaNewsManager />
          )}
          {activeTab === 'literature-admin' && canAccessTab('literature-admin') && (
            <AdminLiteratureManager />
          )}
          {activeTab === 'discovery-ai-admin' && canAccessTab('discovery-ai-admin') && (
            <AdminDiscoveryAIManager />
          )}
          {activeTab === 'data-integrity-admin' && canAccessTab('data-integrity-admin') && (
            <AdminDataIntegrityManager />
          )}

          {activeTab === 'subadmins-tasks' && (
            <AdminSubAdminTaskManager session={adminSession} />
          )}

          {activeTab === 'api-integrations' && canAccessTab('api-integrations') && (
            <AdminApiIntegrationsManager session={adminSession} />
          )}

          {activeTab === 'security-logs' && canAccessTab('security-logs') && (
            <AdminSecurityActivityLog authProvider={adminSession.authProvider} />
          )}

          {activeTab === 'accounts' && canAccessTab('accounts') && (
            <AdminAccountManager currentSession={adminSession} />
          )}

          {activeTab === 'payments' && canAccessTab('payments') && <AdminPaymentManager />}

          {activeTab === 'syllabus' && canAccessTab('syllabus') && (
            <div className="space-y-3">
              {!canManageContent && (
                <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-800/60 text-amber-200 text-xs flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Read-Only Inspection Mode: Syllabus catalog modifications require content management privileges.</span>
                </div>
              )}
              <AdminSyllabusManager
                courses={PharmacyNotesService.getSyllabusCatalog().courses}
                boards={PharmacyNotesService.getSyllabusCatalog().boards}
                regulations={PharmacyNotesService.getSyllabusCatalog().regulations}
                semesters={PharmacyNotesService.getSyllabusCatalog().semesters}
                subjects={PharmacyNotesService.getSyllabusCatalog().subjects}
                units={PharmacyNotesService.getSyllabusCatalog().units}
                readOnly={!canManageContent}
                onRefreshCatalog={() => showStatus('Syllabus catalog updated!')}
              />
            </div>
          )}

          {activeTab === 'compounds' && canAccessTab('compounds') && (
            <div className="space-y-3">
              {!canManageContent && (
                <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-800/60 text-amber-200 text-xs flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Read-Only Reference Mode: Master Compound DB edits/deletions require content management privileges.</span>
                </div>
              )}
              <CompoundManager readOnly={!canManageContent} />
            </div>
          )}

          {activeTab === 'medicines' && canAccessTab('medicines') && (
            <div className="space-y-3">
              {!canManageContent && (
                <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-800/60 text-amber-200 text-xs flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Read-Only Reference Mode: Master Medicine DB edits/deletions require content management privileges.</span>
                </div>
              )}
              <MedicineManager readOnly={!canManageContent} />
            </div>
          )}

          {activeTab === '3d-equipment' && canAccessTab('3d-equipment') && (
            <div className="space-y-6">
              <AdminEquipmentComponentManager
                onSetStatusMessage={showStatus}
                onRefreshData={onRefreshData}
              />

              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <Layers className="w-5 h-5 text-sky-400" />
                      Compendial 19-Point Equipment Completeness Matrix
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Detailed inspection checklist across all 19 pharmacopoeial qualification criteria
                    </p>
                  </div>
                </div>

                <AdminContentCompletenessModal
                  isOpen={true}
                  isInline={true}
                  allEquipment={ALL_3D_EQUIPMENT}
                />
              </div>
            </div>
          )}

          {activeTab === 'studio-pricing' && canAccessTab('studio-pricing') && (
            <AdminWritingPricingManager
              pricingConfig={StudioService.getPricingConfig()}
              membershipPlans={StudioService.getMembershipPlans()}
              transactions={StudioService.getTransactions()}
              onSavePricingConfig={() => showStatus('Pricing configuration updated successfully!')}
              onSaveMembershipPlans={() => showStatus('Membership plans updated successfully!')}
            />
          )}

          {activeTab === 'content' && canAccessTab('content') && (
            <div className="space-y-3">
              {!canManageContent && (
                <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-800/60 text-amber-200 text-xs flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Read-Only Reference Mode: Review items via Moderation Queue &amp; Assigned Tasks.</span>
                </div>
              )}
              <AdminContentManager
                notes={notes}
                mcqs={mcqs}
                questions={questions}
                drugs={drugs}
                news={news}
                research={research}
                readOnly={!canManageContent}
                onRefreshData={onRefreshData}
                onSetStatusMessage={showStatus}
              />
            </div>
          )}

          {activeTab === 'moderation' && canAccessTab('moderation') && (
            <AdminModerationQueue
              submissions={submissions}
              adminRole={adminSession.role}
              onRefreshData={onRefreshData}
              onSetStatusMessage={showStatus}
            />
          )}

          {activeTab === 'reports' && canAccessTab('reports') && (
            <AdminReportsManager
              reports={reports}
              adminRole={adminSession.role}
              onRefreshData={() => {
                onRefreshData();
                loadReports();
              }}
              onSetStatusMessage={showStatus}
            />
          )}

          {activeTab === 'users' && (
            <AdminUserManager
              users={users}
              adminRole={adminSession.role}
              authProvider={adminSession.authProvider}
              canManageUsers={canManageUsers}
              onRefreshUsers={loadUsers}
              onSubAdminUpdated={loadTasksSummary}
              onSetStatusMessage={showStatus}
            />
          )}

          {activeTab === 'homepage' && canAccessTab('homepage') && (
            <AdminHomepageManager
              notes={notes}
              mcqs={mcqs}
              drugs={drugs}
              news={news}
              research={research}
              onSetStatusMessage={showStatus}
            />
          )}

          {activeTab === 'broadcast' && canAccessTab('broadcast') && (
            <AdminBroadcastManager onSetStatusMessage={showStatus} />
          )}

          {activeTab === 'ads' && canAccessTab('ads') && (
            <AdminAdsManager onSetStatusMessage={showStatus} />
          )}

          {activeTab.startsWith('master-') && canAccessTab(activeTab) && (
            <MasterControlCenter
              section={activeTab as MasterControlSection}
              onSelectSection={(sec) => setActiveTab(sec)}
              onJumpToAdminTab={(tabId) => {
                const target = tabId as AdminTab;
                if (canAccessTab(target)) setActiveTab(target);
              }}
            />
          )}
        </div>
      </div>

      {/* PRIVILEGED OPERATION MODAL: Per-Section Database Reset & Live Progress */}
      {showSeedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className={`w-full ${seedUnlocked ? 'max-w-3xl' : 'max-w-md'} bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto`}>
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-rose-400" />
                <span>{seedUnlocked ? 'Database Reset & Reseed Center' : 'Privileged Operation Verification'}</span>
              </h3>
              <button
                onClick={() => {
                  setShowSeedModal(false);
                  setSeedUnlocked(false);
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            {seedUnlocked ? (
              <div className="space-y-4">
                <AdminDatabaseResetCenter
                  compact
                  onRefreshData={async () => {
                    onRefreshData();
                    await loadReports();
                    await loadUsers();
                  }}
                  onSetStatusMessage={showStatus}
                />
                <div className="flex justify-end pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setShowSeedModal(false);
                      setSeedUnlocked(false);
                    }}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="text-xs text-slate-300 mb-4 leading-relaxed">
                  Verify your Master Password to open the Database Reset &amp; Reseed Center (where you can reset all sections or any individual section with live percentage progress):
                </p>

                {seedError && (
                  <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 font-medium">
                    {seedError}
                  </div>
                )}

                <form onSubmit={handleExecuteSeed} className="space-y-4 text-xs">
                  <div>
                    <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                      Master Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                      <input
                        type="password"
                        required
                        autoFocus
                        value={seedPassword}
                        onChange={(e) => setSeedPassword(e.target.value)}
                        placeholder="••••••••••••••••"
                        className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => setShowSeedModal(false)}
                      className="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={seedLoading || !seedPassword}
                      className="flex-1 py-2 px-4 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-semibold disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {seedLoading ? 'Verifying...' : 'Unlock Reset Center'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* Master Admin Edit Credentials Modal */}
      {showEditCredentialsModal && isSuperAdmin && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-amber-500/40 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-amber-400" />
                <span>Edit Master Admin Credentials</span>
              </h3>
              <button
                onClick={() => setShowEditCredentialsModal(false)}
                className="text-slate-400 hover:text-white text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300 mb-4 leading-relaxed">
              Update the Master Administrator username, display name, or password. Changes are hashed with PBKDF2 (SHA-512, 100,000 rounds) and take effect immediately.
            </p>

            {editCredentialsSuccess && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Master credentials updated successfully! Closing...</span>
              </div>
            )}

            {editCredentialsError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 font-medium">
                {editCredentialsError}
              </div>
            )}

            <form onSubmit={handleUpdateMasterCredentialsSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Admin Username
                </label>
                <input
                  type="text"
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  placeholder="ADMIN"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  placeholder="Master Administrator"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  Current Password * (Required to Authorize)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={editCurrentPassword}
                    onChange={(e) => setEditCurrentPassword(e.target.value)}
                    placeholder="Current administrator password"
                    className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                  New Password (Optional - leave blank to keep current)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="password"
                    value={editNewPassword}
                    onChange={(e) => setEditNewPassword(e.target.value)}
                    placeholder="New password (min 6 characters)"
                    className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {editNewPassword && (
                <div>
                  <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="password"
                      required
                      value={editConfirmPassword}
                      onChange={(e) => setEditConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                      className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowEditCredentialsModal(false)}
                  className="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editCredentialsLoading || !editCurrentPassword}
                  className="flex-1 py-2 px-4 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-semibold disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {editCredentialsLoading ? 'Saving Changes...' : 'Save Credentials'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
