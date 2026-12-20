import { supabase } from '@/lib/supabase';

import type { AdminSession, AuthState, PermissionCode, ScopeLevel, SignInPayload, TwoStepSetUp } from './types';

export interface IAuthService {
  signIn(payload: SignInPayload): Promise<AuthState>;
  signOut(): Promise<void>;
  /** Revokes every session of this account, on all devices. */
  signOutEverywhere(): Promise<void>;
  /** Session restored from a previous visit (possibly still waiting for a code), or null. */
  getState(): Promise<AuthState | null>;
  /** After the code: loads the account and records the sign-in. */
  finishSignIn(): Promise<AdminSession>;
  /** Checks a code from the authenticator app; the session then counts as two-step. */
  verifyTwoStep(code: string): Promise<void>;
  /** Starts setting up an authenticator app: returns the QR code to scan. */
  startTwoStepSetUp(): Promise<TwoStepSetUp>;
  /** Confirms the set-up with the first code from the app. */
  confirmTwoStepSetUp(factorId: string, code: string): Promise<void>;
  /** Called when the session ends elsewhere (expiry, other tab, revoked). */
  onSignedOut(callback: () => void): () => void;
  changePassword(newPassword: string): Promise<void>;
}

export class AuthError extends Error {}

const SCOPE_RANK: Record<ScopeLevel, number> = {
  organisation: 0,
  district: 1,
  school: 2,
  unit: 3,
};

/**
 * Supabase Auth. The client only reads what RLS lets this user see: their
 * own profile, their own assignments and the role/permission catalog. The
 * permissions computed here drive menus only; the database enforces access.
 */
class SupabaseAuthService implements IAuthService {
  async signIn({ email, password }: SignInPayload): Promise<AuthState> {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) {
      // Reported for the audit log and security alerts; the reply never says whether the account exists.
      if (error.code === 'invalid_credentials') {
        await supabase.rpc('record_failed_sign_in', { p_identifier: email, p_app: 'web' }).then(
          () => undefined,
          () => undefined,
        );
      }
      // One message for every failure, so it does not reveal which accounts exist.
      throw new AuthError('Email or password is incorrect.');
    }
    const twoStep = await this.twoStepNeeded();
    if (twoStep) return { kind: 'two_step', mode: twoStep };
    return { kind: 'signed_in', session: await this.finishSignIn() };
  }

  async finishSignIn(): Promise<AdminSession> {
    const session = await this.loadSession();
    if (!session) {
      await supabase.auth.signOut();
      throw new AuthError('Your account has no role yet. Ask your administrator to assign one.');
    }
    // Recorded in the audit log. A failure here does not stop the sign-in.
    await supabase.rpc('record_sign_in', { p_app: 'web' }).then(
      () => undefined,
      () => undefined,
    );
    return session;
  }

  async verifyTwoStep(code: string): Promise<void> {
    const { data, error } = await supabase.auth.mfa.listFactors();
    const factor = data?.totp[0];
    if (error || !factor) throw new AuthError('Two-step sign-in is not set up for this account.');
    await this.checkCode(factor.id, code);
  }

  /** A set-up already being started (double tap, screen mounted twice) is shared, not repeated. */
  private settingUp: Promise<TwoStepSetUp> | null = null;

  startTwoStepSetUp(): Promise<TwoStepSetUp> {
    this.settingUp ??= this.enrol().finally(() => {
      this.settingUp = null;
    });
    return this.settingUp;
  }

  private async enrol(): Promise<TwoStepSetUp> {
    // An earlier set-up that was never confirmed is removed first.
    const { data: listed } = await supabase.auth.mfa.listFactors();
    for (const factor of listed?.all ?? []) {
      if (factor.factor_type === 'totp' && factor.status === 'unverified') {
        await supabase.auth.mfa.unenroll({ factorId: factor.id });
      }
    }
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'Authenticator app',
      issuer: 'HSGA Telangana',
    });
    if (error || !data) throw new AuthError('Could not start the set-up. Try again.');
    return {
      factorId: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
    };
  }

  async confirmTwoStepSetUp(factorId: string, code: string): Promise<void> {
    await this.checkCode(factorId, code);
    await supabase.rpc('record_two_step_set_up', { p_app: 'web' }).then(
      () => undefined,
      () => undefined,
    );
  }

  async signOutEverywhere(): Promise<void> {
    await supabase.rpc('record_sign_out', { p_app: 'web' }).then(
      () => undefined,
      () => undefined,
    );
    const { error } = await supabase.auth.signOut({ scope: 'global' });
    if (error) throw new AuthError('Could not sign out everywhere. Check your connection and try again.');
  }

  private async checkCode(factorId: string, code: string): Promise<void> {
    const digits = code.replace(/\s/g, '');
    if (!/^\d{6}$/.test(digits)) throw new AuthError('Enter the 6-digit code from your authenticator app.');
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId,
      code: digits,
    });
    if (!error) return;
    if (error.code === 'mfa_verification_failed') {
      // Reported for the audit log; five in 15 minutes alert the account owner and administrators.
      await supabase.rpc('record_failed_two_step', { p_app: 'web' }).then(
        () => undefined,
        () => undefined,
      );
      throw new AuthError('That code is not right. Codes change every 30 seconds: enter the one showing now.');
    }
    if (error.code === 'over_request_rate_limit' || error.status === 429) {
      throw new AuthError('Too many attempts. Wait a few minutes and try again.');
    }
    throw new AuthError('Could not check the code. Check your connection and try again.');
  }

  /** 'verify' or 'set_up' when a code is still needed in this session, else null. */
  private async twoStepNeeded(): Promise<'verify' | 'set_up' | null> {
    const { data, error } = await supabase.rpc('my_sign_in_requirements');
    if (error) throw new Error('Unable to load your account. Check your connection and try again.');
    const req = data?.[0];
    if (!req || !req.two_step_required || req.code_entered) return null;
    return req.two_step_set_up ? 'verify' : 'set_up';
  }

  async signOut(): Promise<void> {
    await supabase.rpc('record_sign_out', { p_app: 'web' }).then(
      () => undefined,
      () => undefined,
    );
    await supabase.auth.signOut();
  }

  async getState(): Promise<AuthState | null> {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return null;
    const twoStep = await this.twoStepNeeded();
    if (twoStep) return { kind: 'two_step', mode: twoStep };
    const session = await this.loadSession();
    if (!session) {
      await supabase.auth.signOut();
      return null;
    }
    return { kind: 'signed_in', session };
  }

  onSignedOut(callback: () => void): () => void {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') callback();
    });
    return () => data.subscription.unsubscribe();
  }

  async changePassword(newPassword: string): Promise<void> {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new AuthError(error.message);
    const { error: rpcError } = await supabase.rpc('complete_password_change');
    if (rpcError) throw new AuthError('Password changed, but the account could not be updated. Try again.');
  }

  /** Builds the session from the database; null when the user has no role. */
  private async loadSession(): Promise<AdminSession | null> {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) return null;
    const authUser = userData.user;

    const [profileRes, assignmentsRes, requirementsRes] = await Promise.all([
      supabase.from('profiles').select('display_name, must_change_password').eq('id', authUser.id).maybeSingle(),
      supabase
        .from('user_assignments')
        .select('organisation_id, district_id, school_id, unit_id, role_id, roles(name, scope_level)')
        .eq('user_id', authUser.id),
      supabase.rpc('my_sign_in_requirements'),
    ]);
    if (profileRes.error || assignmentsRes.error || requirementsRes.error) {
      throw new Error('Unable to load your account. Check your connection and try again.');
    }

    const assignments = assignmentsRes.data ?? [];
    const requirements = requirementsRes.data?.[0];
    if (assignments.length === 0) return null;

    const roleIds = [...new Set(assignments.map((a) => a.role_id))];
    const permissionsRes = await supabase.from('role_permissions').select('permissions(code)').in('role_id', roleIds);
    if (permissionsRes.error) throw new Error('Unable to load your permissions.');
    const permissions = [
      ...new Set((permissionsRes.data ?? []).map((rp) => rp.permissions?.code).filter(Boolean)),
    ] as PermissionCode[];

    // Show the widest-scope role first.
    const primary = [...assignments].sort(
      (a, b) =>
        SCOPE_RANK[(a.roles?.scope_level ?? 'unit') as ScopeLevel] -
        SCOPE_RANK[(b.roles?.scope_level ?? 'unit') as ScopeLevel],
    )[0];

    return {
      user: {
        id: authUser.id,
        email: authUser.email ?? '',
        displayName: profileRes.data?.display_name ?? authUser.email ?? 'User',
        roleName: primary.roles?.name ?? 'User',
        scopeLabel: await this.scopeLabel(primary),
        extraRoleCount: assignments.length - 1,
        organisationId: primary.organisation_id,
        permissions,
        mustChangePassword: profileRes.data?.must_change_password ?? false,
        twoStepSetUp: requirements?.two_step_set_up ?? false,
        twoStepRequired: requirements?.two_step_required ?? false,
        idleMinutes: requirements?.web_idle_minutes ?? 30,
      },
    };
  }

  private async scopeLabel(a: {
    organisation_id: string;
    district_id: string | null;
    school_id: string | null;
    unit_id: string | null;
  }): Promise<string> {
    const lookup = async (table: 'organisations' | 'districts' | 'schools' | 'units', id: string) => {
      const { data } = await supabase.from(table).select('name').eq('id', id).maybeSingle();
      return data?.name ?? '';
    };
    if (a.unit_id) return `${await lookup('units', a.unit_id)} (unit)`;
    if (a.school_id) return await lookup('schools', a.school_id);
    if (a.district_id) return `${await lookup('districts', a.district_id)} district`;
    return await lookup('organisations', a.organisation_id);
  }
}

export const authService: IAuthService = new SupabaseAuthService();
