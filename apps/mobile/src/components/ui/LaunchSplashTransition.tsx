import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { Palette, Typography } from '@/constants/theme';
import { BrandLogo } from './BrandLogo';

// Prevent the native splash screen from auto-hiding before our in-app transition is ready.
// Wrapped in try/catch to avoid uncaught promises in test/web environments.
try {
  SplashScreen.preventAutoHideAsync().catch(() => {});
} catch {
  // Ignored in non-native contexts
}

// Module-level guard: ensures the animated splash transition executes ONLY ONCE per app launch
let hasCompletedLaunchTransition = false;

interface LaunchSplashTransitionProps {
  children: React.ReactNode;
}

export const LaunchSplashTransition: React.FC<LaunchSplashTransitionProps> = ({
  children,
}) => {
  const [isDismissed, setIsDismissed] = useState<boolean>(
    hasCompletedLaunchTransition
  );

  // Created once per mount (lazy state initialiser), stable across renders.
  const [scaleAnim] = useState(() => new Animated.Value(0.94));
  const [contentFadeAnim] = useState(() => new Animated.Value(0));
  const [containerFadeAnim] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (hasCompletedLaunchTransition) {
      return;
    }

    let isMounted = true;

    const runTransition = async () => {
      let reduceMotion = false;
      try {
        reduceMotion = await AccessibilityInfo.isReduceMotionEnabled();
      } catch {
        reduceMotion = false;
      }

      // Hide native OS splash screen once in-app overlay is actively mounted
      try {
        await SplashScreen.hideAsync();
      } catch {
        // Ignored if already hidden
      }

      if (reduceMotion) {
        // Fast-path without scaling for accessibility
        Animated.timing(containerFadeAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }).start(() => {
          if (isMounted) {
            hasCompletedLaunchTransition = true;
            setIsDismissed(true);
          }
        });
        return;
      }

      // Elegant 700ms launch transition
      Animated.parallel([
        Animated.timing(scaleAnim, {
          toValue: 1.0,
          duration: 650,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(contentFadeAnim, {
          toValue: 1.0,
          duration: 450,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
      ]).start(() => {
        // Subtle pause then fade out overlay smoothly
        Animated.timing(containerFadeAnim, {
          toValue: 0,
          duration: 250,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }).start(() => {
          if (isMounted) {
            hasCompletedLaunchTransition = true;
            setIsDismissed(true);
          }
        });
      });
    };

    // Safety fallback: ensure splash is never stuck if animation fails
    const safetyTimer = setTimeout(() => {
      try {
        SplashScreen.hideAsync().catch(() => {});
      } catch {}
      if (isMounted && !hasCompletedLaunchTransition) {
        hasCompletedLaunchTransition = true;
        setIsDismissed(true);
      }
    }, 1500);

    runTransition();

    return () => {
      isMounted = false;
      clearTimeout(safetyTimer);
    };
  }, [containerFadeAnim, contentFadeAnim, scaleAnim]);

  return (
    <View style={styles.container}>
      <StatusBar style={isDismissed ? 'dark' : 'light'} />
      {children}

      {!isDismissed && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.overlay,
            {
              opacity: containerFadeAnim,
            },
          ]}>
          <Animated.View
            style={[
              styles.centerContent,
              {
                transform: [{ scale: scaleAnim }],
              },
            ]}>
            {/* Centered official HSGA emblem with white circular base */}
            <BrandLogo size={132} variant="telangana" />

            <Animated.View
              style={[
                styles.textBlock,
                {
                  opacity: contentFadeAnim,
                },
              ]}>
              <Text style={styles.orgTitle}>
                Hindustan Scouts & Guides Association
              </Text>
              <Text style={styles.stateSubtitle}>
                TELANGANA STATE BRANCH
              </Text>
            </Animated.View>
          </Animated.View>

          <View style={styles.footerNote}>
            <Text style={styles.mottoText}>Serve Man to Reach God</Text>
          </View>
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Palette.navy800, // #0F2537 exact match with native splash
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 99999,
    elevation: 99999,
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  textBlock: {
    alignItems: 'center',
    marginTop: 20,
  },
  orgTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.white,
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  stateSubtitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.amber500,
    letterSpacing: 1.5,
    marginTop: 6,
    textAlign: 'center',
  },
  footerNote: {
    position: 'absolute',
    bottom: 40,
    alignItems: 'center',
  },
  mottoText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate400,
    letterSpacing: 1,
    fontStyle: 'italic',
  },
});
