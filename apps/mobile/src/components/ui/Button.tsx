import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: ViewStyle;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

export const Button: React.FC<ButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  leftIcon,
  rightIcon,
  style,
  accessibilityLabel,
  accessibilityHint,
}) => {
  const isInteractive = !disabled && !loading;

  return (
    <Pressable
      onPress={isInteractive ? onPress : undefined}
      disabled={!isInteractive}
      accessible={true}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !isInteractive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        styles[`size_${size}`],
        pressed && isInteractive && styles[`pressed_${variant}`],
        disabled && styles.disabled,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'outline' || variant === 'ghost' ? Palette.navy800 : Palette.white}
        />
      ) : (
        <View style={styles.contentContainer}>
          {leftIcon ? <View style={styles.iconLeft}>{leftIcon}</View> : null}
          <Text
            style={[
              styles.text,
              styles[`text_${variant}`],
              styles[`textSize_${size}`],
              disabled && styles.textDisabled,
            ]}>
            {label}
          </Text>
          {rightIcon ? <View style={styles.iconRight}>{rightIcon}</View> : null}
        </View>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: TouchTarget.minHeight,
    paddingHorizontal: Spacing.lg,
  },
  contentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLeft: {
    marginRight: Spacing.sm,
  },
  iconRight: {
    marginLeft: Spacing.sm,
  },
  text: {
    fontFamily: 'System',
    fontWeight: Typography.fontWeights.semibold,
    textAlign: 'center',
  },

  // Variants
  primary: {
    backgroundColor: Palette.navy800,
    borderWidth: 1,
    borderColor: Palette.navy800,
  },
  pressed_primary: {
    backgroundColor: Palette.navy900,
    borderColor: Palette.navy900,
    opacity: 0.92,
  },
  text_primary: {
    color: Palette.white,
  },

  secondary: {
    backgroundColor: Palette.green700,
    borderWidth: 1,
    borderColor: Palette.green700,
  },
  pressed_secondary: {
    backgroundColor: Palette.green800,
    borderColor: Palette.green800,
    opacity: 0.92,
  },
  text_secondary: {
    color: Palette.white,
  },

  outline: {
    backgroundColor: Palette.white,
    borderWidth: 1.5,
    borderColor: Palette.slate300,
  },
  pressed_outline: {
    backgroundColor: Palette.slate100,
    borderColor: Palette.slate400,
  },
  text_outline: {
    color: Palette.slate800,
  },

  danger: {
    backgroundColor: Palette.dangerText,
    borderWidth: 1,
    borderColor: Palette.dangerText,
  },
  pressed_danger: {
    backgroundColor: '#991B1B',
    borderColor: '#991B1B',
    opacity: 0.92,
  },
  text_danger: {
    color: Palette.white,
  },

  ghost: {
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  pressed_ghost: {
    backgroundColor: Palette.slate100,
  },
  text_ghost: {
    color: Palette.navy800,
  },

  // Sizes
  size_sm: {
    minHeight: 40,
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
  },
  size_md: {
    minHeight: TouchTarget.minHeight,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  size_lg: {
    minHeight: 52,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
  },

  textSize_sm: {
    fontSize: Typography.fontSizes.sm,
    lineHeight: Typography.lineHeights.sm,
  },
  textSize_md: {
    fontSize: Typography.fontSizes.base,
    lineHeight: Typography.lineHeights.base,
  },
  textSize_lg: {
    fontSize: Typography.fontSizes.md,
    lineHeight: Typography.lineHeights.md,
  },

  disabled: {
    backgroundColor: Palette.slate200,
    borderColor: Palette.slate200,
  },
  textDisabled: {
    color: Palette.slate400,
  },
});
