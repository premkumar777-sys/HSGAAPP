import { useState } from 'react';
import { useNavigate } from 'react-router';

import { Button, EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { notificationService } from '@/services/notificationService';
import type { NotificationItem } from '@/services/types';

const fetchNotifications = () => notificationService.list();

const when = (value: string) =>
  new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

export function NotificationsPage() {
  const navigate = useNavigate();
  const { data, loading, error, reload } = useServiceData(fetchNotifications, 'Unable to load notifications.');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const unread = data?.filter((n) => !n.read).length ?? 0;

  const open = async (n: NotificationItem) => {
    setActionError('');
    try {
      if (!n.read) await notificationService.markRead([n.id]);
    } catch {
      // Opening still works; it stays unread.
    }
    if (n.link) navigate(n.link);
    else reload();
  };

  const markAll = async () => {
    setBusy(true);
    setActionError('');
    try {
      await notificationService.markRead();
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update notifications.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Alerts for your area, such as check-ins from outside the school area, payments, repeated failed sign-ins and expiring documents. The newest 100 are shown."
        actions={
          unread > 0 ? (
            <Button variant="outline" loading={busy} onClick={() => void markAll()}>
              Mark all read
            </Button>
          ) : null
        }
      />
      {actionError ? (
        <div className="alert alert-danger" role="alert">
          {actionError}
        </div>
      ) : null}
      <div className="card">
        {loading && !data ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data || data.length === 0 ? (
          <EmptyState title="No notifications" description="You will be told here when something needs your attention." />
        ) : (
          <ul className="notification-list">
            {data.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  className={`notification${n.read ? '' : ' notification-unread'}`}
                  onClick={() => void open(n)}>
                  <span className="notification-head">
                    <strong>{n.title}</strong>
                    <span className="muted small">
                      {when(n.createdAt)}
                      {n.read ? '' : ' · New'}
                    </span>
                  </span>
                  <span className="notification-body">{n.body}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
