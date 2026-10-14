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
  FileCheck2,
  HelpCircle,
  RefreshCw,
  Shield,
  X,
  XCircle,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, LoadingIndicator, StatusBadge, TextInput } from '@/components/ui';
import {
  AssessmentDecisionPayload,
  AssessmentDecisionResult,
  BadgeAssessmentDetail,
} from '@/services/types';
import { assessmentService } from '@/services/assessmentService';

export type DecisionType = 'approve' | 'reject' | 'request_evidence';

interface AssessmentDecisionModalProps {
  visible: boolean;
  decisionType: DecisionType;
  assessment: BadgeAssessmentDetail;
  verifiedRequirementIds: string[];
  onClose: () => void;
  onDecisionSuccess: (result: AssessmentDecisionResult) => void;
}

export const AssessmentDecisionModal: React.FC<AssessmentDecisionModalProps> = ({
  visible,
  decisionType,
  assessment,
  verifiedRequirementIds,
  onClose,
  onDecisionSuccess,
}) => {
  const [reasonOrComments, setReasonOrComments] = useState('');
  const [inputError, setInputError] = useState('');
  const [attestationConfirmed, setAttestationConfirmed] = useState(true);

  // States: 'confirm' | 'submitting' | 'success' | 'failure'
  const [dialogState, setDialogState] = useState<'confirm' | 'submitting' | 'success' | 'failure'>('confirm');
  const [result, setResult] = useState<AssessmentDecisionResult | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [simulateFailure, setSimulateFailure] = useState(false);

  const resetState = () => {
    setReasonOrComments('');
    setInputError('');
    setDialogState('confirm');
    setResult(null);
    setErrorMessage('');
    setSimulateFailure(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const getDialogTitle = () => {
    switch (decisionType) {
      case 'approve':
        return 'Confirm Badge Award';
      case 'reject':
        return 'Reject Badge Assessment';
      case 'request_evidence':
        return 'Request Additional Evidence';
    }
  };

  const validate = (): boolean => {
    if (decisionType === 'reject') {
      if (reasonOrComments.trim().length < 10) {
        setInputError('Please provide a specific rejection reason (min 10 characters) for the candidate.');
        return false;
      }
    } else if (decisionType === 'request_evidence') {
      if (reasonOrComments.trim().length < 10) {
        setInputError('Please specify the exact evidence or documentation required (min 10 characters).');
        return false;
      }
    }
    setInputError('');
    return true;
  };

  const handleSubmit = async () => {
    if (!validate()) return;

    setDialogState('submitting');
    setErrorMessage('');

    const payload: AssessmentDecisionPayload = {
      assessmentId: assessment.id,
      decision: decisionType,
      reasonOrExplanation: reasonOrComments.trim(),
      assessorComments: reasonOrComments.trim(),
      assessorName: 'Dr. M. S. Rao',
      assessorRole: 'District Testing Commissioner',
      verifiedRequirementIds,
      signatureAcknowledged: attestationConfirmed,
      isMockPayload: true,
      simulateFailure,
    };

    try {
      const res = await assessmentService.recordDecision(payload);
      setResult(res);
      setDialogState('success');
      onDecisionSuccess(res);
    } catch (err: unknown) {
      setDialogState('failure');
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to record decision.'
      );
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleGroup}>
              {decisionType === 'approve' ? (
                <CheckCircle2 size={22} color={Palette.green700} style={styles.headerIcon} />
              ) : decisionType === 'reject' ? (
                <XCircle size={22} color={Palette.dangerText} style={styles.headerIcon} />
              ) : (
                <HelpCircle size={22} color={Palette.amber600} style={styles.headerIcon} />
              )}
              <Text style={styles.headerTitle}>{getDialogTitle()}</Text>
            </View>

            <Pressable
              onPress={handleClose}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Close dialog"
              style={styles.closeBtn}>
              <X size={20} color={Palette.slate600} />
            </Pressable>
          </View>

          {/* Submitting State */}
          {dialogState === 'submitting' && (
            <View style={styles.centeredBox}>
              <LoadingIndicator message="Recording Testing Board Decision..." />
            </View>
          )}

          {/* Success Receipt State */}
          {dialogState === 'success' && result && (
            <ScrollView contentContainerStyle={styles.centeredBox}>
              <View style={styles.successIconCircle}>
                <CheckCircle2 size={44} color={Palette.green700} />
              </View>

              <Text style={styles.receiptTitle}>Testing Board Decision Recorded</Text>
              <Text style={styles.receiptSubtitle}>{result.message}</Text>

              {/* Official Receipt Card */}
              <View style={styles.receiptCard}>
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptKey}>Receipt Ref:</Text>
                  <Text style={styles.receiptValMono}>{result.receiptId}</Text>
                </View>
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptKey}>Decision:</Text>
                  <StatusBadge
                    label={result.statusDisplay}
                    variant={
                      result.decision === 'approve'
                        ? 'success'
                        : result.decision === 'reject'
                        ? 'danger'
                        : 'warning'
                    }
                    size="sm"
                  />
                </View>
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptKey}>Assessor:</Text>
                  <Text style={styles.receiptVal}>{result.assessorName} ({result.assessorRole})</Text>
                </View>
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptKey}>Timestamp:</Text>
                  <Text style={styles.receiptVal}>
                    {new Date(result.timestamp).toLocaleString('en-IN')}
                  </Text>
                </View>
              </View>

              {/* Prototype Disclosure */}
              <View style={styles.protoBanner}>
                <Shield size={14} color={Palette.slate500} style={styles.protoIcon} />
                <Text style={styles.protoText}>{result.disclaimer}</Text>
              </View>

              <Button
                label="Done & Return to Detail"
                onPress={handleClose}
                variant="primary"
                style={styles.fullWidthBtn}
              />
            </ScrollView>
          )}

          {/* Failure / Error State */}
          {dialogState === 'failure' && (
            <View style={styles.centeredBox}>
              <View style={styles.failureIconCircle}>
                <AlertCircle size={44} color={Palette.dangerText} />
              </View>

              <Text style={styles.receiptTitle}>Submission Error</Text>
              <Text style={styles.errorDescription}>{errorMessage}</Text>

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
                  label="Retry"
                  onPress={handleSubmit}
                  variant="primary"
                  leftIcon={<RefreshCw size={16} color={Palette.white} />}
                  style={styles.halfBtn}
                />
              </View>
            </View>
          )}

          {/* Confirm Form State */}
          {dialogState === 'confirm' && (
            <ScrollView style={styles.scrollContent}>
              {/* Context Summary */}
              <View style={styles.summaryBox}>
                <Text style={styles.summaryCandidate}>
                  {assessment.studentName} ({assessment.memberId})
                </Text>
                <Text style={styles.summaryBadge}>
                  {assessment.badgeName} • {assessment.badgeCategory}
                </Text>
                <Text style={styles.summaryVerification}>
                  {verifiedRequirementIds.length} of {assessment.requirements.length} rubric items verified
                </Text>
              </View>

              {/* Explanations / Comments Input */}
              {decisionType === 'approve' && (
                <View style={styles.inputSection}>
                  <Text style={styles.inputLabel}>Board Commendation / Remarks (Optional)</Text>
                  <TextInput
                    placeholder="Enter assessor observations or congratulatory remarks..."
                    value={reasonOrComments}
                    onChangeText={setReasonOrComments}
                    multiline={true}
                    numberOfLines={3}
                  />
                </View>
              )}

              {decisionType === 'reject' && (
                <View style={styles.inputSection}>
                  <Text style={styles.inputLabel}>Reason for Rejection *</Text>
                  <TextInput
                    placeholder="State specific testing standard or practical shortfall..."
                    value={reasonOrComments}
                    onChangeText={(t) => {
                      setReasonOrComments(t);
                      if (inputError && t.trim().length >= 10) setInputError('');
                    }}
                    multiline={true}
                    numberOfLines={3}
                    errorMessage={inputError}
                  />
                  <Text style={styles.helperText}>
                    Constructive feedback will be communicated to the candidate's Scout Master.
                  </Text>
                </View>
              )}

              {decisionType === 'request_evidence' && (
                <View style={styles.inputSection}>
                  <Text style={styles.inputLabel}>Required Evidence Description *</Text>
                  <TextInput
                    placeholder="Describe specific field photographs, log diary or testing records needed..."
                    value={reasonOrComments}
                    onChangeText={(t) => {
                      setReasonOrComments(t);
                      if (inputError && t.trim().length >= 10) setInputError('');
                    }}
                    multiline={true}
                    numberOfLines={3}
                    errorMessage={inputError}
                  />
                </View>
              )}

              {/* Visual Attestation Checkbox */}
              <Pressable
                onPress={() => setAttestationConfirmed(!attestationConfirmed)}
                accessible={true}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: attestationConfirmed }}
                accessibilityLabel="Confirm visual testing board attestation"
                style={styles.attestationRow}>
                <View style={[styles.checkboxOuter, attestationConfirmed && styles.checkboxChecked]}>
                  {attestationConfirmed && <CheckCircle2 size={16} color={Palette.white} />}
                </View>
                <Text style={styles.attestationLabel}>
                  I confirm this recommendation as assigned Testing Board Assessor in mock session.
                </Text>
              </Pressable>

              {/* Test failure simulation switch */}
              <View style={styles.simToggleBox}>
                <View style={styles.simTextCol}>
                  <Text style={styles.simTitle}>Simulate Gateway Failure</Text>
                  <Text style={styles.simDesc}>Test error feedback and retry recovery UI.</Text>
                </View>
                <Switch
                  value={simulateFailure}
                  onValueChange={setSimulateFailure}
                  trackColor={{ false: Palette.slate300, true: Palette.amber600 }}
                />
              </View>

              {/* Actions */}
              <View style={styles.actionRowDouble}>
                <Button
                  label="Cancel"
                  onPress={handleClose}
                  variant="outline"
                  style={styles.halfBtn}
                />
                <Button
                  label={
                    decisionType === 'approve'
                      ? 'Record Approval'
                      : decisionType === 'reject'
                      ? 'Confirm Rejection'
                      : 'Request Evidence'
                  }
                  onPress={handleSubmit}
                  variant={decisionType === 'reject' ? 'danger' : 'primary'}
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
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 37, 55, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxHeight: '85%',
    backgroundColor: Palette.white,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
  },
  header: {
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
  headerTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  closeBtn: {
    minWidth: TouchTarget.minWidth,
    minHeight: TouchTarget.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: Spacing.lg,
  },
  summaryBox: {
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    marginBottom: Spacing.md,
  },
  summaryCandidate: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate900,
  },
  summaryBadge: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.navy800,
    marginTop: 2,
    fontWeight: Typography.fontWeights.medium,
  },
  summaryVerification: {
    fontSize: 11,
    color: Palette.slate500,
    marginTop: 4,
  },
  inputSection: {
    marginBottom: Spacing.md,
  },
  inputLabel: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate700,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.xs,
  },
  helperText: {
    fontSize: 11,
    color: Palette.slate500,
    marginTop: 4,
  },
  attestationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
    marginBottom: Spacing.md,
  },
  checkboxOuter: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: Palette.slate400,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  checkboxChecked: {
    backgroundColor: Palette.navy800,
    borderColor: Palette.navy800,
  },
  attestationLabel: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate700,
    lineHeight: 16,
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
  },
  actionRowDouble: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  halfBtn: {
    flex: 1,
  },
  fullWidthBtn: {
    width: '100%',
    marginTop: Spacing.md,
  },
  centeredBox: {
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
  protoBanner: {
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
  errorDescription: {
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
