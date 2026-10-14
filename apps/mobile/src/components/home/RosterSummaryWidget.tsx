import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AlertCircle, ArrowRight, CheckCircle2, Users } from 'lucide-react-native';
import { useRouter } from 'expo-router';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Card, CardBody, CardHeader } from '@/components/ui';
import { PendingTask } from '@/services/types';
import { StudentRosterMetrics } from '@/services/studentService';

interface RosterSummaryWidgetProps {
  metrics: StudentRosterMetrics;
  tasks: PendingTask[];
}

export const RosterSummaryWidget: React.FC<RosterSummaryWidgetProps> = ({
  metrics,
  tasks,
}) => {
  const router = useRouter();

  return (
    <View style={styles.container}>
      {/* Section Header with Explicit Mock Indicator */}
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Roster & Action Items</Text>
        <View style={styles.mockTag}>
          <Text style={styles.mockTagText}>Sample Data</Text>
        </View>
      </View>

      <Card style={styles.card}>
        <CardHeader style={styles.cardHeader}>
          <View style={styles.rosterStatRow}>
            <View style={styles.statBox}>
              <View style={styles.statIconRow}>
                <Users size={16} color={Palette.navy800} />
                <Text style={styles.statLabel}>Enrolled</Text>
              </View>
              <Text style={styles.statValue}>{metrics.totalEnrolled}</Text>
              <Text style={styles.statSubtext}>
                {metrics.scoutsCount} Scouts • {metrics.guidesCount} Guides
              </Text>
            </View>

            <View style={styles.dividerVertical} />

            <View style={styles.statBox}>
              <View style={styles.statIconRow}>
                <CheckCircle2 size={16} color={Palette.green700} />
                <Text style={styles.statLabel}>Avg Attendance</Text>
              </View>
              <Text style={styles.statValue}>{metrics.averageAttendanceRate}%</Text>
              {/* Visual Attendance Progress Bar */}
              <View style={styles.progressBarTrack}>
                <View
                  style={[
                    styles.progressBarFill,
                    { width: `${Math.min(metrics.averageAttendanceRate, 100)}%` },
                  ]}
                />
              </View>
            </View>
          </View>

          {/* Patrol Breakdown Badges */}
          <View style={styles.patrolPillRow}>
            <View style={styles.patrolChip}>
              <Text style={styles.patrolChipText}>Cheetah (12)</Text>
            </View>
            <View style={styles.patrolChip}>
              <Text style={styles.patrolChipText}>Falcon (12)</Text>
            </View>
            <View style={styles.patrolChip}>
              <Text style={styles.patrolChipText}>Tiger (14)</Text>
            </View>
          </View>
        </CardHeader>

        {/* Action Items / Tasks */}
        <CardBody style={styles.cardBody}>
          <Text style={styles.subhead}>Pending Tasks Awaiting Action</Text>
          {tasks.map((task, idx) => (
            <View
              key={task.id}
              style={[
                styles.taskRow,
                idx !== tasks.length - 1 && styles.taskRowBorder,
              ]}>
              <View style={styles.taskIconContainer}>
                <AlertCircle
                  size={16}
                  color={task.priority === 'high' ? Palette.amber600 : Palette.slate500}
                />
              </View>
              <View style={styles.taskTextContainer}>
                <Text style={styles.taskTitle} numberOfLines={1}>
                  {task.title}
                </Text>
                <Text style={styles.taskMeta}>
                  {task.categoryDisplay} • Due {task.dueDate}
                </Text>
              </View>
              {task.count ? (
                <View style={styles.countPill}>
                  <Text style={styles.countPillText}>{task.count}</Text>
                </View>
              ) : null}
            </View>
          ))}

          {/* Roster Navigation Link */}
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
  mockTag: {
    backgroundColor: Palette.slate200,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
  },
  mockTagText: {
    fontSize: 10,
    color: Palette.slate600,
    fontWeight: Typography.fontWeights.medium,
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
  patrolPillRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: Spacing.md,
  },
  patrolChip: {
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  patrolChipText: {
    fontSize: 10,
    color: Palette.slate600,
    fontWeight: Typography.fontWeights.medium,
  },
});
