import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { authService } from '@/services/authService';
import type { AdminSession, PermissionCode, SignInPayload } from '@/services/types';

interface AuthContextValue {
  session: AdminSession | null;
  /** True until the stored session (if any) has been checked. */
  initialising: boolean;
  signIn: (payload: SignInPayload) => Promise<void>;
  signOut: () => Promise<void>;
  changePassword: (newPassword: string) => Promise<void>;
  /** UI convenience only. The server (RLS) is what actually enforces access. */
  can: (permission: PermissionCode) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AdminSession | null>(null);
  const [initialising, setInitialising] = useState(true);

  useEffect(() => {
    let active = true;
    authService
      .getSession()
      .then((restored) => {
        if (active) setSession(restored);
      })
      .catch(() => {
        if (active) setSession(null);
      })
      .finally(() => {
        if (active) setInitialising(false);
      });
    // Session ended elsewhere: expired refresh token, sign-out in another tab.
    const unsubscribe = authService.onSignedOut(() => {
      if (active) setSession(null);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (payload: SignInPayload) => {
    setSession(await authService.signIn(payload));
  }, []);

  const signOut = useCallback(async () => {
    await authService.signOut();
    setSession(null);
  }, []);

  const changePassword = useCallback(async (newPassword: string) => {
    await authService.changePassword(newPassword);
    setSession(await authService.getSession());
  }, []);

  const can = useCallback(
    (permission: PermissionCode) => session?.user.permissions.includes(permission) ?? false,
    [session],
  );

  const value = useMemo(
    () => ({ session, initialising, signIn, signOut, changePassword, can }),
    [session, initialising, signIn, signOut, changePassword, can],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
