import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Award,
  Calendar,
  ChevronRight,
  Clock,
  User,
  UserCheck,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Card, CardBody, StatusBadge } from '@/components/ui';
import { BadgeAssessmentItem, BadgeAssessmentStatus } from '@/services/types';

interface AssessmentCardProps {
  assessment: BadgeAssessmentItem;
  onPress: (assessmentId: string) => void;
}

export const AssessmentCard: React.FC<AssessmentCardProps> = ({
  assessment,
  onPress,
}) => {
  const isGuide = assessment.section === 'Guide';

  const getStatusVariant = (status: BadgeAssessmentStatus) => {
    switch (status) {
      case 'approved':
        return 'success';
      case 'in_review':
        return 'info';
      case 'needs_evidence':
        return 'warning';
      case 'rejected':
        return 'danger';
      case 'pending':
      default:
        return 'warning';
    }
  };

  return (
    <Card style={styles.card}>
      <CardBody style={styles.cardBody}>
        <Pressable
          onPress={() => onPress(assessment.id)}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={`Assessment for ${assessment.studentName}, ${assessment.badgeName}, Status: ${assessment.statusDisplay}`}
          style={({ pressed }) => [
            styles.touchable,
            pressed && styles.pressed,
          ]}>
          {/* Top Row: Badge Title & Status */}
          <View style={styles.headerRow}>
            <View style={styles.badgeTitleRow}>
              <View style={[styles.badgeIconWrap, isGuide ? styles.iconWrapGuide : styles.iconWrapScout]}>
                <Award size={18} color={isGuide ? Palette.amber700 : Palette.navy800} />
              </View>
              <View style={styles.badgeTitleTextCol}>
                <Text style={styles.badgeName} numberOfLines={1}>
                  {assessment.badgeName}
                </Text>
                <Text style={styles.badgeCategory}>
                  {assessment.badgeCategory} • {assessment.rankDisplay}
                </Text>
              </View>
            </View>

            <StatusBadge
              label={assessment.statusDisplay}
              variant={getStatusVariant(assessment.status)}
              size="sm"
            />
          </View>

          {/* Candidate Student Row */}
          <View style={styles.studentInfoRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {assessment.studentName
                  .split(' ')
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')}
              </Text>
            </View>

            <View style={styles.studentDetailsCol}>
              <View style={styles.nameLine}>
                <Text style={styles.studentName}>{assessment.studentName}</Text>
                <View style={styles.memberIdBadge}>
                  <Text style={styles.memberIdText}>{assessment.memberId}</Text>
                </View>
              </View>
              <Text style={styles.studentMeta}>
                {assessment.patrolName} • {assessment.section}
              </Text>
            </View>
          </View>

          {/* Submission and Assessor Meta */}
          <View style={styles.metaDivider} />
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Calendar size={13} color={Palette.slate500} style={styles.metaIcon} />
              <Text style={styles.metaText}>Submitted: {assessment.submittedDate}</Text>
            </View>

            {assessment.assignedAssessorName ? (
              <View style={styles.metaItem}>
                <UserCheck size={13} color={Palette.green700} style={styles.metaIcon} />
                <Text style={styles.metaAssessorText} numberOfLines={1}>
                  {assessment.assignedAssessorName}
                </Text>
              </View>
            ) : (
              <View style={styles.metaItem}>
                <Clock size={13} color={Palette.amber600} style={styles.metaIcon} />
                <Text style={styles.metaUnassignedText}>Unassigned</Text>
              </View>
            )}
          </View>

          {/* Action Row */}
          <View style={styles.actionRow}>
            <Text style={styles.actionLabel}>Open Board Review</Text>
            <ChevronRight size={16} color={Palette.navy800} />
          </View>
        </Pressable>
      </CardBody>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.white,
    marginBottom: Spacing.md,
  },
  cardBody: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  touchable: {
    padding: Spacing.md,
  },
  pressed: {
    backgroundColor: Palette.slate50,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  badgeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: Spacing.xs,
  },
  badgeIconWrap: {
    width: 34,
    height: 34,
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  iconWrapScout: {
    backgroundColor: Palette.navy50,
  },
  iconWrapGuide: {
    backgroundColor: Palette.amber50,
  },
  badgeTitleTextCol: {
    flex: 1,
  },
  badgeName: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
  },
  badgeCategory: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginTop: 1,
  },
  studentInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.slate50,
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.sm,
    backgroundColor: Palette.slate200,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  avatarText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate700,
  },
  studentDetailsCol: {
    flex: 1,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 1,
  },
  studentName: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate900,
  },
  memberIdBadge: {
    backgroundColor: Palette.slate200,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: BorderRadius.xs,
  },
  memberIdText: {
    fontSize: 10,
    fontFamily: 'monospace',
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate700,
  },
  studentMeta: {
    fontSize: 11,
    color: Palette.slate500,
  },
  metaDivider: {
    height: 1,
    backgroundColor: Palette.slate100,
    marginBottom: Spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaIcon: {
    marginRight: 4,
  },
  metaText: {
    fontSize: 11,
    color: Palette.slate600,
  },
  metaAssessorText: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.green700,
    maxWidth: 160,
  },
  metaUnassignedText: {
    fontSize: 11,
    fontStyle: 'italic',
    color: Palette.amber700,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingTop: Spacing.xs,
    marginTop: 4,
  },
  actionLabel: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
    marginRight: 2,
  },
});
