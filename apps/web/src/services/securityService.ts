import { FunctionsHttpError } from '@supabase/supabase-js';

import { friendlyDbError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

/** Sign-in security for organisation-level administrators (PRD §28). */
export interface SecuritySettings {
  webIdleMinutes: number;
  mobileIdleMinutes: number;
  roles: { code: string; name: string; twoStepRequired: boolean }[];
}

export interface TwoStepStatus {
  setUp: boolean;
  required: boolean;
}

export const securityService = {
  async settings(organisationId: string): Promise<SecuritySettings> {
    const { data, error } = await supabase.rpc('get_security_settings', {
      p_organisation_id: organisationId,
    });
    if (error) throw new Error(friendlyDbError(error, 'Unable to load the sign-in security settings.'));
    const raw = data as {
      web_idle_minutes: number;
      mobile_idle_minutes: number;
      roles: { code: string; name: string; two_step_required: boolean }[];
    };
    return {
      webIdleMinutes: raw.web_idle_minutes,
      mobileIdleMinutes: raw.mobile_idle_minutes,
      roles: raw.roles.map((r) => ({
        code: r.code,
        name: r.name,
        twoStepRequired: r.two_step_required,
      })),
    };
  },

  async setTwoStepRequired(organisationId: string, roleCode: string, required: boolean): Promise<void> {
    const { error } = await supabase.rpc('set_two_step_required', {
      p_organisation_id: organisationId,
      p_role_code: roleCode,
      p_required: required,
    });
    if (error) throw new Error(friendlyDbError(error, 'Could not change the setting.'));
  },

  async setTimeouts(organisationId: string, webIdleMinutes: number, mobileIdleMinutes: number): Promise<void> {
    const { error } = await supabase.rpc('set_session_timeouts', {
      p_organisation_id: organisationId,
      p_web_idle_minutes: webIdleMinutes,
      p_mobile_idle_minutes: mobileIdleMinutes,
    });
    if (error) throw new Error(friendlyDbError(error, 'Could not save the timeouts.'));
  },

  /** Two-step state per user id, for the Users page. */
  async twoStepStatus(organisationId: string): Promise<Map<string, TwoStepStatus>> {
    const { data, error } = await supabase.rpc('list_two_step_status', {
      p_organisation_id: organisationId,
    });
    if (error) throw new Error(friendlyDbError(error, 'Unable to load two-step sign-in status.'));
    return new Map((data ?? []).map((r) => [r.user_id, { setUp: r.set_up, required: r.required }]));
  },

  /** Removes a user's authenticator codes (lost phone). */
  async resetTwoStep(userId: string): Promise<void> {
    const { error } = await supabase.functions.invoke('reset-two-step', {
      body: { userId },
    });
    if (error) {
      if (error instanceof FunctionsHttpError) {
        const body = (await error.context.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error ?? 'Could not reset two-step sign-in. Try again.');
      }
      throw new Error('Could not reach the server. Check your connection and try again.');
    }
  },
};
