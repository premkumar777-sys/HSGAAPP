import React from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Building,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Megaphone,
  Paperclip,
  Share2,
  ShieldAlert,
  X,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, Card, CardBody, StatusBadge } from '@/components/ui';
import { NotificationItem, NotificationPriority } from '@/services/types';

interface NotificationDetailModalProps {
  visible: boolean;
  notification: NotificationItem | null;
  onClose: () => void;
  onMarkRead: (id: string) => void;
}

export const NotificationDetailModal: React.FC<NotificationDetailModalProps> = ({
  visible,
  notification,
  onClose,
  onMarkRead,
}) => {
  const router = useRouter();

  if (!notification) {
    return null;
  }

  const handleShare = async () => {
    try {
      await Share.share({
        title: `HSGA Official Notice: ${notification.title}`,
        message: `Hindustan Scouts & Guides Association (Telangana State Branch)\nNotice: ${notification.title}\n${
          notification.circularRef ? `Ref: ${notification.circularRef}\n` : ''
        }Authority: ${notification.issuingAuthority || 'State Headquarters'}\nDate: ${
          notification.publishedDate || notification.timestampDisplay
        }\n\nSummary: ${notification.message}`,
      });
    } catch {
      // Handled silently
    }
  };

  const handleDownloadAttachment = () => {
    Alert.alert(
      'Document Attachment Notice',
      `Document: ${notification.attachmentName || 'Official Circular Document'}\nReference: ${
        notification.circularRef || 'State Directive'
      }\n\nNotice: Official signed PDF circulars are formally dispatched to District Commissioner offices. Digital PDF retrieval requires the State Headquarters Document Service endpoint, which is currently unavailable in this offline prototype.`,
      [{ text: 'Understood', style: 'default' }]
    );
  };

  const handleNavigateRelated = () => {
    if (!notification.relatedReference?.route) {
      Alert.alert(
        'Reference Notice',
        'The linked entity reference is not directly navigable in this mobile preview.',
        [{ text: 'OK', style: 'default' }]
      );
      return;
    }

    onClose();
    try {
      router.push(notification.relatedReference.route as any);
    } catch {
      Alert.alert(
        'Navigation Notice',
        'Unable to open target screen from this notification.',
        [{ text: 'OK', style: 'default' }]
      );
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={styles.headerLeft}>
              <Megaphone size={18} color={Palette.navy800} />
              <Text style={styles.headerTitle}>
                {notification.categoryDisplay || 'Official Notice'}
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Close notification modal"
              style={styles.closeBtn}
            >
              <X size={20} color={Palette.slate700} />
            </Pressable>
          </View>

          {/* Scroll Content */}
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Circular Ref Banner (if circular) */}
            {notification.circularRef ? (
              <View style={styles.circularRefBanner}>
                <Text style={styles.circularRefPrompt}>OFFICIAL REFERENCE</Text>
                <Text style={styles.circularRefCode}>
                  {notification.circularRef}
                </Text>
              </View>
            ) : null}

            {/* Title */}
            <Text style={styles.title}>{notification.title}</Text>

            {/* Priority & Category Badges */}
            <View style={styles.badgeRow}>
              {notification.priority === 'urgent' ? (
                <View style={styles.urgentBadge}>
                  <AlertCircle size={12} color={Palette.dangerText} />
                  <Text style={styles.urgentText}>Urgent Action Directive</Text>
                </View>
              ) : notification.priority === 'important' ? (
                <View style={styles.importantBadge}>
                  <AlertTriangle size={12} color={Palette.amber700} />
                  <Text style={styles.importantText}>Important Notice</Text>
                </View>
              ) : null}

              <View style={styles.timestampBadge}>
                <Clock size={11} color={Palette.slate500} />
                <Text style={styles.timestampText}>
                  {notification.timestampDisplay}
                </Text>
              </View>
            </View>

            {/* Metadata Section: Issuing Authority & Timeline */}
            <View style={styles.metaBox}>
              {notification.issuingAuthority ? (
                <View style={styles.metaRow}>
                  <Building size={14} color={Palette.slate500} style={styles.metaIcon} />
                  <View style={styles.metaTextWrap}>
                    <Text style={styles.metaLabel}>Issuing Authority</Text>
                    <Text style={styles.metaValue}>
                      {notification.issuingAuthority}
                    </Text>
                  </View>
                </View>
              ) : null}

              {notification.publishedDate ? (
                <View style={styles.metaRow}>
                  <Calendar size={14} color={Palette.slate500} style={styles.metaIcon} />
                  <View style={styles.metaTextWrap}>
                    <Text style={styles.metaLabel}>Published Date</Text>
                    <Text style={styles.metaValue}>
                      {notification.publishedDate}
                    </Text>
                  </View>
                </View>
              ) : null}

              {notification.deadlineDate ? (
                <View style={styles.metaRow}>
                  <Clock size={14} color={Palette.dangerText} style={styles.metaIcon} />
                  <View style={styles.metaTextWrap}>
                    <Text style={styles.metaLabel}>Compliance Deadline</Text>
                    <Text style={styles.metaValueUrgent}>
                      {notification.deadlineDate}
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>

            {/* Full Announcement Text */}
            <View style={styles.bodyBox}>
              <Text style={styles.bodySectionHeader}>Announcement Text</Text>
              <Text style={styles.bodyText}>
                {notification.fullAnnouncementText || notification.message}
              </Text>
            </View>

            {/* Attachment Section (if any) */}
            {notification.hasAttachment ? (
              <View style={styles.attachmentBox}>
                <Text style={styles.attachmentSectionHeader}>Official Annexure</Text>
                <Pressable
                  style={styles.attachmentRow}
                  onPress={handleDownloadAttachment}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel={`Inspect attachment ${notification.attachmentName}`}
                >
                  <Paperclip size={16} color={Palette.navy800} />
                  <View style={styles.attachmentTextWrap}>
                    <Text style={styles.attachmentName}>
                      {notification.attachmentName || 'Circular_Document.pdf'}
                    </Text>
                    <Text style={styles.attachmentSub}>
                      Official PDF Document • Inspection Notice
                    </Text>
                  </View>
                  <Download size={15} color={Palette.slate600} />
                </Pressable>
              </View>
            ) : null}

            {/* Related Action Card (Deep link) */}
            {notification.relatedReference ? (
              <View style={styles.relatedActionCard}>
                <View style={styles.relatedTextWrap}>
                  <Text style={styles.relatedPrompt}>Linked Application Module</Text>
                  <Text style={styles.relatedName}>
                    {notification.relatedReference.label || 'Open Linked Record'}
                  </Text>
                </View>

                <Button
                  label="Open Module"
                  onPress={handleNavigateRelated}
                  variant="primary"
                  size="sm"
                  rightIcon={<ArrowRight size={14} color={Palette.white} />}
                />
              </View>
            ) : null}

            {/* Prototype Notice */}
            <View style={styles.prototypeNotice}>
              <ShieldAlert size={14} color={Palette.amber700} style={styles.discIcon} />
              <Text style={styles.prototypeNoticeText}>
                Prototype Notice: Directives and circular references above are demonstration records for the HSGA Telangana mobile app. Official legal directives are communicated via authenticated physical dispatches through District Headquarters.
              </Text>
            </View>
          </ScrollView>

          {/* Modal Footer Actions */}
          <View style={styles.modalFooter}>
            {notification.unread ? (
              <Button
                label="Mark Read"
                onPress={() => onMarkRead(notification.id)}
                variant="outline"
                size="sm"
                leftIcon={<Check size={14} color={Palette.navy800} />}
              />
            ) : (
              <View style={styles.alreadyReadWrap}>
                <CheckCircle2 size={14} color={Palette.green700} />
                <Text style={styles.alreadyReadText}>Acknowledged & Read</Text>
              </View>
            )}

            <Button
              label="Share Notice"
              onPress={handleShare}
              variant="outline"
              size="sm"
              leftIcon={<Share2 size={14} color={Palette.slate700} />}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(9, 24, 36, 0.65)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: Palette.white,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    maxHeight: '90%',
    minHeight: '60%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate200,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  headerTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  closeBtn: {
    padding: Spacing.xs,
    minHeight: TouchTarget.minHeight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  circularRefBanner: {
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: Palette.navy800,
  },
  circularRefPrompt: {
    fontSize: 9,
    color: Palette.slate500,
    fontWeight: Typography.fontWeights.bold,
    letterSpacing: 0.5,
  },
  circularRefCode: {
    fontSize: Typography.fontSizes.sm,
    fontFamily: 'System',
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy900,
    marginTop: 2,
  },
  title: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    lineHeight: Typography.lineHeights.md,
    marginBottom: Spacing.xs,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  urgentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.dangerBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Palette.dangerBorder,
  },
  urgentText: {
    fontSize: 10,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.dangerText,
    textTransform: 'uppercase',
  },
  importantBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.amber50,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Palette.amber100,
  },
  importantText: {
    fontSize: 10,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.amber700,
    textTransform: 'uppercase',
  },
  timestampBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timestampText: {
    fontSize: 11,
    color: Palette.slate500,
  },
  metaBox: {
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  metaIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  metaTextWrap: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 10,
    color: Palette.slate500,
    textTransform: 'uppercase',
  },
  metaValue: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate800,
    fontWeight: Typography.fontWeights.medium,
    marginTop: 1,
  },
  metaValueUrgent: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.dangerText,
    fontWeight: Typography.fontWeights.bold,
    marginTop: 1,
  },
  bodyBox: {
    marginBottom: Spacing.md,
  },
  bodySectionHeader: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.xs,
  },
  bodyText: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate700,
    lineHeight: Typography.lineHeights.sm,
  },
  attachmentBox: {
    marginBottom: Spacing.md,
  },
  attachmentSectionHeader: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.xs,
  },
  attachmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    padding: Spacing.md,
    gap: Spacing.sm,
    minHeight: TouchTarget.minHeight,
  },
  attachmentTextWrap: {
    flex: 1,
  },
  attachmentName: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  attachmentSub: {
    fontSize: 10,
    color: Palette.slate500,
    marginTop: 1,
  },
  relatedActionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.navy50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.navy100,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  relatedTextWrap: {
    flex: 1,
  },
  relatedPrompt: {
    fontSize: 10,
    color: Palette.navy700,
    fontWeight: Typography.fontWeights.medium,
  },
  relatedName: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy900,
    marginTop: 2,
  },
  prototypeNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.amber50,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginTop: Spacing.sm,
    borderWidth: 1,
    borderColor: Palette.amber100,
  },
  discIcon: {
    marginRight: Spacing.xs,
    marginTop: 2,
  },
  prototypeNoticeText: {
    flex: 1,
    fontSize: 10,
    color: Palette.amber700,
    lineHeight: 14,
  },
  modalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Palette.slate50,
    borderTopWidth: 1,
    borderTopColor: Palette.slate200,
  },
  alreadyReadWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  alreadyReadText: {
    fontSize: 11,
    color: Palette.green700,
    fontWeight: Typography.fontWeights.medium,
  },
});
