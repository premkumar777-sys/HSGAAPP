import { friendlyDbError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

/** PRD §32. Results are limited by the server to what the caller may see. */

export type SearchKind = 'school' | 'unit' | 'member' | 'leader' | 'certificate';

export interface SearchResult {
  kind: SearchKind;
  id: string;
  title: string;
  subtitle: string;
  /** School for units and leaders, member for certificates. */
  targetId: string | null;
}

export type HistoryKind = 'membership' | 'attendance' | 'training' | 'badge' | 'event' | 'certificate' | 'document';

export interface HistoryEntry {
  occurredOn: string;
  kind: HistoryKind;
  title: string;
  detail: string | null;
}

export const searchService = {
  async search(query: string): Promise<SearchResult[]> {
    if (query.trim().length < 2) return [];
    const { data, error } = await supabase.rpc('global_search', { p_query: query.trim(), p_limit: 5 });
    if (error) throw new Error(friendlyDbError(error, 'Search is not available right now.'));
    return data.map((r) => ({
      kind: r.kind as SearchKind,
      id: r.id,
      title: r.title,
      subtitle: r.subtitle,
      targetId: r.target_id,
    }));
  },

  async memberHistory(memberId: string): Promise<HistoryEntry[]> {
    const { data, error } = await supabase.rpc('member_history', { p_member_id: memberId });
    if (error) throw new Error(friendlyDbError(error, 'Unable to load the history.'));
    return data.map((r) => ({
      occurredOn: r.occurred_on,
      kind: r.kind as HistoryKind,
      title: r.title,
      detail: r.detail,
    }));
  },
};
