import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/auth/AuthContext';
import { Palette, Typography } from '@/constants/theme';
import { CampRollSender } from '@/components/events/CampRollSender';
import { LaunchSplashTransition, LoadingIndicator } from '@/components/ui';
import { PushRegistrar } from '@/components/notifications/PushRegistrar';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <LaunchSplashTransition>
          <RootNavigator />
        </LaunchSplashTransition>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

/**
 * Screens are reachable only in the right session state. When the state
 * changes (sign-in, sign-out, session expired, password changed) expo-router
 * moves to the first screen the user may see.
 */
function RootNavigator() {
  const { session, twoStep, initialising } = useAuth();

  if (initialising) {
    return (
      <View style={styles.loading}>
        <LoadingIndicator message="Checking your session..." />
      </View>
    );
  }

  const signedIn = session !== null;
  const mustChangePassword = session?.mustChangePassword ?? false;

  return (
    <>
        {session && !mustChangePassword ? <CampRollSender userId={session.user.id} /> : null}
        {session && !mustChangePassword ? <PushRegistrar userId={session.user.id} /> : null}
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
        <Stack.Protected guard={signedIn && !mustChangePassword}>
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
            headerTitle: 'Member',
          }}
        />
        <Stack.Screen
          name="member-training"
          options={{
            presentation: 'card',
            headerTitle: 'Training',
          }}
        />
        <Stack.Screen
          name="camps-events"
          options={{
            presentation: 'card',
            headerTitle: 'Camps & Events',
          }}
        />
        <Stack.Screen
          name="certificates"
          options={{
            presentation: 'card',
            headerTitle: 'ID & Certificates',
          }}
        />
        </Stack.Protected>

        <Stack.Protected guard={!signedIn && twoStep !== null}>
          <Stack.Screen
            name="two-step"
            options={{
              headerTitle: 'Two-Step Sign-In',
              headerBackVisible: false,
              gestureEnabled: false,
            }}
          />
        </Stack.Protected>

        <Stack.Protected guard={!signedIn && twoStep === null}>
          <Stack.Screen
            name="login"
            options={{
              presentation: 'card',
              headerTitle: 'HSGA Telangana Sign In',
            }}
          />
        </Stack.Protected>

        <Stack.Protected guard={signedIn && mustChangePassword}>
          <Stack.Screen
            name="change-password"
            options={{
              headerTitle: 'Choose a New Password',
              headerBackVisible: false,
              gestureEnabled: false,
            }}
          />
        </Stack.Protected>
        </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.slate50,
  },
});
