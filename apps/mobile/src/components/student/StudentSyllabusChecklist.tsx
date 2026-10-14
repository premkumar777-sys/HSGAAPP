import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Lock,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Card, CardBody, StatusBadge } from '@/components/ui';
import { StudentSyllabusStage } from '@/services/types';

interface StudentSyllabusChecklistProps {
  stages: StudentSyllabusStage[];
}

export const StudentSyllabusChecklist: React.FC<StudentSyllabusChecklistProps> = ({
  stages,
}) => {
  // By default, expand the first stage that is 'in_progress', or the first stage
  const [expandedStageIds, setExpandedStageIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    const inProgress = stages.find((s) => s.status === 'in_progress');
    if (inProgress) {
      initial[inProgress.stageId] = true;
    } else if (stages.length > 0) {
      initial[stages[0].stageId] = true;
    }
    return initial;
  });

  const toggleStage = (stageId: string) => {
    setExpandedStageIds((prev) => ({
      ...prev,
      [stageId]: !prev[stageId],
    }));
  };

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <View style={styles.titleRow}>
          <Award size={18} color={Palette.navy800} style={styles.sectionIcon} />
          <Text style={styles.sectionTitle}>Syllabus Advancement Checklist</Text>
        </View>
      </View>

      {/* Official HSGA Criteria Disclaimer Banner */}
      <View style={styles.disclaimerBanner}>
        <AlertTriangle size={16} color={Palette.amber700} style={styles.disclaimerIcon} />
        <View style={styles.disclaimerTextCol}>
          <Text style={styles.disclaimerHeading}>Configurable Syllabus Criteria</Text>
          <Text style={styles.disclaimerBody}>
            Baseline items modeled per standard Scout syllabus. Official advancement criteria, testing prerequisites, and badge completion rules are subject to confirmation by the HSGA State Training Commissioner (PRD Section 19).
          </Text>
        </View>
      </View>

      {/* Stage Cards */}
      {stages.map((stage) => {
        const isExpanded = !!expandedStageIds[stage.stageId];
        const isCompleted = stage.status === 'completed';
        const isInProgress = stage.status === 'in_progress';
        const isLocked = stage.status === 'locked';

        return (
          <Card key={stage.stageId} style={styles.stageCard}>
            <CardBody style={styles.stageCardBody}>
              {/* Header Toggle */}
              <Pressable
                onPress={() => toggleStage(stage.stageId)}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={`${stage.rankTitle}, ${stage.completedCount} of ${stage.requirementsCount} requirements completed, ${stage.status}`}
                style={({ pressed }) => [
                  styles.stageHeaderRow,
                  pressed && styles.stageHeaderPressed,
                ]}>
                <View style={styles.stageStatusIcon}>
                  {isCompleted ? (
                    <CheckCircle2 size={20} color={Palette.green700} />
                  ) : isInProgress ? (
                    <Award size={20} color={Palette.amber600} />
                  ) : (
                    <Lock size={18} color={Palette.slate400} />
                  )}
                </View>

                <View style={styles.stageTitleCol}>
                  <Text style={styles.stageTitle}>{stage.rankTitle}</Text>
                  <Text style={styles.stageProgressText}>
                    {stage.completedCount} of {stage.requirementsCount} verified requirements
                  </Text>
                </View>

                <View style={styles.stageRightCol}>
                  <StatusBadge
                    label={
                      isCompleted
                        ? 'Completed'
                        : isInProgress
                        ? 'In Progress'
                        : 'Locked'
                    }
                    variant={isCompleted ? 'success' : isInProgress ? 'warning' : 'neutral'}
                    size="sm"
                  />
                  <View style={styles.chevronWrapper}>
                    {isExpanded ? (
                      <ChevronUp size={18} color={Palette.slate500} />
                    ) : (
                      <ChevronDown size={18} color={Palette.slate500} />
                    )}
                  </View>
                </View>
              </Pressable>

              {/* Collapsible Requirements List */}
              {isExpanded && (
                <View style={styles.requirementsList}>
                  <View style={styles.requirementsDivider} />

                  {stage.requirements.length === 0 ? (
                    <Text style={styles.emptyRequirementsText}>
                      {isLocked
                        ? 'Requirements become accessible after qualifying for previous stages.'
                        : 'Standard requirements completed and verified.'}
                    </Text>
                  ) : (
                    stage.requirements.map((req, idx) => (
                      <View
                        key={req.id}
                        style={[
                          styles.requirementItem,
                          idx !== stage.requirements.length - 1 && styles.reqBorder,
                        ]}>
                        <View style={styles.reqCheckCol}>
                          {req.completed ? (
                            <CheckCircle2 size={18} color={Palette.green700} />
                          ) : (
                            <Circle size={18} color={Palette.slate400} />
                          )}
                        </View>

                        <View style={styles.reqContentCol}>
                          <View style={styles.reqHeaderRow}>
                            <View style={styles.codeBadge}>
                              <Text style={styles.codeText}>{req.code}</Text>
                            </View>
                            <Text
                              style={[
                                styles.reqTitle,
                                req.completed && styles.reqTitleCompleted,
                              ]}>
                              {req.title}
                            </Text>
                          </View>

                          <Text style={styles.reqDescription}>{req.description}</Text>

                          {req.completed && req.verifiedDate ? (
                            <Text style={styles.verifiedMeta}>
                              Verified: {req.verifiedDate}
                              {req.verifiedBy ? ` by ${req.verifiedBy}` : ''}
                            </Text>
                          ) : !req.completed ? (
                            <Text style={styles.pendingMeta}>
                              Pending practical assessment
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    ))
                  )}
                </View>
              )}
            </CardBody>
          </Card>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.lg,
  },
  sectionHeader: {
    marginBottom: Spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionIcon: {
    marginRight: Spacing.xs,
  },
  sectionTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  disclaimerBanner: {
    flexDirection: 'row',
    backgroundColor: Palette.amber50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.amber100,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    marginTop: Spacing.xs,
  },
  disclaimerIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  disclaimerTextCol: {
    flex: 1,
  },
  disclaimerHeading: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.amber700,
    marginBottom: 2,
  },
  disclaimerBody: {
    fontSize: 11,
    color: Palette.slate700,
    lineHeight: 15,
  },
  stageCard: {
    backgroundColor: Palette.white,
    marginBottom: Spacing.sm,
  },
  stageCardBody: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  stageHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    minHeight: TouchTarget.minHeight,
  },
  stageHeaderPressed: {
    backgroundColor: Palette.slate50,
  },
  stageStatusIcon: {
    width: 28,
    alignItems: 'center',
    marginRight: Spacing.sm,
  },
  stageTitleCol: {
    flex: 1,
  },
  stageTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate900,
  },
  stageProgressText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginTop: 1,
  },
  stageRightCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  chevronWrapper: {
    marginLeft: 4,
  },
  requirementsList: {
    backgroundColor: Palette.slate50,
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
  },
  requirementsDivider: {
    height: 1,
    backgroundColor: Palette.slate200,
    marginBottom: Spacing.sm,
  },
  emptyRequirementsText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    fontStyle: 'italic',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
  requirementItem: {
    flexDirection: 'row',
    paddingVertical: Spacing.sm,
  },
  reqBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate200,
  },
  reqCheckCol: {
    width: 26,
    paddingTop: 2,
    alignItems: 'flex-start',
  },
  reqContentCol: {
    flex: 1,
  },
  reqHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  codeBadge: {
    backgroundColor: Palette.slate200,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: BorderRadius.xs,
    marginRight: 6,
  },
  codeText: {
    fontSize: 10,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate700,
    fontFamily: 'monospace',
  },
  reqTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate800,
    flex: 1,
  },
  reqTitleCompleted: {
    color: Palette.slate900,
  },
  reqDescription: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    lineHeight: 16,
    marginTop: 2,
  },
  verifiedMeta: {
    fontSize: 11,
    color: Palette.green700,
    fontWeight: Typography.fontWeights.medium,
    marginTop: 3,
  },
  pendingMeta: {
    fontSize: 11,
    color: Palette.slate500,
    fontStyle: 'italic',
    marginTop: 3,
  },
});
