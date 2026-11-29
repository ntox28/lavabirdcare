import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { auth, googleAuthProvider } from '../lib/firebase';
import { fetchMe } from '../services/api';
import type { MeResponse, UserProfile } from '../types/birdcare';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  stats: MeResponse['stats'] | null;
  isAuthReady: boolean;
  isProfileLoading: boolean;
  isSigningIn: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  setThemeLocal: (theme: 'light' | 'dark') => void;
  theme: 'light' | 'dark';
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function applyThemeClass(theme: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('lava_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'light';
  });

  const queryClient = useQueryClient();

  useEffect(() => {
    applyThemeClass(theme);
  }, [theme]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setIsAuthReady(true);
      if (!user) {
        queryClient.removeQueries({ queryKey: ['me'] });
        queryClient.removeQueries({ queryKey: ['my-birds'] });
      }
    });
    return () => unsubscribe();
  }, [queryClient]);

  const { data: meData, isLoading: isProfileLoading } = useQuery({
    queryKey: ['me', firebaseUser?.uid],
    queryFn: fetchMe,
    enabled: Boolean(firebaseUser),
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });

  useEffect(() => {
    if (meData?.user?.preferredTheme === 'dark' || meData?.user?.preferredTheme === 'light') {
      setTheme(meData.user.preferredTheme);
      window.localStorage.setItem('lava_theme', meData.user.preferredTheme);
    }
  }, [meData?.user?.preferredTheme]);

  const setThemeLocal = (next: 'light' | 'dark') => {
    setTheme(next);
    window.localStorage.setItem('lava_theme', next);
    applyThemeClass(next);
  };

  const signInWithGoogle = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
      await queryClient.invalidateQueries({ queryKey: ['me'] });
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : 'Gagal masuk dengan akun Google.';
      setAuthError(msg);
      throw error;
    } finally {
      setIsSigningIn(false);
    }
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    queryClient.clear();
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile: meData?.user ?? null,
        stats: meData?.stats ?? null,
        isAuthReady,
        isProfileLoading,
        isSigningIn,
        authError,
        signInWithGoogle,
        signOut,
        setThemeLocal,
        theme,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
