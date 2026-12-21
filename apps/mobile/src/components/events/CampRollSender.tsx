import React, { useEffect } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { CloudOff, TriangleAlert } from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { useCampRolls } from '@/hooks/use-camp-rolls';
import { campRollQueue } from '@/services/campRollQueue';

const RETRY_MS = 30_000;

/**
 * Sends the camp rolls saved on this phone: when the app opens, when it comes
 * back to the front, and every 30 seconds while any are waiting. Only while
 * the app is open; nothing runs in the background. Renders nothing.
 */
export function CampRollSender({ userId }: { userId: string }) {
  useEffect(() => {
    let stopped = false;
    const run = () => {
      if (!stopped && AppState.currentState !== 'background') void campRollQueue.sendWaiting(userId);
    };
    run();
    const timer = setInterval(() => {
      void campRollQueue.list(userId).then((items) => {
        if (items.some((i) => i.state === 'waiting')) run();
      });
    }, RETRY_MS);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') run();
    });
    return () => {
      stopped = true;
      clearInterval(timer);
      subscription.remove();
    };
  }, [userId]);
  return null;
}

const plural = (n: number) => (n === 1 ? 'camp roll' : 'camp rolls');

/** "2 camp rolls waiting for signal" / "1 camp roll could not be sent", linking to the camp. */
export function CampRollNotice({ userId }: { userId: string }) {
  const router = useRouter();
  const items = useCampRolls(userId);
  const waiting = items.filter((i) => i.state === 'waiting');
  const failed = items.filter((i) => i.state === 'failed');
  if (waiting.length === 0 && failed.length === 0) return null;

  const first = failed[0] ?? waiting[0];
  const text =
    failed.length > 0
      ? `${failed.length} ${plural(failed.length)} could not be sent. Open the camp to see why.`
      : `${waiting.length} ${plural(waiting.length)} saved on this phone, waiting for signal to send.`;
  const Icon = failed.length > 0 ? TriangleAlert : CloudOff;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      onPress={() => router.push({ pathname: '/camps-events', params: { eventId: first.eventId } })}>
      <View style={[styles.box, failed.length > 0 ? styles.failed : styles.waiting]}>
        <Icon size={16} color={failed.length > 0 ? Palette.dangerText : Palette.warningText} />
        <Text style={[styles.text, failed.length > 0 ? styles.failedText : styles.waitingText]}>{text}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  waiting: { backgroundColor: Palette.warningBg, borderColor: Palette.warningBorder },
  failed: { backgroundColor: Palette.dangerBg, borderColor: Palette.dangerBorder },
  text: { flex: 1, fontSize: Typography.fontSizes.sm, lineHeight: Typography.lineHeights.sm },
  waitingText: { color: Palette.warningText },
  failedText: { color: Palette.dangerText },
});
