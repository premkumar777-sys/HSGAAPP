import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Info } from 'lucide-react-native';
import { useRouter } from 'expo-router';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { ErrorState, Header, LoadingIndicator } from '@/components/ui';
import {
  NotificationPreferencesCard,
  OrganisationalAssignmentCard,
  ProfileHeaderCard,
  RoleSwitcherModal,
  SecurityAndSessionCard,
} from '@/components/profile';
import { UserProfile, UserRole } from '@/services/types';
import { userService } from '@/services/userService';

export default function ProfileScreen() {
  const router = useRouter();

  // State
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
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

  // Handle role switch
  const handleSwitchRole = async (newRole: UserRole) => {
    try {
      const updatedUser = await userService.switchRole(newRole);
      setUser(updatedUser);
    } catch {
      Alert.alert('Error', 'Unable to switch role at this time.');
    }
  };

  // Handle logout
  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await userService.logout();
      router.replace('/login');
    } catch {
      Alert.alert('Sign Out Notice', 'Session cleared locally.');
      router.replace('/login');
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

            {/* Section: Organisational Assignment */}
            <Text style={styles.sectionTitle}>Organisational Assignment</Text>
            <OrganisationalAssignmentCard user={user} />

            {/* Section: Notification Preferences */}
            <Text style={styles.sectionTitle}>In-App Notice Preferences</Text>
            <NotificationPreferencesCard />

            {/* Section: Permissions, Security, and App Details */}
            <SecurityAndSessionCard
              onOpenRoleSwitcher={() => setIsRoleModalOpen(true)}
              onLogout={handleLogout}
              isLoggingOut={isLoggingOut}
            />

            {/* Role Switcher Modal */}
            <RoleSwitcherModal
              visible={isRoleModalOpen}
              currentRole={user.role}
              onSelectRole={handleSwitchRole}
              onClose={() => setIsRoleModalOpen(false)}
            />

            {/* Bottom Prototype Notice */}
            <View style={styles.prototypeNotice}>
              <Info size={14} color={Palette.slate500} style={styles.discIcon} />
              <Text style={styles.prototypeNoticeText}>
                Hindustan Scouts & Guides Association (HSGA) Telangana State Branch mobile prototype. In production, leader identity, permissions, and organizational appointments are enforced by authenticated Supabase JWT sessions.
              </Text>
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
