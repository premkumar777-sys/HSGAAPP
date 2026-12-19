import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFocusEffect } from 'expo-router';
import { Palette } from '@/constants/theme';
import {
  AttendanceActionCard,
  HomeHeader,
  QuickActionsGrid,
  RecentActivityList,
  RosterSummaryWidget,
  UpcomingEventCard,
} from '@/components/home';
import { LoadingIndicator, OfflineBanner } from '@/components/ui';
import {
  ActivityItem,
  AttendanceSession,
  CampEvent,
  PendingTask,
  UserProfile,
} from '@/services/types';
import { userService } from '@/services/userService';
import { attendanceService } from '@/services/attendanceService';
import { StudentRosterMetrics, studentService } from '@/services/studentService';
import { eventService } from '@/services/eventService';

export default function HomeScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Loaded State
  const [user, setUser] = useState<UserProfile | null>(null);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [session, setSession] = useState<AttendanceSession | null>(null);
  const [rosterMetrics, setRosterMetrics] = useState<StudentRosterMetrics | null>(null);
  const [tasks, setTasks] = useState<PendingTask[]>([]);
  const [campEvent, setCampEvent] = useState<CampEvent | null>(null);
  const [activities, setActivities] = useState<ActivityItem[]>([]);

  const loadData = useCallback(async () => {
    try {
      const [
        userData,
        unread,
        sessionData,
        metricsData,
        tasksData,
        campData,
        activityData,
      ] = await Promise.all([
        userService.getCurrentUser(),
        userService.getUnreadNotificationsCount(),
        attendanceService.getTodaySession(),
        studentService.getRosterMetrics(),
        eventService.getPendingTasks(),
        eventService.getUpcomingCamp(),
        eventService.getRecentActivities(),
      ]);

      setUser(userData);
      setUnreadCount(unread);
      setSession(sessionData);
      setRosterMetrics(metricsData);
      setTasks(tasksData);
      setCampEvent(campData);
      setActivities(activityData);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  if (loading || !user || !session || !rosterMetrics || !campEvent) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <LoadingIndicator message="Loading HSGA Operations Workspace..." style={styles.loader} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <OfflineBanner isOffline={false} />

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
        {/* Prominent Attendance Action Card (Central Priority) */}
        <AttendanceActionCard session={session} />

        {/* 5 Operational Quick Action Modules */}
        <QuickActionsGrid />

        {/* Assigned Roster & Pending Actions Summary */}
        <RosterSummaryWidget metrics={rosterMetrics} tasks={tasks} />

        {/* Upcoming State / District Camp Card */}
        <UpcomingEventCard event={campEvent} />

        {/* Recent Unit Activity Feed */}
        <RecentActivityList activities={activities} />

        {/* Bottom breathing space */}
        <View style={styles.footerSpace} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  footerSpace: {
    height: 16,
  },
});
