import { supabase } from '@/lib/supabase';

import type { AdminSession, PermissionCode, ScopeLevel, SignInPayload } from './types';

export interface IAuthService {
  signIn(payload: SignInPayload): Promise<AdminSession>;
  signOut(): Promise<void>;
  /** Session restored from a previous visit, or null. */
  getSession(): Promise<AdminSession | null>;
  /** Called when the session ends elsewhere (expiry, other tab, revoked). */
  onSignedOut(callback: () => void): () => void;
  changePassword(newPassword: string): Promise<void>;
}

export class AuthError extends Error {}

const SCOPE_RANK: Record<ScopeLevel, number> = { organisation: 0, district: 1, school: 2, unit: 3 };

/**
 * Supabase Auth. The client only reads what RLS lets this user see: their
 * own profile, their own assignments and the role/permission catalog. The
 * permissions computed here drive menus only; the database enforces access.
 */
class SupabaseAuthService implements IAuthService {
  async signIn({ email, password }: SignInPayload): Promise<AdminSession> {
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

  async signOut(): Promise<void> {
    await supabase.rpc('record_sign_out', { p_app: 'web' }).then(
      () => undefined,
      () => undefined,
    );
    await supabase.auth.signOut();
  }

  async getSession(): Promise<AdminSession | null> {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return null;
    const session = await this.loadSession();
    if (!session) await supabase.auth.signOut();
    return session;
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

    const [profileRes, assignmentsRes] = await Promise.all([
      supabase.from('profiles').select('display_name, must_change_password').eq('id', authUser.id).maybeSingle(),
      supabase
        .from('user_assignments')
        .select('organisation_id, district_id, school_id, unit_id, role_id, roles(name, scope_level)')
        .eq('user_id', authUser.id),
    ]);
    if (profileRes.error || assignmentsRes.error) {
      throw new Error('Unable to load your account. Check your connection and try again.');
    }

    const assignments = assignmentsRes.data ?? [];
    if (assignments.length === 0) return null;

    const roleIds = [...new Set(assignments.map((a) => a.role_id))];
    const permissionsRes = await supabase
      .from('role_permissions')
      .select('permissions(code)')
      .in('role_id', roleIds);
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
