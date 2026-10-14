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
  onResetSession?: () => void;
}

export const AttendanceOverviewCard: React.FC<AttendanceOverviewCardProps> = ({
  session,
  onInitiateCheckIn,
  onResetSession,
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
            <Text style={styles.infoText}>Time Window: {session.timeWindow}</Text>
          </View>

          <View style={styles.infoRow}>
            <MapPin size={16} color={Palette.green700} style={styles.infoIcon} />
            <Text style={styles.infoText}>
              Perimeter: {session.geofenceLocationName} ({session.geofenceRadiusMetres}m radius)
            </Text>
          </View>

          <View style={styles.infoRow}>
            <ShieldCheck size={16} color={Palette.navy800} style={styles.infoIcon} />
            <Text style={styles.infoText}>
              Roster: {session.memberCount} Scouts registered for this session
            </Text>
          </View>
        </View>

        {/* Clear Explanation of Foreground Permission */}
        {!isMarked ? (
          <View style={styles.explanationBox}>
            <Info size={18} color={Palette.navy800} style={styles.explanationIcon} />
            <View style={styles.explanationTextContainer}>
              <Text style={styles.explanationTitle}>Foreground Location Requirement</Text>
              <Text style={styles.explanationText}>
                HSGA State Regulations mandate that attendance requires proof of physical presence within the designated campus boundary ({session.geofenceRadiusMetres}m). Location is requested strictly when you tap the action button below, and is never tracked in the background.
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.markedSuccessBox}>
            <ShieldCheck size={18} color={Palette.green700} style={styles.explanationIcon} />
            <View style={styles.explanationTextContainer}>
              <Text style={styles.markedTitle}>Attendance Recorded</Text>
              <Text style={styles.markedText}>
                Recorded at {session.markedAt ?? '08:30 AM'} • {session.presentCount ?? 36} Present, {session.absentCount ?? 2} Absent.
              </Text>
            </View>
          </View>
        )}
      </CardBody>

      <CardFooter style={styles.cardFooter}>
        <Button
          label={isMarked ? 'Review / Re-mark Session' : 'Begin Verification & Mark Attendance'}
          onPress={onInitiateCheckIn}
          variant={isMarked ? 'outline' : 'primary'}
          size="lg"
          leftIcon={<Navigation size={18} color={isMarked ? Palette.navy800 : Palette.white} />}
          style={styles.actionBtn}
          accessibilityHint="Starts foreground location capture and opens attendance checklist"
        />

        {isMarked && onResetSession ? (
          <Button
            label="Reset Test Session"
            onPress={onResetSession}
            variant="ghost"
            size="sm"
            style={styles.resetBtn}
          />
        ) : null}
      </CardFooter>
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
  resetBtn: {
    marginTop: Spacing.xs,
    alignSelf: 'center',
  },
});
