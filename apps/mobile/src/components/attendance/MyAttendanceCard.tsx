import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { Card, CardBody } from '@/components/ui';
import { Palette, Spacing, Typography } from '@/constants/theme';
import { MyAttendance } from '@/services/types';

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

/** The leader's own attendance this month, from their check-ins. */
export const MyAttendanceCard: React.FC<{ mine: MyAttendance }> = ({ mine }) => (
  <Card>
    <CardBody style={styles.body}>
      <Text style={styles.title} accessibilityRole="header">
        My attendance this month
      </Text>
      <Text style={styles.count}>{days(mine.daysAtSchool)} at school</Text>
      {mine.daysToCheck > 0 ? (
        <Text style={styles.check}>
          {days(mine.daysToCheck)} to check: the check-in was from outside the school area, or without a location we can
          check.
        </Text>
      ) : null}
      <Text style={styles.hint}>Counted from your check-ins at the school.</Text>
    </CardBody>
  </Card>
);

const styles = StyleSheet.create({
  body: { padding: Spacing.lg, gap: Spacing.xs },
  title: { fontSize: Typography.fontSizes.sm, fontWeight: Typography.fontWeights.semibold, color: Palette.slate700 },
  count: { fontSize: Typography.fontSizes.lg, fontWeight: Typography.fontWeights.bold, color: Palette.navy800 },
  check: { fontSize: Typography.fontSizes.xs, color: Palette.slate700 },
  hint: { fontSize: Typography.fontSizes.xs, color: Palette.slate500 },
});
