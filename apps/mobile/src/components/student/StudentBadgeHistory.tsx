import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Award, Calendar, CheckCircle2, ChevronRight, Clock, ShieldCheck, UserCheck } from 'lucide-react-native';
import { useRouter } from 'expo-router';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Card, CardBody, StatusBadge } from '@/components/ui';
import { StudentBadgeRecord } from '@/services/types';

interface StudentBadgeHistoryProps {
  badges: StudentBadgeRecord[];
}

export const StudentBadgeHistory: React.FC<StudentBadgeHistoryProps> = ({ badges }) => {
  const router = useRouter();
  return (
    <View style={styles.container}>
      <View style={styles.sectionHeader}>
        <View style={styles.titleRow}>
          <ShieldCheck size={18} color={Palette.navy800} style={styles.sectionIcon} />
          <Text style={styles.sectionTitle}>Proficiency Badges & Qualifications</Text>
        </View>
        <Text style={styles.badgeCount}>{badges.length} recorded</Text>
      </View>

      <Card style={styles.card}>
        <CardBody style={styles.cardBody}>
          {badges.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Award size={32} color={Palette.slate300} style={styles.emptyIcon} />
              <Text style={styles.emptyText}>No proficiency badges recorded yet.</Text>
              <Text style={styles.emptySubtext}>
                Badges verified during district testing rallies will appear here.
              </Text>
            </View>
          ) : (
            badges.map((badge, idx) => {
              const isVerified = badge.status === 'verified' || badge.status === 'issued';
              const isRecommended = badge.status === 'recommended';

              return (
                <View
                  key={badge.id}
                  style={[
                    styles.badgeRow,
                    idx !== badges.length - 1 && styles.rowBorder,
                  ]}>
                  <View style={styles.badgeIconCol}>
                    <View
                      style={[
                        styles.badgeIconWrap,
                        isVerified
                          ? styles.iconWrapVerified
                          : isRecommended
                          ? styles.iconWrapRecommended
                          : styles.iconWrapPending,
                      ]}>
                      <Award
                        size={20}
                        color={
                          isVerified
                            ? Palette.green700
                            : isRecommended
                            ? Palette.navy800
                            : Palette.amber600
                        }
                      />
                    </View>
                  </View>

                  <View style={styles.badgeInfoCol}>
                    <View style={styles.badgeHeaderRow}>
                      <Text style={styles.badgeName}>{badge.badgeName}</Text>
                      <StatusBadge
                        label={badge.statusDisplay}
                        variant={
                          isVerified
                            ? 'success'
                            : isRecommended
                            ? 'info'
                            : 'warning'
                        }
                        size="sm"
                      />
                    </View>

                    <Text style={styles.categoryText}>Category: {badge.category}</Text>

                    {/* Assessor & Award Details */}
                    <View style={styles.metaContainer}>
                      {badge.awardedDate && (
                        <View style={styles.metaRow}>
                          <Calendar size={12} color={Palette.slate500} style={styles.metaIcon} />
                          <Text style={styles.metaText}>Issued / Tested: {badge.awardedDate}</Text>
                        </View>
                      )}

                      {badge.assessorName && (
                        <View style={styles.metaRow}>
                          <UserCheck size={12} color={Palette.navy800} style={styles.metaIcon} />
                          <Text style={styles.metaText}>
                            Assessor: {badge.assessorName}
                            {badge.assessorRole ? ` (${badge.assessorRole})` : ''}
                          </Text>
                        </View>
                      )}

                      {!isVerified && (
                        <Pressable
                          style={styles.queueLink}
                          onPress={() => router.push('/badge-assessment')}
                          accessible={true}
                          accessibilityRole="button"
                          accessibilityLabel="Open Testing Board Queue"
                        >
                          <Text style={styles.queueLinkText}>Review in Testing Board Queue</Text>
                          <ChevronRight size={12} color={Palette.navy800} />
                        </Pressable>
                      )}
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </CardBody>
      </Card>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  badgeCount: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
  },
  card: {
    backgroundColor: Palette.white,
  },
  cardBody: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  emptyContainer: {
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    marginBottom: Spacing.xs,
  },
  emptyText: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate700,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    textAlign: 'center',
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    padding: Spacing.md,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate100,
  },
  badgeIconCol: {
    marginRight: Spacing.md,
    justifyContent: 'flex-start',
  },
  badgeIconWrap: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapVerified: {
    backgroundColor: Palette.green50,
  },
  iconWrapRecommended: {
    backgroundColor: Palette.navy50,
  },
  iconWrapPending: {
    backgroundColor: Palette.amber50,
  },
  badgeInfoCol: {
    flex: 1,
  },
  badgeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  badgeName: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate900,
    flex: 1,
    marginRight: Spacing.xs,
  },
  categoryText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginBottom: 4,
  },
  metaContainer: {
    marginTop: 2,
    gap: 3,
  },
  metaRow: {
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
  queueLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    paddingVertical: 2,
    alignSelf: 'flex-start',
  },
  queueLinkText: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
  },
});
