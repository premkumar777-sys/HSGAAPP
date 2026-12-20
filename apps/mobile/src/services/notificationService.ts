import { supabase } from '@/lib/supabase';

import {
  NotificationCategory,
  NotificationItem,
} from './types';

export type NotificationStatusFilter = 'all' | 'unread' | 'read';
export type NotificationCategoryFilter = 'all' | NotificationCategory;

export interface NotificationFilter {
  status?: NotificationStatusFilter;
  category?: NotificationCategoryFilter;
  searchQuery?: string;
}

export interface INotificationService {
  getNotifications(filter?: NotificationFilter): Promise<NotificationItem[]>;
  getNotificationById(id: string): Promise<NotificationItem | undefined>;
  getUnreadCount(): Promise<number>;
  markAsRead(id: string): Promise<boolean>;
  markAllAsRead(): Promise<boolean>;
}

interface Row {
  id: string;
  kind: string;
  title: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

/** How each kind created by the database appears in the app. */
const KINDS: Record<string, Pick<NotificationItem, 'category' | 'categoryDisplay' | 'priority' | 'relatedReference'> & { extra?: string }> = {
  attendance_exception: {
    category: 'attendance',
    categoryDisplay: 'Attendance',
    priority: 'important',
    relatedReference: { type: 'attendance', route: '/(tabs)/attendance', label: 'Open Attendance' },
  },
  document_expiry: {
    category: 'reminder',
    categoryDisplay: 'Documents',
    priority: 'important',
    relatedReference: { type: 'student', route: '/(tabs)/students', label: 'Open My Students' },
    extra: "Open a member's documents from My Students, or your own from Profile > My documents.",
  },
  security_alert: {
    category: 'system',
    categoryDisplay: 'Sign-in security',
    priority: 'urgent',
    extra: 'Details are in the audit log on the HSGA web portal.',
  },
};

function ago(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function toItem(n: Row): NotificationItem {
  const kind = KINDS[n.kind] ?? { category: 'system' as const, categoryDisplay: 'Notice', priority: 'normal' as const };
  return {
    id: n.id,
    title: n.title,
    message: n.body,
    timestampDisplay: ago(n.created_at),
    unread: n.read_at === null,
    category: kind.category,
    categoryDisplay: kind.categoryDisplay,
    priority: kind.priority,
    fullAnnouncementText: kind.extra ? `${n.body}\n\n${kind.extra}` : n.body,
    publishedDate: new Date(n.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    relatedReference: kind.relatedReference,
    isMock: false,
  };
}

/**
 * The user's own notifications, created by the database (rolls outside the
 * school area, expiring documents, repeated failed sign-ins). Same table and
 * rules as the web portal: each user reads and marks only their own.
 */
class SupabaseNotificationService implements INotificationService {
  private async fetch(): Promise<NotificationItem[]> {
    const { data, error } = await supabase
      .from('notifications')
      .select('id, kind, title, body, created_at, read_at')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) throw new Error('Unable to load notifications. Check your connection and try again.');
    return (data ?? []).map(toItem);
  }

  async getNotifications(filter?: NotificationFilter): Promise<NotificationItem[]> {
    let items = await this.fetch();
    if (filter?.status === 'unread') items = items.filter((n) => n.unread);
    if (filter?.status === 'read') items = items.filter((n) => !n.unread);
    if (filter?.category && filter.category !== 'all') items = items.filter((n) => n.category === filter.category);
    const q = filter?.searchQuery?.trim().toLowerCase();
    if (q) items = items.filter((n) => n.title.toLowerCase().includes(q) || n.message.toLowerCase().includes(q));
    return items;
  }

  async getNotificationById(id: string): Promise<NotificationItem | undefined> {
    const { data, error } = await supabase
      .from('notifications')
      .select('id, kind, title, body, created_at, read_at')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error('Unable to load the notification.');
    return data ? toItem(data) : undefined;
  }

  async getUnreadCount(): Promise<number> {
    const { count, error } = await supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .is('read_at', null);
    if (error) return 0;
    return count ?? 0;
  }

  async markAsRead(id: string): Promise<boolean> {
    const { error } = await supabase.rpc('mark_notifications_read', { p_ids: [id] });
    return !error;
  }

  async markAllAsRead(): Promise<boolean> {
    const { error } = await supabase.rpc('mark_notifications_read', {});
    return !error;
  }
}

export const notificationService: INotificationService = new SupabaseNotificationService();
