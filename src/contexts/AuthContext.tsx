import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, isFirebaseConfigured, testConnection } from '../firebase/config';
import {
  checkIsAdminUser,
  fetchOrCreateUserProfile,
  updateOwnUserProfile,
} from '../services/firestoreService';
import type { UserProfile } from '../types/rental';

interface AuthContextValue {
  authReady: boolean;
  firebaseReady: boolean;
  connectionOk: boolean;
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (fullName: string, email: string, password: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  saveProfileDetails: (updates: { fullName: string; phone: string; address: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [connectionOk, setConnectionOk] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const syncUserRecord = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setProfile(null);
      setIsAdmin(false);
      return;
    }
    if (!firebaseUser.emailVerified) {
      setProfile(null);
      setIsAdmin(false);
      return;
    }
    try {
      const [userProf, adminFlag] = await Promise.all([
        fetchOrCreateUserProfile(
          firebaseUser.uid,
          firebaseUser.email || '',
          firebaseUser.displayName
        ),
        checkIsAdminUser(firebaseUser.uid, firebaseUser.email),
      ]);
      setProfile(userProf);
      setIsAdmin(adminFlag);
    } catch (err) {
      console.error('Error syncing user profile:', err);
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      setConnectionOk(false);
      return;
    }

    testConnection().then((ok) => setConnectionOk(ok));

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      await syncUserRecord(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, [syncUserRecord]);

  const signInWithGoogle = useCallback(async () => {
    if (!auth) throw new Error('Firebase Auth is not configured.');
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(auth, provider);
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase Auth is not configured.');
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const registerWithEmail = useCallback(
    async (fullName: string, email: string, password: string) => {
      if (!auth) throw new Error('Firebase Auth is not configured.');
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (cred.user) {
        await updateProfile(cred.user, { displayName: fullName.trim() });
        await sendEmailVerification(cred.user);
      }
    },
    []
  );

  const resendVerification = useCallback(async () => {
    if (!auth?.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const logout = useCallback(async () => {
    if (!auth) return;
    await signOut(auth);
    setProfile(null);
    setIsAdmin(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (auth?.currentUser) {
      await auth.currentUser.reload();
      setUser(auth.currentUser);
      await syncUserRecord(auth.currentUser);
    }
  }, [syncUserRecord]);

  const saveProfileDetails = useCallback(
    async (updates: { fullName: string; phone: string; address: string }) => {
      if (!user) throw new Error('Not authenticated.');
      await updateOwnUserProfile(user.uid, updates);
      await syncUserRecord(user);
    },
    [user, syncUserRecord]
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseReady: isFirebaseConfigured,
        connectionOk,
        user,
        profile,
        isAdmin,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        resendVerification,
        logout,
        refreshProfile,
        saveProfileDetails,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
