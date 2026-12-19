import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  CheckSquare,
  RefreshCw,
  Shield,
  Square,
  X,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, LoadingIndicator, TextInput } from '@/components/ui';
import {
  ScoutSyllabusRank,
  StudentDetail,
  StudentRecommendationPayload,
  StudentRecommendationResult,
} from '@/services/types';
import { studentService } from '@/services/studentService';
import { userService } from '@/services/userService';

interface StudentRecommendationModalProps {
  visible: boolean;
  student: StudentDetail;
  onClose: () => void;
  onRecommendationSuccess: (result: StudentRecommendationResult) => void;
}

interface RankOption {
  rank: ScoutSyllabusRank;
  title: string;
  description: string;
}

const ADVANCEMENT_RANKS: RankOption[] = [
  {
    rank: 'pratham_sopan',
    title: 'Pratham Sopan',
    description: 'Unit level badge verification & basic scoutcraft skills',
  },
  {
    rank: 'dwitiya_sopan',
    title: 'Dwitiya Sopan',
    description: 'Outdoor pioneering, campcraft & first aid testing',
  },
  {
    rank: 'tritiya_sopan',
    title: 'Tritiya Sopan',
    description: 'District Testing Board examination & expedition badge',
  },
  {
    rank: 'rajya_puraskar',
    title: 'Rajya Puraskar (Governor Award)',
    description: 'State Level Testing Camp nomination via District HQ',
  },
];

export const StudentRecommendationModal: React.FC<StudentRecommendationModalProps> = ({
  visible,
  student,
  onClose,
  onRecommendationSuccess,
}) => {
  // Determine default target rank based on student's current rank
  const getDefaultTargetRank = (): ScoutSyllabusRank => {
    switch (student.rank) {
      case 'pravesh':
        return 'pratham_sopan';
      case 'pratham_sopan':
        return 'dwitiya_sopan';
      case 'dwitiya_sopan':
        return 'tritiya_sopan';
      case 'tritiya_sopan':
        return 'rajya_puraskar';
      default:
        return 'tritiya_sopan';
    }
  };

  const [selectedRank, setSelectedRank] = useState<ScoutSyllabusRank>(getDefaultTargetRank);
  const [notes, setNotes] = useState('');
  const [notesError, setNotesError] = useState('');
  const [logBookVerified, setLogBookVerified] = useState(false);
  const [attendanceVerified, setAttendanceVerified] = useState(true);
  const [checklistError, setChecklistError] = useState('');

  // UI Flow states: 'form' | 'submitting' | 'success' | 'failure'
  const [submissionState, setSubmissionState] = useState<'form' | 'submitting' | 'success' | 'failure'>('form');
  const [submissionResult, setSubmissionResult] = useState<StudentRecommendationResult | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  // Testing Toggle: simulate failure to verify failure & retry UI
  const [simulateFailure, setSimulateFailure] = useState(false);

  const resetForm = () => {
    setNotes('');
    setNotesError('');
    setLogBookVerified(false);
    setChecklistError('');
    setSubmissionState('form');
    setSubmissionResult(null);
    setErrorMessage('');
    setSimulateFailure(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const validate = (): boolean => {
    let isValid = true;

    if (notes.trim().length < 10) {
      setNotesError('Please enter at least 10 characters justifying this recommendation.');
      isValid = false;
    } else {
      setNotesError('');
    }

    if (!logBookVerified) {
      setChecklistError('Physical log book inspection must be confirmed.');
      isValid = false;
    } else {
      setChecklistError('');
    }

    return isValid;
  };

  const handleSubmit = async () => {
    if (!validate()) return;

    setSubmissionState('submitting');
    setErrorMessage('');

    const targetOption = ADVANCEMENT_RANKS.find((r) => r.rank === selectedRank);
    const targetTitle = targetOption ? targetOption.title : selectedRank;

    // TODO(backend): the server must derive the submitting leader from the
    // authenticated session, not trust a name sent by the app.
    let submittingLeaderName = '';
    try {
      const leader = await userService.getCurrentUser();
      submittingLeaderName = `${leader.fullName} (${leader.roleDisplay})`;
    } catch {
      // Leave empty; the server identifies the submitter.
    }

    const payload: StudentRecommendationPayload = {
      studentId: student.id,
      studentName: student.fullName,
      targetRank: selectedRank,
      targetRankTitle: targetTitle,
      recommendationNotes: notes.trim(),
      submittingLeaderName,
      submissionDate: new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      isMockPayload: true,
      simulateFailure,
    };

    try {
      const result = await studentService.submitRecommendation(payload);
      setSubmissionResult(result);
      setSubmissionState('success');
      onRecommendationSuccess(result);
    } catch (err: unknown) {
      setSubmissionState('failure');
      const errText = err instanceof Error ? err.message : 'Recommendation transmission failed.';
      setErrorMessage(errText);
    }
  };

  const handleRetry = () => {
    handleSubmit();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Modal Header */}
          <View style={styles.modalHeader}>
            <View style={styles.headerTitleGroup}>
              <Award size={20} color={Palette.navy800} style={styles.headerIcon} />
              <View>
                <Text style={styles.modalTitle}>Recommend for Assessment</Text>
                <Text style={styles.modalSubtitle}>{student.fullName} ({student.memberId})</Text>
              </View>
            </View>

            <Pressable
              onPress={handleClose}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Close recommendation modal"
              style={styles.closeBtn}>
              <X size={20} color={Palette.slate600} />
            </Pressable>
          </View>

          {/* Modal Content depending on state */}
          {submissionState === 'submitting' && (
            <View style={styles.centeredStateBox}>
              <LoadingIndicator message="Signing recommendation manifest with Leader credentials..." />
            </View>
          )}

          {submissionState === 'success' && submissionResult && (
            <View style={styles.centeredStateBox}>
              <View style={styles.successIconCircle}>
                <CheckCircle2 size={44} color={Palette.green700} />
              </View>

              <Text style={styles.stateTitle}>Recommendation Logged!</Text>
              <Text style={styles.stateSubtitle}>
                {submissionResult.message}
              </Text>

              <View style={styles.receiptBox}>
                <Text style={styles.receiptLabel}>Reference ID</Text>
                <Text style={styles.receiptCode}>{submissionResult.recommendationId}</Text>
                <Text style={styles.receiptTimestamp}>
                  Logged: {new Date(submissionResult.serverTimestamp).toLocaleString('en-IN')}
                </Text>
              </View>

              <View style={styles.mockNoticeBox}>
                <Shield size={14} color={Palette.slate500} style={styles.noticeIcon} />
                <Text style={styles.mockNoticeText}>
                  Frontend Prototype Demonstration: Recorded to local mock store. Production persistence with District Testing Board approval will connect in Phase 2.
                </Text>
              </View>

              <View style={styles.modalActionRow}>
                <Button
                  label="Done & Return to Profile"
                  onPress={handleClose}
                  variant="primary"
                />
              </View>
            </View>
          )}

          {submissionState === 'failure' && (
            <View style={styles.centeredStateBox}>
              <View style={styles.failureIconCircle}>
                <AlertCircle size={44} color={Palette.dangerText} />
              </View>

              <Text style={styles.stateTitle}>Submission Encountered An Error</Text>
              <Text style={styles.failureDescription}>
                {errorMessage || 'Unable to communicate with the recommendation endpoint.'}
              </Text>

              <View style={styles.failureTroubleshootBox}>
                <Text style={styles.troubleshootText}>
                  You can toggle off “Simulate Network Error” below if you triggered this failure test mode, or tap Retry to reattempt.
                </Text>

                <View style={styles.failureToggleRow}>
                  <Text style={styles.failureToggleLabel}>Simulate Failure:</Text>
                  <Switch
                    value={simulateFailure}
                    onValueChange={setSimulateFailure}
                    trackColor={{ false: Palette.slate300, true: Palette.amber600 }}
                  />
                </View>
              </View>

              <View style={styles.modalActionRowDouble}>
                <Button
                  label="Cancel"
                  onPress={handleClose}
                  variant="outline"
                  style={styles.actionHalfBtn}
                />
                <Button
                  label="Retry Submission"
                  onPress={handleRetry}
                  variant="primary"
                  leftIcon={<RefreshCw size={16} color={Palette.white} />}
                  style={styles.actionHalfBtn}
                />
              </View>
            </View>
          )}

          {submissionState === 'form' && (
            <ScrollView style={styles.scrollForm} contentContainerStyle={styles.scrollFormContent}>
              {/* Target Rank Selection */}
              <Text style={styles.inputLabel}>Target Rank for Assessment</Text>
              <View style={styles.rankOptionsList}>
                {ADVANCEMENT_RANKS.map((opt) => {
                  const isSelected = selectedRank === opt.rank;
                  return (
                    <Pressable
                      key={opt.rank}
                      onPress={() => setSelectedRank(opt.rank)}
                      accessible={true}
                      accessibilityRole="button"
                      accessibilityLabel={`Target rank ${opt.title}`}
                      style={[
                        styles.rankOptionCard,
                        isSelected && styles.rankOptionSelected,
                      ]}>
                      <View style={styles.rankRadioCol}>
                        <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}>
                          {isSelected && <View style={styles.radioInner} />}
                        </View>
                      </View>
                      <View style={styles.rankInfoCol}>
                        <Text style={[styles.rankOptionTitle, isSelected && styles.rankTitleSelected]}>
                          {opt.title}
                        </Text>
                        <Text style={styles.rankOptionDesc}>{opt.description}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              {/* Justification Notes */}
              <Text style={styles.inputLabel}>Scout Master / Guide Captain Justification Notes *</Text>
              <TextInput
                placeholder="Describe practical proficiency, leadership demonstration, and readiness for board exam..."
                value={notes}
                onChangeText={(text) => {
                  setNotes(text);
                  if (notesError && text.trim().length >= 10) setNotesError('');
                }}
                multiline={true}
                numberOfLines={3}
                containerStyle={styles.notesInput}
                errorMessage={notesError}
              />

              {/* Verification Checklist */}
              <Text style={styles.inputLabel}>Unit Verification Checklist</Text>
              <View style={styles.checklistContainer}>
                <Pressable
                  onPress={() => {
                    const next = !logBookVerified;
                    setLogBookVerified(next);
                    if (checklistError && next) setChecklistError('');
                  }}
                  accessible={true}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: logBookVerified }}
                  accessibilityLabel="Confirm physical log book & progress card verified"
                  style={styles.checkItem}>
                  {logBookVerified ? (
                    <CheckSquare size={20} color={Palette.navy800} style={styles.checkIcon} />
                  ) : (
                    <Square size={20} color={Palette.slate400} style={styles.checkIcon} />
                  )}
                  <Text style={styles.checkLabel}>
                    Physical Scout Log Book & practical testing record verified in troop records
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setAttendanceVerified(!attendanceVerified)}
                  accessible={true}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: attendanceVerified }}
                  accessibilityLabel="Confirm parade attendance percentage criteria met"
                  style={styles.checkItem}>
                  {attendanceVerified ? (
                    <CheckSquare size={20} color={Palette.navy800} style={styles.checkIcon} />
                  ) : (
                    <Square size={20} color={Palette.slate400} style={styles.checkIcon} />
                  )}
                  <Text style={styles.checkLabel}>
                    Minimum 80% parade attendance requirement verified ({student.attendanceRate}% logged)
                  </Text>
                </Pressable>

                {checklistError ? (
                  <Text style={styles.checklistErrorText}>{checklistError}</Text>
                ) : null}
              </View>

              {/* Prototype Disclosure Banner */}
              <View style={styles.protoBanner}>
                <Shield size={16} color={Palette.slate500} style={styles.protoIcon} />
                <Text style={styles.protoText}>
                  Prototype Disclosure: Submissions are mock prototypes stored in local memory and are not persisted to a production backend. Official approval rules are not evaluated in this preview.
                </Text>
              </View>

              {/* Test Failure Simulation Toggle */}
              <View style={styles.simToggleBox}>
                <View style={styles.simTextCol}>
                  <Text style={styles.simTitle}>Simulate Failure (Test Mode)</Text>
                  <Text style={styles.simDesc}>
                    Turn on to verify error state handling and retry submission UX.
                  </Text>
                </View>
                <Switch
                  value={simulateFailure}
                  onValueChange={setSimulateFailure}
                  trackColor={{ false: Palette.slate300, true: Palette.amber600 }}
                />
              </View>

              {/* Actions */}
              <View style={styles.modalActionRowDouble}>
                <Button
                  label="Cancel"
                  onPress={handleClose}
                  variant="outline"
                  style={styles.actionHalfBtn}
                />
                <Button
                  label="Submit Recommendation"
                  onPress={handleSubmit}
                  variant="primary"
                  leftIcon={<Award size={16} color={Palette.white} />}
                  style={styles.actionHalfBtn}
                />
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 37, 55, 0.6)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: Palette.white,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    maxHeight: '90%',
    minHeight: 480,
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
    borderRadius: BorderRadius.full,
  },
  scrollForm: {
    flex: 1,
  },
  scrollFormContent: {
    padding: Spacing.lg,
  },
  inputLabel: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate700,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.xs,
    marginTop: Spacing.sm,
  },
  rankOptionsList: {
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  rankOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    backgroundColor: Palette.slate50,
  },
  rankOptionSelected: {
    borderColor: Palette.navy800,
    backgroundColor: Palette.navy50,
  },
  rankRadioCol: {
    marginRight: Spacing.sm,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: Palette.slate400,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: Palette.navy800,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Palette.navy800,
  },
  rankInfoCol: {
    flex: 1,
  },
  rankOptionTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate800,
  },
  rankTitleSelected: {
    color: Palette.navy800,
  },
  rankOptionDesc: {
    fontSize: 11,
    color: Palette.slate500,
    marginTop: 2,
  },
  notesInput: {
    marginBottom: Spacing.sm,
  },
  checklistContainer: {
    backgroundColor: Palette.slate50,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    minHeight: TouchTarget.minHeight,
  },
  checkIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  checkLabel: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate800,
    lineHeight: 18,
  },
  checklistErrorText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.dangerText,
    marginTop: 4,
  },
  protoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.slate100,
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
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
  simToggleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.sm,
    backgroundColor: Palette.amber50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.amber100,
    marginBottom: Spacing.lg,
  },
  simTextCol: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  simTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.amber700,
  },
  simDesc: {
    fontSize: 10,
    color: Palette.slate600,
    marginTop: 1,
  },
  modalActionRow: {
    width: '100%',
    marginTop: Spacing.lg,
  },
  modalActionRowDouble: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  actionHalfBtn: {
    flex: 1,
  },
  centeredStateBox: {
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Palette.green50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  failureIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Palette.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  stateTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate900,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  stateSubtitle: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate600,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 300,
    marginBottom: Spacing.md,
  },
  receiptBox: {
    width: '100%',
    backgroundColor: Palette.slate50,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  receiptLabel: {
    fontSize: 10,
    color: Palette.slate500,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  receiptCode: {
    fontSize: Typography.fontSizes.base,
    fontFamily: 'monospace',
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    marginVertical: 4,
  },
  receiptTimestamp: {
    fontSize: 10,
    color: Palette.slate500,
  },
  mockNoticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.slate100,
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    width: '100%',
    marginBottom: Spacing.md,
  },
  noticeIcon: {
    marginRight: Spacing.xs,
    marginTop: 2,
  },
  mockNoticeText: {
    flex: 1,
    fontSize: 10,
    color: Palette.slate600,
    lineHeight: 14,
  },
  failureDescription: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.dangerText,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: Spacing.md,
    maxWidth: 320,
  },
  failureTroubleshootBox: {
    width: '100%',
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  troubleshootText: {
    fontSize: 11,
    color: Palette.slate600,
    lineHeight: 15,
    marginBottom: Spacing.sm,
  },
  failureToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Palette.slate200,
  },
  failureToggleLabel: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate700,
  },
});
