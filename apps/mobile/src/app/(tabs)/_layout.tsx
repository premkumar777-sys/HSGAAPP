import React from 'react';
import { Tabs } from 'expo-router';
import { Award, Home, MapPin, User, Users } from 'lucide-react-native';
import { Platform, StyleSheet } from 'react-native';

import { Palette, Spacing, Typography } from '@/constants/theme';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Palette.navy800,
        tabBarInactiveTintColor: Palette.slate500,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabBarLabel,
        tabBarItemStyle: styles.tabBarItem,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, size }) => <Home size={size ?? 22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="attendance"
        options={{
          title: 'Attendance',
          tabBarLabel: 'Attendance',
          tabBarIcon: ({ color, size }) => <MapPin size={size ?? 22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="students"
        options={{
          title: 'Students',
          tabBarLabel: 'Students',
          tabBarIcon: ({ color, size }) => <Users size={size ?? 22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="training"
        options={{
          title: 'Training',
          tabBarLabel: 'Training',
          tabBarIcon: ({ color, size }) => <Award size={size ?? 22} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, size }) => <User size={size ?? 22} color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: Palette.white,
    borderTopWidth: 1,
    borderTopColor: Palette.slate200,
    height: Platform.select({ android: 64, default: 60 }),
    paddingBottom: Platform.select({ android: Spacing.sm, default: Spacing.xs }),
    paddingTop: Spacing.xs,
    elevation: 8,
  },
  tabBarLabel: {
    fontFamily: 'System',
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    marginTop: 2,
  },
  tabBarItem: {
    paddingVertical: 2,
  },
});
