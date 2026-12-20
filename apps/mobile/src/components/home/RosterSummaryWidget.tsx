import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AlertCircle, ArrowRight, CheckCircle2, Users } from 'lucide-react-native';
import { Href, useRouter } from 'expo-router';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Card, CardBody, CardHeader } from '@/components/ui';
import { DashboardMetrics } from '@/services/dashboardService';

interface RosterSummaryWidgetProps {
  metrics: DashboardMetrics;
}

interface AttentionItem {
  id: string;
  title: string;
  meta: string;
  count?: number;
  high: boolean;
  route: Href;
}

/** Real numbers for the leader's unit and what needs their attention. */
export const RosterSummaryWidget: React.FC<RosterSummaryWidgetProps> = ({ metrics }) => {
  const router = useRouter();
  const pct = metrics.attendancePercentageThisMonth;

  const items: AttentionItem[] = [];
  if (metrics.unitsWithoutRoll7Days) {
    items.push({
      id: 'roll',
      title: 'No roll taken in the last 7 days',
      meta: 'Attendance',
      high: true,
      route: '/(tabs)/attendance',
    });
  }
  if (metrics.trainingRework) {
    items.push({
      id: 'rework',
      title: 'Training sent back for rework',
      meta: 'Training · check the reviewer\'s note',
      count: metrics.trainingRework,
      high: true,
      route: '/(tabs)/training',
    });
  }
  const docs = (metrics.documentsExpiring ?? 0) + (metrics.documentsExpired ?? 0);
  if (docs) {
    items.push({
      id: 'documents',
      title: metrics.documentsExpired ? 'Documents expired or expiring' : 'Documents expiring within 30 days',
      meta: 'Documents · renew with a new version',
      count: docs,
      high: Boolean(metrics.documentsExpired),
      route: '/(tabs)/students',
    });
  }
  const waiting = (metrics.trainingWaiting ?? 0) + (metrics.badgesWaiting ?? 0);
  if (waiting) {
    items.push({
      id: 'waiting',
      title: 'Training waiting for district review',
      meta: 'Training · nothing to do yet',
      count: waiting,
      high: false,
      route: '/(tabs)/training',
    });
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>My Unit</Text>
      </View>

      <Card style={styles.card}>
        <CardHeader style={styles.cardHeader}>
          <View style={styles.rosterStatRow}>
            <View style={styles.statBox}>
              <View style={styles.statIconRow}>
                <Users size={16} color={Palette.navy800} />
                <Text style={styles.statLabel}>Active members</Text>
              </View>
              <Text style={styles.statValue}>{metrics.membersActive ?? '—'}</Text>
              <Text style={styles.statSubtext}>
                {metrics.scouts ?? 0} Scouts • {metrics.guides ?? 0} Guides
              </Text>
            </View>

            <View style={styles.dividerVertical} />

            <View style={styles.statBox}>
              <View style={styles.statIconRow}>
                <CheckCircle2 size={16} color={Palette.green700} />
                <Text style={styles.statLabel}>Attendance this month</Text>
              </View>
              <Text style={styles.statValue}>{pct === null ? '—' : `${pct}%`}</Text>
              {pct === null ? (
                <Text style={styles.statSubtext}>
                  {metrics.rollsThisMonth ? 'No present or absent marks yet' : 'No rolls yet this month'}
                </Text>
              ) : (
                <View
                  style={styles.progressBarTrack}
                  accessible
                  accessibilityLabel={`Attendance this month ${pct} percent`}>
                  <View style={[styles.progressBarFill, { width: `${Math.min(pct, 100)}%` }]} />
                </View>
              )}
            </View>
          </View>
        </CardHeader>

        <CardBody style={styles.cardBody}>
          <Text style={styles.subhead}>Needs your attention</Text>
          {items.length === 0 ? (
            <Text style={styles.taskMeta}>Nothing right now.</Text>
          ) : (
            items.map((item, idx) => (
              <Pressable
                key={item.id}
                onPress={() => router.push(item.route)}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}${item.count ? `, ${item.count}` : ''}`}
                style={[styles.taskRow, idx !== items.length - 1 && styles.taskRowBorder]}>
                <View style={styles.taskIconContainer}>
                  <AlertCircle size={16} color={item.high ? Palette.amber600 : Palette.slate500} />
                </View>
                <View style={styles.taskTextContainer}>
                  <Text style={styles.taskTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.taskMeta}>{item.meta}</Text>
                </View>
                {item.count ? (
                  <View style={styles.countPill}>
                    <Text style={styles.countPillText}>{item.count}</Text>
                  </View>
                ) : null}
              </Pressable>
            ))
          )}

          <Pressable
            onPress={() => router.push('/(tabs)/students')}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="View full student roster"
            style={({ pressed }) => [styles.viewAllRow, pressed && styles.viewAllPressed]}>
            <Text style={styles.viewAllText}>View Full Student Register</Text>
            <ArrowRight size={16} color={Palette.navy800} />
          </Pressable>
        </CardBody>
      </Card>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.xl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate500,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  card: {
    backgroundColor: Palette.white,
  },
  cardHeader: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate100,
    paddingBottom: Spacing.md,
  },
  rosterStatRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statBox: {
    flex: 1,
  },
  statIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginLeft: 4,
    fontWeight: Typography.fontWeights.medium,
  },
  statValue: {
    fontSize: Typography.fontSizes.xxl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate900,
    lineHeight: Typography.lineHeights.xxl,
  },
  statSubtext: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginTop: 2,
  },
  dividerVertical: {
    width: 1,
    height: 48,
    backgroundColor: Palette.slate200,
    marginHorizontal: Spacing.md,
  },
  cardBody: {
    paddingTop: Spacing.md,
  },
  subhead: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate600,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: Spacing.sm,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  taskRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate100,
  },
  taskIconContainer: {
    marginRight: Spacing.sm,
  },
  taskTextContainer: {
    flex: 1,
  },
  taskTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate800,
  },
  taskMeta: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginTop: 1,
  },
  countPill: {
    backgroundColor: Palette.amber50,
    borderColor: Palette.amber100,
    borderWidth: 1,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    marginLeft: Spacing.sm,
  },
  countPillText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.amber700,
  },
  viewAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.md,
    marginTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Palette.slate100,
  },
  viewAllPressed: {
    opacity: 0.7,
  },
  viewAllText: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
  },
  progressBarTrack: {
    height: 6,
    backgroundColor: Palette.slate200,
    borderRadius: BorderRadius.full,
    marginTop: 6,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Palette.green700,
    borderRadius: BorderRadius.full,
  },
});
