import { supabase } from '@/lib/supabase';

import type { NotificationItem } from './types';

export interface INotificationService {
  /** The caller's most recent notifications, newest first. */
  list(limit?: number): Promise<NotificationItem[]>;
  unreadCount(): Promise<number>;
  /** Marks the given notifications read, or all of them when ids is omitted. */
  markRead(ids?: string[]): Promise<void>;
}

/** Fired after notifications are read, so the bell can refresh. */
export const NOTIFICATIONS_CHANGED = 'hsga:notifications-changed';

/**
 * Notifications are created by the database (for example when a roll is
 * taken outside the school area). Each user can read and mark only their own.
 */
class SupabaseNotificationService implements INotificationService {
  async list(limit = 100): Promise<NotificationItem[]> {
    const { data, error } = await supabase
      .from('notifications')
      .select('id, kind, title, body, link, created_at, read_at')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw new Error('Unable to load notifications.');
    return data.map((n) => ({
      id: n.id,
      kind: n.kind,
      title: n.title,
      body: n.body,
      link: n.link,
      createdAt: n.created_at,
      read: n.read_at !== null,
    }));
  }

  async unreadCount(): Promise<number> {
    const { count, error } = await supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .is('read_at', null);
    if (error) throw new Error('Unable to load notifications.');
    return count ?? 0;
  }

  async markRead(ids?: string[]): Promise<void> {
    const { error } = await supabase.rpc('mark_notifications_read', ids ? { p_ids: ids } : {});
    if (error) throw new Error('Could not update notifications.');
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
  }
}

export const notificationService: INotificationService = new SupabaseNotificationService();
