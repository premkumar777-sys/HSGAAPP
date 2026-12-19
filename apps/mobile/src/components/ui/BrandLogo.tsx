import React from 'react';
import {
  Image,
  ImageStyle,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import { Palette, Typography } from '@/constants/theme';

export interface BrandLogoProps {
  /** Size of the circular emblem in logical points (width and height) */
  size?: number;
  /** Official variant to render: 'telangana' (default) or 'national' */
  variant?: 'telangana' | 'national';
  /** Whether to render organization name and state branch typography */
  showText?: boolean;
  /** Color tone of the typography: 'dark' (for white/slate surfaces) or 'light' (for navy surfaces) */
  textTone?: 'dark' | 'light';
  /** Text layout direction */
  textPlacement?: 'bottom' | 'right';
  /** Container style overrides */
  style?: StyleProp<ViewStyle>;
  /** Emblem image style overrides */
  imageStyle?: StyleProp<ImageStyle>;
  /** Accessibility label */
  accessibilityLabel?: string;
}

const TELANGANA_LOGO = require('../../../assets/images/branding/hsga-telangana-logo.png');
const NATIONAL_LOGO = require('../../../assets/images/branding/hsga-national-logo.png');

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 48,
  variant = 'telangana',
  showText = false,
  textTone = 'dark',
  textPlacement = 'bottom',
  style,
  imageStyle,
  accessibilityLabel,
}) => {
  const logoSource = variant === 'national' ? NATIONAL_LOGO : TELANGANA_LOGO;
  const isDarkTone = textTone === 'dark';
  const isRight = textPlacement === 'right';

  const defaultA11yLabel =
    variant === 'telangana'
      ? 'Hindustan Scouts and Guides Association Telangana State Branch Official Emblem'
      : 'Hindustan Scouts and Guides Association National Official Emblem';

  return (
    <View
      style={[
        styles.container,
        isRight ? styles.containerRow : styles.containerColumn,
        style,
      ]}
      accessible={true}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel || defaultA11yLabel}>
      <Image
        source={logoSource}
        style={[
          {
            width: size,
            height: size,
            resizeMode: 'contain',
          },
          imageStyle,
        ]}
      />

      {showText && (
        <View
          style={[
            styles.textWrap,
            isRight ? styles.textWrapRight : styles.textWrapBottom,
          ]}>
          <Text
            style={[
              styles.orgTitle,
              { color: isDarkTone ? Palette.navy800 : Palette.white },
            ]}>
            Hindustan Scouts & Guides
          </Text>
          <Text
            style={[
              styles.branchSubtitle,
              { color: isDarkTone ? Palette.green800 : Palette.amber500 },
            ]}>
            Telangana State Branch
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  containerColumn: {
    flexDirection: 'column',
  },
  containerRow: {
    flexDirection: 'row',
  },
  textWrap: {
    justifyContent: 'center',
  },
  textWrapBottom: {
    alignItems: 'center',
    marginTop: 8,
  },
  textWrapRight: {
    marginLeft: 10,
    alignItems: 'flex-start',
  },
  orgTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    textAlign: 'center',
  },
  branchSubtitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 2,
    textAlign: 'center',
  },
});
