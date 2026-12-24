import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react-native';

import { Button, Card, CardBody } from '@/components/ui';
import { Palette, Spacing, Typography } from '@/constants/theme';
import { checkInTime, type CheckInResult } from '@/services/checkInService';

function describe(result: CheckInResult, schoolName: string): { title: string; text: string } {
  const away = `about ${Math.round(result.distanceMetres ?? 0)} m from the school (limit ${result.radiusMetres} m)`;
  if (result.already) {
    return { title: 'Already checked in', text: `You checked in at ${schoolName} at ${checkInTime(result.at)} today.` };
  }
  if (result.blocked) {
    return {
      title: 'Check-in not accepted',
      text:
        result.geofenceResult === 'no_location'
          ? 'HSGA needs your location to accept a check-in, and none was sent.'
          : `You were ${away}. Check in again when you are at the school.`,
    };
  }
  if (result.proven) return { title: 'Checked in', text: `${schoolName}, ${checkInTime(result.at)}.` };
  const saved = `Saved at ${checkInTime(result.at)}, but it does not count as a day at school yet: `;
  switch (result.geofenceResult) {
    case 'outside':
      return { title: 'Saved, to be looked at', text: `${saved}you were ${away}. Check in again when you are there.` };
    case 'no_location':
      return { title: 'Saved, to be looked at', text: `${saved}no location was sent.` };
    case 'no_geofence':
      return { title: 'Saved, to be looked at', text: `${saved}HSGA has not approved this school’s location.` };
    default:
      return { title: 'Saved, to be looked at', text: `${saved}the phone reported a test location.` };
  }
}

/** What the server answered. Success is shown only after it did. */
export const CheckInResultCard: React.FC<{
  schoolName: string;
  sending: boolean;
  result: CheckInResult | null;
  error: string;
  onRetry: () => void;
  onDone: () => void;
}> = ({ schoolName, sending, result, error, onRetry, onDone }) => {
  if (sending) {
    return (
      <Card>
        <CardBody style={styles.body}>
          <ActivityIndicator size="large" color={Palette.navy800} />
          <Text style={styles.text}>Checking in…</Text>
        </CardBody>
      </Card>
    );
  }
  if (error || !result) {
    return (
      <Card>
        <CardBody style={styles.body}>
          <XCircle size={44} color={Palette.dangerText} />
          <Text style={styles.title} accessibilityRole="header">
            Not checked in
          </Text>
          <Text style={styles.text}>{error}</Text>
          <View style={styles.buttons}>
            <Button label="Try again" onPress={onRetry} size="lg" />
            <Button label="Back" onPress={onDone} variant="outline" />
          </View>
        </CardBody>
      </Card>
    );
  }
  const { title, text } = describe(result, schoolName);
  return (
    <Card>
      <CardBody style={styles.body}>
        {result.proven ? (
          <CheckCircle2 size={44} color={Palette.green700} />
        ) : result.blocked ? (
          <XCircle size={44} color={Palette.dangerText} />
        ) : (
          <AlertTriangle size={44} color={Palette.amber600} />
        )}
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <Text style={styles.text}>{text}</Text>
        <View style={styles.buttons}>
          <Button label="Done" onPress={onDone} size="lg" />
        </View>
      </CardBody>
    </Card>
  );
};

const styles = StyleSheet.create({
  body: { padding: Spacing.xl, alignItems: 'center', gap: Spacing.md },
  title: { fontSize: Typography.fontSizes.xl, fontWeight: Typography.fontWeights.bold, color: Palette.navy800 },
  text: { fontSize: Typography.fontSizes.sm, color: Palette.slate700, textAlign: 'center', lineHeight: 20 },
  buttons: { alignSelf: 'stretch', gap: Spacing.sm, marginTop: Spacing.sm },
});
