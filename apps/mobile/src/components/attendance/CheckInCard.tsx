import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, MapPin } from 'lucide-react-native';

import { Button, Card, CardBody, StatusBadge } from '@/components/ui';
import { Palette, Spacing, Typography } from '@/constants/theme';
import { bestCheckIn, checkInTime, type CheckInSchool } from '@/services/checkInService';

/** One school: whether the leader has checked in today, and the button to do it. */
export const CheckInCard: React.FC<{ school: CheckInSchool; onCheckIn: () => void }> = ({ school, onCheckIn }) => {
  const done = bestCheckIn(school);
  const { place } = school;
  return (
    <Card variant="accentBorder" accentColor={done?.proven ? Palette.green700 : Palette.navy800} style={styles.card}>
      <CardBody style={styles.body}>
        <View style={styles.row}>
          <Text style={styles.school} accessibilityRole="header">
            {school.name}
          </Text>
          <StatusBadge
            label={done?.proven ? 'Checked in' : done ? 'To be looked at' : 'Not yet today'}
            variant={done?.proven ? 'success' : 'warning'}
            size="sm"
          />
        </View>
        <Text style={styles.unit}>{school.unitNames}</Text>

        {done?.proven ? (
          <View style={styles.done}>
            <CheckCircle2 size={18} color={Palette.green700} />
            <Text style={styles.doneText}>You checked in at {checkInTime(done.at)}.</Text>
          </View>
        ) : (
          <>
            <Text style={styles.text}>
              {done
                ? `Your check-in at ${checkInTime(done.at)} did not show you at the school. Check in again when you are there.`
                : 'Tap the button when you reach the school.'}
            </Text>
            <Button
              label={done ? 'Check in again' : 'Check in'}
              onPress={onCheckIn}
              size="lg"
              leftIcon={<MapPin size={18} color={Palette.white} />}
              accessibilityHint="Reads your location once"
            />
            <Text style={styles.hint}>
              Your phone’s location is read once, now, and never in the background.{' '}
              {place.latitude === null
                ? 'This school’s location has not been approved yet, so it cannot be checked.'
                : `You must be within ${place.radiusMetres} m of the school.`}
            </Text>
          </>
        )}
      </CardBody>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: { marginBottom: Spacing.md },
  body: { padding: Spacing.lg, gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: Spacing.sm },
  school: {
    flex: 1,
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  unit: { fontSize: Typography.fontSizes.xs, color: Palette.slate500 },
  text: { fontSize: Typography.fontSizes.sm, color: Palette.slate700, lineHeight: 20 },
  hint: { fontSize: Typography.fontSizes.xs, color: Palette.slate500, lineHeight: 18 },
  done: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  doneText: { flex: 1, fontSize: Typography.fontSizes.md, color: Palette.slate800 },
});
