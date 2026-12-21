import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WifiOff } from 'lucide-react-native';

import { Palette, Spacing, Typography } from '@/constants/theme';

interface OfflineBannerProps {
  isOffline?: boolean;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({ isOffline = false }) => {
  if (!isOffline) return null;

  return (
    <View style={styles.banner}>
      <WifiOff size={16} color={Palette.warningText} style={styles.icon} />
      <Text style={styles.text}>
        No signal. Camp rolls are saved on this phone and sent when the signal returns. Other pages need a
        connection.
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    backgroundColor: Palette.warningBg,
    borderBottomWidth: 1,
    borderBottomColor: Palette.warningBorder,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    marginRight: Spacing.sm,
  },
  text: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.warningText,
    lineHeight: Typography.lineHeights.xs,
  },
});
