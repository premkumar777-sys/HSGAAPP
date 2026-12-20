import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FileText, Info } from 'lucide-react-native';
import { router } from 'expo-router';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Card, CardBody, ErrorState, Header, ListRow, LoadingIndicator } from '@/components/ui';
import {
  NotificationPreferencesCard,
  OrganisationalAssignmentCard,
  ProfileHeaderCard,
  SecurityAndSessionCard,
} from '@/components/profile';
import { useAuth } from '@/auth/AuthContext';
import { UserProfile } from '@/services/types';
import { userService } from '@/services/userService';

export default function ProfileScreen() {
  const { signOut, signOutEverywhere } = useAuth();

  // State
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Load profile
  // Bumped by retry to refetch. State is set only in promise callbacks, and
  // results from a stale run are ignored.
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    userService
      .getCurrentUser()
      .then((data) => {
        if (active) setUser(data);
      })
      .catch(() => {
        if (active) setError('Unable to load leader profile. Please retry.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const loadProfile = () => {
    setLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  };

  // Sign out. Navigation to the sign-in screen follows from the session
  // ending (see the protected routes in app/_layout.tsx).
  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await signOut();
    } catch {
      Alert.alert('Sign Out', 'You were signed out on this device.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleLogoutEverywhere = async () => {
    setIsLoggingOut(true);
    try {
      await signOutEverywhere();
    } catch (err: unknown) {
      Alert.alert('Sign Out Everywhere', err instanceof Error ? err.message : 'Could not sign out everywhere.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <Header
        title="Leader Profile & Settings"
        subtitle="HSGA Telangana State Branch"
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? (
          <View style={styles.centerBox}>
            <LoadingIndicator message="Loading member credentials & settings..." />
          </View>
        ) : error ? (
          <ErrorState
            title="Profile Unavailable"
            message={error}
            onRetry={loadProfile}
          />
        ) : user ? (
          <>
            {/* Primary Profile Header Card */}
            <ProfileHeaderCard user={user} />

            {user.role !== 'member' ? (
              <Card style={styles.documentsCard}>
                <CardBody>
                  <ListRow
                    title="My documents"
                    subtitle="Training certificates, appointment letter, police verification"
                    leading={<FileText size={18} color={Palette.navy800} />}
                    showChevron
                    isLast
                    onPress={() =>
                      router.push({
                        pathname: '/documents',
                        params: { ownerType: 'leader', ownerId: user.id, name: user.fullName },
                      })
                    }
                  />
                </CardBody>
              </Card>
            ) : null}

            {/* Section: Organisational Assignment */}
            <Text style={styles.sectionTitle}>Organisational Assignment</Text>
            <OrganisationalAssignmentCard user={user} />

            {/* Section: Notification Preferences */}
            <Text style={styles.sectionTitle}>In-App Notice Preferences</Text>
            <NotificationPreferencesCard />

            {/* Section: Permissions, Security, and App Details */}
            <SecurityAndSessionCard
              onLogout={handleLogout}
              onLogoutEverywhere={handleLogoutEverywhere}
              isLoggingOut={isLoggingOut}
            />

            {/* Bottom Prototype Notice */}
            <View style={styles.prototypeNotice}>
              <Info size={14} color={Palette.slate500} style={styles.discIcon} />
              <Text style={styles.prototypeNoticeText}>
                Your role and organisational assignment come from HSGA’s records. Ask your administrator if anything here is wrong.
              </Text>
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  documentsCard: {
    marginTop: Spacing.md,
  },
  safeArea: {
    flex: 1,
    backgroundColor: Palette.white,
  },
  container: {
    flex: 1,
    backgroundColor: Palette.slate50,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  centerBox: {
    paddingVertical: Spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate500,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: Spacing.xs,
    marginTop: Spacing.sm,
  },
  prototypeNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.sm,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  discIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  prototypeNoticeText: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    lineHeight: Typography.lineHeights.sm,
  },
});
