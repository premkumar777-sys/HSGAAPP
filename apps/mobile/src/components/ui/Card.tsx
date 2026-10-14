import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';

import { BorderRadius, Elevation, Palette, Spacing } from '@/constants/theme';

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  variant?: 'default' | 'subtle' | 'outlined' | 'accentBorder';
  accentColor?: string;
}

export const Card: React.FC<CardProps> = ({
  children,
  style,
  variant = 'default',
  accentColor,
}) => {
  return (
    <View
      style={[
        styles.card,
        styles[variant],
        accentColor ? { borderLeftColor: accentColor, borderLeftWidth: 4 } : undefined,
        style,
      ]}>
      {children}
    </View>
  );
};

interface CardHeaderProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

export const CardHeader: React.FC<CardHeaderProps> = ({ children, style }) => (
  <View style={[styles.header, style]}>{children}</View>
);

interface CardBodyProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

export const CardBody: React.FC<CardBodyProps> = ({ children, style }) => (
  <View style={[styles.body, style]}>{children}</View>
);

interface CardFooterProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

export const CardFooter: React.FC<CardFooterProps> = ({ children, style }) => (
  <View style={[styles.footer, style]}>{children}</View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.white,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Palette.slate200,
    overflow: 'hidden',
    ...Elevation.flat,
  },
  default: {
    backgroundColor: Palette.white,
    borderColor: Palette.slate200,
  },
  subtle: {
    backgroundColor: Palette.slate50,
    borderColor: Palette.slate200,
  },
  outlined: {
    backgroundColor: Palette.white,
    borderWidth: 1.5,
    borderColor: Palette.slate300,
  },
  accentBorder: {
    backgroundColor: Palette.white,
    borderLeftWidth: 4,
    borderLeftColor: Palette.navy800,
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  body: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  footer: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Palette.slate100,
  },
});
