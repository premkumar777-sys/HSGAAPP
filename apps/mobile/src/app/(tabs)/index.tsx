import React, { useCallback, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFocusEffect } from 'expo-router';
import { useAuth } from '@/auth/AuthContext';
import { Palette, Spacing } from '@/constants/theme';
import { CampRollNotice } from '@/components/events/CampRollSender';
import {
  AttendanceActionCard,
  HomeHeader,
  QuickActionsGrid,
  RosterSummaryWidget,
} from '@/components/home';
import { LoadingIndicator, OfflineBanner } from '@/components/ui';
import { AttendanceSession, UserProfile } from '@/services/types';
import { userService } from '@/services/userService';
import { attendanceService } from '@/services/attendanceService';
import { DashboardMetrics, dashboardService } from '@/services/dashboardService';

export default function HomeScreen() {
  const { session: auth } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Loaded State
  const [user, setUser] = useState<UserProfile | null>(null);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [session, setSession] = useState<AttendanceSession | null>(null);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [metricsError, setMetricsError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      // The account comes from the phone when there is no signal; the rest
      // needs signal and is left out without it, so the home screen still opens.
      const [userData, unread, sessionData] = await Promise.allSettled([
        userService.getCurrentUser(),
        userService.getUnreadNotificationsCount(),
        attendanceService.getTodaySession(),
      ]);
      if (userData.status === 'rejected') throw userData.reason;
      setUser(userData.value);
      setUnreadCount(unread.status === 'fulfilled' ? unread.value : 0);
      const todaySession = sessionData.status === 'fulfilled' ? sessionData.value : null;
      setSession(todaySession);
      if (auth?.offline) return;
      // The unit whose roll is shown above; numbers for the whole area
      // when the user has no unit of their own.
      try {
        setMetrics(await dashboardService.metrics(todaySession?.unitId));
        setMetricsError(null);
      } catch (err) {
        setMetricsError(err instanceof Error ? err.message : 'Unable to load your unit summary.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [auth?.offline]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  if (loading || !user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <LoadingIndicator message="Loading HSGA Operations Workspace..." style={styles.loader} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <OfflineBanner isOffline={auth?.offline ?? false} />

      {/* Institutional Home Header */}
      <HomeHeader user={user} unreadCount={unreadCount} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[Palette.navy800]}
            tintColor={Palette.navy800}
          />
        }>
        {auth ? (
          <View style={styles.notice}>
            <CampRollNotice userId={auth.user.id} />
          </View>
        ) : null}

        {/* Prominent Attendance Action Card (Central Priority) */}
        {session ? <AttendanceActionCard session={session} /> : null}

        {/* 5 Operational Quick Action Modules */}
        <QuickActionsGrid enrolled={metrics?.membersActive} />

        {/* The unit's real numbers and what needs attention */}
        {metrics ? <RosterSummaryWidget metrics={metrics} /> : null}
        {metricsError ? <Text style={styles.metricsError}>{metricsError}</Text> : null}

        {/* Bottom breathing space */}
        <View style={styles.footerSpace} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  notice: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  safeArea: {
    flex: 1,
    backgroundColor: Palette.white,
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
    backgroundColor: Palette.slate50,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  metricsError: {
    marginHorizontal: 16,
    marginTop: 16,
    fontSize: 13,
    color: Palette.dangerText,
  },
  footerSpace: {
    height: 16,
  },
});
