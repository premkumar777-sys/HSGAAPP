import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Bell, Shield } from 'lucide-react-native';
import { useRouter } from 'expo-router';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { BrandLogo } from '@/components/ui';
import { UserProfile } from '@/services/types';

interface HomeHeaderProps {
  user: UserProfile;
  unreadCount?: number;
}

export const HomeHeader: React.FC<HomeHeaderProps> = ({ user, unreadCount = 0 }) => {
  const router = useRouter();

  const handleNotificationsPress = () => {
    router.push('/notifications');
  };

  const handleProfilePress = () => {
    router.push('/(tabs)/profile');
  };

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        {/* User Info / Greeting */}
        <Pressable
          onPress={handleProfilePress}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={`Profile for ${user.fullName}, ${user.roleDisplay}`}
          style={({ pressed }) => [styles.profilePressable, pressed && styles.pressed]}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {user.fullName
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')}
            </Text>
          </View>
          <View style={styles.nameBlock}>
            <Text style={styles.greeting}>Jai Hind,</Text>
            <Text style={styles.userName} numberOfLines={1}>
              {user.fullName}
            </Text>
          </View>
        </Pressable>

        {/* Right Actions: Official Emblem + Notifications Button */}
        <View style={styles.rightGroup}>
          <Pressable
            onPress={() => router.push('/certificates')}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="HSGA Telangana Official Emblem. Tap to view your membership card and certificates."
            style={({ pressed }) => [styles.logoButton, pressed && styles.pressed]}>
            <BrandLogo size={36} variant="telangana" />
          </Pressable>

          {/* Notifications Button */}
          <Pressable
            onPress={handleNotificationsPress}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={`Notifications, ${unreadCount} unread`}
            style={({ pressed }) => [styles.notificationButton, pressed && styles.pressed]}>
            <Bell size={20} color={Palette.slate800} />
            {unreadCount > 0 ? (
              <View style={styles.badgeContainer}>
                <Text style={styles.badgeText}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>

      {/* Role & Organisational Context Strip */}
      <View style={styles.metaRow}>
        <View style={styles.roleTag}>
          <Shield size={12} color={Palette.green700} style={styles.roleIcon} />
          <Text style={styles.roleText}>{user.roleDisplay}</Text>
        </View>
        <Text style={styles.dividerDot}>•</Text>
        <Text style={styles.unitText} numberOfLines={1}>
          {user.unitName}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Palette.white,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate200,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  profilePressable: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    marginRight: Spacing.sm,
  },
  pressed: {
    opacity: 0.75,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.navy800,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
    flexShrink: 0,
  },
  avatarText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
  },
  nameBlock: {
    flex: 1,
    minWidth: 0,
  },
  greeting: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    fontWeight: Typography.fontWeights.medium,
    letterSpacing: 0.2,
  },
  userName: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate900,
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexShrink: 0,
  },
  logoButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationButton: {
    minWidth: TouchTarget.minWidth,
    minHeight: TouchTarget.minHeight,
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.slate100,
    borderWidth: 1,
    borderColor: Palette.slate200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeContainer: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: Palette.amber600,
    borderRadius: BorderRadius.full,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: Palette.white,
  },
  badgeText: {
    color: Palette.white,
    fontSize: 10,
    fontWeight: Typography.fontWeights.bold,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.sm,
    flexWrap: 'nowrap',
  },
  roleTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.green50,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
    borderWidth: 1,
    borderColor: Palette.green100,
  },
  roleIcon: {
    marginRight: 4,
  },
  roleText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.green800,
    fontWeight: Typography.fontWeights.semibold,
  },
  dividerDot: {
    marginHorizontal: Spacing.sm,
    color: Palette.slate400,
    fontSize: Typography.fontSizes.xs,
  },
  unitText: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    fontWeight: Typography.fontWeights.medium,
  },
});
