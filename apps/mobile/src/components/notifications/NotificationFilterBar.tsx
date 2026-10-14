import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CheckCheck, FilterX, Search, X } from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { TextInput } from '@/components/ui';
import {
  NotificationCategoryFilter,
  NotificationStatusFilter,
} from '@/services/notificationService';

interface NotificationFilterBarProps {
  searchQuery: string;
  onSearchChange: (text: string) => void;
  statusFilter: NotificationStatusFilter;
  onStatusFilterChange: (status: NotificationStatusFilter) => void;
  categoryFilter: NotificationCategoryFilter;
  onCategoryFilterChange: (cat: NotificationCategoryFilter) => void;
  unreadCount: number;
  totalFiltered: number;
  onMarkAllRead: () => void;
  onResetFilters?: () => void;
}

const CATEGORY_TABS: { label: string; value: NotificationCategoryFilter }[] = [
  { label: 'All Categories', value: 'all' },
  { label: 'Circulars & Directives', value: 'circular' },
  { label: 'Badge Assessments', value: 'assessment' },
  { label: 'Certificates & Merit', value: 'certificate' },
  { label: 'Troop Attendance', value: 'attendance' },
  { label: 'Administrative', value: 'administrative' },
];

export const NotificationFilterBar: React.FC<NotificationFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  unreadCount,
  totalFiltered,
  onMarkAllRead,
  onResetFilters,
}) => {
  const isFilterActive =
    searchQuery.trim().length > 0 ||
    statusFilter !== 'all' ||
    categoryFilter !== 'all';

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <TextInput
        placeholder="Search notices, circular references, authorities..."
        value={searchQuery}
        onChangeText={onSearchChange}
        leadingIcon={<Search size={18} color={Palette.slate400} />}
        trailingIcon={
          searchQuery.length > 0 ? (
            <Pressable
              onPress={() => onSearchChange('')}
              hitSlop={8}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Clear search input"
            >
              <X size={16} color={Palette.slate500} />
            </Pressable>
          ) : undefined
        }
        containerStyle={styles.searchBar}
      />

      {/* Status Segmented Control (All / Unread / Read) */}
      <View style={styles.statusSegmentRow}>
        <Pressable
          style={[
            styles.statusBtn,
            statusFilter === 'all' && styles.statusBtnActive,
          ]}
          onPress={() => onStatusFilterChange('all')}
          accessible={true}
          accessibilityRole="tab"
          accessibilityState={{ selected: statusFilter === 'all' }}
          accessibilityLabel="Show all notifications"
        >
          <Text
            style={[
              styles.statusText,
              statusFilter === 'all' && styles.statusTextActive,
            ]}
          >
            All
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.statusBtn,
            statusFilter === 'unread' && styles.statusBtnActive,
          ]}
          onPress={() => onStatusFilterChange('unread')}
          accessible={true}
          accessibilityRole="tab"
          accessibilityState={{ selected: statusFilter === 'unread' }}
          accessibilityLabel={`Show unread notifications, ${unreadCount} unread`}
        >
          <Text
            style={[
              styles.statusText,
              statusFilter === 'unread' && styles.statusTextActive,
            ]}
          >
            Unread
          </Text>
          {unreadCount > 0 ? (
            <View
              style={[
                styles.unreadCountBadge,
                statusFilter === 'unread' && styles.unreadCountBadgeActive,
              ]}
            >
              <Text
                style={[
                  styles.unreadCountText,
                  statusFilter === 'unread' && styles.unreadCountTextActive,
                ]}
              >
                {unreadCount}
              </Text>
            </View>
          ) : null}
        </Pressable>

        <Pressable
          style={[
            styles.statusBtn,
            statusFilter === 'read' && styles.statusBtnActive,
          ]}
          onPress={() => onStatusFilterChange('read')}
          accessible={true}
          accessibilityRole="tab"
          accessibilityState={{ selected: statusFilter === 'read' }}
          accessibilityLabel="Show read notifications"
        >
          <Text
            style={[
              styles.statusText,
              statusFilter === 'read' && styles.statusTextActive,
            ]}
          >
            Read
          </Text>
        </Pressable>
      </View>

      {/* Category Horizontal Filter Chips */}
      <View style={styles.chipsRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          {CATEGORY_TABS.map((tab) => {
            const isSelected = categoryFilter === tab.value;
            return (
              <Pressable
                key={tab.value}
                onPress={() => onCategoryFilterChange(tab.value)}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={`Filter category ${tab.label}`}
                style={[styles.chip, isSelected && styles.chipActive]}
              >
                <Text
                  style={[styles.chipText, isSelected && styles.chipTextActive]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Sub-bar: Result counter, Mark All Read & Reset Filter actions */}
      <View style={styles.actionBar}>
        <Text style={styles.resultCountText}>
          Showing {totalFiltered} notice{totalFiltered === 1 ? '' : 's'}
        </Text>

        <View style={styles.actionButtonsWrap}>
          {unreadCount > 0 ? (
            <Pressable
              onPress={onMarkAllRead}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Mark all notifications as read"
              style={styles.markAllReadBtn}
            >
              <CheckCheck size={13} color={Palette.navy800} />
              <Text style={styles.markAllReadText}>Mark all read</Text>
            </Pressable>
          ) : null}

          {isFilterActive && onResetFilters ? (
            <Pressable
              onPress={onResetFilters}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Reset notification filters"
              style={styles.resetBtn}
            >
              <FilterX size={13} color={Palette.slate700} />
              <Text style={styles.resetText}>Reset</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.sm,
  },
  searchBar: {
    marginBottom: Spacing.xs,
  },
  statusSegmentRow: {
    flexDirection: 'row',
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.lg,
    padding: 3,
    marginBottom: Spacing.xs,
  },
  statusBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
    minHeight: TouchTarget.minHeight,
    gap: 5,
  },
  statusBtnActive: {
    backgroundColor: Palette.white,
    shadowColor: Palette.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  statusText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate600,
  },
  statusTextActive: {
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  unreadCountBadge: {
    backgroundColor: Palette.amber500,
    borderRadius: BorderRadius.full,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  unreadCountBadgeActive: {
    backgroundColor: Palette.amber600,
  },
  unreadCountText: {
    color: Palette.white,
    fontSize: 9,
    fontWeight: Typography.fontWeights.bold,
  },
  unreadCountTextActive: {
    color: Palette.white,
  },
  chipsRow: {
    marginBottom: Spacing.xs,
  },
  chipsScroll: {
    paddingVertical: 2,
    gap: Spacing.xs,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.slate300,
    minHeight: TouchTarget.minHeight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipActive: {
    backgroundColor: Palette.navy800,
    borderColor: Palette.navy800,
  },
  chipText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate700,
    fontWeight: Typography.fontWeights.medium,
  },
  chipTextActive: {
    color: Palette.white,
    fontWeight: Typography.fontWeights.bold,
  },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  resultCountText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    fontWeight: Typography.fontWeights.medium,
  },
  actionButtonsWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  markAllReadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
    paddingHorizontal: Spacing.xs,
    minHeight: TouchTarget.minHeight,
  },
  markAllReadText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.navy800,
    fontWeight: Typography.fontWeights.semibold,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 2,
    paddingHorizontal: Spacing.xs,
    minHeight: TouchTarget.minHeight,
  },
  resetText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate700,
    fontWeight: Typography.fontWeights.medium,
  },
});
