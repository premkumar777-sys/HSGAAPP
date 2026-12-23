import React from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Clock, Info, MapPin, Navigation, ShieldCheck } from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Button, Card, CardBody, CardFooter, StatusBadge } from '@/components/ui';
import { AttendanceSession } from '@/services/types';

interface AttendanceOverviewCardProps {
  session: AttendanceSession;
  onInitiateCheckIn: () => void;
}

export const AttendanceOverviewCard: React.FC<AttendanceOverviewCardProps> = ({
  session,
  onInitiateCheckIn,
}) => {
  const isMarked = session.status === 'marked';

  return (
    <Card style={styles.card} variant="accentBorder" accentColor={Palette.navy800}>
      <CardBody style={styles.cardBody}>
        {/* Top Header */}
        <View style={styles.topRow}>
          <Text style={styles.dateLabel}>{session.displayDate}</Text>
          <StatusBadge
            label={isMarked ? 'Recorded for Today' : 'Pending Check-In'}
            variant={isMarked ? 'success' : 'warning'}
            size="sm"
          />
        </View>

        <Text style={styles.title}>{session.title}</Text>

        {/* Operational Scope */}
        <View style={styles.infoBox}>
          <View style={styles.infoRow}>
            <Clock size={16} color={Palette.slate500} style={styles.infoIcon} />
            <Text style={styles.infoText}>Unit: {session.unitName}</Text>
          </View>

          <View style={styles.infoRow}>
            <MapPin size={16} color={Palette.green700} style={styles.infoIcon} />
            <Text style={styles.infoText}>
              {session.isGeofenceActive
                ? `Area: within ${session.geofenceRadiusMetres} m of ${session.geofenceLocationName}`
                : `${session.geofenceLocationName}: school location not approved yet, so the area cannot be checked`}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <ShieldCheck size={16} color={Palette.navy800} style={styles.infoIcon} />
            <Text style={styles.infoText}>
              Roll: {session.memberCount} active {session.memberCount === 1 ? 'member' : 'members'} in this unit
            </Text>
          </View>
        </View>

        {/* Clear Explanation of Foreground Permission */}
        {!isMarked ? (
          <View style={styles.explanationBox}>
            <Info size={18} color={Palette.navy800} style={styles.explanationIcon} />
            <View style={styles.explanationTextContainer}>
              <Text style={styles.explanationTitle}>Your location is checked once</Text>
              <Text style={styles.explanationText}>
                When you tap the button below, your phone’s location is read once and sent with the roll. It is never
                tracked in the background. The roll also counts as your own attendance for the day.{' '}
                {session.geofenceMode === 'block'
                  ? 'HSGA does not accept rolls taken outside the school area.'
                  : 'Rolls taken outside the school area are accepted but flagged for review.'}
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.markedSuccessBox}>
            <ShieldCheck size={18} color={Palette.green700} style={styles.explanationIcon} />
            <View style={styles.explanationTextContainer}>
              <Text style={styles.markedTitle}>Attendance Recorded</Text>
              <Text style={styles.markedText}>
                Recorded at {session.markedAt} • {session.presentCount ?? 0} present, {session.absentCount ?? 0} absent,{' '}
                {session.leaveCount ?? 0} on leave.
                {session.geofenceResult === 'outside' ? ' Flagged: taken outside the school area.' : ''}
                {session.geofenceResult === 'no_location' ? ' Flagged: submitted without a location.' : ''}
              </Text>
              <Text style={styles.markedText}>
                Corrections are made by your School Coordinator on the HSGA web portal.
              </Text>
            </View>
          </View>
        )}
      </CardBody>

      {!isMarked ? (
        <CardFooter style={styles.cardFooter}>
          <Button
            label={session.memberCount === 0 ? 'No members to mark' : 'Check Location & Mark Attendance'}
            onPress={onInitiateCheckIn}
            disabled={session.memberCount === 0}
            variant="primary"
            size="lg"
            leftIcon={<Navigation size={18} color={Palette.white} />}
            style={styles.actionBtn}
            accessibilityHint="Reads your location once and opens the roll"
          />
        </CardFooter>
      ) : null}
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.white,
    marginBottom: Spacing.lg,
  },
  cardBody: {
    padding: Spacing.lg,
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
    fontWeight: Typography.fontWeights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    marginVertical: Spacing.xs,
    lineHeight: Typography.lineHeights.lg,
  },
  infoBox: {
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    padding: Spacing.md,
    marginVertical: Spacing.md,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 3,
  },
  infoIcon: {
    marginRight: Spacing.sm,
  },
  infoText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate700,
    fontWeight: Typography.fontWeights.medium,
    flex: 1,
  },
  explanationBox: {
    flexDirection: 'row',
    backgroundColor: Palette.navy50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.navy100,
    padding: Spacing.md,
    marginTop: Spacing.xs,
  },
  explanationIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  explanationTextContainer: {
    flex: 1,
  },
  explanationTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
    marginBottom: 2,
  },
  explanationText: {
    fontSize: 11,
    color: Palette.slate600,
    lineHeight: 16,
  },
  markedSuccessBox: {
    flexDirection: 'row',
    backgroundColor: Palette.green50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.green100,
    padding: Spacing.md,
    marginTop: Spacing.xs,
  },
  markedTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.green800,
    marginBottom: 2,
  },
  markedText: {
    fontSize: 11,
    color: Palette.slate600,
    lineHeight: 16,
  },
  cardFooter: {
    padding: Spacing.lg,
    backgroundColor: Palette.white,
  },
  actionBtn: {
    width: '100%',
  },
});
