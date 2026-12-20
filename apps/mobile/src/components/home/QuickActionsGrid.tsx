import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BookOpen, Calendar, FileBadge, Users } from 'lucide-react-native';
import { Href, useRouter } from 'expo-router';

import { useAuth } from '@/auth/AuthContext';

import { BorderRadius, Elevation, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';

interface QuickActionItem {
  id: string;
  label: string;
  sublabel: string;
  route: Href;
  icon: React.ReactNode;
  badgeCount?: number;
  hidden?: boolean;
}

export const QuickActionsGrid: React.FC<{ enrolled?: number | null }> = ({ enrolled }) => {
  const router = useRouter();
  const { can } = useAuth();

  const actions: QuickActionItem[] = [
    {
      id: 'students',
      label: 'My Students',
      sublabel: enrolled === null || enrolled === undefined ? 'Your unit roster' : `${enrolled} active`,
      route: '/(tabs)/students',
      icon: <Users size={22} color={Palette.navy800} />,
    },
    {
      id: 'training',
      label: 'Training',
      sublabel: 'Progress & badges',
      route: '/(tabs)/training',
      icon: <BookOpen size={22} color={Palette.green700} />,
    },
    {
      id: 'camps',
      label: 'Camps & Events',
      sublabel: 'Register & camp roll',
      route: '/camps-events',
      hidden: !can('events.read'),
      icon: <Calendar size={22} color={Palette.navy700} />,
    },
    {
      id: 'certificates',
      label: 'Certificates',
      sublabel: 'ID card & QR',
      route: '/certificates',
      icon: <FileBadge size={22} color={Palette.green600} />,
    },
  ];

  return (
    <View style={styles.container}>
      <Text style={styles.sectionHeader}>Operational Modules</Text>

      <View style={styles.grid}>
        {actions.filter((item) => !item.hidden).map((item) => (
          <Pressable
            key={item.id}
            onPress={() => router.push(item.route)}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={`${item.label}, ${item.sublabel}`}
            style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}>
            {item.badgeCount ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{item.badgeCount}</Text>
              </View>
            ) : null}

            <View style={styles.iconContainer}>{item.icon}</View>
            <Text style={styles.tileLabel} numberOfLines={1}>
              {item.label}
            </Text>
            <Text style={styles.tileSublabel} numberOfLines={1}>
              {item.sublabel}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.xl,
  },
  sectionHeader: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate500,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: Spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  tile: {
    backgroundColor: Palette.white,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    padding: Spacing.md,
    width: '48.5%', // Clean 2-column Android layout
    minHeight: TouchTarget.minHeight + 36,
    justifyContent: 'space-between',
    ...Elevation.flat,
  },
  tilePressed: {
    backgroundColor: Palette.slate50,
    borderColor: Palette.slate300,
  },
  iconContainer: {
    width: 38,
    height: 38,
    borderRadius: BorderRadius.sm,
    backgroundColor: Palette.slate100,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  tileLabel: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate900,
  },
  tileSublabel: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginTop: 2,
  },
  badge: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    backgroundColor: Palette.amber500,
    borderRadius: BorderRadius.full,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: Palette.white,
    fontSize: 10,
    fontWeight: Typography.fontWeights.bold,
  },
});
