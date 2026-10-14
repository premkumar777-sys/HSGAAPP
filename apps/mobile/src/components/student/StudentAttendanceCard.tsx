import React from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Calendar, CheckCircle2, Clock, TrendingUp } from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Card, CardBody, StatusBadge } from '@/components/ui';

interface StudentAttendanceCardProps {
  attendanceRate: number;
  paradesAttended: number;
  totalParadesConducted: number;
  lastSeenDate: string;
}

export const StudentAttendanceCard: React.FC<StudentAttendanceCardProps> = ({
  attendanceRate,
  paradesAttended,
  totalParadesConducted,
  lastSeenDate,
}) => {
  const isExcellent = attendanceRate >= 95;
  const isGood = attendanceRate >= 85 && attendanceRate < 95;

  return (
    <Card style={styles.card}>
      <CardBody style={styles.cardBody}>
        <View style={styles.headerRow}>
          <View style={styles.titleGroup}>
            <TrendingUp size={18} color={Palette.navy800} style={styles.titleIcon} />
            <Text style={styles.title}>Parade Attendance & Standing</Text>
          </View>
          <StatusBadge
            label={isExcellent ? 'Regular Attendee' : isGood ? 'Good Standing' : 'Needs Review'}
            variant={isExcellent ? 'success' : isGood ? 'info' : 'warning'}
            size="sm"
          />
        </View>

        {/* Attendance Rate & Visual Progress */}
        <View style={styles.metricContainer}>
          <View style={styles.percentageRow}>
            <Text style={styles.percentageText}>{attendanceRate}%</Text>
            <Text style={styles.percentageLabel}>Cumulative Rate</Text>
          </View>

          <View style={styles.progressBarTrack}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${Math.min(attendanceRate, 100)}%` },
                isExcellent
                  ? styles.fillExcellent
                  : isGood
                  ? styles.fillGood
                  : styles.fillWarning,
              ]}
            />
          </View>
        </View>

        {/* Detailed Metrics */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <View style={styles.statIconRow}>
              <CheckCircle2 size={15} color={Palette.green700} style={styles.statIcon} />
              <Text style={styles.statLabel}>Parades Logged</Text>
            </View>
            <Text style={styles.statValue}>
              {paradesAttended} <Text style={styles.statSub}>/ {totalParadesConducted}</Text>
            </Text>
            <Text style={styles.statDescription}>Attended this session</Text>
          </View>

          <View style={styles.dividerVertical} />

          <View style={styles.statBox}>
            <View style={styles.statIconRow}>
              <Clock size={15} color={Palette.navy800} style={styles.statIcon} />
              <Text style={styles.statLabel}>Last Active</Text>
            </View>
            <Text style={styles.statValue}>{lastSeenDate}</Text>
            <Text style={styles.statDescription}>Verified parade check-in</Text>
          </View>
        </View>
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
    padding: Spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleIcon: {
    marginRight: Spacing.xs,
  },
  title: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
  },
  metricContainer: {
    marginBottom: Spacing.md,
  },
  percentageRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 6,
  },
  percentageText: {
    fontSize: Typography.fontSizes.xxl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate900,
    marginRight: Spacing.xs,
  },
  percentageLabel: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.full,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: BorderRadius.full,
  },
  fillExcellent: {
    backgroundColor: Palette.green700,
  },
  fillGood: {
    backgroundColor: Palette.infoText,
  },
  fillWarning: {
    backgroundColor: Palette.warningText,
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  statBox: {
    flex: 1,
  },
  statIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  statIcon: {
    marginRight: 4,
  },
  statLabel: {
    fontSize: 11,
    color: Palette.slate500,
    fontWeight: Typography.fontWeights.medium,
  },
  statValue: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate900,
    marginVertical: 2,
  },
  statSub: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.regular,
    color: Palette.slate500,
  },
  statDescription: {
    fontSize: 10,
    color: Palette.slate500,
  },
  dividerVertical: {
    width: 1,
    backgroundColor: Palette.slate200,
    marginHorizontal: Spacing.md,
  },
});
