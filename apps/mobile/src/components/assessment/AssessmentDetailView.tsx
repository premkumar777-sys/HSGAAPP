import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  FileQuestion,
  HelpCircle,
  School,
  Shield,
  User,
  Users,
  XCircle,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, Card, CardBody, StatusBadge } from '@/components/ui';
import {
  AssessmentDecisionResult,
  BadgeAssessmentDetail,
} from '@/services/types';
import { AssessmentRequirementsReview } from './AssessmentRequirementsReview';
import { AssessmentEvidenceList } from './AssessmentEvidenceList';
import { AssessmentHistoryTimeline } from './AssessmentHistoryTimeline';
import { AssessmentDecisionModal, DecisionType } from './AssessmentDecisionModal';

interface AssessmentDetailViewProps {
  assessment: BadgeAssessmentDetail;
  onBack: () => void;
  onDecisionUpdated: (updatedResult: AssessmentDecisionResult) => void;
}

export const AssessmentDetailView: React.FC<AssessmentDetailViewProps> = ({
  assessment,
  onBack,
  onDecisionUpdated,
}) => {
  // Local requirement verification state initialized from assessment
  const [verifiedReqIds, setVerifiedReqIds] = useState<string[]>(() =>
    assessment.requirements.filter((r) => r.verified).map((r) => r.id)
  );

  // Decision Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [activeDecisionType, setActiveDecisionType] = useState<DecisionType>('approve');

  const handleToggleRequirement = (reqId: string) => {
    setVerifiedReqIds((prev) =>
      prev.includes(reqId)
        ? prev.filter((id) => id !== reqId)
        : [...prev, reqId]
    );
  };

  const handleOpenDecisionModal = (type: DecisionType) => {
    setActiveDecisionType(type);
    setModalVisible(true);
  };

  const isFinalized = assessment.status === 'approved' || assessment.status === 'rejected';

  return (
    <View style={styles.container}>
      {/* Top Navigation Bar with Back Action */}
      <View style={styles.topBar}>
        <Pressable
          onPress={onBack}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Back to assessment queue"
          style={({ pressed }) => [styles.backBtn, pressed && styles.backBtnPressed]}>
          <ArrowLeft size={20} color={Palette.navy800} />
          <Text style={styles.backBtnText}>Assessment Queue</Text>
        </Pressable>

        <StatusBadge
          label={assessment.statusDisplay}
          variant={
            assessment.status === 'approved'
              ? 'success'
              : assessment.status === 'rejected'
              ? 'danger'
              : 'warning'
          }
          size="sm"
        />
      </View>

      <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent}>
        {/* Candidate & Membership Card */}
        <Card style={styles.headerCard}>
          <CardBody style={styles.headerCardBody}>
            <View style={styles.candidateRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {assessment.studentName
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </Text>
              </View>

              <View style={styles.candidateDetails}>
                <Text style={styles.candidateName}>{assessment.studentName}</Text>
                <Text style={styles.memberIdText}>{assessment.memberId}</Text>
                <Text style={styles.candidateMeta}>
                  {assessment.patrolName} • {assessment.section} ({assessment.rankDisplay})
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.unitMetaRow}>
              <View style={styles.unitCol}>
                <Text style={styles.unitLabel}>Troop Unit</Text>
                <Text style={styles.unitVal}>{assessment.unitName}</Text>
              </View>
              <View style={styles.unitCol}>
                <Text style={styles.unitLabel}>School</Text>
                <Text style={styles.unitVal}>{assessment.schoolName}</Text>
              </View>
            </View>
          </CardBody>
        </Card>

        {/* Badge Profile Header */}
        <Card style={styles.badgeCard}>
          <CardBody style={styles.badgeCardBody}>
            <View style={styles.badgeIconBox}>
              <Award size={24} color={Palette.navy800} />
            </View>
            <View style={styles.badgeInfoBox}>
              <Text style={styles.badgeTitle}>{assessment.badgeName}</Text>
              <Text style={styles.badgeCategory}>
                Category: {assessment.badgeCategory}
              </Text>
              {assessment.targetSyllabusStage ? (
                <Text style={styles.targetStageText}>
                  Target: {assessment.targetSyllabusStage}
                </Text>
              ) : null}
            </View>
          </CardBody>
        </Card>

        {/* Requirements Review Rubric */}
        <AssessmentRequirementsReview
          badgeName={assessment.badgeName}
          badgeCategory={assessment.badgeCategory}
          requirements={assessment.requirements}
          verifiedIds={verifiedReqIds}
          onToggleRequirement={handleToggleRequirement}
          canEdit={!isFinalized}
        />

        {/* Evidence List with Mock Placeholders */}
        <AssessmentEvidenceList evidenceList={assessment.evidenceList} />

        {/* Audit Trail & Decision History */}
        <AssessmentHistoryTimeline
          history={assessment.history}
          assessorName={assessment.assignedAssessorName}
          assessorRole={assessment.assignedAssessorRole}
        />

        {/* Testing Board Decision Actions Card */}
        <Card style={styles.actionsCard}>
          <CardBody style={styles.actionsCardBody}>
            <View style={styles.actionsHeader}>
              <Shield size={18} color={Palette.navy800} style={styles.actionsIcon} />
              <Text style={styles.actionsTitle}>Testing Board Decision</Text>
            </View>
            <Text style={styles.actionsSubtitle}>
              {isFinalized
                ? 'This assessment has already reached a finalized decision state.'
                : 'Select an official board evaluation action to submit with your assessor credentials:'}
            </Text>

            {!isFinalized ? (
              <View style={styles.actionButtonsCol}>
                <Button
                  label="Approve Badge Award"
                  onPress={() => handleOpenDecisionModal('approve')}
                  variant="primary"
                  leftIcon={<CheckCircle2 size={18} color={Palette.white} />}
                  style={styles.decisionBtn}
                />

                <Button
                  label="Request Additional Evidence"
                  onPress={() => handleOpenDecisionModal('request_evidence')}
                  variant="outline"
                  leftIcon={<HelpCircle size={18} color={Palette.amber700} />}
                  style={styles.decisionBtn}
                />

                <Button
                  label="Reject Assessment"
                  onPress={() => handleOpenDecisionModal('reject')}
                  variant="danger"
                  leftIcon={<XCircle size={18} color={Palette.white} />}
                  style={styles.decisionBtn}
                />
              </View>
            ) : (
              <View style={styles.finalizedNotice}>
                <Text style={styles.finalizedText}>
                  Current Status: <Text style={styles.bold}>{assessment.statusDisplay}</Text>
                </Text>
              </View>
            )}
          </CardBody>
        </Card>
      </ScrollView>

      {/* Decision Submission Modal */}
      <AssessmentDecisionModal
        visible={modalVisible}
        decisionType={activeDecisionType}
        assessment={assessment}
        verifiedRequirementIds={verifiedReqIds}
        onClose={() => setModalVisible(false)}
        onDecisionSuccess={(res) => {
          onDecisionUpdated(res);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.slate50,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Palette.white,
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate200,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TouchTarget.minHeight,
    paddingRight: Spacing.sm,
  },
  backBtnPressed: {
    opacity: 0.7,
  },
  backBtnText: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
    marginLeft: Spacing.xs,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  headerCard: {
    backgroundColor: Palette.white,
    marginBottom: Spacing.md,
  },
  headerCardBody: {
    padding: Spacing.lg,
  },
  candidateRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.navy50,
    borderWidth: 1,
    borderColor: Palette.navy100,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  avatarText: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  candidateDetails: {
    flex: 1,
  },
  candidateName: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate900,
  },
  memberIdText: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: Palette.slate500,
    marginTop: 1,
  },
  candidateMeta: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: Palette.slate100,
    marginVertical: Spacing.md,
  },
  unitMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  unitCol: {
    flex: 1,
  },
  unitLabel: {
    fontSize: 10,
    color: Palette.slate400,
    textTransform: 'uppercase',
  },
  unitVal: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate800,
    marginTop: 1,
  },
  badgeCard: {
    backgroundColor: Palette.white,
    marginBottom: Spacing.lg,
  },
  badgeCardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  badgeIconBox: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.navy50,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  badgeInfoBox: {
    flex: 1,
  },
  badgeTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  badgeCategory: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    marginTop: 1,
  },
  targetStageText: {
    fontSize: 11,
    color: Palette.green700,
    fontWeight: Typography.fontWeights.medium,
    marginTop: 2,
  },
  actionsCard: {
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.slate200,
    marginBottom: Spacing.lg,
  },
  actionsCardBody: {
    padding: Spacing.lg,
  },
  actionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  actionsIcon: {
    marginRight: Spacing.xs,
  },
  actionsTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  actionsSubtitle: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    marginBottom: Spacing.md,
  },
  actionButtonsCol: {
    gap: Spacing.sm,
  },
  decisionBtn: {
    width: '100%',
  },
  finalizedNotice: {
    backgroundColor: Palette.slate50,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  finalizedText: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate700,
  },
  bold: {
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
});
