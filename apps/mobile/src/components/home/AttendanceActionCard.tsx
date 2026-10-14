import React from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Clock, MapPin, QrCode } from 'lucide-react-native';
import { useRouter } from 'expo-router';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Button, Card, CardBody, CardFooter, StatusBadge } from '@/components/ui';
import { AttendanceSession } from '@/services/types';

interface AttendanceActionCardProps {
  session: AttendanceSession;
}

export const AttendanceActionCard: React.FC<AttendanceActionCardProps> = ({ session }) => {
  const router = useRouter();

  const handleTakeAttendance = () => {
    // Navigates to dedicated attendance workflow screen
    router.push('/(tabs)/attendance');
  };

  const isMarked = session.status === 'marked';

  return (
    <Card variant="accentBorder" accentColor={Palette.navy800} style={styles.card}>
      <CardBody style={styles.body}>
        {/* Top meta: Session Type & Status Badge */}
        <View style={styles.topRow}>
          <Text style={styles.dateLabel}>{session.displayDate}</Text>
          <StatusBadge
            label={isMarked ? 'Attendance Recorded' : 'Pending for Today'}
            variant={isMarked ? 'success' : 'warning'}
            size="sm"
          />
        </View>

        {/* Primary Title */}
        <Text style={styles.sessionTitle}>{session.title}</Text>

        {/* Operational Context Details */}
        <View style={styles.detailsGrid}>
          <View style={styles.detailItem}>
            <Clock size={14} color={Palette.slate500} style={styles.detailIcon} />
            <Text style={styles.detailText}>
              {isMarked && session.markedAt
                ? `Recorded at ${session.markedAt} (Window: ${session.timeWindow})`
                : `Time Window: ${session.timeWindow}`}
            </Text>
          </View>

          <View style={styles.detailItem}>
            <MapPin size={14} color={Palette.green700} style={styles.detailIcon} />
            <Text style={styles.detailText} numberOfLines={1}>
              {session.geofenceLocationName} ({session.geofenceRadiusMetres}m perimeter)
            </Text>
          </View>

          {isMarked ? (
            <View style={styles.markedRollRow}>
              <Text style={styles.markedRollText}>
                Roll Summary: <Text style={styles.greenText}>{session.presentCount ?? 36} Present</Text> • <Text style={styles.redText}>{session.absentCount ?? 2} Absent</Text>
              </Text>
            </View>
          ) : null}
        </View>
      </CardBody>

      {/* Prominent Context-Aware Action Button */}
      <CardFooter style={styles.footer}>
        <Button
          label={isMarked ? 'View Attendance Summary' : 'Mark Today’s Attendance'}
          onPress={handleTakeAttendance}
          variant={isMarked ? 'outline' : 'primary'}
          size="md"
          leftIcon={<QrCode size={18} color={isMarked ? Palette.slate800 : Palette.white} />}
          style={styles.actionButton}
          accessibilityHint="Navigates to attendance session check-in with geofence verification"
        />

        <Text style={styles.invariantNotice}>
          Notice: Foreground GPS and school perimeter geofence are validated only upon initiating check-in.
        </Text>
      </CardFooter>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
  },
  body: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  dateLabel: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    fontWeight: Typography.fontWeights.medium,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sessionTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    marginTop: Spacing.xs,
    marginBottom: Spacing.md,
    lineHeight: Typography.lineHeights.lg,
  },
  detailsGrid: {
    backgroundColor: Palette.slate50,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 3,
  },
  detailIcon: {
    marginRight: Spacing.sm,
  },
  detailText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate700,
    fontWeight: Typography.fontWeights.medium,
    flex: 1,
  },
  markedRollRow: {
    marginTop: Spacing.xs,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Palette.slate200,
  },
  markedRollText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate700,
    fontWeight: Typography.fontWeights.semibold,
  },
  greenText: {
    color: Palette.green700,
  },
  redText: {
    color: Palette.dangerText,
  },
  footer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    backgroundColor: Palette.white,
  },
  actionButton: {
    width: '100%',
  },
  invariantNotice: {
    fontSize: 10,
    color: Palette.slate400,
    textAlign: 'center',
    marginTop: Spacing.sm,
    lineHeight: 14,
  },
});
