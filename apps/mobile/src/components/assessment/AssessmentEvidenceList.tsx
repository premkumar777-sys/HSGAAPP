import React from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Calendar,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Shield,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Card, CardBody, StatusBadge } from '@/components/ui';
import { AssessmentEvidenceItem } from '@/services/types';

interface AssessmentEvidenceListProps {
  evidenceList: AssessmentEvidenceItem[];
}

export const AssessmentEvidenceList: React.FC<AssessmentEvidenceListProps> = ({
  evidenceList,
}) => {
  const getEvidenceIcon = (type: AssessmentEvidenceItem['type']) => {
    switch (type) {
      case 'field_demonstration':
        return <ImageIcon size={20} color={Palette.green700} />;
      case 'certificate_scan':
        return <FileCheck2 size={20} color={Palette.navy800} />;
      case 'practical_checklist':
        return <FileText size={20} color={Palette.amber600} />;
      case 'log_book_photo':
      default:
        return <Paperclip size={20} color={Palette.slate600} />;
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          <Paperclip size={18} color={Palette.navy800} style={styles.titleIcon} />
          <Text style={styles.sectionTitle}>Testing Evidence & Attachments</Text>
        </View>
        <Text style={styles.countText}>{evidenceList.length} items submitted</Text>
      </View>

      {evidenceList.length === 0 ? (
        <Card style={styles.emptyCard}>
          <CardBody style={styles.emptyCardBody}>
            <FileText size={32} color={Palette.slate300} style={styles.emptyIcon} />
            <Text style={styles.emptyTitle}>No Evidence Uploaded</Text>
            <Text style={styles.emptySubtitle}>
              The troop leader has not attached digital evidence records for this candidate yet.
            </Text>
          </CardBody>
        </Card>
      ) : (
        evidenceList.map((item) => (
          <Card key={item.id} style={styles.card}>
            <CardBody style={styles.cardBody}>
              <View style={styles.topRow}>
                <View style={styles.iconWrap}>{getEvidenceIcon(item.type)}</View>
                <View style={styles.titleCol}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  <Text style={styles.itemType}>{item.typeDisplay}</Text>
                </View>
                <StatusBadge label="Mock Placeholder" variant="neutral" size="sm" />
              </View>

              <Text style={styles.descriptionText}>{item.fileDescription}</Text>

              {/* Placeholder Demonstration Box */}
              <View style={styles.placeholderBox}>
                <Shield size={13} color={Palette.slate500} style={styles.placeholderIcon} />
                <Text style={styles.placeholderText}>
                  Mock Evidence Record: Document storage connects to secure Supabase Storage buckets in Phase 2.
                </Text>
              </View>

              <View style={styles.dateRow}>
                <Calendar size={12} color={Palette.slate500} style={styles.dateIcon} />
                <Text style={styles.dateText}>Attached on {item.uploadedDate}</Text>
              </View>
            </CardBody>
          </Card>
        ))
      )}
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
    marginBottom: Spacing.sm,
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
  countText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
  },
  card: {
    backgroundColor: Palette.white,
    marginBottom: Spacing.sm,
  },
  cardBody: {
    padding: Spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.sm,
    backgroundColor: Palette.slate100,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  titleCol: {
    flex: 1,
    marginRight: Spacing.xs,
  },
  itemTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate900,
  },
  itemType: {
    fontSize: 11,
    color: Palette.slate500,
    marginTop: 1,
  },
  descriptionText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate700,
    lineHeight: 16,
    marginBottom: Spacing.sm,
  },
  placeholderBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Palette.slate200,
    padding: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  placeholderIcon: {
    marginRight: 4,
  },
  placeholderText: {
    flex: 1,
    fontSize: 10,
    color: Palette.slate500,
    lineHeight: 13,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  dateIcon: {
    marginRight: 4,
  },
  dateText: {
    fontSize: 11,
    color: Palette.slate500,
  },
  emptyCard: {
    backgroundColor: Palette.white,
  },
  emptyCardBody: {
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    marginBottom: Spacing.xs,
  },
  emptyTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate700,
  },
  emptySubtitle: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    textAlign: 'center',
    marginTop: 2,
    maxWidth: 260,
  },
});
