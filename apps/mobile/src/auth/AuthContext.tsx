import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { AuthSession, PasswordSignInPayload } from '@/services/types';
import { userService } from '@/services/userService';

interface AuthContextValue {
  session: AuthSession | null;
  /** True until the session stored on the device (if any) has been checked. */
  initialising: boolean;
  signIn: (payload: PasswordSignInPayload) => Promise<void>;
  signOut: () => Promise<void>;
  changePassword: (newPassword: string) => Promise<void>;
  /** UI convenience only. The database (RLS) enforces access. */
  can: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [initialising, setInitialising] = useState(true);

  useEffect(() => {
    let active = true;
    userService
      .restoreSession()
      .then((restored) => {
        if (active) setSession(restored);
      })
      .catch(() => {
        // Offline at launch: show sign-in rather than a broken home screen.
        if (active) setSession(null);
      })
      .finally(() => {
        if (active) setInitialising(false);
      });
    const unsubscribe = userService.onSignedOut(() => {
      if (active) setSession(null);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (payload: PasswordSignInPayload) => {
    setSession(await userService.signInWithPassword(payload));
  }, []);

  const signOut = useCallback(async () => {
    try {
      await userService.logout();
    } finally {
      setSession(null);
    }
  }, []);

  const changePassword = useCallback(async (newPassword: string) => {
    setSession(await userService.changePassword(newPassword));
  }, []);

  const can = useCallback((permission: string) => session?.permissions.includes(permission) ?? false, [session]);

  const value = useMemo(
    () => ({ session, initialising, signIn, signOut, changePassword, can }),
    [session, initialising, signIn, signOut, changePassword, can],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
