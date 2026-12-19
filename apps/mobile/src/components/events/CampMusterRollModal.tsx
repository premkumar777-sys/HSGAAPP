import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  Search,
  ShieldAlert,
  Users,
  X,
  XCircle,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, LoadingIndicator, StatusBadge, TextInput } from '@/components/ui';
import {
  CampEventDetail,
  CampMusterItem,
  CampMusterStatus,
  CampMusterSubmissionResult,
} from '@/services/types';
import { eventService } from '@/services/eventService';

interface CampMusterRollModalProps {
  visible: boolean;
  event: CampEventDetail;
  onClose: () => void;
}

type MusterTab = 'all' | 'present' | 'absent' | 'not_marked';

export const CampMusterRollModal: React.FC<CampMusterRollModalProps> = ({
  visible,
  event,
  onClose,
}) => {
  const [musterItems, setMusterItems] = useState<CampMusterItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<MusterTab>('all');

  // Confirmation & Receipt states
  const [isConfirming, setIsConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<CampMusterSubmissionResult | null>(null);

  // Reset the modal each time it opens or the event changes (adjusted during
  // render instead of in an effect).
  const openKey = visible ? event.id : null;
  const [prevOpenKey, setPrevOpenKey] = useState<string | null>(null);
  if (openKey !== prevOpenKey) {
    setPrevOpenKey(openKey);
    if (openKey) {
      setLoading(true);
      setIsConfirming(false);
      setSubmissionResult(null);
    }
  }

  // Fetch the muster roll while open; stale responses are ignored.
  useEffect(() => {
    if (!visible) return;
    let active = true;
    eventService
      .getEventMusterRoll(event.id)
      .then((items) => {
        if (active) setMusterItems(items);
      })
      .catch(() => {
        // Keep the empty list; loading ends below
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [visible, event.id]);

  const handleUpdateStatus = (studentId: string, status: CampMusterStatus) => {
    setMusterItems((prev) =>
      prev.map((item) => {
        if (item.studentId === studentId) {
          return {
            ...item,
            status,
            checkInTime:
              status === 'present'
                ? new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
                : undefined,
          };
        }
        return item;
      })
    );
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return musterItems.filter((item) => {
      const matchesTab = activeTab === 'all' ? true : item.status === activeTab;
      const matchesSearch =
        !q ||
        item.studentName.toLowerCase().includes(q) ||
        item.memberId.toLowerCase().includes(q) ||
        item.patrolName.toLowerCase().includes(q);
      return matchesTab && matchesSearch;
    });
  }, [musterItems, searchQuery, activeTab]);

  const presentCount = musterItems.filter((i) => i.status === 'present').length;
  const absentCount = musterItems.filter((i) => i.status === 'absent').length;
  const notMarkedCount = musterItems.filter((i) => i.status === 'not_marked').length;

  const handleSubmitMusterRoll = async () => {
    setSubmitting(true);
    try {
      const res = await eventService.submitMusterRoll(event.id, musterItems);
      setSubmissionResult(res);
      setIsConfirming(false);
    } catch {
      // Handle error gracefully
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={styles.headerTitleGroup}>
              <Users size={20} color={Palette.navy800} style={styles.headerIcon} />
              <View>
                <Text style={styles.modalTitle}>Camp Muster Roll & Attendance</Text>
                <Text style={styles.modalSubtitle} numberOfLines={1}>
                  {event.title}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={onClose}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Close muster roll"
              style={styles.closeBtn}>
              <X size={20} color={Palette.slate600} />
            </Pressable>
          </View>

          {/* Submitting Loading State */}
          {submitting && (
            <View style={styles.centeredBox}>
              <LoadingIndicator message="Committing Camp Muster Roll..." />
            </View>
          )}

          {/* Success Receipt View */}
          {!submitting && submissionResult && (
            <View style={styles.centeredBox}>
              <View style={styles.successIconCircle}>
                <CheckCircle2 size={44} color={Palette.green700} />
              </View>
              <Text style={styles.receiptTitle}>Muster Roll Check-in Committed!</Text>
              <Text style={styles.receiptSubtitle}>
                {submissionResult.presentCount} Present • {submissionResult.absentCount} Absent
              </Text>

              <View style={styles.protoBanner}>
                <ShieldAlert size={14} color={Palette.slate500} style={styles.protoIcon} />
                <Text style={styles.protoText}>
                  Prototype Disclaimer: Muster roll check-in is logged to local mock state for demonstration. Production attendance persistence with State HQ requires Phase 2 backend verification.
                </Text>
              </View>

              <Button
                label="Done & Return to Event"
                onPress={onClose}
                variant="primary"
                style={styles.fullWidthBtn}
              />
            </View>
          )}

          {/* Confirmation Step */}
          {!submitting && !submissionResult && isConfirming && (
            <View style={styles.confirmBox}>
              <HelpCircle size={32} color={Palette.navy800} style={styles.confirmIcon} />
              <Text style={styles.confirmTitle}>Confirm Muster Roll Marking</Text>
              <Text style={styles.confirmDesc}>
                You are committing the roll call for {musterItems.length} registered candidates:
              </Text>

              <View style={styles.countsBreakdown}>
                <View style={styles.countBadgeRow}>
                  <Text style={styles.countLabel}>Present:</Text>
                  <Text style={styles.countValGreen}>{presentCount}</Text>
                </View>
                <View style={styles.countBadgeRow}>
                  <Text style={styles.countLabel}>Absent:</Text>
                  <Text style={styles.countValRed}>{absentCount}</Text>
                </View>
                <View style={styles.countBadgeRow}>
                  <Text style={styles.countLabel}>Unmarked:</Text>
                  <Text style={styles.countValSlate}>{notMarkedCount}</Text>
                </View>
              </View>

              <View style={styles.actionRowDouble}>
                <Button
                  label="Back to Edit"
                  onPress={() => setIsConfirming(false)}
                  variant="outline"
                  style={styles.halfBtn}
                />
                <Button
                  label="Commit Check-in"
                  onPress={handleSubmitMusterRoll}
                  variant="primary"
                  style={styles.halfBtn}
                />
              </View>
            </View>
          )}

          {/* Muster Roll Marking View */}
          {!submitting && !submissionResult && !isConfirming && (
            <View style={styles.contentContainer}>
              {/* Filter Tabs */}
              <View style={styles.filterSection}>
                <TextInput
                  placeholder="Search candidate name or member ID..."
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  leadingIcon={<Search size={16} color={Palette.slate400} />}
                  containerStyle={styles.searchBar}
                />

                <View style={styles.tabsRow}>
                  {(
                    [
                      { label: `All (${musterItems.length})`, val: 'all' as MusterTab },
                      { label: `Present (${presentCount})`, val: 'present' as MusterTab },
                      { label: `Absent (${absentCount})`, val: 'absent' as MusterTab },
                      { label: `Unmarked (${notMarkedCount})`, val: 'not_marked' as MusterTab },
                    ] as const
                  ).map((t) => (
                    <Pressable
                      key={t.val}
                      onPress={() => setActiveTab(t.val)}
                      accessible={true}
                      accessibilityRole="button"
                      accessibilityLabel={`Filter ${t.label}`}
                      style={[styles.tabChip, activeTab === t.val && styles.tabChipActive]}>
                      <Text
                        style={[
                          styles.tabChipText,
                          activeTab === t.val && styles.tabChipTextActive,
                        ]}>
                        {t.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Roster List */}
              <ScrollView style={styles.rosterScroll} contentContainerStyle={styles.rosterContent}>
                {loading ? (
                  <View style={styles.loadingBox}>
                    <LoadingIndicator message="Loading Camp Muster Roll..." />
                  </View>
                ) : filteredItems.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>No registered scouts match this filter.</Text>
                  </View>
                ) : (
                  filteredItems.map((item) => (
                    <View key={item.studentId} style={styles.musterCard}>
                      <View style={styles.scoutMetaCol}>
                        <Text style={styles.scoutName}>{item.studentName}</Text>
                        <Text style={styles.scoutSub}>
                          {item.memberId} • {item.patrolName} ({item.rankDisplay})
                        </Text>
                        {item.checkInTime ? (
                          <View style={styles.checkInRow}>
                            <Clock size={11} color={Palette.green700} style={styles.clockIcon} />
                            <Text style={styles.checkInText}>Checked in at {item.checkInTime}</Text>
                          </View>
                        ) : null}
                      </View>

                      {/* Action Buttons: Present vs Absent */}
                      <View style={styles.attendanceActions}>
                        <Pressable
                          onPress={() => handleUpdateStatus(item.studentId, 'present')}
                          accessible={true}
                          accessibilityRole="button"
                          accessibilityLabel={`Mark ${item.studentName} present`}
                          style={[
                            styles.statusBtn,
                            item.status === 'present' && styles.statusBtnPresent,
                          ]}>
                          <CheckCircle2
                            size={16}
                            color={item.status === 'present' ? Palette.white : Palette.green700}
                          />
                          <Text
                            style={[
                              styles.statusBtnText,
                              item.status === 'present' && styles.statusBtnTextActive,
                            ]}>
                            Present
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={() => handleUpdateStatus(item.studentId, 'absent')}
                          accessible={true}
                          accessibilityRole="button"
                          accessibilityLabel={`Mark ${item.studentName} absent`}
                          style={[
                            styles.statusBtn,
                            item.status === 'absent' && styles.statusBtnAbsent,
                          ]}>
                          <XCircle
                            size={16}
                            color={item.status === 'absent' ? Palette.white : Palette.dangerText}
                          />
                          <Text
                            style={[
                              styles.statusBtnText,
                              item.status === 'absent' && styles.statusBtnTextActive,
                            ]}>
                            Absent
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>

              {/* Bottom Commit Action */}
              <View style={styles.bottomBar}>
                <Button
                  label="Review & Mark Muster Roll"
                  onPress={() => setIsConfirming(true)}
                  variant="primary"
                  style={styles.fullWidthBtn}
                />
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 37, 55, 0.65)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: Palette.white,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    maxHeight: '92%',
    minHeight: 520,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate200,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerIcon: {
    marginRight: Spacing.sm,
  },
  modalTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  modalSubtitle: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginTop: 1,
  },
  closeBtn: {
    minWidth: TouchTarget.minWidth,
    minHeight: TouchTarget.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentContainer: {
    flex: 1,
  },
  filterSection: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate100,
  },
  searchBar: {
    marginBottom: Spacing.xs,
  },
  tabsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  tabChip: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.slate100,
  },
  tabChipActive: {
    backgroundColor: Palette.navy800,
  },
  tabChipText: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate700,
  },
  tabChipTextActive: {
    color: Palette.white,
    fontWeight: Typography.fontWeights.semibold,
  },
  rosterScroll: {
    flex: 1,
  },
  rosterContent: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  loadingBox: {
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
  },
  emptyBox: {
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate500,
  },
  musterCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  scoutMetaCol: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  scoutName: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate900,
  },
  scoutSub: {
    fontSize: 11,
    color: Palette.slate500,
    marginTop: 2,
  },
  checkInRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  clockIcon: {
    marginRight: 4,
  },
  checkInText: {
    fontSize: 10,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.green700,
  },
  attendanceActions: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  statusBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Palette.slate200,
    backgroundColor: Palette.white,
    minHeight: TouchTarget.minHeight - 8,
  },
  statusBtnPresent: {
    backgroundColor: Palette.green700,
    borderColor: Palette.green700,
  },
  statusBtnAbsent: {
    backgroundColor: Palette.dangerText,
    borderColor: Palette.dangerText,
  },
  statusBtnText: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate700,
    marginLeft: 4,
  },
  statusBtnTextActive: {
    color: Palette.white,
    fontWeight: Typography.fontWeights.semibold,
  },
  bottomBar: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Palette.slate200,
    backgroundColor: Palette.white,
  },
  fullWidthBtn: {
    width: '100%',
  },
  centeredBox: {
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBox: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  confirmIcon: {
    marginBottom: Spacing.sm,
  },
  confirmTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  confirmDesc: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    textAlign: 'center',
    marginTop: 2,
    marginBottom: Spacing.md,
  },
  countsBreakdown: {
    width: '100%',
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    gap: Spacing.xs,
  },
  countBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  countLabel: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
  },
  countValGreen: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.green700,
  },
  countValRed: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.dangerText,
  },
  countValSlate: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate500,
  },
  actionRowDouble: {
    flexDirection: 'row',
    gap: Spacing.md,
    width: '100%',
  },
  halfBtn: {
    flex: 1,
  },
  successIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Palette.green50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  receiptTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate900,
    textAlign: 'center',
    marginBottom: 4,
  },
  receiptSubtitle: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate600,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  protoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.slate100,
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    width: '100%',
    marginBottom: Spacing.lg,
  },
  protoIcon: {
    marginRight: Spacing.xs,
    marginTop: 2,
  },
  protoText: {
    flex: 1,
    fontSize: 10,
    color: Palette.slate600,
    lineHeight: 14,
  },
});
