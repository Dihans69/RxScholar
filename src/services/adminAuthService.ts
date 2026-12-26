import { signInWithEmailAndPassword, signOut as fbSignOut } from 'firebase/auth';
import { auth } from '../firebase/config';
import { fetchAdminProfileDoc } from '../firebase/collections';
import { firebaseCloudFunctions } from '../firebase/cloudFunctionsClient';
import { AdminSession, AdminAccount, AdminActivityLog } from '../types';
import {
  DEFAULT_SUPER_ADMIN_PERMISSIONS,
  type IntegrationCategory,
  type IntegrationConfigDoc,
  type IntegrationPublicConfig,
  type IntegrationTestResult,
} from '../types/firebasePhase1';

const STORAGE_KEY = 'rxscholar_admin_session_v1';
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes inactivity timeout

type AuthListener = (session: AdminSession | null) => void;

class AdminAuthService {
  private currentSession: AdminSession | null = null;
  private listeners: Set<AuthListener> = new Set();
  private inactivityTimer: any = null;

  constructor() {
    this.restoreSession();
    this.setupInactivityWatcher();
  }

  private saveSession(session: AdminSession) {
    this.currentSession = session;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Keep session in memory if browser/iframe blocks sessionStorage
    }
    this.notify();
  }

  private clearStoredSession() {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }

  private restoreSession() {
    try {
      const stored = sessionStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: AdminSession = JSON.parse(stored);
        if (new Date(parsed.expiresAt).getTime() > Date.now()) {
          this.currentSession = parsed;
        } else {
          this.clearStoredSession();
          this.currentSession = null;
        }
      }
    } catch {
      this.currentSession = null;
    }
  }

  private setupInactivityWatcher() {
    const resetTimer = () => {
      if (this.inactivityTimer) clearTimeout(this.inactivityTimer);
      if (this.currentSession) {
        this.inactivityTimer = setTimeout(() => {
          this.logout();
        }, INACTIVITY_TIMEOUT_MS);
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('mousemove', resetTimer);
      window.addEventListener('keydown', resetTimer);
      window.addEventListener('click', resetTimer);
      window.addEventListener('scroll', resetTimer);
    }
  }

  public subscribe(listener: AuthListener): () => void {
    this.listeners.add(listener);
    listener(this.currentSession);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l(this.currentSession));
  }

  public getSession(): AdminSession | null {
    if (this.currentSession && new Date(this.currentSession.expiresAt).getTime() <= Date.now()) {
      this.logout();
      return null;
    }
    return this.currentSession;
  }

  public getToken(): string | null {
    const session = this.getSession();
    return session?.token || null;
  }

  public isAuthenticated(): boolean {
    return !!this.getSession();
  }

  public isSuperAdmin(): boolean {
    const session = this.getSession();
    return session?.role === 'SUPER_ADMIN';
  }

  private getAuthHeaders(): HeadersInit {
    const token = this.getToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  /**
   * 0a. Fetch server-issued Pre-Login / Pre-Signup Verification Challenge
   */
  public async getPreVerifyChallenge(): Promise<{
    success: boolean;
    challengeId?: string;
    question?: string;
    error?: string;
  }> {
    try {
      const res = await fetch('/api/auth/pre-verify/challenge');
      const data = await res.json();
      return data;
    } catch {
      return { success: false, error: 'Failed to load security verification challenge.' };
    }
  }

  /**
   * 0b. Submit Pre-Login / Pre-Signup Verification Answer (Strictly verified on server)
   */
  public async verifyPreAuthChallenge(
    challengeId: string,
    answer: string,
    humanConfirmed: boolean
  ): Promise<{ success: boolean; verificationToken?: string; error?: string }> {
    try {
      const res = await fetch('/api/auth/pre-verify/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeId, answer, humanConfirmed }),
      });
      const data = await res.json();
      return data;
    } catch {
      return { success: false, error: 'Network error during identity verification.' };
    }
  }

  /**
   * 0c. Consume a verified Pre-Auth Token for Google / Preview / Firebase flows
   */
  public async consumePreAuthToken(preAuthToken: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch('/api/auth/pre-verify/consume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preAuthToken }),
      });
      const data = await res.json();
      return data;
    } catch {
      return { success: false, error: 'Verification check failed due to network error.' };
    }
  }

  /**
   * Firebase Auth Admin Sign-In:
   * Signs in with Firebase Auth, verifies custom claims (admin/superAdmin),
   * checks active `adminProfiles/{uid}` status, and builds an AdminSession.
   */
  public async loginWithFirebaseAdmin(
    email: string,
    password: string
  ): Promise<{ success: boolean; session?: AdminSession; error?: string }> {
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const tokenRes = await cred.user.getIdTokenResult(true);
      const hasAdminClaim = tokenRes.claims?.admin === true || tokenRes.claims?.superAdmin === true;

      if (!hasAdminClaim) {
        await fbSignOut(auth);
        return {
          success: false,
          error: 'Access denied: This account does not have administrator custom claims.',
        };
      }

      const profile = await fetchAdminProfileDoc(cred.user.uid);
      if (!profile || profile.status !== 'active') {
        await fbSignOut(auth);
        return {
          success: false,
          error: 'Access denied: Administrator profile is missing or disabled.',
        };
      }

      await firebaseCloudFunctions.updateLastLogin().catch(() => {});

      const isSuper = tokenRes.claims?.superAdmin === true && profile.adminRole === 'super_admin';
      const now = Date.now();
      const session: AdminSession = {
        token: tokenRes.token,
        adminId: cred.user.uid,
        firebaseUid: cred.user.uid,
        email: profile.email || cred.user.email || email,
        username: (profile.email || email).split('@')[0],
        displayName: profile.displayName || cred.user.displayName || 'RxScholar Administrator',
        role: isSuper ? 'SUPER_ADMIN' : 'ADMIN',
        authProvider: 'firebase',
        permissions: isSuper ? DEFAULT_SUPER_ADMIN_PERMISSIONS : profile.permissions,
        is2FAEnabled: false,
        issuedAt: new Date(now).toISOString(),
        expiresAt: new Date(now + INACTIVITY_TIMEOUT_MS).toISOString(),
      };

      this.saveSession(session);
      return { success: true, session };
    } catch (err: any) {
      const code = String(err?.code || '');
      let message = String(err?.message || 'Firebase administrator authentication failed.').replace(
        /^Firebase:\s*/i,
        ''
      );
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        message =
          'No matching Firebase Admin account found for that email and password. If you are using the built-in admin credentials, switch to the Express Console tab.';
      } else if (code === 'auth/invalid-email') {
        message =
          'Please enter a valid email address for Firebase Admin, or switch to the Express Console tab to sign in with a username.';
      } else if (code === 'auth/operation-not-allowed') {
        message =
          'Email/Password sign-in is not enabled in Firebase Authentication. Use the Express Console tab instead.';
      } else if (code === 'auth/network-request-failed') {
        message = 'Network error reaching Firebase Authentication. Please try again.';
      } else if (code === 'auth/too-many-requests') {
        message = 'Too many failed Firebase sign-in attempts. Please wait a few minutes and try again.';
      }
      return {
        success: false,
        error: message,
      };
    }
  }

  /**
   * Checks the currently signed-in Firebase Auth user and activates an AdminSession
   * only if they hold verified admin/superAdmin custom claims and an active adminProfiles doc.
   * Returns null for standard non-admin users without signing them out.
   */
  public async tryActivateFirebaseAdminSession(): Promise<AdminSession | null> {
    try {
      const current = auth.currentUser;
      if (!current) return null;

      const tokenRes = await current.getIdTokenResult(true);
      const hasAdminClaim = tokenRes.claims?.admin === true || tokenRes.claims?.superAdmin === true;
      if (!hasAdminClaim) return null;

      const profile = await fetchAdminProfileDoc(current.uid);
      if (!profile || profile.status !== 'active') return null;

      await firebaseCloudFunctions.updateLastLogin().catch(() => {});

      const isSuper = tokenRes.claims?.superAdmin === true && profile.adminRole === 'super_admin';
      const now = Date.now();
      const session: AdminSession = {
        token: tokenRes.token,
        adminId: current.uid,
        firebaseUid: current.uid,
        email: profile.email || current.email || '',
        username: (profile.email || current.email || 'admin').split('@')[0],
        displayName: profile.displayName || current.displayName || 'RxScholar Administrator',
        role: isSuper ? 'SUPER_ADMIN' : 'ADMIN',
        authProvider: 'firebase',
        permissions: isSuper ? DEFAULT_SUPER_ADMIN_PERMISSIONS : profile.permissions,
        is2FAEnabled: false,
        issuedAt: new Date(now).toISOString(),
        expiresAt: new Date(now + INACTIVITY_TIMEOUT_MS).toISOString(),
      };

      this.saveSession(session);
      return session;
    } catch {
      return null;
    }
  }

  /**
   * One-time protected Super Admin Bootstrap (calls Secret-Manager-protected Cloud Function).
   */
  public async bootstrapInitialFirebaseAdmin(payload: {
    email: string;
    password: string;
    bootstrapSecret: string;
    displayName?: string;
  }): Promise<{ success: boolean; session?: AdminSession; error?: string }> {
    try {
      await signInWithEmailAndPassword(auth, payload.email.trim(), payload.password);
      await firebaseCloudFunctions.bootstrapInitialAdmin(payload.bootstrapSecret, payload.displayName);
      // Force token refresh so new { admin: true, superAdmin: true } claims become active immediately
      await auth.currentUser?.getIdTokenResult(true);
      return await this.refreshFirebaseAdminSession();
    } catch (err: any) {
      const code = String(err?.code || '');
      const rawMsg = String(err?.message || 'Initial Super Admin bootstrap failed.').replace(
        /^Firebase:\s*/i,
        ''
      );
      const isMissingFunction =
        code === 'functions/not-found' ||
        code === 'functions/internal' ||
        rawMsg.toLowerCase().includes('not found') ||
        rawMsg.toLowerCase().includes('cors');
      return {
        success: false,
        error: isMissingFunction
          ? 'The bootstrapInitialAdmin Cloud Function is not deployed in this environment. Use the Express Console tab to sign in.'
          : rawMsg,
      };
    }
  }

  /**
   * Refreshes Firebase Auth custom claims + adminProfiles status and updates current session.
   */
  public async refreshFirebaseAdminSession(): Promise<{
    success: boolean;
    session?: AdminSession;
    error?: string;
  }> {
    if (typeof (auth as any).authStateReady === 'function') {
      try {
        await (auth as any).authStateReady();
      } catch {
        // Proceed with currentUser check
      }
    }
    const current = auth.currentUser;
    if (!current) {
      await this.logout();
      return { success: false, error: 'No active Firebase Auth user.' };
    }

    const tokenRes = await current.getIdTokenResult(true);
    if (tokenRes.claims?.admin !== true && tokenRes.claims?.superAdmin !== true) {
      await this.logout();
      return { success: false, error: 'Administrator claims have been revoked.' };
    }

    const profile = await fetchAdminProfileDoc(current.uid);
    if (!profile || profile.status !== 'active') {
      await this.logout();
      return { success: false, error: 'Administrator account is disabled.' };
    }

    const isSuper = tokenRes.claims?.superAdmin === true && profile.adminRole === 'super_admin';
    const now = Date.now();
    const session: AdminSession = {
      token: tokenRes.token,
      adminId: current.uid,
      firebaseUid: current.uid,
      email: profile.email || current.email || '',
      username: (profile.email || current.email || 'admin').split('@')[0],
      displayName: profile.displayName || current.displayName || 'RxScholar Administrator',
      role: isSuper ? 'SUPER_ADMIN' : 'ADMIN',
      authProvider: 'firebase',
      permissions: isSuper ? DEFAULT_SUPER_ADMIN_PERMISSIONS : profile.permissions,
      is2FAEnabled: false,
      issuedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + INACTIVITY_TIMEOUT_MS).toISOString(),
    };

    this.saveSession(session);
    return { success: true, session };
  }

  /**
   * 1. Administrator Login Step 1 (Pre-Auth Token + Username/ID + Password)
   */
  public async login(
    usernameOrId: string,
    password: string,
    preAuthToken?: string
  ): Promise<{
    success: boolean;
    requires2FA?: boolean;
    tempToken?: string;
    username?: string;
    session?: AdminSession;
    error?: string;
    code?: string;
    notAdminAccount?: boolean;
    isAdminAccount?: boolean;
    isLockedOut?: boolean;
    waitSeconds?: number;
  }> {
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usernameOrId, password, preAuthToken }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        if (data.session) {
          this.saveSession({ ...data.session, authProvider: 'express' });
        }
        return data;
      }

      return {
        success: false,
        error: data.error || 'Invalid email/username or password.',
        code: data.code,
        notAdminAccount: data.notAdminAccount,
        isAdminAccount: data.isAdminAccount,
        isLockedOut: data.isLockedOut,
        waitSeconds: data.waitSeconds,
      };
    } catch {
      return {
        success: false,
        error: 'Network failure during authentication.',
      };
    }
  }

  /**
   * 2. Administrator Login Step 2: 2FA Verification
   */
  public async verify2FA(
    tempToken: string,
    code: string
  ): Promise<{
    success: boolean;
    session?: AdminSession;
    error?: string;
  }> {
    try {
      const res = await fetch('/api/admin/auth/verify-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tempToken, code }),
      });
      const data = await res.json();

      if (res.ok && data.success && data.session) {
        const nextSession = { ...data.session, authProvider: 'express' as const };
        this.saveSession(nextSession);
        return { success: true, session: nextSession };
      }

      return { success: false, error: data.error || 'Invalid 2FA authentication code.' };
    } catch {
      return { success: false, error: '2FA verification network failure.' };
    }
  }

  /**
   * 3. Validate existing session with backend (Firebase Auth or Express)
   */
  public async checkSession(): Promise<boolean> {
    if (this.currentSession?.authProvider === 'firebase') {
      const refreshed = await this.refreshFirebaseAdminSession();
      return refreshed.success;
    }

    const token = this.getToken();
    if (!token) return false;

    try {
      const res = await fetch('/api/admin/auth/session', {
        headers: this.getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.session) {
          this.saveSession({ ...data.session, authProvider: 'express' });
          return true;
        }
      }
      if (res.status === 401 || res.status === 403) {
        this.logout();
        return false;
      }
      // Preserve session on transient 5xx responses
      return false;
    } catch {
      // Preserve session on transient network errors
      return false;
    }
  }

  /**
   * 4. Invalidate and logout
   */
  public async logout(): Promise<void> {
    const provider = this.currentSession?.authProvider;
    const token = this.getToken();
    if (provider === 'firebase') {
      try {
        await fbSignOut(auth);
      } catch {}
    } else if (token) {
      try {
        await fetch('/api/admin/auth/logout', {
          method: 'POST',
          headers: this.getAuthHeaders(),
        });
      } catch {}
    }
    this.currentSession = null;
    this.clearStoredSession();
    this.notify();
  }

  /**
   * 5. Change Password
   */
  public async changePassword(
    oldPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch('/api/admin/auth/change-password', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * 6. Re-authenticate for sensitive action
   */
  public async reauthenticate(password: string): Promise<boolean> {
    try {
      const res = await fetch('/api/admin/auth/reauth', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ password }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  /**
   * 7. Fetch Activity & Security Audit Logs
   */
  public async getActivityLogs(
    limit: number = 200,
    actionType?: string
  ): Promise<AdminActivityLog[]> {
    try {
      let url = `/api/admin/activity-logs?limit=${limit}`;
      if (actionType && actionType !== 'ALL') {
        url += `&actionType=${encodeURIComponent(actionType)}`;
      }
      const res = await fetch(url, {
        headers: this.getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        return data.logs || [];
      }
    } catch (err) {
      console.error('Failed to load activity logs:', err);
    }
    return [];
  }

  /**
   * 8. Super Admin: List all admin accounts
   */
  public async getAdminAccounts(): Promise<AdminAccount[]> {
    try {
      const res = await fetch('/api/admin/accounts', {
        headers: this.getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        return data.accounts || [];
      }
    } catch (err) {
      console.error('Failed to load admin accounts:', err);
    }
    return [];
  }

  /**
   * 9. Super Admin: Create new administrator account
   */
  public async createAdminAccount(payload: {
    username: string;
    email: string;
    displayName: string;
    role: 'SUPER_ADMIN' | 'ADMIN' | 'MODERATOR';
    initialPassword: string;
  }): Promise<{ success: boolean; account?: AdminAccount; error?: string }> {
    try {
      const res = await fetch('/api/admin/accounts', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * 10. Super Admin: Update administrator account
   */
  public async updateAdminAccount(
    id: string,
    payload: {
      role?: 'SUPER_ADMIN' | 'ADMIN' | 'MODERATOR';
      isActive?: boolean;
      newPassword?: string;
    }
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch(`/api/admin/accounts/${id}`, {
        method: 'PATCH',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * 11. 2FA Setup
   */
  public async setup2FA(): Promise<{
    secret: string;
    otpauthUrl: string;
    recoveryCodes: string[];
  } | null> {
    try {
      const res = await fetch('/api/admin/2fa/setup', {
        method: 'POST',
        headers: this.getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        return data.setup || null;
      }
    } catch (err) {
      console.error('2FA setup failed:', err);
    }
    return null;
  }

  /**
   * 12. 2FA Enable
   */
  public async enable2FA(
    secret: string,
    code: string,
    recoveryCodes: string[]
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch('/api/admin/2fa/enable', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ secret, code, recoveryCodes }),
      });
      const data = await res.json();
      if (data.success && this.currentSession) {
        this.saveSession({ ...this.currentSession, is2FAEnabled: true });
      }
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * 13. 2FA Disable
   */
  public async disable2FA(password: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch('/api/admin/2fa/disable', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (data.success && this.currentSession) {
        this.saveSession({ ...this.currentSession, is2FAEnabled: false });
      }
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * 14. Update Master Administrator Credentials (Username, Password, Display Name)
   */
  public async updateMasterCredentials(payload: {
    currentPassword: string;
    newUsername?: string;
    newPassword?: string;
    newDisplayName?: string;
  }): Promise<{ success: boolean; error?: string; updatedAccount?: { username: string; displayName: string } }> {
    try {
      const res = await fetch('/api/admin/auth/update-master-credentials', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success && data.updatedAccount && this.currentSession) {
        this.saveSession({
          ...this.currentSession,
          username: data.updatedAccount.username,
          displayName: data.updatedAccount.displayName,
        });
      }
      return data;
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to update credentials' };
    }
  }

  /**
   * 15. Sub-Admin Management
   */
  public async getSubAdmins(): Promise<any[]> {
    try {
      const res = await fetch('/api/admin/subadmins', {
        headers: this.getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        return data.subAdmins || [];
      }
    } catch (err) {
      console.error('Failed to load sub-admins:', err);
    }
    return [];
  }

  public async createSubAdmin(payload: {
    username: string;
    email: string;
    displayName: string;
    password: string;
    department?: string;
    assignedPermissions?: string[];
  }): Promise<{ success: boolean; subAdmin?: any; error?: string }> {
    try {
      const res = await fetch('/api/admin/subadmins', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async deleteSubAdmin(subAdminId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch(`/api/admin/subadmins/${subAdminId}`, {
        method: 'DELETE',
        headers: this.getAuthHeaders(),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async assignUserAsSubAdmin(payload: {
    userId: string;
    email: string;
    displayName: string;
    username?: string;
    password?: string;
    department?: string;
    assignedPermissions?: string[];
  }): Promise<{ success: boolean; subAdmin?: any; generatedPassword?: string; error?: string }> {
    try {
      const res = await fetch('/api/admin/subadmins/assign-user', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async revokeUserSubAdmin(payload: {
    email?: string;
    userId?: string;
    subAdminId?: string;
  }): Promise<{ success: boolean; revokedCount?: number; error?: string }> {
    try {
      const res = await fetch('/api/admin/subadmins/revoke-user', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * 16. Sub-Admin Tasks
   */
  public async getSubAdminTasks(): Promise<any[]> {
    try {
      const res = await fetch('/api/admin/subadmin-tasks', {
        headers: this.getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        return data.tasks || [];
      }
    } catch (err) {
      console.error('Failed to fetch tasks:', err);
    }
    return [];
  }

  public async createSubAdminTask(payload: {
    title: string;
    description: string;
    assignedToSubAdminId: string;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    dueDate: string;
    category?: string;
  }): Promise<{ success: boolean; task?: any; error?: string }> {
    try {
      const res = await fetch('/api/admin/subadmin-tasks', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async updateSubAdminTask(
    taskId: string,
    updates: Partial<{
      status: string;
      completionNotes: string;
      title: string;
      description: string;
      priority: string;
      dueDate: string;
      category: string;
    }>
  ): Promise<{ success: boolean; task?: any; error?: string }> {
    try {
      const res = await fetch(`/api/admin/subadmin-tasks/${taskId}`, {
        method: 'PUT',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async deleteSubAdminTask(taskId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch(`/api/admin/subadmin-tasks/${taskId}`, {
        method: 'DELETE',
        headers: this.getAuthHeaders(),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * 17. System API Keys & External Endpoints (always masked)
   */
  public async getSystemApiKeys(_reveal = false): Promise<{ keys: Record<string, any>; isRevealed: boolean }> {
    try {
      const res = await fetch('/api/admin/system/api-keys', {
        headers: this.getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        return { keys: data.keys || {}, isRevealed: false };
      }
    } catch (err) {
      console.error('Failed to get API keys:', err);
    }
    return { keys: {}, isRevealed: false };
  }

  public async updateSystemApiKeys(
    updates: Record<string, any>
  ): Promise<{ success: boolean; keys?: Record<string, any>; error?: string }> {
    try {
      const res = await fetch('/api/admin/system/api-keys', {
        method: 'PUT',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async testApiConnection(
    apiName: string,
    config?: Record<string, any>
  ): Promise<{ ok: boolean; message: string; latencyMs: number; status: number; details?: any }> {
    try {
      const res = await fetch('/api/admin/system/test-api', {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ apiName, config }),
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return {
        ok: false,
        message: err.message || 'Network error testing API connection',
        latencyMs: 0,
        status: 500,
      };
    }
  }

  /**
   * 18. Centralized External Integrations & API Configuration Manager
   * Uses Cloud Functions v2 when Firebase Admin is active (with Express /api/admin/integrations fallback
   * for local preview), or Express /api/admin/integrations directly for Express Admin sessions.
   */
  public async getLiveBearerHeaders(): Promise<HeadersInit> {
    const session = this.getSession();
    let token = session?.token || '';
    if (session?.authProvider === 'firebase' && auth.currentUser) {
      try {
        token = await auth.currentUser.getIdToken();
      } catch {
        // Keep session token
      }
    }
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  public shouldUseCloudFunctions(): boolean {
    const session = this.getSession();
    return session?.authProvider === 'firebase' && Boolean(auth.currentUser);
  }

  public async listIntegrations(params?: {
    category?: string;
    search?: string;
  }): Promise<{
    items: IntegrationConfigDoc[];
    canManageSecrets: boolean;
    backendMode: 'cloud_functions' | 'express_vault';
  }> {
    if (this.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.getIntegrationList(params);
        return {
          items: res.items || [],
          canManageSecrets: res.canManageSecrets,
          backendMode: 'cloud_functions',
        };
      } catch {
        // Fallback cleanly to Express server vault if Cloud Functions aren't deployed in preview
      }
    }

    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'All') qs.set('category', params.category);
    if (params?.search?.trim()) qs.set('search', params.search.trim());
    const url = `/api/admin/integrations${qs.toString() ? `?${qs.toString()}` : ''}`;
    const res = await fetch(url, { headers: await this.getLiveBearerHeaders() });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to load integrations.');
    }
    return {
      items: data.items || [],
      canManageSecrets: Boolean(data.canManageSecrets),
      backendMode: 'express_vault',
    };
  }

  public async createIntegration(payload: {
    integrationId?: string;
    name: string;
    provider?: string;
    category: IntegrationCategory;
    description?: string;
    publicConfig?: IntegrationPublicConfig;
    requiredFields?: string[];
    secretFields?: ('apiKey' | 'secretKey' | 'webhookSecret')[];
    secrets?: { apiKey?: string; secretKey?: string; webhookSecret?: string };
    isEnabled?: boolean;
    documentationUrl?: string;
    setupInstructions?: string;
  }): Promise<IntegrationConfigDoc> {
    if (this.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.createIntegration(payload);
        return res.integration;
      } catch (err: any) {
        if (!String(err?.message || '').toLowerCase().includes('internal') && !String(err?.message || '').toLowerCase().includes('not found')) {
          throw err;
        }
      }
    }

    const res = await fetch('/api/admin/integrations', {
      method: 'POST',
      headers: await this.getLiveBearerHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to create integration.');
    }
    return data.integration;
  }

  public async updateIntegration(payload: {
    integrationId: string;
    name?: string;
    description?: string;
    category?: IntegrationCategory;
    publicConfig?: IntegrationPublicConfig;
    requiredFields?: string[];
    documentationUrl?: string;
    setupInstructions?: string;
  }): Promise<IntegrationConfigDoc> {
    if (this.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.updateIntegration(payload);
        return res.integration;
      } catch (err: any) {
        if (!String(err?.message || '').toLowerCase().includes('internal') && !String(err?.message || '').toLowerCase().includes('not found')) {
          throw err;
        }
      }
    }

    const { integrationId, ...body } = payload;
    const res = await fetch(`/api/admin/integrations/${encodeURIComponent(integrationId)}`, {
      method: 'PUT',
      headers: await this.getLiveBearerHeaders(),
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to update integration configuration.');
    }
    return data.integration;
  }

  public async updateIntegrationSecrets(payload: {
    integrationId: string;
    apiKey?: string;
    secretKey?: string;
    webhookSecret?: string;
  }): Promise<{ integration: IntegrationConfigDoc; storageMode?: string }> {
    if (this.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.updateIntegrationSecret(payload);
        return { integration: res.integration, storageMode: res.storageMode };
      } catch (err: any) {
        if (!String(err?.message || '').toLowerCase().includes('internal') && !String(err?.message || '').toLowerCase().includes('not found')) {
          throw err;
        }
      }
    }

    const { integrationId, ...body } = payload;
    const res = await fetch(`/api/admin/integrations/${encodeURIComponent(integrationId)}/secrets`, {
      method: 'PUT',
      headers: await this.getLiveBearerHeaders(),
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to update encrypted secrets.');
    }
    return { integration: data.integration, storageMode: 'encrypted_vault' };
  }

  public async toggleIntegration(integrationId: string, isEnabled: boolean): Promise<IntegrationConfigDoc> {
    if (this.shouldUseCloudFunctions()) {
      try {
        const res = await firebaseCloudFunctions.toggleIntegration(integrationId, isEnabled);
        return res.integration;
      } catch (err: any) {
        if (!String(err?.message || '').toLowerCase().includes('internal') && !String(err?.message || '').toLowerCase().includes('not found')) {
          throw err;
        }
      }
    }

    const res = await fetch(`/api/admin/integrations/${encodeURIComponent(integrationId)}/toggle`, {
      method: 'POST',
      headers: await this.getLiveBearerHeaders(),
      body: JSON.stringify({ isEnabled }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to toggle integration.');
    }
    return data.integration;
  }

  public async testIntegrationConnection(
    integrationId: string
  ): Promise<IntegrationTestResult & { integration: IntegrationConfigDoc }> {
    if (this.shouldUseCloudFunctions()) {
      try {
        return await firebaseCloudFunctions.testIntegrationConnection(integrationId);
      } catch (err: any) {
        if (!String(err?.message || '').toLowerCase().includes('internal') && !String(err?.message || '').toLowerCase().includes('not found')) {
          throw err;
        }
      }
    }

    const res = await fetch(`/api/admin/integrations/${encodeURIComponent(integrationId)}/test`, {
      method: 'POST',
      headers: await this.getLiveBearerHeaders(),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Connection test failed.');
    }
    return data;
  }

  public async deleteIntegration(integrationId: string): Promise<void> {
    if (this.shouldUseCloudFunctions()) {
      try {
        await firebaseCloudFunctions.deleteIntegration(integrationId);
        return;
      } catch (err: any) {
        if (!String(err?.message || '').toLowerCase().includes('internal') && !String(err?.message || '').toLowerCase().includes('not found')) {
          throw err;
        }
      }
    }

    const res = await fetch(`/api/admin/integrations/${encodeURIComponent(integrationId)}`, {
      method: 'DELETE',
      headers: await this.getLiveBearerHeaders(),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to delete integration.');
    }
  }
}

export const adminAuthService = new AdminAuthService();
