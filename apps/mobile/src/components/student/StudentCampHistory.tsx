import React from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Calendar, CheckCircle2, MapPin, Tent } from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Card, CardBody, StatusBadge } from '@/components/ui';
import { StudentCampParticipation } from '@/services/types';

interface StudentCampHistoryProps {
  camps: StudentCampParticipation[];
}

export const StudentCampHistory: React.FC<StudentCampHistoryProps> = ({ camps }) => {
  return (
    <View style={styles.container}>
      <View style={styles.sectionHeader}>
        <View style={styles.titleRow}>
          <Tent size={18} color={Palette.navy800} style={styles.sectionIcon} />
          <Text style={styles.sectionTitle}>Camp & Outdoor Participation</Text>
        </View>
        <Text style={styles.campCount}>{camps.length} camps</Text>
      </View>

      <Card style={styles.card}>
        <CardBody style={styles.cardBody}>
          {camps.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Tent size={32} color={Palette.slate300} style={styles.emptyIcon} />
              <Text style={styles.emptyText}>No outdoor camps logged yet.</Text>
              <Text style={styles.emptySubtext}>
                Attendance at unit, district, and state rallies will appear here upon muster roll verification.
              </Text>
            </View>
          ) : (
            camps.map((camp, idx) => (
              <View
                key={camp.id}
                style={[
                  styles.campRow,
                  idx !== camps.length - 1 && styles.rowBorder,
                ]}>
                <View style={styles.campIconCol}>
                  <View style={styles.campIconWrap}>
                    <Tent size={20} color={Palette.green700} />
                  </View>
                </View>

                <View style={styles.campInfoCol}>
                  <View style={styles.campHeaderRow}>
                    <Text style={styles.campTitle} numberOfLines={2}>
                      {camp.eventTitle}
                    </Text>
                    <StatusBadge
                      label={camp.level}
                      variant={
                        camp.level === 'State'
                          ? 'warning'
                          : camp.level === 'District'
                          ? 'info'
                          : 'neutral'
                      }
                      size="sm"
                    />
                  </View>

                  <View style={styles.metaRow}>
                    <Calendar size={12} color={Palette.slate500} style={styles.metaIcon} />
                    <Text style={styles.metaText}>{camp.dateRange}</Text>
                  </View>

                  <View style={styles.metaRow}>
                    <MapPin size={12} color={Palette.slate500} style={styles.metaIcon} />
                    <Text style={styles.metaText}>{camp.location}</Text>
                  </View>

                  {camp.attendanceConfirmed && (
                    <View style={styles.confirmedRow}>
                      <CheckCircle2 size={12} color={Palette.green700} style={styles.confirmedIcon} />
                      <Text style={styles.confirmedText}>Muster Roll Verified & Certified</Text>
                    </View>
                  )}
                </View>
              </View>
            ))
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
  campCount: {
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
  campRow: {
    flexDirection: 'row',
    padding: Spacing.md,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate100,
  },
  campIconCol: {
    marginRight: Spacing.md,
    justifyContent: 'flex-start',
  },
  campIconWrap: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.green50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  campInfoCol: {
    flex: 1,
  },
  campHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  campTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate900,
    flex: 1,
    marginRight: Spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  metaIcon: {
    marginRight: 4,
  },
  metaText: {
    fontSize: 11,
    color: Palette.slate600,
  },
  confirmedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  confirmedIcon: {
    marginRight: 4,
  },
  confirmedText: {
    fontSize: 10,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.green700,
  },
});
