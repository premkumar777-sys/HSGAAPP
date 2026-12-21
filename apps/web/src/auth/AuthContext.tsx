import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { openedFromRecoveryLink } from '@/lib/supabase';
import { authService } from '@/services/authService';
import type { AdminSession, AuthState, PermissionCode, SignInPayload, TwoStepSetUp } from '@/services/types';

type TwoStepMode = 'verify' | 'set_up';

interface AuthContextValue {
  session: AdminSession | null;
  /** Password accepted, but a code from the authenticator app is still needed. */
  twoStep: TwoStepMode | null;
  /** True until the stored session (if any) has been checked. */
  initialising: boolean;
  /** Why the last session ended on its own, shown on the sign-in page. */
  signedOutReason: string | null;
  signIn: (payload: SignInPayload) => Promise<void>;
  /** Finishes a sign-in that is waiting for a code. */
  verifyTwoStep: (code: string) => Promise<void>;
  startTwoStepSetUp: () => Promise<TwoStepSetUp>;
  /** Confirms a set-up: finishes a waiting sign-in, or updates the signed-in account. */
  confirmTwoStepSetUp: (factorId: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
  signOutEverywhere: () => Promise<void>;
  changePassword: (newPassword: string) => Promise<void>;
  /** UI convenience only. The server (RLS) is what actually enforces access. */
  can: (permission: PermissionCode) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Last activity, shared by all tabs, so an open tab keeps the others alive.
const ACTIVITY_KEY = 'hsga.lastActivity';
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'mousemove'] as const;

const lastActivity = () => Number(localStorage.getItem(ACTIVITY_KEY)) || 0;
const markActivity = () => localStorage.setItem(ACTIVITY_KEY, String(Date.now()));
const idleFor = (minutes: number) => {
  const last = lastActivity();
  return last > 0 && Date.now() - last > minutes * 60_000;
};
const idleMessage = (minutes: number) =>
  `You were signed out after ${minutes >= 60 && minutes % 60 === 0 ? `${minutes / 60} hour${minutes === 60 ? '' : 's'}` : `${minutes} minutes`} without activity.`;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AdminSession | null>(null);
  const [twoStep, setTwoStep] = useState<TwoStepMode | null>(null);
  const [initialising, setInitialising] = useState(true);
  const [signedOutReason, setSignedOutReason] = useState<string | null>(null);

  const apply = useCallback((state: AuthState | null) => {
    setSession(state?.kind === 'signed_in' ? state.session : null);
    setTwoStep(state?.kind === 'two_step' ? state.mode : null);
  }, []);

  useEffect(() => {
    let active = true;
    // A reset link signs in a long-idle account: don't sign it out before the new password is set.
    if (openedFromRecoveryLink) markActivity();
    authService
      .getState()
      .then(async (restored) => {
        // Left signed in (tab closed) for longer than the idle time.
        if (restored?.kind === 'signed_in' && idleFor(restored.session.user.idleMinutes)) {
          await authService.signOut();
          if (active) setSignedOutReason(idleMessage(restored.session.user.idleMinutes));
          return null;
        }
        return restored;
      })
      .then((restored) => {
        if (active) apply(restored);
      })
      .catch(() => {
        if (active) apply(null);
      })
      .finally(() => {
        if (active) setInitialising(false);
      });
    // Session ended elsewhere: expired refresh token, sign-out in another tab.
    const unsubscribe = authService.onSignedOut(() => {
      if (active) apply(null);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [apply]);

  // Sign out after the organisation's idle time without activity.
  const idleMinutes = session?.user.idleMinutes;
  useEffect(() => {
    if (!idleMinutes) return;
    let lastWrite = 0;
    const onActivity = () => {
      // At most one write every 15 seconds.
      if (Date.now() - lastWrite > 15_000) {
        lastWrite = Date.now();
        markActivity();
      }
    };
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    const timer = window.setInterval(() => {
      if (idleFor(idleMinutes)) {
        window.clearInterval(timer);
        setSignedOutReason(idleMessage(idleMinutes));
        void authService.signOut().finally(() => apply(null));
      }
    }, 30_000);
    return () => {
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, onActivity));
      window.clearInterval(timer);
    };
  }, [idleMinutes, apply]);

  const finish = useCallback(async () => {
    markActivity();
    setSession(await authService.finishSignIn());
    setTwoStep(null);
  }, []);

  const signIn = useCallback(
    async (payload: SignInPayload) => {
      setSignedOutReason(null);
      const state = await authService.signIn(payload);
      markActivity();
      apply(state);
    },
    [apply],
  );

  const verifyTwoStep = useCallback(
    async (code: string) => {
      await authService.verifyTwoStep(code);
      await finish();
    },
    [finish],
  );

  const startTwoStepSetUp = useCallback(() => authService.startTwoStepSetUp(), []);

  const confirmTwoStepSetUp = useCallback(
    async (factorId: string, code: string) => {
      await authService.confirmTwoStepSetUp(factorId, code);
      if (twoStep) {
        await finish();
      } else {
        // Set up from Account security while signed in.
        apply(await authService.getState());
      }
    },
    [twoStep, finish, apply],
  );

  const signOut = useCallback(async () => {
    await authService.signOut();
    apply(null);
  }, [apply]);

  const signOutEverywhere = useCallback(async () => {
    await authService.signOutEverywhere();
    apply(null);
  }, [apply]);

  const changePassword = useCallback(
    async (newPassword: string) => {
      await authService.changePassword(newPassword);
      apply(await authService.getState());
    },
    [apply],
  );

  const can = useCallback(
    (permission: PermissionCode) => session?.user.permissions.includes(permission) ?? false,
    [session],
  );

  const value = useMemo(
    () => ({
      session,
      twoStep,
      initialising,
      signedOutReason,
      signIn,
      verifyTwoStep,
      startTwoStepSetUp,
      confirmTwoStepSetUp,
      signOut,
      signOutEverywhere,
      changePassword,
      can,
    }),
    [
      session,
      twoStep,
      initialising,
      signedOutReason,
      signIn,
      verifyTwoStep,
      startTwoStepSetUp,
      confirmTwoStepSetUp,
      signOut,
      signOutEverywhere,
      changePassword,
      can,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
