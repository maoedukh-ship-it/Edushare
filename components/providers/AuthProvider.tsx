'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { RoleCode } from '@/src/lib/rbac';
import { signInWithGooglePopup, signOutFirebase } from '@/src/lib/firebase';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  preferredLocale: 'km' | 'en';
  accountStatus: 'active' | 'suspended';
  emailVerified: boolean;
  organization: string | null;
  jobTitle: string | null;
  bio: string | null;
  avatarUrl: string | null;
  roles: RoleCode[];
  primaryRole: RoleCode;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  apiFetch: (input: string, init?: RequestInit) => Promise<Response>;
  refreshUser: () => Promise<AuthUser | null>;
  signInWithEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string; code?: string; user?: AuthUser }>;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string; user?: AuthUser }>;
  signOut: () => Promise<void>;
  setAuthenticatedSession: (user: AuthUser, token?: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  // Keep Bearer token strictly in memory (never localStorage or sessionStorage)
  const tokenRef = useRef<string | null>(null);

  const apiFetch = useCallback(async (input: string, init: RequestInit = {}): Promise<Response> => {
    const headers = new Headers(init.headers);
    headers.set('X-Requested-With', 'EduShare');
    if (tokenRef.current && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${tokenRef.current}`);
    }
    if (typeof init.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(input, {
      ...init,
      headers,
      credentials: 'include',
    });
  }, []);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const res = await apiFetch('/api/auth/me');
      if (!res.ok) {
        setUser(null);
        return null;
      }
      const data = (await res.json()) as { user: AuthUser };
      setUser(data.user);
      return data.user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const setAuthenticatedSession = useCallback((nextUser: AuthUser, token?: string) => {
    if (token) tokenRef.current = token;
    setUser(nextUser);
    setLoading(false);
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      try {
        const res = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        const data = (await res.json()) as {
          user?: AuthUser;
          token?: string;
          error?: string;
          code?: string;
        };
        if (!res.ok || !data.user) {
          return { ok: false, error: data.error || 'Sign in failed.', code: data.code };
        }
        if (data.token) tokenRef.current = data.token;
        setUser(data.user);
        return { ok: true, user: data.user };
      } catch {
        return { ok: false, error: 'Network error while signing in.' };
      }
    },
    [apiFetch],
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      const credential = await signInWithGooglePopup();
      const idToken = await credential.user.getIdToken();
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'X-Requested-With': 'EduShare',
        },
        credentials: 'include',
      });
      const data = (await res.json()) as {
        user?: AuthUser;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.user) {
        return { ok: false, error: data.error || 'Google authentication failed.' };
      }
      if (data.token) tokenRef.current = data.token;
      setUser(data.user);
      return { ok: true, user: data.user };
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message.includes('popup-closed')
          ? 'Google sign-in popup was closed before completion.'
          : 'Unable to sign in with Google right now.';
      return { ok: false, error: msg };
    }
  }, []);

  const signOut = useCallback(async () => {
    tokenRef.current = null;
    setUser(null);
    await Promise.allSettled([
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'X-Requested-With': 'EduShare' },
        credentials: 'include',
      }),
      signOutFirebase(),
    ]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        apiFetch,
        refreshUser,
        signInWithEmail,
        signInWithGoogle,
        signOut,
        setAuthenticatedSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
