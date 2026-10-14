import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { ChevronRight } from 'lucide-react-native';

import { Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';

interface ListRowProps {
  title: string;
  subtitle?: string;
  caption?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  onPress?: () => void;
  style?: ViewStyle;
  isLast?: boolean;
}

export const ListRow: React.FC<ListRowProps> = ({
  title,
  subtitle,
  caption,
  leading,
  trailing,
  showChevron = false,
  onPress,
  style,
  isLast = false,
}) => {
  const isPressable = typeof onPress === 'function';

  return (
    <Pressable
      onPress={onPress}
      disabled={!isPressable}
      style={({ pressed }) => [
        styles.row,
        !isLast && styles.bottomBorder,
        pressed && isPressable && styles.pressed,
        style,
      ]}>
      {leading ? <View style={styles.leadingContainer}>{leading}</View> : null}

      <View style={styles.contentContainer}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {caption ? <Text style={styles.caption}>{caption}</Text> : null}
        </View>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {trailing ? <View style={styles.trailingContainer}>{trailing}</View> : null}

      {showChevron ? (
        <View style={styles.chevronContainer}>
          <ChevronRight size={18} color={Palette.slate400} />
        </View>
      ) : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    minHeight: TouchTarget.minHeight,
    backgroundColor: Palette.white,
  },
  bottomBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate100,
  },
  pressed: {
    backgroundColor: Palette.slate50,
  },
  leadingContainer: {
    marginRight: Spacing.md,
  },
  contentContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  title: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate900,
    flex: 1,
  },
  caption: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginLeft: Spacing.sm,
  },
  subtitle: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate600,
    lineHeight: Typography.lineHeights.sm,
  },
  trailingContainer: {
    marginLeft: Spacing.md,
    alignItems: 'flex-end',
  },
  chevronContainer: {
    marginLeft: Spacing.sm,
  },
});
