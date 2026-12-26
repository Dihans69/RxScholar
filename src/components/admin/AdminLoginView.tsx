import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Lock,
  User,
  KeyRound,
  Eye,
  EyeOff,
  ArrowLeft,
  AlertOctagon,
  Clock,
  Shield,
  RefreshCw,
  Flame,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
} from 'lucide-react';
import { adminAuthService } from '../../services/adminAuthService';
import { AdminSession } from '../../types';

interface AdminLoginViewProps {
  onLoginSuccess: (session: AdminSession) => void;
  onExit: () => void;
}

export const AdminLoginView: React.FC<AdminLoginViewProps> = ({ onLoginSuccess, onExit }) => {
  const [authMode, setAuthMode] = useState<'firebase' | 'express'>('express');
  const [usernameOrId, setUsernameOrId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // Server-backed Pre-Login Verification State
  const [challengeId, setChallengeId] = useState('');
  const [challengeQuestion, setChallengeQuestion] = useState('Loading security challenge...');
  const [challengeLoading, setChallengeLoading] = useState(false);
  const [challengeAnswer, setChallengeAnswer] = useState('');
  const [humanVerifiedCheckbox, setHumanVerifiedCheckbox] = useState(false);

  // 2FA state (Express mode)
  const [requires2FA, setRequires2FA] = useState(false);
  const [tempToken, setTempToken] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [adminUsername, setAdminUsername] = useState('');

  // Lockout state
  const [lockoutRemaining, setLockoutRemaining] = useState<number>(0);

  // One-time Initial Super Admin Bootstrap panel state
  const [showBootstrapPanel, setShowBootstrapPanel] = useState(false);
  const [bootstrapEmail, setBootstrapEmail] = useState('');
  const [bootstrapPassword, setBootstrapPassword] = useState('');
  const [bootstrapDisplayName, setBootstrapDisplayName] = useState('');
  const [bootstrapSecret, setBootstrapSecret] = useState('');
  const [bootstrapLoading, setBootstrapLoading] = useState(false);

  const loadNewChallenge = async () => {
    setChallengeLoading(true);
    setChallengeAnswer('');
    const res = await adminAuthService.getPreVerifyChallenge();
    if (res.success && res.challengeId && res.question) {
      setChallengeId(res.challengeId);
      setChallengeQuestion(res.question);
    } else {
      setChallengeId('');
      setChallengeQuestion('Security check unavailable — click New');
    }
    setChallengeLoading(false);
  };

  useEffect(() => {
    loadNewChallenge();
  }, []);

  useEffect(() => {
    let timer: any;
    if (lockoutRemaining > 0) {
      timer = setInterval(() => {
        setLockoutRemaining((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [lockoutRemaining]);

  const verifyPreChallengeGate = async (): Promise<string | null> => {
    if (!humanVerifiedCheckbox) {
      setError('Pre-login verification incomplete: Please confirm the authorized human check.');
      return null;
    }

    const cleanAnswer = challengeAnswer.trim();
    if (!cleanAnswer || cleanAnswer.toLowerCase() === 'false' || !/^-?\d+$/.test(cleanAnswer)) {
      setError('Pre-login verification failed: Invalid or false verification value.');
      await loadNewChallenge();
      return null;
    }

    if (!challengeId) {
      setError('Security challenge expired or unavailable. Please solve the new challenge.');
      await loadNewChallenge();
      return null;
    }

    const verifyRes = await adminAuthService.verifyPreAuthChallenge(
      challengeId,
      cleanAnswer,
      humanVerifiedCheckbox
    );

    if (!verifyRes.success || !verifyRes.verificationToken) {
      setError(verifyRes.error || 'Pre-login verification failed. Please solve the new challenge.');
      await loadNewChallenge();
      return null;
    }

    return verifyRes.verificationToken;
  };

  const handleSubmitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameOrId.trim() || !password) {
      setError(
        authMode === 'firebase'
          ? 'Please provide your Firebase administrator email and password.'
          : 'Please provide administrator username or email and password.'
      );
      return;
    }

    if (lockoutRemaining > 0) {
      setError(`Account temporarily locked. Please wait ${lockoutRemaining}s before retrying.`);
      return;
    }

    setLoading(true);
    setError(null);
    setSuccessNotice(null);

    try {
      const verificationToken = await verifyPreChallengeGate();
      if (!verificationToken) {
        setLoading(false);
        return;
      }

      if (authMode === 'firebase') {
        const consumed = await adminAuthService.consumePreAuthToken(verificationToken);
        if (!consumed.success) {
          setError(consumed.error || 'Security challenge verification expired. Please try again.');
          await loadNewChallenge();
          setLoading(false);
          return;
        }

        const fbRes = await adminAuthService.loginWithFirebaseAdmin(usernameOrId.trim(), password);
        if (fbRes.success && fbRes.session) {
          onLoginSuccess(fbRes.session);
        } else {
          setError(
            fbRes.error ||
              'Firebase administrator authentication failed. Verify your email, password, and active admin custom claims.'
          );
          await loadNewChallenge();
        }
      } else {
        const res = await adminAuthService.login(
          usernameOrId.trim(),
          password,
          verificationToken
        );

        if (res.success) {
          if (res.requires2FA && res.tempToken) {
            setRequires2FA(true);
            setTempToken(res.tempToken);
            setAdminUsername(res.username || usernameOrId);
          } else if (res.session) {
            onLoginSuccess(res.session);
          }
        } else {
          if (res.isLockedOut && res.waitSeconds) {
            setLockoutRemaining(res.waitSeconds);
            setError(`Security lockout: Too many failed attempts. Try again in ${res.waitSeconds} seconds.`);
          } else {
            setError(res.error || 'Invalid administrator credentials.');
          }
          await loadNewChallenge();
        }
      }
    } catch {
      setError('Connection failure while verifying administrator credentials.');
      await loadNewChallenge();
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrapSuperAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bootstrapEmail.trim() || !bootstrapPassword || !bootstrapSecret.trim()) {
      setError('Email, Firebase Auth password, and Bootstrap Secret are all required.');
      return;
    }

    setBootstrapLoading(true);
    setError(null);
    setSuccessNotice(null);

    try {
      const res = await adminAuthService.bootstrapInitialFirebaseAdmin({
        email: bootstrapEmail.trim(),
        password: bootstrapPassword,
        bootstrapSecret: bootstrapSecret.trim(),
        displayName: bootstrapDisplayName.trim() || undefined,
      });

      if (res.success && res.session) {
        setSuccessNotice('Initial Super Admin promoted and locked successfully. Opening console...');
        onLoginSuccess(res.session);
      } else {
        setError(res.error || 'Initial Super Admin bootstrap failed.');
      }
    } catch {
      setError('Failed to execute bootstrapInitialAdmin Cloud Function.');
    } finally {
      setBootstrapLoading(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempToken || !totpCode.trim()) {
      setError('Please enter the 6-digit authentication code.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await adminAuthService.verify2FA(tempToken, totpCode.trim());
      if (res.success && res.session) {
        onLoginSuccess(res.session);
      } else {
        setError(res.error || 'Invalid or expired 2FA code. Please check your authenticator app.');
      }
    } catch {
      setError('Network failure during 2FA verification.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      id="admin-login-screen"
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4 relative selection:bg-rose-500 selection:text-white"
    >
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-rose-950/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-indigo-950/20 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden p-8 z-10">
        <div className="flex items-center justify-between pb-6 border-b border-slate-800/80 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-600 to-red-700 flex items-center justify-center shadow-lg shadow-rose-950/50">
              <ShieldAlert className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-xs font-semibold tracking-wider uppercase text-rose-400">
                Restricted Console
              </div>
              <h1 className="text-xl font-bold tracking-tight text-white">RxScholar Admin</h1>
            </div>
          </div>

          <button
            onClick={onExit}
            id="admin-login-exit-btn"
            className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            title="Return to public portal"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return</span>
          </button>
        </div>

        {/* Auth Provider Switcher */}
        {!requires2FA && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800 mb-5">
            <button
              type="button"
              onClick={() => {
                setAuthMode('express');
                setError(null);
                setShowBootstrapPanel(false);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                authMode === 'express'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Express Console</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('firebase');
                setError(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                authMode === 'firebase'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Firebase Admin</span>
            </button>
          </div>
        )}

        <div className="mb-5 p-3 rounded-xl bg-slate-800/60 border border-slate-700/60 text-xs text-slate-300 flex items-start gap-2.5">
          <AlertOctagon className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {authMode === 'firebase'
              ? 'Requires a Firebase Auth user with deployed admin/superAdmin custom claims and an active adminProfiles record. For built-in console credentials, use Express Console.'
              : 'Authorized administrator access only. Sign in with your console username or email. Pre-login verification and session auditing are enforced.'}
          </p>
        </div>

        {successNotice && (
          <div className="mb-5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="flex-1 font-medium">{successNotice}</div>
          </div>
        )}

        {error && (
          <div
            id="admin-login-error"
            className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2.5 animate-in fade-in duration-200"
          >
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1 font-medium">{error}</div>
          </div>
        )}

        {lockoutRemaining > 0 && (
          <div className="mb-5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400 shrink-0 animate-spin" />
            <span>Rate limit active: Retry unlocked in {lockoutRemaining} seconds.</span>
          </div>
        )}

        {!requires2FA ? (
          <div className="space-y-4">
            <form onSubmit={handleSubmitCredentials} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-identifier"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5"
                >
                  {authMode === 'firebase' ? 'Administrator Email' : 'Administrator Username or Email'}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    id="admin-identifier"
                    type={authMode === 'firebase' ? 'email' : 'text'}
                    autoComplete={authMode === 'firebase' ? 'email' : 'username'}
                    required
                    disabled={loading || lockoutRemaining > 0}
                    value={usernameOrId}
                    onChange={(e) => setUsernameOrId(e.target.value)}
                    placeholder={authMode === 'firebase' ? 'admin@rxscholar.edu' : 'Enter username or email'}
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-all disabled:opacity-50"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    disabled={loading || lockoutRemaining > 0}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••••••"
                    className="w-full pl-9 pr-10 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-all disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-200"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Mandatory Server-Verified Pre-Login Challenge */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-rose-400" />
                    Pre-Login Security Verification
                  </span>
                  <button
                    type="button"
                    onClick={loadNewChallenge}
                    disabled={challengeLoading}
                    className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${challengeLoading ? 'animate-spin' : ''}`} />
                    <span>New</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-semibold text-slate-200 bg-slate-900 px-3 py-2 rounded-lg border border-slate-700 flex-1">
                    {challengeQuestion}
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={challengeAnswer}
                    onChange={(e) => setChallengeAnswer(e.target.value)}
                    placeholder="Answer"
                    className="w-20 px-2.5 py-2 text-xs text-center font-mono bg-slate-900 border border-slate-700 rounded-lg text-slate-100 focus:ring-2 focus:ring-rose-500 focus:outline-none"
                  />
                </div>

                <label className="flex items-center gap-2 text-[11px] text-slate-400 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={humanVerifiedCheckbox}
                    onChange={(e) => setHumanVerifiedCheckbox(e.target.checked)}
                    className="rounded border-slate-600 text-rose-600 focus:ring-rose-500"
                  />
                  <span>I confirm I am an authorized operator &amp; accept session logging.</span>
                </label>
              </div>

              <button
                type="submit"
                id="admin-login-submit-btn"
                disabled={loading || challengeLoading || lockoutRemaining > 0}
                className="w-full mt-2 py-3 px-4 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-semibold text-sm rounded-xl shadow-lg shadow-rose-950/40 transition-all focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2 focus:ring-offset-slate-900 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Verifying Credentials...</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" />
                    <span>
                      {authMode === 'firebase' ? 'Sign In with Firebase Admin' : 'Authenticate Session'}
                    </span>
                  </>
                )}
              </button>
            </form>

            {/* Collapsible One-Time Initial Super Admin Bootstrap */}
            {authMode === 'firebase' && (
              <div className="pt-3 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={() => setShowBootstrapPanel(!showBootstrapPanel)}
                  className="w-full flex items-center justify-between text-xs text-slate-400 hover:text-slate-200 py-1.5 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                    <span>First-Time Setup: Initial Super Admin Bootstrap</span>
                  </span>
                  {showBootstrapPanel ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>

                {showBootstrapPanel && (
                  <form
                    onSubmit={handleBootstrapSuperAdmin}
                    className="mt-3 p-4 rounded-xl bg-slate-950 border border-amber-500/30 space-y-3 text-xs"
                  >
                    <p className="text-[11px] text-amber-200/80 leading-relaxed">
                      One-time protected initialization: signs in with your Firebase Auth account and promotes it to Super Admin via Secret Manager (`ADMIN_BOOTSTRAP_SECRET`), then permanently locks bootstrap.
                    </p>

                    <input
                      type="email"
                      required
                      value={bootstrapEmail}
                      onChange={(e) => setBootstrapEmail(e.target.value)}
                      placeholder="Registered Firebase Auth Email"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <input
                      type="password"
                      required
                      value={bootstrapPassword}
                      onChange={(e) => setBootstrapPassword(e.target.value)}
                      placeholder="Firebase Auth Password"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <input
                      type="text"
                      value={bootstrapDisplayName}
                      onChange={(e) => setBootstrapDisplayName(e.target.value)}
                      placeholder="Admin Display Name (optional)"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <input
                      type="password"
                      required
                      value={bootstrapSecret}
                      onChange={(e) => setBootstrapSecret(e.target.value)}
                      placeholder="ADMIN_BOOTSTRAP_SECRET"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />

                    <button
                      type="submit"
                      disabled={bootstrapLoading}
                      className="w-full py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold disabled:opacity-50 transition cursor-pointer"
                    >
                      {bootstrapLoading ? 'Promoting Super Admin...' : 'Run Protected Bootstrap'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleVerify2FA} className="space-y-4">
            <div className="p-3 rounded-xl bg-indigo-950/40 border border-indigo-800/40 text-xs text-indigo-300 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>Two-Factor Authentication required for {adminUsername}.</span>
            </div>

            <div>
              <label
                htmlFor="admin-totp-code"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5"
              >
                6-Digit Authenticator Code
              </label>
              <input
                id="admin-totp-code"
                type="text"
                pattern="[0-9]*"
                maxLength={6}
                autoFocus
                autoComplete="one-time-code"
                required
                disabled={loading}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="123456"
                className="w-full tracking-widest text-center py-3 bg-slate-950 border border-slate-700 rounded-xl text-lg font-mono text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-all"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Open your Google Authenticator or TOTP app to obtain the current verification token.
              </p>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setRequires2FA(false);
                  setTotpCode('');
                  loadNewChallenge();
                }}
                disabled={loading}
                className="flex-1 py-2.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs rounded-xl transition-all"
              >
                Back
              </button>
              <button
                type="submit"
                id="admin-2fa-verify-btn"
                disabled={loading || totpCode.length !== 6}
                className="flex-[2] py-2.5 px-4 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-rose-950/40 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Confirm 2FA &amp; Access</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        <div className="mt-8 pt-4 border-t border-slate-800/80 text-center text-[11px] text-slate-500">
          RxScholar Core Engine • Firebase Auth Custom Claims &amp; RFC 6238 TOTP
        </div>
      </div>
    </div>
  );
};
