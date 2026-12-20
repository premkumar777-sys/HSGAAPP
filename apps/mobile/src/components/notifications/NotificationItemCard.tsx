import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCheck,
  Clock,
  FileBadge,
  FileText,
  Megaphone,
  Tent,
  UserCheck,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Card, CardBody } from '@/components/ui';
import { NotificationCategory, NotificationItem, NotificationPriority } from '@/services/types';

interface NotificationItemCardProps {
  notification: NotificationItem;
  onPress: (item: NotificationItem) => void;
  onMarkRead: (id: string) => void;
}

export const NotificationItemCard: React.FC<NotificationItemCardProps> = ({
  notification,
  onPress,
  onMarkRead,
}) => {
  const getCategoryIcon = (cat: NotificationCategory) => {
    switch (cat) {
      case 'circular':
      case 'state_directive':
        return <Megaphone size={16} color={Palette.navy800} />;
      case 'camp':
        return <Tent size={16} color={Palette.green700} />;
      case 'assessment':
        return <FileBadge size={16} color={Palette.amber700} />;
      case 'certificate':
        return <Award size={16} color={Palette.green700} />;
      case 'attendance':
        return <UserCheck size={16} color={Palette.navy700} />;
      case 'administrative':
      default:
        return <FileText size={16} color={Palette.slate700} />;
    }
  };

  const getPriorityBadge = (priority?: NotificationPriority) => {
    if (!priority || priority === 'normal') return null;

    if (priority === 'urgent') {
      return (
        <View style={styles.urgentBadge}>
          <AlertCircle size={10} color={Palette.dangerText} />
          <Text style={styles.urgentBadgeText}>Urgent Action</Text>
        </View>
      );
    }

    if (priority === 'important') {
      return (
        <View style={styles.importantBadge}>
          <AlertTriangle size={10} color={Palette.amber700} />
          <Text style={styles.importantBadgeText}>Important</Text>
        </View>
      );
    }

    return null;
  };

  return (
    <Card
      style={
        notification.unread
          ? { ...styles.card, ...styles.cardUnread }
          : { ...styles.card, ...styles.cardRead }
      }
    >
      <Pressable
        onPress={() => onPress(notification)}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={`${notification.unread ? 'Unread notification' : 'Notification'}: ${notification.title}`}
        style={styles.pressableArea}
      >
        <CardBody style={styles.cardBody}>
          {/* Header Row: Category Icon & Badges */}
          <View style={styles.headerRow}>
            <View style={styles.categoryLeft}>
              <View
                style={[
                  styles.iconWrap,
                  notification.unread && styles.iconWrapUnread,
                ]}
              >
                {getCategoryIcon(notification.category)}
              </View>

              <Text style={styles.categoryTitle}>
                {notification.categoryDisplay || 'Notice'}
              </Text>

              {getPriorityBadge(notification.priority)}
            </View>

            {/* Unread Dot or Mark Read Action */}
            <View style={styles.headerRight}>
              {notification.unread ? (
                // Keeps room for the Mark read button, which sits outside
                // this pressable card (a button may not contain a button).
                <View style={styles.markReadSpacer} />
              ) : (
                <View style={styles.readCheckWrap}>
                  <CheckCheck size={14} color={Palette.slate400} />
                  <Text style={styles.readText}>Read</Text>
                </View>
              )}
            </View>
          </View>

          {/* Title & Circular Ref */}
          <Text
            style={[
              styles.title,
              notification.unread ? styles.titleUnread : styles.titleRead,
            ]}
            numberOfLines={2}
          >
            {notification.title}
          </Text>

          {notification.circularRef ? (
            <View style={styles.circularRefBadge}>
              <Text style={styles.circularRefText}>
                Ref: {notification.circularRef}
              </Text>
            </View>
          ) : null}

          {/* Message Preview */}
          <Text style={styles.message} numberOfLines={2}>
            {notification.message}
          </Text>

          {/* Footer Row: Timestamp & Related Entity Reference */}
          <View style={styles.footerRow}>
            <View style={styles.timestampWrap}>
              <Clock size={11} color={Palette.slate400} />
              <Text style={styles.timestampText}>
                {notification.timestampDisplay}
              </Text>
            </View>

            {notification.relatedReference ? (
              <View style={styles.relatedChip}>
                <Text style={styles.relatedText}>
                  {notification.relatedReference.label || 'View Activity'}
                </Text>
                <ArrowRight size={10} color={Palette.green700} />
              </View>
            ) : null}
          </View>
        </CardBody>
      </Pressable>

      {notification.unread ? (
        <Pressable
          onPress={() => onMarkRead(notification.id)}
          hitSlop={8}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={`Mark as read: ${notification.title}`}
          style={[styles.markReadBtn, styles.markReadOverlay]}
        >
          <View style={styles.unreadDot} />
          <Text style={styles.markReadText}>Mark read</Text>
        </Pressable>
      ) : null}
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardUnread: {
    backgroundColor: Palette.white,
    borderColor: Palette.amber500,
    borderLeftWidth: 4,
    borderLeftColor: Palette.amber600,
  },
  cardRead: {
    backgroundColor: Palette.white,
    borderColor: Palette.slate200,
    borderLeftWidth: 1,
  },
  pressableArea: {
    flex: 1,
  },
  cardBody: {
    padding: Spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  categoryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    flex: 1,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.xs,
    backgroundColor: Palette.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapUnread: {
    backgroundColor: Palette.amber50,
  },
  categoryTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  urgentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Palette.dangerBg,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Palette.dangerBorder,
  },
  urgentBadgeText: {
    fontSize: 9,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.dangerText,
    textTransform: 'uppercase',
  },
  importantBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Palette.amber50,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Palette.amber100,
  },
  importantBadgeText: {
    fontSize: 9,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.amber700,
    textTransform: 'uppercase',
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  markReadSpacer: {
    width: 96,
    height: TouchTarget.minHeight,
  },
  markReadOverlay: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
  },
  markReadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 2,
    paddingHorizontal: 6,
    backgroundColor: Palette.amber50,
    borderRadius: BorderRadius.full,
    minHeight: TouchTarget.minHeight,
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Palette.amber600,
  },
  markReadText: {
    fontSize: 10,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.amber700,
  },
  readCheckWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  readText: {
    fontSize: 10,
    color: Palette.slate400,
  },
  title: {
    fontSize: Typography.fontSizes.sm,
    lineHeight: Typography.lineHeights.sm,
    marginTop: 4,
  },
  titleUnread: {
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy900,
  },
  titleRead: {
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate800,
  },
  circularRefBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Palette.slate100,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: BorderRadius.xs,
    marginTop: 3,
  },
  circularRefText: {
    fontSize: 10,
    fontFamily: 'System',
    color: Palette.slate600,
    fontWeight: Typography.fontWeights.medium,
  },
  message: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    lineHeight: Typography.lineHeights.xs,
    marginTop: 4,
    marginBottom: Spacing.xs,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Palette.slate100,
    marginTop: 4,
  },
  timestampWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timestampText: {
    fontSize: 10,
    color: Palette.slate500,
  },
  relatedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Palette.green50,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Palette.green100,
  },
  relatedText: {
    fontSize: 10,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.green700,
  },
});
