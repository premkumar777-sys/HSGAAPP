import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Palette, Typography } from '@/constants/theme';
import { LaunchSplashTransition } from '@/components/ui';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <LaunchSplashTransition>
        <Stack
          screenOptions={{
            headerStyle: {
              backgroundColor: Palette.white,
            },
            headerTintColor: Palette.navy800,
            headerTitleStyle: {
              fontFamily: 'System',
              fontWeight: Typography.fontWeights.bold,
              fontSize: Typography.fontSizes.md,
              color: Palette.navy800,
            },
            headerShadowVisible: false,
            contentStyle: {
              backgroundColor: Palette.slate50,
            },
          }}>
          {/* Main Tab Navigation */}
          <Stack.Screen
            name="(tabs)"
            options={{
              headerShown: false,
            }}
          />

        {/* Modal / Secondary Stack Screens */}
        <Stack.Screen
          name="notifications"
          options={{
            presentation: 'card',
            headerTitle: 'Notifications & Circulars',
          }}
        />
        <Stack.Screen
          name="student-detail"
          options={{
            presentation: 'card',
            headerTitle: 'Scout Profile',
          }}
        />
        <Stack.Screen
          name="badge-assessment"
          options={{
            presentation: 'card',
            headerTitle: 'Proficiency Badge Testing',
          }}
        />
        <Stack.Screen
          name="camps-events"
          options={{
            presentation: 'card',
            headerTitle: 'Camps & Event Circulars',
          }}
        />
        <Stack.Screen
          name="certificates"
          options={{
            presentation: 'card',
            headerTitle: 'Digital ID & Certificates',
          }}
        />
        <Stack.Screen
          name="login"
          options={{
            presentation: 'card',
            headerTitle: 'HSGA Telangana Sign In',
          }}
        />
        </Stack>
      </LaunchSplashTransition>
    </SafeAreaProvider>
  );
}
