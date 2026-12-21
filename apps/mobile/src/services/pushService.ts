import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

/**
 * Phone push notifications. The server sends a push for every notification it
 * creates (supabase/migrations/20261221120000_push_notifications.sql); this
 * file only tells the server where to send them.
 *
 * Pushes need a real phone and an installed build (APK): the web preview and
 * emulators skip all of this.
 */

const TOKEN_KEY = 'hsga.push.token';
const CHANNEL_ID = 'default';

const supported = Platform.OS === 'android' || Platform.OS === 'ios';

if (supported) {
  // Show pushes that arrive while the app is open, too.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

function projectId(): string | undefined {
  return Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
}

export const pushService = {
  /**
   * Asks for permission (once; Android 13+ shows a prompt) and registers this
   * phone for the signed-in user. Quietly does nothing when not allowed,
   * offline or unsupported: in-app notifications still work.
   */
  async register(): Promise<void> {
    if (!supported || !Device.isDevice) return;
    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: 'HSGA notifications',
          importance: Notifications.AndroidImportance.HIGH,
        });
      }
      let permission = await Notifications.getPermissionsAsync();
      if (!permission.granted && permission.canAskAgain) {
        permission = await Notifications.requestPermissionsAsync();
      }
      if (!permission.granted) return;

      const id = projectId();
      if (!id) return;
      const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
      const { error } = await supabase.rpc('register_push_device', {
        p_token: token,
        p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
      });
      if (!error) await AsyncStorage.setItem(TOKEN_KEY, token);
    } catch {
      // No signal, or the push service is unreachable: try again next launch.
    }
  },

  /** Stops pushes to this phone. Call while still signed in (before signOut). */
  async unregister(): Promise<void> {
    if (!supported) return;
    try {
      const token = await AsyncStorage.getItem(TOKEN_KEY);
      if (!token) return;
      await AsyncStorage.removeItem(TOKEN_KEY);
      await supabase.rpc('unregister_push_device', { p_token: token });
    } catch {
      // Offline: the server drops the phone when another user signs in on it,
      // when the push service reports it gone, or after 60 days unseen.
    }
  },

  /** The notification a tapped push belongs to, if any. */
  notificationIdOf(response: Notifications.NotificationResponse | null | undefined): string | null {
    const id = response?.notification.request.content.data?.notificationId;
    return typeof id === 'string' ? id : null;
  },
};
