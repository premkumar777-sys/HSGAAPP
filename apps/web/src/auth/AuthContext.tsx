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
      .finally(() => {
        if (active) setInitialising(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (payload: SignInPayload) => {
    setSession(await authService.signIn(payload));
  }, []);

  const signOut = useCallback(async () => {
    await authService.signOut();
    setSession(null);
  }, []);

  const can = useCallback(
    (permission: PermissionCode) => session?.user.permissions.includes(permission) ?? false,
    [session],
  );

  const value = useMemo(
    () => ({ session, initialising, signIn, signOut, can }),
    [session, initialising, signIn, signOut, can],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
