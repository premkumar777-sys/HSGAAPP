import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

import type { CreateUserPayload, CreateUserResult, Role, RoleCode, ScopeLevel, UserAssignmentRow } from './types';

export interface IUserAdminService {
  listRoles(): Promise<Role[]>;
  listUsers(organisationId: string): Promise<UserAssignmentRow[]>;
  createUser(payload: CreateUserPayload): Promise<CreateUserResult>;
  /** One more role for someone who already has a login. */
  assignRole(userId: string, role: Omit<CreateUserPayload, 'email' | 'displayName'>): Promise<void>;
  revokeRole(assignmentId: string): Promise<void>;
}

const ROLE_ORDER: RoleCode[] = [
  'super_admin',
  'state_official',
  'secretary',
  'treasurer',
  'district_official',
  'school_coordinator',
  'scout_master',
  'guide_captain',
  'member',
];

/**
 * Every call is checked on the server: the database functions require
 * users.manage for the organisation, and account creation goes through the
 * admin-create-user Edge Function (which holds the service key, not us).
 */
class SupabaseUserAdminService implements IUserAdminService {
  async listRoles(): Promise<Role[]> {
    const { data, error } = await supabase.from('roles').select('code, name, scope_level');
    if (error) throw new Error('Unable to load roles.');
    return data
      .map((r) => ({ code: r.code as RoleCode, name: r.name, scopeLevel: r.scope_level as ScopeLevel }))
      .sort((a, b) => ROLE_ORDER.indexOf(a.code) - ROLE_ORDER.indexOf(b.code));
  }

  async listUsers(organisationId: string): Promise<UserAssignmentRow[]> {
    const { data, error } = await supabase.rpc('list_organisation_users', {
      p_organisation_id: organisationId,
    });
    if (error) throw new Error('Unable to load users.');
    return data.map((r) => ({
      assignmentId: r.assignment_id,
      userId: r.user_id,
      email: r.email,
      displayName: r.display_name,
      isActive: r.is_active,
      roleCode: r.role_code as RoleCode,
      roleName: r.role_name,
      scopeLabel: r.unit_name
        ? `${r.unit_name}, ${r.school_name}`
        : r.school_name
          ? r.school_name
          : r.district_name
            ? `${r.district_name} district`
            : 'Whole state',
      assignedAt: r.assigned_at,
    }));
  }

  async createUser(payload: CreateUserPayload): Promise<CreateUserResult> {
    const { data, error } = await supabase.functions.invoke<CreateUserResult>('admin-create-user', {
      body: payload,
    });
    if (error) {
      if (error instanceof FunctionsHttpError) {
        const body = (await error.context.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? 'Could not create the user.');
      }
      throw new Error('Could not reach the server. Check your connection and try again.');
    }
    if (!data) throw new Error('Could not create the user.');
    return data;
  }

  async assignRole(userId: string, role: Omit<CreateUserPayload, 'email' | 'displayName'>): Promise<void> {
    const { error } = await supabase.rpc('assign_role', {
      p_user_id: userId,
      p_role_code: role.roleCode,
      p_organisation_id: role.organisationId,
      p_district_id: role.districtId,
      p_school_id: role.schoolId,
      p_unit_id: role.unitId,
    });
    // 23505: they already have exactly this role.
    if (error && error.code !== '23505') {
      throw new Error(error.code === '42501' ? 'You are not allowed to give roles here.' : 'Could not give the role.');
    }
  }

  async revokeRole(assignmentId: string): Promise<void> {
    const { error } = await supabase.rpc('revoke_role', { p_assignment_id: assignmentId });
    if (error) {
      throw new Error(error.code === '42501' ? error.message : 'Could not remove the role.');
    }
  }
}

export const userAdminService: IUserAdminService = new SupabaseUserAdminService();
