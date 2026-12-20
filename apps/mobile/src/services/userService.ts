import { supabase } from '@/lib/supabase';
import { isMemberLoginEmail, memberIdToLoginEmail } from '@/lib/memberLogin';

import { notificationService } from './notificationService';
import { AuthSession, NotificationItem, PasswordSignInPayload, UserProfile, UserRole } from './types';

export interface IUserService {
  /** The signed-in user's profile. Throws when nobody is signed in. */
  getCurrentUser(): Promise<UserProfile>;
  getNotifications(): Promise<NotificationItem[]>;
  getUnreadNotificationsCount(): Promise<number>;
  signInWithPassword(payload: PasswordSignInPayload): Promise<AuthSession>;
  /** Session stored on the device from an earlier sign-in, or null. */
  restoreSession(): Promise<AuthSession | null>;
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
    const session = this.session ?? (await this.restoreSession());
    if (!session) throw new AuthError('You are signed out. Please sign in again.');
    return { ...session.user };
  }

  async getNotifications(): Promise<NotificationItem[]> {
    return notificationService.getNotifications();
  }

  async getUnreadNotificationsCount(): Promise<number> {
    return notificationService.getUnreadCount();
  }

  async signInWithPassword({ method, identifier, password }: PasswordSignInPayload): Promise<AuthSession> {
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

  async restoreSession(): Promise<AuthSession | null> {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      this.session = null;
      return null;
    }
    const session = await this.loadSession();
    if (!session) await supabase.auth.signOut();
    return session;
  }

  onSignedOut(callback: () => void): () => void {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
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
    this.session = null;
    await supabase.rpc('record_sign_out', { p_app: 'mobile' }).then(
      () => undefined,
      () => undefined,
    );
    await supabase.auth.signOut();
  }

  /** Builds the session from the database; null when the user has no role. */
  private async loadSession(): Promise<AuthSession | null> {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      this.session = null;
      return null;
    }
    const authUser = userData.user;

    const [profileRes, assignmentsRes] = await Promise.all([
      supabase.from('profiles').select('display_name, must_change_password').eq('id', authUser.id).maybeSingle(),
      supabase
        .from('user_assignments')
        .select('organisation_id, district_id, school_id, unit_id, role_id, roles(code, name, scope_level)')
        .eq('user_id', authUser.id),
    ]);
    if (profileRes.error || assignmentsRes.error) {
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
      const { data: records, error: memberError } = await supabase.rpc('my_member_record');
      if (memberError) throw new AuthError('Unable to load your member record.');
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
    };
    return this.session;
  }
}

export const userService: IUserService = new SupabaseUserService();
