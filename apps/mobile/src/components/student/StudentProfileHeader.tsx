import React from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Building2,
  Calendar,
  Lock,
  Phone,
  School,
  Shield,
  User,
  Users,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Card, CardBody, StatusBadge } from '@/components/ui';
import { StudentDetail } from '@/services/types';

interface StudentProfileHeaderProps {
  student: StudentDetail;
}

export const StudentProfileHeader: React.FC<StudentProfileHeaderProps> = ({ student }) => {
  const isGuide = student.section === 'Guide';

  return (
    <Card style={styles.card}>
      <CardBody style={styles.cardBody}>
        {/* Top Avatar & Name Header */}
        <View style={styles.avatarRow}>
          <View style={[styles.avatar, isGuide ? styles.avatarGuide : styles.avatarScout]}>
            <Text style={[styles.avatarText, isGuide ? styles.avatarTextGuide : styles.avatarTextScout]}>
              {student.fullName
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')}
            </Text>
          </View>

          <View style={styles.headerInfo}>
            <Text style={styles.name}>{student.fullName}</Text>
            <View style={styles.memberIdBadge}>
              <Text style={styles.memberIdText}>{student.memberId}</Text>
            </View>

            <View style={styles.tagsRow}>
              <StatusBadge
                label={student.rankDisplay}
                variant={student.rank === 'tritiya_sopan' ? 'warning' : 'success'}
                size="sm"
              />
              <StatusBadge
                label={student.section}
                variant={isGuide ? 'warning' : 'info'}
                size="sm"
              />
              <StatusBadge
                label={student.patrolName.replace('Patrol ', '')}
                variant="neutral"
                size="sm"
              />
            </View>
          </View>
        </View>

        {/* Institutional & Unit Context */}
        <View style={styles.divider} />
        <View style={styles.metadataSection}>
          <Text style={styles.metaSectionTitle}>Unit & School Context</Text>

          <View style={styles.metaRow}>
            <Building2 size={16} color={Palette.navy800} style={styles.metaIcon} />
            <View style={styles.metaTextCol}>
              <Text style={styles.metaLabel}>Troop Unit</Text>
              <Text style={styles.metaValue}>{student.unitName}</Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <School size={16} color={Palette.green700} style={styles.metaIcon} />
            <View style={styles.metaTextCol}>
              <Text style={styles.metaLabel}>Institution / School</Text>
              <Text style={styles.metaValue}>{student.schoolName}</Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <Calendar size={16} color={Palette.slate600} style={styles.metaIcon} />
            <View style={styles.metaTextCol}>
              <Text style={styles.metaLabel}>Enrolment Date & D.O.B</Text>
              <Text style={styles.metaValue}>
                Joined: {student.joinedDate} • DOB: {student.dob}
              </Text>
            </View>
          </View>
        </View>

        {/* Guardian & Privacy Box */}
        <View style={styles.divider} />
        <View style={styles.guardianBox}>
          <View style={styles.guardianTitleRow}>
            <User size={15} color={Palette.slate700} style={styles.guardianIcon} />
            <Text style={styles.guardianLabel}>Emergency Contact & Guardian</Text>
          </View>
          <Text style={styles.guardianValue}>{student.guardianName}</Text>

          <View style={styles.phoneRow}>
            <Phone size={14} color={Palette.navy800} style={styles.phoneIcon} />
            <Text style={styles.phoneValue}>{student.parentContact}</Text>
          </View>

          <View style={styles.privacyNote}>
            <Lock size={12} color={Palette.slate500} style={styles.privacyIcon} />
            <Text style={styles.privacyText}>
              Contact details restricted to assigned Unit Scout Master per HSGA Data Privacy Policy.
            </Text>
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
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  avatarScout: {
    backgroundColor: Palette.navy50,
    borderWidth: 2,
    borderColor: Palette.navy100,
  },
  avatarGuide: {
    backgroundColor: Palette.amber50,
    borderWidth: 2,
    borderColor: Palette.amber100,
  },
  avatarText: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
  },
  avatarTextScout: {
    color: Palette.navy800,
  },
  avatarTextGuide: {
    color: Palette.amber700,
  },
  headerInfo: {
    flex: 1,
  },
  name: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate900,
    marginBottom: 2,
  },
  memberIdBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Palette.slate100,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
    marginBottom: Spacing.xs,
  },
  memberIdText: {
    fontSize: 11,
    fontFamily: 'monospace',
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate700,
    letterSpacing: 0.3,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: Palette.slate200,
    marginVertical: Spacing.md,
  },
  metadataSection: {},
  metaSectionTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate500,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  metaIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  metaTextCol: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 11,
    color: Palette.slate500,
    fontWeight: Typography.fontWeights.medium,
  },
  metaValue: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate900,
    marginTop: 1,
  },
  guardianBox: {
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  guardianTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  guardianIcon: {
    marginRight: Spacing.xs,
  },
  guardianLabel: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate700,
  },
  guardianValue: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate900,
    marginBottom: 6,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  phoneIcon: {
    marginRight: Spacing.xs,
  },
  phoneValue: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  privacyIcon: {
    marginRight: 4,
  },
  privacyText: {
    flex: 1,
    fontSize: 10,
    color: Palette.slate500,
    lineHeight: 13,
  },
});
