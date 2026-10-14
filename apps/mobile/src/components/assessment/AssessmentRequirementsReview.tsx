import React from 'react';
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
  CheckSquare,
  Circle,
  Square,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Card, CardBody, StatusBadge } from '@/components/ui';
import { AssessmentRequirementItem } from '@/services/types';

interface AssessmentRequirementsReviewProps {
  badgeName: string;
  badgeCategory: string;
  requirements: AssessmentRequirementItem[];
  verifiedIds: string[];
  onToggleRequirement: (reqId: string) => void;
  canEdit: boolean;
}

export const AssessmentRequirementsReview: React.FC<AssessmentRequirementsReviewProps> = ({
  badgeName,
  badgeCategory,
  requirements,
  verifiedIds,
  onToggleRequirement,
  canEdit,
}) => {
  const verifiedCount = verifiedIds.length;
  const totalCount = requirements.length;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          <Award size={18} color={Palette.navy800} style={styles.titleIcon} />
          <Text style={styles.sectionTitle}>Requirement Verification Rubric</Text>
        </View>
        <StatusBadge
          label={`${verifiedCount}/${totalCount} Verified`}
          variant={verifiedCount === totalCount ? 'success' : 'warning'}
          size="sm"
        />
      </View>

      {/* Official HSGA Criteria Notice */}
      <View style={styles.disclaimerBanner}>
        <AlertTriangle size={15} color={Palette.amber700} style={styles.disclaimerIcon} />
        <View style={styles.disclaimerTextCol}>
          <Text style={styles.disclaimerTitle}>Configurable Proficiency Rubric</Text>
          <Text style={styles.disclaimerBody}>
            Practical testing criteria modeled per standard Scoutcraft guidelines. Official badge syllabus and mandatory testing board minimums are subject to confirmation by the HSGA State Training Commissioner.
          </Text>
        </View>
      </View>

      <Card style={styles.card}>
        <CardBody style={styles.cardBody}>
          {requirements.map((req, idx) => {
            const isVerified = verifiedIds.includes(req.id);

            return (
              <View
                key={req.id}
                style={[
                  styles.reqRow,
                  idx !== requirements.length - 1 && styles.rowBorder,
                ]}>
                {/* Interactive Checkbox / Verification Control */}
                <Pressable
                  disabled={!canEdit}
                  onPress={() => onToggleRequirement(req.id)}
                  accessible={true}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isVerified }}
                  accessibilityLabel={`Requirement ${req.code}, ${req.title}, ${isVerified ? 'verified' : 'unverified'}`}
                  style={({ pressed }) => [
                    styles.checkCol,
                    pressed && canEdit && styles.checkPressed,
                  ]}>
                  {isVerified ? (
                    <CheckSquare size={22} color={Palette.green700} />
                  ) : (
                    <Square size={22} color={canEdit ? Palette.slate500 : Palette.slate300} />
                  )}
                </Pressable>

                <View style={styles.contentCol}>
                  <View style={styles.titleLine}>
                    <View style={styles.codeTag}>
                      <Text style={styles.codeText}>{req.code}</Text>
                    </View>
                    <Text
                      style={[
                        styles.reqTitle,
                        isVerified && styles.reqTitleVerified,
                      ]}>
                      {req.title}
                    </Text>
                  </View>

                  <Text style={styles.reqDesc}>{req.description}</Text>

                  {isVerified && (
                    <View style={styles.verificationMeta}>
                      <CheckCircle2 size={12} color={Palette.green700} style={styles.metaIcon} />
                      <Text style={styles.metaText}>
                        Verified by Assessor
                        {req.verifiedDate ? ` on ${req.verifiedDate}` : ''}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </CardBody>
      </Card>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleIcon: {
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
    alignItems: 'flex-start',
    backgroundColor: Palette.amber50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.amber100,
    padding: Spacing.md,
    marginTop: Spacing.xs,
    marginBottom: Spacing.md,
  },
  disclaimerIcon: {
    marginRight: Spacing.xs,
    marginTop: 2,
  },
  disclaimerTextCol: {
    flex: 1,
  },
  disclaimerTitle: {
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
  card: {
    backgroundColor: Palette.white,
  },
  cardBody: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  reqRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: Spacing.md,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate100,
  },
  checkCol: {
    minWidth: TouchTarget.minWidth,
    minHeight: TouchTarget.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.xs,
    marginTop: -8,
  },
  checkPressed: {
    opacity: 0.7,
  },
  contentCol: {
    flex: 1,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  codeTag: {
    backgroundColor: Palette.slate200,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: BorderRadius.xs,
    marginRight: 6,
  },
  codeText: {
    fontSize: 10,
    fontFamily: 'monospace',
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate700,
  },
  reqTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate900,
    flex: 1,
  },
  reqTitleVerified: {
    color: Palette.navy800,
  },
  reqDesc: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    lineHeight: 16,
    marginTop: 2,
  },
  verificationMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  metaIcon: {
    marginRight: 4,
  },
  metaText: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.green700,
  },
});
