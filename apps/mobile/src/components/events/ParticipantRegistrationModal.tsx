import React, { useEffect, useState } from 'react';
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
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  HelpCircle,
  RefreshCw,
  Save,
  Shield,
  Square,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, LoadingIndicator, StatusBadge, TextInput } from '@/components/ui';
import {
  CampEventDetail,
  CampRegistrationPayload,
  CampRegistrationResult,
  ParticipantEligibility,
} from '@/services/types';
import { eventService } from '@/services/eventService';
import { userService } from '@/services/userService';

interface ParticipantRegistrationModalProps {
  visible: boolean;
  event: CampEventDetail;
  onClose: () => void;
  onRegistrationSuccess: (result: CampRegistrationResult) => void;
}

type RegistrationStep = 'select_students' | 'leader_details' | 'confirm_dialog' | 'submitting' | 'success' | 'failure';

export const ParticipantRegistrationModal: React.FC<ParticipantRegistrationModalProps> = ({
  visible,
  event,
  onClose,
  onRegistrationSuccess,
}) => {
  const [step, setStep] = useState<RegistrationStep>('select_students');
  const [eligibilityList, setEligibilityList] = useState<ParticipantEligibility[]>([]);
  const [loadingEligibility, setLoadingEligibility] = useState(true);

  // Selected participant IDs
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Contingent Form fields
  // Leader name is pre-filled from the signed-in user when the modal opens;
  // the emergency contact is always entered by the user.
  const [leaderName, setLeaderName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [parentConsentChecked, setParentConsentChecked] = useState(false);
  const [medicalFitnessChecked, setMedicalFitnessChecked] = useState(false);
  const [formError, setFormError] = useState('');

  // Submission results & failure simulation
  const [submissionResult, setSubmissionResult] = useState<CampRegistrationResult | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [isSubmittingDraft, setIsSubmittingDraft] = useState(false);

  // Show the loading state each time the modal opens or the event changes
  // (adjusted during render instead of in an effect).
  const openKey = visible ? event.id : null;
  const [prevOpenKey, setPrevOpenKey] = useState<string | null>(null);
  if (openKey !== prevOpenKey) {
    setPrevOpenKey(openKey);
    if (openKey) setLoadingEligibility(true);
  }

  // Fetch eligibility while open; stale responses are ignored.
  useEffect(() => {
    if (!visible) return;
    let active = true;
    eventService
      .getEventEligibility(event.id)
      .then((list) => {
        if (!active) return;
        setEligibilityList(list);
        // By default, pre-select first 3 eligible students
        const eligibleOnes = list.filter((item) => item.status === 'eligible').map((i) => i.studentId);
        setSelectedIds(eligibleOnes.slice(0, 3));
      })
      .catch(() => {
        // Keep the current list
      })
      .finally(() => {
        if (active) setLoadingEligibility(false);
      });
    userService
      .getCurrentUser()
      .then((user) => {
        // Only fill an empty field; never overwrite what the user typed.
        if (active) {
          setLeaderName((prev) => prev || `${user.fullName} (${user.roleDisplay})`);
        }
      })
      .catch(() => {
        // Leader enters the name manually
      });
    return () => {
      active = false;
    };
  }, [visible, event.id]);

  const resetForm = () => {
    setStep('select_students');
    setParentConsentChecked(false);
    setMedicalFitnessChecked(false);
    setFormError('');
    setSubmissionResult(null);
    setErrorMessage('');
    setSimulateFailure(false);
    setIsSubmittingDraft(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const toggleStudent = (studentId: string) => {
    setSelectedIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleProceedToDetails = () => {
    if (selectedIds.length === 0) {
      setFormError('Please select at least 1 participant for the troop contingent.');
      return;
    }
    setFormError('');
    setStep('leader_details');
  };

  const handleProceedToConfirm = () => {
    if (!leaderName.trim()) {
      setFormError('Contingent Leader Name is required.');
      return;
    }
    if (emergencyPhone.trim().length < 10) {
      setFormError('Please enter a valid 10-digit emergency contact phone number.');
      return;
    }
    if (!parentConsentChecked) {
      setFormError('Verification of signed parent/guardian travel consent is mandatory.');
      return;
    }
    if (!medicalFitnessChecked) {
      setFormError('Verification of doctor medical fitness certificate is mandatory.');
      return;
    }

    setFormError('');
    setStep('confirm_dialog');
  };

  const handleSaveAsDraft = async () => {
    if (selectedIds.length === 0) {
      setFormError('Please select at least 1 participant before saving a draft.');
      return;
    }
    if (isSubmittingDraft) return; // ignore double taps

    setIsSubmittingDraft(true);
    try {
      await eventService.saveOfflineDraft({
        eventId: event.id,
        eventTitle: event.title,
        studentIds: selectedIds,
        contingentLeaderName: leaderName,
        emergencyContactPhone: emergencyPhone,
      });

      setSubmissionResult({
        success: true,
        registrationId: `DRAFT-${Date.now().toString().slice(-6)}`,
        eventId: event.id,
        contingentCount: selectedIds.length,
        status: 'draft_saved',
        timestamp: new Date().toISOString(),
        message: `Offline draft with ${selectedIds.length} candidate(s) saved locally.`,
        isMockReceipt: true,
        disclaimer:
          'Local Draft Notice: Saved to local mock device storage. This is NOT an accepted registration until synced and submitted to State HQ.',
      });
      setStep('success');
    } catch {
      setFormError('Failed to save offline registration draft.');
    } finally {
      setIsSubmittingDraft(false);
    }
  };

  const handleExecuteSubmission = async () => {
    setStep('submitting');
    setErrorMessage('');

    const payload: CampRegistrationPayload = {
      eventId: event.id,
      eventTitle: event.title,
      contingentLeaderName: leaderName.trim(),
      emergencyContactPhone: emergencyPhone.trim(),
      selectedStudentIds: selectedIds,
      parentConsentConfirmed: parentConsentChecked,
      medicalVerified: medicalFitnessChecked,
      isMockPayload: true,
      simulateFailure,
    };

    try {
      const res = await eventService.registerParticipants(payload);
      setSubmissionResult(res);
      setStep('success');
      onRegistrationSuccess(res);
    } catch (err: unknown) {
      setStep('failure');
      setErrorMessage(
        err instanceof Error ? err.message : 'Registration dispatch encountered a network error.'
      );
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={styles.headerTitleGroup}>
              <UserPlus size={20} color={Palette.navy800} style={styles.headerIcon} />
              <View>
                <Text style={styles.modalTitle}>Contingent Camp Registration</Text>
                <Text style={styles.modalSubtitle} numberOfLines={1}>
                  {event.title}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={handleClose}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Close registration dialog"
              style={styles.closeBtn}>
              <X size={20} color={Palette.slate600} />
            </Pressable>
          </View>

          {/* Submitting State */}
          {step === 'submitting' && (
            <View style={styles.centeredStateBox}>
              <LoadingIndicator message="Submitting Troop Contingent Registration..." />
            </View>
          )}

          {/* Success Receipt State */}
          {step === 'success' && submissionResult && (
            <ScrollView contentContainerStyle={styles.centeredStateBox}>
              <View style={styles.successIconCircle}>
                <CheckCircle2 size={44} color={Palette.green700} />
              </View>

              <Text style={styles.receiptTitle}>
                {submissionResult.status === 'draft_saved'
                  ? 'Registration Draft Saved'
                  : 'Contingent Registered!'}
              </Text>
              <Text style={styles.receiptSubtitle}>{submissionResult.message}</Text>

              {/* Receipt Card */}
              <View style={styles.receiptCard}>
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptKey}>Receipt Reference:</Text>
                  <Text style={styles.receiptValMono}>{submissionResult.registrationId}</Text>
                </View>
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptKey}>Contingent Strength:</Text>
                  <Text style={styles.receiptVal}>
                    {submissionResult.contingentCount} Scout(s) / Guide(s)
                  </Text>
                </View>
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptKey}>Target Event:</Text>
                  <Text style={styles.receiptVal} numberOfLines={1}>
                    {event.title}
                  </Text>
                </View>
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptKey}>Timestamp:</Text>
                  <Text style={styles.receiptVal}>
                    {new Date(submissionResult.timestamp).toLocaleString('en-IN')}
                  </Text>
                </View>
              </View>

              {/* Prototype Notice */}
              <View style={styles.protoBox}>
                <Shield size={14} color={Palette.slate500} style={styles.protoIcon} />
                <Text style={styles.protoText}>{submissionResult.disclaimer}</Text>
              </View>

              <Button
                label="Done & Return to Event"
                onPress={handleClose}
                variant="primary"
                style={styles.fullWidthBtn}
              />
            </ScrollView>
          )}

          {/* Failure State */}
          {step === 'failure' && (
            <View style={styles.centeredStateBox}>
              <View style={styles.failureIconCircle}>
                <AlertCircle size={44} color={Palette.dangerText} />
              </View>

              <Text style={styles.receiptTitle}>Registration Failed</Text>
              <Text style={styles.failureDescription}>{errorMessage}</Text>

              <View style={styles.simToggleRow}>
                <Text style={styles.simLabel}>Simulate Failure (Test Mode):</Text>
                <Switch
                  value={simulateFailure}
                  onValueChange={setSimulateFailure}
                  trackColor={{ false: Palette.slate300, true: Palette.amber600 }}
                />
              </View>

              <View style={styles.actionRowDouble}>
                <Button
                  label="Cancel"
                  onPress={handleClose}
                  variant="outline"
                  style={styles.halfBtn}
                />
                <Button
                  label="Retry Submission"
                  onPress={handleExecuteSubmission}
                  variant="primary"
                  leftIcon={<RefreshCw size={16} color={Palette.white} />}
                  style={styles.halfBtn}
                />
              </View>
            </View>
          )}

          {/* Step 1: Select Students */}
          {step === 'select_students' && (
            <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent}>
              <View style={styles.stepIndicatorRow}>
                <Text style={styles.stepTitle}>Step 1: Select Contingent Members</Text>
                <Text style={styles.selectedCount}>
                  {selectedIds.length} candidate{selectedIds.length === 1 ? '' : 's'} selected
                </Text>
              </View>

              {/* Configurable Mock Criteria Disclaimer */}
              <View style={styles.criteriaBanner}>
                <AlertTriangle size={14} color={Palette.amber700} style={styles.criteriaIcon} />
                <Text style={styles.criteriaText}>
                  Configurable Eligibility Criteria: Baseline prerequisites displayed for screening. Final quota allocations and rank eligibility subject to State HQ confirmation.
                </Text>
              </View>

              {loadingEligibility ? (
                <View style={styles.loadingBox}>
                  <LoadingIndicator message="Evaluating troop eligibility..." />
                </View>
              ) : (
                <View style={styles.studentList}>
                  {eligibilityList.map((item) => {
                    const isSelected = selectedIds.includes(item.studentId);

                    return (
                      <Pressable
                        key={item.studentId}
                        onPress={() => toggleStudent(item.studentId)}
                        accessible={true}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: isSelected }}
                        accessibilityLabel={`${item.studentName}, ${item.rankDisplay}, ${item.statusDisplay}`}
                        style={[
                          styles.studentRow,
                          isSelected && styles.studentRowSelected,
                        ]}>
                        <View style={styles.checkCol}>
                          {isSelected ? (
                            <CheckSquare size={20} color={Palette.navy800} />
                          ) : (
                            <Square size={20} color={Palette.slate400} />
                          )}
                        </View>

                        <View style={styles.studentInfoCol}>
                          <View style={styles.nameLine}>
                            <Text style={styles.studentName}>{item.studentName}</Text>
                            <StatusBadge
                              label={item.statusDisplay}
                              variant={
                                item.status === 'eligible'
                                  ? 'success'
                                  : item.status === 'requires_manual_review'
                                  ? 'warning'
                                  : 'danger'
                              }
                              size="sm"
                            />
                          </View>

                          <Text style={styles.metaLine}>
                            {item.memberId} • {item.patrolName} • {item.rankDisplay}
                          </Text>
                          <Text style={styles.reasonLine}>{item.reason}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}

              {formError ? <Text style={styles.formErrorText}>{formError}</Text> : null}

              <View style={styles.actionRowDouble}>
                <Button
                  label="Save Offline Draft"
                  onPress={handleSaveAsDraft}
                  loading={isSubmittingDraft}
                  disabled={isSubmittingDraft}
                  variant="outline"
                  leftIcon={<Save size={16} color={Palette.navy800} />}
                  style={styles.halfBtn}
                />
                <Button
                  label="Review Details"
                  onPress={handleProceedToDetails}
                  variant="primary"
                  rightIcon={<ArrowRight size={16} color={Palette.white} />}
                  style={styles.halfBtn}
                />
              </View>
            </ScrollView>
          )}

          {/* Step 2: Leader & Verification Details */}
          {step === 'leader_details' && (
            <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent}>
              <View style={styles.stepIndicatorRow}>
                <Text style={styles.stepTitle}>Step 2: Contingent Logistics</Text>
                <Text style={styles.selectedCount}>{selectedIds.length} scouts</Text>
              </View>

              <Text style={styles.inputLabel}>Contingent Scout Master In-Charge *</Text>
              <TextInput
                placeholder="Enter leader full name..."
                value={leaderName}
                onChangeText={setLeaderName}
                containerStyle={styles.inputSpacing}
              />

              <Text style={styles.inputLabel}>24/7 Camp Emergency Contact Number *</Text>
              <TextInput
                placeholder="Mobile number with country code..."
                value={emergencyPhone}
                onChangeText={setEmergencyPhone}
                keyboardType="phone-pad"
                containerStyle={styles.inputSpacing}
              />

              <Text style={styles.inputLabel}>Mandatory Unit Attestations</Text>
              <View style={styles.checklistCard}>
                <Pressable
                  onPress={() => setParentConsentChecked(!parentConsentChecked)}
                  accessible={true}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: parentConsentChecked }}
                  style={styles.checkRow}>
                  {parentConsentChecked ? (
                    <CheckSquare size={20} color={Palette.navy800} style={styles.checkIcon} />
                  ) : (
                    <Square size={20} color={Palette.slate400} style={styles.checkIcon} />
                  )}
                  <Text style={styles.checkLabel}>
                    Signed Parent / Guardian Travel Consent Forms collected for all {selectedIds.length} scouts
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setMedicalFitnessChecked(!medicalFitnessChecked)}
                  accessible={true}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: medicalFitnessChecked }}
                  style={styles.checkRow}>
                  {medicalFitnessChecked ? (
                    <CheckSquare size={20} color={Palette.navy800} style={styles.checkIcon} />
                  ) : (
                    <Square size={20} color={Palette.slate400} style={styles.checkIcon} />
                  )}
                  <Text style={styles.checkLabel}>
                    Registered Medical Practitioner Fitness Certificates verified by Unit Leader
                  </Text>
                </Pressable>
              </View>

              {formError ? <Text style={styles.formErrorText}>{formError}</Text> : null}

              <View style={styles.actionRowDouble}>
                <Button
                  label="Back"
                  onPress={() => setStep('select_students')}
                  variant="outline"
                  style={styles.halfBtn}
                />
                <Button
                  label="Confirm Submission"
                  onPress={handleProceedToConfirm}
                  variant="primary"
                  style={styles.halfBtn}
                />
              </View>
            </ScrollView>
          )}

          {/* Step 3: Final Confirmation Dialog */}
          {step === 'confirm_dialog' && (
            <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent}>
              <View style={styles.confirmHeader}>
                <HelpCircle size={28} color={Palette.navy800} style={styles.confirmIcon} />
                <Text style={styles.confirmTitle}>Confirm Contingent Nomination</Text>
                <Text style={styles.confirmDesc}>
                  Please review the nomination summary before logging the mock registration dispatch:
                </Text>
              </View>

              <View style={styles.summaryCard}>
                <Text style={styles.sumLabel}>Event:</Text>
                <Text style={styles.sumValBold}>{event.title}</Text>

                <Text style={styles.sumLabel}>Contingent Strength:</Text>
                <Text style={styles.sumVal}>{selectedIds.length} Scouts & Guides</Text>

                <Text style={styles.sumLabel}>Leader In-Charge:</Text>
                <Text style={styles.sumVal}>{leaderName}</Text>

                <Text style={styles.sumLabel}>Emergency Contact:</Text>
                <Text style={styles.sumVal}>{emergencyPhone}</Text>
              </View>

              {/* Simulation switch */}
              <View style={styles.simToggleBox}>
                <View style={styles.simTextCol}>
                  <Text style={styles.simTitle}>Simulate Gateway Failure</Text>
                  <Text style={styles.simDesc}>Test network error presentation and retry flow.</Text>
                </View>
                <Switch
                  value={simulateFailure}
                  onValueChange={setSimulateFailure}
                  trackColor={{ false: Palette.slate300, true: Palette.amber600 }}
                />
              </View>

              <View style={styles.actionRowDouble}>
                <Button
                  label="Back to Edit"
                  onPress={() => setStep('leader_details')}
                  variant="outline"
                  style={styles.halfBtn}
                />
                <Button
                  label="Submit to State HQ"
                  onPress={handleExecuteSubmission}
                  variant="primary"
                  leftIcon={<UserCheck size={16} color={Palette.white} />}
                  style={styles.halfBtn}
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
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  stepIndicatorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  stepTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  selectedCount: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.green700,
  },
  criteriaBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.amber50,
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.amber100,
    marginBottom: Spacing.md,
  },
  criteriaIcon: {
    marginRight: 6,
    marginTop: 2,
  },
  criteriaText: {
    flex: 1,
    fontSize: 10,
    color: Palette.amber700,
    lineHeight: 14,
  },
  loadingBox: {
    paddingVertical: Spacing.xl,
    alignItems: 'center',
  },
  studentList: {
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.slate50,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  studentRowSelected: {
    borderColor: Palette.navy800,
    backgroundColor: Palette.navy50,
  },
  checkCol: {
    paddingHorizontal: 4,
  },
  studentInfoCol: {
    flex: 1,
    marginLeft: Spacing.xs,
  },
  nameLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  studentName: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate900,
  },
  metaLine: {
    fontSize: 11,
    color: Palette.slate500,
    marginTop: 1,
  },
  reasonLine: {
    fontSize: 10,
    color: Palette.slate600,
    fontStyle: 'italic',
    marginTop: 2,
  },
  inputLabel: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate700,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  inputSpacing: {
    marginBottom: Spacing.md,
  },
  checklistCard: {
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  checkRow: {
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
    color: Palette.slate700,
    lineHeight: 18,
  },
  formErrorText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.dangerText,
    marginBottom: Spacing.md,
  },
  actionRowDouble: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  halfBtn: {
    flex: 1,
  },
  fullWidthBtn: {
    width: '100%',
    marginTop: Spacing.md,
  },
  confirmHeader: {
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  confirmIcon: {
    marginBottom: Spacing.xs,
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
  },
  summaryCard: {
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    marginBottom: Spacing.md,
  },
  sumLabel: {
    fontSize: 10,
    color: Palette.slate500,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  sumVal: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate800,
  },
  sumValBold: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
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
    marginBottom: Spacing.md,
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
  },
  centeredStateBox: {
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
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
  failureIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Palette.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  receiptTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate900,
    textAlign: 'center',
    marginBottom: 2,
  },
  receiptSubtitle: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  receiptCard: {
    width: '100%',
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    gap: Spacing.xs,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  receiptKey: {
    fontSize: 11,
    color: Palette.slate500,
  },
  receiptVal: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate800,
  },
  receiptValMono: {
    fontSize: Typography.fontSizes.xs,
    fontFamily: 'monospace',
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  protoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.slate100,
    padding: Spacing.xs,
    borderRadius: BorderRadius.xs,
    width: '100%',
    marginBottom: Spacing.sm,
  },
  protoIcon: {
    marginRight: 4,
  },
  protoText: {
    flex: 1,
    fontSize: 10,
    color: Palette.slate500,
    lineHeight: 13,
  },
  failureDescription: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.dangerText,
    textAlign: 'center',
    marginVertical: Spacing.sm,
  },
  simToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginVertical: Spacing.md,
  },
  simLabel: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate700,
  },
});
