import { friendlyDbError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

import type { AuditEvent, AuditFilterOptions, AuditFilters } from './types';

export const AUDIT_PAGE_SIZE = 50;

interface AuditRow {
  id: string;
  occurred_at: string;
  actor_user_id: string | null;
  actor_name: string;
  actor_roles: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  entity_label: string | null;
  details: unknown;
}

const toEvent = (r: AuditRow): AuditEvent => ({
  id: r.id,
  occurredAt: r.occurred_at,
  actorUserId: r.actor_user_id,
  actorName: r.actor_name,
  actorRoles: r.actor_roles,
  action: r.action,
  entityType: r.entity_type,
  entityId: r.entity_id,
  entityLabel: r.entity_label,
  details: (r.details ?? {}) as Record<string, unknown>,
});

const filterArgs = (f: AuditFilters) => ({
  p_from: f.from || undefined,
  p_to: f.to || undefined,
  p_actor_user_id: f.actorUserId || undefined,
  p_module: f.module || undefined,
  p_entity_id: f.entityId || undefined,
});

/** Read-only: the audit log cannot be changed from the application. */
export const auditService = {
  /** One page, newest first; pass the last event of the previous page to continue. */
  async search(filters: AuditFilters, after?: AuditEvent): Promise<AuditEvent[]> {
    const { data, error } = await supabase.rpc('search_audit_events', {
      ...filterArgs(filters),
      p_before_at: after?.occurredAt,
      p_before_id: after?.id,
      p_limit: AUDIT_PAGE_SIZE,
    });
    if (error) throw new Error(friendlyDbError(error, 'Unable to load the audit log.'));
    return (data as AuditRow[]).map(toEvent);
  },

  /** Up to 5,000 events for a CSV file. The export itself is audited. */
  async exportEvents(filters: AuditFilters): Promise<AuditEvent[]> {
    const { data, error } = await supabase.rpc('export_audit_events', filterArgs(filters));
    if (error) throw new Error(friendlyDbError(error, 'Could not export the audit log.'));
    return (data as unknown as AuditRow[]).map(toEvent);
  },

  async filterOptions(): Promise<AuditFilterOptions> {
    const { data, error } = await supabase.rpc('audit_filter_options');
    if (error) throw new Error(friendlyDbError(error, 'Unable to load the filters.'));
    const o = (data ?? {}) as Partial<AuditFilterOptions>;
    return { actors: o.actors ?? [], modules: o.modules ?? [] };
  },
};
