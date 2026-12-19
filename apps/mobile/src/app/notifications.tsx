import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Bell,
  CheckCheck,
  FilterX,
  Info,
  Megaphone,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react-native';
import { Stack, useLocalSearchParams } from 'expo-router';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Card, EmptyState, ErrorState, LoadingIndicator, StatusBadge } from '@/components/ui';
import {
  NotificationDetailModal,
  NotificationFilterBar,
  NotificationItemCard,
} from '@/components/notifications';
import {
  NotificationCategoryFilter,
  NotificationStatusFilter,
  notificationService,
} from '@/services/notificationService';
import { NotificationItem } from '@/services/types';

export default function NotificationsScreen() {
  const params = useLocalSearchParams<{ notifId?: string }>();

  // State
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<NotificationStatusFilter>('all');
  const [categoryFilter, setCategoryFilter] =
    useState<NotificationCategoryFilter>('all');

  // Detail Modal state
  const [selectedNotification, setSelectedNotification] =
    useState<NotificationItem | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // Load unread count
  const refreshUnreadCount = useCallback(async () => {
    try {
      const count = await notificationService.getUnreadCount();
      setUnreadCount(count);
    } catch {
      // Handled silently
    }
  }, []);

  // Load notifications with active filters. State is set only in promise
  // callbacks; results from a stale run (e.g. an older filter) are ignored.
  // On filter changes the current list stays visible until new results arrive.
  const [reloadKey, setReloadKey] = useState(0);
  const handledDeepLinkRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    notificationService
      .getNotifications({
        status: statusFilter,
        category: categoryFilter,
        searchQuery: searchQuery.trim(),
      })
      .then((data) => {
        if (!active) return;
        setNotifications(data);
        setError(null);

        // Deep link: auto-open the notifId param once per distinct id.
        const notifId = typeof params.notifId === 'string' ? params.notifId : null;
        if (notifId && handledDeepLinkRef.current !== notifId) {
          const target = data.find((n) => n.id === notifId);
          if (target) {
            handledDeepLinkRef.current = notifId;
            setSelectedNotification(target);
            setIsDetailModalOpen(true);
            notificationService.markAsRead(target.id);
          }
        }
      })
      .catch(() => {
        if (active) {
          setError('Unable to load notifications. Please check your connection and retry.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    notificationService
      .getUnreadCount()
      .then((count) => {
        if (active) setUnreadCount(count);
      })
      .catch(() => {
        // Handled silently
      });

    return () => {
      active = false;
    };
  }, [statusFilter, categoryFilter, searchQuery, params.notifId, reloadKey]);

  const loadNotifications = () => {
    setLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  };

  // Mark single notification as read
  const handleMarkAsRead = async (id: string) => {
    try {
      await notificationService.markAsRead(id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, unread: false } : item))
      );
      refreshUnreadCount();
    } catch {
      // Non-blocking
    }
  };

  // Open detail modal and mark as read
  const handleOpenNotification = (item: NotificationItem) => {
    setSelectedNotification(item);
    setIsDetailModalOpen(true);
    if (item.unread) {
      handleMarkAsRead(item.id);
    }
  };

  // Mark all as read
  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((item) => ({ ...item, unread: false })));
      setUnreadCount(0);
      Alert.alert(
        'Notices Updated',
        'All notifications have been marked as read.',
        [{ text: 'OK', style: 'default' }]
      );
    } catch {
      Alert.alert('Error', 'Unable to mark all notifications as read.');
    }
  };

  // Reset filters
  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setCategoryFilter('all');
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'all' ||
    categoryFilter !== 'all';

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen
        options={{
          headerTitle: 'Notifications & Circulars',
          headerShown: true,
        }}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header Information Banner */}
        <Card style={styles.headerCard}>
          <View style={styles.headerCardInner}>
            <View style={styles.headerIconWrapper}>
              <Megaphone size={22} color={Palette.navy800} />
            </View>

            <View style={styles.headerTextWrapper}>
              <View style={styles.headerTitleRow}>
                <Text style={styles.headerTitle}>State & District Inbox</Text>
                {unreadCount > 0 ? (
                  <StatusBadge
                    label={`${unreadCount} New`}
                    variant="warning"
                    size="sm"
                  />
                ) : (
                  <StatusBadge
                    label="All Read"
                    variant="neutral"
                    size="sm"
                  />
                )}
              </View>
              <Text style={styles.headerSubtitle}>
                Official state directives, testing board updates, and troop operational alerts.
              </Text>
            </View>
          </View>
        </Card>

        {/* Filter Bar */}
        <NotificationFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          categoryFilter={categoryFilter}
          onCategoryFilterChange={setCategoryFilter}
          unreadCount={unreadCount}
          totalFiltered={notifications.length}
          onMarkAllRead={handleMarkAllRead}
          onResetFilters={hasActiveFilters ? handleResetFilters : undefined}
        />

        {/* List Content */}
        {loading ? (
          <View style={styles.centerBox}>
            <LoadingIndicator message="Loading dispatches & circulars..." />
          </View>
        ) : error ? (
          <ErrorState
            title="Failed to Load Notifications"
            message={error}
            onRetry={loadNotifications}
          />
        ) : notifications.length === 0 ? (
          <EmptyState
            title={hasActiveFilters ? 'No Matching Notices' : 'Inbox is Clear'}
            description={
              hasActiveFilters
                ? 'No notifications match your current search terms or filter selection. Try clearing filters.'
                : 'You have no unread directives or administrative notices at this time.'
            }
            icon={
              hasActiveFilters ? (
                <FilterX size={36} color={Palette.slate400} />
              ) : (
                <Bell size={36} color={Palette.slate400} />
              )
            }
            actionLabel={hasActiveFilters ? 'Reset Filters' : undefined}
            onAction={hasActiveFilters ? handleResetFilters : undefined}
          />
        ) : (
          <View style={styles.listContainer}>
            {notifications.map((item) => (
              <NotificationItemCard
                key={item.id}
                notification={item}
                onPress={handleOpenNotification}
                onMarkRead={handleMarkAsRead}
              />
            ))}
          </View>
        )}

        {/* Prototype Policy Disclaimer */}
        <View style={styles.prototypeNotice}>
          <Info size={14} color={Palette.slate500} style={styles.disclaimerIcon} />
          <Text style={styles.disclaimerText}>
            Hindustan Scouts & Guides Association (HSGA) Telangana State Branch mobile prototype. Dispatches, dates, and circular codes are simulated demonstration records. Production push notifications via Expo Notifications will be integrated upon backend infrastructure deployment.
          </Text>
        </View>
      </ScrollView>

      {/* Notification Detail Modal */}
      <NotificationDetailModal
        visible={isDetailModalOpen}
        notification={selectedNotification}
        onClose={() => {
          setIsDetailModalOpen(false);
          setSelectedNotification(null);
          refreshUnreadCount();
        }}
        onMarkRead={handleMarkAsRead}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.slate50,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxxl,
  },
  headerCard: {
    marginBottom: Spacing.sm,
    backgroundColor: Palette.white,
    borderColor: Palette.slate200,
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  headerCardInner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  headerIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.navy50,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  headerTextWrapper: {
    flex: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  headerTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  headerSubtitle: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    lineHeight: Typography.lineHeights.sm,
  },
  centerBox: {
    paddingVertical: Spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContainer: {
    gap: Spacing.xs,
  },
  prototypeNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  disclaimerIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  disclaimerText: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    lineHeight: Typography.lineHeights.sm,
  },
});
