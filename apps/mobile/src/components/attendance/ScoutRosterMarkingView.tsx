import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CheckCheck, CheckCircle2, ChevronRight, Shield, UserX, Users } from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, Card, CardBody, CardFooter, StatusBadge } from '@/components/ui';
import { ScoutAttendanceItem, ScoutAttendanceStatus } from '@/services/types';

interface ScoutRosterMarkingViewProps {
  roster: ScoutAttendanceItem[];
  onRosterChange: (updatedRoster: ScoutAttendanceItem[]) => void;
  onProceedToReview: () => void;
  onBackToLocation: () => void;
}

export const ScoutRosterMarkingView: React.FC<ScoutRosterMarkingViewProps> = ({
  roster,
  onRosterChange,
  onProceedToReview,
  onBackToLocation,
}) => {
  const [selectedPatrol, setSelectedPatrol] = useState<'All' | string>('All');

  const presentCount = roster.filter((r) => r.status === 'present').length;
  const absentCount = roster.filter((r) => r.status === 'absent').length;
  const leaveCount = roster.filter((r) => r.status === 'leave').length;

  const handleStatusToggle = (studentId: string, newStatus: ScoutAttendanceStatus) => {
    const updated = roster.map((item) =>
      item.studentId === studentId ? { ...item, status: newStatus } : item
    );
    onRosterChange(updated);
  };

  const handleMarkAllPresent = () => {
    const updated = roster.map((item) => ({ ...item, status: 'present' as ScoutAttendanceStatus }));
    onRosterChange(updated);
  };

  const patrols = ['All', ...Array.from(new Set(roster.map((r) => r.patrolName)))];

  const filteredRoster =
    selectedPatrol === 'All'
      ? roster
      : roster.filter((r) => r.patrolName === selectedPatrol);

  return (
    <View style={styles.container}>
      {/* Attendance Metric Tally Card */}
      <Card style={styles.tallyCard}>
        <CardBody style={styles.tallyBody}>
          <View style={styles.tallyRow}>
            <View style={styles.tallyBox}>
              <Text style={styles.tallyCount}>{presentCount}</Text>
              <Text style={styles.tallyLabelGreen}>Present</Text>
            </View>

            <View style={styles.tallyDivider} />

            <View style={styles.tallyBox}>
              <Text style={styles.tallyCount}>{absentCount}</Text>
              <Text style={styles.tallyLabelRed}>Absent</Text>
            </View>

            <View style={styles.tallyDivider} />

            <View style={styles.tallyBox}>
              <Text style={styles.tallyCount}>{leaveCount}</Text>
              <Text style={styles.tallyLabelAmber}>On Leave</Text>
            </View>

            <View style={styles.tallyDivider} />

            <View style={styles.tallyBox}>
              <Text style={styles.tallyCount}>{roster.length}</Text>
              <Text style={styles.tallyLabelMuted}>Total</Text>
            </View>
          </View>
        </CardBody>
      </Card>

      {/* Bulk Action & Patrol Filter Bar */}
      <View style={styles.filterBar}>
        <View style={styles.patrolPills}>
          {patrols.map((patrol) => (
            <Pressable
              key={patrol}
              onPress={() => setSelectedPatrol(patrol)}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={`Filter by ${patrol}`}
              style={[
                styles.patrolPill,
                selectedPatrol === patrol && styles.patrolPillActive,
              ]}>
              <Text
                style={[
                  styles.patrolPillText,
                  selectedPatrol === patrol && styles.patrolPillTextActive,
                ]}>
                {patrol}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          onPress={handleMarkAllPresent}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Mark all scouts as present"
          style={({ pressed }) => [styles.markAllBtn, pressed && styles.markAllPressed]}>
          <CheckCheck size={14} color={Palette.green800} style={styles.markAllIcon} />
          <Text style={styles.markAllText}>All Present</Text>
        </Pressable>
      </View>

      {/* Scout Checklist Roster */}
      <Card style={styles.rosterCard}>
        <CardBody style={styles.rosterCardBody}>
          {filteredRoster.map((scout, idx) => {
            const isPresent = scout.status === 'present';
            const isAbsent = scout.status === 'absent';
            const isLeave = scout.status === 'leave';

            return (
              <View
                key={scout.studentId}
                style={[
                  styles.scoutRow,
                  idx !== filteredRoster.length - 1 && styles.scoutRowBorder,
                ]}>
                <View style={styles.scoutInfo}>
                  <Text style={styles.scoutName}>{scout.fullName}</Text>
                  <Text style={styles.scoutMeta}>
                    {scout.memberId} • {scout.patrolName}
                  </Text>
                  {scout.remarks ? (
                    <Text style={styles.scoutRemarks}>Note: {scout.remarks}</Text>
                  ) : null}
                </View>

                {/* Status Toggle Buttons */}
                <View style={styles.toggleGroup}>
                  <Pressable
                    onPress={() => handleStatusToggle(scout.studentId, 'present')}
                    accessible={true}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isPresent }}
                    accessibilityLabel={`Mark ${scout.fullName} Present`}
                    style={[
                      styles.toggleBtn,
                      styles.togglePresent,
                      isPresent && styles.togglePresentActive,
                    ]}>
                    <Text
                      style={[
                        styles.toggleText,
                        styles.toggleTextPresent,
                        isPresent && styles.toggleTextActive,
                      ]}>
                      P
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleStatusToggle(scout.studentId, 'absent')}
                    accessible={true}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isAbsent }}
                    accessibilityLabel={`Mark ${scout.fullName} Absent`}
                    style={[
                      styles.toggleBtn,
                      styles.toggleAbsent,
                      isAbsent && styles.toggleAbsentActive,
                    ]}>
                    <Text
                      style={[
                        styles.toggleText,
                        styles.toggleTextAbsent,
                        isAbsent && styles.toggleTextActive,
                      ]}>
                      A
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleStatusToggle(scout.studentId, 'leave')}
                    accessible={true}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isLeave }}
                    accessibilityLabel={`Mark ${scout.fullName} on Leave`}
                    style={[
                      styles.toggleBtn,
                      styles.toggleLeave,
                      isLeave && styles.toggleLeaveActive,
                    ]}>
                    <Text
                      style={[
                        styles.toggleText,
                        styles.toggleTextLeave,
                        isLeave && styles.toggleTextActive,
                      ]}>
                      L
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </CardBody>
      </Card>

      {/* Review Navigation Button */}
      <View style={styles.actionSection}>
        <Button
          label="Review & Confirm Attendance"
          onPress={onProceedToReview}
          variant="primary"
          size="lg"
          rightIcon={<ChevronRight size={18} color={Palette.white} />}
          style={styles.reviewBtn}
        />
        <Button
          label="Re-Verify GPS Coordinates"
          onPress={onBackToLocation}
          variant="ghost"
          size="sm"
          style={styles.backBtn}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.xl,
  },
  tallyCard: {
    backgroundColor: Palette.white,
    marginBottom: Spacing.md,
  },
  tallyBody: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
  },
  tallyRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tallyBox: {
    flex: 1,
    alignItems: 'center',
  },
  tallyCount: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate900,
  },
  tallyLabelGreen: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.green700,
    fontWeight: Typography.fontWeights.semibold,
    marginTop: 2,
  },
  tallyLabelRed: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.dangerText,
    fontWeight: Typography.fontWeights.semibold,
    marginTop: 2,
  },
  tallyLabelAmber: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.amber700,
    fontWeight: Typography.fontWeights.semibold,
    marginTop: 2,
  },
  tallyLabelMuted: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginTop: 2,
  },
  tallyDivider: {
    width: 1,
    height: 32,
    backgroundColor: Palette.slate200,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  patrolPills: {
    flexDirection: 'row',
    flex: 1,
    gap: Spacing.xs,
  },
  patrolPill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.slate100,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  patrolPillActive: {
    backgroundColor: Palette.navy800,
    borderColor: Palette.navy800,
  },
  patrolPillText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
  },
  patrolPillTextActive: {
    color: Palette.white,
    fontWeight: Typography.fontWeights.bold,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.green50,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Palette.green100,
  },
  markAllPressed: {
    opacity: 0.7,
  },
  markAllIcon: {
    marginRight: 4,
  },
  markAllText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.green800,
    fontWeight: Typography.fontWeights.bold,
  },
  rosterCard: {
    backgroundColor: Palette.white,
    marginBottom: Spacing.lg,
  },
  rosterCardBody: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  scoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  scoutRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate100,
  },
  scoutInfo: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  scoutName: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate900,
  },
  scoutMeta: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginTop: 1,
  },
  scoutRemarks: {
    fontSize: 11,
    color: Palette.amber700,
    marginTop: 2,
    fontStyle: 'italic',
  },
  toggleGroup: {
    flexDirection: 'row',
    gap: 4,
  },
  toggleBtn: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  toggleText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
  },
  toggleTextActive: {
    color: Palette.white,
  },
  togglePresent: {
    backgroundColor: Palette.slate50,
    borderColor: Palette.slate200,
  },
  togglePresentActive: {
    backgroundColor: Palette.green700,
    borderColor: Palette.green700,
  },
  toggleTextPresent: {
    color: Palette.green700,
  },
  toggleAbsent: {
    backgroundColor: Palette.slate50,
    borderColor: Palette.slate200,
  },
  toggleAbsentActive: {
    backgroundColor: Palette.dangerText,
    borderColor: Palette.dangerText,
  },
  toggleTextAbsent: {
    color: Palette.dangerText,
  },
  toggleLeave: {
    backgroundColor: Palette.slate50,
    borderColor: Palette.slate200,
  },
  toggleLeaveActive: {
    backgroundColor: Palette.amber600,
    borderColor: Palette.amber600,
  },
  toggleTextLeave: {
    color: Palette.amber700,
  },
  actionSection: {
    gap: Spacing.xs,
  },
  reviewBtn: {
    width: '100%',
  },
  backBtn: {
    alignSelf: 'center',
  },
});
