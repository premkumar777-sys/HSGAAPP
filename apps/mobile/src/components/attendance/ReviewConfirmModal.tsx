import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ChevronLeft,
  Send,
  UserX,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Button, Card, CardBody, StatusBadge } from '@/components/ui';
import {
  AttendanceSession,
  GeofenceValidationResult,
  LocationEvidence,
  ScoutAttendanceItem,
} from '@/services/types';

interface ReviewConfirmModalProps {
  visible: boolean;
  session: AttendanceSession;
  /** Null when the roll goes ahead without a location (flagged on the server). */
  evidence: LocationEvidence | null;
  validation: GeofenceValidationResult | null;
  roster: ScoutAttendanceItem[];
  onSubmit: () => void;
  onBack: () => void;
  submittingLeaderName: string;
}

export const ReviewConfirmModal: React.FC<ReviewConfirmModalProps> = ({
  visible,
  session,
  evidence,
  validation,
  roster,
  onSubmit,
  onBack,
  submittingLeaderName,
}) => {
  const inside = validation?.isWithinGeofence ?? false;
  const locationBadge = !evidence
    ? { label: 'No location', variant: 'warning' as const }
    : !session.isGeofenceActive
      ? { label: 'Not checked', variant: 'neutral' as const }
      : inside
        ? { label: 'Inside', variant: 'success' as const }
        : { label: 'Outside', variant: 'warning' as const };

  const presentScouts = roster.filter((r) => r.status === 'present');
  const absentScouts = roster.filter((r) => r.status === 'absent');
  const leaveScouts = roster.filter((r) => r.status === 'leave');

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <View style={styles.container}>
        {/* Modal Header */}
        <View style={styles.header}>
          <Pressable
            onPress={onBack}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Back to Roster Edit"
            style={styles.backBtn}>
            <ChevronLeft size={22} color={Palette.navy800} />
          </Pressable>
          <View style={styles.headerTitleBlock}>
            <Text style={styles.headerTitle}>Review Attendance</Text>
            <Text style={styles.headerSubtitle}>Check before submitting: it cannot be changed from the app afterwards</Text>
          </View>
        </View>

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
          {/* Session Summary Card */}
          <Card style={styles.card}>
            <CardBody style={styles.cardBody}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardHeading}>Session Overview</Text>
                <StatusBadge label="Ready to Submit" variant="info" size="sm" />
              </View>

              <Text style={styles.sessionTitle}>{session.title}</Text>
              <Text style={styles.metaRow}>
                {session.displayDate} • {session.unitName}
              </Text>

              <View style={styles.divider} />

              <View style={styles.detailRow}>
                <Text style={styles.detailKey}>Submitted by:</Text>
                <Text style={styles.detailVal}>{submittingLeaderName}</Text>
              </View>

              <View style={styles.detailRow}>
                <Text style={styles.detailKey}>School:</Text>
                <Text style={styles.detailVal}>{session.geofenceLocationName}</Text>
              </View>
            </CardBody>
          </Card>

          {/* Location sent with the roll */}
          <Card style={styles.card}>
            <CardBody style={styles.cardBody}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardHeading}>Location</Text>
                <StatusBadge label={locationBadge.label} variant={locationBadge.variant} size="sm" />
              </View>

              {evidence && validation ? (
                <View style={styles.gpsGrid}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Accuracy:</Text>
                    <Text style={styles.detailVal}>±{Math.round(evidence.accuracy)} m</Text>
                  </View>
                  {session.isGeofenceActive ? (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailKey}>Distance from school:</Text>
                      <Text style={[styles.detailVal, inside ? styles.greenText : null]}>
                        about {Math.round(validation.calculatedDistanceMetres)} m (limit {validation.geofenceRadiusMetres} m)
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Taken at:</Text>
                    <Text style={styles.detailVal}>{validation.fixTimestamp}</Text>
                  </View>
                </View>
              ) : (
                <Text style={styles.metaRow}>
                  No location will be sent. The roll is recorded and flagged for review.
                </Text>
              )}
              {evidence && session.isGeofenceActive && !inside ? (
                <Text style={styles.metaRow}>
                  The server checks the location again. Outside the school area the roll is flagged for review.
                </Text>
              ) : null}
            </CardBody>
          </Card>

          {/* Roll Count Breakdown Card */}
          <Card style={styles.card}>
            <CardBody style={styles.cardBody}>
              <Text style={styles.cardHeading}>Roll Call Summary</Text>

              <View style={styles.tallyRow}>
                <View style={styles.tallyPillGreen}>
                  <Text style={styles.tallyCountGreen}>{presentScouts.length}</Text>
                  <Text style={styles.tallyLabel}>Present</Text>
                </View>

                <View style={styles.tallyPillRed}>
                  <Text style={styles.tallyCountRed}>{absentScouts.length}</Text>
                  <Text style={styles.tallyLabel}>Absent</Text>
                </View>

                {leaveScouts.length > 0 ? (
                  <View style={styles.tallyPillAmber}>
                    <Text style={styles.tallyCountAmber}>{leaveScouts.length}</Text>
                    <Text style={styles.tallyLabel}>On Leave</Text>
                  </View>
                ) : null}
              </View>

              {/* Absent Scouts Roster */}
              {absentScouts.length > 0 ? (
                <View style={styles.absentSection}>
                  <Text style={styles.absentTitle}>Absent:</Text>
                  {absentScouts.map((scout) => (
                    <View key={scout.studentId} style={styles.absentRow}>
                      <UserX size={14} color={Palette.dangerText} style={styles.absentIcon} />
                      <View style={styles.absentTextContainer}>
                        <Text style={styles.absentName}>{scout.fullName}</Text>
                        <Text style={styles.absentMeta}>
                          {scout.memberId}
                          {scout.classLabel ? ` • ${scout.classLabel}` : ''}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}
            </CardBody>
          </Card>

          {/* Action Submission Buttons */}
          <View style={styles.actions}>
            <Button
              label="Submit Attendance"
              onPress={onSubmit}
              variant="primary"
              size="lg"
              leftIcon={<Send size={18} color={Palette.white} />}
              style={styles.submitBtn}
            />

            <Button
              label="Back to the Roll"
              onPress={onBack}
              variant="outline"
              size="md"
              style={styles.editBtn}
            />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.slate50,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Palette.white,
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate200,
  },
  backBtn: {
    padding: Spacing.xs,
    marginRight: Spacing.sm,
  },
  headerTitleBlock: {
    flex: 1,
  },
  headerTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  headerSubtitle: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  card: {
    backgroundColor: Palette.white,
    marginBottom: Spacing.md,
  },
  cardBody: {
    padding: Spacing.lg,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  cardHeading: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate500,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sessionTitle: {
    fontSize: Typography.fontSizes.md,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    marginTop: 2,
  },
  metaRow: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: Palette.slate100,
    marginVertical: Spacing.md,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  detailKey: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
  },
  detailVal: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate800,
  },
  greenText: {
    color: Palette.green700,
  },
  gpsGrid: {
    marginTop: Spacing.xs,
  },
  tallyRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  tallyPillGreen: {
    flex: 1,
    backgroundColor: Palette.green50,
    borderColor: Palette.green100,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    alignItems: 'center',
  },
  tallyCountGreen: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.green800,
  },
  tallyPillRed: {
    flex: 1,
    backgroundColor: Palette.dangerBg,
    borderColor: Palette.dangerBorder,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    alignItems: 'center',
  },
  tallyCountRed: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.dangerText,
  },
  tallyPillAmber: {
    flex: 1,
    backgroundColor: Palette.amber50,
    borderColor: Palette.amber100,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    alignItems: 'center',
  },
  tallyCountAmber: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.amber700,
  },
  tallyLabel: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    marginTop: 2,
  },
  absentSection: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Palette.slate100,
  },
  absentTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate700,
    marginBottom: Spacing.xs,
  },
  absentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
  },
  absentIcon: {
    marginRight: Spacing.xs,
  },
  absentTextContainer: {
    flex: 1,
  },
  absentName: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate800,
  },
  absentMeta: {
    fontSize: 10,
    color: Palette.slate500,
  },
  actions: {
    gap: Spacing.sm,
  },
  submitBtn: {
    width: '100%',
  },
  editBtn: {
    width: '100%',
  },
});
