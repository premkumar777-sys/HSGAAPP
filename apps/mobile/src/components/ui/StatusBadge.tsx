import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';

export type StatusVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

interface StatusBadgeProps {
  label: string;
  variant?: StatusVariant;
  size?: 'sm' | 'md';
  showDot?: boolean;
  style?: ViewStyle;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  variant = 'neutral',
  size = 'md',
  showDot = true,
  style,
}) => {
  return (
    <View style={[styles.badge, styles[variant], styles[`size_${size}`], style]}>
      {showDot ? <View style={[styles.dot, styles[`dot_${variant}`]]} /> : null}
      <Text style={[styles.label, styles[`text_${variant}`], styles[`text_${size}`]]}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  dot: {
    borderRadius: BorderRadius.full,
  },
  label: {
    fontFamily: 'System',
    fontWeight: Typography.fontWeights.medium,
  },

  // Sizes
  size_sm: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xxs,
  },
  size_md: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },

  text_sm: {
    fontSize: Typography.fontSizes.xs,
    lineHeight: Typography.lineHeights.xs,
  },
  text_md: {
    fontSize: Typography.fontSizes.sm,
    lineHeight: Typography.lineHeights.sm,
  },

  // Variants
  success: {
    backgroundColor: Palette.successBg,
    borderColor: Palette.successBorder,
  },
  dot_success: {
    width: 6,
    height: 6,
    marginRight: 6,
    backgroundColor: Palette.successText,
  },
  text_success: {
    color: Palette.successText,
  },

  warning: {
    backgroundColor: Palette.warningBg,
    borderColor: Palette.warningBorder,
  },
  dot_warning: {
    width: 6,
    height: 6,
    marginRight: 6,
    backgroundColor: Palette.warningText,
  },
  text_warning: {
    color: Palette.warningText,
  },

  danger: {
    backgroundColor: Palette.dangerBg,
    borderColor: Palette.dangerBorder,
  },
  dot_danger: {
    width: 6,
    height: 6,
    marginRight: 6,
    backgroundColor: Palette.dangerText,
  },
  text_danger: {
    color: Palette.dangerText,
  },

  info: {
    backgroundColor: Palette.infoBg,
    borderColor: Palette.infoBorder,
  },
  dot_info: {
    width: 6,
    height: 6,
    marginRight: 6,
    backgroundColor: Palette.infoText,
  },
  text_info: {
    color: Palette.infoText,
  },

  neutral: {
    backgroundColor: Palette.slate100,
    borderColor: Palette.slate200,
  },
  dot_neutral: {
    width: 6,
    height: 6,
    marginRight: 6,
    backgroundColor: Palette.slate600,
  },
  text_neutral: {
    color: Palette.slate700,
  },
});
