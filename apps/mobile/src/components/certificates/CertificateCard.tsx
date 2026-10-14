import React from 'react';
import {
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Award,
  Calendar,
  CheckCircle2,
  ChevronRight,
  FileBadge,
  FileCheck2,
  FileText,
  Share2,
  ShieldCheck,
  Tent,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, Card, CardBody, CardFooter, StatusBadge } from '@/components/ui';
import { CertificateCategory, CertificateItem } from '@/services/types';

interface CertificateCardProps {
  certificate: CertificateItem;
  onPress: (cert: CertificateItem) => void;
}

export const CertificateCard: React.FC<CertificateCardProps> = ({
  certificate,
  onPress,
}) => {
  const getCategoryIcon = (cat: CertificateCategory) => {
    switch (cat) {
      case 'advancement':
        return <Award size={16} color={Palette.green700} />;
      case 'badge':
        return <FileBadge size={16} color={Palette.amber700} />;
      case 'camp':
        return <Tent size={16} color={Palette.navy700} />;
      case 'warrant':
        return <ShieldCheck size={16} color={Palette.navy800} />;
      default:
        return <FileCheck2 size={16} color={Palette.slate700} />;
    }
  };

  const getCategoryBadgeVariant = (cat: CertificateCategory) => {
    switch (cat) {
      case 'advancement':
        return 'success';
      case 'badge':
        return 'warning';
      case 'camp':
        return 'info';
      case 'warrant':
        return 'neutral';
      default:
        return 'neutral';
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        title: `HSGA Certificate - ${certificate.title}`,
        message: `Hindustan Scouts & Guides Association (Telangana State Branch)\nCertificate: ${certificate.title}\nRef Number: ${certificate.certNumber}\nAwarded to: ${certificate.recipientName} (${certificate.recipientSection})\nAwarded by: ${certificate.awardingAuthority}\nIssued: ${certificate.issueDate}\nVerify at: ${certificate.verificationUrl}\n(Public cryptographic verification preview)`,
      });
    } catch {
      // Handled silently
    }
  };

  return (
    <Card style={styles.card}>
      <Pressable
        onPress={() => onPress(certificate)}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={`View details for certificate ${certificate.title}, reference ${certificate.certNumber}`}
        style={styles.pressableArea}
      >
        <CardBody style={styles.cardBody}>
          {/* Top category & number row */}
          <View style={styles.topRow}>
            <View style={styles.categoryWrap}>
              {getCategoryIcon(certificate.category)}
              <StatusBadge
                label={certificate.categoryDisplay}
                variant={getCategoryBadgeVariant(certificate.category)}
                size="sm"
              />
            </View>

            <Text style={styles.certNumber}>{certificate.certNumber}</Text>
          </View>

          {/* Title */}
          <Text style={styles.title} numberOfLines={2}>
            {certificate.title}
          </Text>

          {/* Recipient */}
          <View style={styles.recipientRow}>
            <Text style={styles.recipientLabel}>Awarded to:</Text>
            <Text style={styles.recipientName}>
              {certificate.recipientName} ({certificate.recipientSection})
            </Text>
          </View>

          {/* Related entity badge if present */}
          {certificate.relatedEntityTitle ? (
            <View style={styles.relatedRow}>
              <Text style={styles.relatedLabel}>Linked Activity:</Text>
              <Text style={styles.relatedValue} numberOfLines={1}>
                {certificate.relatedEntityTitle}
              </Text>
            </View>
          ) : null}

          {/* Meta: Issue Date & Authority */}
          <View style={styles.metaRow}>
            <Calendar size={13} color={Palette.slate500} style={styles.metaIcon} />
            <Text style={styles.metaText}>
              Issued: {certificate.issueDate} • {certificate.awardingAuthority}
            </Text>
          </View>
        </CardBody>

        {/* Card Footer with Quick Action buttons */}
        <CardFooter style={styles.footer}>
          <View style={styles.statusWrap}>
            <CheckCircle2 size={13} color={Palette.green700} />
            <Text style={styles.statusText}>{certificate.statusDisplay}</Text>
          </View>

          <View style={styles.footerActions}>
            <Pressable
              onPress={handleShare}
              hitSlop={8}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={`Share certificate ${certificate.certNumber}`}
              style={styles.shareIconBtn}
            >
              <Share2 size={15} color={Palette.slate700} />
            </Pressable>

            <View style={styles.viewDetailsBtn}>
              <Text style={styles.viewDetailsText}>View Record</Text>
              <ChevronRight size={14} color={Palette.navy800} />
            </View>
          </View>
        </CardFooter>
      </Pressable>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.white,
    borderColor: Palette.slate200,
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
    overflow: 'hidden',
  },
  pressableArea: {
    flex: 1,
  },
  cardBody: {
    padding: Spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  categoryWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  certNumber: {
    fontSize: Typography.fontSizes.xs,
    fontFamily: 'System',
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate500,
    letterSpacing: 0.3,
  },
  title: {
    fontSize: Typography.fontSizes.md,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    lineHeight: Typography.lineHeights.md,
    marginVertical: 4,
  },
  recipientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    gap: 4,
  },
  recipientLabel: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
  },
  recipientName: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate800,
  },
  relatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    gap: 4,
  },
  relatedLabel: {
    fontSize: 11,
    color: Palette.slate500,
  },
  relatedValue: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.green700,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  metaIcon: {
    marginRight: 4,
  },
  metaText: {
    fontSize: 11,
    color: Palette.slate500,
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    backgroundColor: Palette.slate50,
    borderTopWidth: 1,
    borderTopColor: Palette.slate100,
  },
  statusWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.green700,
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  shareIconBtn: {
    padding: Spacing.xs,
    minHeight: TouchTarget.minHeight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewDetailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: TouchTarget.minHeight,
  },
  viewDetailsText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
  },
});
