import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut as fbSignOut,
  signInWithPopup,
  onAuthStateChanged,
  User as FirebaseUser,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase/config';
import { firebaseCloudFunctions } from '../firebase/cloudFunctionsClient';
import { UserProfile, UserRole, BookmarkItem } from '../types';
import type { AdminCustomClaims } from '../types/firebasePhase1';
import { DbService } from '../services/dbService';

interface AuthContextType {
  user: UserProfile | null;
  firebaseUser: FirebaseUser | null;
  customClaims: AdminCustomClaims;
  authError: string | null;
  clearAuthError: () => void;
  loading: boolean;
  loginWithEmail: (email: string, pass: string, preAuthToken?: string) => Promise<void>;
  signupWithEmail: (
    email: string,
    pass: string,
    name: string,
    role: UserRole,
    preAuthToken?: string
  ) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshIdToken: () => Promise<AdminCustomClaims>;
  switchDemoRole: (role: UserRole) => void;
  updateUserProfileData: (data: Partial<UserProfile>) => Promise<void>;
  bookmarks: BookmarkItem[];
  toggleBookmark: (item: {
    id?: string;
    userId?: string;
    itemType: BookmarkItem['itemType'];
    itemId: string;
    itemTitle: string;
    itemSubject?: string;
    savedAt?: string;
  }) => Promise<boolean>;
  removeBookmark: (itemId: string) => Promise<void>;
  clearAllBookmarks: () => Promise<void>;
  reorderBookmarks: (newBookmarks: BookmarkItem[]) => Promise<void>;
  isBookmarked: (itemId: string) => boolean;
  recordMCQResult: (isCorrect: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DEMO_USERS: Record<UserRole, UserProfile> = {
  student: {
    uid: 'demo-student-1',
    email: 'alex.student@rxscholar.edu',
    displayName: 'Alex Chen',
    role: 'student',
    institution: 'University of Pharmacy & Health Sciences',
    specialization: 'B.Pharm (3rd Year)',
    yearOfStudy: '3rd Year',
    bio: 'Aspiring clinical pharmacist preparing for GPAT & NAPLEX licensing exams.',
    savedItemIds: ['note-001', 'mcq-001', 'drug-001'],
    createdAt: new Date().toISOString(),
    mcqsCompletedCount: 42,
    mcqsCorrectCount: 36,
    reputationPoints: 120,
  },
  pharmacist: {
    uid: 'demo-pharmacist-1',
    email: 'dr.marcus@rxscholar.org',
    displayName: 'Marcus Thorne, PharmD',
    role: 'pharmacist',
    institution: 'Metropolitan Medical Center',
    specialization: 'Infectious Diseases & TDM Specialist',
    yearOfStudy: 'Practicing Specialist',
    bio: 'Board-Certified Pharmacotherapy Specialist (BCPS) with focus on antimicrobial stewardship.',
    savedItemIds: ['note-002', 'drug-003'],
    createdAt: new Date().toISOString(),
    mcqsCompletedCount: 110,
    mcqsCorrectCount: 104,
    reputationPoints: 480,
    status: 'active',
  },
  contributor: {
    uid: 'demo-contributor-1',
    email: 'elena.contributor@rxscholar.org',
    displayName: 'Elena Rostova, M.Pharm',
    role: 'contributor',
    institution: 'National Institute of Pharmaceutical Education and Research',
    specialization: 'Pharmaceutical Chemistry & Drug Synthesis',
    yearOfStudy: 'PhD Scholar / Author',
    bio: 'Active research contributor and author of medicinal chemistry synthesis pathways.',
    savedItemIds: ['note-001', 'note-003'],
    createdAt: new Date().toISOString(),
    mcqsCompletedCount: 65,
    mcqsCorrectCount: 61,
    reputationPoints: 420,
    status: 'active',
  },
  faculty: {
    uid: 'demo-faculty-1',
    email: 'prof.vance@cambridge.edu',
    displayName: 'Prof. Alistair Vance, Ph.D.',
    role: 'faculty',
    institution: 'Cambridge Institute of Pharmaceutical Sciences',
    specialization: 'Department Chair of Pharmaceutics',
    yearOfStudy: 'Faculty',
    bio: '30+ years in drug delivery systems and BCS biopharmaceutics research.',
    savedItemIds: ['note-001', 'note-003'],
    createdAt: new Date().toISOString(),
    mcqsCompletedCount: 80,
    mcqsCorrectCount: 79,
    reputationPoints: 890,
  },
  'sub-admin': {
    uid: 'demo-subadmin-1',
    email: 'subadmin@rxscholar.edu',
    displayName: 'Delegated Sub-Admin',
    role: 'sub-admin',
    institution: 'RxScholar Editorial Moderation Unit',
    specialization: 'Curriculum & Content Review',
    yearOfStudy: 'Staff',
    bio: 'Assigned to review curriculum submissions, reports, and delegated editorial tasks.',
    savedItemIds: [],
    createdAt: new Date().toISOString(),
    mcqsCompletedCount: 25,
    mcqsCorrectCount: 24,
    reputationPoints: 650,
  },
  admin: {
    uid: 'demo-admin-1',
    email: 'admin@rxscholar.com',
    displayName: 'Chief Administrator (RxScholar)',
    role: 'admin',
    institution: 'RxScholar Global Editorial Board',
    specialization: 'System Administration & Content Governance',
    yearOfStudy: 'System',
    bio: 'Platform management, faculty peer-review verification, and curriculum oversight.',
    savedItemIds: [],
    createdAt: new Date().toISOString(),
    mcqsCompletedCount: 15,
    mcqsCorrectCount: 15,
    reputationPoints: 1500,
  },
  super_admin: {
    uid: 'demo-superadmin-1',
    email: 'master@rxscholar.edu',
    displayName: 'Master Super Administrator',
    role: 'super_admin',
    institution: 'RxScholar Executive Security Directorate',
    specialization: 'Complete Autonomous System Governance',
    yearOfStudy: 'Directorate',
    bio: 'Master governance console with full access to 3D simulation, AI engine, payments, and security.',
    savedItemIds: [],
    createdAt: new Date().toISOString(),
    mcqsCompletedCount: 50,
    mcqsCorrectCount: 50,
    reputationPoints: 9999,
  },
};

export function mapFirebaseAuthError(err: unknown): string {
  const code = (err as any)?.code || '';
  const msg = (err as any)?.message || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email address or password. Please check your credentials.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Please sign in or reset your password.';
    case 'auth/weak-password':
      return 'Password is too weak. Please choose at least 6 characters (10+ recommended for staff).';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled by an administrator.';
    case 'auth/too-many-requests':
      return 'Too many authentication attempts. Please wait a few minutes before trying again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing authentication.';
    case 'auth/network-request-failed':
      return 'Network error communicating with Firebase Authentication.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet in Firebase Console Authentication settings.';
    default:
      return msg ? msg.replace(/^Firebase:\s*/i, '') : 'Authentication failed.';
  }
}

function buildUserProfileFromDoc(uid: string, raw: Record<string, any>): UserProfile {
  const accountStatus = raw.accountStatus || raw.status || 'active';
  const rawRole = raw.role || 'student';
  const normalizedRole: UserRole =
    rawRole === 'user'
      ? ((raw.specialization === 'Practicing Pharmacist'
          ? 'pharmacist'
          : raw.specialization === 'Faculty'
          ? 'faculty'
          : 'student') as UserRole)
      : (rawRole as UserRole);

  const createdStr =
    raw.createdAt?.toDate ? raw.createdAt.toDate().toISOString() : raw.createdAt || new Date().toISOString();

  return {
    uid,
    email: raw.email || '',
    displayName: raw.displayName || 'Pharmacy Scholar',
    role: normalizedRole,
    avatarUrl: raw.photoURL || raw.avatarUrl || undefined,
    institution: raw.institution || 'Pharmacy Academy',
    specialization: raw.specialization || undefined,
    yearOfStudy: raw.yearOfStudy || undefined,
    bio: raw.bio || undefined,
    savedItemIds: Array.isArray(raw.savedItemIds) ? raw.savedItemIds : [],
    createdAt: createdStr,
    lastActiveAt:
      raw.lastLoginAt?.toDate ? raw.lastLoginAt.toDate().toISOString() : raw.lastActiveAt || undefined,
    mcqsCompletedCount: Number(raw.mcqsCompletedCount || 0),
    mcqsCorrectCount: Number(raw.mcqsCorrectCount || 0),
    reputationPoints: Number(raw.reputationPoints || 50),
    status: accountStatus === 'suspended' || accountStatus === 'disabled' ? 'suspended' : 'active',
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [customClaims, setCustomClaims] = useState<AdminCustomClaims>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem('rxscholar_active_user');
      return saved ? JSON.parse(saved) : DEMO_USERS.student;
    } catch {
      return DEMO_USERS.student;
    }
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  useEffect(() => {
    if (user) {
      DbService.getBookmarks(user.uid).then((bms) => {
        setBookmarks(bms);
      });
    } else {
      setBookmarks([]);
    }
  }, [user?.uid]);

  const refreshIdToken = useCallback(async (): Promise<AdminCustomClaims> => {
    if (!auth.currentUser) {
      setCustomClaims({});
      return {};
    }
    const tokenRes = await auth.currentUser.getIdTokenResult(true);
    const claims: AdminCustomClaims = {
      admin: tokenRes.claims?.admin === true,
      superAdmin: tokenRes.claims?.superAdmin === true,
    };
    setCustomClaims(claims);
    return claims;
  }, []);

  const syncOrCreateUserProfile = useCallback(async (fbUser: FirebaseUser, preferredTrack?: UserRole) => {
    const userDocRef = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(userDocRef);

    if (snap.exists()) {
      const raw = snap.data() as Record<string, any>;
      const status = raw.accountStatus || raw.status || 'active';
      if (status === 'suspended' || status === 'disabled' || status === 'banned') {
        await fbSignOut(auth);
        const blockedMsg = `Your account is currently ${status}. Please contact RxScholar support.`;
        setAuthError(blockedMsg);
        setUser(null);
        localStorage.removeItem('rxscholar_active_user');
        throw new Error(blockedMsg);
      }

      await updateDoc(userDocRef, {
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => {});

      const profile = buildUserProfileFromDoc(fbUser.uid, raw);
      setUser(profile);
      localStorage.setItem('rxscholar_active_user', JSON.stringify(profile));
      return profile;
    }

    // Strict lowest-privilege creation: role is ALWAYS 'user', membership is ALWAYS 'free'
    const academicSpecialization =
      preferredTrack === 'pharmacist'
        ? 'Practicing Pharmacist'
        : preferredTrack === 'faculty'
        ? 'Faculty'
        : 'Pharmacy Student';

    const newFirestoreDoc = {
      uid: fbUser.uid,
      displayName: fbUser.displayName || 'Pharmacy Scholar',
      email: fbUser.email || '',
      photoURL: fbUser.photoURL || null,
      role: 'user',
      accountStatus: 'active',
      membership: {
        planId: 'free',
        planName: 'Free',
        status: 'active',
        expiresAt: null,
      },
      preferences: {
        theme: 'system',
        emailNotifications: true,
        defaultCourse: 'B.Pharm',
        offlineSyncEnabled: true,
      },
      institution: 'Pharmacy Academy',
      specialization: academicSpecialization,
      savedItemIds: [],
      mcqsCompletedCount: 0,
      mcqsCorrectCount: 0,
      reputationPoints: 50,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    };

    await setDoc(userDocRef, newFirestoreDoc);
    const profile = buildUserProfileFromDoc(fbUser.uid, {
      ...newFirestoreDoc,
      createdAt: new Date().toISOString(),
    });
    setUser(profile);
    localStorage.setItem('rxscholar_active_user', JSON.stringify(profile));
    return profile;
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        try {
          const tokenRes = await fbUser.getIdTokenResult();
          setCustomClaims({
            admin: tokenRes.claims?.admin === true,
            superAdmin: tokenRes.claims?.superAdmin === true,
          });
          await syncOrCreateUserProfile(fbUser);
        } catch (err: any) {
          console.warn('Error hydrating Firebase user profile:', err);
          if (err?.message) setAuthError(err.message);
        }
      } else {
        setCustomClaims({});
      }
      setLoading(false);
    });

    DbService.initializeDatabase();
    return () => unsubscribe();
  }, [syncOrCreateUserProfile]);

  const loginWithEmail = async (email: string, pass: string, preAuthToken?: string) => {
    setAuthError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), pass);
      setFirebaseUser(cred.user);
      const tokenRes = await cred.user.getIdTokenResult(true);
      setCustomClaims({
        admin: tokenRes.claims?.admin === true,
        superAdmin: tokenRes.claims?.superAdmin === true,
      });

      await syncOrCreateUserProfile(cred.user);

      // Record login via Cloud Function (if deployed) without hiding suspended-account rejections
      try {
        await firebaseCloudFunctions.updateLastLogin();
      } catch (fnErr: any) {
        const msg = String(fnErr?.message || '');
        if (msg.toLowerCase().includes('suspended') || msg.toLowerCase().includes('disabled')) {
          await fbSignOut(auth);
          setUser(null);
          localStorage.removeItem('rxscholar_active_user');
          throw new Error(msg);
        }
      }

      if (preAuthToken) {
        await fetch('/api/auth/pre-verify/consume', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ preAuthToken }),
        }).catch(() => {});
      }
    } catch (err) {
      const friendly = mapFirebaseAuthError(err);
      setAuthError(friendly);
      throw new Error(friendly);
    }
  };

  const signupWithEmail = async (
    email: string,
    pass: string,
    name: string,
    role: UserRole,
    preAuthToken?: string
  ) => {
    setAuthError(null);
    // Check global registrationEnabled setting from Firestore if present
    try {
      const settingsSnap = await getDoc(doc(db, 'appSettings', 'global'));
      if (settingsSnap.exists() && settingsSnap.data()?.registrationEnabled === false) {
        throw new Error('New user registrations are currently paused by the administrator.');
      }
    } catch (settingsErr: any) {
      if (settingsErr?.message?.includes('paused')) {
        throw settingsErr;
      }
    }

    if (preAuthToken) {
      const consumeRes = await fetch('/api/auth/pre-verify/consume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preAuthToken }),
      }).catch(() => null);
      if (consumeRes && !consumeRes.ok) {
        const data = await consumeRes.json().catch(() => ({}));
        throw new Error(data.error || 'Pre-signup security verification expired or invalid.');
      }
    }

    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), pass);
      await updateProfile(cred.user, { displayName: name.trim() });
      setFirebaseUser(cred.user);
      await syncOrCreateUserProfile(cred.user, role);
    } catch (err) {
      const friendly = mapFirebaseAuthError(err);
      setAuthError(friendly);
      throw new Error(friendly);
    }
  };

  const resetPassword = async (email: string) => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      const friendly = mapFirebaseAuthError(err);
      setAuthError(friendly);
      throw new Error(friendly);
    }
  };

  const loginWithGoogle = async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setFirebaseUser(cred.user);
      await syncOrCreateUserProfile(cred.user);
      await firebaseCloudFunctions.updateLastLogin().catch(() => {});
    } catch (err) {
      const friendly = mapFirebaseAuthError(err);
      setAuthError(friendly);
      throw new Error(friendly);
    }
  };

  const logout = async () => {
    try {
      await fbSignOut(auth);
    } catch {
      // ignore
    }
    setFirebaseUser(null);
    setCustomClaims({});
    setUser(null);
    setAuthError(null);
    localStorage.removeItem('rxscholar_active_user');
  };

  const switchDemoRole = (role: UserRole) => {
    const demoProfile = DEMO_USERS[role];
    setUser(demoProfile);
    localStorage.setItem('rxscholar_active_user', JSON.stringify(demoProfile));
  };

  const updateUserProfileData = async (data: Partial<UserProfile>) => {
    if (!user) return;
    // Strip protected fields from client updates (role, status, membership cannot be self-modified)
    const {
      role: _ignoreRole,
      status: _ignoreStatus,
      isSuspended: _ignoreSuspended,
      uid: _ignoreUid,
      email: _ignoreEmail,
      createdAt: _ignoreCreatedAt,
      ...safePatch
    } = data;

    const updated = { ...user, ...safePatch };
    setUser(updated);
    localStorage.setItem('rxscholar_active_user', JSON.stringify(updated));
    if (firebaseUser) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          ...safePatch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Firestore profile update warning:', err);
      }
    }
  };

  const toggleBookmark = async (item: {
    id?: string;
    userId?: string;
    itemType: BookmarkItem['itemType'];
    itemId: string;
    itemTitle: string;
    itemSubject?: string;
    savedAt?: string;
  }): Promise<boolean> => {
    if (!user) return false;
    const bookmarkItem: BookmarkItem = {
      id: item.id || `bm_${user.uid}_${item.itemId}`,
      userId: item.userId || user.uid,
      itemType: item.itemType,
      itemId: item.itemId,
      itemTitle: item.itemTitle,
      itemSubject: item.itemSubject,
      savedAt: item.savedAt || new Date().toISOString(),
    };

    const added = await DbService.toggleBookmark(bookmarkItem);
    const updatedBms = await DbService.getBookmarks(user.uid);
    setBookmarks(updatedBms);
    return added;
  };

  const removeBookmark = async (itemId: string): Promise<void> => {
    if (!user) return;
    const target = bookmarks.find((b) => b.itemId === itemId || b.id === itemId);
    if (!target) return;
    await DbService.toggleBookmark(target);
    const updatedBms = await DbService.getBookmarks(user.uid);
    setBookmarks(updatedBms);
  };

  const clearAllBookmarks = async (): Promise<void> => {
    if (!user) return;
    const snapshot = [...bookmarks];
    for (const bm of snapshot) {
      await DbService.toggleBookmark(bm);
    }
    setBookmarks([]);
  };

  const isBookmarked = (itemId: string): boolean => {
    return bookmarks.some((b) => b.itemId === itemId);
  };

  const reorderBookmarks = async (newBookmarks: BookmarkItem[]) => {
    setBookmarks(newBookmarks);
    if (user) {
      await DbService.reorderBookmarks(user.uid, newBookmarks);
    }
  };

  const recordMCQResult = async (isCorrect: boolean) => {
    if (!user) return;
    const completed = (user.mcqsCompletedCount || 0) + 1;
    const correct = (user.mcqsCorrectCount || 0) + (isCorrect ? 1 : 0);
    const rep = (user.reputationPoints || 0) + (isCorrect ? 10 : 2);
    await updateUserProfileData({
      mcqsCompletedCount: completed,
      mcqsCorrectCount: correct,
      reputationPoints: rep,
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        customClaims,
        authError,
        clearAuthError,
        loading,
        loginWithEmail,
        signupWithEmail,
        resetPassword,
        loginWithGoogle,
        logout,
        refreshIdToken,
        switchDemoRole,
        updateUserProfileData,
        bookmarks,
        toggleBookmark,
        removeBookmark,
        clearAllBookmarks,
        reorderBookmarks,
        isBookmarked,
        recordMCQResult,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
