import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  FileText,
  MapPin,
  Send,
  Shield,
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
  evidence: LocationEvidence;
  validation: GeofenceValidationResult;
  roster: ScoutAttendanceItem[];
  onSubmit: (simulateFailure: boolean) => void;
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
  const [simulateFailure, setSimulateFailure] = useState(false);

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
            <Text style={styles.headerTitle}>Review & Confirm Submission</Text>
            <Text style={styles.headerSubtitle}>Official Session Sign-off</Text>
          </View>
        </View>

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
          {/* Explicit Mock Disclaimers Banner */}
          <View style={styles.mockDisclaimer}>
            <AlertTriangle size={16} color={Palette.amber700} style={styles.disclaimerIcon} />
            <Text style={styles.disclaimerText}>
              Frontend Prototype Mode: This action exercises UI state transitions. No real attendance record will be committed to production database.
            </Text>
          </View>

          {/* Session Summary Card */}
          <Card style={styles.card}>
            <CardBody style={styles.cardBody}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardHeading}>Session Overview</Text>
                <StatusBadge label="Ready to Submit" variant="info" size="sm" />
              </View>

              <Text style={styles.sessionTitle}>{session.title}</Text>
              <Text style={styles.metaRow}>
                {session.displayDate} • {session.timeWindow}
              </Text>

              <View style={styles.divider} />

              <View style={styles.detailRow}>
                <Text style={styles.detailKey}>Unit Leader:</Text>
                <Text style={styles.detailVal}>{submittingLeaderName}</Text>
              </View>

              <View style={styles.detailRow}>
                <Text style={styles.detailKey}>Designated Campus:</Text>
                <Text style={styles.detailVal}>{session.geofenceLocationName}</Text>
              </View>
            </CardBody>
          </Card>

          {/* Verified Geofence Evidence Card */}
          <Card style={styles.card}>
            <CardBody style={styles.cardBody}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardHeading}>Verified GPS Location</Text>
                <StatusBadge label="Validated" variant="success" size="sm" />
              </View>

              <View style={styles.gpsGrid}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Coordinates:</Text>
                  <Text style={styles.detailVal}>
                    {evidence.latitude.toFixed(5)}° N, {evidence.longitude.toFixed(5)}° E
                  </Text>
                </View>

                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>GPS Fix Accuracy:</Text>
                  <Text style={styles.detailVal}>±{evidence.accuracy.toFixed(1)} metres</Text>
                </View>

                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Distance from Center:</Text>
                  <Text style={[styles.detailVal, styles.greenText]}>
                    {validation.calculatedDistanceMetres}m (Within {validation.geofenceRadiusMetres}m limit)
                  </Text>
                </View>

                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Capture Timestamp:</Text>
                  <Text style={styles.detailVal}>{validation.fixTimestamp}</Text>
                </View>
              </View>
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
                  <Text style={styles.absentTitle}>Absent Scouts Flagged:</Text>
                  {absentScouts.map((scout) => (
                    <View key={scout.studentId} style={styles.absentRow}>
                      <UserX size={14} color={Palette.dangerText} style={styles.absentIcon} />
                      <View style={styles.absentTextContainer}>
                        <Text style={styles.absentName}>{scout.fullName}</Text>
                        <Text style={styles.absentMeta}>
                          {scout.memberId} • {scout.patrolName}
                          {scout.remarks ? ` (${scout.remarks})` : ''}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}
            </CardBody>
          </Card>

          {/* Testing Control: Simulate Failure Toggle */}
          <View style={styles.testControlBox}>
            <Pressable
              onPress={() => setSimulateFailure(!simulateFailure)}
              style={styles.toggleRow}>
              <View
                style={[
                  styles.checkbox,
                  simulateFailure && styles.checkboxChecked,
                ]}>
                {simulateFailure ? (
                  <CheckCircle2 size={14} color={Palette.white} />
                ) : null}
              </View>
              <Text style={styles.toggleText}>
                Test Mode: Simulate Network Submission Failure (to test retry state)
              </Text>
            </Pressable>
          </View>

          {/* Action Submission Buttons */}
          <View style={styles.actions}>
            <Button
              label={simulateFailure ? 'Submit (Will Trigger Failure Test)' : 'Confirm & Commit Official Attendance'}
              onPress={() => onSubmit(simulateFailure)}
              variant={simulateFailure ? 'danger' : 'primary'}
              size="lg"
              leftIcon={<Send size={18} color={Palette.white} />}
              style={styles.submitBtn}
            />

            <Button
              label="Return to Edit Roster"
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
  mockDisclaimer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.amber50,
    borderWidth: 1,
    borderColor: Palette.amber100,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  disclaimerIcon: {
    marginRight: Spacing.sm,
  },
  disclaimerText: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.amber700,
    lineHeight: 16,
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
  testControlBox: {
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Palette.slate400,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
    backgroundColor: Palette.white,
  },
  checkboxChecked: {
    backgroundColor: Palette.dangerText,
    borderColor: Palette.dangerText,
  },
  toggleText: {
    flex: 1,
    fontSize: 11,
    color: Palette.slate700,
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
