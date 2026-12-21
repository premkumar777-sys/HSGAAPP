import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { pushService } from '@/services/pushService';

/**
 * Mounted while a user is signed in (and has set their password). Registers
 * this phone for pushes and opens the notification when a push is tapped,
 * including the push that started the app.
 */
export function PushRegistrar({ userId }: { userId: string }) {
  const router = useRouter();
  const opened = useRef<string | null>(null);

  useEffect(() => {
    void pushService.register();
  }, [userId]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const id = pushService.notificationIdOf(response);
      if (!id || opened.current === id) return;
      opened.current = id;
      router.push({ pathname: '/notifications', params: { notifId: id } });
    };
    void Notifications.getLastNotificationResponseAsync().then(open, () => undefined);
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [router]);

  return null;
}
