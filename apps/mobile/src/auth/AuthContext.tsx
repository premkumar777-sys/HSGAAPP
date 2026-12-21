import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { OfflineError } from '@/lib/network';
import { AuthSession, MobileAuthState, PasswordSignInPayload, TwoStepSetUp } from '@/services/types';
import { userService } from '@/services/userService';

type TwoStepMode = 'verify' | 'set_up';

interface AuthContextValue {
  session: AuthSession | null;
  /** Password accepted, but a code from the authenticator app is still needed. */
  twoStep: TwoStepMode | null;
  /** True until the session stored on the device (if any) has been checked. */
  initialising: boolean;
  /** Why the last session ended on its own, shown on the sign-in screen. */
  signedOutReason: string | null;
  signIn: (payload: PasswordSignInPayload) => Promise<void>;
  verifyTwoStep: (code: string) => Promise<void>;
  startTwoStepSetUp: () => Promise<TwoStepSetUp>;
  confirmTwoStepSetUp: (factorId: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
  signOutEverywhere: () => Promise<void>;
  changePassword: (newPassword: string) => Promise<void>;
  /** UI convenience only. The database (RLS) enforces access. */
  can: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// When the app was last in use. Kept on the device so a closed app counts too.
const LAST_ACTIVE_KEY = 'hsga.lastActive';
const markActive = () => AsyncStorage.setItem(LAST_ACTIVE_KEY, String(Date.now())).catch(() => undefined);
const idleFor = async (minutes: number) => {
  const last = Number(await AsyncStorage.getItem(LAST_ACTIVE_KEY).catch(() => null)) || 0;
  return last > 0 && Date.now() - last > minutes * 60_000;
};
const idleMessage = (minutes: number) => {
  const text =
    minutes % 1440 === 0
      ? `${minutes / 1440} day${minutes === 1440 ? '' : 's'}`
      : minutes % 60 === 0
        ? `${minutes / 60} hour${minutes === 60 ? '' : 's'}`
        : `${minutes} minutes`;
  return `You were signed out because the app was not used for ${text}. Please sign in again.`;
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [twoStep, setTwoStep] = useState<TwoStepMode | null>(null);
  const [initialising, setInitialising] = useState(true);
  const [signedOutReason, setSignedOutReason] = useState<string | null>(null);

  const apply = useCallback((state: MobileAuthState | null) => {
    setSession(state?.kind === 'signed_in' ? state.session : null);
    setTwoStep(state?.kind === 'two_step' ? state.mode : null);
  }, []);

  useEffect(() => {
    let active = true;
    userService
      .restoreSession()
      .then(async (restored) => {
        if (restored?.kind === 'signed_in' && (await idleFor(restored.session.idleMinutes))) {
          await userService.logout();
          if (active) setSignedOutReason(idleMessage(restored.session.idleMinutes));
          return null;
        }
        if (restored?.kind === 'signed_in') void markActive();
        return restored;
      })
      .then((restored) => {
        if (active) apply(restored);
      })
      .catch((err: unknown) => {
        // Offline at launch with no account saved on the phone: show sign-in
        // rather than a broken home screen.
        if (active) {
          if (err instanceof OfflineError) setSignedOutReason('No signal. Connect to the internet to sign in.');
          apply(null);
        }
      })
      .finally(() => {
        if (active) setInitialising(false);
      });
    const unsubscribe = userService.onSignedOut(() => {
      if (active) apply(null);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [apply]);

  // Opened without signal: load the account again once the signal returns,
  // checked every 30 seconds and whenever the app comes back to the front.
  const offline = session?.offline ?? false;
  useEffect(() => {
    if (!offline) return;
    let stopped = false;
    const tryOnline = () => {
      userService
        .restoreSession()
        .then((restored) => {
          if (stopped || (restored?.kind === 'signed_in' && restored.session.offline)) return;
          apply(restored);
        })
        .catch(() => undefined);
    };
    const timer = setInterval(tryOnline, 30_000);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') tryOnline();
    });
    return () => {
      stopped = true;
      clearInterval(timer);
      subscription.remove();
    };
  }, [offline, apply]);

  // Coming back to the app after too long signs out; leaving it records the time.
  const idleMinutes = session?.idleMinutes;
  useEffect(() => {
    if (!idleMinutes) return;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        void idleFor(idleMinutes).then(async (idle) => {
          if (idle) {
            setSignedOutReason(idleMessage(idleMinutes));
            await userService.logout().catch(() => undefined);
            apply(null);
          } else {
            void markActive();
          }
        });
      } else {
        void markActive();
      }
    });
    return () => subscription.remove();
  }, [idleMinutes, apply]);

  const finish = useCallback(async () => {
    void markActive();
    setSession(await userService.finishSignIn());
    setTwoStep(null);
  }, []);

  const signIn = useCallback(
    async (payload: PasswordSignInPayload) => {
      setSignedOutReason(null);
      const state = await userService.signInWithPassword(payload);
      void markActive();
      apply(state);
    },
    [apply],
  );

  const verifyTwoStep = useCallback(
    async (code: string) => {
      await userService.verifyTwoStep(code);
      await finish();
    },
    [finish],
  );

  const startTwoStepSetUp = useCallback(() => userService.startTwoStepSetUp(), []);

  const confirmTwoStepSetUp = useCallback(
    async (factorId: string, code: string) => {
      await userService.confirmTwoStepSetUp(factorId, code);
      await finish();
    },
    [finish],
  );

  const signOut = useCallback(async () => {
    try {
      await userService.logout();
    } finally {
      apply(null);
    }
  }, [apply]);

  const signOutEverywhere = useCallback(async () => {
    await userService.logoutEverywhere();
    apply(null);
  }, [apply]);

  const changePassword = useCallback(async (newPassword: string) => {
    setSession(await userService.changePassword(newPassword));
  }, []);

  const can = useCallback((permission: string) => session?.permissions.includes(permission) ?? false, [session]);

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

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
