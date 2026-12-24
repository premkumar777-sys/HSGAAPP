import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MapPin } from 'lucide-react-native';

import { Button, Card, CardBody, StatusBadge } from '@/components/ui';
import { Palette, Spacing, Typography } from '@/constants/theme';
import { bestCheckIn, checkInTime, type CheckInSchool } from '@/services/checkInService';

/** Home screen: whether the leader has checked in at this school today. */
export const CheckInActionCard: React.FC<{ school: CheckInSchool }> = ({ school }) => {
  const router = useRouter();
  const done = bestCheckIn(school);
  return (
    <Card variant="accentBorder" accentColor={done?.proven ? Palette.green700 : Palette.navy800} style={styles.card}>
      <CardBody style={styles.body}>
        <View style={styles.row}>
          <Text style={styles.label}>My attendance today</Text>
          <StatusBadge
            label={done?.proven ? 'Checked in' : done ? 'To be looked at' : 'Not yet'}
            variant={done?.proven ? 'success' : 'warning'}
            size="sm"
          />
        </View>
        <Text style={styles.school}>{school.name}</Text>
        {done ? <Text style={styles.text}>Checked in at {checkInTime(done.at)}</Text> : null}
        {done?.proven ? null : (
          <Button
            label={done ? 'Check in again' : 'Check in at the school'}
            onPress={() => router.push('/(tabs)/attendance')}
            leftIcon={<MapPin size={18} color={Palette.white} />}
            style={styles.button}
          />
        )}
      </CardBody>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: { marginHorizontal: Spacing.lg, marginTop: Spacing.md },
  body: { padding: Spacing.lg, gap: Spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: Typography.fontSizes.xs, fontWeight: Typography.fontWeights.medium, color: Palette.slate500 },
  school: { fontSize: Typography.fontSizes.lg, fontWeight: Typography.fontWeights.bold, color: Palette.navy800 },
  text: { fontSize: Typography.fontSizes.sm, color: Palette.slate700 },
  button: { marginTop: Spacing.sm },
});
