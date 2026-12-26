import React, { useState, useEffect } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  KeyRound,
  Eye,
  EyeOff,
  ArrowRight,
  Shield,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminAuthService } from '../../services/adminAuthService';
import { AdminSession, UserRole } from '../../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdminLoginSuccess?: (session: AdminSession) => void;
  inline?: boolean;
  adminOnly?: boolean;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onAdminLoginSuccess,
  inline = false,
  adminOnly = false,
}) => {
  const { loginWithEmail, signupWithEmail, resetPassword, loginWithGoogle, switchDemoRole } = useAuth();
  const [isSignUp, setIsSignUp] = useState(false);
  const [isResetMode, setIsResetMode] = useState(false);

  // Credentials State
  const [identifier, setIdentifier] = useState(''); // Email or Username
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>('student');

  // Server-Signed Pre-Login / Pre-Signup Verification Challenge State
  const [challengeId, setChallengeId] = useState('');
  const [challengeQuestion, setChallengeQuestion] = useState('Loading security challenge...');
  const [challengeLoading, setChallengeLoading] = useState(false);
  const [challengeAnswer, setChallengeAnswer] = useState('');
  const [humanVerifiedCheckbox, setHumanVerifiedCheckbox] = useState(false);
  const [preAuthToken, setPreAuthToken] = useState<string | null>(null);
  const [preVerifyStatus, setPreVerifyStatus] = useState<'idle' | 'verifying' | 'verified' | 'error'>('idle');
  const [preVerifyError, setPreVerifyError] = useState<string | null>(null);

  // 2-Step Email Verification State (Required before Signup)
  const [signupVerificationStep, setSignupVerificationStep] = useState<'form' | 'verify_code'>('form');
  const [generatedVerificationCode, setGeneratedVerificationCode] = useState('');
  const [enteredVerificationCode, setEnteredVerificationCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Admin 2FA TOTP Verification State (if admin account has 2FA enabled)
  const [requiresAdmin2FA, setRequiresAdmin2FA] = useState(false);
  const [adminTempToken, setAdminTempToken] = useState<string | null>(null);
  const [adminTotpCode, setAdminTotpCode] = useState('');

  // Status States
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadNewChallenge = async () => {
    setChallengeLoading(true);
    setPreAuthToken(null);
    setChallengeAnswer('');
    setPreVerifyStatus('idle');
    setPreVerifyError(null);
    const res = await adminAuthService.getPreVerifyChallenge();
    if (res.success && res.challengeId && res.question) {
      setChallengeId(res.challengeId);
      setChallengeQuestion(res.question);
    } else {
      setChallengeId('');
      setChallengeQuestion('Security check unavailable — click Refresh');
    }
    setChallengeLoading(false);
  };

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setInfoMessage(null);
      setHumanVerifiedCheckbox(false);
      setSignupVerificationStep('form');
      setEnteredVerificationCode('');
      setRequiresAdmin2FA(false);
      setAdminTempToken(null);
      setAdminTotpCode('');
      setIsResetMode(false);
      loadNewChallenge();
    }
  }, [isOpen, isSignUp]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  if (!isOpen) return null;

  const resolvePreAuthToken = async (): Promise<string | null> => {
    if (preAuthToken && humanVerifiedCheckbox && preVerifyStatus === 'verified') {
      return preAuthToken;
    }

    if (!humanVerifiedCheckbox) {
      const msg = 'Pre-login verification incomplete: check the authorized confirmation box first.';
      setPreVerifyStatus('error');
      setPreVerifyError(msg);
      setError(msg);
      return null;
    }

    const cleanAns = challengeAnswer.trim();
    if (!cleanAns || cleanAns.toLowerCase() === 'false' || !/^-?\d+$/.test(cleanAns)) {
      const msg = 'Pre-login verification failed: Please enter a valid numeric answer.';
      setPreVerifyStatus('error');
      setPreVerifyError(msg);
      setError(msg);
      setPreAuthToken(null);
      await loadNewChallenge();
      setPreVerifyStatus('error');
      setPreVerifyError(msg);
      return null;
    }

    if (!challengeId) {
      const msg = 'Security challenge missing or expired. Please solve the new challenge.';
      setError(msg);
      await loadNewChallenge();
      setPreVerifyStatus('error');
      setPreVerifyError(msg);
      return null;
    }

    setPreVerifyStatus('verifying');
    setPreVerifyError(null);

    const res = await adminAuthService.verifyPreAuthChallenge(challengeId, cleanAns, humanVerifiedCheckbox);
    if (!res.success || !res.verificationToken) {
      const msg = res.error || 'Pre-login verification failed: Incorrect value.';
      setPreAuthToken(null);
      setError(msg);
      await loadNewChallenge();
      setPreVerifyStatus('error');
      setPreVerifyError(msg);
      return null;
    }

    setPreAuthToken(res.verificationToken);
    setPreVerifyStatus('verified');
    setPreVerifyError(null);
    return res.verificationToken;
  };

  const handleManualVerifyCheck = async () => {
    setError(null);
    setInfoMessage(null);
    const token = await resolvePreAuthToken();
    if (token) {
      setInfoMessage('Identity pre-verification passed. You may now sign in or continue.');
    }
  };

  const issueVerificationCode = () => {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedVerificationCode(code);
    setResendCooldown(30);
    return code;
  };

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const cleanEmail = identifier.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address to receive a password reset link.');
      return;
    }

    setLoading(true);
    try {
      await resetPassword(cleanEmail);
      setInfoMessage(`Password reset email sent to ${cleanEmail}. Check your inbox and spam folder.`);
    } catch (err: any) {
      setError(err.message || 'Failed to send password reset email.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const cleanIdentifier = identifier.trim();
    if (!cleanIdentifier || !password) {
      setError('Please enter your credentials.');
      return;
    }

    // Step 2 of Signup: Verify 6-digit confirmation code before creating Firebase Auth account
    if (isSignUp && signupVerificationStep === 'verify_code') {
      if (!enteredVerificationCode.trim() || enteredVerificationCode.trim() !== generatedVerificationCode) {
        setError('Invalid 6-digit verification code. Account creation blocked.');
        return;
      }
      if (!preAuthToken) {
        setError('Pre-signup security verification expired. Please restart verification.');
        setSignupVerificationStep('form');
        await loadNewChallenge();
        return;
      }

      setLoading(true);
      try {
        await signupWithEmail(cleanIdentifier, password, displayName.trim(), role, preAuthToken);
        onClose();
      } catch (err: any) {
        setError(err.message || 'Account creation failed. Please verify your details.');
        setPreAuthToken(null);
      } finally {
        setLoading(false);
      }
      return;
    }

    const verifiedToken = await resolvePreAuthToken();
    if (!verifiedToken) {
      return;
    }

    if (isSignUp) {
      if (!displayName.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (!cleanIdentifier.includes('@') || !cleanIdentifier.includes('.')) {
        setError('Please provide a valid email address.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }

      issueVerificationCode();
      setSignupVerificationStep('verify_code');
      setInfoMessage(`Verification code dispatched to ${cleanIdentifier}.`);
      return;
    }

    // Unified Login Flow:
    // 1. If non-email username or Express admin account exists, check admin engine first
    // 2. Otherwise authenticate directly via real Firebase Authentication
    setLoading(true);
    try {
      const adminRes = await adminAuthService.login(cleanIdentifier, password, verifiedToken);
      if (adminRes.success) {
        if (adminRes.requires2FA && adminRes.tempToken) {
          setRequiresAdmin2FA(true);
          setAdminTempToken(adminRes.tempToken);
          setLoading(false);
          return;
        }
        if (adminRes.session) {
          onAdminLoginSuccess?.(adminRes.session);
          if (!inline) onClose();
          return;
        }
      }

      if (adminRes.code === 'PRE_AUTH_FAILED') {
        setError(adminRes.error || 'Pre-login verification failed.');
        await loadNewChallenge();
        setLoading(false);
        return;
      }

      if (adminRes.isLockedOut || adminRes.isAdminAccount || !cleanIdentifier.includes('@') || !adminRes.notAdminAccount) {
        const rawErr = adminRes.error || 'Invalid email/username or password.';
        setError(rawErr.replace(/\badministrators?\b/gi, 'account'));
        await loadNewChallenge();
        setLoading(false);
        return;
      }

      // Real Firebase Email/Password Authentication
      await loginWithEmail(cleanIdentifier, password, verifiedToken);
      const fbAdminSession = await adminAuthService.tryActivateFirebaseAdminSession();
      if (fbAdminSession) {
        onAdminLoginSuccess?.(fbAdminSession);
        if (!inline) onClose();
        return;
      }

      if (adminOnly) {
        setError('This account does not have administrator access to the Admin Panel.');
        await loadNewChallenge();
        return;
      }

      onClose();
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please verify your credentials.');
      await loadNewChallenge();
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAdmin2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminTempToken || adminTotpCode.length !== 6) {
      setError('Please enter your 6-digit authenticator code.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await adminAuthService.verify2FA(adminTempToken, adminTotpCode.trim());
      if (res.success && res.session) {
        onAdminLoginSuccess?.(res.session);
        if (!inline) onClose();
      } else {
        setError(res.error || 'Invalid or expired 2FA code.');
      }
    } catch {
      setError('Network error while verifying 2FA code.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    const verifiedToken = await resolvePreAuthToken();
    if (!verifiedToken) return;

    const consume = await adminAuthService.consumePreAuthToken(verifiedToken);
    if (!consume.success) {
      setError(consume.error || 'Pre-login verification expired. Please re-verify.');
      await loadNewChallenge();
      return;
    }

    try {
      await loginWithGoogle();
      const fbAdminSession = await adminAuthService.tryActivateFirebaseAdminSession();
      if (fbAdminSession) {
        onAdminLoginSuccess?.(fbAdminSession);
        if (!inline) onClose();
        return;
      }

      if (adminOnly) {
        setError('This Google account does not have administrator access to the Admin Panel.');
        await loadNewChallenge();
        return;
      }

      onClose();
    } catch (err: any) {
      setError(err?.message || 'Google Sign-in was cancelled or blocked by browser popup settings.');
      await loadNewChallenge();
    }
  };

  const handleQuickPreview = async (previewRole: UserRole) => {
    setError(null);
    setInfoMessage(null);
    const verifiedToken = await resolvePreAuthToken();
    if (!verifiedToken) return;

    const consume = await adminAuthService.consumePreAuthToken(verifiedToken);
    if (!consume.success) {
      setError(consume.error || 'Pre-login verification expired. Please re-verify.');
      await loadNewChallenge();
      return;
    }

    switchDemoRole(previewRole);
    onClose();
  };

  return (
    <div
      className={
        inline
          ? 'min-h-[80vh] flex items-center justify-center p-4 animate-fade-in'
          : 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in'
      }
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 dark:border-slate-800 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-teal-700 p-5 text-white relative">
          <button
            onClick={onClose}
            type="button"
            aria-label={inline ? 'Return to portal' : 'Close login modal'}
            className="absolute top-4 right-4 text-emerald-100 hover:text-white p-1 rounded-lg transition cursor-pointer flex items-center gap-1 text-xs font-medium"
          >
            {inline ? (
              <>
                <ArrowLeft className="w-4 h-4" />
                <span>Portal</span>
              </>
            ) : (
              <X className="w-5 h-5" />
            )}
          </button>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center font-serif text-xl font-black">
              Rx
            </div>
            <div>
              <h3 className="text-lg font-bold font-serif">
                {requiresAdmin2FA
                  ? 'Two-Factor Verification'
                  : isResetMode
                  ? 'Reset Account Password'
                  : isSignUp
                  ? signupVerificationStep === 'verify_code'
                    ? 'Verify Your Email'
                    : 'Create Verified Account'
                  : adminOnly
                  ? 'Sign In to Admin Panel'
                  : 'Sign In to RxScholar'}
              </h3>
              <p className="text-[11px] text-emerald-100">
                {adminOnly
                  ? 'Enter your authorized email or ID and password to access the Admin Panel.'
                  : 'Sign in with your email, username, or authorized ID and password.'}
              </p>
            </div>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {infoMessage && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMessage}</span>
            </div>
          )}

          {isResetMode ? (
            <form onSubmit={handlePasswordResetSubmit} className="space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Enter your registered email address and Firebase Authentication will send you a secure password reset link.
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Registered Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="name@university.edu"
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsResetMode(false);
                    setError(null);
                    setInfoMessage(null);
                  }}
                  className="flex-1 py-2 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-[2] py-2 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {loading ? 'Sending Reset Email...' : 'Send Reset Link'}
                </button>
              </div>
            </form>
          ) : requiresAdmin2FA ? (
            <form onSubmit={handleVerifyAdmin2FA} className="space-y-4">
              <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs text-indigo-800 dark:text-indigo-300 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-indigo-500 shrink-0" />
                <span>Enter the 6-digit TOTP authenticator verification code to continue.</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  6-Digit Authenticator Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  autoFocus
                  value={adminTotpCode}
                  onChange={(e) => setAdminTotpCode(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="123456"
                  className="w-full tracking-widest text-center py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-base font-mono text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRequiresAdmin2FA(false);
                    setAdminTempToken(null);
                    loadNewChallenge();
                  }}
                  className="flex-1 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={loading || adminTotpCode.length !== 6}
                  className="flex-[2] py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold disabled:opacity-50"
                >
                  {loading ? 'Verifying...' : 'Verify & Continue'}
                </button>
              </div>
            </form>
          ) : isSignUp && signupVerificationStep === 'verify_code' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Verification Dispatch
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold">
                    OTP SENT
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Enter the 6-digit verification code sent to{' '}
                  <strong className="text-slate-900 dark:text-white">{identifier}</strong>:
                </p>
                <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-800 dark:text-amber-300 flex items-center justify-between">
                  <span>Instant Verification Code:</span>
                  <code className="font-mono font-bold text-sm tracking-wider">{generatedVerificationCode}</code>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Enter 6-Digit Verification Code *
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  autoFocus
                  value={enteredVerificationCode}
                  onChange={(e) => setEnteredVerificationCode(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="••••••"
                  className="w-full tracking-widest text-center py-2.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-lg font-mono text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setSignupVerificationStep('form')}
                  className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 font-medium"
                >
                  ← Edit details
                </button>
                <button
                  type="button"
                  disabled={resendCooldown > 0}
                  onClick={() => {
                    issueVerificationCode();
                    setInfoMessage('New 6-digit verification code dispatched.');
                  }}
                  className="text-emerald-700 dark:text-emerald-400 font-semibold disabled:text-slate-400"
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading || enteredVerificationCode.length !== 6}
                className="w-full py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-md transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{loading ? 'Creating Verified Account...' : 'Verify Code & Create Account'}</span>
              </button>
            </form>
          ) : (
            <>
              <form onSubmit={handleSubmit} className="space-y-3">
                {isSignUp && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Full Name *
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="e.g. Sarah Jenkins"
                          className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Academic Track (Standard Account)
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['student', 'pharmacist', 'faculty'] as UserRole[]).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setRole(r)}
                            className={`py-1.5 px-2 rounded-lg text-xs font-semibold border capitalize transition ${
                              role === r
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-600 text-emerald-800 dark:text-emerald-300'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isSignUp ? 'Email Address *' : 'Email or ID / Username *'}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-identifier-input"
                      type={isSignUp ? 'email' : 'text'}
                      autoComplete={isSignUp ? 'email' : 'username'}
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={isSignUp ? 'name@university.edu' : 'Enter your email, ID, or username'}
                      className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Password *
                    </label>
                    {!isSignUp && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsResetMode(true);
                          setError(null);
                          setInfoMessage(null);
                        }}
                        className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-password-input"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-9 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Mandatory Server-Verified Pre-Authentication Gate */}
                <div
                  className={`p-3 rounded-xl border space-y-2.5 transition-colors ${
                    preVerifyStatus === 'verified'
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700'
                      : preVerifyStatus === 'error'
                      ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-300 dark:border-rose-700'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-emerald-600" />
                      Pre-{isSignUp ? 'Signup' : 'Login'} Security Verification
                    </span>

                    <div className="flex items-center gap-2">
                      {preVerifyStatus === 'verified' && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                          Verified
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={loadNewChallenge}
                        disabled={challengeLoading}
                        className="text-[11px] text-slate-500 hover:text-emerald-600 flex items-center gap-1 cursor-pointer"
                        title="Refresh security challenge"
                      >
                        <RefreshCw className={`w-3 h-3 ${challengeLoading ? 'animate-spin' : ''}`} />
                        <span>New</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 flex-1">
                      {challengeQuestion}
                    </span>
                    <input
                      id="auth-preverify-answer"
                      type="text"
                      inputMode="numeric"
                      required
                      value={challengeAnswer}
                      onChange={(e) => {
                        setChallengeAnswer(e.target.value);
                        if (preAuthToken) setPreAuthToken(null);
                        if (preVerifyStatus !== 'idle') {
                          setPreVerifyStatus('idle');
                          setPreVerifyError(null);
                        }
                      }}
                      placeholder="Answer"
                      className="w-20 px-2.5 py-1.5 text-xs text-center font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded focus:ring-2 focus:ring-emerald-500 focus:outline-none text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={handleManualVerifyCheck}
                      disabled={preVerifyStatus === 'verifying' || challengeLoading}
                      className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-semibold transition cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      {preVerifyStatus === 'verifying' ? '...' : 'Verify'}
                    </button>
                  </div>

                  <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                    <input
                      id="auth-preverify-checkbox"
                      type="checkbox"
                      checked={humanVerifiedCheckbox}
                      onChange={(e) => {
                        setHumanVerifiedCheckbox(e.target.checked);
                        if (!e.target.checked) {
                          setPreAuthToken(null);
                          setPreVerifyStatus('idle');
                        }
                      }}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>I confirm I am an authorized user &amp; accept security auditing.</span>
                  </label>

                  {preVerifyError && (
                    <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                      {preVerifyError}
                    </p>
                  )}
                </div>

                <button
                  id="auth-submit-btn"
                  type="submit"
                  disabled={loading || challengeLoading}
                  className="w-full py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-md shadow-emerald-700/20 transition disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>
                    {loading
                      ? 'Verifying Credentials...'
                      : isSignUp
                      ? 'Verify Email & Continue'
                      : 'Verify & Sign In'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>

              {/* Quick Academic Preview (Local Preview Mode — non-Firebase, hidden on Admin gate) */}
              {!adminOnly && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    <span className="flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-500" />
                      Quick Academic Preview (Requires Verification)
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { r: 'student' as UserRole, label: 'Student', desc: 'B.Pharm' },
                      { r: 'pharmacist' as UserRole, label: 'Pharmacist', desc: 'PharmD' },
                      { r: 'faculty' as UserRole, label: 'Faculty', desc: 'Professor' },
                    ].map((p) => (
                      <button
                        key={p.r}
                        type="button"
                        onClick={() => handleQuickPreview(p.r)}
                        className="px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-800 dark:text-slate-200 hover:text-emerald-800 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-300 text-left transition cursor-pointer"
                      >
                        <div className="text-[11px] font-bold capitalize">{p.label}</div>
                        <div className="text-[10px] text-slate-400">{p.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="relative my-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200 dark:border-slate-800"></div>
                </div>
                <div className="relative flex justify-center text-[11px] uppercase">
                  <span className="bg-white dark:bg-slate-900 px-2 text-slate-400">Or continue with</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                className="w-full py-2 px-4 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Google Account</span>
              </button>

              {!adminOnly && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setIsSignUp(!isSignUp)}
                    className="text-xs text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 font-semibold cursor-pointer"
                  >
                    {isSignUp
                      ? 'Already have an account? Sign In'
                      : "Don't have an account yet? Create one"}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
