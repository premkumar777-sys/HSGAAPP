import { supabase } from '@/lib/supabase';
import { pushService } from '@/services/pushService';
import { isMemberLoginEmail, memberIdToLoginEmail } from '@/lib/memberLogin';
import { isAuthOffline, noAnswer, OfflineError } from '@/lib/network';

import { notificationService } from './notificationService';
import { offlineStore } from './offlineStore';
import {
  AuthSession,
  MobileAuthState,
  NotificationItem,
  PasswordSignInPayload,
  TwoStepSetUp,
  UserProfile,
  UserRole,
} from './types';

export interface IUserService {
  /** The signed-in user's profile. Throws when nobody is signed in. */
  getCurrentUser(): Promise<UserProfile>;
  getNotifications(): Promise<NotificationItem[]>;
  getUnreadNotificationsCount(): Promise<number>;
  signInWithPassword(payload: PasswordSignInPayload): Promise<MobileAuthState>;
  /** Session stored on the device from an earlier sign-in (possibly still waiting for a code), or null. */
  restoreSession(): Promise<MobileAuthState | null>;
  /** After the code: loads the account and records the sign-in. */
  finishSignIn(): Promise<AuthSession>;
  verifyTwoStep(code: string): Promise<void>;
  startTwoStepSetUp(): Promise<TwoStepSetUp>;
  confirmTwoStepSetUp(factorId: string, code: string): Promise<void>;
  /** Revokes every session of this account, on all devices. */
  logoutEverywhere(): Promise<void>;
  /** Called when the session ends elsewhere (expired, revoked, signed out). */
  onSignedOut(callback: () => void): () => void;
  changePassword(newPassword: string): Promise<AuthSession | null>;
  logout(): Promise<void>;
}

export class AuthError extends Error {}

type ScopeLevel = 'organisation' | 'district' | 'school' | 'unit';
const SCOPE_RANK: Record<ScopeLevel, number> = { organisation: 0, district: 1, school: 2, unit: 3 };

/**
 * Supabase Auth. The app only reads what row-level security lets this user
 * see: their own profile and assignments, the role catalog and the
 * hierarchy rows in their scope. Permissions here drive the UI only; the
 * database enforces access.
 */
class SupabaseUserService implements IUserService {
  private session: AuthSession | null = null;

  async getCurrentUser(): Promise<UserProfile> {
    const restored = this.session ? null : await this.restoreSession();
    const session = this.session ?? (restored?.kind === 'signed_in' ? restored.session : null);
    if (!session) throw new AuthError('You are signed out. Please sign in again.');
    return { ...session.user };
  }

  async getNotifications(): Promise<NotificationItem[]> {
    return notificationService.getNotifications();
  }

  async getUnreadNotificationsCount(): Promise<number> {
    return notificationService.getUnreadCount();
  }

  async signInWithPassword({ method, identifier, password }: PasswordSignInPayload): Promise<MobileAuthState> {
    const email = method === 'memberId' ? memberIdToLoginEmail(identifier) : identifier.trim().toLowerCase();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      // Network failure or timeout (no HTTP status from the server).
      if (error.name === 'AuthRetryableFetchError' || !error.status) {
        throw new AuthError('Cannot reach the server. Check your internet connection.');
      }
      // Reported for the audit log and security alerts; the reply never says whether the account exists.
      if (error.code === 'invalid_credentials') {
        await supabase.rpc('record_failed_sign_in', { p_identifier: email, p_app: 'mobile' }).then(
          () => undefined,
          () => undefined,
        );
      }
      // One message for every credential failure: does not reveal which accounts exist.
      throw new AuthError(
        method === 'memberId' ? 'Member ID or password is incorrect.' : 'Email or password is incorrect.',
      );
    }
    const twoStep = await this.twoStepNeeded();
    if (twoStep) return { kind: 'two_step', mode: twoStep };
    return { kind: 'signed_in', session: await this.finishSignIn() };
  }

  async finishSignIn(): Promise<AuthSession> {
    const session = await this.loadSession();
    if (!session) {
      await supabase.auth.signOut();
      throw new AuthError('Your account has no role yet. Ask your unit leader or administrator.');
    }
    // Recorded in the audit log. A failure here does not stop the sign-in.
    await supabase.rpc('record_sign_in', { p_app: 'mobile' }).then(
      () => undefined,
      () => undefined,
    );
    return session;
  }

  async restoreSession(): Promise<MobileAuthState | null> {
    const { data, error } = await supabase.auth.getSession();
    if (!data.session) {
      // Without signal an expired sign-in cannot be refreshed, but Supabase
      // keeps it on the phone: open with the account saved last time.
      if (error && isAuthOffline(error)) return this.offlineSession(null);
      this.session = null;
      return null;
    }
    try {
      const twoStep = await this.twoStepNeeded();
      if (twoStep) return { kind: 'two_step', mode: twoStep };
      const session = await this.loadSession();
      if (!session) {
        await supabase.auth.signOut();
        return null;
      }
      return { kind: 'signed_in', session };
    } catch (err) {
      if (err instanceof OfflineError) return this.offlineSession(data.session.user.id);
      throw err;
    }
  }

  /**
   * The account saved on the phone at the last sign-in with signal. Saved
   * only after a full sign-in (two-step included) and removed on sign-out,
   * so it exists only while this phone is still signed in. Nothing reaches
   * the server with it: requests still need the real sign-in.
   */
  private async offlineSession(userId: string | null): Promise<MobileAuthState> {
    const saved = await offlineStore.loadSession();
    if (!saved || (userId !== null && saved.user.id !== userId)) throw new OfflineError();
    this.session = { ...saved, offline: true };
    return { kind: 'signed_in', session: this.session };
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
    if (error || !data) throw new AuthError('Could not start the set-up. Check your connection and try again.');
    return { factorId: data.id, secret: data.totp.secret, uri: data.totp.uri };
  }

  async confirmTwoStepSetUp(factorId: string, code: string): Promise<void> {
    await this.checkCode(factorId, code);
    await supabase.rpc('record_two_step_set_up', { p_app: 'mobile' }).then(
      () => undefined,
      () => undefined,
    );
  }

  async logoutEverywhere(): Promise<void> {
    await pushService.unregister();
    await supabase.rpc('record_sign_out', { p_app: 'mobile' }).then(
      () => undefined,
      () => undefined,
    );
    const { error } = await supabase.auth.signOut({ scope: 'global' });
    if (error) throw new AuthError('Could not sign out everywhere. Check your internet connection.');
    this.session = null;
  }

  private async checkCode(factorId: string, code: string): Promise<void> {
    const digits = code.replace(/\s/g, '');
    if (!/^\d{6}$/.test(digits)) throw new AuthError('Enter the 6-digit code from your authenticator app.');
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: digits });
    if (!error) return;
    if (error.code === 'mfa_verification_failed') {
      // Reported for the audit log; five in 15 minutes alert the account owner and administrators.
      await supabase.rpc('record_failed_two_step', { p_app: 'mobile' }).then(
        () => undefined,
        () => undefined,
      );
      throw new AuthError('That code is not right. Codes change every 30 seconds: enter the one showing now.');
    }
    if (error.code === 'over_request_rate_limit' || error.status === 429) {
      throw new AuthError('Too many attempts. Wait a few minutes and try again.');
    }
    throw new AuthError('Could not check the code. Check your internet connection.');
  }

  /** 'verify' or 'set_up' when a code is still needed in this session, else null. */
  private async twoStepNeeded(): Promise<'verify' | 'set_up' | null> {
    const res = await supabase.rpc('my_sign_in_requirements');
    if (res.error && noAnswer(res)) throw new OfflineError();
    if (res.error) throw new AuthError('Unable to load your account. Check your connection and try again.');
    const req = res.data?.[0];
    if (!req) {
      // Blocked or removed account.
      await supabase.auth.signOut();
      throw new AuthError('This account cannot sign in. Ask your administrator.');
    }
    if (!req.two_step_required || req.code_entered) return null;
    return req.two_step_set_up ? 'verify' : 'set_up';
  }

  onSignedOut(callback: () => void): () => void {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        void offlineStore.clearUser(this.session?.user.id ?? null);
        this.session = null;
        callback();
      }
    });
    return () => data.subscription.unsubscribe();
  }

  async changePassword(newPassword: string): Promise<AuthSession | null> {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new AuthError(error.message);
    const { error: rpcError } = await supabase.rpc('complete_password_change');
    if (rpcError) throw new AuthError('Password changed, but your account could not be updated. Try again.');
    return this.loadSession();
  }

  async logout(): Promise<void> {
    await offlineStore.clearUser(this.session?.user.id ?? null);
    this.session = null;
    await pushService.unregister();
    await supabase.rpc('record_sign_out', { p_app: 'mobile' }).then(
      () => undefined,
      () => undefined,
    );
    const { error } = await supabase.auth.signOut();
    // Without signal the server cannot be told, and Supabase then keeps the
    // sign-in on the phone. Remove it from this phone anyway, so the app does
    // not sign back in by itself later.
    if (error) await supabase.auth.signOut({ scope: 'local' });
  }

  /** Builds the session from the database; null when the user has no role. */
  private async loadSession(): Promise<AuthSession | null> {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError && isAuthOffline(userError)) throw new OfflineError();
    if (userError || !userData.user) {
      this.session = null;
      return null;
    }
    const authUser = userData.user;

    const [profileRes, assignmentsRes, requirementsRes] = await Promise.all([
      supabase.from('profiles').select('display_name, must_change_password').eq('id', authUser.id).maybeSingle(),
      supabase
        .from('user_assignments')
        .select('organisation_id, district_id, school_id, unit_id, role_id, roles(code, name, scope_level)')
        .eq('user_id', authUser.id),
      supabase.rpc('my_sign_in_requirements'),
    ]);
    if ([profileRes, assignmentsRes, requirementsRes].some((r) => r.error && noAnswer(r))) throw new OfflineError();
    if (profileRes.error || assignmentsRes.error || requirementsRes.error) {
      throw new AuthError('Unable to load your account. Check your connection and try again.');
    }
    const assignments = assignmentsRes.data ?? [];
    if (assignments.length === 0) {
      this.session = null;
      return null;
    }

    const permissionsRes = await supabase
      .from('role_permissions')
      .select('permissions(code)')
      .in('role_id', [...new Set(assignments.map((a) => a.role_id))]);
    if (permissionsRes.error && noAnswer(permissionsRes)) throw new OfflineError();
    if (permissionsRes.error) throw new AuthError('Unable to load your permissions.');
    const permissions = [
      ...new Set(
        (permissionsRes.data ?? [])
          .map((rp) => rp.permissions?.code)
          .filter((code): code is string => Boolean(code)),
      ),
    ];

    // Most specific assignment first: on the app a leader's unit matters most.
    const primary = [...assignments].sort(
      (a, b) =>
        SCOPE_RANK[(b.roles?.scope_level ?? 'organisation') as ScopeLevel] -
        SCOPE_RANK[(a.roles?.scope_level ?? 'organisation') as ScopeLevel],
    )[0];

    const nameOf = async (table: 'organisations' | 'districts' | 'schools' | 'units', id: string | null) => {
      if (!id) return '';
      const { data } = await supabase.from(table).select('name').eq('id', id).maybeSingle();
      return data?.name ?? '';
    };
    const [organisationName, districtName, schoolName, unitName] = await Promise.all([
      nameOf('organisations', primary.organisation_id),
      nameOf('districts', primary.district_id),
      nameOf('schools', primary.school_id),
      nameOf('units', primary.unit_id),
    ]);

    const user: UserProfile = {
      id: authUser.id,
      fullName: profileRes.data?.display_name ?? 'HSGA user',
      role: (primary.roles?.code ?? 'member') as UserRole,
      roleDisplay: primary.roles?.name ?? 'Member',
      unitName,
      schoolName,
      districtName,
      stateBranch: organisationName,
      // Member ID accounts use an internal address: never show it.
      email: authUser.email && !isMemberLoginEmail(authUser.email) ? authUser.email : undefined,
    };

    // Members: their own record (Member ID, validity, unit) via my_member_record.
    if (user.role === 'member') {
      const memberRes = await supabase.rpc('my_member_record');
      if (memberRes.error && noAnswer(memberRes)) throw new OfflineError();
      if (memberRes.error) throw new AuthError('Unable to load your member record.');
      const records = memberRes.data;
      const record = records?.[0];
      if (record) {
        user.memberId = record.member_code;
        user.fullName = record.full_name;
        user.unitName = record.unit_name;
        user.schoolName = record.school_name;
        user.districtName = record.district_name;
        user.joinedDate = record.joined_on;
        user.validUntil = record.valid_until ?? undefined;
        user.membershipStatus = record.status === 'active' ? 'active' : 'inactive';
      }
    } else {
      user.membershipStatus = 'active';
    }

    this.session = {
      user,
      permissions,
      mustChangePassword: profileRes.data?.must_change_password ?? false,
      idleMinutes: requirementsRes.data?.[0]?.mobile_idle_minutes ?? 10080,
    };
    await offlineStore.saveSession(this.session);
    return this.session;
  }
}

export const userService: IUserService = new SupabaseUserService();
